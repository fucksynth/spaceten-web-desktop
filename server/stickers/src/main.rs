//! shared sticker packs for spaceten web desktop.
//! a pack goes up once and gets a short id. whoever has the id can see it, there's no list of all packs.
//! when a sticker is sent in a chat, the app tells us which spaceten picture it became, so the other side
//! can ask "is this picture a sticker, and from which pack?"
//!
//! what people send each other is none of our business, so we never learn the ids of pictures in chats:
//! a sent sticker is stored as a hash, and a question is only the first 4 letters of a hash. we hand back every sticker
//! that starts like that and the app finds its own at home. an ordinary photo looks to us like any of thousands others.
//!
//! plain http on purpose: the host in front of it (amvera, or cloudflare) does the https part.
//! everything lives in files under one folder, no database to look after

use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, HashMap};
use std::io::{Cursor, ErrorKind, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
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
/// how many pictures one lookup may ask about
const MAX_LOOKUP: usize = 200;
/// sent stickers we remember. about 40 bytes of memory each, so this is ~80 mb at the very worst
const MAX_SEEN: usize = 2_000_000;
/// one address may upload this much in an hour
const BYTES_PER_HOUR: u64 = 80 << 20;
/// one piece of a whole-pack download. the host in front doesn't like answers past ~10 mb
const PIECE: usize = 6 << 20;
/// past this the server takes no new packs, the old ones keep working. the cheap plan has 5 gb
const DISK: u64 = 4_500 << 20;
/// requests answered at once. they mostly wait for somebody's slow line, not for the cpu
const WORKERS: usize = 16;
/// uploads taken at once, the rest wait their turn. fewer than WORKERS, so they never stop the small questions
const UPLOADS: usize = 4;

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

/// how the old version kept a sent sticker, one json file per first two letters of the id
#[derive(Deserialize)]
struct OldSeen {
    pack: String,
    n: usize,
}

/// a picture's id as we keep it: the first half of its sha256. the id is random, so there's no way back from this
fn mark(media: &str) -> u128 {
    u128::from_be_bytes(Sha256::digest(media.to_ascii_lowercase().as_bytes())[..16].try_into().unwrap())
}

fn hex(s: &str, len: usize) -> Option<u128> {
    (s.len() == len && s.bytes().all(|c| c.is_ascii_hexdigit())).then(|| u128::from_str_radix(s, 16).ok()).flatten()
}

/// a few tries per address per hour, so one person can't fill the disk or the picture map
#[derive(Default)]
struct Limits {
    hits: HashMap<(String, &'static str), (Instant, u64)>,
}

impl Limits {
    fn take(&mut self, ip: &str, what: &'static str, n: u64, per_hour: u64) -> bool {
        // don't let the table grow forever
        if self.hits.len() > 50_000 {
            self.hits.retain(|_, v| v.0.elapsed() < Duration::from_secs(3600));
        }
        let e = self.hits.entry((ip.to_string(), what)).or_insert((Instant::now(), 0));
        if e.0.elapsed() > Duration::from_secs(3600) {
            *e = (Instant::now(), 0);
        }
        // whoever asks says how big the upload is, a made up number must not wrap around to zero
        e.1 = e.1.saturating_add(n);
        e.1 <= per_hour
    }
}

/// lets only so many in at once
struct Gate {
    free: Mutex<usize>,
    freed: Condvar,
}

/// a place behind the gate, given back when dropped
struct Pass<'a>(&'a Gate);

impl Gate {
    fn enter(&self) -> Pass<'_> {
        let mut n = self.free.lock().unwrap_or_else(|e| e.into_inner());
        while *n == 0 {
            n = self.freed.wait(n).unwrap_or_else(|e| e.into_inner());
        }
        *n -= 1;
        Pass(self)
    }
}

impl Drop for Pass<'_> {
    fn drop(&mut self) {
        *self.0.free.lock().unwrap_or_else(|e| e.into_inner()) += 1;
        self.0.freed.notify_one();
    }
}

/// everything small lives in memory, the disk is only for pictures and for surviving a restart
struct State {
    packs: HashMap<String, Meta>,
    /// hash of a spaceten picture -> index into `names`, sticker number. sorted, so "starts with" is one quick walk
    seen: BTreeMap<u128, (u32, u8)>,
    names: Vec<String>,
    index: HashMap<String, u32>,
    /// one line per sent sticker, only ever added to
    log: std::fs::File,
    /// bytes in the data folder
    used: u64,
    limits: Limits,
}

struct Store {
    root: PathBuf,
    state: Mutex<State>,
    /// one change to the files of a ready pack at a time. taken before `state`, never after,
    /// so nobody who only asks something waits for the disk
    files: Mutex<()>,
    uploads: Gate,
    /// whoever may take any pack down, for complaints. off without STICKERS_ADMIN
    admin: Option<String>,
}

impl State {
    fn name(&mut self, pack: &str) -> u32 {
        if let Some(i) = self.index.get(pack) {
            return *i;
        }
        let i = self.names.len() as u32;
        self.names.push(pack.into());
        self.index.insert(pack.into(), i);
        i
    }
    /// the first word on a picture stays, for as long as its pack is there.
    /// the app sends the same picture again after a pack was taken down and shared anew, then the new pack counts
    fn remember(&mut self, m: u128, pack: &str, n: usize) {
        match self.seen.get(&m) {
            Some(at) if self.packs.contains_key(&self.names[at.0 as usize]) => return,
            None if self.seen.len() >= MAX_SEEN => return,
            _ => {}
        }
        let i = self.name(pack);
        self.seen.insert(m, (i, n as u8));
        let line = format!("{m:032x} {pack} {n}\n");
        self.used += line.len() as u64;
        if let Err(e) = self.log.write_all(line.as_bytes()) {
            eprintln!("couldn't write down a sent sticker: {e}");
        }
    }
    /// a pack that was taken down doesn't count anymore
    fn sticker(&self, at: (u32, u8)) -> Option<Value> {
        let m = self.packs.get(&self.names[at.0 as usize])?;
        Some(json!({ "pack": m.id, "n": at.1, "name": m.name }))
    }
}

impl Store {
    fn open(root: PathBuf, admin: Option<String>) -> std::io::Result<Store> {
        std::fs::create_dir_all(root.join("packs"))?;
        let mut packs = HashMap::new();
        for e in std::fs::read_dir(root.join("packs"))?.flatten() {
            let meta = match std::fs::read(e.path().join("meta.json")) {
                Ok(b) => serde_json::from_slice::<Meta>(&b).ok(),
                // an upload that never finished
                Err(why) if why.kind() == ErrorKind::NotFound => {
                    let _ = std::fs::remove_dir_all(e.path());
                    continue;
                }
                Err(_) => None,
            };
            match meta {
                Some(m) if is_id(&m.id) => drop(packs.insert(m.id.clone(), m)),
                // a bad disk or a damaged file is no reason to throw somebody's pack away
                _ => eprintln!("can't read {}, left it as it is", e.path().display()),
            }
        }
        let path = root.join("seen.log");
        // a few damaged bytes must not cost all the other lines
        let text = match std::fs::read(&path) {
            Ok(b) => String::from_utf8_lossy(&b).into_owned(),
            Err(e) if e.kind() == ErrorKind::NotFound => String::new(),
            Err(e) => return Err(e),
        };
        let mut log = std::fs::OpenOptions::new().create(true).append(true).open(&path)?;
        // a crash can cut the last line short. "12" may have become "1", so it doesn't count,
        // and it gets a mark and an end, or the next line would stick to it
        let whole = text.rfind('\n').map_or(0, |i| i + 1);
        if whole < text.len() {
            let _ = log.write_all(b"?\n");
        }
        let mut st = State { packs, seen: BTreeMap::new(), names: vec![], index: HashMap::new(), log, used: 0, limits: Limits::default() };
        let (mut lines, mut kept) = (0usize, 0usize);
        for l in text[..whole].lines() {
            lines += 1;
            let mut p = l.split(' ');
            let (Some(m), Some(pack), Some(n)) = (p.next().and_then(|h| hex(h, 32)), p.next(), p.next().and_then(|n| n.parse::<u8>().ok())) else { continue };
            if st.packs.contains_key(pack) && !st.seen.contains_key(&m) {
                let i = st.name(pack);
                st.seen.insert(m, (i, n));
                kept += 1;
            }
        }
        // mostly leftovers of packs that are gone? write it again without them
        if lines > 1000 && kept * 2 < lines {
            let fresh: String = st.seen.iter().map(|(m, (i, n))| format!("{m:032x} {} {n}\n", st.names[*i as usize])).collect();
            Store::write(&path, fresh.as_bytes())?;
            st.log = std::fs::OpenOptions::new().append(true).open(&path)?;
        }
        // the old version knew real picture ids. they turn into hashes once, and the files with ids go away
        let old = root.join("media");
        if old.is_dir() {
            for e in std::fs::read_dir(&old)?.flatten() {
                let g: HashMap<String, OldSeen> = std::fs::read(e.path()).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
                for (media, s) in g {
                    if st.packs.get(&s.pack).is_some_and(|m| s.n < m.count) {
                        st.remember(mark(&media), &s.pack, s.n);
                    }
                }
            }
            st.log.sync_all()?;
            std::fs::remove_dir_all(&old)?;
        }
        st.used = size_of(&root);
        Ok(Store { root, state: Mutex::new(st), files: Mutex::new(()), uploads: Gate { free: Mutex::new(UPLOADS), freed: Condvar::new() }, admin })
    }
    /// a request that panicked while holding it must not stop all the others
    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(|e| e.into_inner())
    }
    fn files(&self) -> MutexGuard<'_, ()> {
        self.files.lock().unwrap_or_else(|e| e.into_inner())
    }
    fn meta(&self, id: &str) -> Option<Meta> {
        self.state().packs.get(id).cloned()
    }
    fn pack_dir(&self, id: &str) -> PathBuf {
        self.root.join("packs").join(id)
    }
    /// write aside, wait for the disk and rename in, so a crash never leaves half a file
    fn write(path: &Path, data: &[u8]) -> std::io::Result<()> {
        let tmp = path.with_extension("tmp");
        let mut f = std::fs::File::create(&tmp)?;
        f.write_all(data)?;
        f.sync_all()?;
        drop(f);
        std::fs::rename(&tmp, path)
    }
    /// is this the uploader of the pack, or the one who runs the server
    fn may(&self, m: &Meta, key: &str) -> bool {
        !key.is_empty() && (hash(key) == m.key || self.admin.as_ref().is_some_and(|a| hash(a) == hash(key)))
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

/// a webp with nothing but the picture in it: no metadata, no animation, no tail after the end
fn bare_webp(b: &[u8]) -> bool {
    if b.len() < 20 || &b[..4] != b"RIFF" || &b[8..12] != b"WEBP" || u32::from_le_bytes(b[4..8].try_into().unwrap()) as usize != b.len() - 8 {
        return false;
    }
    let mut at = 12;
    while at + 8 <= b.len() {
        if ![b"VP8 ", b"VP8L", b"VP8X", b"ALPH"].iter().any(|k| *k == &b[at..at + 4]) {
            return false;
        }
        let n = u32::from_le_bytes(b[at + 4..at + 8].try_into().unwrap()) as usize;
        at += 8 + n + (n & 1);
    }
    at == b.len()
}

/// any picture in, a clean webp out. redrawing drops anything hidden inside the file.
/// a small webp with only a picture inside stays as it came: the app already squeezed it, and redrawing would make it bigger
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
    if w <= SIDE && h <= SIDE && bare_webp(b) {
        return Ok(b.to_vec());
    }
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

fn raw(r: &mut Request, limit: usize) -> Result<Vec<u8>, &'static str> {
    if r.body_length().is_some_and(|n| n > limit) {
        return Err("too big");
    }
    let mut b = Vec::new();
    r.as_reader().take(limit as u64 + 1).read_to_end(&mut b).map_err(|_| "bad body")?;
    if b.len() > limit {
        return Err("too big");
    }
    Ok(b)
}

fn body(r: &mut Request, limit: usize) -> Result<Value, &'static str> {
    serde_json::from_slice(&raw(r, limit)?).map_err(|_| "bad json")
}

fn header(r: &Request, name: &'static str) -> Option<String> {
    r.headers().iter().find(|h| h.field.equiv(name)).map(|h| h.value.as_str().to_string())
}

/// the proxy in front tells us who is really asking. amvera's is envoy, it writes the first one itself.
/// in a forwarded-for list only the last address is the proxy's own word, the rest anyone can make up
fn who(r: &Request) -> String {
    header(r, "X-Envoy-External-Address")
        .or_else(|| header(r, "X-Real-IP"))
        .or_else(|| header(r, "X-Forwarded-For").and_then(|v| v.rsplit(',').next().map(|x| x.trim().to_string())))
        .filter(|s| !s.is_empty())
        .map(|s| s.chars().take(64).collect())
        .unwrap_or_else(|| r.remote_addr().map(|a| a.ip().to_string()).unwrap_or_default())
}

/// the stickers of an upload, checked and cleaned. `have` is how many the pack already holds
fn pictures(r: &mut Request, store: &Store, ip: &str, have: usize) -> Result<(Value, Vec<Vec<u8>>), (u16, String)> {
    let size = r.body_length();
    if size.is_some_and(|n| n > MAX_BODY) {
        return Err((400, "too big".into()));
    }
    let slow = || (429, "too much at once, try in an hour".to_string());
    {
        let mut st = store.state();
        if st.used > DISK {
            return Err((507, "the server is full, new packs are off for now".into()));
        }
        if !st.limits.take(ip, "bytes", size.unwrap_or(0) as u64, BYTES_PER_HOUR) {
            return Err(slow());
        }
    }
    let _pass = store.uploads.enter();
    let b = raw(r, MAX_BODY).map_err(|e| (400, e.to_string()))?;
    // sent in chunks, so the size is only known now
    if size.is_none() && !store.state().limits.take(ip, "bytes", b.len() as u64, BYTES_PER_HOUR) {
        return Err(slow());
    }
    let v: Value = serde_json::from_slice(&b).map_err(|_| (400, "bad json".to_string()))?;
    drop(b);
    let list = v["stickers"].as_array().map(Vec::as_slice).unwrap_or_default();
    if list.is_empty() || have + list.len() > MAX_STICKERS {
        return Err((400, "a pack holds 1 to 120 stickers".into()));
    }
    let mut pics = Vec::with_capacity(list.len());
    for s in list {
        let b = s.as_str().and_then(|s| base64::engine::general_purpose::STANDARD.decode(s).ok()).ok_or((400, "a sticker isn't base64".to_string()))?;
        pics.push(clean_picture(&b).map_err(|e| (400, e))?);
    }
    Ok((v, pics))
}

fn handle(mut r: Request, store: &Store) {
    let ip = who(&r);
    let ok = |what, per_hour| store.state().limits.take(&ip, what, 1, per_hour);
    let query = r.url().split_once('?').map(|q| q.1.to_string()).unwrap_or_default();
    let url = r.url().split('?').next().unwrap_or("").to_string();
    let parts: Vec<&str> = url.trim_matches('/').split('/').collect();
    let method = r.method().clone();
    match (method, parts.as_slice()) {
        // a new pack: {name, stickers: [base64...]} -> {id, key}
        (Method::Post, ["v1", "packs"]) => {
            if !ok("pack", 10) {
                return fail(r, 429, "too many packs, try in an hour");
            }
            let (v, pics) = match pictures(&mut r, store, &ip, 0) {
                Ok(x) => x,
                Err((code, why)) => return fail(r, code, &why),
            };
            let name: String = v["name"].as_str().unwrap_or("").chars().filter(|c| !c.is_control()).take(40).collect();
            let name = if name.trim().is_empty() { "stickers".to_string() } else { name.trim().to_string() };
            let id = random(10);
            let key = random(32);
            let dir = store.pack_dir(&id);
            let meta = Meta { id: id.clone(), name: name.clone(), count: pics.len(), created: now(), key: hash(&key) };
            let saved = (|| -> std::io::Result<()> {
                std::fs::create_dir_all(&dir)?;
                for (n, p) in pics.iter().enumerate() {
                    // nobody looks in here until meta.json is there, so no need to write these aside
                    std::fs::write(dir.join(format!("{n}.webp")), p)?;
                }
                Store::write(&dir.join("meta.json"), &serde_json::to_vec(&meta).unwrap())
            })();
            if saved.is_err() {
                let _ = std::fs::remove_dir_all(&dir);
                return fail(r, 500, "couldn't save the pack");
            }
            {
                let mut st = store.state();
                st.used += pics.iter().map(|p| p.len() as u64).sum::<u64>();
                st.packs.insert(id.clone(), meta);
            }
            println!("pack {id} \"{name}\" {} stickers from {ip}", pics.len());
            reply(r, 200, json!({ "id": id, "key": key, "name": name, "count": pics.len() }))
        }
        // more stickers for a pack you made: X-Key header, {stickers: [base64...]}.
        // big packs go up in parts, the host in front cuts off anything past ~10 mb in one request
        (Method::Post, ["v1", "packs", id, "add"]) => {
            if !ok("add", 200) {
                return fail(r, 429, "slow down");
            }
            let Some(m) = store.meta(id) else { return fail(r, 404, "no such pack") };
            if hash(&header(&r, "X-Key").unwrap_or_default()) != m.key {
                return fail(r, 403, "wrong key");
            }
            let (_, pics) = match pictures(&mut r, store, &ip, m.count) {
                Ok(x) => x,
                Err((code, why)) => return fail(r, code, &why),
            };
            // two parts of one pack landing at once would number their stickers the same, so this bit is one at a time
            let turn = store.files();
            let Some(mut m) = store.meta(id) else { return fail(r, 404, "no such pack") };
            let first = m.count;
            if first + pics.len() > MAX_STICKERS {
                return fail(r, 400, "a pack holds 1 to 120 stickers");
            }
            m.count += pics.len();
            let dir = store.pack_dir(id);
            // the new numbers aren't given out until the count goes up
            let saved = pics.iter().enumerate()
                .try_for_each(|(i, p)| std::fs::write(dir.join(format!("{}.webp", first + i)), p))
                .and_then(|_| Store::write(&dir.join("meta.json"), &serde_json::to_vec(&m).unwrap()));
            if saved.is_err() {
                for n in first..m.count {
                    let _ = std::fs::remove_file(dir.join(format!("{n}.webp")));
                }
                return fail(r, 500, "couldn't save the stickers");
            }
            {
                let mut st = store.state();
                st.used += pics.iter().map(|p| p.len() as u64).sum::<u64>();
                st.packs.insert(m.id.clone(), m.clone());
            }
            drop(turn);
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
        // a whole pack in one go: for each sticker four bytes of length (little end first) and the webp itself.
        // starts at ?from=n and stops when the piece is full, X-Count says how many stickers the pack has
        (Method::Get, ["v2", "packs", id, "all"]) => {
            if !ok("all", 600) {
                return fail(r, 429, "slow down");
            }
            let Some(m) = store.meta(id) else { return fail(r, 404, "no such pack") };
            let from = query.split('&').find_map(|p| p.strip_prefix("from=")).and_then(|n| n.parse::<usize>().ok()).unwrap_or(0);
            let mut out = Vec::new();
            for n in from..m.count {
                let Ok(b) = std::fs::read(store.pack_dir(id).join(format!("{n}.webp"))) else { return fail(r, 404, "no such sticker") };
                if !out.is_empty() && out.len() + b.len() > PIECE {
                    break;
                }
                out.extend((b.len() as u32).to_le_bytes());
                out.extend(b);
            }
            let h = |k: &str, v: &str| Header::from_bytes(k.as_bytes(), v.as_bytes()).unwrap();
            let _ = r.respond(Response::from_data(out).with_header(h("Content-Type", "application/octet-stream")).with_header(h("X-Count", &m.count.to_string())));
        }
        // the uploader takes the pack down: X-Key header. the server's owner can too
        (Method::Delete, ["v1", "packs", id]) => {
            let key = header(&r, "X-Key").unwrap_or_default();
            match store.meta(id) {
                Some(m) if store.may(&m, &key) => {
                    let turn = store.files();
                    let dir = store.pack_dir(id);
                    // meta.json goes first: without it the pack is gone for good, even if some pictures get stuck until a restart.
                    // and if it won't go, say so, or the pack would be back after one
                    if std::fs::remove_file(dir.join("meta.json")).is_err_and(|e| e.kind() != ErrorKind::NotFound) {
                        return fail(r, 500, "couldn't delete the pack");
                    }
                    let gone = store.state().packs.remove(*id);
                    // the same request twice at once frees the space only once
                    if gone.is_some() {
                        let freed = size_of(&dir);
                        if std::fs::remove_dir_all(&dir).is_ok() {
                            let mut st = store.state();
                            st.used = st.used.saturating_sub(freed);
                        }
                        println!("pack {id} deleted");
                    }
                    drop(turn);
                    reply(r, 200, json!({ "ok": true }))
                }
                Some(_) => fail(r, 403, "wrong key"),
                None => fail(r, 404, "no such pack"),
            }
        }
        // "the picture with this hash is sticker n of that pack". the first word on a picture stays.
        // v1 sent the real id, v2 sends only the hash: {h, pack, n}
        (Method::Post, [v @ ("v1" | "v2"), "media"]) => {
            let v2 = *v == "v2";
            if !ok("media", 1200) {
                return fail(r, 429, "slow down");
            }
            let v = match body(&mut r, 4096) {
                Ok(v) => v,
                Err(e) => return fail(r, 400, e),
            };
            let m = if v2 { v["h"].as_str().and_then(|h| hex(h, 32)) } else { v["media"].as_str().filter(|m| is_media(m)).map(mark) };
            let (pack, n) = (v["pack"].as_str().unwrap_or(""), v["n"].as_u64().unwrap_or(u64::MAX) as usize);
            let mut st = store.state();
            match (m, st.packs.get(pack).map(|p| p.count)) {
                (Some(m), Some(count)) if n < count => {
                    st.remember(m, pack, n);
                    drop(st);
                    reply(r, 200, json!({ "ok": true }))
                }
                _ => {
                    drop(st);
                    fail(r, 400, "unknown pack or sticker")
                }
            }
        }
        // the old question, with real ids: {ids: [...]} -> {id: {pack, n, name}}. nothing about it is written down
        (Method::Post, ["v1", "lookup"]) => {
            if !ok("lookup", 6000) {
                return fail(r, 429, "slow down");
            }
            let v = match body(&mut r, 64 * 1024) {
                Ok(v) => v,
                Err(e) => return fail(r, 400, e),
            };
            let st = store.state();
            let out: serde_json::Map<String, Value> = v["ids"].as_array().into_iter().flatten().take(MAX_LOOKUP)
                .filter_map(|x| x.as_str().filter(|s| is_media(s)))
                .filter_map(|id| Some((id.to_string(), st.sticker(*st.seen.get(&mark(id))?)?)))
                .collect();
            drop(st);
            reply(r, 200, Value::Object(out))
        }
        // the new question: {p: ["a1b2", ...]}, first 4 letters of each hash -> every sticker that starts like that
        (Method::Post, ["v2", "lookup"]) => {
            if !ok("lookup", 6000) {
                return fail(r, 429, "slow down");
            }
            let v = match body(&mut r, 64 * 1024) {
                Ok(v) => v,
                Err(e) => return fail(r, 400, e),
            };
            let st = store.state();
            let mut out = serde_json::Map::new();
            for p in v["p"].as_array().into_iter().flatten().take(MAX_LOOKUP).filter_map(|x| x.as_str().and_then(|p| hex(p, 4))) {
                let low = p << 112;
                for (m, at) in st.seen.range(low..=low | (u128::MAX >> 16)).take(500) {
                    if let Some(s) = st.sticker(*at) {
                        out.insert(format!("{m:032x}"), s);
                    }
                }
            }
            drop(st);
            reply(r, 200, Value::Object(out))
        }
        // what's on the server, for its owner: X-Key is STICKERS_ADMIN
        (Method::Get, ["v2", "admin", "packs"]) => {
            let key = header(&r, "X-Key").unwrap_or_default();
            if !ok("admin", 60) || !store.admin.as_ref().is_some_and(|a| hash(a) == hash(&key)) {
                return fail(r, 403, "wrong key");
            }
            let st = store.state();
            let mut list: Vec<&Meta> = st.packs.values().collect();
            list.sort_by_key(|m| m.created);
            let out = json!({ "used": st.used, "sent": st.seen.len(), "packs": list.iter().map(|m| json!({ "id": m.id, "name": m.name, "count": m.count, "created": m.created })).collect::<Vec<_>>() });
            drop(st);
            reply(r, 200, out)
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
    // short keys are guessable, and this one can delete everything
    let admin = std::env::var("STICKERS_ADMIN").ok().filter(|k| k.len() >= 16);
    let store = Arc::new(Store::open(root, admin).expect("can't open the data folder"));
    let server = Arc::new(Server::http(&addr).expect("can't listen"));
    {
        let st = store.state();
        println!("{} packs, {} sent stickers, {} mb", st.packs.len(), st.seen.len(), st.used >> 20);
    }
    println!("stickers on http://{addr}");
    let workers: Vec<_> = (0..WORKERS)
        .map(|_| {
            let (server, store) = (server.clone(), store.clone());
            std::thread::spawn(move || {
                loop {
                    match server.recv() {
                        // one bad request must not take the worker down with it
                        Ok(r) => drop(std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| handle(r, &store)))),
                        // the listener is gone and won't come back, the other workers would wait forever. let the host start us again
                        Err(e) => {
                            eprintln!("can't take connections anymore: {e}");
                            std::process::exit(1);
                        }
                    }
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
        // what's clean already stays byte for byte, anything extra gets it redrawn
        assert_eq!(clean_picture(&out).unwrap(), out);
        let mut tail = out.clone();
        tail.extend(b"hidden");
        assert!(!bare_webp(&tail) && clean_picture(&tail).map_or(true, |c| !c.ends_with(b"hidden")));
    }

    #[test]
    fn limits() {
        let mut l = Limits::default();
        assert!(l.take("a", "bytes", 10, 100) && !l.take("a", "bytes", u64::MAX, 100) && !l.take("a", "bytes", 1, 100));
        assert!(l.take("b", "bytes", 10, 100));
    }

    #[test]
    fn remembers() {
        let dir = std::env::temp_dir().join(format!("stickers-test-{}", random(8)));
        let pack = |id: &str| {
            std::fs::create_dir_all(dir.join("packs").join(id)).unwrap();
            let m = Meta { id: id.into(), name: "cats".into(), count: 3, created: 1, key: hash("k") };
            std::fs::write(dir.join("packs").join(id).join("meta.json"), serde_json::to_vec(&m).unwrap()).unwrap();
        };
        pack("abcdefgh");
        pack("gonegone");
        let (a, b) = ("9358a089-684b-4bfe-89c8-afbf6b918be1", "de3fca7d-c521-4ae2-a490-5f457018c621");
        // the old files with real ids move over and disappear
        std::fs::create_dir_all(dir.join("media")).unwrap();
        std::fs::write(dir.join("media/93.json"), format!("{{\"{a}\":{{\"pack\":\"abcdefgh\",\"n\":2}}}}")).unwrap();
        let s = Store::open(dir.clone(), Some("0123456789abcdef".into())).unwrap();
        assert!(!dir.join("media").exists() && !std::fs::read_to_string(dir.join("seen.log")).unwrap().contains(a));
        {
            let mut st = s.state();
            st.remember(mark(b), "gonegone", 0);
            // a second word on the same picture doesn't count
            st.remember(mark(a), "gonegone", 1);
            assert_eq!(st.sticker(st.seen[&mark(a)]).unwrap()["n"], 2);
            st.packs.remove("gonegone");
            assert!(st.sticker(st.seen[&mark(b)]).is_none());
            // its pack is gone, so the picture may get a new one
            st.remember(mark(b), "abcdefgh", 1);
            assert_eq!(st.sticker(st.seen[&mark(b)]).unwrap()["n"], 1);
        }
        let m = s.meta("abcdefgh").unwrap();
        assert!(s.may(&m, "k") && s.may(&m, "0123456789abcdef") && !s.may(&m, "") && !s.may(&m, "x"));
        drop(s);
        // and it's all there after a restart
        std::fs::remove_dir_all(dir.join("packs/gonegone")).unwrap();
        // a line cut short doesn't count and doesn't spoil the next one, a damaged pack isn't thrown away
        let log = dir.join("seen.log");
        let mut f = std::fs::OpenOptions::new().append(true).open(&log).unwrap();
        f.write_all(format!("{:032x} abcdefgh 1", mark("cut")).as_bytes()).unwrap();
        drop(f);
        std::fs::create_dir_all(dir.join("packs/damaged1")).unwrap();
        std::fs::write(dir.join("packs/damaged1/meta.json"), "{").unwrap();
        let s = Store::open(dir.clone(), None).unwrap();
        assert_eq!(s.state().seen.len(), 2);
        s.state().remember(mark("next"), "abcdefgh", 0);
        drop(s);
        let s = Store::open(dir.clone(), None).unwrap();
        assert_eq!(s.state().seen.len(), 3);
        assert!(!s.state().seen.contains_key(&mark("cut")) && dir.join("packs/damaged1").exists());
        drop(s);
        std::fs::remove_dir_all(dir).unwrap();
    }
}
