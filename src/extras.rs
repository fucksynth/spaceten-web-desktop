//! themes and plugins. they come from our github, and there's a copy inside the exe, so you always have something to pick from

use crate::{dir, net, toast::clean};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{io::Write, sync::Mutex, time::Duration};

/// the only place plugins are allowed to come from. a plugin sees your account, so no third party lists, ever
const REPO: &str = match option_env!("SPACETEN_EXTRAS") {
    Some(s) => s,
    None => "https://raw.githubusercontent.com/fucksynth/spaceten-web-desktop/main/extras",
};
const INDEX: &str = include_str!("../extras/index.json");
include!(concat!(env!("OUT_DIR"), "/plugins.rs"));

pub const COLORS: [&str; 8] = ["bg", "card", "raised", "line", "text", "muted", "accent", "link"];

fn color(v: &Value) -> bool {
    v.as_str().is_some_and(|s| s.len() == 7 && s.starts_with('#') && s[1..].chars().all(|c| c.is_ascii_hexdigit()))
}

/// a theme you made or got from a friend. takes the colors and the name, nothing else gets in
pub fn own(v: &Value) -> Option<Value> {
    let id = v["id"].as_str().filter(|s| s.starts_with("my-") && clean(s))?;
    let name: String = v["name"].as_str()?.chars().filter(|c| !c.is_control()).skip_while(|c| c.is_whitespace()).take(40).collect();
    let name = name.trim_end();
    if name.is_empty() || !COLORS.iter().all(|c| color(&v[c])) {
        return None;
    }
    let mut t = json!({"id": id, "name": name});
    for c in COLORS {
        t[c] = json!(v[c].as_str()?.to_lowercase());
    }
    let [r, g, b] = crate::side::rgb(t["bg"].as_str()?);
    t["dark"] = json!(r * 0.3 + g * 0.59 + b * 0.11 < 0.5);
    Some(t)
}

/// a name for a file on disk. windows turns con, nul and friends into devices even with .js on the end,
/// so nul.js would "save" fine, read back empty and we'd download forever
fn file_ok(id: &str) -> bool {
    let l = id.to_ascii_lowercase();
    let dev = matches!(l.as_str(), "con" | "prn" | "aux" | "nul")
        || (l.len() == 4 && (l.starts_with("com") || l.starts_with("lpt")) && l.as_bytes()[3].is_ascii_digit());
    clean(id) && !dev
}

/// optional text: a plain string or {"ru": .., "en": ..} with strings inside
fn text(v: &Value) -> bool {
    match v {
        Value::Null | Value::String(_) => true,
        Value::Object(m) => m.values().all(Value::is_string),
        _ => false,
    }
}

/// optional tags: {"ru": [..], "en": [..]}, strings only. the panel calls .map on these, so a string here would break it
fn tags(v: &Value) -> bool {
    v.is_null() || v.as_object().is_some_and(|m| m.values().all(|l| l.as_array().is_some_and(|l| l.iter().all(Value::is_string))))
}

/// does it look like our index and not like some error page
fn good(v: &Value) -> bool {
    let id = |x: &Value| x["id"].as_str().is_some_and(clean);
    let opt = |x: &Value, f: fn(&Value) -> bool| x.is_null() || f(x);
    // day is built in and my- is yours, the list doesn't get to take those
    let theme_id = |t: &Value| id(t) && t["id"].as_str().is_some_and(|s| s != "day" && !s.starts_with("my-"));
    // author is newer than format 1, so it stays optional. old clients just ignore it
    let theme = |t: &Value| {
        theme_id(t) && COLORS.iter().all(|c| color(&t[c])) && text(&t["name"]) && opt(&t["dark"], Value::is_boolean) && opt(&t["author"], Value::is_string)
    };
    let sha = |p: &Value| p["sha256"].as_str().is_some_and(|s| s.len() == 64 && s.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b)));
    let plugin = |p: &Value| {
        id(p)
            && sha(p)
            && [&p["name"], &p["about"], &p["more"]].into_iter().all(text)
            && opt(&p["author"], Value::is_string)
            && opt(&p["version"], Value::is_string)
            && opt(&p["size"], |s: &Value| s.as_f64().is_some_and(|n| n >= 0.0))
            && tags(&p["tags"])
    };
    v["format"] == 1 && v["themes"].as_array().is_some_and(|l| l.iter().all(theme)) && v["plugins"].as_array().is_some_and(|l| l.iter().all(plugin))
}

fn rev(v: &Value) -> u64 {
    v["rev"].as_u64().unwrap_or(0)
}

/// whichever is newer: the one we downloaded or the one inside
pub fn load() -> Value {
    let inside: Value = serde_json::from_str(INDEX).unwrap_or(json!({"themes": [], "plugins": []}));
    let saved = std::fs::read_to_string(dir().join("extras/index.json")).ok().and_then(|s| serde_json::from_str::<Value>(&s).ok()).filter(good);
    saved.filter(|s| rev(s) > rev(&inside)).unwrap_or(inside)
}

fn get(path: &str) -> Result<Vec<u8>, String> {
    net::get(&format!("{REPO}/{path}"), false, 2_000_000)
}

/// write next to it first, then swap, so a crash never leaves half a file behind
fn save(name: &str, body: &[u8]) -> std::io::Result<()> {
    // "check" clicked twice means two threads with the same .part, and one could swap in what the other just emptied
    static LOCK: Mutex<()> = Mutex::new(());
    let _g = LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let d = dir().join("extras");
    let to = d.join(name);
    // the list is mostly the same one as half an hour ago
    if std::fs::read(&to).is_ok_and(|old| old == body) {
        return Ok(());
    }
    std::fs::create_dir_all(&d)?;
    let tmp = d.join(format!("{name}.part"));
    let put = || -> std::io::Result<()> {
        {
            let mut f = std::fs::File::create(&tmp)?;
            f.write_all(body)?;
            // really on the disk before it takes the old one's place, or a power cut leaves an empty plugin
            f.sync_all()?;
        }
        // an antivirus may be holding a fresh .js for a moment
        for _ in 0..3 {
            if std::fs::rename(&tmp, &to).is_ok() {
                return Ok(());
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        std::fs::rename(&tmp, &to)
    };
    put().inspect_err(|_| {
        let _ = std::fs::remove_file(&tmp);
    })
}

/// asks github for a fresh list. slow, so never call it from the window thread
pub fn fetch() -> Option<Value> {
    let body = get("index.json").ok()?;
    let v = serde_json::from_slice(&body).ok().filter(good)?;
    // the app reads the list back from the disk, so without this you'd sit on an old one and never know why
    if let Err(e) = save("index.json", &body) {
        crate::win::log(&format!("plugin list: can't save it: {e}"));
    }
    Some(v)
}

pub fn hash(b: &[u8]) -> String {
    use std::fmt::Write;
    // one string for all 32 bytes instead of a tiny one per byte
    Sha256::digest(b).iter().fold(String::with_capacity(64), |mut s, b| {
        let _ = write!(s, "{b:02x}");
        s
    })
}

/// plugin code we already have, if it's exactly the version we want
pub fn code(id: &str, sha: &str) -> Option<String> {
    if !file_ok(id) {
        return None;
    }
    let same = |c: &str| hash(c.as_bytes()) == sha;
    let inside = INSIDE.iter().find(|p| p.0 == id && same(p.1)).map(|p| p.1.to_string());
    inside.or_else(|| std::fs::read_to_string(dir().join("extras").join(format!("{id}.js"))).ok().filter(|c| same(c)))
}

/// gets the code from github. what we run has to match the list, byte for byte
pub fn download(id: &str, sha: &str) -> Result<(), String> {
    // the id ends up in a url and a file name, so no dots or slashes
    if !file_ok(id) {
        return Err("odd plugin id".into());
    }
    let body = get(&format!("plugins/{id}.js"))?;
    if hash(&body) != sha || std::str::from_utf8(&body).is_err() {
        return Err("the hash doesn't match".into());
    }
    // saying ok without the file on disk would make the caller ask for it again, forever
    save(&format!("{id}.js"), &body).map_err(|e| format!("can't save it: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// forgot to run tools/pack.py? this one yells at you
    #[test]
    fn index() {
        let v: Value = serde_json::from_str(INDEX).unwrap();
        assert!(good(&v));
        let list = v["plugins"].as_array().unwrap();
        assert_eq!(list.len(), INSIDE.len());
        for p in list {
            assert!(code(p["id"].as_str().unwrap(), p["sha256"].as_str().unwrap()).is_some(), "{} changed, run tools/pack.py", p["id"]);
        }
        assert!(code("../settings", "").is_none());
        let mut t = v["themes"][0].clone();
        assert!(own(&t).is_none(), "only my- themes can be yours");
        (t["id"], t["name"], t["css"]) = (json!("my-1"), json!(" mine "), json!("body{}"));
        let o = own(&t).unwrap();
        assert!(o["name"] == "mine" && o["css"].is_null() && o["dark"].is_boolean());
        t["name"] = json!("\u{1} \u{2}");
        assert!(own(&t).is_none(), "a blank name is no name");
        t["name"] = json!("mine");
        t["link"] = json!("red;}");
        assert!(own(&t).is_none());
        assert!(!good(&json!({"format": 1, "themes": [{"id": "x", "bg": "red;}"}], "plugins": []})));
        // older lists without the extra fields still pass, broken ones don't
        let p = json!({"id": "x", "sha256": "a".repeat(64)});
        let with = |k: &str, x: Value| {
            let mut p = p.clone();
            p[k] = x;
            good(&json!({"format": 1, "themes": [], "plugins": [p]}))
        };
        assert!(with("name", json!("x")) && with("tags", json!({"en": ["a"]})) && with("size", json!(10)));
        assert!(!with("tags", json!({"en": "a"})) && !with("size", json!("big")) && !with("author", json!([1])) && !with("name", json!({"en": 1})));
        assert!(!with("sha256", json!("A".repeat(64))) && !with("sha256", json!("z".repeat(64))));
        let mut t = v["themes"][0].clone();
        t["id"] = json!("my-x");
        assert!(!good(&json!({"format": 1, "themes": [t], "plugins": []})));
        // themes may carry an author, but only as text
        let mut t = v["themes"][0].clone();
        t["author"] = json!("someone");
        assert!(good(&json!({"format": 1, "themes": [t.clone()], "plugins": []})));
        t["author"] = json!({"en": "x"});
        assert!(!good(&json!({"format": 1, "themes": [t], "plugins": []})));
        assert_eq!(hash(b""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
        assert!(code("nul", "").is_none() && code("COM1", "").is_none() && download("con", "").is_err());
    }
}
