//! settings. you flip them in the app or from the tray menu

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet};
use std::io::{ErrorKind, Write};
use std::path::Path;
use std::sync::Mutex;
use std::time::Duration;

pub const MAX_ACCOUNTS: usize = 10;

/// what's in the file right now, so a save with nothing new skips the disk
static LAST: Mutex<String> = Mutex::new(String::new());

#[derive(Serialize, Deserialize, Clone)]
#[serde(default)]
pub struct Settings {
    pub notify: bool,
    pub banner: bool,
    /// show what the message actually says
    pub text: bool,
    pub sound: bool,
    /// already told you about the tray once, that's enough
    pub tip: bool,
    /// the x button hides the window instead of quitting
    pub tray: bool,
    /// music, videos, everything. 0 to 1
    pub volume: f64,
    /// the site's own beeps, on top of the main volume
    pub sounds: f64,
    pub theme: String,
    /// themes you made yourself
    pub mine: Vec<Value>,
    /// plugins that are on, and the exact version you agreed to run
    pub plugins: BTreeMap<String, String>,
    pub zoom: f64,
    /// "ru", "en" or nothing, then it's whatever windows speaks
    pub lang: String,
    /// the panel: icons only, all sections open, the "who wrote" row
    pub slim: bool,
    pub pins: String,
    /// whose pages you see: "reforged" is ours, "original" is the site's
    pub pages: String,
    pub skin_themes: BTreeMap<String, String>,
    pub more: bool,
    pub news: bool,
    /// new posts and comments show up on the page by themselves
    pub fresh: bool,
    /// new versions put themselves in. off: only when you press the button
    pub updates: bool,
    /// the player in the panel, and whether it takes the cover's color
    pub player: bool,
    pub tint: bool,
    /// put the current song into your mood. off until you say so, it writes to your profile
    pub mood: bool,
    pub template: String,
    /// which profile field gets the song and the game: "status" (shows under your name in chats) or "mood"
    pub field: String,
    /// put the game you're playing there too. it wins over the song
    pub games: bool,
    /// your own games, "file.exe = name" per line
    pub own_games: String,
    /// where the music comes from, see media.rs
    pub sources: BTreeSet<String>,
    /// do not disturb: "off", "until" a moment, or "hours" every day
    pub quiet: String,
    pub until: u64,
    /// minutes since midnight
    pub from: u32,
    pub to: u32,
    pub max: bool,
    /// the last version we updated to. if we're still not it, something's off and we don't try again
    pub tried: String,
    /// window place and size: x, y, width, height
    pub place: Option<[i32; 4]>,
    /// every account has its own engine folder. "a0" is the first one, it lives where it always did
    pub accounts: Vec<String>,
    /// the one you see
    pub current: String,
    /// what they're called, so the list makes sense before the pages load
    pub names: BTreeMap<String, String>,
    /// folders of accounts you removed. the engine holds onto them for a while, so they go on the next start
    pub trash: Vec<String>,
    /// the hello window was shown and closed
    pub hello: bool,
    /// the version whose "what's new" you already saw
    pub seen: String,
    /// plugins you installed but turned off. the code stays, it just doesn't run
    pub resting: BTreeMap<String, String>,
    /// your own hotkeys: action -> combo like "alt+Digit1". "" turns one off, missing means the default
    pub keys: BTreeMap<String, String>,
    /// the friends online row in the panel
    pub friends: bool,
    /// there was no settings file, so this is a fresh install and there's nothing "new" to tell
    #[serde(skip)]
    pub first: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            notify: true,
            banner: true,
            text: true,
            sound: true,
            tip: false,
            tray: true,
            volume: 1.0,
            sounds: 1.0,
            theme: "day".into(),
            mine: vec![],
            plugins: BTreeMap::new(),
            zoom: 1.0,
            lang: String::new(),
            slim: false,
            pins: "0123".into(),
            pages: "reforged".into(),
            skin_themes: BTreeMap::new(),
            more: false,
            news: true,
            fresh: true,
            updates: true,
            player: true,
            tint: true,
            mood: false,
            template: String::new(),
            field: "status".into(),
            games: false,
            own_games: String::new(),
            // browsers are off, you never know what's a song there
            sources: ["spotify", "yandex", "apple", "players"].map(String::from).into(),
            quiet: "off".into(),
            until: 0,
            from: 23 * 60,
            to: 8 * 60,
            max: false,
            tried: String::new(),
            place: None,
            accounts: vec!["a0".into()],
            current: "a0".into(),
            names: BTreeMap::new(),
            trash: vec![],
            hello: false,
            seen: String::new(),
            resting: BTreeMap::new(),
            keys: BTreeMap::new(),
            friends: true,
            first: false,
        }
    }
}

const SKINS: [&str; 3] = ["reforged", "original", "icq"];

impl Settings {
    pub fn switch_skin(&mut self, id: &str) {
        if !SKINS.contains(&id) || self.pages == id { return; }
        let default = if id == "icq" { "icq-classic" } else { "day" };
        let next = self.skin_themes.remove(id).unwrap_or_else(|| default.into());
        self.skin_themes.insert(self.pages.clone(), std::mem::replace(&mut self.theme, next));
        self.pages = id.into();
    }

    /// should we shut up right now? `now` is unix time, `clock` is minutes since midnight
    pub fn hushed(&self, now: u64, clock: u32) -> bool {
        match self.quiet.as_str() {
            "until" => now < self.until,
            // 23:00 to 8:00 goes over midnight, so it's two pieces
            "hours" if self.from > self.to => clock >= self.from || clock < self.to,
            "hours" => clock >= self.from && clock < self.to,
            _ => false,
        }
    }

    /// antivirus can hold the file for a moment right when we start, that's no reason to forget everything
    fn read(p: &Path) -> std::io::Result<String> {
        let mut tries = 0;
        loop {
            match std::fs::read(p) {
                // some editors put a bom in front, the parser doesn't like it
                Ok(b) => return Ok(String::from_utf8_lossy(&b).trim_start_matches('\u{feff}').to_string()),
                Err(e) if e.kind() == ErrorKind::NotFound || tries == 3 => return Err(e),
                Err(_) => tries += 1,
            }
            std::thread::sleep(Duration::from_millis(50));
        }
    }

    /// one field of the wrong type shouldn't cost you the accounts and themes, so take every field that's fine on its own
    fn salvage(text: &str) -> Option<Self> {
        let Value::Object(mut all) = serde_json::from_str(text).ok()? else { return None };
        all.retain(|k, v| serde_json::from_value::<Settings>(json!({ (k.as_str()): v })).is_ok());
        serde_json::from_value(Value::Object(all)).ok()
    }

    pub fn load() -> Self {
        let p = crate::dir().join("settings.json");
        // the last file that opened fine. after a power cut the real one can come back full of zeros
        let old = p.with_extension("old.json");
        let spare = || {
            let mut s = Self::salvage(&Self::read(&old).ok()?)?;
            // it's from an earlier start, and a folder that was trash back then can be a live account by now
            s.trash.clear();
            Some(s)
        };
        let file = Self::read(&p);
        let first = matches!(&file, Err(e) if e.kind() == ErrorKind::NotFound);
        let mut s = match file {
            Ok(text) => match serde_json::from_str::<Settings>(&text) {
                Ok(s) => {
                    // flushing to the disk is slow, the window doesn't have to wait for it
                    std::thread::spawn(move || {
                        if std::fs::read(&old).ok().as_deref() != Some(text.as_bytes()) {
                            let _ = std::fs::File::create(&old).and_then(|mut f| {
                                f.write_all(text.as_bytes())?;
                                f.sync_all()
                            });
                        }
                    });
                    s
                }
                Err(e) => {
                    // broken file: keep a copy so the next save doesn't wipe what you had
                    let _ = std::fs::copy(&p, p.with_extension("bad.json"));
                    crate::win::log(&format!("settings: {e}"));
                    Self::salvage(&text).or_else(spare).unwrap_or_default()
                }
            },
            Err(_) if first => Settings::default(),
            Err(e) => {
                crate::win::log(&format!("settings: {e}"));
                spare().unwrap_or_default()
            }
        };
        s.first = first;
        s.fix();
        s
    }

    /// the first account is always there, whatever the file says. and a hand-edited file can't push anything out of range
    fn fix(&mut self) {
        let d = Settings::default();
        let mut seen = BTreeSet::new();
        self.accounts.retain(|a| a.len() < 8 && crate::toast::clean(a) && seen.insert(a.clone()));
        if !self.accounts.iter().any(|a| a == "a0") {
            self.accounts.insert(0, "a0".into());
        }
        self.accounts.truncate(MAX_ACCOUNTS);
        if !self.accounts.contains(&self.current) {
            self.current = "a0".into();
        }
        // trash folders get deleted on start, so only real account ids, never a path and never a0
        let mut seen = BTreeSet::new();
        self.trash.retain(|a| a != "a0" && a.len() < 8 && crate::toast::clean(a) && seen.insert(a.clone()));
        let accounts = &self.accounts;
        self.names.retain(|k, _| accounts.contains(k));
        for n in self.names.values_mut() {
            if n.chars().count() > 100 {
                *n = n.chars().take(100).collect();
            }
        }
        for v in [&mut self.volume, &mut self.sounds] {
            *v = if v.is_finite() { v.clamp(0.0, 1.0) } else { 1.0 };
        }
        // same range the window itself accepts
        if !(0.2..=5.0).contains(&self.zoom) {
            self.zoom = d.zoom;
        }
        if self.from > 1439 {
            self.from = d.from;
        }
        if self.to > 1439 {
            self.to = d.to;
        }
        if !["off", "until", "hours"].contains(&self.quiet.as_str()) {
            self.quiet = d.quiet.clone();
        }
        // "until" is never more than a day away, a huge number would just overflow later
        let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs());
        if self.until > now.saturating_add(2 * 86400) {
            self.until = 0;
        }
        // short plain names and combos only, they end up in a script
        let ok = |x: &str, n: usize| x.len() <= n && x.chars().all(|c| c.is_ascii_alphanumeric() || c == '+');
        self.keys.retain(|k, v| !k.is_empty() && ok(k, 24) && ok(v, 40));
        // same cap the panel has, drop the extras instead of all of them
        while self.keys.len() > 64 {
            self.keys.pop_last();
        }
        if !["", "ru", "en"].contains(&self.lang.as_str()) {
            self.lang.clear();
        }
        if self.template.chars().count() > 60 || self.template.chars().any(char::is_control) {
            self.template = self.template.chars().filter(|c| !c.is_control()).take(60).collect();
        }
        self.skin_themes.retain(|k, v| SKINS.contains(&k.as_str()) && !v.is_empty() && v.len() <= 64);
        if !SKINS.contains(&self.pages.as_str()) {
            self.pages = d.pages.clone();
        }
        if !["status", "mood"].contains(&self.field.as_str()) {
            self.field = d.field.clone();
        }
        if self.own_games.chars().count() > 4000 {
            self.own_games = self.own_games.chars().take(4000).collect();
        }
        if self.theme.is_empty() || self.theme.len() > 64 {
            self.theme = d.theme.clone();
        }
        self.mine.truncate(50);
        self.sources.retain(|s| s.len() <= 32);
        self.plugins.retain(|id, sha| crate::toast::clean(id) && sha.len() <= 128);
        self.resting.retain(|id, sha| crate::toast::clean(id) && sha.len() <= 128);
        // the plugins list on github is small, a few hundred is plenty
        while self.plugins.len() > 200 {
            self.plugins.pop_last();
        }
        while self.resting.len() > 200 {
            self.resting.pop_last();
        }
        while self.sources.len() > 20 {
            self.sources.pop_last();
        }
        // x + w / 2 is computed on start, keep it far from overflowing
        if let Some([x, y, w, h]) = self.place {
            let near = |v: i32| (-100_000..=100_000).contains(&v);
            if !(near(x) && near(y) && (1..=50_000).contains(&w) && (1..=50_000).contains(&h)) {
                self.place = None;
            }
        }
    }

    pub fn save(&self) {
        let p = crate::dir().join("settings.json");
        let tmp = p.with_extension("tmp");
        let s = match serde_json::to_string_pretty(self) {
            Ok(s) => s,
            Err(e) => return crate::win::log(&format!("settings: {e}")),
        };
        let mut saved = LAST.lock().unwrap_or_else(|e| e.into_inner());
        // plenty of calls come with nothing new: hiding the window, a plugin that's still downloading
        if *saved == s && p.exists() {
            return;
        }
        let _ = std::fs::create_dir_all(crate::dir());
        if let Err(e) = std::fs::write(&tmp, &s) {
            return crate::win::log(&format!("settings: {e}"));
        }
        // antivirus or the indexer can hold the file for a moment, so try a few times
        let mut last = None;
        for i in 0..4 {
            match std::fs::rename(&tmp, &p) {
                Ok(()) => return *saved = s,
                Err(e) => last = Some(e),
            }
            if i < 3 {
                std::thread::sleep(Duration::from_millis(50));
            }
        }
        // still stuck, write it in place. not atomic, but better than losing the change
        let _ = std::fs::remove_file(&tmp);
        if let Err(e) = std::fs::write(&p, &s) {
            // no idea what's in there now, so the next save has to write
            saved.clear();
            return crate::win::log(&format!("settings not saved: {} / {e}", last.map(|e| e.to_string()).unwrap_or_default()));
        }
        *saved = s;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn skins_keep_palettes() {
        let mut s = Settings::default();
        s.theme = "oled".into();
        s.switch_skin("icq");
        assert_eq!(s.theme, "icq-classic");
        s.theme = "mint".into();
        s.switch_skin("original");
        assert_eq!(s.theme, "day");
        let mut s: Settings = serde_json::from_value(serde_json::to_value(s).unwrap()).unwrap();
        s.fix();
        s.switch_skin("reforged");
        assert_eq!(s.theme, "oled");
        s.switch_skin("icq");
        s.switch_skin("unknown");
        assert_eq!((s.pages.as_str(), s.theme.as_str()), ("icq", "mint"));
    }

    #[test]
    fn quiet() {
        let mut s = Settings::default();
        assert!(!s.hushed(0, 0));
        s.quiet = "hours".into();
        assert!(s.hushed(0, 23 * 60) && s.hushed(0, 0) && s.hushed(0, 479) && !s.hushed(0, 480) && !s.hushed(0, 720));
        (s.from, s.to) = (600, 660);
        assert!(s.hushed(0, 600) && !s.hushed(0, 660) && !s.hushed(0, 0));
        (s.quiet, s.until) = ("until".into(), 100);
        assert!(s.hushed(99, 0) && !s.hushed(100, 0));
    }

    /// settings from 0.2.0 have to open without losing anything
    #[test]
    fn ten_accounts_survive_restart() {
        let mut s = Settings::default();
        s.accounts = (0..11).map(|i| format!("a{i}")).collect();
        s.current = "a9".into();
        let mut restored: Settings = serde_json::from_str(&serde_json::to_string(&s).unwrap()).unwrap();
        restored.fix();
        assert_eq!(restored.accounts.len(), 10);
        assert_eq!(restored.current, "a9");
        assert!(!restored.accounts.contains(&"a10".to_string()));
    }

    #[test]
    fn old() {
        let s: Settings = serde_json::from_str(r#"{"theme":"oled","volume":0.5,"plugins":{"wide":"x"},"tip":true}"#).unwrap();
        assert!(s.theme == "oled" && s.plugins.len() == 1 && s.player && !s.mood && s.sources.len() == 4);
        assert!(s.accounts == ["a0"] && s.current == "a0");
        // 0.9 had no hello, so people updating see it once, and their plugins stay on
        assert!(!s.hello && s.seen.is_empty() && s.resting.is_empty() && !s.first);
        // no keys means the default hotkeys, and the friends row is on
        assert!(s.keys.is_empty() && s.friends && s.banner);
        let mut s: Settings = serde_json::from_str(r#"{"accounts":["a2","a2","../x"],"current":"a9"}"#).unwrap();
        s.fix();
        assert!(s.accounts == ["a0", "a2"] && s.current == "a0");
    }

    /// a hand-edited file gets pulled back into range
    #[test]
    fn wild() {
        let mut s: Settings = serde_json::from_str(
            r#"{"zoom":0,"volume":7,"sounds":-1,"from":5000,"to":1439,"until":18446744073709551615,"quiet":"x","lang":"de",
            "trash":["..\\..","a0","a3","a3"],"place":[2147483000,0,2147483000,10],"names":{"a0":"me","a5":"ghost"}}"#,
        )
        .unwrap();
        s.fix();
        assert!(s.zoom == 1.0 && s.volume == 1.0 && s.sounds == 0.0 && s.from == 23 * 60 && s.to == 1439);
        assert!(s.until == 0 && s.quiet == "off" && s.lang.is_empty() && s.trash == ["a3"] && s.place.is_none());
        assert!(s.names.len() == 1 && s.names.contains_key("a0"));
    }

    /// one bad field goes back to the default, everything else stays
    #[test]
    fn salvage() {
        let text = r#"{"theme":"oled","volume":null,"from":-5,"accounts":["a0","a3"],"current":"a3","what":1}"#;
        assert!(serde_json::from_str::<Settings>(text).is_err());
        let s = Settings::salvage(text).unwrap();
        assert!(s.theme == "oled" && s.volume == 1.0 && s.from == 23 * 60 && s.accounts == ["a0", "a3"] && s.current == "a3");
        assert!(Settings::salvage("\0\0\0").is_none() && Settings::salvage("[]").is_none());
    }

    /// hotkeys end up in a script, so only plain names and combos get through
    #[test]
    fn keys() {
        let mut s: Settings = serde_json::from_str(
            r#"{"keys":{"tab1":"alt+Digit1","off":"","":"x","bad":"a');x('","x\"y":"ctrl+K"},"friends":false}"#,
        )
        .unwrap();
        s.fix();
        assert!(s.keys.len() == 2 && s.keys["tab1"] == "alt+Digit1" && s.keys["off"].is_empty() && !s.friends);
        s.keys = (0..100).map(|n| (format!("k{n}"), "x".to_string())).collect();
        s.fix();
        assert!(s.keys.len() == 64 && s.keys.contains_key("k0"));
    }
}
