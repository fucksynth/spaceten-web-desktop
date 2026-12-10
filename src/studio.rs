//! spaceten studio right inside the app. its editor sits on the right, and the page on the left, your real
//! profile, is the preview. the editor is studio itself: same themes, widgets and code builder
use crate::{dir, tell, Msg, TEST};
use serde_json::{json, Value};
use std::borrow::Cow;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::mpsc::{channel, Sender};
use std::sync::Mutex;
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

pub fn set_look(v: Value) {
    *LOOK.lock().unwrap() = v;
}

pub fn set_who(w: Who) {
    *WHO.lock().unwrap() = Some(w);
}

pub fn who() -> Option<Who> {
    WHO.lock().unwrap().clone()
}

type Pulled = Option<Result<Vec<u8>, u16>>;
static PULLS: Mutex<Option<HashMap<u64, Sender<Pulled>>>> = Mutex::new(None);
static NEXT: AtomicU64 = AtomicU64::new(1);

/// studio wants something from the site's api: the account's page fetches it, with the login and the connection the site already works over.
/// runs on studio's own threads, the window never waits for it
pub fn pull(path: &str) -> Pulled {
    let (tx, rx) = channel();
    let id = NEXT.fetch_add(1, Ordering::Relaxed);
    PULLS.lock().unwrap().get_or_insert_with(HashMap::new).insert(id, tx);
    tell(Msg::Pull(id, path.into()));
    let r = rx.recv_timeout(Duration::from_secs(20)).ok().flatten();
    PULLS.lock().unwrap().get_or_insert_with(HashMap::new).remove(&id);
    r
}

/// the page answered
pub fn pulled(id: u64, r: Pulled) {
    if let Some(tx) = PULLS.lock().unwrap().get_or_insert_with(HashMap::new).remove(&id) {
        let _ = tx.send(r);
    }
}

/// the profile changed under us: after a save or "put it back"
pub fn set_now(now: Value) {
    if let Some(w) = WHO.lock().unwrap().as_mut() {
        w.now = now;
    }
}

fn file(name: &str) -> std::path::PathBuf {
    dir().join("studio").join(name)
}

fn read(name: &str) -> Value {
    std::fs::read_to_string(file(name)).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(Value::Null)
}

fn write(name: &str, v: &Value) {
    let p = file(name);
    let _ = p.parent().map(std::fs::create_dir_all);
    let _ = std::fs::write(p, v.to_string());
}

/// only ids the site gives out end up in file names
fn clean(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

/// the theme went up: remember it, so next time it opens with all its settings and not as a lump of code
pub fn saved(id: &str, theme: &Value, fields: &Value) {
    if clean(id) {
        write(&format!("theme-{id}.json"), theme);
        write(&format!("last-{id}.json"), fields);
    }
}

/// the account side of studio. in its own window it logs in by itself, here the app already has you
fn site(action: &str, body: &[u8]) -> Result<Value, String> {
    let w = who().ok_or("открой редактор заново / open the editor again")?;
    let v: Value = serde_json::from_slice(body).unwrap_or(Value::Null);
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
        // each account keeps its own unsaved work
        "load" => read(&format!("state-{}.json", w.acct)),
        "save" => {
            write(&format!("state-{}.json", w.acct), &v);
            Value::Null
        }
        "theme" => Value::Null,
        "look" => LOOK.lock().unwrap().clone(),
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
                std::thread::spawn(move || {
                    let (code, ct, cache, body) = answer(get, &url, &lang, &body);
                    let r = Response::builder()
                        .status(code)
                        .header("Content-Type", ct)
                        .header("Cache-Control", cache)
                        .body(Cow::Owned(body))
                        .unwrap();
                    done.respond(r);
                });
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
            let _ = self.view.load_url(&format!("{HOME}?a={acct}&l={lang}"));
            self.acct = acct.into();
            self.lang = lang.into();
        }
    }
}
