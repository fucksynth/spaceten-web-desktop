//! icon, name and version for the exe. we write the object file by hand so nobody has to install rc or windres

#[path = "src/icon.rs"]
mod icon;

use std::path::PathBuf;

fn w16(o: &mut Vec<u8>, v: &[u16]) {
    v.iter().for_each(|v| o.extend(v.to_le_bytes()));
}

fn w32(o: &mut Vec<u8>, v: &[u32]) {
    v.iter().for_each(|v| o.extend(v.to_le_bytes()));
}

/// one picture the way ico wants it: bgra, upside down, plus an empty mask nobody uses
fn dib(n: usize) -> Vec<u8> {
    let px = icon::rgba(n, false);
    let mask = n.div_ceil(32) * 4 * n;
    let mut o = vec![];
    w32(&mut o, &[40, n as u32, 2 * n as u32]);
    w16(&mut o, &[1, 32]);
    w32(&mut o, &[0, (px.len() + mask) as u32, 0, 0, 0, 0]);
    for row in px.chunks(n * 4).rev() {
        row.chunks(4).for_each(|p| o.extend([p[2], p[1], p[0], p[3]]));
    }
    o.resize(o.len() + mask, 0);
    o
}

/// a version info block: length, value length, type, name, value, then kids. microsoft's idea, not mine
fn block(name: &str, value: &[u8], text: bool, kids: &[Vec<u8>]) -> Vec<u8> {
    let pad = |o: &mut Vec<u8>| o.resize(o.len().next_multiple_of(4), 0);
    let mut o = vec![];
    w16(&mut o, &[0, if text { value.len() / 2 } else { value.len() } as u16, text as u16]);
    w16(&mut o, &name.encode_utf16().chain([0]).collect::<Vec<_>>());
    pad(&mut o);
    o.extend(value);
    for k in kids {
        pad(&mut o);
        o.extend(k);
    }
    let n = o.len() as u16;
    o[..2].copy_from_slice(&n.to_le_bytes());
    o
}

/// the version people see, from Cargo.toml. the plain number if there's no label
fn label() -> String {
    let toml = std::fs::read_to_string("Cargo.toml").unwrap_or_default();
    toml.lines().find_map(|l| l.strip_prefix("label = \"")?.strip_suffix('"').map(String::from)).filter(|l| !l.is_empty()).unwrap_or_else(|| env!("CARGO_PKG_VERSION").into())
}

fn version() -> Vec<u8> {
    let v = env!("CARGO_PKG_VERSION");
    let shown = label();
    // "1.0.0-rc.1" and friends: keep the leading digits of each part, missing parts are 0
    let n: Vec<u32> = v.split(['.', '-', '+']).map(|x| x.chars().take_while(char::is_ascii_digit).collect::<String>().parse().unwrap_or(0)).chain([0; 3]).take(3).map(|x: u32| x.min(0xffff)).collect();
    let (hi, lo) = (n[0] << 16 | n[1], n[2] << 16);
    let mut fixed = vec![];
    w32(&mut fixed, &[0xFEEF_04BD, 0x1_0000, hi, lo, hi, lo, 0x3f, 0, 0x4_0004, 1, 0, 0, 0]);
    let s = |k: &str, t: &str| block(k, &t.encode_utf16().chain([0]).flat_map(u16::to_le_bytes).collect::<Vec<_>>(), true, &[]);
    let table = block("040904b0", &[], true, &[
        s("FileDescription", "spaceten web desktop"),
        s("FileVersion", v),
        s("InternalName", "spaceten-web-desktop"),
        s("OriginalFilename", "spaceten-web-desktop.exe"),
        s("ProductName", "spaceten web desktop"),
        s("ProductVersion", &shown),
    ]);
    let lang = block("Translation", &[0x09, 0x04, 0xb0, 0x04], false, &[]);
    block("VS_VERSION_INFO", &fixed, false, &[block("StringFileInfo", &[], true, &[table]), block("VarFileInfo", &[], true, &[lang])])
}

fn object(machine: u16) -> Vec<u8> {
    let sizes = [16usize, 20, 24, 32, 40, 48, 64, 128];
    let mut imgs: Vec<(u8, Vec<u8>)> = sizes.iter().map(|n| (*n as u8, dib(*n))).collect();
    // zero means 256 here, yeah
    imgs.push((0, std::fs::read("docs/icon.png").unwrap()));
    let mut group = vec![];
    w16(&mut group, &[0, 1, imgs.len() as u16]);
    for (i, (n, d)) in imgs.iter().enumerate() {
        group.extend([*n, *n, 0, 0]);
        w16(&mut group, &[1, 32]);
        w32(&mut group, &[d.len() as u32]);
        w16(&mut group, &[i as u16 + 1]);
    }
    // resource type and its entries: 3 is pictures, 14 is the list of them, 16 is version
    let kinds: Vec<(u32, Vec<Vec<u8>>)> = vec![(3, imgs.into_iter().map(|x| x.1).collect()), (14, vec![group]), (16, vec![version()])];

    const SUB: u32 = 0x8000_0000;
    let dir = |o: &mut Vec<u8>, n: usize| {
        w32(o, &[0, 0, 0]);
        w16(o, &[0, n as u16]);
    };
    let n: usize = kinds.iter().map(|k| k.1.len()).sum();
    let names = 16 + kinds.len() * 8;
    let langs = names + kinds.len() * 16 + n * 8;
    let entries = langs + n * 24;
    let mut d = vec![];
    dir(&mut d, kinds.len());
    let mut p = names;
    for (k, items) in &kinds {
        w32(&mut d, &[*k, SUB | p as u32]);
        p += 16 + items.len() * 8;
    }
    let mut at = 0;
    for (_, items) in &kinds {
        dir(&mut d, items.len());
        for i in 0..items.len() {
            w32(&mut d, &[i as u32 + 1, SUB | (langs + at * 24) as u32]);
            at += 1;
        }
    }
    for i in 0..n {
        dir(&mut d, 1);
        w32(&mut d, &[1033, (entries + i * 16) as u32]);
    }
    let (mut data, mut rel) = (vec![], vec![]);
    for b in kinds.iter().flat_map(|k| &k.1) {
        rel.push(d.len() as u32);
        w32(&mut d, &[data.len() as u32, b.len() as u32, 0, 0]);
        data.extend(b);
        data.resize(data.len().next_multiple_of(8), 0);
    }

    let head = 20 + 2 * 40;
    let rel_at = head + d.len();
    let data_at = rel_at + rel.len() * 10;
    let mut o = vec![];
    w16(&mut o, &[machine, 2]);
    w32(&mut o, &[0, (data_at + data.len()) as u32, 2]);
    w16(&mut o, &[0, 0]);
    for (name, len, at, rat, rn) in [(b".rsrc$01", d.len(), head, rel_at, n), (b".rsrc$02", data.len(), data_at, 0, 0)] {
        o.extend(name);
        w32(&mut o, &[0, 0, len as u32, at as u32, rat as u32, 0]);
        w16(&mut o, &[rn as u16, 0]);
        w32(&mut o, &[0x4030_0040]);
    }
    o.extend(d);
    for r in rel {
        w32(&mut o, &[r, 1]);
        // address relative to the image start, every arch numbers it its own way
        w16(&mut o, &[match machine { 0xAA64 => 2, 0x14C => 7, _ => 3 }]);
    }
    o.extend(data);
    for (name, sec) in [(b".rsrc$01", 1u16), (b".rsrc$02", 2)] {
        o.extend(name);
        w32(&mut o, &[0]);
        w16(&mut o, &[sec, 0]);
        o.extend([3, 0]);
    }
    w32(&mut o, &[4]);
    o
}

/// steals WebView2Loader.dll from the webview2-com-sys package, cargo already downloaded it anyway
fn loader(arch: &str) -> Option<PathBuf> {
    let home = std::env::var_os("CARGO_HOME").map(PathBuf::from).or_else(|| Some(PathBuf::from(std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME"))?).join(".cargo")))?;
    // the exact one from Cargo.lock, the registry keeps old and newer versions lying around too
    let lock = std::fs::read_to_string("Cargo.lock").unwrap_or_default();
    let want = lock.split("[[package]]").find(|p| p.contains("name = \"webview2-com-sys\"")).and_then(|p| p.lines().find_map(|l| l.strip_prefix("version = \"")?.strip_suffix('"'))).map(|v| format!("webview2-com-sys-{v}"));
    let dirs = |p: PathBuf| std::fs::read_dir(p).into_iter().flatten().flatten().map(|e| e.path());
    let mut found: Vec<(PathBuf, PathBuf)> = dirs(home.join("registry/src")).flat_map(dirs).filter(|p| p.file_name().is_some_and(|n| n.to_string_lossy().starts_with("webview2-com-sys-0.34."))).map(|p| (p.join(arch).join("WebView2Loader.dll"), p)).filter(|(dll, _)| dll.exists()).collect();
    found.sort();
    let exact = want.and_then(|w| found.iter().position(|(_, p)| p.file_name().is_some_and(|n| n == w.as_str())));
    match exact {
        Some(i) => Some(found.swap_remove(i).0),
        None => found.pop().map(|x| x.0),
    }
}

/// bakes the plugins from extras/ into the exe
fn plugins() -> String {
    let mut list: Vec<(String, String)> = std::fs::read_dir("extras/plugins").unwrap().map(|e| e.unwrap().path()).filter(|p| p.extension().is_some_and(|x| x == "js")).map(|p| (p.file_stem().unwrap().to_string_lossy().into_owned(), std::fs::read_to_string(p).unwrap())).collect();
    list.sort();
    format!("const INSIDE: &[(&str, &str)] = &{list:?};")
}

fn main() {
    ["build.rs", "src/icon.rs", "web/icon.txt", "docs/icon.png", "extras"].iter().for_each(|f| println!("cargo:rerun-if-changed={f}"));
    println!("cargo:rerun-if-env-changed=SPACETEN_SITE");
    println!("cargo:rerun-if-changed=Cargo.toml");
    println!("cargo:rerun-if-changed=Cargo.lock");
    println!("cargo:rustc-env=SPACETEN_LABEL={}", label());
    ["SPACETEN_EXTRAS", "SPACETEN_RELEASES", "SPACETEN_VERSION"].iter().for_each(|v| println!("cargo:rerun-if-env-changed={v}"));
    let var = |k: &str| std::env::var(k).unwrap_or_default();
    let out = PathBuf::from(var("OUT_DIR"));
    // extras.rs includes this on every target, so it goes first
    std::fs::write(out.join("plugins.rs"), plugins()).unwrap();
    if var("CARGO_CFG_TARGET_OS") != "windows" {
        return;
    }
    let (machine, arch) = match var("CARGO_CFG_TARGET_ARCH").as_str() {
        "x86_64" => (0x8664, "x64"),
        "aarch64" => (0xAA64, "arm64"),
        "x86" => (0x14C, "x86"),
        _ => return,
    };
    if var("CARGO_CFG_TARGET_ENV") == "gnu" {
        let dll = loader(arch).expect("WebView2Loader.dll is not in the cargo registry");
        std::fs::copy(dll, out.join("WebView2Loader.dll")).unwrap();
    }
    let p = out.join("app.o");
    std::fs::write(&p, object(machine)).unwrap();
    println!("cargo:rustc-link-arg-bins={}", p.display());
}
