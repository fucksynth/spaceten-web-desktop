//! the icon is a 16x16 drawing in web/icon.txt. wanna change it? just edit the text, build.rs picks it up for the exe too

const MAP: &str = include_str!("../web/icon.txt");
const BLUE: [u8; 4] = [23, 81, 213, 255];
const DOT: [u8; 4] = [255, 92, 40, 255];

fn color(c: u8) -> [u8; 4] {
    match c {
        b'.' => BLUE,
        b'w' => [255, 255, 255, 255],
        b'o' => [150, 200, 255, 255],
        _ => [0; 4],
    }
}

/// one pixel of the drawing. `dot` adds the "you got something new" mark in the corner
fn at(x: usize, y: usize, dot: bool) -> [u8; 4] {
    let edge = |v: usize| v == 9 || v == 15;
    if dot && x >= 9 && y >= 9 && !(edge(x) && edge(y)) {
        return if edge(x) || edge(y) { BLUE } else { DOT };
    }
    // short lines in the drawing are just see-through, not a crash
    MAP.lines().nth(y).and_then(|l| l.as_bytes().get(x)).map_or([0; 4], |c| color(*c))
}

/// rgba pixels, top to bottom, any size. windows loves weird sizes like 20 or 24, so the edges get blended there
pub fn rgba(n: usize, dot: bool) -> Vec<u8> {
    if n == 0 {
        return vec![];
    }
    let src: Vec<[u8; 4]> = (0..256).map(|i| at(i % 16, i / 16, dot)).collect();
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

#[allow(dead_code)]
pub fn svg() -> String {
    let mut o = String::from("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 16 16\" shape-rendering=\"crispEdges\">");
    for i in 0..256 {
        let [r, g, b, a] = at(i % 16, i / 16, false);
        if a > 0 {
            o += &format!("<path fill=\"#{r:02x}{g:02x}{b:02x}\" d=\"M{} {}h1v1h-1z\"/>", i % 16, i / 16);
        }
    }
    o + "</svg>"
}
