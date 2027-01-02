//! spaceten web desktop: the site in its own window. sits in the tray and throws system notifications.
//! `--hidden` starts straight in the tray, `spaceten-web-desktop:/path` opens a page (that's how clicking a notification works)

#![cfg_attr(windows, windows_subsystem = "windows")]
// the settings state is one big json!, the macro needs more room than it gets by default
#![recursion_limit = "256"]

/// a string in whatever language the system speaks
macro_rules! tr {
    ($ru:literal, $en:literal) => {
        if crate::win::en() { $en } else { $ru }
    };
}

/// a script for the page, with its name on it. without one an error in the log says which line, but not of what
macro_rules! web {
    ($file:literal) => {
        concat!(include_str!(concat!("../web/", $file)), "\n//# sourceURL=spaceten/", $file, "\n")
    };
}

mod apps;
mod extras;
mod games;
mod icon;
#[cfg(target_env = "gnu")]
mod loader;
mod media;
mod net;
mod pic;
mod settings;
mod side;
mod stickers;
mod studio;
mod toast;
mod tray;
mod update;
mod win;

use base64::Engine;
use serde_json::{json, Value};
use settings::Settings;
use std::borrow::Cow;
use std::cell::Cell;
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
use webview2_com::{CallDevToolsProtocolMethodCompletedHandler, AddScriptToExecuteOnDocumentCreatedCompletedHandler, ContainsFullScreenElementChangedEventHandler, FocusChangedEventHandler, HistoryChangedEventHandler, MoveFocusRequestedEventHandler, NavigationCompletedEventHandler, ProcessFailedEventHandler};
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
/// a test build only updates from a fake release address. pointed at the real one, it would swap itself for a normal build
const UPDATES: bool = !TEST || option_env!("SPACETEN_RELEASES").is_some();
/// you paused the song. wait a bit before putting the old mood back, maybe it's just a phone call
const PAUSE: Duration = Duration::from_secs(if TEST { 6 } else { 20 });
/// the site didn't take the mood, don't nag it
const SULK: Duration = Duration::from_secs(if TEST { 6 } else { 60 });
/// colors of the site itself, for the panel
const DAY: [&str; 8] = ["#f3f3f3", "#ffffff", "#ebebeb", "#d9d9d9", "#151515", "#666666", "#1751d5", "#1751d5"];
/// our own pages: "opening" and "the site is down"
const OWN: &str = "https://spaceten.localhost/";

pub enum Msg {
    /// show the window, and go somewhere if there's a path
    Open(Option<String>),
    /// a link from an account that asked for a new window
    Go(String, String),
    /// launch an app with the account that followed the play link
    Play(String, String),
    Player(tao::window::WindowId, apps::Action),
    SignIn(tao::window::WindowId, String),
    Menu(u32),
    /// the page said something. which account, what
    Page(String, String),
    /// the page didn't open
    Down(String, String),
    Crashed { acct: String, engine: bool },
    /// the engine took one of our scripts and gave it a number
    Script(String, String),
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
    /// nobody in the background minds, so ask the page on screen if an update may restart us
    Free,
    /// a game started, or the last one closed
    Game(Option<String>),
    /// the sticker server answered: account, ok, data, which request
    Stickers(String, bool, Value, Value),
    /// waited long enough, just close
    Leave,
    /// looked for a new version. found one, found nothing, or it broke
    Update(Result<Option<update::Ready>, String>),
    /// typed an answer right in a notification: account, chat, text
    Reply(String, String, String),
    /// the theme editor said something
    Studio(String),
    /// studio needs something from the site: number, path
    Pull(u64, String),
    /// a page can go back now, or forward: account, back, forward
    History(String, bool, bool),
}

/// colors of our own pages: background, text, quiet text, links
static LOOK: Mutex<[String; 4]> = Mutex::new([const { String::new() }; 4]);
static PROXY: OnceLock<Mutex<EventLoopProxy<Msg>>> = OnceLock::new();

pub fn tell(m: Msg) {
    if let Some(p) = PROXY.get() {
        // a panic somewhere else shouldn't take every later message down with it
        let _ = p.lock().unwrap_or_else(|e| e.into_inner()).send_event(m);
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

// a windows notification can start the app or reach an existing window
fn notification_target(p: String) -> (Option<String>, String) {
    match p.strip_prefix("/~").and_then(|r| r.split_once('/')) {
        Some((a, rest)) => (Some(a.to_string()), format!("/{}", rest.trim_start_matches('/'))),
        None => (None, p),
    }
}

fn own(to: &str, down: bool) -> String {
    let to: String = to.bytes().map(|b| if b.is_ascii_alphanumeric() { (b as char).to_string() } else { format!("%{b:02X}") }).collect();
    format!("{OWN}?to={to}{}", if down { "&down" } else { "" })
}

static ICON_COLOR: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);

fn icon_color() -> [u8;4] {
    ICON_COLOR.load(std::sync::atomic::Ordering::Relaxed).to_be_bytes()
}

fn wait_page() -> String {
    let [bg, text, muted, link] = LOOK.lock().unwrap().clone();
    include_str!("../web/wait.html")
        .replace("{bg}", &bg)
        .replace("{text}", &text)
        .replace("{muted}", &muted)
        .replace("{link}", &link)
        .replace("{LANG}", tr!("ru", "en"))
        .replace("{ICON}", &icon::svg(icon_color()))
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

/// where an account keeps its cookies and everything. the first one keeps the old folder, so updating doesn't log you out
fn engine_dir(acct: &str) -> PathBuf {
    dir().join(if acct == "a0" { "engine".into() } else { format!("engine-{acct}") })
}

fn browser_args(acct: &str) -> String {
    // edge basically freezes timers of hidden pages after a few minutes, and the site would keep losing its connection. we live in the background, so no thanks
    let args = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,IntensiveWakeUpThrottling,CalculateNativeWinOcclusion \
        --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows \
        --autoplay-policy=no-user-gesture-required";
    // tests poke at every account's page, each engine needs its own debugging port
    let extra = std::env::var("SPACETEN_ARGS").unwrap_or_default();
    let shift = acct.trim_start_matches('a').parse::<u16>().unwrap_or(0);
    let extra = extra.split(' ').map(|a| match a.strip_prefix("--remote-debugging-port=").and_then(|p| p.parse::<u16>().ok()) {
        Some(p) => format!("--remote-debugging-port={}", p + shift),
        None => a.into(),
    }).collect::<Vec<_>>().join(" ");
    if TEST { format!("{args} {extra}") } else { args.into() }
}

fn webview(ctx: &mut WebContext, w: &Window, bg: (u8, u8, u8, u8), at: Rect, acct: &str) -> wry::Result<WebView> {
    let js = |s: &str| s.replace("{SITE}", SITE);
    let source = acct.to_string();
    let popup = source.clone();
    let view = WebViewBuilder::with_web_context(ctx)
        .with_additional_browser_args(browser_args(acct))
        // https, so the site's own https page may load sticker pictures from here
        .with_https_scheme(true)
        .with_custom_protocol("spaceten".into(), |_, rq| {
            if rq.uri().path().starts_with("/stickers/") {
                return stickers::serve(rq.uri().path());
            }
            Response::builder().header("Content-Type", "text/html; charset=utf-8").body(Cow::Owned(wait_page().into_bytes())).unwrap()
        })
        // "false" is the one that runs before the page and inside frames too. the plain version is late to the party
        .with_initialization_script_for_main_only(web!("frame.js"), false)
        .with_initialization_script_for_main_only(&js(web!("core.js")), false)
        .with_initialization_script_for_main_only(&js(web!("site.js")), false)
        .with_initialization_script_for_main_only(&js(web!("tr.js")), false)
        .with_initialization_script_for_main_only(web!("mood.js"), false)
        .with_initialization_script_for_main_only(web!("stickers.js"), false)
        .with_initialization_script_for_main_only(web!("chatui.js"), false)
        .with_initialization_script_for_main_only(web!("chat.js"), false)
        .with_initialization_script_for_main_only(web!("theme.js"), false)
        .with_initialization_script_for_main_only(web!("panel.js"), false)
        .with_initialization_script_for_main_only(web!("rf/base.js"), false)
        .with_initialization_script_for_main_only(web!("rf/clean.js"), false)
        .with_initialization_script_for_main_only(web!("rf/style.js"), false)
        .with_initialization_script_for_main_only(web!("rf/posts.js"), false)
        .with_initialization_script_for_main_only(web!("rf/post.js"), false)
        .with_initialization_script_for_main_only(web!("rf/people.js"), false)
        .with_initialization_script_for_main_only(web!("rf/clubs.js"), false)
        .with_initialization_script_for_main_only(web!("rf/apps.js"), false)
        .with_initialization_script_for_main_only(web!("rf/classic.js"), false)
        .with_initialization_script_for_main_only(web!("rf/profile.js"), false)
        .with_initialization_script_for_main_only(web!("rf/account.js"), false)
        .with_initialization_script_for_main_only(web!("mini.js"), false)
        .with_initialization_script_for_main_only(web!("activity.js"), false)
        .with_initialization_script_for_main_only(web!("workspace.js"), false)
        .with_initialization_script_for_main_only(web!("rf/start.js"), false)
        .with_background_color(bg)
        .with_hotkeys_zoom(true)
        .with_clipboard(true)
        .with_devtools(TEST)
        .with_navigation_handler(move |u| {
            if local(&u).is_some_and(|p| apps::launch(&source, p)) {
                return false;
            }
            let ours = u == "about:blank" || u.starts_with(OWN) || local(&u).is_some();
            if !ours {
                win::open_url(&u);
            }
            ours
        })
        .with_new_window_req_handler(move |u| {
            match local(&u) {
                Some(p) => tell(Msg::Go(popup.clone(), p.into())),
                None => win::open_url(&u),
            }
            false
        })
        .with_ipc_handler({
            let acct = acct.to_string();
            move |rq| {
                let from = rq.uri().to_string();
                if from.starts_with(OWN) || local(&from).is_some() {
                    tell(Msg::Page(acct.clone(), rq.body().clone()));
                }
            }
        })
        .with_bounds(at)
        .build_as_child(w)?;
    let _ = watch(&view, acct);
    Ok(view)
}

/// throws out what the page doesn't need anymore. the engine does it by itself too, but only once it's short of memory, and that's late
fn sweep(view: &WebView) {
    let done = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|r, _| {
        if let Err(e) = r {
            win::log(&format!("sweep: {e}"));
        }
        Ok(())
    }));
    let _ = unsafe { view.controller().CoreWebView2().and_then(|c| c.CallDevToolsProtocolMethod(windows::core::w!("HeapProfiler.collectGarbage"), windows::core::w!("{}"), &done)) };
}

/// the engine telling on itself: a page didn't open, or it crashed
fn watch(view: &WebView, acct: &str) -> windows::core::Result<()> {
    let (a, b, c) = (acct.to_string(), acct.to_string(), acct.to_string());
    unsafe {
        let core = view.controller().CoreWebView2()?;
        let mut token = Default::default();
        core.add_HistoryChanged(
            &HistoryChangedEventHandler::create(Box::new(move |core, _| {
                let (mut back, mut forth) = (Default::default(), Default::default());
                if let Some(core) = core {
                    core.CanGoBack(&mut back)?;
                    core.CanGoForward(&mut forth)?;
                }
                tell(Msg::History(c.clone(), back.as_bool(), forth.as_bool()));
                Ok(())
            })),
            &mut token,
        )?;
        core.add_NavigationCompleted(
            &NavigationCompletedEventHandler::create(Box::new(move |core, args| {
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
                    tell(Msg::Down(a.clone(), local(&u).unwrap_or("/").into()));
                }
                Ok(())
            })),
            &mut token,
        )?;
        core.add_ProcessFailed(
            &ProcessFailedEventHandler::create(Box::new(move |_, args| {
                let mut kind = Default::default();
                if let Some(a) = args {
                    a.ProcessFailedKind(&mut kind)?;
                }
                if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED {
                    tell(Msg::Crashed { acct: b.clone(), engine: true });
                } else if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED {
                    tell(Msg::Crashed { acct: b.clone(), engine: false });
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
        view.controller().add_GotFocus(
            &FocusChangedEventHandler::create(Box::new(|_, _| {
                studio::HELD.store(false, std::sync::atomic::Ordering::Relaxed);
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

/// one account: its own engine, its own cookies, its own page. only one is on screen, the rest just listen
struct Tab {
    pages: side::Pages,
    id: String,
    connected: Option<bool>,
    view: WebView,
    players: Vec<apps::Player>,
    _ctx: WebContext,
    /// numbers of our scripts inside the engine
    scripts: Vec<String>,
    /// how many it still has to confirm
    waiting: usize,
    /// something changed while we were waiting, go again
    again: bool,
    /// where to go once the scripts are in place
    start: Option<String>,
    messages: u64,
    other: u64,
    me: Option<side::Person>,
    mood: String,
    status: String,
    who: Vec<side::Person>,
    chats: u64,
    /// friends online: a few faces and the full count
    online: Vec<side::Person>,
    online_n: u64,
    at: String,
    /// somewhere to go back or forward to
    back: bool,
    forth: bool,
    /// last time its page crashed
    fell: Option<Instant>,
}

impl Tab {
    fn new(id: &str, w: &Window, set: &Settings, bg: (u8, u8, u8, u8), start: &str) -> wry::Result<Tab> {
        let mut ctx = WebContext::new(Some(engine_dir(id)));
        let view = webview(&mut ctx, w, bg, rest(w, side_width(w, set)), id)?;
        let _ = view.zoom(set.zoom);
        Ok(Tab { pages: side::Pages::default(), connected: None, id: id.into(), view, players: vec![], _ctx: ctx, scripts: vec![], waiting: 0, again: false, start: Some(start.into()), messages: 0, other: 0, me: None, mood: String::new(), status: String::new(), who: vec![], chats: 0, online: vec![], online_n: 0, at: String::new(), back: false, forth: false, fell: None })
    }
}

struct App {
    window: Window,
    tabs: Vec<Tab>,
    /// which tab is on screen
    cur: usize,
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
    /// new version, downloaded and waiting for a good moment
    ready: Option<update::Ready>,
    /// the folder won't let us update
    stuck: bool,
    looked: Option<Instant>,
    /// you asked for an update check in settings: "checking", then "latest" or "fail". a found one shows as "soon"
    asked_update: Option<&'static str>,
    /// a theme you're still making
    draft: Option<Value>,
    full: bool,
    music: Sender<media::Cmd>,
    track: Option<media::Track>,
    /// when the song stopped
    silent: Option<Instant>,
    games: Sender<games::Cmd>,
    /// the game that runs right now
    game: Option<String>,
    /// what the site has in your mood because of us. the outer none means we don't know yet
    mood: Option<Option<String>>,
    /// last time we asked, and how long to leave it alone after that
    nagged: Option<(Instant, Duration)>,
    /// closing, just putting the old mood back first
    leaving: bool,
    quit: bool,
    /// a removed account's page, alive for a few more seconds to tidy up the profile
    parting: Option<(Instant, Tab)>,
    /// some account in the background has a half typed text, so no restart for now
    typing: bool,
    /// the theme editor on the right, once you've opened it
    pane: Option<studio::Pane>,
    /// the theme that's on its way to the profile, waiting for the site to say ok
    upload: Value,
    /// how the window was split last time: panel, editor, width, height, scale in percent
    laid: Cell<Option<[u32; 5]>>,
}

impl App {
    /// hidden window: the page keeps running, but eats less memory
    fn wake(&mut self, on: bool) {
        if self.awake != on {
            self.awake = on;
            let _ = self.view().set_visible(on);
            let _ = self.view().set_memory_usage_level(if on { MemoryUsageLevel::Normal } else { MemoryUsageLevel::Low });
            if !on {
                sweep(self.view());
            }
        }
    }

    fn view(&self) -> &WebView {
        &self.tabs[self.cur].view
    }

    fn tab(&self, id: &str) -> Option<usize> {
        self.tabs.iter().position(|t| t.id == id)
    }

    /// same thing on every account's page
    fn all(&self, js: &str) {
        for t in &self.tabs {
            let _ = t.view.evaluate_script(js);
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
        let _ = self.view().focus();
    }

    fn go(&self, p: &str) {
        if apps::launch(&self.tabs[self.cur].id, p) {
            return;
        }
        // a picture or a file isn't a page. the site can't show it, so pictures open in the viewer and the rest in your browser
        if p.starts_with("/api/v1/media/") {
            return self.run(&format!("window.__st?.view?__st.view({}):0", json!(p)));
        }
        if ["/api/", "/public/", "/assets/"].iter().any(|s| p.starts_with(s)) {
            return win::open_url(&format!("{SITE}{p}"));
        }
        let _ = self.view().evaluate_script(&format!("(p=>window.__go?__go(p):location.assign({}+p))({})", json!(SITE), json!(p)));
    }

    fn run(&self, js: &str) {
        let _ = self.view().evaluate_script(js);
    }

    fn theme(&self) -> Option<&Value> {
        self.draft.as_ref().or_else(|| (self.set.theme == "icq-classic").then(icq_theme)).or_else(|| self.set.mine.iter().find(|t| t["id"] == json!(self.set.theme))).or_else(|| find(&self.index["themes"], &self.set.theme))
    }

    /// splits the window: panel on the left, the theme editor on the right if it's open, site gets the rest
    fn fit(&self) {
        let s = self.window.inner_size();
        if s.width == 0 || s.height == 0 {
            return;
        }
        let mut w = if self.full { 0 } else { side_width(&self.window, &self.set) };
        let k = self.window.scale_factor();
        let right = match &self.pane {
            Some(p) if p.open && !self.full => ((studio::WIDTH * k).round() as u32).min(s.width.saturating_sub(w) / 2),
            _ => 0,
        };
        // the site turns into its phone look below about 840 pixels. the editor needs your desktop profile,
        // so the panel goes slim for a while
        if right > 0 && (s.width.saturating_sub(w + right) as f64) / k < 840.0 {
            w = w.min((side::SLIM as f64 * k).round() as u32);
        }
        let top = if self.full { 0 } else { side::title::height(k) };
        let height = s.height.saturating_sub(top).max(1);
        side::place(w as i32, height as i32, s.width as i32, top as i32);
        // dragging the window around lands here too, with nothing to resize
        let now = [w, right, s.width, s.height, (k * 100.0).round() as u32];
        if self.laid.replace(Some(now)) == Some(now) {
            return;
        }
        let mut site = rest(&self.window, w);
        site.position = PhysicalPosition::new(w as i32, top as i32).into();
        site.size = PhysicalSize::new(s.width.saturating_sub(w + right).max(1), height).into();
        // only the page you see. the rest would redo their whole layout on every step of a resize, turn() sizes them when their time comes
        let _ = self.view().set_bounds(site);
        if side::settings_open() { self.settings_inset(); }
        if let Some(p) = &self.pane {
            let at = Rect { position: PhysicalPosition::new((s.width - right) as i32, top as i32).into(), size: PhysicalSize::new(right.max(1), height).into() };
            let _ = p.view.set_bounds(at);
        }
    }

    /// you opened the editor on your profile page
    fn design(&mut self, acct: &str, v: &Value) {
        let s = |k: &str| v[k].as_str().unwrap_or("").to_string();
        studio::set_who(studio::Who { acct: acct.into(), id: s("id"), nick: s("nick"), now: v["now"].clone() });
        if self.pane.is_none() {
            match studio::Pane::new(&self.window, rest(&self.window, 0), back(self.theme())) {
                Ok(p) => self.pane = Some(p),
                Err(e) => {
                    self.run(&format!("window.__st?.studio&&__st.studio({})", json!({"do": "broken", "text": e.to_string()})));
                    return;
                }
            }
        }
        self.pane_look();
        let lang = if win::en() { "en" } else { "ru" };
        let p = self.pane.as_mut().unwrap();
        p.switch(acct, lang);
        p.open = true;
        // its place first, or it covers the whole window for a moment
        self.fit();
        let p = self.pane.as_ref().unwrap();
        let _ = p.view.set_visible(true);
        let _ = p.view.focus();
    }

    /// the editor wears the app's colors
    fn pane_look(&self) {
        let t = self.theme();
        let mut c = serde_json::Map::new();
        for (i, k) in ["bg", "card", "raised", "line", "text", "muted", "accent", "link"].iter().enumerate() {
            c.insert(k.to_string(), t.and_then(|t| t[*k].as_str()).map_or_else(|| json!(DAY[i]), |v| json!(v)));
        }
        c.insert("dark".into(), json!(t.is_some_and(|t| t["dark"] == true)));
        let c = Value::Object(c);
        if let Some(p) = &self.pane {
            let _ = p.view.evaluate_script(&format!("window.__desk&&__desk.look({c})"));
            let _ = p.view.set_background_color(back(t));
        }
        studio::set_look(c);
    }

    /// back in the window: the keyboard goes where it was, the editor or the page
    fn refocus(&self) {
        match &self.pane {
            Some(p) if p.open && studio::HELD.load(std::sync::atomic::Ordering::Relaxed) => drop(p.view.focus()),
            _ => drop(self.view().focus()),
        }
    }

    fn design_shut(&mut self) {
        let Some(p) = self.pane.as_mut().filter(|p| p.open) else { return };
        p.open = false;
        let _ = p.view.set_visible(false);
        self.fit();
        if self.awake {
            let _ = self.view().focus();
        }
    }

    /// the editor → the page
    fn studio(&mut self, body: &str) {
        let Ok(v) = serde_json::from_str::<Value>(body) else { return };
        if !self.pane.as_ref().is_some_and(|p| p.open && p.acct == self.tabs[self.cur].id) {
            return;
        }
        if v["do"] == "save" {
            self.upload = v["theme"].clone();
        }
        let keep = ["do", "code", "about", "meet", "key", "text", "one", "dirty", "same"];
        let m: serde_json::Map<String, Value> = keep.iter().map(|k| (k.to_string(), v[*k].clone())).collect();
        self.run(&format!("window.__st?.studio&&__st.studio({})", Value::Object(m)));
    }

    /// studio asked for something from the site. the page of the account it works for fetches it
    fn pull(&self, id: u64, path: &str) {
        // the account it works for is gone? then nobody fetches, another account's cookies would hand it someone else's stuff
        let k = match studio::who() {
            Some(w) => self.tab(&w.acct),
            None => Some(self.cur),
        };
        let Some(k) = k else { return studio::pulled(id, None) };
        let v = &self.tabs[k].view;
        // our own "opening" page can't, only the site
        if !v.url().is_ok_and(|u| local(&u).is_some()) {
            return studio::pulled(id, None);
        }
        let _ = v.evaluate_script(&format!("window.__st?.pull?__st.pull({id},{p}):window.ipc.postMessage(JSON.stringify({{t:'pulled',id:{id},ok:false,status:-1}}))", p = json!(path)));
    }

    /// the page → the editor
    fn pane_call(&self, js: &str) {
        if let Some(p) = self.pane.as_ref().filter(|p| p.open) {
            let _ = p.view.evaluate_script(&format!("window.__desk&&{js}"));
        }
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
        let _ = self.games.send(games::Cmd::Use(self.set.games, self.set.own_games.clone()));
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
        let tab = &self.tabs[self.cur];
        // the next account in line, and whether something's waiting for you over there
        let next = (self.tabs.len() > 1).then(|| {
            let n = &self.tabs[(self.cur + 1) % self.tabs.len()];
            (self.name(n), self.tabs.iter().enumerate().any(|(i, t)| i != self.cur && t.messages + t.other > 0))
        });
        side::edit(|d| {
            d.skin = s.pages.clone();
            d.connected = tab.connected;
            d.order = side::nav_order(&s.pins);
            (d.track, d.tint, d.more, d.news) = (t, s.tint, s.more, s.news);
            let line = if self.set.field == "status" && self.writes() { tab.status.clone() } else { tab.mood.clone() };
            (d.me, d.mood, d.who, d.chats, d.at, d.messages, d.other) = (tab.me.clone(), line, tab.who.clone(), tab.chats, tab.at.clone(), tab.messages, tab.other);
            d.next = next;
            d.pages.clone_from(&tab.pages);
            (d.back, d.forth) = tab.pages.arrows.unwrap_or((tab.back, tab.forth));
            (d.online, d.online_n) = if s.friends { (tab.online.clone(), tab.online_n) } else { (vec![], 0) };
        });
    }

    fn template(&self) -> &str {
        if self.set.template.trim().is_empty() { tr!("♪ {артист} — {трек}", "♪ {artist} — {track}") } else { &self.set.template }
    }

    /// do we put anything into the profile at all
    fn writes(&self) -> bool {
        self.set.mood || self.set.games
    }

    /// how long the text can be: the site gives a mood 60 characters and a status 280
    fn room(&self) -> usize {
        if self.set.field == "status" { 280 } else { 60 }
    }

    /// is the profile what it should be? if not, ask the page to change it. the page knows your account, we don't
    fn beat(&mut self) {
        if self.parting.as_ref().is_some_and(|(t, _)| t.elapsed() > Duration::from_secs(6)) {
            self.parting = None;
        }
        if self.leaving || self.nagged.is_some_and(|(t, wait)| t.elapsed() < wait) {
            return;
        }
        let want = match (&self.game, &self.track) {
            // a game wins over a song
            (Some(g), _) if self.set.games => Some(media::fit(&format!("{} {g}", tr!("🎮 играет в", "🎮 playing")), self.room())),
            (_, Some(t)) if self.set.mood && t.playing => Some(media::mood(self.template(), &t.title, &t.artist, self.room())),
            _ if self.set.mood && self.silent.is_some_and(|t| t.elapsed() < PAUSE) => return,
            _ => None,
        };
        if self.mood.as_ref() != Some(&want) {
            self.nagged = Some((Instant::now(), Duration::from_secs(20)));
            self.run(&format!("window.__st?.mood&&__st.mood({},{})", json!(want), json!(self.set.field)));
        }
    }

    /// the page says how it went
    fn moody(&mut self, v: &Value) {
        if self.leaving {
            // a song that was still on its way can answer first. wait for the one that puts the old text back
            if v["text"].is_null() {
                self.leave();
            }
            return;
        }
        // an answer about the field you just switched away from
        if v["text"] != Value::Null && v["field"].as_str() != Some(self.set.field.as_str()) {
            return;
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
            side::Act::Pages(action, n) => {
                self.run(&format!("window.__st?.pages?.command('{action}', {n})"));
                let _ = self.view().focus();
            }
            side::Act::OpenPage(path) => self.run(&format!("window.__st?.pages?.open({})", json!(path))),
            side::Act::Move(from, to) => self.change("pins", &json!(side::move_section(&self.set.pins, from, to))),
            side::Act::Go(p) => {
                self.run("window.__st?.close&&__st.close()");
                self.go(&p);
                let _ = self.view().focus();
            }
            side::Act::Activity => {
                let _ = self.view().focus();
                self.run("window.__st?.activity?.toggle()");
            }
            side::Act::Search => {
                let _ = self.view().focus();
                self.run("window.__st?.find&&__st.find()");
            }
            side::Act::Settings => {
                let _ = self.view().focus();
                self.run("window.__st?.toggle&&__st.toggle()");
            }
            side::Act::Swap => self.turn((self.cur + 1) % self.tabs.len()),
            side::Act::Back | side::Act::Forth => {
                let d = if matches!(a, side::Act::Back) { -1 } else { 1 };
                self.run(&format!("window.__nav?__nav({d}):history.go({d})"));
                let _ = self.view().focus();
            }
            side::Act::Again => {
                let _ = unsafe { self.view().controller().CoreWebView2().and_then(|c| c.Reload()) };
                let _ = self.view().focus();
            }
            side::Act::More => {
                self.set.more = !self.set.more;
                self.set.save();
                self.show();
            }
            side::Act::Leave => drop(self.view().focus()),
            side::Act::Toggle => drop(self.music.send(Cmd::Toggle)),
            side::Act::Next => drop(self.music.send(Cmd::Next)),
            side::Act::Prev => drop(self.music.send(Cmd::Prev)),
            side::Act::Seek(to) => drop(self.music.send(Cmd::Seek(to))),
        }
    }

    fn settings_inset(&self) {
        if let Some([left, right, ..]) = self.laid.get() {
            let offset = left.saturating_sub(right);
            self.run(&format!("window.__st?.settingsInset?.({offset})"));
        }
    }

    fn tell_page(&self) {
        self.run(&format!("window.__st?.state&&__st.state({})", self.state()));
    }

    /// everything the settings panel needs to draw itself
    fn state(&self) -> Value {
        let mut z = self.set.zoom;
        let _ = unsafe { self.view().controller().ZoomFactor(&mut z) };
        let colors = |t: &Value| extras::COLORS.map(|c| t[c].clone());
        let mut themes = vec![json!({"id": "day", "name": {"ru": "день", "en": "day"}, "colors": DAY})];
        themes.extend(self.index["themes"].as_array().into_iter().flatten().chain(std::iter::once(icq_theme())).chain(&self.set.mine).map(|t| json!({"id": t["id"], "name": t["name"], "colors": colors(t), "author": t["author"].as_str().map(|a| a.chars().take(40).collect::<String>())})));
        let plugins: Vec<Value> = self.index["plugins"].as_array().into_iter().flatten().map(|p| {
            let id = p["id"].as_str().unwrap_or("");
            let mine = self.set.plugins.get(id);
            let resting = self.set.resting.contains_key(id);
            json!({"id": id, "name": p["name"], "about": p["about"], "more": p["more"], "author": p["author"], "version": p["version"], "tags": p["tags"], "size": p["size"], "only": p["for"],
                "on": mine.is_some(), "installed": mine.is_some() || resting, "update": mine.is_some_and(|s| p["sha256"] != json!(s)), "state": self.busy.get(id)})
        }).collect();
        let s = &self.set;
        let (now, clock) = win::now();
        // "until 14:30", but only while it lasts
        let quiet = if s.quiet == "until" && !s.hushed(now, clock) { "off" } else { &s.quiet };
        let until = (clock as u64 * 60 + s.until.saturating_sub(now)) / 60 % 1440;
        let song = self.track.as_ref();
        json!({
            "pins": s.pins, "slim": s.slim, "pages": s.pages, "news": s.news, "speak": s.lang, "player": s.player, "tint": s.tint, "mood": s.mood, "template": self.template(), "sources": s.sources,
            "song": song.map(|t| json!({"title": t.title, "artist": t.artist, "source": t.source, "playing": t.playing, "mood": media::mood(self.template(), &t.title, &t.artist, self.room())})),
            "field": s.field, "games": s.games, "own_games": s.own_games, "game": self.game,
            "quiet": quiet, "hushed": s.hushed(now, clock), "until": until, "from": s.from, "to": s.to,
            "lang": tr!("ru", "en"), "version": update::LABEL, "update": if self.stuck { Some("stuck") } else if self.ready.is_some() { Some(if s.updates { "soon" } else { "has" }) } else { self.asked_update }, "github": self.github, "themes": themes, "plugins": plugins,
            "volume": s.volume, "sounds": s.sounds, "theme": if self.theme().is_some() { &s.theme } else { "day" }, "draft": self.draft, "zoom": z,
            "notify": s.notify, "banner": s.banner, "text": s.text, "sound": s.sound, "tray": s.tray, "fresh": s.fresh, "updates": s.updates, "friends": s.friends, "keys": s.keys, "auto": win::auto(), "allowed": toast::allowed(),
            "hello": !s.hello, "notes": notes(tr!("ru", "en")), "unseen": s.seen != update::VERSION,
            "canAddAccount": s.accounts.len() < settings::MAX_ACCOUNTS,
            "accounts": self.tabs.iter().enumerate().map(|(i, t)| json!({"id": t.id, "name": t.me.as_ref().map(|p| p.name.clone()).or_else(|| s.names.get(&t.id).cloned()), "on": i == self.cur, "new": t.messages + t.other})).collect::<Vec<_>>(),
        })
    }

    /// whose pages to show, see web/rf/base.js
    fn pages(&self) -> String {
        let p = &self.set.pages;
        format!("window.__stpages_set?__stpages_set({p:?}):(window.__stpages={p:?})")
    }

    /// runs before every page. each piece on its own, so one that breaks doesn't take the theme and the volume with it
    fn boot(&self) -> String {
        [
            speak(),
            self.pages(),
            format!("window.__stv&&__stv({},{})", self.set.volume, self.set.sounds),
            format!("window.__st&&(__st.keepup={},__st.friends={})", self.set.fresh, self.set.friends),
            format!("window.__st&&__st.theme({})", self.theme().unwrap_or(&Value::Null)),
            format!("window.__st&&__st.state({})", self.state()),
        ]
        .map(|js| format!("try{{{js}}}catch(e){{(window.__st?.broke||console.error)('boot',e)}}\n"))
        .concat()
    }

    fn plugin(&self, id: &str, sha: &str) -> Option<String> {
        extras::code(id, sha).map(|c| format!("window.__st&&__st.plugin({},spaceten=>{{\n{c}\n}})\n//# sourceURL=spaceten/plugin-{id}.js", json!(id)))
    }

    /// volume, theme and plugins have to be there before the page starts, so the engine keeps them and runs them every time.
    /// when something changes we swap all of them, one swap at a time. the engine reuses the numbers,
    /// so if you rush it, you end up deleting the new ones
    fn inject(&mut self) {
        // the scripts are the same for every account, read the plugins and build the state once
        let mut all = None;
        for k in 0..self.tabs.len() {
            if self.tabs[k].waiting > 0 {
                self.tabs[k].again = true;
                continue;
            }
            let all = all.get_or_insert_with(|| self.scripts());
            self.put(k, all);
        }
    }

    fn inject_one(&mut self, k: usize) {
        if self.tabs[k].waiting > 0 {
            self.tabs[k].again = true;
            return;
        }
        let all = self.scripts();
        self.put(k, &all);
    }

    fn scripts(&self) -> Vec<String> {
        let mut all: Vec<String> = self.set.plugins.iter().filter_map(|(id, sha)| self.plugin(id, sha)).collect();
        all.push(self.boot());
        all
    }

    fn put(&mut self, k: usize, all: &[String]) {
        let t = &mut self.tabs[k];
        let Ok(core) = (unsafe { t.view.controller().CoreWebView2() }) else { return };
        for id in t.scripts.drain(..).rev() {
            let _ = unsafe { core.RemoveScriptToExecuteOnDocumentCreated(&HSTRING::from(id)) };
        }
        for js in all {
            let acct = t.id.clone();
            let done = AddScriptToExecuteOnDocumentCreatedCompletedHandler::create(Box::new(move |_, id| {
                tell(Msg::Script(acct.clone(), id));
                Ok(())
            }));
            if unsafe { core.AddScriptToExecuteOnDocumentCreated(&HSTRING::from(js.as_str()), &done) }.is_ok() {
                t.waiting += 1;
            }
        }
        // the engine took none of them, so nobody will call back. don't leave the page blank forever
        if t.waiting == 0 {
            if let Some(p) = t.start.take() {
                let _ = t.view.load_url(&own(&p, false));
            }
        }
    }

    fn script(&mut self, acct: &str, id: String) {
        let Some(k) = self.tab(acct) else { return };
        let t = &mut self.tabs[k];
        t.scripts.push(id);
        t.waiting = t.waiting.saturating_sub(1);
        if t.waiting > 0 {
            return;
        }
        if std::mem::take(&mut t.again) {
            return self.inject_one(k);
        }
        // first time around. now it's safe to open the site
        if let Some(p) = t.start.take() {
            let _ = t.view.load_url(&own(&p, false));
        }
    }

    /// what to call an account in the panel and the list
    fn name(&self, t: &Tab) -> String {
        t.me.as_ref().map(|p| p.name.clone()).or_else(|| self.set.names.get(&t.id).cloned()).unwrap_or_else(|| tr!("не вошёл", "not logged in").into())
    }

    /// another account on screen. the old one goes quiet in the background but keeps listening
    fn turn(&mut self, k: usize) {
        if k == self.cur || k >= self.tabs.len() {
            return;
        }
        // a song in your mood belongs to the account that put it there
        if self.writes() {
            self.run("window.__st?.mood&&__st.mood(null)");
        }
        (self.mood, self.nagged) = (None, None);
        self.run("window.__st?.dismissAlerts?.();window.__st?.close?.()");
        // a video in full screen belongs to the old page, the new one would be stuck in it
        if self.full {
            self.run("document.fullscreenElement&&document.exitFullscreen()");
            self.fill(false);
        }
        self.design_shut();
        // its settings just closed, but a page in the background can't say so anymore
        side::edit(|d| d.settings = false);
        let old = std::mem::replace(&mut self.cur, k);
        // the new one gets its size first and shows up before the old one goes, so there's no empty window in between
        self.laid.set(None);
        self.fit();
        let new = &self.tabs[k].view;
        let _ = new.set_memory_usage_level(if self.awake { MemoryUsageLevel::Normal } else { MemoryUsageLevel::Low });
        let _ = new.set_visible(self.awake);
        let _ = unsafe { new.controller().NotifyParentWindowPositionChanged() };
        let old = &self.tabs[old].view;
        let _ = old.set_visible(false);
        let _ = old.set_memory_usage_level(MemoryUsageLevel::Low);
        if self.awake {
            let _ = new.focus();
        }
        self.set.current = self.tabs[k].id.clone();
        self.changed();
        self.beat();
    }

    /// a new account: a fresh engine folder and the login page
    fn add(&mut self) {
        if self.set.accounts.len() >= settings::MAX_ACCOUNTS {
            return;
        }
        // an account whose engine didn't start has no tab, but its folder is still somebody's login. never take that one.
        // a name removed this session may still have its engine holding the folder, with the old cookies inside. take a fresh one if there is
        let Some(id) = (1..10000).map(|n| format!("a{n}")).find(|id| {
            !self.set.accounts.contains(id) && !self.set.trash.contains(id) && matches!(engine_dir(id).try_exists(), Ok(false))
        }) else {
            return toast::plain(tr!("не вышло добавить аккаунт", "couldn't add the account"), tr!("проверь папку данных", "check the data folder"));
        };
        let tab = match Tab::new(&id, &self.window, &self.set, back(self.theme()), "/login") {
            Ok(t) => t,
            Err(e) => {
                win::log(&format!("account: {e}"));
                return toast::plain(tr!("не вышло добавить аккаунт", "couldn't add the account"), &e.to_string());
            }
        };
        let _ = tab.view.set_visible(false);
        self.tabs.push(tab);
        self.set.accounts.push(id);
        let k = self.tabs.len() - 1;
        self.inject_one(k);
        self.turn(k);
    }

    /// forget an account here. the first one stays, log out of it on the site if you want
    fn drop_account(&mut self, id: &str) {
        // a0 keeps the old engine folder and settings always bring it back, so it can't go even if it's not first in line
        let Some(k) = self.tab(id).filter(|k| *k > 0 && id != "a0") else { return };
        // turn() asks the page to put the old mood back, and that takes a moment
        let busy = self.cur == k && self.writes();
        if self.cur == k {
            self.turn(0);
        }
        self.tabs[k].players.clear();
        let t = self.tabs.remove(k);
        if self.cur > k {
            self.cur -= 1;
        }
        self.parting = busy.then(|| (Instant::now(), t));
        self.set.accounts.retain(|a| a != id);
        self.set.names.remove(id);
        self.set.trash.push(id.into());
        for group in ["messages", "activity", "friends", "relationships", "follow"] {
            toast::gone(&json!({"group": group, "acct": id}));
        }
        self.total();
        self.show();
        self.changed();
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
        self.pane_look();
        paint(&self.window, t);
        self.window.set_theme(t.map(|t| if t["dark"] == true { Theme::Dark } else { Theme::Light }));
        for tab in &self.tabs {
            let _ = tab.view.set_background_color(back(t));
        }
        self.all(&format!("window.__st&&__st.theme({})", t.unwrap_or(&Value::Null)));
    }

    /// one switch from the panel or the tray menu
    fn change(&mut self, key: &str, v: &Value) {
        let s = &mut self.set;
        let on = v.as_bool();
        let num = v.as_f64().filter(|n| n.is_finite());
        match (key, on, num) {
            ("notify", Some(on), _) => s.notify = on,
            ("banner", Some(on), _) => s.banner = on,
            ("text", Some(on), _) => s.text = on,
            ("sound", Some(on), _) => s.sound = on,
            ("tray", Some(on), _) => s.tray = on,
            ("pins", ..) => {
                let order = side::nav_order(v.as_str().unwrap_or_default());
                s.pins = side::encode_order(&order);
            }
            ("news", Some(on), _) => s.news = on,
            ("fresh", Some(on), _) => s.fresh = on,
            ("updates", Some(on), _) => s.updates = on,
            ("player", Some(on), _) => s.player = on,
            ("tint", Some(on), _) => s.tint = on,
            ("mood", Some(on), _) => s.mood = on,
            ("games", Some(on), _) => s.games = on,
            ("field", ..) => s.field = v.as_str().filter(|f| ["status", "mood"].contains(f)).unwrap_or("status").into(),
            ("own_games", ..) => s.own_games = v.as_str().unwrap_or("").chars().take(4000).collect(),
            ("slim", Some(on), _) => s.slim = on,
            ("pages", ..) => s.switch_skin(v.as_str().unwrap_or("")),
            ("friends", Some(on), _) => s.friends = on,
            ("keys", ..) => match (v["id"].as_str(), v["key"].as_str()) {
                (Some(id), Some(k)) if id.len() <= 24 && k.len() <= 40 && id.chars().chain(k.chars()).all(|c| c.is_ascii_alphanumeric() || c == '+') && !id.is_empty() => {
                    if s.keys.len() < 64 || s.keys.contains_key(id) {
                        s.keys.insert(id.into(), k.into());
                    }
                }
                (Some(id), None) => {
                    s.keys.remove(id);
                }
                // nothing at all: everything back to how it came
                _ if v.is_null() => s.keys.clear(),
                _ => return,
            },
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
            ("update", ..) => return self.update_now(v.as_str().unwrap_or("")),
            ("volume", _, Some(n)) => s.volume = n.clamp(0.0, 1.0),
            ("sounds", _, Some(n)) => s.sounds = n.clamp(0.0, 1.0),
            ("zoom", _, Some(n)) => {
                // whole percents. 75 and 125 are on the list too
                s.zoom = (n.clamp(0.5, 2.0) * 100.0).round() / 100.0;
                for t in &self.tabs {
                    let _ = t.view.zoom(s.zoom);
                }
            }
            ("theme", ..) => {
                s.theme = v.as_str().unwrap_or("day").into();
                self.draft = None;
                self.look();
            }
            _ => return,
        }
        if key == "volume" || key == "sounds" {
            self.all(&format!("window.__stv&&__stv({},{})", self.set.volume, self.set.sounds));
        }
        if key == "slim" {
            self.fit();
        }
        if key == "lang" {
            self.all(&speak());
        }
        if key == "pages" {
            self.all(&self.pages());
            self.look();
        }
        if key == "friends" {
            self.all(&format!("window.__st&&(__st.friends={});window.__st?.friendsNow?.()", self.set.friends));
            self.show();
        }
        if key == "fresh" {
            self.all(&format!("window.__st&&(__st.keepup={})", self.set.fresh));
        }
        if ["player", "mood", "games", "own_games"].contains(&key) || key.starts_with("source.") {
            self.tune();
        }
        if key == "field" {
            // the other field gets its old text back on the next write, this one starts from scratch
            self.mood = None;
            self.show();
        }
        if ["mood", "template", "games", "field"].contains(&key) {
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
                self.pane_look();
                let t = self.theme();
                dress(t);
                return paint(&self.window, t);
            }
            Some("save") => {
                let Some(t) = t else { return };
                let id = t["id"].as_str().unwrap_or("").to_string();
                let i = self.set.mine.iter().position(|m| m["id"] == t["id"]);
                // no room for it: the old theme stays, don't point at one that was never saved
                if i.is_some() || self.set.mine.len() < 50 {
                    self.set.theme = id;
                    match i {
                        Some(i) => self.set.mine[i] = t,
                        None => self.set.mine.push(t),
                    }
                } else {
                    win::log("theme: 50 of your own is the limit");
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

    /// gone for good: off, out of the list, and the downloaded code goes too
    fn remove(&mut self, id: &str) {
        self.busy.remove(id);
        self.set.plugins.remove(id);
        self.set.resting.remove(id);
        self.all(&format!("window.__st&&__st.off({})", json!(id)));
        if crate::toast::clean(id) {
            let _ = std::fs::remove_file(dir().join("extras").join(format!("{id}.js")));
        }
        self.changed();
    }

    fn switch(&mut self, id: &str, on: bool) {
        // already downloading, a second thread would write the same file
        if on && self.busy.get(id) == Some(&"wait") {
            return;
        }
        self.busy.remove(id);
        if !on {
            // turned off, not thrown out: it stays installed and comes back with one click
            if let Some(sha) = self.set.plugins.remove(id) {
                self.set.resting.insert(id.into(), sha);
            }
            self.all(&format!("window.__st&&__st.off({})", json!(id)));
            return self.changed();
        }
        let Some(sha) = find(&self.index["plugins"], id).and_then(|p| p["sha256"].as_str()).map(String::from) else { return };
        if let Some(js) = self.plugin(id, &sha) {
            self.set.resting.remove(id);
            self.set.plugins.insert(id.into(), sha);
            self.all(&js);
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
        // github didn't answer: nothing changed but the flag, no need to save and swap every script on every page
        if v.is_none() {
            return self.tell_page();
        }
        let index = extras::load();
        let broken = |id: &String, sha: &String| extras::code(id, sha).is_none();
        // the same list as half an hour ago and every plugin in its place: nothing to swap
        if index == self.index && !self.set.plugins.iter().any(|(id, sha)| broken(id, sha)) {
            return self.tell_page();
        }
        self.index = index;
        // pulled from the list? then it's gone here too, probably for a reason
        let gone: Vec<String> = self.set.plugins.keys().filter(|id| find(&self.index["plugins"], id).is_none()).cloned().collect();
        for id in gone {
            self.set.plugins.remove(&id);
            self.all(&format!("window.__st&&__st.off({})", json!(id)));
        }
        self.set.resting.retain(|id, _| find(&self.index["plugins"], id).is_some());
        // a newer version of something you run: it just comes in, same as the app does. so does one whose file got lost
        let old: Vec<String> = self.set.plugins.iter().filter(|(id, sha)| find(&self.index["plugins"], id).is_some_and(|p| p["sha256"] != json!(sha)) || broken(id, sha)).map(|(id, _)| id.clone()).collect();
        for id in old {
            self.switch(&id, true);
        }
        self.look();
        self.changed();
    }

    fn tick(&mut self) {
        self.beat();
        // nobody can click a notification in a test, so a file pretends to be the click: account, chat, text
        if TEST {
            let f = dir().join("reply.txt");
            if let Ok(s) = std::fs::read_to_string(&f) {
                let _ = std::fs::remove_file(&f);
                if let [a, c, t] = s.splitn(3, '|').collect::<Vec<_>>()[..] {
                    tell(Msg::Reply(a.into(), c.into(), t.into()));
                }
            }
        }
        // you said you'd do it yourself, so nothing is looked for and nothing goes in on its own
        if !self.set.updates {
            return;
        }
        if self.ready.is_some() {
            if self.playing_app() {
                return;
            }
            // restarting in the middle of a song is rude
            let loud = self.tabs.iter().any(|t| {
                let mut loud = windows::Win32::Foundation::BOOL(0);
                if let Ok(c) = unsafe { t.view.controller().CoreWebView2() }.and_then(|c| c.cast::<ICoreWebView2_8>()) {
                    let _ = unsafe { c.IsDocumentPlayingAudio(&mut loud) };
                }
                loud.as_bool()
            });
            if !loud {
                // a restart closes every account. the ones in the background object first, then the one on screen decides
                self.typing = false;
                for (i, t) in self.tabs.iter().enumerate() {
                    if i != self.cur {
                        let _ = t.view.evaluate_script("window.__st&&__st.free()");
                    }
                }
                let wait = if self.tabs.len() > 1 { 700 } else { 0 };
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_millis(wait));
                    tell(Msg::Free);
                });
            }
        } else if !self.stuck && UPDATES && self.looked.map_or(true, |t| t.elapsed() > LOOK_EVERY) {
            self.looked = Some(Instant::now());
            let tried = self.set.tried.clone();
            std::thread::spawn(move || tell(Msg::Update(update::look(&tried))));
        }
    }

    fn found(&mut self, r: Result<Option<update::Ready>, String>) {
        let asked = self.asked_update.take().is_some();
        match r {
            Ok(Some(r)) => {
                self.ready = Some(r);
                self.tell_page();
                self.tick();
            }
            Ok(None) => {
                if asked {
                    self.asked_update = Some("latest");
                }
            }
            Err(e) => {
                win::log(&format!("update: {e}"));
                self.stuck = e.starts_with("can't write");
                if asked {
                    self.asked_update = Some("fail");
                } else if self.stuck {
                    self.tell_page();
                }
            }
        }
        if asked {
            self.tell_page();
        }
    }

    /// the buttons in settings: look right now, or put the one that's waiting in place right now
    fn update_now(&mut self, what: &str) {
        match what {
            "check" if self.ready.is_none() && self.asked_update != Some("checking") => {
                if !UPDATES {
                    self.asked_update = Some("test");
                    return self.tell_page();
                }
                // you asked, so a folder that refused once gets another chance
                self.stuck = false;
                self.asked_update = Some("checking");
                self.looked = Some(Instant::now());
                // same for a version that didn't go in last time, or we'd call the old one the latest
                std::thread::spawn(|| tell(Msg::Update(update::look(""))));
                self.tell_page();
            }
            "now" if self.ready.is_some() => {
                let at = self.tabs[self.cur].at.clone();
                self.upgrade(if at.is_empty() { "/" } else { &at });
            }
            _ => {}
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
                // the old exe is still here, so this version wasn't tried at all. the next start gives it another go
                self.set.tried.clear();
                self.keep();
                false
            }
        }
    }

    /// restart into the new version, on the same page and in the same shape: tray stays tray, minimized stays minimized
    fn upgrade(&mut self, at: &str) {
        if !self.swap() {
            // settings still say "soon", and it's not coming
            return self.tell_page();
        }
        let shape = if !self.window.is_visible() { "--hidden" } else if self.window.is_minimized() { "--min" } else { "--still" };
        let mut args = vec!["--updated".to_string(), shape.into()];
        args.extend(path(at).map(|p| format!("--at={p}")));
        if let Err(e) = win::restart(&args) {
            win::log(&format!("update: the new one didn't start: {e}"));
            update::undo();
            return self.tell_page();
        }
        tray::stop();
        self.quit = true;
    }

    fn bye(&mut self) {
        if self.leaving {
            return;
        }
        // your profile says you're listening to something, and in a second nobody will be there to fix it
        if matches!(self.mood, Some(Some(_))) || self.nagged.is_some() && self.writes() {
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
        // the site's answer and the timer can both land here
        if self.quit {
            return;
        }
        // leaving anyway, so next time you open it, it's already new
        if !self.set.updates || !self.swap() {
            self.keep();
        }
        tray::stop();
        self.quit = true;
    }

    /// a page crashed, so load it again. the one you were on, unless it just did that: then it's the page, and home is safer
    fn fell(&mut self, acct: &str) {
        let Some(k) = self.tab(acct) else { return };
        if k == self.cur && self.full {
            // the video is gone and won't tell us it left the full screen
            self.fill(false);
        }
        let t = &mut self.tabs[k];
        let again = t.fell.replace(Instant::now()).is_some_and(|f| f.elapsed() < Duration::from_secs(60));
        let to = path(&t.at).filter(|_| !again).unwrap_or("/".into());
        let _ = t.view.load_url(&own(&to, false));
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
        if unsafe { self.view().controller().ZoomFactor(&mut z) }.is_ok() && (0.2..=5.0).contains(&z) {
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

    fn count(&mut self, k: usize, messages: u64, other: u64) {
        (self.tabs[k].messages, self.tabs[k].other) = (messages, other);
        self.show();
        self.total();
        if self.tabs.len() > 1 {
            self.tell_page();
        }
    }

    /// you answered in a notification. the page of that account sends it, it has the cookies
    fn reply(&mut self, acct: &str, chat: &str, text: &str) {
        let Some(k) = self.tab(acct).filter(|_| toast::clean(chat)) else { return };
        let js = format!("window.__st?.reply?__st.reply({c},{t}):window.ipc.postMessage(JSON.stringify({{t:'sent',ok:false,chat:{c},text:{t}}}))", c = json!(chat), t = json!(text));
        let _ = self.tabs[k].view.evaluate_script(&js);
    }

    /// and how it went
    fn sent(&mut self, v: &Value) {
        let (acct, chat) = (v["acct"].as_str().unwrap_or("a0"), v["chat"].as_str().unwrap_or(""));
        if !toast::clean(chat) {
            return;
        }
        if v["ok"] == true {
            toast::gone(&json!({"group": "messages", "acct": acct, "tags": [chat]}));
        } else {
            toast::failed(acct, chat, v["text"].as_str().unwrap_or(""));
        }
    }

    /// title, taskbar and tray count everyone's stuff
    fn total(&mut self) {
        let (messages, other) = self.tabs.iter().fold((0, 0), |(m, o), t| (m + t.messages, o + t.other));
        (self.messages, self.other) = (messages, other);
        let n = messages + other;
        self.window.set_title(&if n > 0 { format!("({n}) {NAME}") } else { NAME.into() });
        let dot = (n > 0).then(|| Icon::from_rgba(badge(n), 16, 16).ok()).flatten();
        self.window.set_overlay_icon(dot.as_ref());
        tray::update(messages, other, &self.set);
    }

    /// news from web/site.js
    fn page(&mut self, acct: &str, body: &str) {
        let Ok(mut v) = serde_json::from_str::<Value>(body) else { return };
        // anything on the page can post here. a bare string or a list would make v["acct"] = .. panic and take the whole app down
        if !v.is_object() {
            return;
        }
        let Some(k) = self.tab(acct) else { return };
        let here = k == self.cur;
        let kind = v["t"].as_str().unwrap_or("").to_string();
        // the accounts in the background only get to say what's new and where they are
        if !here && !["connection", "at", "pages", "clubs", "counts", "gone", "toast", "many", "me", "who", "online", "sent", "pulled", "free", "oops", "tidy"].contains(&kind.as_str()) {
            return;
        }
        v["acct"] = json!(acct);
        match v["t"].as_str() {
            Some("counts") => self.count(k, v["messages"].as_u64().unwrap_or(0), v["other"].as_u64().unwrap_or(0)),
            Some("play") => {
                if let Some(path) = v["path"].as_str() {
                    apps::launch(acct, path);
                }
            }
            Some("gone") => toast::gone(&v),
            Some("account") => match v["do"].as_str() {
                Some("add") => self.add(),
                Some("use") => {
                    if let Some(k) = v["id"].as_str().and_then(|id| self.tab(id)) {
                        self.turn(k);
                    }
                }
                Some("drop") => self.drop_account(v["id"].as_str().unwrap_or("")),
                _ => {}
            },
            Some("sent") => self.sent(&v),
            Some("tidy") => sweep(&self.tabs[k].view),
            Some("oops") => win::log(&format!("page: {}", v["text"].as_str().unwrap_or(""))),
            Some("pulled") => {
                let status = v["status"].as_i64().unwrap_or(-1);
                let r = if v["ok"] == true {
                    Some(Ok(v["body"].as_str().unwrap_or("").as_bytes().to_vec()))
                } else {
                    (status >= 0).then_some(Err(status as u16))
                };
                studio::pulled(v["id"].as_u64().unwrap_or(0), r);
            }
            Some("design-open") => self.design(acct, &v),
            Some("design-close") => self.design_shut(),
            Some("design-save") => self.pane_call("__desk.save()"),
            Some("design-pick") => self.pane_call(&format!("__desk.pick({v})")),
            Some("design-type") => self.pane_call(&format!("__desk.type({v})")),
            Some("design-saved") => {
                studio::set_now(v["now"].clone());
                if v["ok"] == true {
                    if let Some(w) = studio::who() {
                        studio::saved(&w.id, &self.upload, &v["now"]);
                    }
                }
                self.pane_call(&format!("__desk.saved({},{})", v["ok"] == true, json!(v["text"])));
            }
            Some("design-back") => {
                studio::set_now(v["now"].clone());
                self.pane_call(&format!("(__desk.saved(false,{}),{})", json!(v["text"]), if v["ok"] == true { "__desk.again()" } else { "0" }));
            }
            Some("hello") => {
                self.set.hello = true;
                self.changed();
            }
            Some("seen") => {
                self.set.seen = update::VERSION.into();
                self.changed();
            }
            Some("set") => self.change(v["key"].as_str().unwrap_or(""), &v["value"]),
            Some("plugin") => match v["do"].as_str() {
                Some("remove") => self.remove(v["id"].as_str().unwrap_or("")),
                Some("look") => self.refresh(),
                _ => self.switch(v["id"].as_str().unwrap_or(""), v["on"] == true),
            },
            Some("free") if !here => self.typing |= v["ok"] != true,
            Some("free") if v["ok"] == true && self.ready.is_some() && self.set.updates && !self.playing_app() => self.upgrade(v["at"].as_str().unwrap_or("/")),
            Some("mood") => self.moody(&v),
            Some("stickers") if stickers::slow(v["do"].as_str().unwrap_or("")) => {
                let (acct, n) = (acct.to_string(), v["n"].clone());
                stickers::act_later(v.clone(), move |ok, data| tell(Msg::Stickers(acct, ok, data, n)));
            }
            Some("stickers") => {
                let (ok, data) = match stickers::act(&v) {
                    Ok(list) => (true, list),
                    Err(e) => (false, json!(e)),
                };
                let _ = self.tabs[k].view.evaluate_script(&format!("window.__st?.stickers?.got({ok},{},{})", data, json!(v["n"])));
            }
            Some("theme") => self.make(&v),
            Some("connection") => {
                self.tabs[k].connected = v["ok"].as_bool();
                if here { self.show(); }
            }
            Some("pages") => {
                let pages = &mut self.tabs[k].pages;
                pages.names = v["names"].as_array().into_iter().flatten().take(24)
                    .map(|s| s.as_str().unwrap_or("").chars().take(90).collect()).collect();
                pages.active = (v["active"].as_u64().unwrap_or(0) as usize).min(pages.names.len().saturating_sub(1));
                pages.arrows = (v["managed"] == true).then_some((v["back"] == true, v["forward"] == true));
                if here { self.show(); }
            }
            Some("clubs") => {
                self.tabs[k].pages.clubs = v["list"].as_array().into_iter().flatten().take(6).filter_map(|c| {
                    let slug = c["slug"].as_str()?;
                    if slug.is_empty() || slug.len() > 64 || !slug.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') { return None; }
                    Some((c["name"].as_str()?.chars().take(40).collect(), format!("/club/{slug}"), c["unread"].as_u64().unwrap_or(0).min(20)))
                }).collect();
                if here { self.show(); }
            }
            Some("at") => {
                self.tabs[k].at = v["path"].as_str().unwrap_or("").into();
                self.show();
            }
            Some("view") => {
                let on = v["open"] == true;
                side::settings(on);
                if on { self.settings_inset(); }
            }
            Some("me") => {
                let me = v["name"].as_str().map(|n| person(&v, n));
                if me.is_none() {
                    self.tabs[k].players.clear();
                    // somebody logged out. the next one has their own mood
                    if here { self.mood = None; }
                }
                if let Some(p) = &me {
                    if self.set.names.get(acct) != Some(&p.name) {
                        self.set.names.insert(acct.into(), p.name.clone());
                        self.set.save();
                    }
                }
                let t = &mut self.tabs[k];
                (t.me, t.mood, t.status) = (me, v["mood"].as_str().unwrap_or("").to_string(), v["status"].as_str().unwrap_or("").to_string());
                self.show();
                if self.tabs.len() > 1 {
                    self.tell_page();
                }
            }
            Some("who") => {
                let t = &mut self.tabs[k];
                // the panel only ever shows two faces, no need to decode a hundred pictures
                t.who = v["list"].as_array().into_iter().flatten().filter_map(|p| Some(person(p, p["name"].as_str()?))).take(2).collect();
                t.chats = v["n"].as_u64().unwrap_or(0);
                self.show();
            }
            Some("online") => {
                let t = &mut self.tabs[k];
                t.online = v["list"].as_array().into_iter().flatten().filter_map(|p| Some(person(p, p["name"].as_str()?))).take(5).collect();
                t.online_n = v["n"].as_u64().unwrap_or(t.online.len() as u64).max(t.online.len() as u64);
                self.show();
            }
            Some("panel") => {
                // a fresh page, or the settings are about to open and say so themselves. a reload with them open leaves the gear lit
                side::edit(|d| d.settings = false);
                self.tell_page();
                if self.asked.elapsed() > Duration::from_secs(if self.github { 1800 } else { 60 }) {
                    self.refresh();
                }
            }
            Some("toast" | "many") if self.set.notify => {
                let (now, clock) = win::now();
                if !self.set.hushed(now, clock) {
                    let inside = here && self.set.banner && self.awake && !self.full
                        && unsafe { windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow().0 as isize } == self.window.hwnd();
                    toast::show(&v, &self.set, inside.then(|| self.view()));
                }
            }
            _ => {}
        }
    }
}

/// tells web/tr.js which language the site should speak. it may run before or after the script, so both ways work
fn speak() -> String {
    let l = tr!("ru", "en");
    format!("window.__sttr_set?__sttr_set({l:?}):(window.__sttr={l:?})")
}

/// what this version brought, in your language. nothing listed, nothing to show
fn notes(lang: &str) -> Option<Value> {
    // the state goes out on every song change, no need to parse this every time
    static ALL: OnceLock<Value> = OnceLock::new();
    let all = ALL.get_or_init(|| serde_json::from_str(include_str!("../web/changes.json")).unwrap_or(Value::Null));
    let notes = all.get(update::LABEL).or_else(|| all.get(update::VERSION))?;
    let l = notes[lang].as_array()?;
    (!l.is_empty()).then(|| json!(l))
}

fn icq_theme() -> &'static Value {
    static ICQ: std::sync::OnceLock<Value> = std::sync::OnceLock::new();
    ICQ.get_or_init(|| json!({
        "id":"icq-classic", "name":{"ru":"ICQ Classic","en":"ICQ Classic"}, "dark":false,
        "bg":"#e6ecdc", "card":"#ffffff", "raised":"#d4ebbb", "line":"#99ad8b",
        "text":"#1c301d", "muted":"#486047", "accent":"#32751e", "link":"#185897"
    }))
}

fn find<'a>(list: &'a Value, id: &str) -> Option<&'a Value> {
    list.as_array()?.iter().find(|x| x["id"] == json!(id))
}

/// someone with a face, as the page describes them
fn person(v: &Value, name: &str) -> side::Person {
    // an avatar is a few kb. anything huge is not worth decoding
    let pic = v["image"].as_str().filter(|s| s.len() < 4_000_000).and_then(|s| base64::engine::general_purpose::STANDARD.decode(s).ok()).and_then(|b| pic::load(&b, false));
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
    let top = side::title::height(w.scale_factor());
    Rect { position: PhysicalPosition::new(side as i32, top as i32).into(), size: PhysicalSize::new(s.width.saturating_sub(side).max(1), s.height.saturating_sub(top).max(1)).into() }
}

/// the panel and the title bar in the theme's colors
fn paint(w: &Window, t: Option<&Value>) {
    let i = |i: usize| t.and_then(|t| t[extras::COLORS[i]].as_str()).unwrap_or(DAY[i]);
    let c = std::array::from_fn(|n| side::rgb(i(n)));
    let bg = icon::accent(c[6]);
    let key = u32::from_be_bytes(bg);
    if ICON_COLOR.swap(key, std::sync::atomic::Ordering::Relaxed) != key {
        if let Ok(i) = Icon::from_rgba(icon::themed(32, false, bg), 32, 32) {
            w.set_window_icon(Some(i));
        }
        if let Ok(i) = Icon::from_rgba(icon::themed(64, false, bg), 64, 64) {
            w.set_taskbar_icon(Some(i));
        }
        tray::recolor();
    }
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

/// digits 3 wide and 5 tall, a row per number, top bit first
const DIGITS: [[u8; 5]; 10] = [
    [7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 3, 1, 7], [5, 5, 7, 1, 1],
    [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 1, 2, 2], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7],
];

/// the orange thing on the taskbar button with how many there are. 99 is enough, nobody counts past that
fn badge(n: u64) -> Vec<u8> {
    let text = n.clamp(1, 99).to_string();
    let wide = text.len() > 1;
    // each digit drawn twice as big, so you can read it on a tiny button
    let span = text.len() as i32 * 7 - 1;
    let (x0, y0) = ((16 - span) / 2, 3);
    (0..256).flat_map(|i| {
        let (x, y) = ((i % 16) as i32, (i / 16) as i32);
        let inside = if wide {
            // a rounded square for two digits, a circle is too small for them
            let (dx, dy) = ((x * 2 - 15).abs() - 9, (y * 2 - 15).abs() - 9);
            dx <= 0 || dy <= 0 || dx * dx + dy * dy <= 36
        } else {
            let (dx, dy) = (x * 2 - 15, y * 2 - 15);
            dx * dx + dy * dy <= 230
        };
        let ink = text.bytes().enumerate().any(|(k, c)| {
            let (cx, cy) = (x - x0 - k as i32 * 7, y - y0);
            (0..6).contains(&cx) && (0..10).contains(&cy) && DIGITS[(c - b'0') as usize][cy as usize / 2] >> (2 - cx / 2) & 1 == 1
        });
        if !inside { [0; 4] } else if ink { [255, 255, 255, 255] } else { [232, 80, 30, 255] }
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
    // there's no console to see it in, so the last words go to the log
    std::panic::set_hook(Box::new(|p| win::log(&format!("crash: {p}"))));
    if !engine() {
        win::message(tr!("на компе нет webview2, без него окно не открыть. поставь «evergreen bootstrapper» с сайта microsoft и запусти ещё раз", "webview2 isn't installed and the window needs it. get the \"evergreen bootstrapper\" from microsoft and try again"));
        win::open_url("https://developer.microsoft.com/microsoft-edge/webview2/");
        return;
    }
    win::register();
    toast::sweep();

    let mut set = Settings::load();
    // a fresh install has nothing "new" to tell you, it's all new
    if set.first {
        set.seen = update::VERSION.into();
    }
    win::speak(&set.lang);
    let index = extras::load();
    let theme = (set.theme == "icq-classic").then(icq_theme).or_else(|| set.mine.iter().find(|t| t["id"] == json!(set.theme))).or_else(|| find(&index["themes"], &set.theme)).cloned();
    dress(theme.as_ref());
    let events = EventLoopBuilder::<Msg>::with_user_event().build();
    let _ = PROXY.set(Mutex::new(events.create_proxy()));
    spaceten_studio::set_pull(studio::pull);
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
    // removed accounts, their engines are long gone by now
    let mut set = set;
    for id in std::mem::take(&mut set.trash) {
        if !set.accounts.contains(&id) {
            let _ = std::fs::remove_dir_all(engine_dir(&id));
        }
    }
    let mut start = to.map(|p| {
        let (account, page) = notification_target(p);
        if let Some(id) = account {
            if !set.accounts.contains(&id) {
                return String::from("/");
            }
            set.current = id;
        }
        page
    }).or(at).unwrap_or("/".into());
    // a play link on a cold start still leaves a real page in the main window
    if let Some(id) = apps::play_id(&start) {
        tell(Msg::Play(set.current.clone(), start.clone()));
        start = format!("/apps/{id}");
    }
    let mut tabs = vec![];
    for id in set.accounts.clone() {
        let mut tries = 0;
        let first = id == set.current;
        let tab = loop {
            match Tab::new(&id, &window, &set, back(theme.as_ref()), if first { &start } else { "/" }) {
                Ok(t) => break Some(t),
                Err(_) if tries < 4 && has("--restart") => {
                    tries += 1;
                    std::thread::sleep(Duration::from_millis(800));
                }
                Err(e) if id == "a0" => return win::message(&e.to_string()),
                Err(e) => {
                    win::log(&format!("account {id}: {e}"));
                    break None;
                }
            }
        };
        let Some(tab) = tab else { continue };
        if !first {
            let _ = tab.view.set_visible(false);
            let _ = tab.view.set_memory_usage_level(MemoryUsageLevel::Low);
        }
        tabs.push(tab);
    }
    let cur = tabs.iter().position(|t| t.id == set.current).unwrap_or(0);
    // the current account didn't load, so the first one takes over. it was hidden as a background one
    if let Some(t) = tabs.get_mut(cur).filter(|t| t.id != set.current) {
        let _ = t.view.set_visible(true);
        let _ = t.view.set_memory_usage_level(MemoryUsageLevel::Normal);
        t.start = Some(start.clone());
    }
    tray::start(&set);

    let grow = hidden && set.max;
    let mut app = App { window, tabs, cur, set, messages: 0, other: 0, awake: true, grow, born: Instant::now(), index, github: false, asked: Instant::now(), busy: HashMap::new(), ready: None, stuck: false, looked: None, asked_update: None, draft: None, full: false, music: media::start(), track: None, silent: None, games: games::start(), game: None, mood: None, nagged: None, leaving: false, quit: false, parting: None, typing: false, pane: None, upload: Value::Null, laid: Cell::new(None) };
    app.set.current = app.tabs[app.cur].id.clone();
    app.set.save();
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
        toast::plain(NAME, &format!("{} {}", tr!("обновился до", "updated to"), update::LABEL));
    }
    std::thread::spawn(|| loop {
        std::thread::sleep(TICK);
        tell(Msg::Tick);
    });

    events.run(move |event, target, flow| {
        *flow = ControlFlow::Wait;
        match event {
            // the player WebView follows its own window's size and focus
            Event::WindowEvent { window_id, event, .. } if window_id != app.window.id() => {
                if matches!(event, WindowEvent::CloseRequested | WindowEvent::Destroyed) {
                    app.player(window_id, apps::Action::Close);
                }
            }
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
                let _ = unsafe { app.view().controller().NotifyParentWindowPositionChanged() };
                if let Some(p) = &app.pane {
                    let _ = unsafe { p.view.controller().NotifyParentWindowPositionChanged() };
                }
            }
            // clicked the title bar or came back with alt+tab, keep typing where you were
            Event::WindowEvent { event: WindowEvent::Focused(true), .. } if app.awake => app.refocus(),
            Event::UserEvent(m) => match m {
                Msg::Studio(body) => app.studio(&body),
                Msg::Pull(id, path) => app.pull(id, &path),
                Msg::History(a, back, forth) => {
                    if let Some(k) = app.tab(&a) {
                        (app.tabs[k].back, app.tabs[k].forth) = (back, forth);
                        if k == app.cur {
                            app.show();
                        }
                    }
                }
                Msg::Open(p) => {
                    // you quit and changed your mind while it was putting the old mood back
                    if std::mem::take(&mut app.leaving) {
                        (app.mood, app.nagged) = (None, None);
                    }
                    if let Some(p) = p {
                        // a notification from another account says whose it is: /~a1/messenger/...
                        let (acct, p) = notification_target(p);
                        // switch while it's still hidden, so you don't see the wrong account first
                        let account = acct.as_ref().and_then(|a| app.tab(a));
                        if let Some(k) = account { app.turn(k); }
                        app.open();
                        if acct.is_none() || account.is_some() {
                            app.go(&p);
                        }
                    } else {
                        app.open();
                    }
                }
                Msg::Go(acct, p) => {
                    if acct == app.tabs[app.cur].id {
                        app.go(&format!("/{}", p.trim_start_matches('/')));
                    }
                }
                Msg::Play(acct, path) => app.play(target, &acct, &path),
                Msg::Player(id, action) => app.player(id, action),
                Msg::SignIn(owner, url) => app.sign_in(target, owner, &url),
                Msg::Page(a, b) => app.page(&a, &b),
                Msg::Script(a, id) => app.script(&a, id),
                Msg::Reply(a, chat, text) => app.reply(&a, &chat, &text),
                Msg::Extras(v) => app.fresh(v),
                Msg::Tick => app.tick(),
                Msg::Beat => app.beat(),
                Msg::Free if app.ready.is_some() && !app.typing && !app.playing_app() => app.run("window.__st&&__st.free()"),
                Msg::Free => {}
                Msg::Stickers(acct, ok, data, n) => {
                    if let Some(k) = app.tab(&acct) {
                        let _ = app.tabs[k].view.evaluate_script(&format!("window.__st?.stickers?.got({ok},{data},{n})"));
                    }
                }
                Msg::Game(g) => {
                    app.game = g;
                    app.tell_page();
                    app.beat();
                }
                Msg::Side(a) => app.side(a),
                Msg::Tab => side::focus(),
                Msg::Full(on) => app.fill(on),
                Msg::Track(t) => app.played(t.map(|t| *t)),
                Msg::Leave if app.leaving => app.leave(),
                Msg::Leave => {}
                Msg::Update(r) => app.found(r),
                // turned off or removed while it was downloading, so it stays that way
                Msg::Plugin(id, ..) if app.busy.get(&id) != Some(&"wait") => {}
                Msg::Plugin(id, _, false) => {
                    app.busy.insert(id, "bad");
                    app.changed();
                }
                Msg::Plugin(id, ..) => {
                    app.busy.remove(&id);
                    app.switch(&id, true);
                }
                Msg::Down(a, p) => {
                    if let Some(k) = app.tab(&a) {
                        let _ = app.tabs[k].view.load_url(&own(&p, true));
                    }
                }
                Msg::Crashed { acct, engine: false } => {
                    win::log(&format!("the page crashed: {}", app.tab(&acct).map_or("", |k| &app.tabs[k].at)));
                    app.fell(&acct);
                }
                // you're quitting anyway, don't come back to life
                Msg::Crashed { engine: true, .. } if app.leaving => app.leave(),
                Msg::Crashed { engine: true, .. } => {
                    win::log("the engine crashed");
                    app.set.save();
                    // died right after start? it'll just keep dying, don't loop
                    if app.born.elapsed() > Duration::from_secs(30) {
                        let mut args = if app.window.is_visible() { vec![] } else { vec!["--hidden".to_string()] };
                        args.extend(path(&app.tabs[app.cur].at).map(|p| format!("--at={p}")));
                        let _ = win::restart(&args);
                    } else {
                        win::message(tr!("движок окна сломался и не запускается. попробуй перезагрузить комп", "the window engine broke and won't start. try rebooting"));
                    }
                    tray::stop();
                    app.quit = true;
                }
                Msg::Menu(id) => match id {
                    tray::OPEN => app.open(),
                    tray::PREVIOUS => app.side(side::Act::Prev),
                    tray::PLAY_PAUSE => app.side(side::Act::Toggle),
                    tray::NEXT_TRACK => app.side(side::Act::Next),
                    tray::MESSAGES | tray::ACTIVITY => {
                        app.open();
                        app.go(if id == tray::MESSAGES { "/messenger" } else { "/activity" });
                    }
                    tray::SETTINGS => {
                        app.open();
                        app.run("window.__st?.open&&__st.open()");
                    }
                    tray::NOTIFY if app.set.notify && !app.set.banner && !toast::allowed() => app.change("windows", &json!(true)),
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
        assert_eq!(notification_target("/~a0/messenger/ab-1".into()), (Some("a0".into()), "/messenger/ab-1".into()));
        assert_eq!(notification_target("/activity".into()), (None, "/activity".into()));
        assert!(local(&format!("{SITE}.evil.com/")).is_none());
        assert_eq!(local(&format!("{SITE}/home")), Some("/home"));
        assert!(own("/activity?category=friends", true).ends_with("?to=%2Factivity%3Fcategory%3Dfriends&down"));
    }

    #[test]
    fn icons() {
        for n in [16, 20, 24, 32, 64] {
            assert_eq!(icon::rgba(n, true).len(), n * n * 4);
        }
        for bg in [[50,117,30,255], [250,245,185,255]] {
            let px = icon::themed(16, false, bg);
            assert_eq!(&px[4..8], &bg);
            assert_eq!(px[0..4], [0;4]);
            assert_eq!(px[66*4], if bg[0] == 50 {255} else {14});
            assert_eq!(icon::themed(16,true,bg)[204*4..205*4], [255,92,40,255]);
        }
        let i = icon::rgba(20, false);
        assert_eq!(i[(10 * 20 + 10) * 4 + 3], 255);
        assert!(i[3] < 255, "the corner should be see-through");
        // every number up to 99 has some white in it and stays inside
        for n in [1, 7, 10, 42, 99, 500] {
            let b = badge(n);
            assert_eq!(b.len(), 1024);
            assert!(b.chunks(4).any(|p| p == [255; 4]) && b[3] == 0);
        }
        // and draws itself into a picture you can look at
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("target/side");
        let _ = std::fs::create_dir_all(&dir);
        let all: Vec<u8> = [3u64, 8, 12, 99].iter().flat_map(|n| badge(*n)).collect();
        std::fs::write(dir.join("badges.rgba"), all).unwrap();
    }
}
