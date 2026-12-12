//! spaceten studio right inside the app. its editor sits on the right, and the page on the left, your real
//! profile, is the preview. the editor is studio itself: same themes, widgets and code builder
use crate::{dir, tell, Msg, TEST};
use serde_json::{json, Value};
use std::borrow::Cow;
use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::mpsc::{channel, Sender};
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;
use tao::window::Window;
use wry::http::{Method, Response};
use wry::{Rect, WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows};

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

static WHO: Mutex<Option<Who>> = Mutex::new(None);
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
    *lock(&WHO) = Some(w);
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
    !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

/// the theme went up: remember it, so next time it opens with all its settings and not as a lump of code
pub fn saved(id: &str, theme: &Value, fields: &Value) {
    if clean(id) {
        let _ = write(&format!("theme-{id}.json"), theme);
        let _ = write(&format!("last-{id}.json"), fields);
    }
}

/// the account side of studio. in its own window it logs in by itself, here the app already has you
fn site(action: &str, body: &[u8]) -> Result<Value, String> {
    let w = who().ok_or("открой редактор заново / open the editor again")?;
    Ok(match action {
        "accounts" => json!({"active": w.acct, "list": [{"slot": w.acct, "nick": w.nick}]}),
        "check" => json!({"nick": w.nick}),
        "current" => {
            let (last, theme) = if clean(&w.id) {
                (read(&format!("last-{}.json", w.id)), read(&format!("theme-{}.json", w.id)))
            } else {
                (Value::Null, Value::Null)
            };
            spaceten_studio::wear(&w.now, &last, &theme, &w.nick)
        }
        // each account keeps its own unsaved work. the slot ends up in a file name, so only plain ones
        "load" | "save" if !clean(&w.acct) => return Err("открой редактор заново / open the editor again".into()),
        "load" => read(&format!("state-{}.json", w.acct)),
        "save" => {
            // a broken body must not overwrite the saved work with null
            let v: Value = serde_json::from_slice(body).map_err(|_| "битые данные / broken data".to_string())?;
            write(&format!("state-{}.json", w.acct), &v).map_err(|e| format!("не вышло сохранить / couldn't save: {e}"))?;
            Value::Null
        }
        "theme" => Value::Null,
        "look" => lock(&LOOK).clone(),
        _ => return Err("в программе это делается по-другому / the app does that its own way".into()),
    })
}

fn answer(get: bool, url: &str, lang: &str, body: &[u8]) -> (u16, String, String, Vec<u8>) {
    if let Some(action) = url.strip_prefix("/api/site/").filter(|_| !get) {
        let v = match site(action.split('?').next().unwrap_or(""), body) {
            Ok(v) => json!({"ok": true, "data": v}),
            Err(e) => json!({"ok": false, "error": e}),
        };
        return (200, "application/json; charset=utf-8".into(), "no-store".into(), v.to_string().into_bytes());
    }
    let a = spaceten_studio::answer(get, url, lang, body);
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
                let get = rq.method() == Method::GET;
                let url = rq.uri().path_and_query().map(|p| p.as_str().to_string()).unwrap_or_else(|| "/".into());
                let lang = rq.headers().get("X-Lang").and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
                let body = rq.body().clone();
                // fonts, cards and the catalog can take a while, the window shouldn't wait for them
                work(Box::new(move || {
                    // a panic inside would drop `done` unanswered and leave the editor waiting forever, so it gets a 500 too
                    let (code, ct, cache, body) =
                        std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| answer(get, &url, &lang, &body)))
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
        let mut token = Default::default();
        let _ = unsafe {
            wry::WebViewExtWindows::controller(&view).add_GotFocus(
                &webview2_com::FocusChangedEventHandler::create(Box::new(|_, _| {
                    HELD.store(true, Ordering::Relaxed);
                    Ok(())
                })),
                &mut token,
            )
        };
        Ok(Pane { view, _ctx: ctx, acct: String::new(), lang: String::new(), open: false })
    }

    /// another account's work: the editor starts over from that account's file
    pub fn switch(&mut self, acct: &str, lang: &str) {
        if self.acct != acct || self.lang != lang {
            // the slot goes into a query, so anything past plain letters gets escaped
            let q = |s: &str| -> String {
                s.bytes()
                    .map(|b| if b.is_ascii_alphanumeric() || b == b'-' || b == b'_' { (b as char).to_string() } else { format!("%{b:02X}") })
                    .collect()
            };
            let _ = self.view.load_url(&format!("{HOME}?a={}&l={}", q(acct), q(lang)));
            self.acct = acct.into();
            self.lang = lang.into();
        }
    }
}
