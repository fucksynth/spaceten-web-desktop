//! the icon is a 16x16 drawing in web/icon.txt. wanna change it? just edit the text, build.rs picks it up for the exe too

const MAP: &str = include_str!("../web/icon.txt");
const BLUE: [u8; 4] = [23, 81, 213, 255];
const DOT: [u8; 4] = [255, 92, 40, 255];

#[allow(dead_code)]
pub fn accent(rgb: [f32; 3]) -> [u8; 4] {
    let [r,g,b] = rgb.map(|v| (v * 255.).round() as u8);
    [r,g,b,255]
}

/// all 256 pixels of the drawing, row by row. `dot` adds the "you got something new" mark in the corner
fn grid(dot: bool, bg: [u8; 4]) -> Vec<[u8; 4]> {
    let [r,g,b,_] = bg;
    let light = 299*r as u32 + 587*g as u32 + 114*b as u32 >= 145000;
    let ink = if light { [14,20,30,255] } else { [255;4] };
    let mut stripe = ink;
    for i in 0..3 {
        stripe[i] = ((ink[i] as u16 * 2 + bg[i] as u16) / 3) as u8;
    }
    if bg == BLUE { stripe = [150,200,255,255]; }
    // split the text once, not once per pixel
    let rows: Vec<&[u8]> = MAP.lines().map(str::as_bytes).collect();
    let edge = |v: usize| v == 9 || v == 15;
    (0..256)
        .map(|i| {
            let (x, y) = (i % 16, i / 16);
            if dot && x >= 9 && y >= 9 && !(edge(x) && edge(y)) {
                return if edge(x) || edge(y) { ink } else { DOT };
            }
            // short lines in the drawing are just see-through, not a crash
            rows.get(y).and_then(|l| l.get(x)).map_or([0; 4], |c| match *c { b'.' => bg, b'w' => ink, b'o' => stripe, _ => [0;4] })
        })
        .collect()
}

/// rgba pixels, top to bottom, any size. windows loves weird sizes like 20 or 24, so the edges get blended there
pub fn rgba(n: usize, dot: bool) -> Vec<u8> {
    themed(n, dot, BLUE)
}

pub fn themed(n: usize, dot: bool, bg: [u8;4]) -> Vec<u8> {
    if n == 0 {
        return vec![];
    }
    let src = grid(dot, bg);
    // how much of drawing pixel k lands in output pixel i, in 1/16ths
    let part = |i: usize, k: usize| ((i + 1) * 16).min((k + 1) * n).saturating_sub((i * 16).max(k * n));
    let span = |i: usize| i * 16 / n..((i + 1) * 16).div_ceil(n);
    let mut o = Vec::with_capacity(n * n * 4);
    for y in 0..n {
        for x in 0..n {
            let (mut c, mut a) = ([0usize; 3], 0);
            for sy in span(y) {
                for sx in span(x) {
                    let p = src[sy * 16 + sx];
                    let k = part(y, sy) * part(x, sx) * p[3] as usize;
                    a += k;
                    (0..3).for_each(|j| c[j] += p[j] as usize * k);
                }
            }
            o.extend(c.map(|v| v.checked_div(a).unwrap_or(0) as u8));
            o.push((a / 256) as u8);
        }
    }
    o
}

/// same drawing for the page. it's only decoration there, so screen readers skip it
#[allow(dead_code)]
pub fn svg(bg: [u8;4]) -> String {
    let mut o = String::from("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\" aria-hidden=\"true\">");
    for (y, row) in grid(false, bg).chunks(16).enumerate() {
        let mut x = 0;
        // neighbours of one color go as one strip, the page breathes this thing and 250 little squares are a lot to repaint
        for strip in row.chunk_by(|a, b| a == b) {
            let ([r, g, b, a], w) = (strip[0], strip.len());
            if a > 0 {
                o += &format!("<path fill=\"#{r:02x}{g:02x}{b:02x}\" d=\"M{x} {y}h{w}v1h-{w}z\"/>");
            }
            x += w;
        }
    }
    o + "</svg>"
}
