//! system notifications. a click opens a `spaceten-web-desktop:/path` link, so it works even later from the action center

use crate::settings::Settings;
use crate::{dir, win, ID};
use base64::Engine;
use serde_json::Value;
use windows::core::{Result, HSTRING};
use windows::Data::Xml::Dom::XmlDocument;
use windows::UI::Notifications::{NotificationSetting, ToastNotification, ToastNotificationManager};

fn esc(s: &str) -> String {
    s.chars().filter(|c| *c >= ' ' || *c == '\n').fold(String::new(), |mut o, c| {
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
        "" => tr!("что-то новое в активности", "something new in your activity").into(),
        _ => format!("{} {thing}", tr!("комментирует", "commented on")),
    }
}

/// message text. `null` in the list is a photo with no caption
fn words(v: &Value, set: &Settings) -> String {
    let lines: Vec<&str> = v["text"].as_array().into_iter().flatten().map(|x| x.as_str().unwrap_or(tr!("фото", "photo"))).collect();
    if set.text && !lines.is_empty() {
        lines.join("\n")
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
        std::fs::write(&p, b).ok()?;
    }
    Some(p.to_string_lossy().into_owned())
}

/// avatars pile up. when there's too many we just wipe the folder on start
pub fn sweep() {
    let d = dir().join("avatars");
    if std::fs::read_dir(&d).is_ok_and(|r| r.count() > 300) {
        let _ = std::fs::remove_dir_all(d);
    }
}

fn xml(title: &str, body: &str, path: &str, img: Option<String>, sound: &str) -> String {
    let img = img.map(|p| format!("<image placement=\"appLogoOverride\" src=\"{}\"/>", esc(&p))).unwrap_or_default();
    format!(
        "<toast activationType=\"protocol\" launch=\"{ID}:{}\"><visual><binding template=\"ToastGeneric\"><text>{}</text><text>{}</text>{img}</binding></visual>{sound}</toast>",
        esc(path), esc(title), esc(body)
    )
}

fn send(xml: &str, tag: &str, group: &str) -> Result<()> {
    let d = XmlDocument::new()?;
    d.LoadXml(&HSTRING::from(xml))?;
    let n = ToastNotification::CreateToastNotification(&d)?;
    n.SetTag(&HSTRING::from(tag))?;
    n.SetGroup(&HSTRING::from(group))?;
    // test builds don't pop up on screen, they go quietly to the action center
    n.SetSuppressPopup(crate::TEST)?;
    ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(ID))?.Show(&n)
}

pub fn show(v: &Value, set: &Settings) {
    let s = |k: &str| v[k].as_str().unwrap_or("");
    let Some(path) = crate::path(s("path")) else { return };
    let group = if clean(s("group")) { s("group") } else { "activity" };
    let msg = group == "messages";
    let quiet = !set.sound || v["quiet"] == true;
    let sound = if quiet { "<audio silent=\"true\"/>" } else if msg { "<audio src=\"ms-winsoundevent:Notification.IM\"/>" } else { "" };
    let (title, body, tag) = if s("t") == "many" {
        let what = if msg { tr!("чатов с новыми сообщениями", "chats with new messages") } else { tr!("новых уведомлений", "new notifications") };
        (crate::NAME.to_string(), format!("{what}: {}", v["n"]), "many")
    } else {
        let name = if s("name").is_empty() { crate::NAME } else { s("name") };
        (name.to_string(), if msg { words(v, set) } else { deed(s("kind")) }, s("tag"))
    };
    if !clean(tag) {
        return;
    }
    let r = send(&xml(&title, &body, &path, picture(v), sound), tag, group);
    if let Err(e) = r {
        win::log(&format!("toast: {e}"));
    }
}

/// when the app itself has something to say
pub fn plain(title: &str, body: &str) {
    let _ = send(&xml(title, body, "", None, "<audio silent=\"true\"/>"), "tip", "app");
}

/// you've read it, so it goes away from the action center
pub fn gone(v: &Value) {
    let (Ok(h), Some(group)) = (ToastNotificationManager::History(), v["group"].as_str().filter(|s| clean(s))) else { return };
    let (group, id) = (HSTRING::from(group), HSTRING::from(ID));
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
    fn text() {
        let mut set = Settings::default();
        let v = json!({"text": ["hey", null], "n": 2});
        assert!(words(&v, &set).starts_with("hey\n"));
        set.text = false;
        assert!(!words(&v, &set).contains("hey"));
        assert!(words(&v, &set).ends_with(": 2"));
        assert_eq!(esc("<a & \"b\">\u{1}"), "&lt;a &amp; &quot;b&quot;&gt;");
        for k in ["friend.request", "blog.liked", "feed.comment", "forum.reply", "mention", "whatever"] {
            assert!(!deed(k).is_empty());
        }
    }
}
