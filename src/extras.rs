//! themes and plugins. they come from our github, and there's a copy inside the exe, so you always have something to pick from

use crate::{dir, net, toast::clean};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};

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
    let name: String = v["name"].as_str()?.trim().chars().filter(|c| !c.is_control()).take(40).collect();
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

/// does it look like our index and not like some error page
fn good(v: &Value) -> bool {
    let id = |x: &Value| x["id"].as_str().is_some_and(clean);
    v["format"] == 1
        && v["themes"].as_array().is_some_and(|l| l.iter().all(|t| id(t) && COLORS.iter().all(|c| color(&t[c]))))
        && v["plugins"].as_array().is_some_and(|l| l.iter().all(|p| id(p) && p["sha256"].as_str().is_some_and(|s| s.len() == 64)))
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

fn save(name: &str, body: &[u8]) {
    let d = dir().join("extras");
    let _ = std::fs::create_dir_all(&d);
    let _ = std::fs::write(d.join(name), body);
}

/// asks github for a fresh list. slow, so never call it from the window thread
pub fn fetch() -> Option<Value> {
    let body = get("index.json").ok()?;
    let v = serde_json::from_slice(&body).ok().filter(good)?;
    save("index.json", &body);
    Some(v)
}

pub fn hash(b: &[u8]) -> String {
    Sha256::digest(b).iter().map(|b| format!("{b:02x}")).collect()
}

/// plugin code we already have, if it's exactly the version we want
pub fn code(id: &str, sha: &str) -> Option<String> {
    if !clean(id) {
        return None;
    }
    let inside = INSIDE.iter().find(|p| p.0 == id).map(|p| p.1.to_string());
    inside.filter(|c| hash(c.as_bytes()) == sha).or_else(|| std::fs::read_to_string(dir().join("extras").join(format!("{id}.js"))).ok().filter(|c| hash(c.as_bytes()) == sha))
}

/// gets the code from github. what we run has to match the list, byte for byte
pub fn download(id: &str, sha: &str) -> Result<(), String> {
    let body = get(&format!("plugins/{id}.js"))?;
    if hash(&body) != sha || std::str::from_utf8(&body).is_err() {
        return Err("the hash doesn't match".into());
    }
    save(&format!("{id}.js"), &body);
    Ok(())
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
        t["link"] = json!("red;}");
        assert!(own(&t).is_none());
        assert!(!good(&json!({"format": 1, "themes": [{"id": "x", "bg": "red;}"}], "plugins": []})));
    }
}
