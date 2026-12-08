//! spaceten web desktop: the site in its own window. sits in the tray and throws system notifications.
//! `--hidden` starts straight in the tray, `spaceten-web-desktop:/path` opens a page (that's how clicking a notification works)

#![cfg_attr(windows, windows_subsystem = "windows")]

/// a string in whatever language the system speaks
macro_rules! tr {
    ($ru:literal, $en:literal) => {
        if crate::win::en() { $en } else { $ru }
    };
}

mod extras;
mod icon;
#[cfg(target_env = "gnu")]
mod loader;
mod media;
mod net;
mod pic;
mod settings;
mod side;
mod toast;
mod tray;
mod update;
mod win;

use base64::Engine;
use serde_json::{json, Value};
use settings::Settings;
use std::borrow::Cow;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::mpsc::Sender;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use tao::dpi::{LogicalSize, PhysicalPosition, PhysicalSize};
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
use tao::platform::windows::{WindowBuilderExtWindows, WindowExtWindows};
use tao::window::{Fullscreen, Icon, Theme, Window, WindowBuilder};
use webview2_com::Microsoft::Web::WebView2::Win32::*;
use webview2_com::{AddScriptToExecuteOnDocumentCreatedCompletedHandler, ContainsFullScreenElementChangedEventHandler, MoveFocusRequestedEventHandler, NavigationCompletedEventHandler, ProcessFailedEventHandler};
use windows::core::{Interface, HSTRING};
use wry::http::Response;
use wry::{MemoryUsageLevel, Rect, WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows, WebViewExtWindows};

/// you can point it at another address, but only at build time, to poke at a fake copy of the site. that build has its own name and folder and never touches the real one
pub const TEST: bool = option_env!("SPACETEN_SITE").is_some();
pub const SITE: &str = match option_env!("SPACETEN_SITE") {
    Some(s) => s,
    None => "https://144.31.192.138",
};
pub const ID: &str = if TEST { "spaceten-web-desktop-test" } else { "spaceten-web-desktop" };
pub const NAME: &str = if TEST { "spaceten web desktop (test)" } else { "spaceten web desktop" };
/// how often we wake up, and how often that means asking for a new version
const TICK: Duration = Duration::from_secs(if TEST { 2 } else { 20 });
const LOOK_EVERY: Duration = Duration::from_secs(if TEST { 6 } else { 1200 });
/// you paused the song. wait a bit before putting the old mood back, maybe it's just a phone call
const PAUSE: Duration = Duration::from_secs(if TEST { 6 } else { 20 });
/// the site didn't take the mood, don't nag it
const SULK: Duration = Duration::from_secs(if TEST { 6 } else { 60 });
/// colors of the site itself, for the panel
const DAY: [&str; 8] = ["#f3f3f3", "#ffffff", "#ebebeb", "#d9d9d9", "#151515", "#666666", "#1751d5", "#1751d5"];
/// our own pages: "opening" and "the site is down"
const OWN: &str = "http://spaceten.localhost/";

pub enum Msg {
    /// show the window, and go somewhere if there's a path
    Open(Option<String>),
    /// a link on the site that wanted a new window. it doesn't get one
    Go(String),
    Menu(u32),
    Page(String),
    /// the page didn't open
    Down(String),
    Crashed { engine: bool },
    /// the engine took one of our scripts and gave it a number
    Script(String),
    /// github answered, or didn't
    Extras(Option<Value>),
    /// a plugin finished downloading: name, version, did it work
    Plugin(String, String, bool),
    /// time to think about updates
    Tick,
    /// clicked something in the panel
    Side(side::Act),
    /// tab went out of the page
    Tab,
    /// a video wants the whole screen, or doesn't anymore
    Full(bool),
    /// another song, or it stopped, or someone moved the slider
    Track(Option<Box<media::Track>>),
    /// time to compare the mood with the song
    Beat,
    /// waited long enough, just close
    Leave,
    /// looked for a new version. found one, found nothing, or it broke
    Update(Result<Option<update::Ready>, String>),
}

/// colors of our own pages: background, text, quiet text, links
static LOOK: Mutex<[String; 4]> = Mutex::new([const { String::new() }; 4]);
static PROXY: OnceLock<Mutex<EventLoopProxy<Msg>>> = OnceLock::new();

pub fn tell(m: Msg) {
    if let Some(p) = PROXY.get() {
        let _ = p.lock().unwrap().send_event(m);
    }
}

pub fn dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
    base.join(ID)
}

/// whatever's left of the url after the site's address. none if it's not the site
fn local(url: &str) -> Option<&str> {
    url.strip_prefix(SITE).filter(|r| r.is_empty() || r.starts_with(['/', '?', '#']))
}

/// a path on the site. can come from outside too, so only normal url characters get through
pub fn path(s: &str) -> Option<String> {
    let p = format!("/{}", s.trim_start_matches('/'));
    (p.len() < 400 && p.chars().all(|c| c.is_ascii_alphanumeric() || "/-_.~?=&%#+,:@".contains(c))).then_some(p)
}

/// what windows hands us when you click a notification
fn link(arg: &str) -> Option<String> {
    arg.strip_prefix(ID)?.strip_prefix(':').filter(|p| !p.is_empty()).and_then(path)
}

fn own(to: &str, down: bool) -> String {
    let to: String = to.bytes().map(|b| if b.is_ascii_alphanumeric() { (b as char).to_string() } else { format!("%{b:02X}") }).collect();
    format!("{OWN}?to={to}{}", if down { "&down" } else { "" })
}

fn wait_page() -> String {
    let [bg, text, muted, link] = LOOK.lock().unwrap().clone();
    include_str!("../web/wait.html")
        .replace("{bg}", &bg)
        .replace("{text}", &text)
        .replace("{muted}", &muted)
        .replace("{link}", &link)
        .replace("{LANG}", tr!("ru", "en"))
        .replace("{ICON}", &icon::svg())
        .replace("{SITE}", SITE)
        .replace("{OPENING}", tr!("открываю spaceten", "opening spaceten"))
        .replace("{DOWN_SUB}", tr!("как только оживёт, открою сам", "i'll open it as soon as it's back"))
        .replace("{DOWN}", tr!("сайт не отвечает или пропал интернет", "the site isn't answering, or the internet is gone"))
        .replace("{RETRY}", tr!("попробовать сейчас", "try now"))
}

/// finds the edge engine. it's usually just there. if not, the one sitting next to the browser works too
fn engine() -> bool {
    if wry::webview_version().is_ok() {
        return true;
    }
    let mut found: Vec<(Vec<u32>, PathBuf)> = vec![];
    for root in ["ProgramFiles(x86)", "ProgramFiles"] {
        let Some(root) = std::env::var_os(root) else { continue };
        for sub in ["Microsoft/EdgeCore", "Microsoft/Edge/Application"] {
            for e in std::fs::read_dir(PathBuf::from(&root).join(sub)).into_iter().flatten().flatten() {
                if e.path().join("EBWebView").is_dir() {
                    let v = e.file_name().to_string_lossy().split('.').filter_map(|n| n.parse().ok()).collect();
                    found.push((v, e.path()));
                }
            }
        }
    }
    let Some((_, p)) = found.into_iter().max() else { return false };
    std::env::set_var("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", p);
    wry::webview_version().is_ok()
}

fn webview(ctx: &mut WebContext, w: &Window, bg: (u8, u8, u8, u8), at: Rect) -> wry::Result<WebView> {
    let js = |s: &str| s.replace("{SITE}", SITE);
    // edge basically freezes timers of hidden pages after a few minutes, and the site would keep losing its connection. we live in the background, so no thanks
    let args = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,IntensiveWakeUpThrottling,CalculateNativeWinOcclusion \
        --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows \
        --autoplay-policy=no-user-gesture-required";
    let args = if TEST { format!("{args} {}", std::env::var("SPACETEN_ARGS").unwrap_or_default()) } else { args.into() };
    let view = WebViewBuilder::with_web_context(ctx)
        .with_additional_browser_args(args)
        .with_custom_protocol("spaceten".into(), |_, _| Response::builder().header("Content-Type", "text/html; charset=utf-8").body(Cow::Owned(wait_page().into_bytes())).unwrap())
        // "false" is the one that runs before the page and inside frames too. the plain version is late to the party
        .with_initialization_script_for_main_only(include_str!("../web/frame.js"), false)
        .with_initialization_script_for_main_only(&js(include_str!("../web/core.js")), false)
        .with_initialization_script_for_main_only(&js(include_str!("../web/site.js")), false)
        .with_initialization_script_for_main_only(include_str!("../web/mood.js"), false)
        .with_initialization_script_for_main_only(include_str!("../web/theme.js"), false)
        .with_initialization_script_for_main_only(include_str!("../web/panel.js"), false)
        .with_background_color(bg)
        .with_hotkeys_zoom(true)
        .with_clipboard(true)
        .with_devtools(TEST)
        .with_navigation_handler(|u| {
            let ours = u == "about:blank" || u.starts_with(OWN) || local(&u).is_some();
            if !ours {
                win::open_url(&u);
            }
            ours
        })
        .with_new_window_req_handler(|u| {
            match local(&u) {
                Some(p) => tell(Msg::Go(p.into())),
                None => win::open_url(&u),
            }
            false
        })
        .with_ipc_handler(|rq| {
            let from = rq.uri().to_string();
            if from.starts_with(OWN) || local(&from).is_some() {
                tell(Msg::Page(rq.body().clone()));
            }
        })
        .with_bounds(at)
        .build_as_child(w)?;
    let _ = watch(&view);
    Ok(view)
}

/// the engine telling on itself: a page didn't open, or it crashed
fn watch(view: &WebView) -> windows::core::Result<()> {
    unsafe {
        let core = view.controller().CoreWebView2()?;
        let mut token = Default::default();
        core.add_NavigationCompleted(
            &NavigationCompletedEventHandler::create(Box::new(|core, args| {
                let (Some(core), Some(args)) = (core, args) else { return Ok(()) };
                let (mut ok, mut why, mut status) = (Default::default(), Default::default(), 0);
                args.IsSuccess(&mut ok)?;
                args.WebErrorStatus(&mut why)?;
                if let Ok(a) = args.cast::<ICoreWebView2NavigationCompletedEventArgs2>() {
                    a.HttpStatusCode(&mut status)?;
                }
                // a cancelled load isn't a problem, you just clicked something else
                let left = why == COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED || why == COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_ABORTED;
                if !ok.as_bool() && !left && (status == 0 || status >= 500) {
                    let mut u = windows::core::PWSTR::null();
                    core.Source(&mut u)?;
                    let u = webview2_com::take_pwstr(u);
                    tell(Msg::Down(local(&u).unwrap_or("/").into()));
                }
                Ok(())
            })),
            &mut token,
        )?;
        core.add_ProcessFailed(
            &ProcessFailedEventHandler::create(Box::new(|_, args| {
                let mut kind = Default::default();
                if let Some(a) = args {
                    a.ProcessFailedKind(&mut kind)?;
                }
                if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED {
                    tell(Msg::Crashed { engine: true });
                } else if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED {
                    tell(Msg::Crashed { engine: false });
                }
                Ok(())
            })),
            &mut token,
        )?;
        core.add_ContainsFullScreenElementChanged(
            &ContainsFullScreenElementChangedEventHandler::create(Box::new(|core, _| {
                let mut on = Default::default();
                if let Some(c) = core {
                    c.ContainsFullScreenElement(&mut on)?;
                }
                tell(Msg::Full(on.as_bool()));
                Ok(())
            })),
            &mut token,
        )?;
        view.controller().add_MoveFocusRequested(
            &MoveFocusRequestedEventHandler::create(Box::new(|_, args| {
                if let Some(a) = args {
                    a.SetHandled(true)?;
                }
                tell(Msg::Tab);
                Ok(())
            })),
            &mut token,
        )
    }
}

struct App {
    window: Window,
    view: WebView,
    set: Settings,
    messages: u64,
    other: u64,
    /// can you actually see the site right now: window's open and not minimized
    awake: bool,
    /// was maximized last time, but we started in the tray. so do it on the first show
    grow: bool,
    born: Instant,
    /// themes and plugins you can pick from
    index: Value,
    /// is that list fresh from github
    github: bool,
    asked: Instant,
    /// plugins that are downloading or failed to
    busy: HashMap<String, &'static str>,
    /// numbers of our scripts inside the engine
    scripts: Vec<String>,
    /// how many it still has to confirm
    waiting: usize,
    /// something changed while we were waiting, go again
    again: bool,
    /// where to go once the scripts are in place
    start: Option<String>,
    /// new version, downloaded and waiting for a good moment
    ready: Option<update::Ready>,
    /// the folder won't let us update
    stuck: bool,
    looked: Option<Instant>,
    /// a theme you're still making
    draft: Option<Value>,
    full: bool,
    music: Sender<media::Cmd>,
    track: Option<media::Track>,
    /// when the song stopped
    silent: Option<Instant>,
    /// what the site has in your mood because of us. the outer none means we don't know yet
    mood: Option<Option<String>>,
    /// last time we asked, and how long to leave it alone after that
    nagged: Option<(Instant, Duration)>,
    /// closing, just putting the old mood back first
    leaving: bool,
    quit: bool,
}

impl App {
    /// hidden window: the page keeps running, but eats less memory
    fn wake(&mut self, on: bool) {
        if self.awake != on {
            self.awake = on;
            let _ = self.view.set_visible(on);
            let _ = self.view.set_memory_usage_level(if on { MemoryUsageLevel::Normal } else { MemoryUsageLevel::Low });
        }
    }

    fn open(&mut self) {
        self.window.set_visible(true);
        self.window.set_minimized(false);
        if std::mem::take(&mut self.grow) {
            self.window.set_maximized(true);
        }
        self.wake(true);
        self.window.set_focus();
        win::front(self.window.hwnd());
        let _ = self.view.focus();
    }

    fn go(&self, p: &str) {
        let _ = self.view.evaluate_script(&format!("(p=>window.__go?__go(p):location.assign({}+p))({})", json!(SITE), json!(p)));
    }

    fn run(&self, js: &str) {
        let _ = self.view.evaluate_script(js);
    }

    fn theme(&self) -> Option<&Value> {
        self.draft.as_ref().or_else(|| self.set.mine.iter().find(|t| t["id"] == json!(self.set.theme))).or_else(|| find(&self.index["themes"], &self.set.theme))
    }

    /// splits the window: panel on the left, site gets the rest
    fn fit(&self) {
        let s = self.window.inner_size();
        if s.width == 0 || s.height == 0 {
            return;
        }
        let w = if self.full { 0 } else { side_width(&self.window, &self.set) };
        side::place(w as i32, s.height as i32);
        let _ = self.view.set_bounds(rest(&self.window, w));
    }

    /// the page went full screen, so do we
    fn fill(&mut self, on: bool) {
        self.full = on;
        self.window.set_fullscreen(on.then_some(Fullscreen::Borderless(None)));
        self.fit();
    }

    /// what to listen to, going by the settings
    fn tune(&self) {
        let on = if self.set.player || self.set.mood { self.set.sources.clone() } else { Default::default() };
        let _ = self.music.send(media::Cmd::Use(on));
    }

    fn played(&mut self, t: Option<media::Track>) {
        let on = t.as_ref().is_some_and(|t| t.playing);
        self.silent = if on { None } else { self.silent.or_else(|| Some(Instant::now())) };
        self.track = t;
        self.show();
        // settings show what's playing right now
        self.tell_page();
    }

    /// hands the panel everything that depends on settings
    fn show(&self) {
        let t = self.track.clone().filter(|_| self.set.player);
        let s = &self.set;
        side::edit(|d| (d.track, d.tint, d.more, d.news) = (t, s.tint, s.more, s.news));
    }

    fn template(&self) -> &str {
        if self.set.template.trim().is_empty() { tr!("♪ {артист} — {трек}", "♪ {artist} — {track}") } else { &self.set.template }
    }

    /// is the mood what it should be? if not, ask the page to change it. the page knows your account, we don't
    fn beat(&mut self) {
        if self.leaving || self.nagged.is_some_and(|(t, wait)| t.elapsed() < wait) {
            return;
        }
        let want = match &self.track {
            Some(t) if self.set.mood && t.playing => Some(media::mood(self.template(), &t.title, &t.artist)),
            _ if self.set.mood && self.silent.is_some_and(|t| t.elapsed() < PAUSE) => return,
            _ => None,
        };
        if self.mood.as_ref() != Some(&want) {
            self.nagged = Some((Instant::now(), Duration::from_secs(20)));
            self.run(&format!("window.__st?.mood&&__st.mood({})", json!(want)));
        }
    }

    /// the page says how it went
    fn moody(&mut self, v: &Value) {
        if self.leaving {
            return self.leave();
        }
        if v["ok"] == true {
            self.mood = Some(v["text"].as_str().map(String::from));
            self.nagged = None;
        } else {
            self.nagged = Some((Instant::now(), SULK));
        }
    }

    /// a click in the panel
    fn side(&mut self, a: side::Act) {
        use media::Cmd;
        match a {
            side::Act::Go(p) => {
                self.run("window.__st?.close&&__st.close()");
                self.go(&p);
                let _ = self.view.focus();
            }
            side::Act::Search => {
                let _ = self.view.focus();
                self.run("window.__st?.find&&__st.find()");
            }
            side::Act::Settings => {
                let _ = self.view.focus();
                self.run("window.__st?.toggle&&__st.toggle()");
            }
            side::Act::More => {
                self.set.more = !self.set.more;
                self.set.save();
                self.show();
            }
            side::Act::Leave => drop(self.view.focus()),
            side::Act::Toggle => drop(self.music.send(Cmd::Toggle)),
            side::Act::Next => drop(self.music.send(Cmd::Next)),
            side::Act::Prev => drop(self.music.send(Cmd::Prev)),
            side::Act::Seek(to) => drop(self.music.send(Cmd::Seek(to))),
        }
    }

    fn tell_page(&self) {
        self.run(&format!("window.__st?.state&&__st.state({})", self.state()));
    }

    /// everything the settings panel needs to draw itself
    fn state(&self) -> Value {
        let mut z = self.set.zoom;
        let _ = unsafe { self.view.controller().ZoomFactor(&mut z) };
        let list = |k: &str| self.index[k].as_array().cloned().unwrap_or_default();
        let colors = |t: &Value| extras::COLORS.map(|c| t[c].clone());
        let mut themes = vec![json!({"id": "day", "name": {"ru": "день", "en": "day"}, "colors": DAY})];
        themes.extend(list("themes").iter().chain(&self.set.mine).map(|t| json!({"id": t["id"], "name": t["name"], "colors": colors(t)})));
        let plugins: Vec<Value> = list("plugins").iter().map(|p| {
            let id = p["id"].as_str().unwrap_or("");
            let mine = self.set.plugins.get(id);
            json!({"id": id, "name": p["name"], "about": p["about"], "on": mine.is_some(), "update": mine.is_some_and(|s| p["sha256"] != json!(s)), "state": self.busy.get(id)})
        }).collect();
        let s = &self.set;
        let (now, clock) = win::now();
        // "until 14:30", but only while it lasts
        let quiet = if s.quiet == "until" && !s.hushed(now, clock) { "off" } else { &s.quiet };
        let until = (clock as u64 * 60 + s.until.saturating_sub(now)) / 60 % 1440;
        let song = self.track.as_ref();
        json!({
            "slim": s.slim, "news": s.news, "speak": s.lang, "player": s.player, "tint": s.tint, "mood": s.mood, "template": self.template(), "sources": s.sources,
            "song": song.map(|t| json!({"title": t.title, "artist": t.artist, "source": t.source, "playing": t.playing, "mood": media::mood(self.template(), &t.title, &t.artist)})),
            "quiet": quiet, "until": until, "from": s.from, "to": s.to,
            "lang": tr!("ru", "en"), "version": update::VERSION, "update": if self.stuck { Some("stuck") } else { self.ready.as_ref().map(|_| "soon") }, "github": self.github, "themes": themes, "plugins": plugins,
            "volume": s.volume, "sounds": s.sounds, "theme": if self.theme().is_some() { &s.theme } else { "day" }, "draft": self.draft, "zoom": z,
            "notify": s.notify, "text": s.text, "sound": s.sound, "tray": s.tray, "auto": win::auto(), "allowed": toast::allowed(),
        })
    }

    fn boot(&self) -> String {
        format!("window.__stv&&__stv({},{});window.__st&&(__st.theme({}),__st.state({}))", self.set.volume, self.set.sounds, self.theme().unwrap_or(&Value::Null), self.state())
    }

    fn plugin(&self, id: &str, sha: &str) -> Option<String> {
        extras::code(id, sha).map(|c| format!("window.__st&&__st.plugin({},spaceten=>{{\n{c}\n}})", json!(id)))
    }

    /// volume, theme and plugins have to be there before the page starts, so the engine keeps them and runs them every time.
    /// when something changes we swap all of them, one swap at a time. the engine reuses the numbers,
    /// so if you rush it, you end up deleting the new ones
    fn inject(&mut self) {
        if self.waiting > 0 {
            self.again = true;
            return;
        }
        let Ok(core) = (unsafe { self.view.controller().CoreWebView2() }) else { return };
        for id in self.scripts.drain(..).rev() {
            let _ = unsafe { core.RemoveScriptToExecuteOnDocumentCreated(&HSTRING::from(id)) };
        }
        let mut all: Vec<String> = self.set.plugins.iter().filter_map(|(id, sha)| self.plugin(id, sha)).collect();
        all.push(self.boot());
        for js in all {
            let done = AddScriptToExecuteOnDocumentCreatedCompletedHandler::create(Box::new(|_, id| {
                tell(Msg::Script(id));
                Ok(())
            }));
            if unsafe { core.AddScriptToExecuteOnDocumentCreated(&HSTRING::from(js), &done) }.is_ok() {
                self.waiting += 1;
            }
        }
    }

    fn script(&mut self, id: String) {
        self.scripts.push(id);
        self.waiting = self.waiting.saturating_sub(1);
        if self.waiting > 0 {
            return;
        }
        if std::mem::take(&mut self.again) {
            return self.inject();
        }
        // first time around. now it's safe to open the site
        if let Some(p) = self.start.take() {
            let _ = self.view.load_url(&own(&p, false));
        }
    }

    /// something in the settings changed: save it, show it, tell the engine
    fn changed(&mut self) {
        self.set.save();
        tray::update(self.messages, self.other, &self.set);
        self.show();
        self.tell_page();
        self.inject();
    }

    fn look(&self) {
        let t = self.theme();
        dress(t);
        paint(&self.window, t);
        self.window.set_theme(t.map(|t| if t["dark"] == true { Theme::Dark } else { Theme::Light }));
        let _ = self.view.set_background_color(back(t));
        self.run(&format!("window.__st&&__st.theme({})", t.unwrap_or(&Value::Null)));
    }

    /// one switch from the panel or the tray menu
    fn change(&mut self, key: &str, v: &Value) {
        let s = &mut self.set;
        let on = v.as_bool();
        let num = v.as_f64().filter(|n| n.is_finite());
        match (key, on, num) {
            ("notify", Some(on), _) => s.notify = on,
            ("text", Some(on), _) => s.text = on,
            ("sound", Some(on), _) => s.sound = on,
            ("tray", Some(on), _) => s.tray = on,
            ("news", Some(on), _) => s.news = on,
            ("player", Some(on), _) => s.player = on,
            ("tint", Some(on), _) => s.tint = on,
            ("mood", Some(on), _) => s.mood = on,
            ("slim", Some(on), _) => s.slim = on,
            ("lang", ..) => {
                s.lang = v.as_str().filter(|l| ["ru", "en"].contains(l)).unwrap_or("").into();
                win::speak(&s.lang);
            }
            ("template", ..) => s.template = v.as_str().unwrap_or("").chars().filter(|c| !c.is_control()).take(60).collect(),
            ("quiet", ..) => {
                let (now, clock) = win::now();
                let wait = match v.as_str() {
                    Some("hour") => 3600,
                    // the next 8 in the morning
                    Some("morning") => ((8 * 60 + 1440 - clock as u64 - 1) % 1440 + 1) * 60,
                    _ => 0,
                };
                (s.quiet, s.until) = if wait > 0 { ("until".into(), now + wait) } else { (v.as_str().filter(|q| *q == "hours").unwrap_or("off").into(), 0) };
            }
            ("from", _, Some(n)) => s.from = n.clamp(0.0, 1439.0) as u32,
            ("to", _, Some(n)) => s.to = n.clamp(0.0, 1439.0) as u32,
            (k, Some(on), _) if k.strip_prefix("source.").is_some_and(|k| media::SOURCES.contains(&k)) => {
                let k = k["source.".len()..].to_string();
                if on { s.sources.insert(k) } else { s.sources.remove(&k) };
            }
            ("auto", Some(on), _) => win::set_auto(on),
            ("windows", ..) => win::open_url("ms-settings:notifications"),
            ("volume", _, Some(n)) => s.volume = n.clamp(0.0, 1.0),
            ("sounds", _, Some(n)) => s.sounds = n.clamp(0.0, 1.0),
            ("zoom", _, Some(n)) => {
                s.zoom = (n.clamp(0.5, 2.0) * 10.0).round() / 10.0;
                let _ = self.view.zoom(s.zoom);
            }
            ("theme", ..) => {
                s.theme = v.as_str().unwrap_or("day").into();
                self.draft = None;
                self.look();
            }
            _ => return,
        }
        if key == "volume" || key == "sounds" {
            self.run(&format!("window.__stv&&__stv({},{})", self.set.volume, self.set.sounds));
        }
        if key == "slim" {
            self.fit();
        }
        if ["player", "mood"].contains(&key) || key.starts_with("source.") {
            self.tune();
        }
        if ["mood", "template"].contains(&key) {
            self.nagged = None;
            self.beat();
        }
        self.changed();
    }

    /// the theme editor. nothing is saved until you say so, but the whole window already looks like it
    fn make(&mut self, v: &Value) {
        let t = extras::own(&v["theme"]);
        match v["do"].as_str() {
            Some("try") => {
                // the page already painted itself
                self.draft = t;
                let t = self.theme();
                dress(t);
                return paint(&self.window, t);
            }
            Some("save") => {
                let Some(t) = t else { return };
                self.set.theme = t["id"].as_str().unwrap_or("").into();
                match self.set.mine.iter().position(|m| m["id"] == t["id"]) {
                    Some(i) => self.set.mine[i] = t,
                    None if self.set.mine.len() < 50 => self.set.mine.push(t),
                    None => return,
                }
                self.draft = None;
            }
            Some("drop") => {
                self.set.mine.retain(|m| m["id"] != v["id"]);
                if v["id"] == json!(self.set.theme) {
                    self.set.theme = "day".into();
                }
                self.draft = None;
            }
            _ => self.draft = None,
        }
        self.look();
        self.changed();
    }

    fn switch(&mut self, id: &str, on: bool) {
        self.busy.remove(id);
        if !on {
            self.set.plugins.remove(id);
            self.run(&format!("window.__st&&__st.off({})", json!(id)));
            return self.changed();
        }
        let Some(sha) = find(&self.index["plugins"], id).and_then(|p| p["sha256"].as_str()).map(String::from) else { return };
        if let Some(js) = self.plugin(id, &sha) {
            self.set.plugins.insert(id.into(), sha);
            self.run(&js);
            return self.changed();
        }
        self.busy.insert(id.into(), "wait");
        self.changed();
        let id = id.to_string();
        std::thread::spawn(move || {
            let r = extras::download(&id, &sha);
            if let Err(e) = &r {
                win::log(&format!("plugin {id}: {e}"));
            }
            tell(Msg::Plugin(id, sha, r.is_ok()));
        });
    }

    fn refresh(&mut self) {
        self.asked = Instant::now();
        std::thread::spawn(|| tell(Msg::Extras(extras::fetch())));
    }

    fn fresh(&mut self, v: Option<Value>) {
        self.github = v.is_some();
        if v.is_some() {
            self.index = extras::load();
            // pulled from the list? then it's gone here too, probably for a reason
            let gone: Vec<String> = self.set.plugins.keys().filter(|id| find(&self.index["plugins"], id).is_none()).cloned().collect();
            for id in gone {
                self.set.plugins.remove(&id);
                self.run(&format!("window.__st&&__st.off({})", json!(id)));
            }
            self.look();
        }
        self.changed();
    }

    fn tick(&mut self) {
        self.beat();
        if self.ready.is_some() {
            // restarting in the middle of a song is rude
            let mut loud = windows::Win32::Foundation::BOOL(0);
            if let Ok(c) = unsafe { self.view.controller().CoreWebView2() }.and_then(|c| c.cast::<ICoreWebView2_8>()) {
                let _ = unsafe { c.IsDocumentPlayingAudio(&mut loud) };
            }
            if !loud.as_bool() {
                self.run("window.__st&&__st.free()");
            }
        } else if !self.stuck && self.looked.map_or(true, |t| t.elapsed() > LOOK_EVERY) {
            self.looked = Some(Instant::now());
            let tried = self.set.tried.clone();
            std::thread::spawn(move || tell(Msg::Update(update::look(&tried))));
        }
    }

    fn found(&mut self, r: Result<Option<update::Ready>, String>) {
        match r {
            Ok(Some(r)) => {
                self.ready = Some(r);
                self.tell_page();
                self.tick();
            }
            Ok(None) => {}
            Err(e) => {
                win::log(&format!("update: {e}"));
                self.stuck = e.starts_with("can't write");
            }
        }
    }

    /// puts the new exe in place. true if it worked
    fn swap(&mut self) -> bool {
        let Some(r) = self.ready.take() else { return false };
        self.set.tried = r.version.clone();
        self.keep();
        match update::swap(&r) {
            Ok(()) => true,
            Err(e) => {
                win::log(&format!("update: {e}"));
                self.stuck = true;
                false
            }
        }
    }

    /// restart into the new version, on the same page and in the same shape: tray stays tray, minimized stays minimized
    fn upgrade(&mut self, at: &str) {
        if !self.swap() {
            return;
        }
        let shape = if !self.window.is_visible() { "--hidden" } else if self.window.is_minimized() { "--min" } else { "--still" };
        let mut args = vec!["--updated".to_string(), shape.into()];
        args.extend(path(at).map(|p| format!("--at={p}")));
        if let Err(e) = win::restart(&args) {
            win::log(&format!("update: the new one didn't start: {e}"));
            return update::undo();
        }
        tray::stop();
        self.quit = true;
    }

    fn bye(&mut self) {
        if self.leaving {
            return;
        }
        // your profile says you're listening to something, and in a second nobody will be there to fix it
        if matches!(self.mood, Some(Some(_))) || self.nagged.is_some() && self.set.mood {
            self.leaving = true;
            self.window.set_visible(false);
            self.run("window.__st?.mood&&__st.mood(null)");
            std::thread::spawn(|| {
                std::thread::sleep(Duration::from_secs(3));
                tell(Msg::Leave);
            });
            return;
        }
        self.leave();
    }

    fn leave(&mut self) {
        // leaving anyway, so next time you open it, it's already new
        if !self.swap() {
            self.keep();
        }
        tray::stop();
        self.quit = true;
    }

    /// the x button lands here. we don't quit, we go to the tray
    fn hide(&mut self) {
        self.keep();
        self.window.set_visible(false);
        self.wake(false);
        if !self.set.tip {
            self.set.tip = true;
            self.set.save();
            toast::plain(tr!("я остался в трее", "i'm still in the tray"), tr!("работает в фоне и пришлёт уведомления. совсем закрыть: правой кнопкой по иконке", "it runs in the background and sends notifications. to quit, right-click the icon"));
        }
    }

    /// remember size, place and zoom
    fn keep(&mut self) {
        let mut z = 1.0;
        if unsafe { self.view.controller().ZoomFactor(&mut z) }.is_ok() && (0.2..=5.0).contains(&z) {
            self.set.zoom = z;
        }
        self.set.save();
    }

    fn place(&mut self) {
        if !self.window.is_visible() || self.window.is_minimized() || self.full {
            return;
        }
        self.set.max = self.window.is_maximized();
        if !self.set.max {
            let s = self.window.inner_size();
            if let Ok(p) = self.window.outer_position() {
                self.set.place = Some([p.x, p.y, s.width as i32, s.height as i32]);
            }
        }
    }

    fn count(&mut self, messages: u64, other: u64) {
        (self.messages, self.other) = (messages, other);
        side::edit(|d| (d.messages, d.other) = (messages, other));
        let n = messages + other;
        self.window.set_title(&if n > 0 { format!("({n}) {NAME}") } else { NAME.into() });
        let dot = (n > 0).then(|| Icon::from_rgba(badge(), 16, 16).ok()).flatten();
        self.window.set_overlay_icon(dot.as_ref());
        tray::update(messages, other, &self.set);
    }

    /// news from web/site.js
    fn page(&mut self, body: &str) {
        let Ok(v) = serde_json::from_str::<Value>(body) else { return };
        match v["t"].as_str() {
            Some("counts") => self.count(v["messages"].as_u64().unwrap_or(0), v["other"].as_u64().unwrap_or(0)),
            Some("gone") => toast::gone(&v),
            Some("set") => self.change(v["key"].as_str().unwrap_or(""), &v["value"]),
            Some("plugin") => self.switch(v["id"].as_str().unwrap_or(""), v["on"] == true),
            Some("free") if v["ok"] == true && self.ready.is_some() => self.upgrade(v["at"].as_str().unwrap_or("/")),
            Some("mood") => self.moody(&v),
            Some("theme") => self.make(&v),
            Some("at") => side::edit(|d| d.at = v["path"].as_str().unwrap_or("").into()),
            Some("view") => side::edit(|d| d.settings = v["open"] == true),
            Some("me") => {
                let me = v["name"].as_str().map(|n| person(&v, n));
                if me.is_none() {
                    // somebody logged out. the next one has their own mood
                    self.mood = None;
                }
                let mood = v["mood"].as_str().unwrap_or("").to_string();
                side::edit(|d| (d.me, d.mood) = (me, mood));
            }
            Some("who") => {
                let who = v["list"].as_array().into_iter().flatten().filter_map(|p| Some(person(p, p["name"].as_str()?))).collect();
                let n = v["n"].as_u64().unwrap_or(0);
                side::edit(|d| (d.who, d.chats) = (who, n));
            }
            Some("panel") => {
                self.tell_page();
                if self.asked.elapsed() > Duration::from_secs(if self.github { 1800 } else { 60 }) {
                    self.refresh();
                }
            }
            Some("toast" | "many") if self.set.notify => {
                let (now, clock) = win::now();
                if !self.set.hushed(now, clock) {
                    toast::show(&v, &self.set);
                }
            }
            _ => {}
        }
    }
}

fn find<'a>(list: &'a Value, id: &str) -> Option<&'a Value> {
    list.as_array()?.iter().find(|x| x["id"] == json!(id))
}

/// someone with a face, as the page describes them
fn person(v: &Value, name: &str) -> side::Person {
    let pic = v["image"].as_str().and_then(|s| base64::engine::general_purpose::STANDARD.decode(s).ok()).and_then(|b| pic::load(&b, false));
    side::Person { name: name.chars().take(80).collect(), path: v["path"].as_str().and_then(path).unwrap_or("/home".into()), pic }
}

/// how wide the panel is, in real pixels. a narrow window needs the space more than we do
fn side_width(w: &Window, set: &Settings) -> u32 {
    let k = w.scale_factor();
    let wide = !set.slim && w.inner_size().width as f64 / k >= 900.0;
    ((if wide { side::WIDE } else { side::SLIM }) as f64 * k).round() as u32
}

/// the part of the window that's left for the site
fn rest(w: &Window, side: u32) -> Rect {
    let s = w.inner_size();
    Rect { position: PhysicalPosition::new(side as i32, 0).into(), size: PhysicalSize::new(s.width.saturating_sub(side).max(1), s.height.max(1)).into() }
}

/// the panel and the title bar in the theme's colors
fn paint(w: &Window, t: Option<&Value>) {
    let i = |i: usize| t.and_then(|t| t[extras::COLORS[i]].as_str()).unwrap_or(DAY[i]);
    let c = std::array::from_fn(|n| side::rgb(i(n)));
    win::caption(w.hwnd(), c[0], c[4]);
    side::edit(|d| d.colors = c);
}

/// background of a theme. shows for a moment before the page does
fn back(t: Option<&Value>) -> (u8, u8, u8, u8) {
    let n = t.and_then(|t| u32::from_str_radix(t["bg"].as_str()?.get(1..)?, 16).ok()).unwrap_or(0xe5e5e5);
    ((n >> 16) as u8, (n >> 8) as u8, n as u8, 255)
}

fn dress(t: Option<&Value>) {
    let c = |k: &str, or: &str| t.and_then(|t| t[k].as_str()).unwrap_or(or).to_string();
    *LOOK.lock().unwrap() = [c("bg", "#e5e5e5"), c("text", "#111111"), c("muted", "#5d5d5d"), c("link", "#1751d5")];
}

/// the orange dot on the taskbar button
fn badge() -> Vec<u8> {
    (0..256).flat_map(|i| {
        let (x, y) = ((i % 16) as i32 * 2 - 15, (i / 16) as i32 * 2 - 15);
        if x * x + y * y <= 180 { [255, 92, 40, 255] } else { [0; 4] }
    }).collect()
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let has = |k: &str| args.iter().any(|a| a == k);
    let to = args.iter().find_map(|a| link(a));
    if !win::only(has("--restart")) {
        win::pass(to.as_deref().unwrap_or(""));
        return;
    }
    if has("--restart") {
        // the engine needs a second to let go of its folder
        std::thread::sleep(Duration::from_millis(900));
    }
    update::sweep();
    let _ = std::fs::create_dir_all(dir());
    if !engine() {
        win::message(tr!("на компе нет webview2, без него окно не открыть. поставь «evergreen bootstrapper» с сайта microsoft и запусти ещё раз", "webview2 isn't installed and the window needs it. get the \"evergreen bootstrapper\" from microsoft and try again"));
        win::open_url("https://developer.microsoft.com/microsoft-edge/webview2/");
        return;
    }
    win::register();
    toast::sweep();

    let set = Settings::load();
    win::speak(&set.lang);
    let index = extras::load();
    let theme = set.mine.iter().find(|t| t["id"] == json!(set.theme)).or_else(|| find(&index["themes"], &set.theme)).cloned();
    dress(theme.as_ref());
    let events = EventLoopBuilder::<Msg>::with_user_event().build();
    let _ = PROXY.set(Mutex::new(events.create_proxy()));
    let hidden = has("--hidden") && to.is_none();
    // back from an update: don't jump in front of whatever you're doing
    let still = has("--still") || has("--min");
    let at = args.iter().find_map(|a| a.strip_prefix("--at=")).and_then(path);
    let mut b = WindowBuilder::new()
        .with_title(NAME)
        .with_window_icon(Icon::from_rgba(icon::rgba(64, false), 64, 64).ok())
        .with_visible(still)
        .with_focused(!still)
        .with_drag_and_drop(false)
        .with_background_color(back(theme.as_ref()))
        .with_theme(theme.as_ref().map(|t| if t["dark"] == true { Theme::Dark } else { Theme::Light }))
        .with_min_inner_size(LogicalSize::new(380, 480))
        .with_inner_size(LogicalSize::new(1180, 800));
    // the old spot is only good if that monitor is still plugged in
    if let Some([x, y, w, h]) = set.place {
        let seen = events.available_monitors().any(|m| {
            let (p, s) = (m.position(), m.size());
            x + w / 2 >= p.x && x + w / 2 < p.x + s.width as i32 && y >= p.y - 10 && y < p.y + s.height as i32 - 60
        });
        if seen && w > 0 && h > 0 {
            b = b.with_position(PhysicalPosition::new(x, y)).with_inner_size(PhysicalSize::new(w as u32, h as u32));
        }
    }
    let window = match b.with_maximized(set.max && !hidden).build(&events) {
        Ok(w) => w,
        Err(e) => return win::message(&e.to_string()),
    };
    if let Err(e) = side::start(window.hwnd()) {
        win::log(&format!("panel: {e}"));
    }
    paint(&window, theme.as_ref());
    let mut ctx = WebContext::new(Some(dir().join("engine")));
    let mut tries = 0;
    let view = loop {
        match webview(&mut ctx, &window, back(theme.as_ref()), rest(&window, side_width(&window, &set))) {
            Ok(v) => break v,
            Err(_) if tries < 4 && has("--restart") => {
                tries += 1;
                std::thread::sleep(Duration::from_millis(800));
            }
            Err(e) => return win::message(&e.to_string()),
        }
    };
    let _ = view.zoom(set.zoom);
    tray::start(&set);

    let grow = hidden && set.max;
    let mut app = App { window, view, set, messages: 0, other: 0, awake: true, grow, born: Instant::now(), index, github: false, asked: Instant::now(), busy: HashMap::new(), scripts: vec![], waiting: 0, again: false, start: to.or(at).or(Some("/".into())), ready: None, stuck: false, looked: None, draft: None, full: false, music: media::start(), track: None, silent: None, mood: None, nagged: None, leaving: false, quit: false };
    app.fit();
    app.show();
    app.tune();
    app.inject();
    app.refresh();
    if hidden {
        app.wake(false);
    } else if still {
        if has("--min") {
            app.window.set_minimized(true);
            app.wake(false);
        }
    } else {
        app.open();
    }
    if has("--updated") {
        toast::plain(NAME, &format!("{} {}", tr!("обновился до", "updated to"), update::VERSION));
    }
    std::thread::spawn(|| loop {
        std::thread::sleep(TICK);
        tell(Msg::Tick);
    });

    events.run(move |event, _, flow| {
        *flow = ControlFlow::Wait;
        let _ = &ctx;
        match event {
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                if app.set.tray {
                    app.hide();
                } else {
                    app.bye();
                }
            }
            Event::WindowEvent { event: WindowEvent::Resized(_) | WindowEvent::Moved(_), .. } => {
                let on = app.window.is_visible() && !app.window.is_minimized();
                app.wake(on);
                app.fit();
                app.place();
                // dropdowns and such need to know the window moved
                let _ = unsafe { app.view.controller().NotifyParentWindowPositionChanged() };
            }
            // clicked the title bar or came back with alt+tab, keep typing where you were
            Event::WindowEvent { event: WindowEvent::Focused(true), .. } if app.awake => drop(app.view.focus()),
            Event::UserEvent(m) => match m {
                Msg::Open(p) => {
                    app.open();
                    if let Some(p) = p {
                        app.go(&p);
                    }
                }
                Msg::Go(p) => app.go(&format!("/{}", p.trim_start_matches('/'))),
                Msg::Page(b) => app.page(&b),
                Msg::Script(id) => app.script(id),
                Msg::Extras(v) => app.fresh(v),
                Msg::Tick => app.tick(),
                Msg::Beat => app.beat(),
                Msg::Side(a) => app.side(a),
                Msg::Tab => side::focus(),
                Msg::Full(on) => app.fill(on),
                Msg::Track(t) => app.played(t.map(|t| *t)),
                Msg::Leave if app.leaving => app.leave(),
                Msg::Leave => {}
                Msg::Update(r) => app.found(r),
                Msg::Plugin(id, _, false) => {
                    app.busy.insert(id, "bad");
                    app.changed();
                }
                Msg::Plugin(id, ..) => app.switch(&id, true),
                Msg::Down(p) => drop(app.view.load_url(&own(&p, true))),
                Msg::Crashed { engine: false } => drop(app.view.load_url(&own("/", false))),
                Msg::Crashed { engine: true } => {
                    app.set.save();
                    // died right after start? it'll just keep dying, don't loop
                    if app.born.elapsed() > Duration::from_secs(30) {
                        let _ = win::restart(&if app.window.is_visible() { vec![] } else { vec!["--hidden".into()] });
                    } else {
                        win::message(tr!("движок окна сломался и не запускается. попробуй перезагрузить комп", "the window engine broke and won't start. try rebooting"));
                    }
                    tray::stop();
                    app.quit = true;
                }
                Msg::Menu(id) => match id {
                    tray::OPEN => app.open(),
                    tray::MESSAGES | tray::ACTIVITY => {
                        app.open();
                        app.go(if id == tray::MESSAGES { "/messenger" } else { "/activity" });
                    }
                    tray::SETTINGS => {
                        app.open();
                        app.run("window.__st?.open&&__st.open()");
                    }
                    tray::NOTIFY if app.set.notify && !toast::allowed() => app.change("windows", &json!(true)),
                    tray::NOTIFY => app.change("notify", &json!(!app.set.notify)),
                    tray::TEXT => app.change("text", &json!(!app.set.text)),
                    tray::SOUND => app.change("sound", &json!(!app.set.sound)),
                    tray::AUTO => app.change("auto", &json!(!win::auto())),
                    tray::QUIT => app.bye(),
                    _ => {}
                },
            },
            _ => {}
        }
        if app.quit {
            *flow = ControlFlow::Exit;
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn links() {
        assert_eq!(link(&format!("{ID}:/messenger/ab-1")).as_deref(), Some("/messenger/ab-1"));
        assert_eq!(link(&format!("{ID}://evil.com/x")).as_deref(), Some("/evil.com/x"));
        assert_eq!(link(&format!("{ID}:/a\");alert(1)//")), None);
        assert_eq!(link("https://example.com/"), None);
        assert_eq!(link(&format!("{ID}:")), None);
        assert!(local(&format!("{SITE}.evil.com/")).is_none());
        assert_eq!(local(&format!("{SITE}/home")), Some("/home"));
        assert!(own("/activity?category=friends", true).ends_with("?to=%2Factivity%3Fcategory%3Dfriends&down"));
    }

    #[test]
    fn icons() {
        for n in [16, 20, 24, 32, 64] {
            assert_eq!(icon::rgba(n, true).len(), n * n * 4);
        }
        let i = icon::rgba(20, false);
        assert_eq!(i[(10 * 20 + 10) * 4 + 3], 255);
        assert!(i[3] < 255, "the corner should be see-through");
    }
}
