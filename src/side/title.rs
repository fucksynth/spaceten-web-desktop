//! Native caption. The parent owns non-client gestures, Direct2D paints the strip.
use super::*;
use windows::Win32::Graphics::Gdi::ScreenToClient;
use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass};

const HEIGHT: f32 = 40.;
const BUTTON: f32 = 44.;
thread_local! {
    static INSTALLED: Cell<bool> = const { Cell::new(false) };
    static PRESSED: Cell<u32> = const { Cell::new(0) };
    static HOT: Cell<u32> = const { Cell::new(0) };
    static ZOOM: Cell<bool> = const { Cell::new(false) };
}

pub fn height(scale: f64) -> u32 {
    if INSTALLED.get() { (HEIGHT as f64 * scale).round() as u32 } else { 0 }
}

pub(super) unsafe fn install(parent: HWND) {
    if SetWindowSubclass(parent, Some(parent_proc), 1, 0).as_bool() {
        INSTALLED.set(true);
        ZOOM.set(IsZoomed(parent).as_bool());
        let _ = SetWindowPos(parent, None, 0, 0, 0, 0, SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
    }
}

fn hit(x: f32, width: f32) -> u32 {
    let right = width - x;
    if right <= BUTTON { HTCLOSE } else if right <= BUTTON * 2. { HTMAXBUTTON }
    else if right <= BUTTON * 3. { HTMINBUTTON } else { HTCAPTION }
}

fn hot(code: u32) {
    if HOT.replace(code) != code { with(TITLE, |s| s.again()); }
}

// Give navigation clicks to the strip and caption gestures to the top-level HWND.
pub(super) unsafe fn transparent(h: HWND, lp: LPARAM) -> bool {
    let mut p = POINT { x: lp.0 as i16 as i32, y: (lp.0 >> 16) as i16 as i32 };
    let _ = ScreenToClient(h, &mut p);
    with(TITLE, |s| {
        let k = s.size().2;
        (!ZOOM.get() && p.y < (4. * k) as i32) || s.find(p.x as f32 / k, p.y as f32 / k).is_none()
    }).unwrap_or(true)
}

fn button_at(lp: LPARAM) -> u32 {
    let x = lp.0 as i16 as i32;
    let y = (lp.0 >> 16) as i16 as i32;
    match with(TITLE, |s| s.size()) {
        Some((w,h,k)) if x >= 0 && x < w && y >= 0 && y < h => hit(x as f32/k,w as f32/k),
        _ => 0
    }
}

unsafe extern "system" fn parent_proc(h: HWND, m: u32, wp: WPARAM, lp: LPARAM, id: usize, _: usize) -> LRESULT {
    match m {
        WM_NCCALCSIZE if lp.0 != 0 && GetWindowLongPtrW(h, GWL_STYLE) & WS_CAPTION.0 as isize != 0 => {
            // RECT is also the first member of NCCALCSIZE_PARAMS. Keep the system's
            // resize borders, including the invisible margins on a maximized window.
            let rect = lp.0 as *mut RECT;
            let before = *rect;
            DefSubclassProc(h, m, wp, lp);
            let edge = ((*rect).left - before.left).max(0);
            // Even a 1px gap can bring the system caption back on Windows 10.
            (*rect).top = before.top + if IsZoomed(h).as_bool() { edge } else { 0 };
            return LRESULT(0);
        }
        WM_NCHITTEST => {
            let mut p = POINT { x: lp.0 as i16 as i32, y: (lp.0 >> 16) as i16 as i32 };
            let _ = ScreenToClient(h, &mut p);
            if let Some((w, height, k)) = with(TITLE, |s| s.size()) {
                if p.x >= 0 && p.x < w && p.y >= 0 && p.y < height {
                    if !ZOOM.get() && p.y < (4. * k) as i32 {
                        return LRESULT(if p.x < 10 { HTTOPLEFT } else if w - p.x < 10 { HTTOPRIGHT } else { HTTOP } as isize);
                    }
                    return LRESULT(hit(p.x as f32 / k, w as f32 / k) as isize);
                }
            }
        }
        WM_SIZE => {
            if ZOOM.replace(IsZoomed(h).as_bool()) != ZOOM.get() { with(TITLE, |s| s.again()); }
        }
        WM_NCLBUTTONDOWN | WM_NCLBUTTONDBLCLK if matches!(wp.0 as u32, HTMINBUTTON | HTMAXBUTTON | HTCLOSE) => {
            SetCapture(h);
            PRESSED.set(wp.0 as u32);
            return LRESULT(0);
        }
        WM_MOUSEMOVE if PRESSED.get() != 0 => {
            hot(if button_at(lp) == PRESSED.get() { PRESSED.get() } else { 0 });
            return LRESULT(0);
        }
        WM_LBUTTONUP if PRESSED.get() != 0 => {
            let code = PRESSED.replace(0);
            let _ = ReleaseCapture();
            hot(0);
            if button_at(lp) == code {
                let cmd = match code {
                    HTCLOSE => SC_CLOSE,
                    HTMINBUTTON => SC_MINIMIZE,
                    _ if IsZoomed(h).as_bool() => SC_RESTORE,
                    _ => SC_MAXIMIZE,
                };
                let _ = PostMessageW(h, WM_SYSCOMMAND, WPARAM(cmd as usize), LPARAM(0));
            }
            return LRESULT(0);
        }
        WM_CAPTURECHANGED | WM_CANCELMODE => { PRESSED.set(0); hot(0); }
        WM_NCMOUSEMOVE => {
            hot(wp.0 as u32);
            let _ = TrackMouseEvent(&mut TRACKMOUSEEVENT { cbSize: std::mem::size_of::<TRACKMOUSEEVENT>() as u32, dwFlags: TME_NONCLIENT | TME_LEAVE, hwndTrack: h, dwHoverTime: 0 });
        }
        WM_NCMOUSELEAVE => hot(0),
        WM_NCDESTROY => {
            INSTALLED.set(false);
            let _ = RemoveWindowSubclass(h, Some(parent_proc), id);
        }
        _ => {}
    }
    DefSubclassProc(h, m, wp, lp)
}

pub(super) fn draw_title(p: &mut Pen, d: &Data, f: &mut Feel, w: f32, h: f32) {
    let [bg, card, raised, line, text, muted, accent, link] = d.colors;
    let classic = d.skin == "icq";
    let original = d.skin == "original";
    let (base, fg, dim, mark) = if original {
        ([0.085,0.255,0.57], [1.;3], [0.83,0.9,1.], [1.;3])
    } else { (mix(bg,card,0.36), text, muted, link) };
    p.fill(r(0.,0.,w,h),base);
    if classic {
        for y in 0..h.ceil() as i32 {
            p.fill(r(0.,y as f32,w,1.),mix(card,raised,y as f32/h));
        }
    }
    p.fill(r(0.,h-1.,w,1.),if original { base } else { line });
    let y = h/2.;
    let branded = w >= 650.;
    let home = if branded { 125. } else { 40. };
    let radius = if classic { 3. } else if original { 0. } else { 7. };
    let over = mix(base,fg,0.11);
    let brand = r(6.,y-15.,home-8.,30.);
    p.round_a(brand,radius,over,f.hot(Item::Nav(0)));
    static LOGO: std::sync::Mutex<Option<([u8;4], Pic)>> = std::sync::Mutex::new(None);
    let bg = crate::icon::accent(accent);
    let mut logo = LOGO.lock().unwrap_or_else(|e| e.into_inner());
    if !matches!(logo.as_ref(), Some((color,_)) if *color == bg) {
        let mut px = crate::icon::themed(32, false, bg);
        for pixel in px.chunks_exact_mut(4) { pixel.swap(0,2); }
        *logo = Some((bg, Pic { n: 32, px }));
    }
    p.pic(logo.as_ref().map(|(_,pic)| pic),NAV[0].0,r(11.,y-11.,22.,22.),accent,fg,3.);
    drop(logo);
    if branded { p.text("SpaceTen",r(41.,0.,82.,h),1,fg,LEFT); }
    p.spot(brand,Item::Nav(0),tr!("домой","home"));
    for (n,(i,icon,tip,enabled)) in [
        (Item::Back,BACK,tr!("назад","back"),d.back),
        (Item::Forth,FORTH,tr!("вперёд","forward"),d.forth),
        (Item::Again,AGAIN,tr!("обновить","reload"),true)
    ].into_iter().enumerate() {
        let x = home + n as f32 * 31.;
        let b = r(x,y-14.,29.,28.);
        if enabled {
            p.round_a(b,radius,over,f.hot(i));
            p.spot(b,i,tip);
        }
        p.icon(icon,x+5.5,y-9.,if enabled { fg } else { mix(base,fg,0.3) },false);
    }
    let end = w - BUTTON*3.;
    let wide = w >= 550. && (w >= 780. || d.pages.names.len() < 2);
    let sw = if wide { (w*0.24).clamp(125.,280.) } else { 30. };
    let sx = end - 69. - sw;
    let bell = r(end - 65., y-14., 30., 28.);
    p.round_a(bell,radius,over,f.hot(Item::Activity));
    p.icon(NAV[2].0, bell.left + 6., y-9., fg, false);
    if d.other > 0 {
        p.round(r(bell.right-10.,y-10.,7.,7.),3.5,[0.94,0.31,0.14]);
    }
    p.spot(bell,Item::Activity,tr!("окно активности","activity window"));
    let field = r(sx,y-13.,sw,26.);
    p.round(field,radius,if original { mix(base,fg,0.15) } else { card });
    p.ring(field,radius,mix(if original { dim } else { line },mark,f.hot(Item::Search)),0.85);
    p.icon(FIND,sx+6.,y-9.,dim,false);
    if wide {
        p.text(tr!("поиск","search"),r(sx+30.,0.,sw-85.,h),0,dim,LEFT);
        p.text("Ctrl+K",r(sx+sw-54.,0.,45.,h),2,dim,RIGHT);
    }
    p.spot(field,Item::Search,tr!("поиск (ctrl+k)","search (ctrl+k)"));
    let start = home + 105.;
    // Leave room to grab the window between the last tab and search.
    let room = sx - start - 34.;
    let pages = &d.pages;
    let count = pages.names.len();
    let mut plus = start;
    if count > 1 && room >= 120. {
        let overflow = count as f32 * 112. > room - 30.;
        let space = room - if overflow { 58. } else { 30. };
        let shown = ((space / 112.) as usize).max(1).min(count);
        let width = (space / shown as f32).min(178.);
        let first = pages.active.saturating_sub(shown/2).min(count-shown);
        for n in first..first+shown {
            let item = Item::Page(n);
            let close = Item::ClosePage(n);
            let active = n == pages.active;
            let name = &pages.names[n];
            let b = r(plus,y-14.,width-3.,28.);
            if active {
                p.round(b,radius,if original { mix(base,fg,0.19) } else { card });
                p.fill(r(plus+7.,y+12.,width-17.,2.),mark);
            } else {
                p.round_a(b,radius,over,f.hot(item).max(f.hot(close)));
            }
            p.text(name,r(plus+8.,0.,width-38.,h),if active { 1 } else { 0 },if active { fg } else { dim },LEFT);
            p.spot(b,item,name.clone());
            let x = plus+width-27.;
            let c = r(x,y-10.,20.,20.);
            p.round_a(c,radius,over,f.hot(close));
            p.icon(CLOSE_ICON,x+1.,y-9.,dim,false);
            p.spot(c,close,tr!("закрыть вкладку","close tab"));
            plus += width;
        }
        if overflow {
            let item = Item::PageList;
            let b = r(plus,y-13.,26.,26.);
            p.round_a(b,radius,over,f.hot(item));
            for x in [7.,13.,19.] { p.round(r(plus+x-1.5,y-1.5,3.,3.),1.5,dim); }
            p.spot(b,item,tr!("другие вкладки","more tabs"));
            plus += 28.;
        }
    } else if room > 75. {
        let title = if d.settings { tr!("настройки","settings") }
        else if let Some(i) = d.section() { if win::en() { NAV[i].2 } else { NAV[i].1 } }
        else { match d.at.split(['?','#']).next().unwrap_or("") {
            "/login" => tr!("вход","sign in"), "/friends" => tr!("друзья","friends"),
            "/search" => tr!("поиск","search"), "/settings" => tr!("настройки","settings"),
            _ => "SpaceTen"
        }};
        let title = pages.names.get(pages.active).map(String::as_str).filter(|s| !s.is_empty()).unwrap_or(title);
        let width = (room - 32.).min(172.);
        p.text(title,r(start,0.,width,h),1,dim,LEFT);
        plus += width + 3.;
    }
    if room >= 30. {
        let b = r(plus,y-13.,26.,26.);
        p.round_a(b,radius,over,f.hot(Item::NewPage));
        p.fill(r(plus+7.,y-0.8,12.,1.6),fg);
        p.fill(r(plus+12.2,y-6.,1.6,12.),fg);
        p.spot(b,Item::NewPage,tr!("новая вкладка","new tab"));
    }
    let status = match d.connected { Some(true)=>[0.15,0.72,0.35],Some(false)=>[0.96,0.32,0.21],None=>[0.95,0.65,0.14] };
    p.round(r(end-23.,y-4.,8.,8.),4.,status);
    p.ring(r(end-23.,y-4.,8.,8.),4.,fg,0.28);
    if d.settings {
        p.round_a(r(0.,0.,end,h),0.,[0.;3],0.62);
        p.hits.clear();
    }
    for (n,code) in [HTMINBUTTON,HTMAXBUTTON,HTCLOSE].into_iter().enumerate() {
        let x = end + BUTTON*n as f32;
        let active = HOT.get()==code;
        let b = r(x,0.,BUTTON,h-1.);
        if active { p.fill(b, if code==HTCLOSE { [0.8,0.12,0.14] } else { over }); }
        let c = if active && code==HTCLOSE { [1.;3] } else { fg };
        let x = x + BUTTON/2.;
        match code {
            HTMINBUTTON => p.fill(r(x-5.,y,10.,1.),c),
            HTMAXBUTTON if ZOOM.get() => {
                p.ring(r(x-3.,y-6.,9.,9.),0.,c,1.);
                let front = r(x-6.,y-3.,9.,9.);
                p.fill(front,if active { over } else { base });
                p.ring(front,0.,c,1.);
            }
            HTMAXBUTTON => p.ring(r(x-5.,y-5.,10.,10.),0.,c,1.),
            _ => p.icon(CLOSE_ICON,x-9.,y-9.,c,false),
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_maximized_windows_keep_a_top_inset() {
        use windows::Win32::Graphics::Gdi::ClientToScreen;

        unsafe fn edges(h: HWND) -> [i32; 4] {
            let (mut window, mut client, mut origin) = (RECT::default(), RECT::default(), POINT::default());
            GetWindowRect(h, &mut window).unwrap();
            GetClientRect(h, &mut client).unwrap();
            assert!(ClientToScreen(h, &mut origin).as_bool());
            [origin.x - window.left, origin.y - window.top,
             window.right - origin.x - client.right, window.bottom - origin.y - client.bottom]
        }

        // Exercise the real frame change on a hidden window, without starting the client.
        for zoomed in [false, true] {
            unsafe {
                let style = if zoomed { WS_OVERLAPPEDWINDOW | WS_MAXIMIZE } else { WS_OVERLAPPEDWINDOW };
                let h = CreateWindowExW(Default::default(), w!("STATIC"), None, style,
                    50, 80, 800, 600, None, None, None, None).unwrap();
                let [left, _, right, bottom] = edges(h);
                install(h);
                let custom = edges(h);
                let maximized = IsZoomed(h).as_bool();
                DestroyWindow(h).unwrap();
                assert_eq!(maximized, zoomed);
                assert_eq!(custom, [left, if zoomed { left } else { 0 }, right, bottom]);
            }
        }
    }

    #[test]
    fn caption_targets() {
        for width in [380.,650.,1180.] {
            assert_eq!(hit(width - 22.,width), HTCLOSE);
            assert_eq!(hit(width - 66.,width), HTMAXBUTTON);
            assert_eq!(hit(width - 110.,width), HTMINBUTTON);
            assert_eq!(hit(width - 140.,width), HTCAPTION);
        }
    }
}

pub(super) const CLOSE_ICON: &str = "M4 4L14 14M14 4L4 14";
