//! updates itself. no buttons, no questions: sees a new release, downloads it, swaps the exe and comes back where you were.
//! it only waits for a moment when you won't lose anything, that part is in main.rs

use crate::{extras::hash, net};
use serde_json::Value;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

/// every release has update.json next to the exe. no github api here, it gives you 60 requests an hour per address and that's nothing on a vpn
const RELEASES: &str = match option_env!("SPACETEN_RELEASES") {
    Some(s) => s,
    None => "https://github.com/fucksynth/spaceten-web-desktop/releases",
};
pub const VERSION: &str = match option_env!("SPACETEN_VERSION") {
    Some(s) => s,
    None => env!("CARGO_PKG_VERSION"),
};

/// the version you see. updates compare VERSION, this one is just its name, letters allowed
pub const LABEL: &str = match option_env!("SPACETEN_VERSION") {
    Some(s) => s,
    None => env!("SPACETEN_LABEL"),
};

/// downloaded, checked, sitting next to the exe
pub struct Ready {
    pub version: String,
    sha: String,
}

fn numbers(v: &str) -> Option<Vec<u32>> {
    // digits only: parse() takes "+1", and "01" would dodge the `tried` check and loop
    let part = |x: &str| -> Option<u32> {
        let ok = !x.is_empty() && x.bytes().all(|c| c.is_ascii_digit()) && (x == "0" || !x.starts_with('0'));
        ok.then(|| x.parse::<u32>().ok()).flatten()
    };
    let n: Vec<u32> = v.split('.').map(part).collect::<Option<_>>()?;
    (n.len() == 3).then_some(n)
}

/// is `a` newer than `b`
fn newer(a: &str, b: &str) -> bool {
    matches!((numbers(a), numbers(b)), (Some(a), Some(b)) if a > b)
}

fn paths() -> Result<[PathBuf; 3], String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    Ok([exe.with_extension("new"), exe.with_extension("old"), exe])
}

/// an antivirus loves to hold a fresh exe for a moment. wait it out, up to half a second, instead of giving up on the whole update
fn mv(from: &Path, to: &Path) -> io::Result<()> {
    let mut tries = 0;
    loop {
        match std::fs::rename(from, to) {
            // access denied, sharing violation, locked
            Err(e) if tries < 10 && matches!(e.raw_os_error(), Some(5 | 32 | 33)) => {
                tries += 1;
                std::thread::sleep(std::time::Duration::from_millis(50));
            }
            r => return r,
        }
    }
}

/// is it an exe, and exactly the one from update.json
fn ours(b: &[u8], sha: &str) -> bool {
    b.starts_with(b"MZ") && hash(b) == sha
}

/// main.rs looks for these first words to tell you the folder is the problem
fn cant(e: io::Error) -> String {
    format!("can't write to this folder: {e}")
}

/// looks for a newer version and gets it. `tried` is the one we already installed and that didn't stick, skip it or we'd go in circles
pub fn look(tried: &str) -> Result<Option<Ready>, String> {
    // the button in settings can come while the timer's check is still downloading, and they'd write over each other's file
    static ONE: Mutex<()> = Mutex::new(());
    let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
    let v: Value = serde_json::from_slice(&net::get(&format!("{RELEASES}/latest/download/update.json"), true, 10_000)?).map_err(|e| e.to_string())?;
    let (version, sha) = (v["version"].as_str().unwrap_or(""), v["sha256"].as_str().unwrap_or(""));
    if !newer(version, VERSION) || version == tried {
        return Ok(None);
    }
    // hash() gives lowercase hex, the json might not
    let sha = sha.trim().to_ascii_lowercase();
    // no proper hash, no point pulling 100 mb just to throw them away (and again every check)
    if sha.len() != 64 || !sha.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err(format!("{version}: update.json has no usable sha256"));
    }
    let [new, ..] = paths()?;
    let ready = || Ok(Some(Ready { version: version.into(), sha: sha.clone() }));
    // the check before us may have just brought it
    if std::fs::read(&new).is_ok_and(|b| ours(&b, &sha)) {
        return ready();
    }
    // write aside and rename in, so .new is never half a file.
    // the file comes before the download: a folder that won't take it says so right away
    let part = new.with_extension("part");
    std::fs::File::create(&part)
        .map_err(cant)
        .and_then(|mut f| {
            let body = net::get(&format!("{RELEASES}/download/v{version}/spaceten-web-desktop.exe"), true, 100_000_000)?;
            if !ours(&body, &sha) {
                return Err(format!("{version}: the file doesn't match its hash"));
            }
            // really on the disk, not just in memory. or the power goes out after the swap and the exe is all zeros
            f.write_all(&body).and_then(|_| f.sync_all()).map_err(cant)
        })
        .and_then(|_| mv(&part, &new).map_err(cant))
        .inspect_err(|_| {
            let _ = std::fs::remove_file(&part);
        })?;
    ready()
}

/// the new exe takes the old one's place. windows won't delete a running file, but it's fine with renaming it
pub fn swap(r: &Ready) -> Result<(), String> {
    let [new, old, exe] = paths()?;
    // grab it under our own name first, so what we check is exactly what we move in
    let next = new.with_extension("next");
    mv(&new, &next).map_err(|e| e.to_string())?;
    // it was lying there for a while, make sure it's still ours
    if std::fs::read(&next).map_or(true, |b| !ours(&b, &r.sha)) {
        let _ = std::fs::remove_file(&next);
        return Err("the downloaded file changed".into());
    }
    let _ = std::fs::remove_file(&old);
    mv(&exe, &old).map_err(|e| {
        let _ = std::fs::remove_file(&next);
        e.to_string()
    })?;
    mv(&next, &exe).map_err(|e| {
        // put the old one back no matter what, an empty spot means no app at all
        if mv(&old, &exe).is_err() {
            let _ = std::fs::copy(&old, &exe);
        }
        // only toss the new one once the exe is surely back
        if exe.exists() {
            let _ = std::fs::remove_file(&next);
        }
        e.to_string()
    })
}

/// the new one didn't even start, so the old one goes back
pub fn undo() {
    if let Ok([_, old, exe]) = paths() {
        // no old one, nothing to go back to. never delete the exe first
        if !old.exists() {
            return;
        }
        // rename replaces the target, so the exe is never missing in between
        if mv(&old, &exe).is_err() {
            let _ = std::fs::copy(&old, &exe);
        }
    }
}

/// throws out leftovers from the last update
pub fn sweep() {
    let Ok([new, old, _]) = paths() else { return };
    std::thread::spawn(move || {
        let _ = std::fs::remove_file(new.with_extension("part"));
        let _ = std::fs::remove_file(new.with_extension("next"));
        let _ = std::fs::remove_file(new);
        // the old one might still be closing
        for _ in 0..40 {
            if !old.exists() || std::fs::remove_file(&old).is_ok() {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(500));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn versions() {
        assert!(newer("0.10.0", "0.9.9") && newer("1.0.0", "0.99.99"));
        for (a, b) in [("0.2.0", "0.2.0"), ("0.1.9", "0.2.0"), ("", "0.2.0"), ("1.0", "0.2.0"), ("../../x", "0.2.0"), ("1.0.0-beta", "0.2.0"), ("+1.0.0", "0.2.0"), ("01.0.0", "0.2.0"), ("1..0", "0.2.0"), ("1.0.0.0", "0.2.0"), ("99999999999.0.0", "0.2.0"), ("1.0.0/../x", "0.2.0"), (" 1.0.0", "0.2.0")] {
            assert!(!newer(a, b), "{a} {b}");
        }
    }
}
