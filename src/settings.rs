//! settings. you flip them from the tray menu

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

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
    /// plugins that are on, and the exact version you agreed to run
    pub plugins: BTreeMap<String, String>,
    pub zoom: f64,
    pub max: bool,
    /// the last version we updated to. if we're still not it, something's off and we don't try again
    pub tried: String,
    /// window place and size: x, y, width, height
    pub place: Option<[i32; 4]>,
}

impl Default for Settings {
    fn default() -> Self {
        Settings { notify: true, text: true, sound: true, tip: false, tray: true, volume: 1.0, sounds: 1.0, theme: "day".into(), plugins: BTreeMap::new(), zoom: 1.0, max: false, tried: String::new(), place: None }
    }
}

impl Settings {
    pub fn load() -> Self {
        std::fs::read_to_string(crate::dir().join("settings.json")).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
    }

    pub fn save(&self) {
        let p = crate::dir().join("settings.json");
        let tmp = p.with_extension("tmp");
        if serde_json::to_string_pretty(self).is_ok_and(|s| std::fs::write(&tmp, s).is_ok()) {
            let _ = std::fs::rename(tmp, p);
        }
    }
}
