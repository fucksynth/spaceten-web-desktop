//! system notifications. a click opens a `spaceten-web-desktop:/path` link, so it works even later from the action center.
//! messages also get a little box to answer right there

use crate::settings::Settings;
use crate::{dir, tell, win, Msg, ID};
use base64::Engine;
use serde_json::Value;
use std::collections::VecDeque;
use std::sync::Mutex;
use windows::core::{IInspectable, Interface, Result, HSTRING};
use windows::Data::Xml::Dom::XmlDocument;
use windows::Foundation::{IReference, TypedEventHandler};
use windows::UI::Notifications::{NotificationSetting, ToastActivatedEventArgs, ToastNotification, ToastNotificationManager};

/// windows only tells us about a click while the notification object is alive, so keep the last few around
static ALIVE: Mutex<VecDeque<ToastNotification>> = Mutex::new(VecDeque::new());

/// each account has its own pile in the action center, so "read it" over here doesn't sweep someone else's
fn pile(acct: &str, group: &str) -> String {
    let g = if acct.is_empty() || acct == "a0" { group.into() } else { format!("{acct}-{group}") };
    // windows refuses a group longer than 64
    g.chars().take(64).collect()
}

fn esc(s: &str) -> String {
    // xml can't carry control chars or U+FFFE/U+FFFF at all, LoadXml would fail
    s.chars().filter(|c| (*c >= ' ' || *c == '\n' || *c == '\t') && *c != '\u{FFFE}' && *c != '\u{FFFF}').fold(String::new(), |mut o, c| {
        match c {
            '&' => o += "&amp;",
            '<' => o += "&lt;",
            '>' => o += "&gt;",
            '"' => o += "&quot;",
            c => o.push(c),
        }
        o
    })
}

/// no more than `n` characters, with a "…" when there was more
fn short(s: &str, n: usize) -> String {
    match s.char_indices().nth(n) {
        Some((i, _)) => format!("{}…", s[..i].trim_end()),
        None => s.into(),
    }
}

/// good enough for a file name or a tag? these come from the site, so better check
pub fn clean(s: &str) -> bool {
    !s.is_empty() && s.len() <= 64 && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
}

/// what the person did. russian wording is genderless on purpose, the site doesn't tell us
fn deed(kind: &str) -> String {
    let (what, act) = kind.split_once('.').unwrap_or((kind, ""));
    let whole = match kind {
        "friend.request" => tr!("зовёт тебя в друзья", "wants to be friends"),
        "friend.accepted" => tr!("теперь у тебя в друзьях", "accepted your friend request"),
        "relationship.request" => tr!("предлагает отношения", "sent you a relationship request"),
        "relationship.accepted" => tr!("теперь с тобой в отношениях", "accepted your relationship request"),
        "relationship.declined" => tr!("отклоняет запрос на отношения", "declined your relationship request"),
        "mention" => tr!("упоминает тебя", "mentioned you"),
        "blog.subscribed" => tr!("подписывается на твой блог", "subscribed to your blog"),
        _ if act == "reply" => tr!("отвечает на твой комментарий", "replied to your comment"),
        _ => "",
    };
    if !whole.is_empty() {
        return whole.into();
    }
    let thing = match what {
        "blog" => tr!("твою запись в блоге", "your blog entry"),
        "bulletin" => tr!("твой бюллетень", "your bulletin"),
        "forum" => tr!("твою тему на форуме", "your forum topic"),
        "layout" => tr!("твой лейаут", "your layout"),
        "profile" => tr!("твой профиль", "your profile"),
        _ => tr!("твой пост", "your post"),
    };
    match act {
        "liked" => format!("{} {thing}", tr!("лайкает", "liked")),
        // some new kind we've never heard of, it's surely not a comment
        _ if act.is_empty() || what == "friend" || what == "relationship" => tr!("что-то новое в активности", "something new in your activity").into(),
        _ => format!("{} {thing}", tr!("комментирует", "commented on")),
    }
}

/// message text. `null` in the list is a photo with no caption
fn words(v: &Value, set: &Settings) -> String {
    let lines: Vec<&str> = v["text"].as_array().into_iter().flatten().map(|x| x.as_str().unwrap_or(tr!("фото", "photo"))).collect();
    if set.text && lines.len() > 1 {
        // windows shows four lines and drops the rest. they have to share, or a long first message hides the newest one
        let room = if lines.len() == 2 { 80 } else { 40 };
        lines.iter().map(|l| short(&l.split_whitespace().collect::<Vec<_>>().join(" "), room)).collect::<Vec<_>>().join("\n")
    } else if let (true, Some(l)) = (set.text, lines.first()) {
        l.to_string()
    } else if v["n"].as_u64().unwrap_or(1) > 1 {
        format!("{}: {}", tr!("новых сообщений", "new messages"), v["n"])
    } else {
        tr!("новое сообщение", "new message").into()
    }
}

fn picture(v: &Value) -> Option<String> {
    let id = v["avatar"].as_str().filter(|s| clean(s))?;
    let p = dir().join("avatars").join(format!("{id}.png"));
    if !p.exists() {
        let b = base64::engine::general_purpose::STANDARD.decode(v["image"].as_str()?).ok().filter(|b| b.starts_with(b"\x89PNG"))?;
        std::fs::create_dir_all(p.parent()?).ok()?;
        // write aside then rename, so a half-written file never sticks around as the cached avatar
        static N: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
        let n = N.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let tmp = p.with_extension(format!("{}-{n}.tmp", std::process::id()));
        if std::fs::write(&tmp, b).and_then(|_| std::fs::rename(&tmp, &p)).is_err() {
            let _ = std::fs::remove_file(&tmp);
            return p.exists().then(|| p.to_string_lossy().into_owned());
        }
    }
    Some(p.to_string_lossy().into_owned())
}

/// avatars pile up. when there's too many the old ones go on start. notifications live for three days and still need theirs
pub fn sweep() {
    let files: Vec<_> = std::fs::read_dir(dir().join("avatars")).into_iter().flatten().flatten().collect();
    if files.len() <= 300 {
        return;
    }
    for f in files {
        let age = f.metadata().and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok());
        if age.is_some_and(|a| a.as_secs() > 3 * 86400) {
            let _ = std::fs::remove_file(f.path());
        }
    }
}

/// `answer` adds the reply box, with this text already in it
fn xml(title: &str, body: &str, path: &str, img: Option<String>, sound: &str, answer: Option<&str>) -> String {
    let img = img.map(|p| format!("<image placement=\"appLogoOverride\" src=\"{}\"/>", esc(&p))).unwrap_or_default();
    let actions = if let Some(t) = answer {
        format!(
            "<actions><input id=\"text\" type=\"text\" placeHolderContent=\"{}\" defaultInput=\"{}\"/><action content=\"{}\" arguments=\"reply\" activationType=\"foreground\" hint-inputId=\"text\"/></actions>",
            tr!("ответить", "reply"),
            esc(t),
            tr!("отправить", "send")
        )
    } else {
        String::new()
    };
    format!(
        "<toast activationType=\"protocol\" launch=\"{ID}:{}\"><visual><binding template=\"ToastGeneric\"><text>{}</text><text>{}</text>{img}</binding></visual>{actions}{sound}</toast>",
        esc(path), esc(title), esc(body)
    )
}

/// what you typed into the notification
fn typed(args: &IInspectable) -> Option<String> {
    let a = args.cast::<ToastActivatedEventArgs>().ok()?;
    if a.Arguments().ok()? != "reply" {
        return None;
    }
    let v = a.UserInput().ok()?.Lookup(&HSTRING::from("text")).ok()?;
    let s = v.cast::<IReference<HSTRING>>().ok()?.Value().ok()?.to_string();
    let s = s.trim();
    (!s.is_empty()).then(|| s.chars().take(8000).collect())
}

/// shows it. when windows says no, there's at least a line in the log
fn send(xml: &str, tag: &str, group: &str, answer: Option<(String, String)>, inside: bool) {
    if let Err(e) = pop(xml, tag, group, answer, inside) {
        win::log(&format!("toast: {e}"));
    }
}

/// `answer` is the account and the chat, for notifications you can reply to
fn pop(xml: &str, tag: &str, group: &str, answer: Option<(String, String)>, inside: bool) -> Result<()> {
    let d = XmlDocument::new()?;
    d.LoadXml(&HSTRING::from(xml))?;
    let n = ToastNotification::CreateToastNotification(&d)?;
    let (t, g) = (HSTRING::from(tag), HSTRING::from(group));
    n.SetTag(&t)?;
    n.SetGroup(&g)?;
    // keep the reply box in the action center without showing a second popup
    n.SetSuppressPopup(crate::TEST || inside)?;
    if let Some((acct, chat)) = answer {
        n.Activated(&TypedEventHandler::new(move |_, args: &Option<IInspectable>| {
            if let Some(text) = args.as_ref().and_then(typed) {
                tell(Msg::Reply(acct.clone(), chat.clone(), text));
            }
            Ok(())
        }))?;
        let mut alive = ALIVE.lock().unwrap_or_else(|e| e.into_inner());
        // a new message in the same chat replaces the old toast, so drop the old one or a busy chat pushes everyone else out
        alive.retain(|o| !(o.Tag().is_ok_and(|x| x == t) && o.Group().is_ok_and(|x| x == g)));
        alive.push_back(n.clone());
        if alive.len() > 40 {
            alive.pop_front();
        }
    }
    ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(ID))?.Show(&n)
}

fn audio(quiet: bool, msg: bool) -> &'static str {
    if quiet {
        "<audio silent=\"true\"/>"
    } else if msg {
        "<audio src=\"ms-winsoundevent:Notification.IM\"/>"
    } else {
        "<audio src=\"ms-winsoundevent:Notification.Default\"/>"
    }
}

pub fn show(v: &Value, set: &Settings, view: Option<&wry::WebView>) {
    let s = |k: &str| v[k].as_str().unwrap_or("");
    let group = if clean(s("group")) { s("group") } else { "activity" };
    let msg = group == "messages";
    // an odd or missing address is no reason to keep quiet, the list itself is close enough
    let path = crate::path(s("path")).filter(|p| p != "/").unwrap_or_else(|| String::from(if msg { "/messenger" } else { "/activity" }));
    let acct = if clean(s("acct")) { s("acct") } else { "a0" };
    let quiet = !set.sound || v["quiet"] == true;
    let (title, body, tag) = if s("t") == "many" {
        let what = if msg { tr!("чатов с новыми сообщениями", "chats with new messages") } else { tr!("новых уведомлений", "new notifications") };
        // no count from the site shouldn't turn into "null"
        let body = v["n"].as_u64().map_or_else(|| what.to_string(), |n| format!("{what}: {n}"));
        (crate::NAME.to_string(), body, "many")
    } else {
        let name = if s("name").is_empty() { crate::NAME } else { s("name") };
        let body = if msg {
            words(v, set)
        } else if let Some(k) = s("kind").strip_prefix("follow.") {
            // someone you follow posted something
            let what = match k {
                "blog" => tr!("новая запись в блоге", "new blog entry"),
                "bulletin" => tr!("новый бюллетень", "new bulletin"),
                "forum" => tr!("новая тема на форуме", "new forum topic"),
                _ => tr!("что-то новое", "something new"),
            };
            let title: String = s("title").chars().filter(|c| !c.is_control()).take(120).collect();
            if title.trim().is_empty() { what.into() } else { format!("{what}: {}", title.trim()) }
        } else if !s("service").trim().is_empty() {
            // the site's own words, like what the moderators decided
            short(s("service").trim(), 300)
        } else {
            deed(s("kind"))
        };
        (name.to_string(), body, s("tag"))
    };
    if !clean(tag) {
        return;
    }
    let answer = (msg && tag != "many").then(|| (acct.to_string(), tag.to_string()));
    // both surfaces get the same preview, never the raw messages if previews are off
    let banner = view.map(|view| {
        let data = serde_json::json!({
            "group": group, "tag": tag, "title": title, "body": body, "path": path, "sound": !quiet,
            "image": v["image"].as_str().filter(|p| p.len() <= 65536),
        });
        (view, format!("window.__st?.showAlert?.({data})"))
    });
    let launch = format!("/~{acct}{path}");
    let (avatar, tag, group) = (picture(v), tag.to_owned(), pile(acct, group));
    let windows = move |inside: bool| {
        let xml = xml(&title, &body, &launch, avatar.clone(), audio(inside || quiet, msg), answer.is_some().then_some(""));
        send(&xml, &tag, &group, answer.clone(), inside);
    };
    // during a reload the page can accept a script before the panel exists
    if let Some((view, js)) = banner {
        let done = windows.clone();
        if view.evaluate_script_with_callback(&js, move |result| done(result == "true")).is_ok() {
            return;
        }
    }
    windows(false);
}

/// when the app itself has something to say
pub fn plain(title: &str, body: &str) {
    send(&xml(title, body, "", None, "<audio silent=\"true\"/>", None), "tip", "app", None, false);
}

/// the answer from a notification didn't go through. says so and gives the text back, ready to send again. a click opens that chat
pub fn failed(acct: &str, chat: &str, text: &str) {
    let path = format!("/~{acct}/messenger/{chat}");
    let body = format!("{}: {}", tr!("не отправилось, попробуй ещё раз", "didn't send, try again"), short(text, 80));
    // windows won't take a notification over 5 kb. half a message in the box would be worse than none
    let again = if esc(text).len() <= 3000 { text } else { "" };
    // one per chat, so two failed answers don't cover each other
    send(&xml(crate::NAME, &body, &path, None, "", Some(again)), chat, &pile(acct, "app"), Some((acct.into(), chat.into())), false);
}

/// you've read it, so it goes away from the action center
pub fn gone(v: &Value) {
    let (Ok(h), Some(group)) = (ToastNotificationManager::History(), v["group"].as_str().filter(|s| clean(s))) else { return };
    let acct = v["acct"].as_str().filter(|s| clean(s)).unwrap_or("a0");
    let (group, id) = (HSTRING::from(pile(acct, group)), HSTRING::from(ID));
    match v["tags"].as_array() {
        Some(tags) => {
            for t in tags.iter().filter_map(|t| t.as_str()).filter(|t| clean(t)).chain(["many"]) {
                let _ = h.RemoveGroupedTagWithId(&HSTRING::from(t), &group, &id);
            }
        }
        None => drop(h.RemoveGroupWithId(&group, &id)),
    }
}

/// did someone turn notifications off in windows itself
pub fn allowed() -> bool {
    ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(ID)).and_then(|n| n.Setting()).map_or(true, |s| s == NotificationSetting::Enabled)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn notification_sounds() {
        assert!(audio(false, false).contains("Notification.Default"));
        assert!(audio(false, true).contains("Notification.IM"));
        assert_eq!(audio(true, false), audio(true, true));
        assert!(audio(true, true).contains("silent"));
    }

    #[test]
    fn text() {
        let mut set = Settings::default();
        let v = json!({"text": ["hey", null], "n": 2});
        assert!(words(&v, &set).starts_with("hey\n"));
        set.text = false;
        assert!(!words(&v, &set).contains("hey"));
        assert!(words(&v, &set).ends_with(": 2"));
        // several messages share the room, a single one keeps its lines
        set.text = true;
        let long = "word ".repeat(50);
        let w = words(&json!({"text": [long, "a\nb", "last"], "n": 3}), &set);
        assert!(w.lines().count() == 3 && w.lines().all(|l| l.chars().count() <= 41) && w.ends_with("a b\nlast"));
        assert_eq!(words(&json!({"text": ["a\nb"], "n": 1}), &set), "a\nb");
        assert_eq!([short("приве", 5), short("привет", 5)], ["приве", "приве…"]);
        assert_eq!(esc("<a & \"b\">\u{1}"), "&lt;a &amp; &quot;b&quot;&gt;");
        for k in ["friend.request", "blog.liked", "feed.comment", "forum.reply", "blog.subscribed", "friend.new", "mention", "whatever"] {
            assert!(!deed(k).is_empty());
        }
        assert_eq!(deed("friend.new"), deed("whatever"));
        assert_ne!(deed("blog.subscribed"), deed("blog.comment"));
        assert_eq!([pile("a0", "messages"), pile("a2", "messages")], ["messages", "a2-messages"]);
        assert_eq!(pile("a2", &"x".repeat(64)).len(), 64);
        assert_eq!(esc("a\u{FFFF}b"), "ab");
        // the reply box has to be valid xml windows accepts
        let x = xml("a", "b", "/messenger/x", None, "", Some("say \"hi\" & <go>"));
        let d = XmlDocument::new().unwrap();
        d.LoadXml(&HSTRING::from(x)).unwrap();
        assert_eq!(d.GetElementsByTagName(&HSTRING::from("input")).unwrap().Length().unwrap(), 1);
    }
}
