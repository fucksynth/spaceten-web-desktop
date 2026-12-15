//! sticker packs. they live in a folder next to the settings, so every account sees the same ones.
//! the page asks for the list and gets the pictures from our own address; sending them is the page's job, it has your login

use crate::{dir, SITE};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::borrow::Cow;
use std::path::{Path, PathBuf};
use wry::http::Response;

/// where the page fetches the pictures from
pub const HOME: &str = "https://spaceten.localhost/stickers/";
/// the shared packs server. a test build can point somewhere else
pub const SERVER: &str = match option_env!("SPACETEN_STICKERS") {
    Some(s) => s,
    None => "https://stickers.fxck.cc",
};
/// one change to packs.json at a time: the window and the sharing threads both write it
static LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
/// one long job at a time: sharing the same pack twice at once would put it on the server twice, and only one key survives.
/// taken before LOCK, never after, and never on the window thread
static JOB: std::sync::Mutex<()> = std::sync::Mutex::new(());
/// a pack can't grow forever, and neither can the list of packs
const PACKS: usize = 60;
const ITEMS: usize = 200;
/// the shared server takes this many per pack
const SHARED: usize = 120;
/// one picture. the page shrinks them to 256 pixels before saving, so this is a lot
const BIG: usize = 2 << 20;
/// one upload request to the shared server, in base64
const PART: usize = 3 << 20;

#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Pack {
    pub id: String,
    pub name: String,
    /// file names in the order you see them
    pub items: Vec<String>,
    /// the id on the shared server, once it's up there or came from there
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub shared: Option<String>,
    /// the key that lets you take your shared pack down. only the uploader has it
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub key: Option<String>,
    /// files as they were numbered on the server: sticker n is shared[n]. stickers added later aren't in it
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub numbered: Vec<String>,
}

fn root() -> PathBuf {
    dir().join("stickers")
}

/// the packs as they are in the file. read once, after that memory and file change together under LOCK
static PACKS_NOW: std::sync::Mutex<Option<Vec<Pack>>> = std::sync::Mutex::new(None);

fn load() -> Vec<Pack> {
    let mut now = PACKS_NOW.lock().unwrap_or_else(|e| e.into_inner());
    now.get_or_insert_with(|| {
        let file = root().join("packs.json");
        let mut v: Vec<Pack> = std::fs::read(&file).map_or_else(|_| vec![], |b| serde_json::from_slice(&b).unwrap_or_else(|_| {
            // can't read it, and the next change writes over it. the pictures are still there, so keep what was in it
            let _ = std::fs::copy(&file, root().join("packs.json.bad"));
            vec![]
        }));
        v.retain(|p| clean(&p.id));
        for p in &mut v {
            p.items.retain(|f| clean(f));
        }
        v
    }).clone()
}

/// memory always gets the change. an error means the disk didn't, and it would be gone after a restart
fn save(v: &[Pack]) -> Result<(), String> {
    use std::io::Write;
    *PACKS_NOW.lock().unwrap_or_else(|e| e.into_inner()) = Some(v.to_vec());
    let put = || -> std::io::Result<()> {
        let (tmp, file) = (root().join("packs.json.tmp"), root().join("packs.json"));
        std::fs::create_dir_all(root())?;
        {
            let mut f = std::fs::File::create(&tmp)?;
            f.write_all(&serde_json::to_vec_pretty(v)?)?;
            // really on the disk before it takes the old one's place, or a power cut leaves an empty list
            f.sync_all()?;
        }
        // an antivirus may be holding the old one for a moment
        std::fs::rename(&tmp, &file).or_else(|_| {
            std::thread::sleep(std::time::Duration::from_millis(50));
            std::fs::rename(&tmp, &file)
        })
    };
    put().map_err(|e| format!("{}{e}", tr!("не записалось на диск: ", "couldn't write to the disk: ")))
}

/// one pack by a rule, without copying the whole list around
fn one(f: impl Fn(&Pack) -> bool) -> Option<Pack> {
    let _g = lock();
    load().into_iter().find(|p| f(p))
}

fn lock() -> std::sync::MutexGuard<'static, ()> {
    LOCK.lock().unwrap_or_else(|e| e.into_inner())
}

fn webp(b: &[u8]) -> bool {
    b.len() > 12 && &b[..4] == b"RIFF" && &b[8..12] == b"WEBP"
}

/// a webp with nothing cut off at the end. it says its own length
fn full(b: &[u8]) -> bool {
    webp(b) && b.len() - 8 >= u32::from_le_bytes([b[4], b[5], b[6], b[7]]) as usize
}

/// what a picture really is, as a file ending
fn kind(b: &[u8]) -> Option<&'static str> {
    if b.starts_with(b"\x89PNG") {
        Some("png")
    } else if webp(b) {
        Some("webp")
    } else if b.starts_with(&[0xff, 0xd8]) {
        Some("jpg")
    } else {
        None
    }
}

/// a picture of somebody's pack you only looked at
fn cached(sid: &str, n: usize) -> PathBuf {
    root().join("_cache").join(format!("{sid}-{n}.webp"))
}

/// the page may ask for a picture any moment and then remembers it for a year, so it never gets to see half of one
fn put(path: &Path, b: &[u8]) -> Result<(), String> {
    let tmp = path.with_extension(format!("{}.tmp", fresh("")));
    std::fs::write(&tmp, b).and_then(|_| std::fs::rename(&tmp, path)).or_else(|e| {
        let _ = std::fs::remove_file(&tmp);
        // somebody else was faster, it's the same picture
        if path.exists() { Ok(()) } else { Err(e.to_string()) }
    })
}

/// what the server knows about a pack, and how many stickers are in it
fn info(sid: &str) -> Result<(Value, usize), String> {
    let b = crate::net::send("GET", &format!("{SERVER}/v1/packs/{sid}"), None, None, 64 * 1024)
        .map_err(|e| if e.contains("no such pack") { tr!("такого набора нет, может ссылку закрыли", "no such pack, maybe the link was closed").to_string() } else { e })?;
    let m: Value = serde_json::from_slice(&b).map_err(|e| e.to_string())?;
    let count = m["count"].as_u64().unwrap_or(0).min(SHARED as u64) as usize;
    Ok((m, count))
}

/// the hash the server knows a picture by. it never gets the id itself
fn mark(media: &str) -> String {
    use sha2::{Digest, Sha256};
    Sha256::digest(media.to_ascii_lowercase().as_bytes())[..16].iter().map(|b| format!("{b:02x}")).collect()
}

/// all pictures of a shared pack in as few requests as it takes: length, webp, length, webp...
fn whole(sid: &str, count: usize) -> Result<Vec<Vec<u8>>, String> {
    let mut out: Vec<Vec<u8>> = Vec::with_capacity(count);
    while out.len() < count {
        let b = crate::net::send("GET", &format!("{SERVER}/v2/packs/{sid}/all?from={}", out.len()), None, None, 12 << 20)?;
        let (had, mut at) = (out.len(), 0);
        while let Some(n) = b.get(at..at + 4) {
            let n = u32::from_le_bytes(n.try_into().unwrap()) as usize;
            let pic = b.get(at + 4..at + 4 + n).filter(|p| p.len() < BIG && webp(p)).ok_or("the server sent something odd")?;
            out.push(pic.to_vec());
            at += 4 + n;
        }
        if out.len() == had {
            return Err("the server sent something odd".into());
        }
    }
    out.truncate(count);
    Ok(out)
}

/// names that are safe to use as a folder or a file: letters, digits, dash, dot, and no ".." tricks.
/// windows drops a dot at the end, so "p1." would be the folder of "p1"
fn clean(s: &str) -> bool {
    !s.is_empty() && s.len() <= 64 && !s.starts_with('.') && !s.ends_with('.') && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.')
}

fn name(v: &Value) -> String {
    let n: String = v.as_str().unwrap_or("").chars().filter(|c| !c.is_control()).take(40).collect();
    let n = n.trim().to_string();
    if n.is_empty() { tr!("стикеры", "stickers").into() } else { n }
}

/// a fresh id from the clock, short and unique enough for a folder name
fn fresh(prefix: &str) -> String {
    let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_nanos());
    format!("{prefix}{:x}", t)
}

/// what the page sees: packs with the address of every picture
pub fn list() -> Value {
    json!(load().iter().map(|p| json!({
        "id": p.id, "name": p.name, "shared": p.shared, "mine": p.key.is_some(),
        // added since the pack went up, so the link doesn't have them yet. only as many as still fit there
        "fresh": if p.key.is_some() { p.items.iter().filter(|f| !p.numbered.contains(f)).count().min(SHARED.saturating_sub(p.numbered.len())) } else { 0 },
        "link": p.shared.as_ref().map(|s| format!("{SERVER}/p/{s}")),
        "items": p.items.iter().map(|f| json!({"file": f, "url": format!("{HOME}{}/{f}", p.id)})).collect::<Vec<_>>(),
    })).collect::<Vec<_>>())
}

/// the pack id out of whatever you pasted: a link, a code, or the id itself
fn code(s: &str) -> Option<String> {
    let s = s.trim().trim_end_matches('/');
    let id = s.rsplit(['/', ':', '=']).next()?;
    ((6..=24).contains(&id.len()) && id.bytes().all(|c| c.is_ascii_alphanumeric())).then(|| id.to_string())
}

/// the slow ones: they talk to the shared server, so they run off the window thread and answer later.
/// `done` gets ok and data, the same way act() answers
pub fn act_later(v: Value, done: impl FnOnce(bool, Value) + Send + 'static) {
    std::thread::spawn(move || {
        let r = later(&v);
        match r {
            Ok(x) => done(true, x),
            Err(e) => done(false, json!(e)),
        }
    });
}

fn later(v: &Value) -> Result<Value, String> {
    use base64::Engine;
    let b64 = |b: &[u8]| base64::engine::general_purpose::STANDARD.encode(b);
    match v["do"].as_str() {
        // put a pack on the server and remember its id and key
        Some("share") => {
            let _job = JOB.lock().unwrap_or_else(|e| e.into_inner());
            let id = v["pack"].as_str().unwrap_or("");
            let p = one(|p| p.id == id).ok_or("no pack")?;
            let fresh: Vec<&String> = p.items.iter().filter(|f| !p.numbered.contains(f)).take(SHARED.saturating_sub(p.numbered.len())).collect();
            if fresh.is_empty() || p.shared.is_some() && p.key.is_none() {
                return if p.items.is_empty() { Err(tr!("пак пустой", "the pack is empty").into()) } else { Ok(list()) };
            }
            // only the files that are really there, in order: sticker n on the server is numbered[n]
            let (mut files, pics): (Vec<String>, Vec<String>) = fresh.into_iter()
                .filter_map(|f| std::fs::read(root().join(&p.id).join(f)).ok().map(|b| (f.clone(), b64(&b))))
                .unzip();
            if files.is_empty() {
                return Err(tr!("картинки стикеров пропали с диска", "the sticker pictures are gone from the disk").into());
            }
            // the host in front of the server cuts off requests past ~10 mb, so a big pack goes up in parts of ~3 mb
            let mut parts: Vec<Vec<String>> = vec![vec![]];
            let mut size = 0;
            for pic in pics {
                if size + pic.len() > PART && !parts.last().unwrap().is_empty() {
                    parts.push(vec![]);
                    size = 0;
                }
                size += pic.len();
                parts.last_mut().unwrap().push(pic);
            }
            // already up there: the new ones go on the end, and each part is written down as soon as it's in
            if let (Some(sid), Some(key)) = (&p.shared, &p.key) {
                for part in parts {
                    let body = json!({ "stickers": part }).to_string();
                    let r = crate::net::send("POST", &format!("{SERVER}/v1/packs/{sid}/add"), Some(&body), Some(key), 64 * 1024)?;
                    let count = serde_json::from_slice::<Value>(&r).ok().and_then(|r| r["count"].as_u64()).unwrap_or(0).min(SHARED as u64) as usize;
                    let done: Vec<String> = files.drain(..part.len()).collect();
                    let _g = lock();
                    let mut packs = load();
                    if let Some(x) = packs.iter_mut().find(|x| x.id == p.id) {
                        // an earlier part may have landed without us hearing back. leave its numbers empty,
                        // or every sticker after it would show up as a different one
                        let start = count.saturating_sub(done.len());
                        if x.numbered.len() < start {
                            x.numbered.resize(start, "-".into());
                        }
                        x.numbered.extend(done);
                        save(&packs)?;
                    }
                }
                return Ok(list());
            }
            let body = json!({ "name": p.name, "stickers": parts[0] }).to_string();
            let r: Value = serde_json::from_slice(&crate::net::send("POST", &format!("{SERVER}/v1/packs"), Some(&body), None, 64 * 1024)?).map_err(|e| e.to_string())?;
            let (Some(sid), Some(key)) = (r["id"].as_str(), r["key"].as_str()) else { return Err("?".into()) };
            for part in &parts[1..] {
                let body = json!({ "stickers": part }).to_string();
                if let Err(e) = crate::net::send("POST", &format!("{SERVER}/v1/packs/{sid}/add"), Some(&body), Some(key), 64 * 1024) {
                    // half a pack is worse than none: take it down and say what happened
                    let _ = crate::net::send("DELETE", &format!("{SERVER}/v1/packs/{sid}"), None, Some(key), 4096);
                    return Err(if e.contains("nothing here") { tr!("сервер стикеров старый, большие наборы он не берёт", "the sticker server is old and can't take big packs").into() } else { e });
                }
            }
            {
                let _g = lock();
                let mut packs = load();
                if let Some(x) = packs.iter_mut().find(|x| x.id == p.id) {
                    (x.shared, x.key, x.numbered) = (Some(sid.into()), Some(key.into()), files);
                    save(&packs)?;
                    return Ok(list());
                }
            }
            // you deleted the pack while it was going up. nobody would have the key, so take it down now
            let _ = crate::net::send("DELETE", &format!("{SERVER}/v1/packs/{sid}"), None, Some(key), 4096);
            Err("no pack".into())
        }
        // take your shared pack down. the stickers stay on your computer
        Some("unshare") => {
            let _job = JOB.lock().unwrap_or_else(|e| e.into_inner());
            let id = v["pack"].as_str().unwrap_or("");
            let p = one(|p| p.id == id).ok_or("no pack")?;
            if let (Some(sid), Some(key)) = (&p.shared, &p.key) {
                match crate::net::send("DELETE", &format!("{SERVER}/v1/packs/{sid}"), None, Some(key), 4096) {
                    // already gone there is fine too
                    Ok(_) => {}
                    Err(e) if e.contains("no such pack") => {}
                    Err(e) => return Err(e),
                }
            }
            let _g = lock();
            let mut packs = load();
            if let Some(x) = packs.iter_mut().find(|x| x.id == p.id) {
                (x.shared, x.key, x.numbered) = (None, None, vec![]);
            }
            save(&packs)?;
            Ok(list())
        }
        // somebody's shared pack becomes yours: every picture is downloaded once
        Some("import") => {
            let sid = code(v["code"].as_str().unwrap_or("")).ok_or(tr!("это не похоже на ссылку на набор", "that doesn't look like a pack link"))?;
            let full_up = || tr!("слишком много паков", "too many packs").to_string();
            // is it here already, and is there room. asked again at the end, a download takes a while
            let here = |packs: &[Pack]| packs.iter().find(|p| p.shared.as_deref() == Some(sid.as_str())).map(|p| p.id.clone());
            let packs = { let _g = lock(); load() };
            if let Some(id) = here(&packs) {
                return Ok(json!({ "list": list(), "pack": id }));
            }
            if packs.len() >= PACKS {
                return Err(full_up());
            }
            let (m, count) = info(&sid)?;
            if count == 0 {
                return Err(tr!("набор пустой", "the pack is empty").into());
            }
            // you usually look at a pack before taking it, then all of it is in the cache
            let seen: Option<Vec<Vec<u8>>> = (0..count).map(|n| std::fs::read(cached(&sid, n)).ok().filter(|b| full(b))).collect();
            let pics = match seen {
                Some(pics) => pics,
                None => whole(&sid, count)?,
            };
            let local = fresh("p");
            let folder = root().join(&local);
            let files: Vec<String> = (0..count).map(|n| format!("{n}.webp")).collect();
            let wrote = std::fs::create_dir_all(&folder).and_then(|_| files.iter().zip(&pics).try_for_each(|(f, b)| std::fs::write(folder.join(f), b)));
            if let Err(e) = wrote {
                let _ = std::fs::remove_dir_all(&folder);
                return Err(e.to_string());
            }
            let _g = lock();
            let mut packs = load();
            if let Some(id) = here(&packs) {
                let _ = std::fs::remove_dir_all(&folder);
                return Ok(json!({ "list": list(), "pack": id }));
            }
            if packs.len() >= PACKS {
                let _ = std::fs::remove_dir_all(&folder);
                return Err(full_up());
            }
            packs.push(Pack { id: local.clone(), name: name(&m["name"]), items: files.clone(), shared: Some(sid.clone()), key: None, numbered: files });
            save(&packs)?;
            Ok(json!({ "list": list(), "pack": local }))
        }
        // a sticker went out: tell the server which spaceten picture it became
        Some("sent") => {
            let (id, file, media) = (v["pack"].as_str().unwrap_or(""), v["file"].as_str().unwrap_or(""), v["media"].as_str().unwrap_or(""));
            if let Some((sid, n)) = one(|p| p.id == id).and_then(|p| Some((p.shared.clone()?, p.numbered.iter().position(|f| f == file)?))) {
                let body = json!({ "h": mark(media), "pack": sid, "n": n }).to_string();
                crate::net::send("POST", &format!("{SERVER}/v2/media"), Some(&body), None, 4096)?;
            }
            Ok(Value::Null)
        }
        // which of these pictures in the chat are stickers, and from what pack.
        // the server only hears the first 4 letters of each hash and answers with everything that starts like that,
        // so it can't tell which picture we meant, or that an ordinary photo was in a chat at all
        Some("lookup") => {
            let ids: Vec<(&str, String)> = v["ids"].as_array().into_iter().flatten().filter_map(|x| x.as_str()).take(200).map(|id| (id, mark(id))).collect();
            if ids.is_empty() {
                return Ok(json!({}));
            }
            // sorted, so the order says nothing either
            let starts: std::collections::BTreeSet<&str> = ids.iter().map(|(_, h)| &h[..4]).collect();
            let body = json!({ "p": starts }).to_string();
            let r: Value = serde_json::from_slice(&crate::net::send("POST", &format!("{SERVER}/v2/lookup"), Some(&body), None, 8 << 20)?).map_err(|e| e.to_string())?;
            Ok(Value::Object(ids.iter().filter(|(_, h)| r[h].is_object()).map(|(id, h)| (id.to_string(), r[h].clone())).collect()))
        }
        // a whole pack to look at, before adding it. the pictures come through our own address from a little cache,
        // so the site's page never loads anything from a third party and it works the same over http or https.
        // `few` is for the small card under a link: only the first pictures
        Some("view") => {
            let sid = code(v["id"].as_str().unwrap_or("")).ok_or("bad id")?;
            let (m, count) = info(&sid)?;
            let have = one(|p| p.shared.as_deref() == Some(&sid)).map(|p| p.id);
            let show = v["few"].as_u64().map_or(count, |f| (f as usize).min(count));
            let cache = root().join("_cache");
            let _ = std::fs::create_dir_all(&cache);
            // a cache, not an archive: past 50 mb the old ones go. what came in the last hour may still be on the screen
            let kept: Vec<_> = std::fs::read_dir(&cache).into_iter().flatten().flatten().filter_map(|e| Some((e.path(), e.metadata().ok()?))).collect();
            if kept.iter().map(|(_, m)| m.len()).sum::<u64>() > 50 << 20 {
                for (path, m) in &kept {
                    if m.modified().ok().and_then(|t| t.elapsed().ok()).map_or(true, |age| age.as_secs() > 3600) {
                        let _ = std::fs::remove_file(path);
                    }
                }
            }
            let missing: Vec<usize> = (0..show).filter(|n| !std::fs::read(cached(&sid, *n)).is_ok_and(|b| full(&b))).collect();
            if missing.len() > 6 {
                for (n, b) in whole(&sid, show)?.iter().enumerate() {
                    put(&cached(&sid, n), b)?;
                }
            } else {
                // a few small ones, all at once: the card under a link shouldn't wait for them one by one
                let sid = sid.as_str();
                let one = move |n: usize| -> Result<(), String> {
                    let b = crate::net::get(&format!("{SERVER}/v1/packs/{sid}/{n}.webp"), false, BIG)?;
                    if !webp(&b) {
                        return Err("the server sent something odd".into());
                    }
                    put(&cached(sid, n), &b)
                };
                std::thread::scope(|s| {
                    let jobs: Vec<_> = missing.into_iter().map(|n| s.spawn(move || one(n))).collect();
                    jobs.into_iter().map(|j| j.join().unwrap_or_else(|_| Err("?".into()))).collect::<Result<Vec<()>, String>>()
                })?;
            }
            let urls: Vec<String> = (0..show).map(|n| format!("{HOME}_cache/{sid}-{n}.webp")).collect();
            Ok(json!({ "id": sid, "name": m["name"], "count": count, "have": have, "link": format!("{SERVER}/p/{sid}"), "urls": urls }))
        }
        // all packs with their pictures inside, for the one file that moves everything to another computer
        Some("pack-up") => {
            let packs = { let _g = lock(); load() };
            Ok(json!({ "all": packs.iter().map(|p| {
                let items: Vec<(&String, String)> = p.items.iter().filter_map(|f| Some((f, b64(&std::fs::read(root().join(&p.id).join(f)).ok()?)))).collect();
                json!({ "id": p.id, "name": p.name, "shared": p.shared, "key": p.key, "numbered": p.numbered, "items": items })
            }).collect::<Vec<_>>() }))
        }
        // and back. a pack that's here already stays as it is, so loading the same file twice changes nothing
        Some("unpack") => {
            let _job = JOB.lock().unwrap_or_else(|e| e.into_inner());
            for x in v["packs"].as_array().into_iter().flatten() {
                let Some(id) = x["id"].as_str().filter(|s| clean(s) && s.starts_with('p')) else { continue };
                let shared = x["shared"].as_str().and_then(code);
                let packs = { let _g = lock(); load() };
                // windows doesn't tell big letters from small ones in names
                if packs.iter().any(|p| p.id.eq_ignore_ascii_case(id) || shared.is_some() && p.shared == shared) {
                    continue;
                }
                if packs.len() >= PACKS {
                    return Err(tr!("слишком много паков", "too many packs").into());
                }
                // the pictures go in without the lock, or the window would freeze until they're all written
                let folder = root().join(id);
                std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
                let mut items: Vec<String> = vec![];
                for f in x["items"].as_array().into_iter().flatten().take(ITEMS) {
                    let Some(file) = f[0].as_str().filter(|f| clean(f) && !items.iter().any(|i| i.eq_ignore_ascii_case(f))) else { continue };
                    let Some(b) = f[1].as_str().filter(|s| s.len() < BIG * 4 / 3 + 8).and_then(|s| base64::engine::general_purpose::STANDARD.decode(s).ok()) else { continue };
                    // the name says what it is, and it has to be true
                    if kind(&b).is_some_and(|k| file.rsplit('.').next() == Some(k)) && std::fs::write(folder.join(file), b).is_ok() {
                        items.push(file.to_string());
                    }
                }
                let key = x["key"].as_str().filter(|k| k.len() <= 64 && k.bytes().all(|c| c.is_ascii_alphanumeric())).map(String::from);
                let numbered = x["numbered"].as_array().into_iter().flatten().filter_map(|f| f.as_str().filter(|f| clean(f)).map(String::from)).take(SHARED).collect();
                let _g = lock();
                let mut packs = load();
                packs.push(Pack { id: id.into(), name: name(&x["name"]), items, key: key.filter(|_| shared.is_some()), shared, numbered });
                save(&packs)?;
            }
            Ok(list())
        }
        _ => Err("?".into()),
    }
}

/// the ones that need the network, or move a lot of files
pub fn slow(what: &str) -> bool {
    ["share", "unshare", "import", "sent", "lookup", "view", "pack-up", "unpack"].contains(&what)
}

/// one thing the page asked for. answers with the new list, or an error to show
pub fn act(v: &Value) -> Result<Value, String> {
    let _g = lock();
    let mut packs = load();
    // files and folders nobody points at once the list is saved
    let mut gone: Vec<PathBuf> = vec![];
    let find = |packs: &[Pack], id: &Value| packs.iter().position(|p| Some(p.id.as_str()) == id.as_str());
    match v["do"].as_str() {
        // every page asks for it when it opens the panel, there's nothing to write down
        Some("list") => return Ok(list()),
        Some("new") => {
            if packs.len() >= PACKS {
                return Err(tr!("слишком много паков", "too many packs").into());
            }
            packs.push(Pack { id: fresh("p"), name: name(&v["name"]), ..Default::default() });
        }
        Some("rename") => {
            let i = find(&packs, &v["pack"]).ok_or("no pack")?;
            packs[i].name = name(&v["name"]);
        }
        Some("drop") => {
            let i = find(&packs, &v["pack"]).ok_or("no pack")?;
            let p = packs.remove(i);
            gone.push(root().join(&p.id));
        }
        Some("move") => {
            // a pack one step left or right
            let i = find(&packs, &v["pack"]).ok_or("no pack")?;
            let j = if v["by"].as_i64() == Some(-1) { i.checked_sub(1) } else { Some(i + 1).filter(|j| *j < packs.len()) };
            if let Some(j) = j {
                packs.swap(i, j);
            }
        }
        Some("remove") => {
            let i = find(&packs, &v["pack"]).ok_or("no pack")?;
            let f = v["file"].as_str().filter(|f| clean(f)).ok_or("bad file")?;
            packs[i].items.retain(|x| x != f);
            gone.push(root().join(&packs[i].id).join(f));
        }
        // the page squeezed some of our old pngs into webp: {swap: [[file, base64], ...]}. same sticker, same place, new file
        Some("swap") => {
            use base64::Engine;
            let i = find(&packs, &v["pack"]).ok_or("no pack")?;
            let folder = root().join(&packs[i].id);
            for s in v["swap"].as_array().into_iter().flatten() {
                let Some(old) = s[0].as_str().filter(|f| packs[i].items.iter().any(|x| x == f)).map(String::from) else { continue };
                let Some(b) = s[1].as_str().filter(|s| s.len() < BIG).and_then(|s| base64::engine::general_purpose::STANDARD.decode(s).ok()).filter(|b| webp(b)) else { continue };
                let new = format!("{}.webp", old.rsplit_once('.').map_or(old.as_str(), |x| x.0));
                if new == old || packs[i].items.contains(&new) || std::fs::write(folder.join(&new), b).is_err() {
                    continue;
                }
                let p = &mut packs[i];
                p.items.iter_mut().chain(p.numbered.iter_mut()).filter(|f| **f == old).for_each(|f| *f = new.clone());
                gone.push(folder.join(old));
            }
        }
        Some("add") => {
            // pictures come as base64, already made small by the page
            use base64::Engine;
            let pics: Vec<(&str, Vec<u8>)> = v["files"].as_array().into_iter().flatten()
                .filter_map(|f| f.as_str().filter(|s| s.len() < BIG * 4 / 3 + 8).and_then(|s| base64::engine::general_purpose::STANDARD.decode(s).ok()))
                .filter_map(|b| Some((kind(&b)?, b)))
                .collect();
            if pics.is_empty() {
                return Err(tr!("тут нет картинок", "no pictures here").into());
            }
            let i = match find(&packs, &v["pack"]) {
                Some(i) if packs[i].items.len() >= ITEMS => return Err(tr!("пак полный, больше 200 не влезет", "the pack is full, 200 is the most it can hold").into()),
                Some(i) => i,
                None if packs.len() < PACKS => {
                    packs.push(Pack { id: fresh("p"), name: name(&v["name"]), ..Default::default() });
                    packs.len() - 1
                }
                None => return Err(tr!("слишком много паков", "too many packs").into()),
            };
            let folder = root().join(&packs[i].id);
            std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
            let room = ITEMS - packs[i].items.len();
            for (n, (ext, b)) in pics.iter().take(room).enumerate() {
                let file = format!("{}.{ext}", fresh(&format!("s{n}-")));
                // no room on the disk? say so instead of a pack with nothing new in it
                std::fs::write(folder.join(&file), b).map_err(|e| e.to_string())?;
                packs[i].items.push(file);
            }
        }
        _ => return Err("?".into()),
    }
    save(&packs)?;
    for f in gone {
        let _ = if f.is_dir() { std::fs::remove_dir_all(f) } else { std::fs::remove_file(f) };
    }
    Ok(list())
}

/// a picture for the page. the site's page fetches it, so it gets a pass for that one address
pub fn serve(path: &str) -> Response<Cow<'static, [u8]>> {
    let no = || Response::builder().status(404).header("Access-Control-Allow-Origin", SITE).body(Cow::Borrowed(&[][..])).unwrap();
    let Some(rest) = path.strip_prefix("/stickers/") else { return no() };
    let Some((pack, file)) = rest.split_once('/') else { return no() };
    if !clean(pack) || !clean(file) {
        return no();
    }
    let ct = match file.rsplit('.').next() {
        Some("png") => "image/png",
        Some("webp") => "image/webp",
        Some("jpg") => "image/jpeg",
        _ => return no(),
    };
    match std::fs::read(root().join(pack).join(file)) {
        Ok(b) => Response::builder()
            .header("Content-Type", ct)
            .header("Access-Control-Allow-Origin", SITE)
            .header("Cache-Control", "max-age=31536000, immutable")
            .body(Cow::Owned(b))
            .unwrap_or_else(|_| no()),
        Err(_) => no(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codes() {
        assert_eq!(code("https://stickers.fxck.cc/p/nvfcxrm4v7").as_deref(), Some("nvfcxrm4v7"));
        assert_eq!(code(" nvfcxrm4v7 ").as_deref(), Some("nvfcxrm4v7"));
        assert_eq!(code("https://x/p/../etc"), None);
    }

    #[test]
    fn marks() {
        // has to be the same on the server, or nothing is ever recognized
        assert_eq!(mark("9358A089-684b-4bfe-89c8-afbf6b918be1"), mark("9358a089-684b-4bfe-89c8-afbf6b918be1"));
        assert_eq!(mark("a").len(), 32);
        assert!(mark("a").starts_with("ca978112ca1bbdca"));
    }

    #[test]
    fn kinds() {
        assert!(full(b"RIFF\x06\0\0\0WEBPxx") && !full(b"RIFF\x07\0\0\0WEBPxx") && !full(b"RIFF"));
        assert_eq!(kind(b"RIFF\x06\0\0\0WEBPxx"), Some("webp"));
        assert_eq!((kind(b"\x89PNG\r\n"), kind(&[0xff, 0xd8, 0xff]), kind(b"GIF89a")), (Some("png"), Some("jpg"), None));
    }

    #[test]
    fn names() {
        assert!(clean("p18c3.png") && clean("s0-1a.webp"));
        assert!(!clean("../x") && !clean("a/b") && !clean("") && !clean(".hidden") && !clean("a\\b") && !clean("p1."));
        assert_eq!(serve("/stickers/../packs.json").status(), 404);
        assert_eq!(serve("/stickers/p1/x.exe").status(), 404);
    }
}
