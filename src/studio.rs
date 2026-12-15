//! spaceten studio right inside the app. its editor sits on the right, and the page on the left, your real
//! profile, is the preview. the editor is studio itself: same themes, widgets and code builder
use crate::{dir, tell, Msg, TEST};
use serde_json::{json, Value};
use std::borrow::Cow;
use std::cell::Cell;
use std::collections::{BTreeMap, HashMap, VecDeque};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::mpsc::{channel, Sender};
use std::sync::{Mutex, MutexGuard};
use std::time::{Duration, Instant};
use tao::window::Window;
use webview2_com::Microsoft::Web::WebView2::Win32::COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED;
use webview2_com::{FocusChangedEventHandler, ProcessFailedEventHandler};
use wry::http::{Method, Response};
use wry::{Rect, WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows, WebViewExtWindows};

/// how wide the editor is, before scaling
pub const WIDTH: f64 = 440.0;
const HOME: &str = "http://studio.localhost/";

/// whose profile the editor is working on right now
#[derive(Clone, Default)]
pub struct Who {
    pub acct: String,
    pub id: String,
    pub nick: String,
    /// what's on the profile right now: html_css_code, about, meet
    pub now: Value,
}

impl Who {
    /// whose unsaved work this is. you can log out and let someone else in under the same account slot, and a removed
    /// slot gets handed out again, so the person is a part of it too
    fn slot(&self) -> String {
        if clean(&self.id) { format!("{}-{}", self.acct, self.id) } else { self.acct.clone() }
    }
}

static WHO: Mutex<Option<Who>> = Mutex::new(None);
/// the profile isn't what it was when the editor last looked: changed on the site or from another device
static MOVED: AtomicBool = AtomicBool::new(false);
/// the app's colors, so the editor looks like the rest of it
static LOOK: Mutex<Value> = Mutex::new(Value::Null);

/// a panic somewhere while holding a lock shouldn't take the whole app down with it
fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn set_look(v: Value) {
    *lock(&LOOK) = v;
}

pub fn set_who(w: Who) {
    let mut g = lock(&WHO);
    MOVED.store(g.as_ref().is_some_and(|o| o.id != w.id || o.now != w.now), Ordering::Relaxed);
    *g = Some(w);
}

pub fn who() -> Option<Who> {
    lock(&WHO).clone()
}

type Pulled = Option<Result<Vec<u8>, u16>>;
static PULLS: Mutex<Option<HashMap<u64, Sender<Pulled>>>> = Mutex::new(None);
static NEXT: AtomicU64 = AtomicU64::new(1);

/// studio wants something from the site's api: the account's page fetches it, with the login and the connection the site already works over.
/// runs on studio's own threads, the window never waits for it
pub fn pull(path: &str) -> Pulled {
    let (tx, rx) = channel();
    let id = NEXT.fetch_add(1, Ordering::Relaxed);
    lock(&PULLS).get_or_insert_with(HashMap::new).insert(id, tx);
    tell(Msg::Pull(id, path.into()));
    let r = rx.recv_timeout(Duration::from_secs(20)).ok().flatten();
    lock(&PULLS).get_or_insert_with(HashMap::new).remove(&id);
    r
}

/// the page answered
pub fn pulled(id: u64, r: Pulled) {
    if let Some(tx) = lock(&PULLS).get_or_insert_with(HashMap::new).remove(&id) {
        let _ = tx.send(r);
    }
}

/// the profile changed under us: after a save or "put it back"
pub fn set_now(now: Value) {
    if let Some(w) = lock(&WHO).as_mut() {
        w.now = now;
    }
}

fn file(name: &str) -> std::path::PathBuf {
    dir().join("studio").join(name)
}

fn read(name: &str) -> Value {
    std::fs::read_to_string(file(name)).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(Value::Null)
}

/// one writer at a time, so two saves can't land on the same temp file
static WRITING: Mutex<()> = Mutex::new(());

/// write next to it, then swap it in: a crash or a second save mid-write can't leave half a file and lose your work
fn write(name: &str, v: &Value) -> std::io::Result<()> {
    let p = file(name);
    let tmp = p.with_extension("tmp");
    let _g = lock(&WRITING);
    if let Some(d) = p.parent() {
        std::fs::create_dir_all(d)?;
    }
    std::fs::write(&tmp, v.to_string())?;
    std::fs::rename(&tmp, &p).inspect_err(|_| drop(std::fs::remove_file(&tmp)))
}

/// only ids the site gives out end up in file names
fn clean(id: &str) -> bool {
    !id.is_empty() && id.len() <= 80 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

/// the theme went up: remember it, so next time it opens with all its settings and not as a lump of code
pub fn saved(id: &str, theme: &Value, fields: &Value) {
    if clean(id) {
        // only in this order: new fields next to an old theme would look like a match, and the old theme would open as yours
        if let Err(e) = write(&format!("theme-{id}.json"), theme).and_then(|_| write(&format!("last-{id}.json"), fields)) {
            crate::win::log(&format!("studio: {e}"));
        }
    }
}

/// what we put on the profile last time. the site may hand texts back with \r\n, studio compares them with plain \n
fn last(id: &str) -> Value {
    let mut v = read(&format!("last-{id}.json"));
    for t in v.as_object_mut().into_iter().flat_map(|o| o.values_mut()) {
        let fixed = t.as_str().filter(|s| s.contains('\r')).map(|s| s.replace("\r\n", "\n"));
        if let Some(s) = fixed {
            *t = s.into();
        }
    }
    v
}

/// unsaved work, straight from the editor. requests run side by side, so an older one can come last, and it must not win
fn stash(slot: &str, v: &Value, n: u64) -> std::io::Result<()> {
    static DONE: Mutex<BTreeMap<String, u64>> = Mutex::new(BTreeMap::new());
    let mut done = lock(&DONE);
    if done.get(slot).is_some_and(|d| *d > n) {
        return Ok(());
    }
    write(&format!("state-{slot}.json"), v)?;
    done.insert(slot.into(), n);
    Ok(())
}

fn unstash(slot: &str, acct: &str) -> Value {
    let name = format!("state-{slot}.json");
    // it used to be one file per account slot. the first one to open the editor there takes it
    if slot != acct && !file(&name).exists() {
        let _ = std::fs::rename(file(&format!("state-{acct}.json")), file(&name));
    }
    read(&name)
}

/// whose editor page is asking, from its own address
fn asker(referer: &str) -> Option<&str> {
    referer.strip_prefix(HOME)?.strip_prefix('?')?.split('&').find_map(|p| p.strip_prefix("a=")).filter(|s| clean(s))
}

/// one request from the editor
struct Ask {
    get: bool,
    url: String,
    lang: String,
    /// the page it came from
    from: String,
    body: Vec<u8>,
    /// they're numbered in the order they came
    n: u64,
}

/// the account side of studio. in its own window it logs in by itself, here the app already has you
fn site(action: &str, rq: &Ask) -> Result<Value, String> {
    let again = || tr!("открой редактор заново", "open the editor again").to_string();
    let w = who().ok_or_else(again)?;
    let slot = w.slot();
    // you switched accounts and the old page is still finishing up: its work goes to its own file, and it gets nothing of the new one's
    let from = asker(&rq.from).unwrap_or(&slot);
    if from != slot && matches!(action, "accounts" | "check" | "current" | "load") {
        return Err(again());
    }
    Ok(match action {
        "accounts" => json!({"active": w.acct, "list": [{"slot": w.acct, "nick": w.nick}]}),
        "check" => json!({"nick": w.nick}),
        "current" => {
            let (last, theme) =
                if clean(&w.id) { (last(&w.id), read(&format!("theme-{}.json", w.id))) } else { (Value::Null, Value::Null) };
            spaceten_studio::wear(&w.now, &last, &theme, &w.nick)
        }
        // everyone keeps their own unsaved work. the slot ends up in a file name, so only plain ones
        "load" | "save" if !clean(from) => return Err(again()),
        "load" => unstash(&slot, &w.acct),
        "save" => {
            // a broken body must not overwrite the saved work with null
            let v: Value = serde_json::from_slice(&rq.body).map_err(|_| tr!("битые данные", "broken data").to_string())?;
            stash(from, &v, rq.n).map_err(|e| format!("{}: {e}", tr!("не вышло сохранить", "couldn't save")))?;
            Value::Null
        }
        "theme" => Value::Null,
        "look" => lock(&LOOK).clone(),
        _ => return Err(tr!("в программе это делается по-другому", "the app does that its own way").into()),
    })
}

fn answer(rq: &Ask) -> (u16, String, String, Vec<u8>) {
    if let Some(action) = rq.url.strip_prefix("/api/site/").filter(|_| !rq.get) {
        let v = match site(action.split('?').next().unwrap_or(""), rq) {
            Ok(v) => json!({"ok": true, "data": v}),
            Err(e) => json!({"ok": false, "error": e}),
        };
        return (200, "application/json; charset=utf-8".into(), "no-store".into(), v.to_string().into_bytes());
    }
    let a = spaceten_studio::answer(rq.get, &rq.url, &rq.lang, &rq.body);
    (a.code, a.ct.into(), a.cache.into(), a.body)
}

type Job = Box<dyn FnOnce() + Send>;
/// waiting requests and how many workers are on them
static JOBS: Mutex<(VecDeque<Job>, usize)> = Mutex::new((VecDeque::new(), 0));
/// pulls can sit for up to 20s each, so allow a fair few, but not a thread per font
const WORKERS: usize = 24;

/// hand a request to a worker: a new one while there's room, otherwise it waits its turn
fn work(job: Job) {
    let mut q = lock(&JOBS);
    q.0.push_back(job);
    if q.1 >= WORKERS {
        return;
    }
    q.1 += 1;
    drop(q);
    let ok = std::thread::Builder::new().name("studio".into()).spawn(|| loop {
        // the count drops under the same lock as the empty check, so no job gets stranded
        let job = {
            let mut q = lock(&JOBS);
            match q.0.pop_front() {
                Some(j) => j,
                None => {
                    q.1 -= 1;
                    return;
                }
            }
        };
        // one bad request shouldn't kill the worker and leave the count wrong
        let _ = std::panic::catch_unwind(std::panic::AssertUnwindSafe(job));
    });
    if ok.is_err() {
        lock(&JOBS).1 -= 1;
    }
}

/// the editor had the keyboard last, so coming back to the window gives it back there
pub static HELD: AtomicBool = AtomicBool::new(false);

pub struct Pane {
    pub view: WebView,
    _ctx: WebContext,
    /// whose work is loaded in it
    pub acct: String,
    slot: String,
    /// the language it was loaded in. you switched it in settings? it reloads on the next open
    lang: String,
    pub open: bool,
}

impl Pane {
    pub fn new(w: &Window, at: Rect, bg: (u8, u8, u8, u8)) -> wry::Result<Pane> {
        let mut ctx = WebContext::new(Some(dir().join("studio-engine")));
        let mut b = WebViewBuilder::with_web_context(&mut ctx);
        // tests look inside it too, next to the account pages
        if TEST {
            let args = std::env::var("SPACETEN_ARGS").unwrap_or_default();
            let args = args.split(' ').map(|a| match a.strip_prefix("--remote-debugging-port=").and_then(|p| p.parse::<u16>().ok()) {
                Some(p) => format!("--remote-debugging-port={}", p + 50),
                None => a.into(),
            });
            b = b.with_additional_browser_args(args.collect::<Vec<_>>().join(" "));
        }
        let view = b
            .with_asynchronous_custom_protocol("studio".into(), |_, rq, done| {
                let head = |k: &str| rq.headers().get(k).and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
                let ask = Ask {
                    get: rq.method() == Method::GET,
                    url: rq.uri().path_and_query().map(|p| p.as_str().to_string()).unwrap_or_else(|| "/".into()),
                    lang: head("x-lang"),
                    from: head("referer"),
                    n: NEXT.fetch_add(1, Ordering::Relaxed),
                    body: rq.into_body(),
                };
                // fonts, cards and the catalog can take a while, the window shouldn't wait for them
                work(Box::new(move || {
                    // a panic inside would drop `done` unanswered and leave the editor waiting forever, so it gets a 500 too
                    let (code, ct, cache, body) =
                        std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| answer(&ask)))
                            .unwrap_or_else(|_| (500, "text/plain".into(), "no-store".into(), Vec::new()));
                    // a bad status or header value gets a plain 500, not a panic and a request hanging forever
                    let r = Response::builder()
                        .status(code)
                        .header("Content-Type", ct)
                        .header("Cache-Control", cache)
                        .body(Cow::Owned(body))
                        .unwrap_or_else(|_| Response::builder().status(500).body(Cow::Borrowed(&[][..])).unwrap());
                    done.respond(r);
                }));
            })
            .with_ipc_handler(|rq| {
                if rq.uri().to_string().starts_with(HOME) {
                    tell(Msg::Studio(rq.body().clone()));
                }
            })
            .with_navigation_handler(|u| {
                let ours = u.starts_with(HOME) || u == "about:blank";
                if !ours {
                    crate::win::open_url(&u);
                }
                ours
            })
            .with_new_window_req_handler(|u| {
                crate::win::open_url(&u);
                false
            })
            .with_background_color(bg)
            .with_devtools(TEST)
            .with_clipboard(true)
            .with_visible(false)
            .with_url("about:blank")
            .with_bounds(at)
            .build_as_child(w)?;
        let _ = watch(&view);
        Ok(Pane { view, _ctx: ctx, acct: String::new(), slot: String::new(), lang: String::new(), open: false })
    }

    /// someone else's work: the editor starts over from their file
    pub fn switch(&mut self, acct: &str, lang: &str) {
        let slot = who().map_or_else(|| acct.to_string(), |w| w.slot());
        let moved = MOVED.swap(false, Ordering::Relaxed);
        if self.slot == slot && self.lang == lang {
            // the page starts from what's on your profile. the editor may still hold unsaved work, so it shows its draft again
            // (a change of nothing does that). nothing unsaved and the profile changed meanwhile? it picks up the new one
            let _ = self.view.evaluate_script(&format!(
                "window.__desk&&(localStorage.theme!==localStorage.clean?__desk.type({{key:''}}):{moved}&&__desk.again())"
            ));
            return;
        }
        // the slot goes into a query, so anything past plain letters gets escaped
        let q = |s: &str| -> String {
            s.bytes()
                .map(|b| if b.is_ascii_alphanumeric() || b == b'-' || b == b'_' { (b as char).to_string() } else { format!("%{b:02X}") })
                .collect()
        };
        // didn't go? then it's still the old one in there, and the next open tries again
        if self.view.load_url(&format!("{HOME}?a={}&l={}", q(&slot), q(lang))).is_ok() {
            self.acct = acct.into();
            self.slot = slot;
            self.lang = lang.into();
        }
    }
}

fn watch(view: &WebView) -> windows::core::Result<()> {
    unsafe {
        let mut token = Default::default();
        view.controller().add_GotFocus(
            &FocusChangedEventHandler::create(Box::new(|_, _| {
                HELD.store(true, Ordering::Relaxed);
                Ok(())
            })),
            &mut token,
        )?;
        // its page crashed: load it again, your work is in its storage. crashed again right away? then leave it, or it would go round forever
        let last = Cell::new(None::<Instant>);
        view.controller().CoreWebView2()?.add_ProcessFailed(
            &ProcessFailedEventHandler::create(Box::new(move |core, args| {
                let mut kind = Default::default();
                if let Some(a) = args {
                    a.ProcessFailedKind(&mut kind)?;
                }
                if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED {
                    let soon = last.replace(Some(Instant::now())).is_some_and(|t| t.elapsed() < Duration::from_secs(30));
                    if let Some(core) = core.filter(|_| !soon) {
                        core.Reload()?;
                    }
                }
                Ok(())
            })),
            &mut token,
        )
    }
}
