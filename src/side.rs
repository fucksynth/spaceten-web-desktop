//! the panel on the left: sections, who wrote, the player, you. drawn by hand with direct2d, the web engine has nothing to do with it,
//! so it's there even when the site is down

use crate::media::Track;
use crate::pic::Pic;
use crate::{tell, win, Msg, ID, TEST};
use std::cell::{Cell, RefCell};
use std::collections::HashMap;
use std::time::Instant;
use windows::core::{w, Interface, Result, HSTRING, PCWSTR, PWSTR};
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Direct2D::Common::*;
use windows::Win32::Graphics::Direct2D::*;
use windows::Win32::Graphics::DirectWrite::*;
use windows::Win32::Graphics::Dxgi::Common::DXGI_FORMAT_B8G8R8A8_UNORM;
use windows::Win32::Graphics::Gdi::{BeginPaint, EndPaint, InvalidateRect, HDC, PAINTSTRUCT};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Controls::*;
use windows::Win32::UI::HiDpi::GetDpiForWindow;
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::WindowsAndMessaging::*;

pub const WIDE: f32 = 220.0;
pub const SLIM: f32 = 56.0;
/// the card that slides out of the cover when the panel is slim
const CARD: (f32, f32) = (220.0, 102.0);

/// what you clicked
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Item {
    News,
    Search,
    Nav(usize),
    More,
    Cover,
    Prev,
    Play,
    Next,
    Seek,
    Me,
    Gear,
    /// the next account
    Swap,
    /// the page: back, forward, again
    Back,
    Forth,
    Again,
    /// a friend who's online, by place in the row
    Friend(usize),
}

/// what the app should do about it
#[derive(Debug)]
pub enum Act {
    Go(String),
    Search,
    Settings,
    More,
    Toggle,
    Next,
    Prev,
    Seek(f64),
    Swap,
    Back,
    Forth,
    Again,
    /// tab went past the last item, the page is next
    Leave,
}

/// section: icon, russian, english, address. the first four are always there, the rest hide under "more"
const NAV: [(&str, &str, &str, &str); 9] = [
    ("M3 8.2 9 3.3l6 4.9V14a1.5 1.5 0 0 1-1.5 1.5H11v-4H7v4H4.5A1.5 1.5 0 0 1 3 14z", "домой", "home", "/home"),
    ("M4.5 3h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8.7L5.2 15.6V13h-.7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z", "сообщения", "messages", "/messenger"),
    ("M9 2.8a4.3 4.3 0 0 1 4.3 4.3v3.4l1.4 2.3H3.3l1.4-2.3V7.1A4.3 4.3 0 0 1 9 2.8zM7.3 15.1a1.9 1.9 0 0 0 3.4 0", "активность", "activity", "/activity"),
    ("M7 8.4a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2zM2.4 15.2a4.6 4.6 0 0 1 9.2 0M12.2 3.4a2.5 2.5 0 0 1 0 4.8M13.6 10.5a4.4 4.4 0 0 1 2.2 4.7", "люди", "people", "/browse"),
    ("M11.6 3.9a1.7 1.7 0 0 1 2.4 0l.1.1a1.7 1.7 0 0 1 0 2.4L6.4 14.1H3.9v-2.5zM10.1 5.4l2.5 2.5", "блог", "blog", "/blog"),
    ("M3.2 7.1h2.4l6.9-3.5v10.8l-6.9-3.5H3.2a.9.9 0 0 1-.9-.9V8a.9.9 0 0 1 .9-.9zM5.6 10.9l1 3.6M14.9 7.4v3.2", "бюллетени", "bulletins", "/bulletins"),
    ("M6.8 5h8.2M6.8 9h8.2M6.8 13h5.4M3.2 5h.01M3.2 9h.01M3.2 13h.01", "форум", "forum", "/forum"),
    ("M4.6 3h8.8A1.6 1.6 0 0 1 15 4.6v8.8a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 13.4V4.6A1.6 1.6 0 0 1 4.6 3zM3 7h12M7.4 7v8", "лейауты", "layouts", "/layouts"),
    ("M9 2.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L9 12.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z", "избранное", "favs", "/favs"),
];
const MAIN: usize = 4;
const DOWN: &str = "M5 7l4 4 4-4";
const UP: &str = "M5 11l4-4 4 4";
const FIND: &str = "M8 13A5 5 0 1 0 8 3a5 5 0 0 0 0 10zM11.7 11.7 15.5 15.5";
const GEAR: &str = "M3 5.5h6M13 5.5h2M3 12.5h2M9 12.5h6M11 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM7 10.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4z";
const FACE: &str = "M9 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 15.5a5.5 4 0 0 1 11 0";
const NOTE: &str = "M6.5 13.5V4.5l7-1.5v9M6.5 13.5a2 1.6 0 1 1-4 0 2 1.6 0 0 1 4 0zM13.5 12a2 1.6 0 1 1-4 0 2 1.6 0 0 1 4 0z";
const PREV: &str = "M2 2h2v10H2zM12 2v10L5 7z";
const NEXT: &str = "M10 2h2v10h-2zM2 2v10l7-5z";
const PLAY: &str = "M3 1.5v11L12 7z";
const PAUSE: &str = "M3 2h3v10H3zM8 2h3v10H8z";
const SWAP: &str = "M3.5 6h11M12 3.5 14.5 6 12 8.5M14.5 12h-11M6 9.5 3.5 12 6 14.5";
const BACK: &str = "M8 4 3 9l5 5M3.5 9H15";
const FORTH: &str = "M10 4l5 5-5 5M14.5 9H3";
const AGAIN: &str = "M14.6 9.6A5.6 5.6 0 1 1 13 5.2M13.6 2.4v3.3h-3.3";

pub type Rgb = [f32; 3];

/// "#rrggbb" or black. "#rgb" and "#rrggbbaa" from other people's styles work too, alpha is dropped
pub fn rgb(s: &str) -> Rgb {
    let h = s.trim().get(1..).unwrap_or("");
    let h: String = match h.len() {
        3 | 4 => h.chars().take(3).flat_map(|c| [c, c]).collect(),
        _ => h.get(..6).unwrap_or(h).into(),
    };
    let n = u32::from_str_radix(&h, 16).unwrap_or(0);
    [n >> 16, n >> 8, n].map(|v| (v & 255) as f32 / 255.0)
}

fn mix(a: Rgb, b: Rgb, k: f32) -> Rgb {
    [0, 1, 2].map(|i| a[i] + (b[i] - a[i]) * k)
}

fn lum(c: Rgb) -> f32 {
    let [r, g, b] = c.map(|v| if v <= 0.04045 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) });
    r * 0.2126 + g * 0.7152 + b * 0.0722
}

fn contrast(a: Rgb, b: Rgb) -> f32 {
    let (a, b) = (lum(a), lum(b));
    (a.max(b) + 0.05) / (a.min(b) + 0.05)
}

#[derive(Clone)]
pub struct Person {
    pub name: String,
    pub path: String,
    pub pic: Option<Pic>,
}

/// everything the panel knows
pub struct Data {
    /// theme colors: bg, card, raised, line, text, muted, accent, link
    pub colors: [Rgb; 8],
    /// the "who wrote" row on top
    pub news: bool,
    /// paint the player with the cover's color
    pub tint: bool,
    pub more: bool,
    pub settings: bool,
    pub at: String,
    pub messages: u64,
    pub other: u64,
    pub who: Vec<Person>,
    /// how many chats have something new, could be more than we have faces for
    pub chats: u64,
    pub me: Option<Person>,
    pub mood: String,
    pub track: Option<Track>,
    /// there's more than one account: who's next, and do they have something new
    pub next: Option<(String, bool)>,
    /// is there a page to go back to, or forward
    pub back: bool,
    pub forth: bool,
    /// friends online: a few faces and how many there are in all
    pub online: Vec<Person>,
    pub online_n: u64,
}

impl Default for Data {
    fn default() -> Self {
        Data { colors: [[0.0; 3]; 8], news: true, tint: true, more: false, settings: false, at: String::new(), messages: 0, other: 0, who: vec![], chats: 0, me: None, mood: String::new(), track: None, next: None, back: false, forth: false, online: vec![], online_n: 0 }
    }
}

impl Data {
    fn bg(&self) -> Rgb {
        self.colors[0]
    }

    fn dark(&self) -> bool {
        lum(self.bg()) < 0.2
    }

    /// the cover's color, or just the theme's one
    fn tone(&self) -> Rgb {
        let cover = self.track.as_ref().filter(|_| self.tint).and_then(|t| t.color);
        cover.map_or(self.colors[6], |c| c.map(|v| v as f32 / 255.0))
    }

    /// which section is open
    fn section(&self) -> Option<usize> {
        let at = self.at.split(['?', '#']).next().unwrap_or("");
        if self.settings {
            return None;
        }
        NAV.iter().position(|n| at == n.3 || at.strip_prefix(n.3).is_some_and(|r| r.starts_with('/'))).or((at == "/").then_some(0))
    }

    fn count(&self, i: usize) -> u64 {
        match i {
            1 => self.messages,
            2 => self.other,
            _ => 0,
        }
    }

    fn wrote(&self) -> (String, String) {
        let names: Vec<&str> = self.who.iter().map(|p| p.name.as_str()).collect();
        // the count can lag behind the faces, and one face can stand for several chats
        let all = self.chats.max(names.len() as u64);
        let rest = all.saturating_sub(names.len().min(2) as u64);
        let who = match names[..] {
            [] => String::new(),
            [a] if rest == 0 => a.into(),
            [a] => format!("{a} {} {rest}", tr!("и ещё", "and")),
            [a, b, ..] if rest == 0 => format!("{a} {} {b}", tr!("и", "and")),
            [a, b, ..] => format!("{a}, {b} {} {rest}", tr!("и ещё", "and")),
        };
        (who, if all > 1 { tr!("написали тебе", "wrote to you") } else { tr!("новое сообщение", "new message") }.into())
    }
}

fn clock(s: f64) -> String {
    let s = s.max(0.0) as u64;
    if s >= 3600 { format!("{}:{:02}:{:02}", s / 3600, s / 60 % 60, s % 60) } else { format!("{}:{:02}", s / 60, s % 60) }
}

fn r(x: f32, y: f32, w: f32, h: f32) -> D2D_RECT_F {
    D2D_RECT_F { left: x, top: y, right: x + w, bottom: y + h }
}

fn p(x: f32, y: f32) -> D2D_POINT_2F {
    D2D_POINT_2F { x, y }
}

/// svg path to a list of letters and numbers
fn words(d: &str) -> Vec<String> {
    let mut words: Vec<String> = vec![];
    let mut num = false;
    for c in d.chars() {
        if c.is_ascii_alphabetic() {
            words.push(c.into());
            num = false;
        } else if c == ' ' {
            num = false;
        } else {
            // ".4.4" is two numbers, and so is "1-2"
            if !num || c == '-' || (c == '.' && words.last().is_some_and(|w| w.contains('.'))) {
                words.push(String::new());
            }
            words.last_mut().unwrap().push(c);
            num = true;
        }
    }
    words
}

/// svg path to a direct2d shape. knows only what our icons use
fn shape(f: &ID2D1Factory, d: &str) -> Result<ID2D1PathGeometry> {
    let words = words(d);
    unsafe {
        let g = f.CreatePathGeometry()?;
        let s = g.Open()?;
        let (mut i, mut cmd, mut open) = (0, ' ', false);
        let (mut x, mut y, mut sx, mut sy) = (0f32, 0f32, 0f32, 0f32);
        while i < words.len() {
            if words[i].as_bytes()[0].is_ascii_alphabetic() {
                cmd = words[i].as_bytes()[0] as char;
                i += 1;
            } else if cmd == 'M' {
                cmd = 'L';
            }
            let mut n = || {
                i += 1;
                words.get(i - 1).and_then(|w| w.parse::<f32>().ok()).unwrap_or(0.0)
            };
            let (ox, oy) = if cmd.is_ascii_lowercase() { (x, y) } else { (0.0, 0.0) };
            match cmd.to_ascii_uppercase() {
                'M' => {
                    if open {
                        s.EndFigure(D2D1_FIGURE_END_OPEN);
                    }
                    (x, y) = (ox + n(), oy + n());
                    (sx, sy, open) = (x, y, true);
                    s.BeginFigure(p(x, y), D2D1_FIGURE_BEGIN_FILLED);
                    continue;
                }
                'L' => (x, y) = (ox + n(), oy + n()),
                'H' => x = ox + n(),
                'V' => y = oy + n(),
                'A' => {
                    let (rx, ry, turn, big, sweep) = (n(), n(), n(), n(), n());
                    (x, y) = (ox + n(), oy + n());
                    s.AddArc(&D2D1_ARC_SEGMENT {
                        point: p(x, y),
                        size: D2D_SIZE_F { width: rx, height: ry },
                        rotationAngle: turn,
                        sweepDirection: if sweep > 0.0 { D2D1_SWEEP_DIRECTION_CLOCKWISE } else { D2D1_SWEEP_DIRECTION_COUNTER_CLOCKWISE },
                        arcSize: if big > 0.0 { D2D1_ARC_SIZE_LARGE } else { D2D1_ARC_SIZE_SMALL },
                    });
                    continue;
                }
                _ => {
                    if open {
                        s.EndFigure(D2D1_FIGURE_END_CLOSED);
                    }
                    (x, y, open) = (sx, sy, false);
                    continue;
                }
            }
            s.AddLine(p(x, y));
        }
        if open {
            s.EndFigure(D2D1_FIGURE_END_OPEN);
        }
        s.Close()?;
        Ok(g)
    }
}

/// things that don't depend on the window
struct Tools {
    d2d: ID2D1Factory,
    /// normal, bold, small, small bold for the counters
    fonts: [IDWriteTextFormat; 4],
    stroke: ID2D1StrokeStyle,
    shapes: HashMap<&'static str, ID2D1PathGeometry>,
}

impl Tools {
    fn new() -> Result<Tools> {
        unsafe {
            let d2d: ID2D1Factory = D2D1CreateFactory(D2D1_FACTORY_TYPE_SINGLE_THREADED, None)?;
            let dw: IDWriteFactory = DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED)?;
            let font = |weight, size| -> Result<IDWriteTextFormat> {
                // same font the site uses, so the two look like one thing
                let f = dw.CreateTextFormat(w!("Verdana"), None, weight, DWRITE_FONT_STYLE_NORMAL, DWRITE_FONT_STRETCH_NORMAL, size, w!(""))?;
                f.SetWordWrapping(DWRITE_WORD_WRAPPING_NO_WRAP)?;
                f.SetParagraphAlignment(DWRITE_PARAGRAPH_ALIGNMENT_CENTER)?;
                let dots = dw.CreateEllipsisTrimmingSign(&f)?;
                f.SetTrimming(&DWRITE_TRIMMING { granularity: DWRITE_TRIMMING_GRANULARITY_CHARACTER, delimiter: 0, delimiterCount: 0 }, &dots)?;
                Ok(f)
            };
            let fonts = [font(DWRITE_FONT_WEIGHT_NORMAL, 12.0)?, font(DWRITE_FONT_WEIGHT_BOLD, 12.0)?, font(DWRITE_FONT_WEIGHT_NORMAL, 11.0)?, font(DWRITE_FONT_WEIGHT_BOLD, 10.5)?];
            let round = D2D1_STROKE_STYLE_PROPERTIES { startCap: D2D1_CAP_STYLE_ROUND, endCap: D2D1_CAP_STYLE_ROUND, dashCap: D2D1_CAP_STYLE_ROUND, lineJoin: D2D1_LINE_JOIN_ROUND, miterLimit: 10.0, dashStyle: D2D1_DASH_STYLE_SOLID, dashOffset: 0.0 };
            let stroke = d2d.CreateStrokeStyle(&round, None)?;
            let mut shapes = HashMap::new();
            for d in NAV.iter().map(|n| n.0).chain([DOWN, UP, FIND, GEAR, FACE, NOTE, PREV, NEXT, PLAY, PAUSE, SWAP, BACK, FORTH, AGAIN]) {
                shapes.insert(d, shape(&d2d, d)?);
            }
            Ok(Tools { d2d, fonts, stroke, shapes })
        }
    }
}

/// where the mouse is and what moves
#[derive(Default)]
struct Feel {
    hover: Option<Item>,
    since: Option<Instant>,
    /// what the mouse just left, it fades out instead of going dark at once
    left: Option<(Item, Instant)>,
    down: Option<Item>,
    /// picked with the keyboard
    key: Option<Item>,
    /// dragging the slider, 0 to 1
    drag: Option<f32>,
    scroll: f32,
    /// the last color of the player, to slide from it to the new one
    tone: Option<(Rgb, Rgb, Instant)>,
    /// the mouse is somewhere over this window
    inside: bool,
}

impl Feel {
    /// how lit up a thing is, 0 to 1
    fn hot(&self, i: Item) -> f32 {
        if self.hover == Some(i) {
            self.since.map_or(1.0, |t| ease(t.elapsed().as_secs_f32() / 0.14))
        } else if self.key == Some(i) {
            1.0
        } else if let Some((_, t)) = self.left.filter(|l| l.0 == i) {
            1.0 - ease(t.elapsed().as_secs_f32() / 0.14)
        } else {
            0.0
        }
    }
}

type Hits = Vec<(D2D_RECT_F, Item, String)>;

/// one frame. draws and remembers what's where, so clicks land on what you see
struct Pen<'a> {
    t: &'a ID2D1RenderTarget,
    tools: &'a Tools,
    brush: ID2D1SolidColorBrush,
    hits: Hits,
}

const LEFT: DWRITE_TEXT_ALIGNMENT = DWRITE_TEXT_ALIGNMENT_LEADING;
const RIGHT: DWRITE_TEXT_ALIGNMENT = DWRITE_TEXT_ALIGNMENT_TRAILING;
const CENTER: DWRITE_TEXT_ALIGNMENT = DWRITE_TEXT_ALIGNMENT_CENTER;

impl Pen<'_> {
    fn ink(&self, c: Rgb) -> &ID2D1SolidColorBrush {
        self.ink_a(c, 1.0)
    }

    fn ink_a(&self, c: Rgb, a: f32) -> &ID2D1SolidColorBrush {
        unsafe { self.brush.SetColor(&D2D1_COLOR_F { r: c[0], g: c[1], b: c[2], a }) };
        &self.brush
    }

    /// a box with soft corners
    fn round(&self, b: D2D_RECT_F, rad: f32, c: Rgb) {
        self.round_a(b, rad, c, 1.0);
    }

    fn round_a(&self, b: D2D_RECT_F, rad: f32, c: Rgb, a: f32) {
        unsafe { self.t.FillRoundedRectangle(&D2D1_ROUNDED_RECT { rect: b, radiusX: rad, radiusY: rad }, self.ink_a(c, a)) };
    }

    /// just the outline, half a pixel in so it stays sharp
    fn ring(&self, b: D2D_RECT_F, rad: f32, c: Rgb, a: f32) {
        let b = D2D_RECT_F { left: b.left + 0.5, top: b.top + 0.5, right: b.right - 0.5, bottom: b.bottom - 0.5 };
        unsafe { self.t.DrawRoundedRectangle(&D2D1_ROUNDED_RECT { rect: b, radiusX: rad, radiusY: rad }, self.ink_a(c, a), 1.0, None) };
    }

    /// a soft shadow under a card: a few see-through layers, each a bit bigger
    fn shadow(&self, b: D2D_RECT_F, rad: f32, dark: bool) {
        let a = if dark { 0.16 } else { 0.05 };
        for i in 1..=4 {
            let g = i as f32 * 1.5;
            self.round_a(D2D_RECT_F { left: b.left - g, top: b.top - g + 2.0, right: b.right + g, bottom: b.bottom + g + 2.0 }, rad + g, [0.0; 3], a / i as f32);
        }
    }

    /// a number in a little pill
    fn badge(&self, n: &str, right: f32, mid: f32, back: Rgb, c: Rgb) {
        let w = 10.0 + n.chars().count() as f32 * 7.0;
        let b = r(right - w, mid - 9.0, w, 18.0);
        self.round(b, 9.0, back);
        self.text(n, D2D_RECT_F { top: b.top - 0.5, ..b }, 3, c, CENTER);
    }

    fn fill(&self, b: D2D_RECT_F, c: Rgb) {
        unsafe { self.t.FillRectangle(&b, self.ink(c)) };
    }

    fn text(&self, s: &str, b: D2D_RECT_F, font: usize, c: Rgb, side: DWRITE_TEXT_ALIGNMENT) {
        let s: Vec<u16> = s.encode_utf16().collect();
        let f = &self.tools.fonts[font];
        unsafe {
            let _ = f.SetTextAlignment(side);
            self.t.DrawText(&s, f, &b, self.ink(c), D2D1_DRAW_TEXT_OPTIONS_CLIP | D2D1_DRAW_TEXT_OPTIONS_ENABLE_COLOR_FONT, DWRITE_MEASURING_MODE_NATURAL);
        }
    }

    /// the line icon over a soft fill of the same color, for whatever is open right now
    fn duo(&self, d: &str, x: f32, y: f32, c: Rgb) {
        let Some(g) = self.tools.shapes.get(d) else { return };
        unsafe {
            let mut m = windows::Foundation::Numerics::Matrix3x2::identity();
            (m.M31, m.M32) = (x, y);
            self.t.SetTransform(&m);
            self.t.FillGeometry(g, self.ink_a(c, 0.22), None);
            self.t.SetTransform(&windows::Foundation::Numerics::Matrix3x2::identity());
        }
        self.icon(d, x, y, c, false);
    }

    fn icon(&self, d: &str, x: f32, y: f32, c: Rgb, solid: bool) {
        let Some(g) = self.tools.shapes.get(d) else { return };
        unsafe {
            let mut m = windows::Foundation::Numerics::Matrix3x2::identity();
            (m.M31, m.M32) = (x, y);
            self.t.SetTransform(&m);
            if solid {
                self.t.FillGeometry(g, self.ink(c), None);
            } else {
                self.t.DrawGeometry(g, self.ink(c), 1.6, &self.tools.stroke);
            }
            self.t.SetTransform(&windows::Foundation::Numerics::Matrix3x2::identity());
        }
    }

    /// a picture with soft corners. half the size makes a circle
    fn pic(&self, pic: Option<&Pic>, none: &str, b: D2D_RECT_F, back: Rgb, c: Rgb, rad: f32) {
        let paint = pic.and_then(|p| unsafe {
            let f = D2D1_BITMAP_PROPERTIES { pixelFormat: D2D1_PIXEL_FORMAT { format: DXGI_FORMAT_B8G8R8A8_UNORM, alphaMode: D2D1_ALPHA_MODE_PREMULTIPLIED }, dpiX: 96.0, dpiY: 96.0 };
            let i = self.t.CreateBitmap(D2D_SIZE_U { width: p.n, height: p.n }, Some(p.px.as_ptr() as _), p.n * 4, &f).ok()?;
            let props = D2D1_BITMAP_BRUSH_PROPERTIES { extendModeX: D2D1_EXTEND_MODE_CLAMP, extendModeY: D2D1_EXTEND_MODE_CLAMP, interpolationMode: D2D1_BITMAP_INTERPOLATION_MODE_LINEAR };
            let brush = self.t.CreateBitmapBrush(&i, Some(&props), None).ok()?;
            let mut m = windows::Foundation::Numerics::Matrix3x2::identity();
            (m.M11, m.M22, m.M31, m.M32) = ((b.right - b.left) / p.n as f32, (b.bottom - b.top) / p.n as f32, b.left, b.top);
            brush.SetTransform(&m);
            Some(brush)
        });
        self.round(b, rad, back);
        match paint {
            Some(brush) => unsafe { self.t.FillRoundedRectangle(&D2D1_ROUNDED_RECT { rect: b, radiusX: rad, radiusY: rad }, &brush) },
            None => self.icon(none, (b.left + b.right) / 2.0 - 9.0, (b.top + b.bottom) / 2.0 - 9.0, c, false),
        }
    }

    fn spot(&mut self, b: D2D_RECT_F, i: Item, tip: impl Into<String>) {
        self.hits.push((b, i, tip.into()));
    }
}

fn ease(k: f32) -> f32 {
    1.0 - (1.0 - k.clamp(0.0, 1.0)).powi(3)
}

/// the player's colors: background, edge, slider
fn shade(d: &Data, f: &mut Feel) -> [Rgb; 3] {
    let (bg, text) = (d.bg(), d.colors[4]);
    let to = d.tone();
    let (a, b, t) = *f.tone.get_or_insert((to, to, Instant::now()));
    let now = mix(a, b, ease(t.elapsed().as_secs_f32() / 0.35));
    if b != to {
        f.tone = Some((now, to, Instant::now()));
    }
    let (low, edge) = if d.track.is_some() { (mix(bg, now, if d.dark() { 0.17 } else { 0.22 }), mix(bg, now, if d.dark() { 0.38 } else { 0.46 })) } else { (bg, d.colors[2]) };
    // whatever the cover is, you should still see the slider
    let mut bar = now;
    for _ in 0..12 {
        if contrast(bar, low) >= 3.0 {
            break;
        }
        bar = mix(bar, text, 0.15);
    }
    [low, edge, bar]
}

fn button(pen: &mut Pen, d: &Data, f: &Feel, [low, edge, _]: [Rgb; 3], i: Item, at: (f32, f32)) {
    let Some(t) = &d.track else { return };
    let (x, y) = at;
    let (icon, tip, on) = match i {
        Item::Prev => (PREV, tr!("назад", "previous"), t.prev),
        Item::Next => (NEXT, tr!("вперёд", "next"), t.next),
        _ if t.playing => (PAUSE, tr!("пауза", "pause"), true),
        _ => (PLAY, tr!("играть", "play"), true),
    };
    if on {
        // play is the main one, it always sits on its own round spot
        let base = if i == Item::Play { 0.55 } else { 0.0 };
        pen.round(r(x, y, 26.0, 26.0), 13.0, mix(low, edge, (base + f.hot(i)).min(1.0)));
        pen.spot(r(x, y, 26.0, 26.0), i, tip);
    }
    pen.icon(icon, x + 6.0, y + 6.0, mix(low, d.colors[4], if on { 1.0 } else { 0.35 }), true);
}

/// the slider, the time and the three buttons. `x` is where the slider starts, it ends as far from the right
fn controls(pen: &mut Pen, d: &Data, f: &Feel, c: [Rgb; 3], y: f32, w: f32, x: f32) {
    let Some(t) = &d.track else { return };
    let ([_, edge, bar], text) = (c, d.colors[4]);
    let at = f.drag.map_or(t.now(), |k| k as f64 * t.len);
    let long = w - 2.0 * x;
    if t.len > 0.0 {
        let k = (at / t.len) as f32 * long;
        pen.round(r(x, y, long, 4.0), 2.0, edge);
        pen.round(r(x, y, k.max(4.0), 4.0), 2.0, bar);
        if t.seek {
            let up = if f.drag.is_some() { 1.0 } else { f.hot(Item::Seek) };
            let s = 9.0 + up * 3.0;
            let cx = (x + k).clamp(x + s / 2.0, x + long - s / 2.0);
            pen.round(r(cx - s / 2.0, y + 2.0 - s / 2.0, s, s), s / 2.0, bar);
            pen.spot(r(x - 6.0, y - 8.0, long + 12.0, 17.0), Item::Seek, "");
        }
        pen.text(&clock(at), r(x, y + 9.0, 60.0, 26.0), 2, mix(text, edge, 0.25), LEFT);
        pen.text(&clock(t.len), r(w - x - 60.0, y + 9.0, 60.0, 26.0), 2, mix(text, edge, 0.25), RIGHT);
    }
    let mid = w / 2.0 - 13.0;
    for (i, x) in [(Item::Prev, mid - 32.0), (Item::Play, mid), (Item::Next, mid + 32.0)] {
        button(pen, d, f, c, i, (x, y + 9.0));
    }
}

/// title and artist, one over the other
fn song(t: &Track) -> String {
    if t.artist.is_empty() { t.title.clone() } else { format!("{}\n{}", t.title, t.artist) }
}

/// the card next to the slim panel. no cover here, you're already pointing at it
fn card(pen: &mut Pen, d: &Data, f: &mut Feel, w: f32, h: f32) {
    let c = shade(d, f);
    let text = d.colors[4];
    pen.fill(r(0.0, 0.0, w, h), c[1]);
    pen.fill(r(0.0, 1.0, w - 1.0, h - 2.0), c[0]);
    let Some(t) = &d.track else { return };
    let dy = if t.artist.is_empty() { 8.0 } else { 0.0 };
    pen.text(&t.title, r(16.0, 12.0 + dy, w - 32.0, 18.0), 1, text, LEFT);
    pen.text(&t.artist, r(16.0, 31.0, w - 32.0, 16.0), 2, text, LEFT);
    pen.spot(r(0.0, 0.0, w, 50.0), Item::Cover, song(t));
    controls(pen, d, f, c, 60.0, w, 16.0);
}

fn draw(pen: &mut Pen, d: &Data, f: &mut Feel, w: f32, h: f32) {
    let [bg, card, raised, line, text, muted, _, link] = d.colors;
    let wide = w > 100.0;
    let pad = if wide { 16.0 } else { 19.0 };
    let key = f.key;
    let dark = d.dark();
    // hover goes a bit past the card color, so it shows even where card and background are close
    let hover = |k: f32| mix(bg, mix(card, raised, 0.5), k);
    // numbers on the accent color: whatever reads better on it
    let on_link = if contrast(bg, link) >= contrast(text, link) { bg } else { text };
    pen.fill(r(0.0, 0.0, w, h), bg);
    // a soft glow from the top, so the panel isn't one flat sheet
    for i in 0..12 {
        let k = 1.0 - i as f32 / 12.0;
        pen.fill(r(0.0, i as f32 * 14.0, w, 14.0), mix(bg, card, 0.35 * k));
    }

    // the bottom first: whatever's left goes to the sections
    let playing = d.track.is_some();
    let colors @ [low, edge, _] = shade(d, f);
    let me = if wide { 56.0 } else { 100.0 };
    let deck = if !playing { 0.0 } else if wide { 126.0 } else { 92.0 };
    // friends online sit right above the player
    let mut row = if d.online.is_empty() { 0.0 } else if wide { 62.0 } else { 44.0 };
    let top = h - me - deck;
    let (inner, gap) = if wide { (8.0, 8.0) } else { (6.0, 6.0) };

    // who wrote
    let mut y = 0.0;
    if d.news && !d.who.is_empty() {
        let b = r(0.0, 0.0, w, 60.0);
        let k = f.hot(Item::News);
        pen.round(r(inner, 6.0, w - 2.0 * inner, 50.0), 10.0, mix(mix(bg, card, 0.6), raised, k));
        let (who, what) = d.wrote();
        let x = if wide { 16.0 } else { 13.0 };
        pen.pic(d.who[0].pic.as_ref(), FACE, r(x, 15.0, 30.0, 30.0), raised, muted, 15.0);
        let mut tx = 56.0;
        if wide && d.who.len() > 1 {
            // the second face tucks under the first, with a ring so they don't melt together
            pen.pic(d.who[1].pic.as_ref(), FACE, r(x + 20.0, 15.0, 30.0, 30.0), raised, muted, 15.0);
            pen.round(r(x - 2.0, 13.0, 34.0, 34.0), 17.0, mix(mix(bg, card, 0.6), raised, k));
            pen.pic(d.who[0].pic.as_ref(), FACE, r(x, 15.0, 30.0, 30.0), raised, muted, 15.0);
            tx += 20.0;
        }
        if wide {
            pen.text(&who, r(tx, 14.0, w - tx - 14.0, 16.0), 1, text, LEFT);
            pen.text(&what, r(tx, 31.0, w - tx - 14.0, 16.0), 2, muted, LEFT);
        }
        pen.spot(b, Item::News, format!("{who}\n{what}"));
        y = 60.0;
    }

    // search, and the page's own buttons: right next to it in the wide panel, under it in the slim one
    let hops = if wide { 96.0 } else { 0.0 };
    let k = f.hot(Item::Search);
    let find = mix(muted, text, k);
    let field = if wide { r(inner, y + 6.0, w - hops - inner - 2.0, 32.0) } else { r(inner, y + 6.0, w - 2.0 * inner, 32.0) };
    pen.round(field, 9.0, mix(mix(bg, card, 0.7), raised, k));
    pen.ring(field, 9.0, mix(line, muted, k), if dark { 0.9 } else { 1.0 });
    pen.icon(FIND, if wide { field.left + 8.0 } else { pad }, y + 13.0, find, false);
    if wide {
        pen.text(tr!("поиск", "search"), r(field.left + 32.0, y, field.right - field.left - 36.0, 44.0), 0, find, LEFT);
    }
    pen.spot(r(0.0, y, w - hops, 44.0), Item::Search, tr!("поиск (ctrl+k)", "search (ctrl+k)"));
    let list = [
        (Item::Back, BACK, tr!("назад (alt+←)", "back (alt+←)"), d.back),
        (Item::Forth, FORTH, tr!("вперёд (alt+→)", "forward (alt+→)"), d.forth),
        (Item::Again, AGAIN, tr!("обновить страницу (f5)", "reload the page (f5)"), true),
    ];
    for (n, (i, icon, tip, on)) in list.into_iter().enumerate() {
        let b = if wide { r(w - hops + n as f32 * 30.0, y + 7.0, 30.0, 30.0) } else { r(0.0, y + 44.0 + n as f32 * 32.0, w, 32.0) };
        let k = if on { f.hot(i) } else { 0.0 };
        if on {
            let pill = if wide { b } else { r(inner, b.top + 1.0, w - 2.0 * inner, 30.0) };
            if k > 0.0 {
                pen.round(pill, 8.0, hover(k));
            }
            pen.spot(b, i, tip);
        }
        pen.icon(icon, (b.left + b.right) / 2.0 - 9.0, (b.top + b.bottom) / 2.0 - 9.0, if on { mix(muted, text, k) } else { mix(bg, muted, 0.4) }, false);
    }
    y += if wide { 44.0 } else { 44.0 + 96.0 };
    pen.fill(r(inner + 4.0, y + 3.0, w - 2.0 * inner - 8.0, 1.0), line);
    y += 6.0;
    // a short window: the sections matter more than the faces, and the row must not climb over the search
    if top - row - y - 1.0 < 72.0 {
        row = 0.0;
    }

    // sections. they scroll if the window is tiny
    let (from, room) = (y + 1.0, (top - row - y - 1.0).max(0.0));
    let shown = if d.more { NAV.len() } else { MAIN };
    let tall = 8.0 + (shown + 1) as f32 * 36.0;
    f.scroll = f.scroll.clamp(0.0, (tall - room).max(0.0));
    // walking down with the keyboard brings the row along
    if let Some(n) = match key {
        Some(Item::Nav(n)) => Some(if n < MAIN { n } else { n + 1 }),
        Some(Item::More) => Some(MAIN),
        _ => None,
    } {
        let at = 4.0 + n as f32 * 36.0;
        f.scroll = f.scroll.clamp((at + 36.0 - room).max(0.0), at.max((at + 36.0 - room).max(0.0)));
    }
    let here = d.section();
    unsafe { pen.t.PushAxisAlignedClip(&r(0.0, from, w, room), D2D1_ANTIALIAS_MODE_ALIASED) };
    let mut y = from + 4.0 - f.scroll;
    for i in (0..MAIN).map(Item::Nav).chain([Item::More]).chain((MAIN..shown).map(Item::Nav)) {
        let k = f.hot(i);
        let (icon, name, on, n) = match i {
            Item::Nav(n) => (NAV[n].0, if win::en() { NAV[n].2 } else { NAV[n].1 }, here == Some(n), d.count(n)),
            _ if d.more => (UP, tr!("свернуть", "less"), false, 0),
            // a section from the hidden part is open, keep a hint
            _ => (DOWN, tr!("ещё", "more"), here.is_some_and(|n| n >= MAIN), 0),
        };
        let pill = r(inner, y + 2.0, w - 2.0 * inner, 32.0);
        if on {
            pen.round(pill, 9.0, mix(raised, hover(1.0), k * 0.5));
            // the open one gets a little bar of the accent color
            pen.round(r(inner, y + 10.0, 3.0, 16.0), 1.5, link);
        } else if k > 0.0 {
            pen.round(pill, 9.0, hover(k));
        }
        let ix = pad + if wide { k * 2.0 } else { 0.0 };
        if on {
            pen.duo(icon, ix, y + 9.0, link);
        } else {
            pen.icon(icon, ix, y + 9.0, mix(muted, text, k), false);
        }
        if wide {
            pen.text(name, r(46.0, y, w - 96.0, 36.0), on as usize, if i == Item::More && !on { muted } else { text }, LEFT);
            if n > 0 {
                pen.badge(&n.min(999).to_string(), w - inner - 8.0, y + 18.0, link, on_link);
            }
        } else if n > 0 {
            pen.badge(&n.min(99).to_string(), w - 4.0, y + 10.0, link, on_link);
        }
        // keyboard needs the ones you can't see too, the mouse doesn't
        let seen = (y.max(from), (y + 36.0).min(from + room));
        pen.spot(r(0.0, seen.0, w, (seen.1 - seen.0).max(0.0)), i, if wide { String::new() } else if n > 0 { format!("{name}: {n}") } else { name.into() });
        y += 36.0;
    }
    unsafe { pen.t.PopAxisAlignedClip() };

    // friends online
    if row > 0.0 {
        let y = top - row;
        pen.fill(r(inner + 4.0, y, w - 2.0 * inner - 8.0, 1.0), line);
        let all = format!("{}: {}", tr!("друзья в сети", "friends online"), d.online_n);
        if wide {
            pen.round(r(16.0, y + 12.0, 7.0, 7.0), 3.5, [0.27, 0.74, 0.42]);
            pen.text(&all, r(28.0, y + 7.0, w - 44.0, 16.0), 2, muted, LEFT);
            let fit = (((w - 32.0) / 32.0) as usize).min(d.online.len());
            for (i, p) in d.online.iter().take(fit).enumerate() {
                let b = r(16.0 + i as f32 * 32.0, y + 28.0, 26.0, 26.0);
                let k = f.hot(Item::Friend(i));
                if k > 0.0 {
                    pen.round(r(b.left - 2.0, b.top - 2.0, 30.0, 30.0), 15.0, mix(bg, link, k * 0.8));
                }
                pen.pic(p.pic.as_ref(), FACE, b, raised, muted, 13.0);
                pen.spot(b, Item::Friend(i), p.name.clone());
            }
            let more = d.online_n.saturating_sub(fit as u64);
            if more > 0 {
                pen.text(&format!("+{more}"), r(16.0 + fit as f32 * 32.0, y + 28.0, 40.0, 26.0), 2, muted, LEFT);
            }
        } else {
            let b = r((w - 26.0) / 2.0, y + 9.0, 26.0, 26.0);
            pen.pic(d.online[0].pic.as_ref(), FACE, b, raised, muted, 13.0);
            if d.online_n > 1 {
                pen.badge(&d.online_n.min(99).to_string(), w - 4.0, y + 9.0, link, on_link);
            }
            let names: Vec<&str> = d.online.iter().map(|p| p.name.as_str()).collect();
            // only a few faces come over, say there's more
            let more = d.online_n.saturating_sub(names.len() as u64);
            let more = if more > 0 { format!(", +{more}") } else { String::new() };
            pen.spot(r(0.0, y, w, row), Item::Friend(0), format!("{all}\n{}{more}", names.join(", ")));
        }
    }

    // the player: a card of its own, floating a little over the panel
    if let Some(t) = &d.track {
        let b = r(gap, top + 4.0, w - 2.0 * gap, deck - 8.0);
        pen.shadow(b, 12.0, dark);
        pen.round(b, 12.0, low);
        pen.ring(b, 12.0, edge, 0.9);
        if wide {
            pen.pic(t.cover.as_ref(), NOTE, r(18.0, top + 16.0, 48.0, 48.0), edge, text, 8.0);
            let dy = if t.artist.is_empty() { 9.0 } else { 0.0 };
            pen.text(&t.title, r(76.0, top + 21.0 + dy, w - 94.0, 18.0), 1, text, LEFT);
            pen.text(&t.artist, r(76.0, top + 40.0, w - 94.0, 16.0), 2, mix(text, edge, 0.2), LEFT);
            pen.spot(r(0.0, top + 8.0, w, 60.0), Item::Cover, song(t));
            controls(pen, d, f, colors, top + 80.0, w, 20.0);
        } else {
            pen.pic(t.cover.as_ref(), NOTE, r(10.0, top + 12.0, 36.0, 36.0), edge, text, 7.0);
            // the card has the name, a tooltip on top of it would be too much
            pen.spot(r(0.0, top, w, 54.0), Item::Cover, "");
            button(pen, d, f, colors, Item::Play, (15.0, top + 56.0));
        }
    }

    // you and the settings
    let y = h - me;
    pen.fill(r(inner + 4.0, y, w - 2.0 * inner - 8.0, 1.0), line);
    // with a second account there's a button to hop over, right next to the gear
    let swap = d.next.as_ref().filter(|_| wide).map(|_| r(w - 82.0, y + 10.0, 36.0, 36.0));
    let (gear, you) = if wide { (r(w - 44.0, y + 10.0, 36.0, 36.0), r(0.0, y, w - if swap.is_some() { 84.0 } else { 48.0 }, 56.0)) } else { (r(10.0, y + 8.0, 36.0, 36.0), r(0.0, y + 50.0, w, 50.0)) };
    let k = if d.settings { 1.0 } else { f.hot(Item::Gear) };
    if k > 0.0 {
        pen.round(gear, 9.0, hover(k));
    }
    pen.icon(GEAR, (gear.left + gear.right) / 2.0 - 9.0, (gear.top + gear.bottom) / 2.0 - 9.0, if d.settings { link } else { mix(muted, text, k) }, false);
    let (name, sub) = match &d.me {
        Some(p) => (p.name.as_str(), d.mood.as_str()),
        None => (tr!("войти", "log in"), ""),
    };
    let x = if wide { 16.0 } else { 13.0 };
    let face = r(x, you.top + (you.bottom - you.top - 30.0) / 2.0, 30.0, 30.0);
    let km = f.hot(Item::Me);
    if km > 0.0 {
        pen.round(r(face.left - 3.0, face.top - 3.0, 36.0, 36.0), 18.0, mix(bg, link, km * 0.8));
    }
    pen.pic(d.me.as_ref().and_then(|p| p.pic.as_ref()), FACE, face, raised, text, 15.0);
    if wide {
        let w = you.right - 60.0;
        let c = mix(text, link, km);
        if sub.is_empty() {
            pen.text(name, r(56.0, you.top, w, 56.0), 1, c, LEFT);
        } else {
            pen.text(name, r(56.0, you.top + 11.0, w, 17.0), 1, c, LEFT);
            pen.text(sub, r(56.0, you.top + 28.0, w, 16.0), 2, muted, LEFT);
        }
    }
    let tip = if sub.is_empty() { name.to_string() } else { format!("{name}\n{sub}") };
    pen.spot(you, Item::Me, tip);
    if let (Some(b), Some((name, new))) = (swap, &d.next) {
        let k = f.hot(Item::Swap);
        if k > 0.0 {
            pen.round(b, 9.0, hover(k));
        }
        pen.icon(SWAP, b.left + 9.0, b.top + 9.0, mix(muted, text, k), false);
        if *new {
            pen.round(r(b.right - 10.0, b.top + 5.0, 6.0, 6.0), 3.0, [0.91, 0.31, 0.12]);
        }
        pen.spot(b, Item::Swap, format!("{} {name}", tr!("переключиться на", "switch to")));
    }
    pen.spot(gear, Item::Gear, tr!("настройки (ctrl+,)", "settings (ctrl+,)"));

    // the line between us and the site
    pen.fill(r(w - 1.0, 0.0, 1.0, h), line);
    // keyboard people need to see where they are
    if let Some((b, ..)) = pen.hits.iter().find(|h| key == Some(h.1)) {
        let b = D2D_RECT_F { left: b.left.max(inner - 2.0) + 1.0, top: b.top + 1.0, right: b.right.min(w - inner + 2.0) - 1.0, bottom: b.bottom - 1.0 };
        pen.ring(b, 9.0, link, 1.0);
    }
}

type Draw = fn(&mut Pen, &Data, &mut Feel, f32, f32);

fn frame(draw: Draw, t: &ID2D1RenderTarget, tools: &Tools, d: &Data, f: &mut Feel, w: f32, h: f32) -> Result<Hits> {
    unsafe {
        let brush = t.CreateSolidColorBrush(&D2D1_COLOR_F { r: 0.0, g: 0.0, b: 0.0, a: 1.0 }, None)?;
        let mut pen = Pen { t, tools, brush, hits: vec![] };
        t.BeginDraw();
        draw(&mut pen, d, f, w, h);
        t.EndDraw(None, None)?;
        Ok(pen.hits)
    }
}

/// the panel, and the card too: same thing, only the picture is different
struct Side {
    hwnd: HWND,
    /// who to ask about the screen scale. for the card it's the panel, so they're always the same size
    scale: HWND,
    draw: Draw,
    tip: HWND,
    tools: Tools,
    target: Option<ID2D1DCRenderTarget>,
    data: Data,
    feel: Feel,
    hits: Hits,
    /// windows reads the tooltip text whenever it wants, so keep it around
    words: Vec<u16>,
}

thread_local! {
    static SIDES: [RefCell<Option<Side>>; 2] = const { [RefCell::new(None), RefCell::new(None)] };
    /// when the card came out, and how many times in a row the mouse wasn't around
    static OUT: Cell<Option<(Instant, u32)>> = const { Cell::new(None) };
}
const PANEL: usize = 0;
const FLY: usize = 1;

const MOVE: usize = 1;
const SONG: usize = 2;
const PEEK: usize = 3;
const RISE: usize = 4;

impl Side {
    fn size(&self) -> (i32, i32, f32) {
        let mut b = RECT::default();
        unsafe {
            let _ = GetClientRect(self.hwnd, &mut b);
            (b.right, b.bottom, GetDpiForWindow(self.scale).max(96) as f32 / 96.0)
        }
    }

    fn again(&self) {
        let _ = unsafe { InvalidateRect(self.hwnd, None, false) };
    }

    /// something's moving, redraw for a bit
    fn stir(&self) {
        unsafe { SetTimer(self.hwnd, MOVE, 15, None) };
        self.again();
    }

    fn paint(&mut self, dc: HDC) -> Result<()> {
        let (w, h, k) = self.size();
        if w == 0 || h == 0 {
            return Ok(());
        }
        unsafe {
            let t = match &self.target {
                Some(t) => t.clone(),
                None => {
                    // a strip this small doesn't need the video card. and without it there's nothing to break when the driver restarts
                    let soft = D2D1_RENDER_TARGET_PROPERTIES {
                        r#type: D2D1_RENDER_TARGET_TYPE_SOFTWARE,
                        pixelFormat: D2D1_PIXEL_FORMAT { format: DXGI_FORMAT_B8G8R8A8_UNORM, alphaMode: D2D1_ALPHA_MODE_IGNORE },
                        ..Default::default()
                    };
                    let t = self.tools.d2d.CreateDCRenderTarget(&soft)?;
                    self.target = Some(t.clone());
                    t
                }
            };
            t.BindDC(dc, &RECT { left: 0, top: 0, right: w, bottom: h })?;
            t.SetDpi(96.0 * k, 96.0 * k);
            self.hits = frame(self.draw, &t.cast()?, &self.tools, &self.data, &mut self.feel, w as f32 / k, h as f32 / k)?;
        }
        Ok(())
    }

    fn at(&self, l: LPARAM) -> (f32, f32) {
        let k = self.size().2;
        (l.0 as i16 as f32 / k, (l.0 >> 16) as i16 as f32 / k)
    }

    fn find(&self, x: f32, y: f32) -> Option<Item> {
        self.hits.iter().rev().find(|(b, ..)| x >= b.left && x < b.right && y >= b.top && y < b.bottom).map(|h| h.1)
    }

    fn tool(&self) -> TTTOOLINFOW {
        TTTOOLINFOW {
            // without the last field, old versions of windows controls don't know it
            cbSize: (std::mem::size_of::<TTTOOLINFOW>() - std::mem::size_of::<usize>()) as u32,
            uFlags: TTF_IDISHWND | TTF_SUBCLASS,
            hwnd: self.hwnd,
            uId: self.hwnd.0 as usize,
            lpszText: PWSTR(self.words.as_ptr() as _),
            ..Default::default()
        }
    }

    fn slide(&mut self, x: f32) {
        let (w, _, k) = self.size();
        self.feel.drag = Some(((x - 16.0) / (w as f32 / k - 32.0)).clamp(0.0, 1.0));
        self.again();
    }

    fn press(&self, i: Item) -> Option<Act> {
        Some(match i {
            Item::News => Act::Go(match &self.data.who[..] {
                [a] => a.path.clone(),
                _ => "/messenger".into(),
            }),
            Item::Search => Act::Search,
            Item::Nav(n) => Act::Go(NAV[n].3.into()),
            Item::More => Act::More,
            Item::Play => Act::Toggle,
            Item::Next => Act::Next,
            Item::Prev => Act::Prev,
            Item::Me => Act::Go(self.data.me.as_ref().map_or("/login".into(), |p| p.path.clone())),
            Item::Gear => Act::Settings,
            Item::Swap => Act::Swap,
            Item::Back => Act::Back,
            Item::Forth => Act::Forth,
            Item::Again => Act::Again,
            Item::Friend(i) => Act::Go(self.data.online.get(i).map_or("/friends".into(), |p| p.path.clone())),
            Item::Cover | Item::Seek => return None,
        })
    }

    /// arrows and enter. tab walks out to the page
    fn key(&mut self, k: VIRTUAL_KEY) -> Option<Act> {
        let list: Vec<Item> = self.hits.iter().map(|h| h.1).filter(|i| *i != Item::Cover).collect();
        let n = list.iter().position(|i| self.feel.key == Some(*i));
        let to = match k {
            VK_DOWN => n.map_or(0, |n| (n + 1).min(list.len() - 1)),
            VK_UP => n.map_or(0, |n| n.saturating_sub(1)),
            VK_HOME => 0,
            VK_END => list.len().saturating_sub(1),
            VK_LEFT | VK_RIGHT if self.feel.key == Some(Item::Seek) => {
                let t = self.data.track.as_mut()?;
                let to = (t.now() + if k == VK_LEFT { -5.0 } else { 5.0 }).clamp(0.0, t.len.max(0.0));
                t.jump(to);
                self.again();
                return Some(Act::Seek(to));
            }
            VK_RETURN | VK_SPACE => return self.feel.key.and_then(|i| self.press(i)),
            VK_TAB | VK_ESCAPE => return Some(Act::Leave),
            _ => return None,
        };
        self.feel.key = list.get(to).copied();
        self.again();
        None
    }

    /// only count seconds when there's something to count
    fn song(&self) {
        unsafe {
            if self.data.track.as_ref().is_some_and(|t| t.playing && t.len > 0.0) {
                SetTimer(self.hwnd, SONG, 1000, None);
            } else {
                let _ = KillTimer(self.hwnd, SONG);
            }
        }
    }
}

/// runs f on the panel, but only if nobody else is in the middle of that. windows loves to call us from inside our own calls
fn with<T>(n: usize, f: impl FnOnce(&mut Side) -> T) -> Option<T> {
    SIDES.with(|s| s[n].try_borrow_mut().ok()?.as_mut().map(f))
}

/// tests move a mouse that isn't there and don't want to show anything on the screen
fn puppet() -> bool {
    TEST && std::env::var_os("SPACETEN_MOUSE").is_some()
}

/// should the card be out? runs a few times a second, but only while the mouse is around the cover
fn peek() {
    let Some((hwnd, spot, over, k)) = with(PANEL, |s| {
        let (w, _, k) = s.size();
        let cover = s.hits.iter().find(|h| h.1 == Item::Cover).map(|h| h.0.top);
        (s.hwnd, cover.filter(|_| w > 0 && w as f32 / k < 100.0), s.feel.hover, k)
    }) else { return };
    let busy = with(FLY, |s| s.feel.inside || s.feel.down.is_some()).unwrap_or(false);
    match (OUT.get(), spot) {
        (None, Some(top)) if over == Some(Item::Cover) => {
            with(FLY, |s| (s.feel, s.hits) = (Feel::default(), vec![]));
            OUT.set(Some((Instant::now(), 0)));
            rise(hwnd, top, k);
        }
        (Some((t, _)), Some(_)) if busy || matches!(over, Some(Item::Cover | Item::Play)) => OUT.set(Some((t, 0))),
        // the way from the cover to the card isn't always straight, don't slam the door
        (Some((t, n)), Some(_)) if n < 2 => OUT.set(Some((t, n + 1))),
        _ => shut(),
    }
}

/// one step of sliding out
fn rise(panel: HWND, top: f32, k: f32) {
    let (Some((t, _)), Some(h)) = (OUT.get(), with(FLY, |s| s.hwnd)) else { return };
    let go = ease(t.elapsed().as_secs_f32() / 0.16);
    unsafe {
        let mut b = RECT::default();
        let _ = GetWindowRect(panel, &mut b);
        let px = |v: f32| (v * k).round() as i32;
        let _ = SetLayeredWindowAttributes(h, COLORREF(0), if puppet() { 0 } else { (go * 255.0) as u8 }, LWA_ALPHA);
        let _ = SetWindowPos(h, None, b.right - px((1.0 - go) * 14.0), b.top + px(top), px(CARD.0), px(CARD.1), SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW);
        if go < 1.0 {
            SetTimer(h, RISE, 15, None);
        } else {
            let _ = KillTimer(h, RISE);
        }
    }
}

fn shut() {
    OUT.set(None);
    if let Some(h) = with(PANEL, |s| s.hwnd) {
        let _ = unsafe { KillTimer(h, PEEK) };
    }
    if let Some((h, tip)) = with(FLY, |s| (s.hwnd, s.tip)) {
        unsafe {
            let _ = KillTimer(h, RISE);
            let _ = ShowWindow(h, SW_HIDE);
            // its tooltip would hang in the air for a few seconds
            SendMessageW(tip, TTM_POP, WPARAM(0), LPARAM(0));
        }
    }
}

/// the mouse is over something else now
fn hover(n: usize, i: Option<Item>) {
    let tip = with(n, |s| {
        if s.feel.hover == i {
            return None;
        }
        s.feel.left = s.feel.hover.map(|o| (o, Instant::now()));
        s.feel.hover = i;
        s.feel.since = Some(Instant::now());
        let tip = s.hits.iter().find(|h| Some(h.1) == i).map(|h| h.2.clone()).unwrap_or_default();
        s.words = tip.encode_utf16().chain([0]).collect();
        s.stir();
        if n == PANEL && i == Some(Item::Cover) {
            unsafe { SetTimer(s.hwnd, PEEK, 120, None) };
        }
        Some((s.tip, s.tool()))
    });
    if let Some((h, t)) = tip.flatten() {
        unsafe {
            SendMessageW(h, TTM_POP, WPARAM(0), LPARAM(0));
            SendMessageW(h, TTM_UPDATETIPTEXTW, WPARAM(0), LPARAM(&t as *const _ as isize));
        }
    }
}

unsafe extern "system" fn proc(h: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    let n = GetWindowLongPtrW(h, GWLP_USERDATA) as usize;
    match msg {
        WM_PAINT | WM_PRINTCLIENT => {
            let mut ps = PAINTSTRUCT::default();
            let dc = if msg == WM_PAINT { BeginPaint(h, &mut ps) } else { HDC(wp.0 as _) };
            with(n, |s| {
                if s.paint(dc).is_err() {
                    s.target = None;
                    if let Err(e) = s.paint(dc) {
                        win::log(&format!("panel: {e}"));
                    }
                }
            });
            if msg == WM_PAINT {
                let _ = EndPaint(h, &ps);
            }
        }
        WM_ERASEBKGND => return LRESULT(1),
        WM_SIZE => drop(with(n, |s| s.again())),
        WM_TIMER if wp.0 == MOVE => {
            with(n, |s| {
                let done = |t: Option<Instant>, ms| t.map_or(true, |t| t.elapsed().as_millis() > ms);
                if done(s.feel.since, 160) && done(s.feel.left.map(|l| l.1), 160) && done(s.feel.tone.map(|t| t.2), 400) {
                    let _ = KillTimer(h, MOVE);
                }
                s.again();
            });
        }
        WM_TIMER if wp.0 == PEEK => peek(),
        WM_TIMER if wp.0 == RISE => {
            let at = with(PANEL, |s| Some((s.hwnd, s.hits.iter().find(|h| h.1 == Item::Cover)?.0.top, s.size().2)));
            match at {
                Some(Some((p, top, k))) => rise(p, top, k),
                // the cover is gone from under it, or the timer would tick forever
                Some(None) => shut(),
                // the panel is busy, try on the next tick
                None => {}
            }
        }
        WM_MOUSEACTIVATE if n == FLY => return LRESULT(MA_NOACTIVATE as isize),
        WM_TIMER if wp.0 == SONG => drop(with(n, |s| s.again())),
        WM_MOUSEMOVE => {
            let i = with(n, |s| {
                s.feel.inside = true;
                let (x, y) = s.at(lp);
                if s.feel.drag.is_some() {
                    s.slide(x);
                    return Some(Item::Seek);
                }
                s.find(x, y)
            });
            // windows would say it left right away
            if !puppet() {
                let _ = TrackMouseEvent(&mut TRACKMOUSEEVENT { cbSize: std::mem::size_of::<TRACKMOUSEEVENT>() as u32, dwFlags: TME_LEAVE, hwndTrack: h, dwHoverTime: 0 });
            }
            hover(n, i.flatten());
        }
        WM_MOUSELEAVE => {
            with(n, |s| s.feel.inside = false);
            hover(n, None);
        }
        WM_SETCURSOR if lp.0 as u32 & 0xffff == HTCLIENT => {
            let hand = with(n, |s| s.feel.hover.is_some_and(|i| i != Item::Cover)).unwrap_or(false);
            SetCursor(LoadCursorW(None, if hand { IDC_HAND } else { IDC_ARROW }).unwrap_or_default());
            return LRESULT(1);
        }
        WM_LBUTTONDOWN => {
            let grab = with(n, |s| {
                let (x, y) = s.at(lp);
                s.feel.down = s.find(x, y);
                if s.feel.down == Some(Item::Seek) {
                    s.slide(x);
                }
                s.feel.down.is_some()
            });
            if grab == Some(true) {
                SetCapture(h);
            }
        }
        WM_LBUTTONUP => {
            let act = with(n, |s| {
                let (x, y) = s.at(lp);
                let was = s.feel.down.take();
                if let Some(k) = s.feel.drag.take() {
                    let t = s.data.track.as_mut()?;
                    let to = k as f64 * t.len;
                    t.jump(to);
                    s.again();
                    return Some(Act::Seek(to));
                }
                was.filter(|i| s.find(x, y) == Some(*i)).and_then(|i| s.press(i))
            });
            let _ = ReleaseCapture();
            if let Some(a) = act.flatten() {
                tell(Msg::Side(a));
            }
        }
        WM_CAPTURECHANGED => {
            with(n, |s| {
                (s.feel.drag, s.feel.down) = (None, None);
                s.again();
            });
        }
        WM_MOUSEWHEEL => {
            with(n, |s| {
                s.feel.scroll -= (wp.0 >> 16) as i16 as f32 / 120.0 * 48.0;
                s.again();
            });
        }
        WM_SETFOCUS => {
            with(n, |s| {
                s.feel.key = s.hits.first().map(|h| h.1);
                s.again();
            });
        }
        WM_KILLFOCUS => {
            with(n, |s| {
                s.feel.key = None;
                s.again();
            });
        }
        WM_KEYDOWN => {
            let k = VIRTUAL_KEY(wp.0 as u16);
            let ctrl = GetKeyState(VK_CONTROL.0 as i32) < 0;
            // the page's own hotkeys don't reach us here, so do them too
            let act = match k {
                VK_OEM_COMMA if ctrl => Some(Act::Settings),
                VK_K if ctrl => Some(Act::Search),
                VK_F5 => Some(Act::Again),
                _ => with(n, |s| s.key(k)).flatten(),
            };
            if let Some(a) = act {
                tell(Msg::Side(a));
            }
        }
        // alt+arrows come this way, the tooltips promise them
        WM_SYSKEYDOWN if matches!(VIRTUAL_KEY(wp.0 as u16), VK_LEFT | VK_RIGHT) => {
            tell(Msg::Side(if VIRTUAL_KEY(wp.0 as u16) == VK_LEFT { Act::Back } else { Act::Forth }));
        }
        _ => return DefWindowProcW(h, msg, wp, lp),
    }
    LRESULT(0)
}

pub fn start(parent: isize) -> Result<()> {
    unsafe {
        let class = HSTRING::from(format!("{ID}-side"));
        let inst: HINSTANCE = GetModuleHandleW(None)?.into();
        RegisterClassW(&WNDCLASSW { lpfnWndProc: Some(proc), hInstance: inst, lpszClassName: PCWSTR(class.as_ptr()), ..Default::default() });
        let parent = HWND(parent as _);
        let panel = CreateWindowExW(Default::default(), &class, w!(""), WS_CHILD | WS_VISIBLE | WS_CLIPSIBLINGS | WS_TABSTOP, 0, 0, 0, 0, parent, None, inst, None)?;
        // its own little window, cause nothing else can sit on top of the page. never takes the focus, so you can keep typing
        let fly = CreateWindowExW(WS_EX_LAYERED | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW, &class, w!("player"), WS_POPUP, 0, 0, 0, 0, parent, None, inst, None)?;
        for (n, hwnd, draw) in [(PANEL, panel, draw as Draw), (FLY, fly, card)] {
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, n as isize);
            let tip = CreateWindowExW(WS_EX_TOPMOST, TOOLTIPS_CLASSW, None, WS_POPUP | WINDOW_STYLE(TTS_NOPREFIX | TTS_ALWAYSTIP), 0, 0, 0, 0, hwnd, None, inst, None).unwrap_or_default();
            let s = Side { hwnd, scale: panel, draw, tip, tools: Tools::new()?, target: None, data: Data::default(), feel: Feel::default(), hits: vec![], words: vec![0] };
            SendMessageW(tip, TTM_ADDTOOLW, WPARAM(0), LPARAM(&s.tool() as *const _ as isize));
            // lets a tip have more than one line
            SendMessageW(tip, TTM_SETMAXTIPWIDTH, WPARAM(0), LPARAM(420));
            SIDES.with(|x| *x[n].borrow_mut() = Some(s));
        }
        Ok(())
    }
}

/// change something, the panel redraws itself
pub fn edit(f: impl FnOnce(&mut Data)) {
    let same = with(PANEL, |s| {
        f(&mut s.data);
        s.song();
        s.stir();
        (s.data.colors, s.data.tint, s.data.track.clone())
    });
    let Some(same) = same else { return };
    if same.2.is_none() && OUT.get().is_some() {
        shut();
    }
    with(FLY, |s| {
        (s.data.colors, s.data.tint, s.data.track) = same;
        s.song();
        s.stir();
    });
}

/// give it its place in the window, in real pixels. zero width hides it
pub fn place(w: i32, h: i32) {
    let Some(hwnd) = with(PANEL, |s| s.hwnd) else { return };
    if OUT.get().is_some() {
        shut();
    }
    unsafe {
        let _ = SetWindowPos(hwnd, None, 0, 0, w, h, SWP_NOZORDER | SWP_NOACTIVATE);
    }
}

/// tab from the page lands here
pub fn focus() {
    if let Some(h) = with(PANEL, |s| s.hwnd) {
        let _ = unsafe { SetFocus(h) };
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pic;
    use windows::Win32::Graphics::Imaging::*;
    use windows::Win32::System::Com::*;

    /// draws the panel into a png, no window needed. look at them in target/side
    fn shot(name: &str, d: &Data, w: u32, h: u32, f: &mut Feel) -> Hits {
        shot_of(draw, name, d, w, h, f)
    }

    fn shot_of(draw: Draw, name: &str, d: &Data, w: u32, h: u32, f: &mut Feel) -> Hits {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let wic: IWICImagingFactory = CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER).unwrap();
            let b = wic.CreateBitmap(w * 2, h * 2, &GUID_WICPixelFormat32bppPBGRA, WICBitmapCacheOnLoad).unwrap();
            let tools = Tools::new().unwrap();
            let t = tools.d2d.CreateWicBitmapRenderTarget(&b, &D2D1_RENDER_TARGET_PROPERTIES::default()).unwrap();
            t.SetDpi(192.0, 192.0);
            let hits = frame(draw, &t, &tools, d, f, w as f32, h as f32).unwrap();
            let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("target/side");
            std::fs::create_dir_all(&dir).unwrap();
            let s = wic.CreateStream().unwrap();
            s.InitializeFromFilename(&HSTRING::from(dir.join(format!("{name}.png")).as_os_str()), GENERIC_WRITE.0).unwrap();
            let e = wic.CreateEncoder(&GUID_ContainerFormatPng, std::ptr::null()).unwrap();
            e.Initialize(&s, WICBitmapEncoderNoCache).unwrap();
            let mut fr = None;
            e.CreateNewFrame(&mut fr, std::ptr::null_mut()).unwrap();
            let fr = fr.unwrap();
            fr.Initialize(None).unwrap();
            fr.WriteSource(&b, std::ptr::null()).unwrap();
            fr.Commit().unwrap();
            e.Commit().unwrap();
            hits
        }
    }

    fn themes() -> Vec<serde_json::Value> {
        let v: serde_json::Value = serde_json::from_str(include_str!("../extras/index.json")).unwrap();
        v["themes"].as_array().unwrap().clone()
    }

    fn data(theme: &str) -> Data {
        let t = themes().into_iter().find(|t| t["id"] == theme).unwrap();
        let face = pic::load(include_bytes!("../docs/icon.png"), false);
        let p = |n: &str| Person { name: n.into(), path: format!("/{n}"), pic: face.clone() };
        Data { colors: crate::extras::COLORS.map(|c| rgb(t[c].as_str().unwrap())), at: "/messenger/1".into(), messages: 3, other: 120, who: vec![p("marta"), p("lowtide")], chats: 2, me: Some(p("synth")), mood: "♪ band — a song with a really long name".into(), track: Some(Track::sample("a song with a really long name", "band", face.clone())), back: true, ..Default::default() }
    }

    #[test]
    fn panel() {
        // you can actually click it, not just walk to it with the keyboard
        let has = |h: &Hits, i: Item| h.iter().any(|x| x.1 == i && x.0.bottom > x.0.top);
        let h = shot("night", &data("night"), 220, 728, &mut Feel { hover: Some(Item::Nav(0)), ..Default::default() });
        assert!([Item::News, Item::Search, Item::Back, Item::Again, Item::Nav(3), Item::More, Item::Seek, Item::Play, Item::Me, Item::Gear].iter().all(|i| has(&h, *i)) && !has(&h, Item::Swap) && !has(&h, Item::Forth));
        let h = shot("two", &Data { next: Some(("lowtide".into(), true)), ..data("night") }, 220, 728, &mut Feel::default());
        assert!(has(&h, Item::Swap) && has(&h, Item::Me));
        assert!(!has(&h, Item::Nav(5)));
        let h = shot("paper", &Data { more: true, at: "/forum".into(), track: None, ..data("paper") }, 220, 728, &mut Feel { key: Some(Item::Nav(1)), ..Default::default() });
        assert!(has(&h, Item::Nav(8)) && !has(&h, Item::Play));
        let h = shot("slim", &Data { forth: true, ..data("dark-blue") }, 56, 728, &mut Feel { hover: Some(Item::Back), ..Default::default() });
        assert!(has(&h, Item::Play) && !has(&h, Item::Seek) && has(&h, Item::Forth));
        // and what slides out of it
        let h = shot_of(card, "card", &data("dark-blue"), CARD.0 as u32, CARD.1 as u32, &mut Feel { hover: Some(Item::Next), ..Default::default() });
        assert!([Item::Prev, Item::Play, Item::Next, Item::Seek].iter().all(|i| has(&h, *i)));
        // friends online, with the settings open
        let mut fr = data("paper");
        (fr.online, fr.online_n, fr.settings) = (fr.who.clone(), 7, true);
        let h = shot("friends", &fr, 220, 728, &mut Feel { hover: Some(Item::Friend(1)), ..Default::default() });
        assert!(has(&h, Item::Friend(1)));
        let h = shot("slim-friends", &fr, 56, 728, &mut Feel::default());
        assert!(has(&h, Item::Friend(0)));
        // nobody's logged in
        let h = shot("out", &Data { me: None, who: vec![], mood: String::new(), track: None, messages: 0, other: 0, at: "/".into(), settings: true, ..data("oled") }, 220, 480, &mut Feel::default());
        assert!(!has(&h, Item::News));
        // tiny window, everything open: sections scroll and never cover the player
        let mut f = Feel { scroll: 9999.0, ..Default::default() };
        let h = shot("tiny", &Data { more: true, ..data("dark-green") }, 220, 440, &mut f);
        assert!(f.scroll > 0.0 && f.scroll < 400.0 && has(&h, Item::Nav(8)) && !has(&h, Item::Nav(0)));
        let top = h.iter().find(|x| x.1 == Item::Cover).unwrap().0.top;
        assert!(h.iter().filter(|x| matches!(x.1, Item::Nav(_)) && x.0.bottom > x.0.top).all(|x| x.0.bottom <= top));
    }

    #[test]
    fn sections() {
        let at = |s: &str| Data { at: s.into(), ..Default::default() }.section();
        assert_eq!([at("/"), at("/messenger/ab?x=1"), at("/activity?category=friends"), at("/blogger"), at("/profile/x")], [Some(0), Some(1), Some(2), None, None]);
        assert_eq!([clock(0.0), clock(97.9), clock(3700.0)], ["0:00", "1:37", "1:01:40"]);
        assert_eq!(words("M6 1l1.8-.4.4z"), ["M", "6", "1", "l", "1.8", "-.4", ".4", "z"]);
    }

    /// text has to be readable on the player, whatever the cover and the theme are
    #[test]
    fn readable() {
        for t in themes() {
            let c = crate::extras::COLORS.map(|c| rgb(t[c].as_str().unwrap()));
            let d = Data { colors: c, ..Default::default() };
            for cover in [[255, 0, 0], [0, 255, 0], [255, 255, 0], [0, 0, 255], [20, 20, 60], [250, 240, 200]] {
                let low = mix(d.bg(), cover.map(|v| v as f32 / 255.0), if d.dark() { 0.17 } else { 0.22 });
                assert!(contrast(c[4], low) > 4.5, "{} {cover:?}", t["id"]);
            }
            assert!(contrast(c[5], c[0]) > 3.0, "{} muted", t["id"]);
        }
    }
}
