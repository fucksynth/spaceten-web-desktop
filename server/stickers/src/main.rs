//! shared sticker packs for spaceten web desktop.
//! a pack goes up once and gets a short id. whoever has the id can see it, there's no list of all packs.
//! when a sticker is sent in a chat, the app tells us which spaceten picture it became, so the other side
//! can ask "is this picture a sticker, and from which pack?"
//!
//! plain http on purpose: the host in front of it (amvera, or cloudflare) does the https part.
//! everything lives in files under one folder, no database to look after

use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tiny_http::{Header, Method, Request, Response, Server};

/// a pack can't be a gallery
const MAX_STICKERS: usize = 120;
/// one picture as it comes in, before we redraw it
const MAX_IN: usize = 600 * 1024;
/// we keep them this size at most, the app shows them at 160
const SIDE: u32 = 256;
/// a whole upload, all pictures in base64
const MAX_BODY: usize = 64 << 20;
/// how many picture ids one lookup may ask about
const MAX_LOOKUP: usize = 200;
/// past this the server takes no new packs, the old ones keep working. the cheap plan has 5 gb
const DISK: u64 = 4_500 << 20;

/// ids we hand out and accept: short, url-safe, nothing to escape
fn is_id(s: &str) -> bool {
    (6..=24).contains(&s.len()) && s.bytes().all(|c| c.is_ascii_alphanumeric())
}

/// spaceten's own picture ids are uuids
fn is_media(s: &str) -> bool {
    (8..=64).contains(&s.len()) && s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')
}

fn random(n: usize) -> String {
    const A: &[u8] = b"abcdefghjkmnpqrstuvwxyz23456789";
    let mut b = vec![0u8; n];
    getrandom::getrandom(&mut b).expect("no randomness");
    b.iter().map(|x| A[*x as usize % A.len()] as char).collect()
}

fn hash(s: &str) -> String {
    Sha256::digest(s.as_bytes()).iter().map(|b| format!("{b:02x}")).collect()
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

#[derive(Serialize, Deserialize, Clone)]
struct Meta {
    id: String,
    name: String,
    count: usize,
    created: u64,
    /// sha256 of the key the uploader got. only they can delete the pack
    key: String,
}

#[derive(Serialize, Deserialize, Clone)]
struct Seen {
    pack: String,
    n: usize,
}

/// a few tries per address per hour, so one person can't fill the disk or the picture map
struct Limits {
    hits: HashMap<(String, &'static str), (Instant, u32)>,
}

impl Limits {
    fn ok(&mut self, ip: &str, what: &'static str, per_hour: u32) -> bool {
        // don't let the table grow forever
        if self.hits.len() > 50_000 {
            self.hits.retain(|_, v| v.0.elapsed() < Duration::from_secs(3600));
        }
        let e = self.hits.entry((ip.to_string(), what)).or_insert((Instant::now(), 0));
        if e.0.elapsed() > Duration::from_secs(3600) {
            *e = (Instant::now(), 0);
        }
        e.1 += 1;
        e.1 <= per_hour
    }
}

struct Store {
    root: PathBuf,
    groups: Mutex<()>,
    /// bytes in the data folder
    used: Mutex<u64>,
}

impl Store {
    fn pack_dir(&self, id: &str) -> PathBuf {
        self.root.join("packs").join(id)
    }
    fn meta(&self, id: &str) -> Option<Meta> {
        if !is_id(id) {
            return None;
        }
        serde_json::from_slice(&std::fs::read(self.pack_dir(id).join("meta.json")).ok()?).ok()
    }
    /// write aside and rename in, so a crash never leaves half a file
    fn write(path: &Path, data: &[u8]) -> std::io::Result<()> {
        let tmp = path.with_extension("tmp");
        std::fs::write(&tmp, data)?;
        std::fs::rename(&tmp, path)
    }
    /// sent stickers are kept in a few hundred group files, not a file each: a million tiny files would eat the disk in blocks
    fn group(&self, media: &str) -> PathBuf {
        self.root.join("media").join(format!("{}.json", media[..2.min(media.len())].to_ascii_lowercase()))
    }
    fn read_group(&self, media: &str) -> HashMap<String, Seen> {
        std::fs::read(self.group(media)).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
    }
    fn seen(&self, media: &str) -> Option<Seen> {
        if !is_media(media) {
            return None;
        }
        self.read_group(media).remove(media)
    }
    /// the first word on a picture stays
    fn remember(&self, media: &str, s: Seen) -> std::io::Result<()> {
        let mut g = self.read_group(media);
        if g.contains_key(media) {
            return Ok(());
        }
        g.insert(media.into(), s);
        Store::write(&self.group(media), &serde_json::to_vec(&g).unwrap())
    }
}

/// how much the data folder takes, counted once at start and then kept up as packs come and go
fn size_of(p: &Path) -> u64 {
    let Ok(rd) = std::fs::read_dir(p) else { return 0 };
    rd.flatten().map(|e| match e.metadata() {
        Ok(m) if m.is_dir() => size_of(&e.path()),
        Ok(m) => m.len(),
        _ => 0,
    }).sum()
}

/// any picture in, a clean lossless webp out (a third smaller than png). redrawing also drops anything hidden inside the file
fn clean_picture(b: &[u8]) -> Result<Vec<u8>, String> {
    if b.len() > MAX_IN {
        return Err("a picture is too big".into());
    }
    let img = image::ImageReader::new(Cursor::new(b)).with_guessed_format().map_err(|e| e.to_string())?;
    let (w, h) = img.into_dimensions().map_err(|_| "not a picture".to_string())?;
    if w == 0 || h == 0 || w > 4096 || h > 4096 {
        return Err("a picture has an odd size".into());
    }
    let img = image::ImageReader::new(Cursor::new(b)).with_guessed_format().map_err(|e| e.to_string())?.decode().map_err(|_| "not a picture".to_string())?;
    let img = if w > SIDE || h > SIDE { img.resize(SIDE, SIDE, image::imageops::FilterType::Lanczos3) } else { img };
    let rgba = img.to_rgba8();
    let mut out = Vec::new();
    image::codecs::webp::WebPEncoder::new_lossless(&mut out)
        .encode(&rgba, rgba.width(), rgba.height(), image::ExtendedColorType::Rgba8)
        .map_err(|e| e.to_string())?;
    Ok(out)
}

fn reply(r: Request, code: u16, body: Value) {
    let h = |k: &str, v: &str| Header::from_bytes(k.as_bytes(), v.as_bytes()).unwrap();
    let _ = r.respond(
        Response::from_string(body.to_string())
            .with_status_code(code)
            .with_header(h("Content-Type", "application/json"))
            .with_header(h("Cache-Control", "no-store")),
    );
}

fn fail(r: Request, code: u16, why: &str) {
    reply(r, code, json!({ "error": why }));
}

fn body(r: &mut Request, limit: usize) -> Result<Value, &'static str> {
    if r.body_length().is_some_and(|n| n > limit) {
        return Err("too big");
    }
    let mut b = Vec::new();
    r.as_reader().take(limit as u64 + 1).read_to_end(&mut b).map_err(|_| "bad body")?;
    if b.len() > limit {
        return Err("too big");
    }
    serde_json::from_slice(&b).map_err(|_| "bad json")
}

/// the proxy in front tells us who is really asking. without it, the socket address
fn who(r: &Request) -> String {
    r.headers()
        .iter()
        .find(|h| h.field.equiv("CF-Connecting-IP"))
        .or_else(|| r.headers().iter().find(|h| h.field.equiv("X-Real-IP")))
        .map(|h| h.value.as_str().chars().take(64).collect())
        .unwrap_or_else(|| r.remote_addr().map(|a| a.ip().to_string()).unwrap_or_default())
}

fn handle(mut r: Request, store: &Store, limits: &Mutex<Limits>) {
    let ip = who(&r);
    let url = r.url().split('?').next().unwrap_or("").to_string();
    let parts: Vec<&str> = url.trim_matches('/').split('/').collect();
    let method = r.method().clone();
    match (method, parts.as_slice()) {
        // a new pack: {name, stickers: [base64...]} -> {id, key}
        (Method::Post, ["v1", "packs"]) => {
            if !limits.lock().unwrap().ok(&ip, "pack", 10) {
                return fail(r, 429, "too many packs, try in an hour");
            }
            if *store.used.lock().unwrap() > DISK {
                return fail(r, 507, "the server is full, new packs are off for now");
            }
            let v = match body(&mut r, MAX_BODY) {
                Ok(v) => v,
                Err(e) => return fail(r, 400, e),
            };
            let name: String = v["name"].as_str().unwrap_or("").chars().filter(|c| !c.is_control()).take(40).collect();
            let name = if name.trim().is_empty() { "stickers".to_string() } else { name.trim().to_string() };
            let list = v["stickers"].as_array().cloned().unwrap_or_default();
            if list.is_empty() || list.len() > MAX_STICKERS {
                return fail(r, 400, "a pack holds 1 to 120 stickers");
            }
            let mut pics = Vec::with_capacity(list.len());
            for s in &list {
                let Some(b) = s.as_str().and_then(|s| base64::engine::general_purpose::STANDARD.decode(s).ok()) else {
                    return fail(r, 400, "a sticker isn't base64");
                };
                match clean_picture(&b) {
                    Ok(p) => pics.push(p),
                    Err(e) => return fail(r, 400, &e),
                }
            }
            let id = random(10);
            let key = random(32);
            let dir = store.pack_dir(&id);
            let saved = (|| -> std::io::Result<()> {
                std::fs::create_dir_all(&dir)?;
                for (n, p) in pics.iter().enumerate() {
                    Store::write(&dir.join(format!("{n}.webp")), p)?;
                }
                let meta = Meta { id: id.clone(), name: name.clone(), count: pics.len(), created: now(), key: hash(&key) };
                Store::write(&dir.join("meta.json"), &serde_json::to_vec(&meta).unwrap())
            })();
            if saved.is_err() {
                let _ = std::fs::remove_dir_all(&dir);
                return fail(r, 500, "couldn't save the pack");
            }
            *store.used.lock().unwrap() += pics.iter().map(|p| p.len() as u64).sum::<u64>();
            println!("pack {id} \"{name}\" {} stickers from {ip}", pics.len());
            reply(r, 200, json!({ "id": id, "key": key, "name": name, "count": pics.len() }))
        }
        // more stickers for a pack you made: X-Key header, {stickers: [base64...]}.
        // big packs go up in parts, the host in front cuts off anything past ~10 mb in one request
        (Method::Post, ["v1", "packs", id, "add"]) => {
            if !limits.lock().unwrap().ok(&ip, "add", 200) {
                return fail(r, 429, "slow down");
            }
            let key = r.headers().iter().find(|h| h.field.equiv("X-Key")).map(|h| h.value.as_str().to_string()).unwrap_or_default();
            let Some(mut m) = store.meta(id) else { return fail(r, 404, "no such pack") };
            if key.is_empty() || hash(&key) != m.key {
                return fail(r, 403, "wrong key");
            }
            if *store.used.lock().unwrap() > DISK {
                return fail(r, 507, "the server is full, new packs are off for now");
            }
            let v = match body(&mut r, MAX_BODY) {
                Ok(v) => v,
                Err(e) => return fail(r, 400, e),
            };
            let list = v["stickers"].as_array().cloned().unwrap_or_default();
            if list.is_empty() || m.count + list.len() > MAX_STICKERS {
                return fail(r, 400, "a pack holds 1 to 120 stickers");
            }
            let mut pics = Vec::with_capacity(list.len());
            for s in &list {
                let Some(b) = s.as_str().and_then(|s| base64::engine::general_purpose::STANDARD.decode(s).ok()) else {
                    return fail(r, 400, "a sticker isn't base64");
                };
                match clean_picture(&b) {
                    Ok(p) => pics.push(p),
                    Err(e) => return fail(r, 400, &e),
                }
            }
            // two parts of one pack landing at once would number their stickers the same
            let _g = store.groups.lock().unwrap();
            let Some(fresh) = store.meta(id) else { return fail(r, 404, "no such pack") };
            m.count = fresh.count;
            let dir = store.pack_dir(id);
            for (i, p) in pics.iter().enumerate() {
                if Store::write(&dir.join(format!("{}.webp", m.count + i)), p).is_err() {
                    return fail(r, 500, "couldn't save the stickers");
                }
            }
            m.count += pics.len();
            if Store::write(&dir.join("meta.json"), &serde_json::to_vec(&m).unwrap()).is_err() {
                return fail(r, 500, "couldn't save the pack");
            }
            *store.used.lock().unwrap() += pics.iter().map(|p| p.len() as u64).sum::<u64>();
            reply(r, 200, json!({ "id": m.id, "count": m.count }))
        }
        // what's in a pack
        (Method::Get, ["v1", "packs", id]) => match store.meta(id) {
            Some(m) => reply(r, 200, json!({ "id": m.id, "name": m.name, "count": m.count })),
            None => fail(r, 404, "no such pack"),
        },
        // one sticker picture. public and never changes, so it can be cached forever
        (Method::Get, ["v1", "packs", id, file]) => {
            let n = file.strip_suffix(".webp").and_then(|n| n.parse::<usize>().ok());
            match (store.meta(id), n) {
                (Some(m), Some(n)) if n < m.count => match std::fs::read(store.pack_dir(id).join(format!("{n}.webp"))) {
                    Ok(b) => {
                        let h = |k: &str, v: &str| Header::from_bytes(k.as_bytes(), v.as_bytes()).unwrap();
                        let _ = r.respond(
                            Response::from_data(b)
                                .with_header(h("Content-Type", "image/webp"))
                                .with_header(h("Cache-Control", "public, max-age=31536000, immutable"))
                                .with_header(h("Access-Control-Allow-Origin", "*")),
                        );
                    }
                    Err(_) => fail(r, 404, "no such sticker"),
                },
                _ => fail(r, 404, "no such sticker"),
            }
        }
        // the uploader takes the pack down: X-Key header
        (Method::Delete, ["v1", "packs", id]) => {
            let key = r.headers().iter().find(|h| h.field.equiv("X-Key")).map(|h| h.value.as_str().to_string()).unwrap_or_default();
            match store.meta(id) {
                Some(m) if !key.is_empty() && hash(&key) == m.key => {
                    let freed = size_of(&store.pack_dir(id));
                    let _ = std::fs::remove_dir_all(store.pack_dir(id));
                    let mut u = store.used.lock().unwrap();
                    *u = u.saturating_sub(freed);
                    println!("pack {id} deleted");
                    reply(r, 200, json!({ "ok": true }))
                }
                Some(_) => fail(r, 403, "wrong key"),
                None => fail(r, 404, "no such pack"),
            }
        }
        // "this spaceten picture is sticker n of that pack". the first word on a picture stays
        (Method::Post, ["v1", "media"]) => {
            if !limits.lock().unwrap().ok(&ip, "media", 1200) {
                return fail(r, 429, "slow down");
            }
            let v = match body(&mut r, 4096) {
                Ok(v) => v,
                Err(e) => return fail(r, 400, e),
            };
            let (media, pack, n) = (v["media"].as_str().unwrap_or(""), v["pack"].as_str().unwrap_or(""), v["n"].as_u64().unwrap_or(u64::MAX) as usize);
            match store.meta(pack) {
                Some(m) if is_media(media) && n < m.count => {
                    // two writers on one group file would lose an entry, so they take turns
                    let _g = store.groups.lock().unwrap();
                    let _ = store.remember(media, Seen { pack: pack.into(), n });
                    reply(r, 200, json!({ "ok": true }))
                }
                _ => fail(r, 400, "unknown pack or sticker"),
            }
        }
        // which of these spaceten pictures are stickers: {ids: [...]} -> {id: {pack, n, name}}
        (Method::Post, ["v1", "lookup"]) => {
            if !limits.lock().unwrap().ok(&ip, "lookup", 6000) {
                return fail(r, 429, "slow down");
            }
            let v = match body(&mut r, 64 * 1024) {
                Ok(v) => v,
                Err(e) => return fail(r, 400, e),
            };
            let mut out = serde_json::Map::new();
            let mut names: HashMap<String, Option<String>> = HashMap::new();
            for id in v["ids"].as_array().into_iter().flatten().take(MAX_LOOKUP).filter_map(|x| x.as_str()) {
                let Some(s) = store.seen(id) else { continue };
                // a pack that was taken down doesn't count anymore
                let name = names.entry(s.pack.clone()).or_insert_with(|| store.meta(&s.pack).map(|m| m.name)).clone();
                if let Some(name) = name {
                    out.insert(id.into(), json!({ "pack": s.pack, "n": s.n, "name": name }));
                }
            }
            reply(r, 200, Value::Object(out))
        }
        // a link someone sent: a small page that says what this is
        (Method::Get, ["p", id]) => {
            let html = match store.meta(id) {
                Some(m) => {
                    let name = m.name.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;");
                    let pics: String = (0..m.count.min(30)).map(|n| format!("<img src=\"/v1/packs/{id}/{n}.webp\" alt=\"\">")).collect();
                    format!("<!doctype html><meta charset=utf-8><meta name=viewport content=\"width=device-width\"><title>{name}</title>\
                        <style>body{{font:15px system-ui,sans-serif;background:#1e1f22;color:#ddd;max-width:640px;margin:40px auto;padding:0 16px}}\
                        div{{display:flex;flex-wrap:wrap;gap:8px}}img{{width:88px;height:88px;object-fit:contain}}small{{color:#999}}</style>\
                        <h2>{name}</h2><small>{} стикеров · набор для spaceten web desktop. вставь эту ссылку в «стикеры → + пак → по ссылке» / a sticker pack for spaceten web desktop, paste this link into \"stickers → + pack → by link\"</small><p><div>{pics}</div>",
                        m.count)
                }
                None => "<!doctype html><meta charset=utf-8><title>no pack</title><p>такого набора нет / no such pack".into(),
            };
            let h = |k: &str, v: &str| Header::from_bytes(k.as_bytes(), v.as_bytes()).unwrap();
            let _ = r.respond(Response::from_string(html).with_header(h("Content-Type", "text/html; charset=utf-8")));
        }
        (Method::Get, [""]) => reply(r, 200, json!({ "ok": true, "what": "spaceten sticker packs" })),
        _ => fail(r, 404, "nothing here"),
    }
}

fn main() {
    let addr = std::env::var("STICKERS_ADDR").unwrap_or_else(|_| "127.0.0.1:8880".into());
    let root = PathBuf::from(std::env::var("STICKERS_DATA").unwrap_or_else(|_| "data".into()));
    std::fs::create_dir_all(root.join("packs")).expect("can't make the data folder");
    std::fs::create_dir_all(root.join("media")).expect("can't make the data folder");
    let server = Arc::new(Server::http(&addr).expect("can't listen"));
    let used = size_of(&root);
    println!("data takes {} mb", used >> 20);
    let store = Arc::new(Store { root, groups: Mutex::new(()), used: Mutex::new(used) });
    let limits = Arc::new(Mutex::new(Limits { hits: HashMap::new() }));
    println!("stickers on http://{addr}");
    // a few workers, uploads take a moment to redraw
    let workers: Vec<_> = (0..4)
        .map(|_| {
            let (server, store, limits) = (server.clone(), store.clone(), limits.clone());
            std::thread::spawn(move || {
                for r in server.incoming_requests() {
                    // one bad request must not take the worker down with it
                    let _ = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| handle(r, &store, &limits)));
                }
            })
        })
        .collect();
    for w in workers {
        let _ = w.join();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ids() {
        assert!(is_id(&random(10)));
        assert!(!is_id("../x") && !is_id("ab") && !is_id("a/b/c/d/e"));
        assert!(is_media("9358a089-684b-4bfe-89c8-afbf6b918be1") && !is_media("../../etc"));
    }

    #[test]
    fn pictures() {
        let mut png = Vec::new();
        image::RgbaImage::from_pixel(600, 300, image::Rgba([255, 0, 0, 128])).write_to(&mut Cursor::new(&mut png), image::ImageFormat::Png).unwrap();
        let out = clean_picture(&png).unwrap();
        assert_eq!(&out[8..12], b"WEBP");
        let img = image::load_from_memory(&out).unwrap();
        assert_eq!((img.width(), img.height()), (256, 128));
        assert!(clean_picture(b"nope").is_err());
    }
}
