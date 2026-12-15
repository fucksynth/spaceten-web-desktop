//! gnu builds want WebView2Loader.dll lying next to the exe. two files are lame, so the dll lives inside
//! and gets unpacked into our folder, and these two functions stand in for the ones it exports.
//! msvc builds link it statically and don't need any of this

use std::ffi::c_void;
use std::fs::{File, OpenOptions};
use std::io::Read;
use std::os::windows::fs::OpenOptionsExt;
use std::path::Path;
use std::sync::OnceLock;
use windows::core::{s, HSTRING, PCSTR};
use windows::Win32::Foundation::HANDLE;
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryExW, LOAD_LIBRARY_SEARCH_SYSTEM32};

const DLL: &[u8] = include_bytes!(concat!(env!("OUT_DIR"), "/WebView2Loader.dll"));
const FAIL: i32 = 0x8000_4005_u32 as i32;
// FILE_SHARE_READ, the Storage_FileSystem feature isn't on just for this
const SHARE_READ: u32 = 1;

/// the file, if it's exactly ours. the handle shares read only, so while we hold it
/// nobody can write, rename or delete it, which closes the gap between checking and loading
fn ours(p: &Path) -> Option<File> {
    let f = OpenOptions::new().read(true).share_mode(SHARE_READ).open(p).ok()?;
    let mut b = Vec::with_capacity(DLL.len() + 1);
    // one byte more than ours is enough to tell it's not ours, no need to read a huge file
    (&f).take(DLL.len() as u64 + 1).read_to_end(&mut b).ok()?;
    (b == DLL).then_some(f)
}

fn find(name: PCSTR) -> Option<unsafe extern "system" fn() -> isize> {
    static LIB: OnceLock<isize> = OnceLock::new();
    let lib = *LIB.get_or_init(|| {
        let p = crate::dir().join("WebView2Loader.dll");
        // only load what we shipped, someone could've swapped the file
        let (mut held, mut why) = (ours(&p), String::new());
        // an antivirus loves to hold a fresh dll for a moment. we only get one go at this and without the dll
        // there's no window at all, so wait it out, up to half a second
        for n in 0..10 {
            if held.is_some() {
                break;
            }
            if n > 0 {
                std::thread::sleep(std::time::Duration::from_millis(50));
            }
            let _ = std::fs::create_dir_all(crate::dir());
            why = std::fs::write(&p, DLL).map_or_else(|e| e.to_string(), |_| "can't read it back".into());
            held = ours(&p);
        }
        let Some(_held) = held else {
            crate::win::log(&format!("webview2 loader: {why}"));
            return 0;
        };
        // its own imports come from system32 only, not from whatever sits next to the exe
        unsafe {
            LoadLibraryExW(&HSTRING::from(p.as_os_str()), HANDLE(std::ptr::null_mut()), LOAD_LIBRARY_SEARCH_SYSTEM32)
                .inspect_err(|e| crate::win::log(&format!("webview2 loader: {e}")))
                .map_or(0, |m| m.0 as isize)
        }
    });
    if lib == 0 {
        return None;
    }
    unsafe { GetProcAddress(windows::Win32::Foundation::HMODULE(lib as _), name) }
}

#[no_mangle]
unsafe extern "system" fn CreateCoreWebView2EnvironmentWithOptions(browser: *const u16, data: *const u16, options: *mut c_void, done: *mut c_void) -> i32 {
    let Some(f) = find(s!("CreateCoreWebView2EnvironmentWithOptions")) else { return FAIL };
    let f: unsafe extern "system" fn(*const u16, *const u16, *mut c_void, *mut c_void) -> i32 = std::mem::transmute(f);
    f(browser, data, options, done)
}

#[no_mangle]
unsafe extern "system" fn GetAvailableCoreWebView2BrowserVersionString(browser: *const u16, version: *mut *mut u16) -> i32 {
    let Some(f) = find(s!("GetAvailableCoreWebView2BrowserVersionString")) else { return FAIL };
    let f: unsafe extern "system" fn(*const u16, *mut *mut u16) -> i32 = std::mem::transmute(f);
    f(browser, version)
}
