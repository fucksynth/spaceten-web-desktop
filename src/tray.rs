//! tray icon and its menu. the same invisible window also takes orders from a second launch

use crate::settings::Settings;
use crate::{icon, tell, toast, win, Msg, NAME};
use std::sync::atomic::{AtomicBool, AtomicIsize, AtomicU32, Ordering::SeqCst};
use std::sync::Mutex;
use windows::core::{w, HSTRING, PCWSTR};
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Gdi::{CreateBitmap, DeleteObject, PtInRect};
use windows::Win32::System::DataExchange::COPYDATASTRUCT;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Shell::*;
use windows::Win32::UI::WindowsAndMessaging::*;

pub const OPEN: u32 = 1;
pub const MESSAGES: u32 = 2;
pub const ACTIVITY: u32 = 3;
pub const NOTIFY: u32 = 4;
pub const TEXT: u32 = 5;
pub const SOUND: u32 = 6;
pub const AUTO: u32 = 7;
pub const QUIT: u32 = 8;
pub const SETTINGS: u32 = 9;
pub const PREVIOUS: u32 = 10;
pub const PLAY_PAUSE: u32 = 11;
pub const NEXT_TRACK: u32 = 12;

const CLICK: u32 = WM_APP + 1;
/// picking the icon with the keyboard
const KEY: u32 = NIN_SELECT | 1;
/// timer that tries to put the icon up again
const RETRY: usize = 1;
static HWND_: AtomicIsize = AtomicIsize::new(0);
/// explorer restarted and forgot our icon, gotta put it back
static REBORN: AtomicU32 = AtomicU32::new(0);
/// how many times in a row the taskbar didn't take our icon
static MISSED: AtomicU32 = AtomicU32::new(0);
/// the right button was just used on the icon, so the menu that follows belongs at the cursor
static MOUSE: AtomicBool = AtomicBool::new(false);
static NOW: Mutex<Option<(u64, u64, Settings)>> = Mutex::new(None);
/// what the icon shows right now (tip, dot), so a count refresh with nothing new skips the gdi + shell work
static SHOWN: Mutex<Option<(String, bool)>> = Mutex::new(None);

/// a panic somewhere else must not take the tray down with it (we're under a wndproc, panics there abort)
fn now() -> std::sync::MutexGuard<'static, Option<(u64, u64, Settings)>> {
    NOW.lock().unwrap_or_else(|e| e.into_inner())
}

fn hwnd() -> HWND {
    HWND(HWND_.load(SeqCst) as _)
}

pub fn class() -> HSTRING {
    HSTRING::from(format!("{}-tray", crate::ID))
}

/// windows only takes its own icon format, so here we go
fn hicon(dot: bool) -> HICON {
    unsafe {
        let n = GetSystemMetrics(SM_CXSMICON).clamp(16, 64);
        let px: Vec<u8> = icon::themed(n as usize, dot, crate::icon_color()).chunks(4).flat_map(|p| [p[2], p[1], p[0], p[3]]).collect();
        let mask = CreateBitmap(n, n, 1, 1, Some(vec![0u8; (n * n) as usize].as_ptr() as _));
        let color = CreateBitmap(n, n, 1, 32, Some(px.as_ptr() as _));
        let i = CreateIconIndirect(&ICONINFO { fIcon: TRUE, xHotspot: 0, yHotspot: 0, hbmMask: mask, hbmColor: color }).unwrap_or_default();
        let _ = DeleteObject(mask);
        let _ = DeleteObject(color);
        i
    }
}

/// puts the icon in the tray or refreshes it
fn put(kind: NOTIFY_ICON_MESSAGE) {
    let now = now().clone();
    let Some((messages, other, _)) = now else { return };
    // no window (start wrote why to the log), so nothing to hang the icon or the timer on
    if hwnd().is_invalid() {
        return;
    }
    let mut tip = NAME.to_string();
    for (n, what) in [(messages, tr!("сообщения", "messages")), (other, tr!("активность", "activity"))] {
        if n > 0 {
            tip += &format!("\n{what}: {n}");
        }
    }
    let dot = messages + other > 0;
    // same tip and dot as last time, nothing to redraw. an add (start, explorer restart) always goes through.
    // the lock isn't held over the shell calls: they can pump sent messages back into proc -> put
    if kind == NIM_MODIFY && SHOWN.lock().unwrap_or_else(|e| e.into_inner()).as_ref().is_some_and(|(t, d)| *t == tip && *d == dot) {
        return;
    }
    let i = hicon(dot);
    let mut d = NOTIFYICONDATAW {
        cbSize: std::mem::size_of::<NOTIFYICONDATAW>() as u32,
        hWnd: hwnd(),
        uID: 1,
        uFlags: NIF_ICON | NIF_TIP | NIF_MESSAGE,
        uCallbackMessage: CLICK,
        hIcon: i,
        ..Default::default()
    };
    tip.encode_utf16().take(127).enumerate().for_each(|(i, c)| d.szTip[i] = c);
    unsafe {
        // modify on a lost icon -> add it back; add on an icon that's still there -> just refresh it
        let ok = Shell_NotifyIconW(kind, &d).as_bool() || Shell_NotifyIconW(if kind == NIM_MODIFY { NIM_ADD } else { NIM_MODIFY }, &d).as_bool();
        // only remember what really landed, so a failed call gets retried
        *SHOWN.lock().unwrap_or_else(|e| e.into_inner()) = if ok { Some((tip, dot)) } else { None };
        if ok {
            MISSED.store(0, SeqCst);
            // a new icon starts at version 0, where clicks come in differently and we'd miss them. an add can time out
            // and still land, so we can't tell if it's new. just say it every time
            d.Anonymous.uVersion = NOTIFYICON_VERSION;
            let _ = Shell_NotifyIconW(NIM_SETVERSION, &d);
        } else if MISSED.fetch_add(1, SeqCst) < 20 {
            // explorer is busy right after you log in and says no. without another try a hidden start leaves no icon at all
            SetTimer(hwnd(), RETRY, 3000, None);
        }
        let _ = DestroyIcon(i);
    }
}

/// where the menu goes: at the cursor, or at the icon if it was opened with the keyboard and the cursor is somewhere else
fn spot(mouse: bool) -> POINT {
    let mut p = POINT::default();
    unsafe {
        let _ = GetCursorPos(&mut p);
        if !mouse {
            let id = NOTIFYICONIDENTIFIER { cbSize: std::mem::size_of::<NOTIFYICONIDENTIFIER>() as u32, hWnd: hwnd(), uID: 1, ..Default::default() };
            if let Ok(r) = Shell_NotifyIconGetRect(&id) {
                if !PtInRect(&r, p).as_bool() {
                    p = POINT { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
                }
            }
        }
    }
    p
}

fn menu(mouse: bool) {
    let Some((messages, other, set)) = now().clone() else { return };
    let with = |s: &str, n: u64| if n > 0 { format!("{s} ({n})") } else { s.to_string() };
    let mark = |on: bool| if on { MF_CHECKED } else { MENU_ITEM_FLAGS(0) };
    // in-app banners still work when windows notifications are off
    let blocked = set.notify && !set.banner && !toast::allowed();
    let on = set.notify && !blocked;
    let gray = if on { MENU_ITEM_FLAGS(0) } else { MF_GRAYED };
    let items = [
        (OPEN, tr!("открыть", "open").to_string(), MENU_ITEM_FLAGS(0)),
        (MESSAGES, with(tr!("сообщения", "messages"), messages), MENU_ITEM_FLAGS(0)),
        (ACTIVITY, with(tr!("активность", "activity"), other), MENU_ITEM_FLAGS(0)),
        (0, String::new(), MF_SEPARATOR),
        (PREVIOUS, tr!("предыдущий трек", "previous track").to_string(), MENU_ITEM_FLAGS(0)),
        (PLAY_PAUSE, tr!("играть / пауза", "play / pause").to_string(), MENU_ITEM_FLAGS(0)),
        (NEXT_TRACK, tr!("следующий трек", "next track").to_string(), MENU_ITEM_FLAGS(0)),
        (0, String::new(), MF_SEPARATOR),
        (NOTIFY, if blocked { tr!("уведомления выключены в windows, включить", "notifications are off in windows, turn on") } else { tr!("уведомления", "notifications") }.to_string(), mark(on)),
        (TEXT, tr!("показывать текст сообщений", "show message text").to_string(), mark(set.text) | gray),
        (SOUND, tr!("со звуком", "with sound").to_string(), mark(set.sound) | gray),
        (SETTINGS, tr!("все настройки", "all settings").to_string(), MENU_ITEM_FLAGS(0)),
        (0, String::new(), MF_SEPARATOR),
        (AUTO, tr!("запускать вместе с windows", "start with windows").to_string(), mark(win::auto())),
        (0, String::new(), MF_SEPARATOR),
        (QUIT, tr!("выйти", "quit").to_string(), MENU_ITEM_FLAGS(0)),
    ];
    unsafe {
        let Ok(m) = CreatePopupMenu() else { return };
        let mut separator = false;
        for (id, text, flags) in items {
            if !set.player && matches!(id, PREVIOUS | PLAY_PAUSE | NEXT_TRACK) { continue; }
            if separator && flags == MF_SEPARATOR { continue; }
            separator = flags == MF_SEPARATOR;
            let _ = AppendMenuW(m, flags, id as usize, &HSTRING::from(text));
        }
        let _ = SetMenuDefaultItem(m, OPEN, 0);
        let p = spot(mouse);
        // without this the menu won't close when you click away. classic windows
        let _ = SetForegroundWindow(hwnd());
        let id = TrackPopupMenu(m, TPM_RETURNCMD | TPM_NONOTIFY | TPM_RIGHTBUTTON, p.x, p.y, 0, hwnd(), None);
        let _ = PostMessageW(hwnd(), WM_NULL, WPARAM(0), LPARAM(0));
        let _ = DestroyMenu(m);
        if id.0 > 0 {
            tell(Msg::Menu(id.0 as u32));
        } else if !mouse && GetForegroundWindow() == hwnd() {
            // came with the keyboard and changed your mind: back to the tray, not into our invisible window
            let d = NOTIFYICONDATAW { cbSize: std::mem::size_of::<NOTIFYICONDATAW>() as u32, hWnd: hwnd(), uID: 1, ..Default::default() };
            let _ = Shell_NotifyIconW(NIM_SETFOCUS, &d);
        }
    }
}

unsafe extern "system" fn proc(h: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        CLICK => match lp.0 as u32 & 0xffff {
            NIN_SELECT | KEY => tell(Msg::Open(None)),
            WM_RBUTTONUP => MOUSE.store(true, SeqCst),
            WM_CONTEXTMENU => menu(MOUSE.swap(false, SeqCst)),
            _ => {}
        },
        WM_COPYDATA => {
            if lp.0 == 0 {
                return LRESULT(0);
            }
            let d = &*(lp.0 as *const COPYDATASTRUCT);
            let b = if d.lpData.is_null() || d.cbData > 4096 { &[] } else { std::slice::from_raw_parts(d.lpData as *const u8, d.cbData as usize) };
            let to = std::str::from_utf8(b).ok().filter(|s| !s.is_empty()).and_then(crate::path);
            tell(Msg::Open(to));
            return LRESULT(1);
        }
        WM_TIMER if wp.0 == RETRY => {
            let _ = KillTimer(h, RETRY);
            put(NIM_ADD);
        }
        m if m != 0 && m == REBORN.load(SeqCst) => {
            MISSED.store(0, SeqCst);
            put(NIM_ADD);
        }
        _ => return DefWindowProcW(h, msg, wp, lp),
    }
    LRESULT(0)
}

pub fn start(set: &Settings) {
    *now() = Some((0, 0, set.clone()));
    unsafe {
        win::dark_menus();
        REBORN.store(RegisterWindowMessageW(w!("TaskbarCreated")), SeqCst);
        let class = class();
        let inst: HINSTANCE = GetModuleHandleW(None).unwrap_or_default().into();
        RegisterClassW(&WNDCLASSW { lpfnWndProc: Some(proc), hInstance: inst, lpszClassName: PCWSTR(class.as_ptr()), ..Default::default() });
        match CreateWindowExW(WS_EX_TOOLWINDOW, &class, w!(""), WS_POPUP, 0, 0, 0, 0, None, None, inst, None) {
            Ok(h) => {
                HWND_.store(h.0 as isize, SeqCst);
                // if we run elevated, uipi drops explorer's broadcast and a normal second launch's copydata
                for m in [REBORN.load(SeqCst), WM_COPYDATA] {
                    let _ = ChangeWindowMessageFilterEx(h, m, MSGFLT_ALLOW, None);
                }
            }
            Err(e) => return win::log(&format!("tray: {e}")),
        }
    }
    put(NIM_ADD);
}

pub fn recolor() {
    *SHOWN.lock().unwrap_or_else(|e| e.into_inner()) = None;
    put(NIM_MODIFY);
}

pub fn update(messages: u64, other: u64, set: &Settings) {
    {
        let mut now = now();
        // already stopped, don't bring a ghost icon back on the way out
        if now.is_none() {
            return;
        }
        *now = Some((messages, other, set.clone()));
    }
    put(NIM_MODIFY);
}

pub fn stop() {
    // no state = put() does nothing, so a late update or a taskbar restart can't re-add it
    *now() = None;
    *SHOWN.lock().unwrap_or_else(|e| e.into_inner()) = None;
    let d = NOTIFYICONDATAW { cbSize: std::mem::size_of::<NOTIFYICONDATAW>() as u32, hWnd: hwnd(), uID: 1, ..Default::default() };
    unsafe {
        let _ = Shell_NotifyIconW(NIM_DELETE, &d);
    }
}
