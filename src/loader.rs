//! gnu builds want WebView2Loader.dll lying next to the exe. two files are lame, so the dll lives inside
//! and gets unpacked into our folder, and these two functions stand in for the ones it exports.
//! msvc builds link it statically and don't need any of this

use std::ffi::c_void;
use std::sync::OnceLock;
use windows::core::{s, HSTRING, PCSTR};
use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryW};

const DLL: &[u8] = include_bytes!(concat!(env!("OUT_DIR"), "/WebView2Loader.dll"));
const FAIL: i32 = 0x8000_4005_u32 as i32;

fn find(name: PCSTR) -> Option<unsafe extern "system" fn() -> isize> {
    static LIB: OnceLock<isize> = OnceLock::new();
    let lib = *LIB.get_or_init(|| {
        let p = crate::dir().join("WebView2Loader.dll");
        // only load what we shipped, someone could've swapped the file
        if std::fs::read(&p).map_or(true, |b| b != DLL) {
            let _ = std::fs::create_dir_all(crate::dir());
            if std::fs::write(&p, DLL).is_err() {
                return 0;
            }
        }
        unsafe { LoadLibraryW(&HSTRING::from(p.as_os_str())).map_or(0, |m| m.0 as isize) }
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
