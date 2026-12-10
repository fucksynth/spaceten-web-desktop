//! settings. you flip them in the app or from the tray menu

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Serialize, Deserialize, Clone)]
#[serde(default)]
pub struct Settings {
    pub notify: bool,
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
    pub more: bool,
    pub news: bool,
    /// new posts and comments show up on the page by themselves
    pub fresh: bool,
    /// the player in the panel, and whether it takes the cover's color
    pub player: bool,
    pub tint: bool,
    /// put the current song into your mood. off until you say so, it writes to your profile
    pub mood: bool,
    pub template: String,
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
    /// there was no settings file, so this is a fresh install and there's nothing "new" to tell
    #[serde(skip)]
    pub first: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            notify: true,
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
            more: false,
            news: true,
            fresh: true,
            player: true,
            tint: true,
            mood: false,
            template: String::new(),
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
            first: false,
        }
    }
}

impl Settings {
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

    pub fn load() -> Self {
        let file = std::fs::read_to_string(crate::dir().join("settings.json")).ok();
        let first = file.is_none();
        let mut s: Settings = file.and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default();
        s.first = first;
        s.fix();
        s
    }

    /// the first account is always there, whatever the file says
    fn fix(&mut self) {
        let mut seen = BTreeSet::new();
        self.accounts.retain(|a| a.len() < 8 && crate::toast::clean(a) && seen.insert(a.clone()));
        if !self.accounts.iter().any(|a| a == "a0") {
            self.accounts.insert(0, "a0".into());
        }
        if !self.accounts.contains(&self.current) {
            self.current = "a0".into();
        }
    }

    pub fn save(&self) {
        let p = crate::dir().join("settings.json");
        let tmp = p.with_extension("tmp");
        if serde_json::to_string_pretty(self).is_ok_and(|s| std::fs::write(&tmp, s).is_ok()) {
            let _ = std::fs::rename(tmp, p);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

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
    fn old() {
        let s: Settings = serde_json::from_str(r#"{"theme":"oled","volume":0.5,"plugins":{"wide":"x"},"tip":true}"#).unwrap();
        assert!(s.theme == "oled" && s.plugins.len() == 1 && s.player && !s.mood && s.sources.len() == 4);
        assert!(s.accounts == ["a0"] && s.current == "a0");
        let mut s: Settings = serde_json::from_str(r#"{"accounts":["a2","a2","../x"],"current":"a9"}"#).unwrap();
        s.fix();
        assert!(s.accounts == ["a0", "a2"] && s.current == "a0");
    }
}
