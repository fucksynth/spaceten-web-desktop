//! all the windows stuff: single instance, registry, autostart, links

use crate::{dir, tray, ID, NAME};
use std::sync::atomic::{AtomicU8, Ordering::SeqCst};
use std::time::SystemTime;
use windows::core::{s, w, HSTRING, PCSTR, PCWSTR};
use windows::Win32::Foundation::*;
use windows::Win32::Globalization::GetUserDefaultUILanguage;
use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_CAPTION_COLOR, DWMWA_TEXT_COLOR};
use windows::Win32::System::DataExchange::COPYDATASTRUCT;
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};
use windows::Win32::System::Registry::*;
use windows::Win32::System::SystemInformation::GetLocalTime;
use windows::Win32::System::Threading::CreateMutexW;
use windows::Win32::UI::Shell::{SetCurrentProcessExplicitAppUserModelID, ShellExecuteW};
use windows::Win32::UI::WindowsAndMessaging::*;

const RUN: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";

/// 0 is whatever windows speaks, 1 russian, 2 english
static LANG: AtomicU8 = AtomicU8::new(0);

pub fn speak(lang: &str) {
    LANG.store(match lang { "ru" => 1, "en" => 2, _ => 0 }, SeqCst);
}

pub fn en() -> bool {
    match LANG.load(SeqCst) {
        0 => unsafe { GetUserDefaultUILanguage() & 0x3ff != 0x19 },
        n => n == 2,
    }
}

/// unix time and minutes since midnight where you live
pub fn now() -> (u64, u32) {
    let t = unsafe { GetLocalTime() };
    (SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).map_or(0, |d| d.as_secs()), t.wHour as u32 * 60 + t.wMinute as u32)
}

/// paints the title bar like the panel. windows 10 doesn't know this trick and just ignores it
pub fn caption(h: isize, bg: [f32; 3], text: [f32; 3]) {
    for (what, c) in [(DWMWA_CAPTION_COLOR, bg), (DWMWA_TEXT_COLOR, text)] {
        // clamp, or a color past 1.0 spills into the next channel
        let [r, g, b] = c.map(|v| (v.clamp(0.0, 1.0) * 255.0).round() as u32);
        let c = COLORREF(b << 16 | g << 8 | r);
        let _ = unsafe { DwmSetWindowAttribute(HWND(h as _), what, &c as *const _ as _, 4) };
    }
}

pub fn message(text: &str) {
    unsafe { MessageBoxW(None, &HSTRING::from(text), &HSTRING::from(NAME), MB_ICONINFORMATION) };
}

/// keeps only the last hundred lines. you only need the log when something broke
pub fn log(text: &str) {
    // several threads log, without this two of them read the same file and one line gets lost
    static LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _g = LOCK.lock().unwrap_or_else(|e| e.into_inner());
    // a hundred lines but each one capped, so one giant error can't bloat the file
    let text: String = text.lines().collect::<Vec<_>>().join(" | ").chars().take(1000).collect();
    let p = dir().join("log.txt");
    let old = std::fs::read_to_string(&p).unwrap_or_default();
    let mut lines: Vec<&str> = old.lines().rev().take(99).collect();
    lines.reverse();
    lines.push(&text);
    let _ = std::fs::write(p, lines.join("\n") + "\n");
}

/// opens a link in your normal browser
pub fn open_url(u: &str) {
    // pages decide what lands here, so only plain web links plus our one settings page.
    // and mail links, those just open your mail app. no file:, javascript: or random protocol handlers that could start programs
    let l = u.to_ascii_lowercase();
    let web = ["https://", "http://"].iter().any(|p| l.len() > p.len() && l.starts_with(p));
    // quotes, spaces and control chars could break out of "%1" on the browser's command line
    let clean = !u.chars().any(|c| c.is_whitespace() || c.is_control() || c == '"');
    // some mail apps take ?attach=c:\... and would quietly attach your files
    let mail = l.starts_with("mailto:") && l.len() > 7 && !l.contains("attach");
    if (web || mail || u == "ms-settings:notifications") && clean {
        unsafe { ShellExecuteW(None, w!("open"), &HSTRING::from(u), None, None, SW_SHOWNORMAL) };
    }
}

/// are we the first one running. after a restart we wait for the old one to die
pub fn only(wait: bool) -> bool {
    for _ in 0..if wait { 40 } else { 1 } {
        unsafe {
            // the mutex has to live as long as we do, so never close it
            let Ok(h) = CreateMutexW(None, false, &HSTRING::from(format!("Local\\{ID}"))) else { return true };
            if GetLastError() != ERROR_ALREADY_EXISTS {
                return true;
            }
            let _ = CloseHandle(h);
        }
        if wait {
            std::thread::sleep(std::time::Duration::from_millis(250));
        }
    }
    false
}

/// tell the copy that's already running to show itself, and maybe go to a page
pub fn pass(to: &str) {
    for _ in 0..40 {
        unsafe {
            if let Ok(h) = FindWindowW(&tray::class(), None) {
                let mut pid = 0;
                GetWindowThreadProcessId(h, Some(&mut pid));
                // we're in front right now and it isn't. windows won't let it pop up unless we say it's ok
                let _ = AllowSetForegroundWindow(pid);
                let d = COPYDATASTRUCT { dwData: 0, cbData: to.len() as u32, lpData: to.as_ptr() as _ };
                SendMessageTimeoutW(h, WM_COPYDATA, WPARAM(0), LPARAM(&d as *const _ as isize), SMTO_ABORTIFHUNG, 5000, None);
                return;
            }
        }
        std::thread::sleep(std::time::Duration::from_millis(250));
    }
}

pub fn front(h: isize) {
    unsafe {
        let _ = SetForegroundWindow(HWND(h as _));
    }
}

fn exe() -> String {
    std::env::current_exe().map(|p| p.to_string_lossy().into_owned()).unwrap_or_default()
}

pub fn restart(args: &[String]) -> std::io::Result<()> {
    std::process::Command::new(exe()).arg("--restart").args(args).spawn().map(drop)
}

fn write(key: &str, name: &str, value: &str) {
    let v: Vec<u16> = value.encode_utf16().chain([0]).collect();
    let r = unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(key), &HSTRING::from(name), REG_SZ.0, Some(v.as_ptr() as _), v.len() as u32 * 2) };
    if r.is_err() {
        log(&format!("registry {key}: {}", r.0));
    }
}

/// 0.1.0 called itself spaceten-web. clean up after it, but keep autostart if you had it on
fn forget() {
    if crate::TEST {
        return;
    }
    let old = "spaceten-web";
    unsafe {
        if RegDeleteKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN), &HSTRING::from(old)).is_ok() {
            set_auto(true);
        }
        for k in [format!("Software\\Classes\\{old}"), format!("Software\\Classes\\AppUserModelId\\{old}")] {
            let _ = RegDeleteTreeW(HKEY_CURRENT_USER, &HSTRING::from(k));
        }
    }
}

/// name and icon for notifications, plus the link they open with. current user only, no admin needed
pub fn register() {
    forget();
    let png = dir().join("icon.png");
    let _ = std::fs::write(&png, include_bytes!("../docs/icon.png"));
    let app = format!("Software\\Classes\\AppUserModelId\\{ID}");
    write(&app, "DisplayName", NAME);
    write(&app, "IconUri", &png.to_string_lossy());
    write(&app, "IconBackgroundColor", "0");
    let link = format!("Software\\Classes\\{ID}");
    let e = exe();
    if !e.is_empty() {
        write(&link, "", &format!("URL:{NAME}"));
        write(&link, "URL Protocol", "");
        write(&format!("{link}\\DefaultIcon"), "", &format!("\"{e}\",0"));
        write(&format!("{link}\\shell\\open\\command"), "", &format!("\"{e}\" \"%1\""));
    }
    // you might've moved the exe since last time
    if auto() {
        set_auto(true);
    }
    unsafe {
        let _ = SetCurrentProcessExplicitAppUserModelID(&HSTRING::from(ID));
    }
}

pub fn auto() -> bool {
    unsafe { RegGetValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN), &HSTRING::from(ID), RRF_RT_REG_SZ, None, None, None).is_ok() }
}

pub fn set_auto(on: bool) {
    if on {
        let e = exe();
        // don't leave a broken "" in autostart if windows wouldn't tell us where we are
        if e.is_empty() {
            return log("autostart: no exe path");
        }
        write(RUN, ID, &format!("\"{e}\" --hidden"));
    } else {
        unsafe {
            let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(RUN), &HSTRING::from(ID));
        }
    }
}

/// dark menus in dark mode. there's no official way, so everyone calls these two nameless functions
pub fn dark_menus() {
    unsafe {
        // build number. before 1903 this slot was a different function, don't touch it there
        let Some(f) = LoadLibraryW(w!("ntdll.dll")).ok().and_then(|l| GetProcAddress(l, s!("RtlGetNtVersionNumbers"))) else { return };
        let f: extern "system" fn(*mut u32, *mut u32, *mut u32) = std::mem::transmute(f);
        let (mut a, mut b, mut build) = (0, 0, 0);
        f(&mut a, &mut b, &mut build);
        if build & 0xffff < 18362 {
            return;
        }
        let Ok(l) = LoadLibraryW(PCWSTR(w!("uxtheme.dll").0)) else { return };
        if let Some(f) = GetProcAddress(l, PCSTR(135 as _)) {
            let f: extern "system" fn(i32) -> i32 = std::mem::transmute(f);
            f(1);
        }
        if let Some(f) = GetProcAddress(l, PCSTR(136 as _)) {
            let f: extern "system" fn() = std::mem::transmute(f);
            f();
        }
    }
}
