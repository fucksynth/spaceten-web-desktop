//! sticker packs. they live in a folder next to the settings, so every account sees the same ones.
//! the page asks for the list and gets the pictures from our own address; sending them is the page's job, it has your login

use crate::{dir, SITE};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::borrow::Cow;
use std::path::PathBuf;
use wry::http::Response;

/// where the page fetches the pictures from
pub const HOME: &str = "https://spaceten.localhost/stickers/";
/// a pack can't grow forever, and neither can the list of packs
const PACKS: usize = 60;
const ITEMS: usize = 200;
/// one picture. the page shrinks them to 256 pixels before saving, so this is a lot
const BIG: usize = 2 << 20;

#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Pack {
    pub id: String,
    pub name: String,
    /// file names in the order you see them
    pub items: Vec<String>,
}

fn root() -> PathBuf {
    dir().join("stickers")
}

fn load() -> Vec<Pack> {
    let mut v: Vec<Pack> = std::fs::read(root().join("packs.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
    v.retain(|p| clean(&p.id));
    for p in &mut v {
        p.items.retain(|f| clean(f));
    }
    v
}

fn save(v: &[Pack]) {
    let r = root();
    let _ = std::fs::create_dir_all(&r);
    let tmp = r.join("packs.json.tmp");
    if std::fs::write(&tmp, serde_json::to_vec_pretty(v).unwrap_or_default()).is_ok() {
        let _ = std::fs::rename(&tmp, r.join("packs.json"));
    }
}

/// names that are safe to use as a folder or a file: letters, digits, dash, dot, and no ".." tricks
fn clean(s: &str) -> bool {
    !s.is_empty() && s.len() <= 64 && !s.starts_with('.') && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.')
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
    json!(load().iter().map(|p| json!({"id": p.id, "name": p.name, "items": p.items.iter().map(|f| json!({"file": f, "url": format!("{HOME}{}/{f}", p.id)})).collect::<Vec<_>>()})).collect::<Vec<_>>())
}

/// one thing the page asked for. answers with the new list, or an error to show
pub fn act(v: &Value) -> Result<Value, String> {
    let mut packs = load();
    let find = |packs: &[Pack], id: &Value| packs.iter().position(|p| Some(p.id.as_str()) == id.as_str());
    match v["do"].as_str() {
        Some("list") => {}
        Some("new") => {
            if packs.len() >= PACKS {
                return Err(tr!("слишком много паков", "too many packs").into());
            }
            packs.push(Pack { id: fresh("p"), name: name(&v["name"]), items: vec![] });
        }
        Some("rename") => {
            let i = find(&packs, &v["pack"]).ok_or("no pack")?;
            packs[i].name = name(&v["name"]);
        }
        Some("drop") => {
            let i = find(&packs, &v["pack"]).ok_or("no pack")?;
            let p = packs.remove(i);
            let _ = std::fs::remove_dir_all(root().join(&p.id));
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
            let _ = std::fs::remove_file(root().join(&packs[i].id).join(f));
        }
        Some("add") => {
            // pictures come as base64, already made small by the page
            let i = match find(&packs, &v["pack"]) {
                Some(i) => i,
                None if packs.len() < PACKS => {
                    packs.push(Pack { id: fresh("p"), name: name(&v["name"]), items: vec![] });
                    packs.len() - 1
                }
                None => return Err(tr!("слишком много паков", "too many packs").into()),
            };
            let folder = root().join(&packs[i].id);
            std::fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
            use base64::Engine;
            for (n, f) in v["files"].as_array().into_iter().flatten().enumerate() {
                if packs[i].items.len() >= ITEMS {
                    break;
                }
                let Some(b) = f.as_str().filter(|s| s.len() < BIG * 4 / 3 + 8).and_then(|s| base64::engine::general_purpose::STANDARD.decode(s).ok()) else { continue };
                let ext = if b.starts_with(b"\x89PNG") {
                    "png"
                } else if b.len() > 12 && &b[..4] == b"RIFF" && &b[8..12] == b"WEBP" {
                    "webp"
                } else if b.starts_with(&[0xff, 0xd8]) {
                    "jpg"
                } else {
                    continue;
                };
                let file = format!("{}.{ext}", fresh(&format!("s{n}-")));
                if std::fs::write(folder.join(&file), &b).is_ok() {
                    packs[i].items.push(file);
                }
            }
        }
        _ => return Err("?".into()),
    }
    save(&packs);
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
    fn names() {
        assert!(clean("p18c3.png") && clean("s0-1a.webp"));
        assert!(!clean("../x") && !clean("a/b") && !clean("") && !clean(".hidden") && !clean("a\\b"));
        assert_eq!(serve("/stickers/../packs.json").status(), 404);
        assert_eq!(serve("/stickers/p1/x.exe").status(), 404);
    }
}
