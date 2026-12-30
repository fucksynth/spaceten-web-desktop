//! Same slot order as NAV, then expand, switch account and settings.
use super::*;

const ORIGINAL: [&str; NAV.len() + 3] = [
    "M1 9L9 2L17 9H15V16H11V11H7V16H3V9Z",
    "M1 4H17V15H1ZM2 5L9 11L16 5H14L9 9L4 5Z",
    "M2 13H16L14 10V7Q14 3 10 3V1H8V3Q4 3 4 7V10ZM7 14H11Q11 17 9 17Q7 17 7 14Z",
    "M6 2a3 3 0 1 1 0 6a3 3 0 1 1 0-6M1 16V12Q1 9 6 9Q11 9 11 12V16ZM11 3a3 3 0 1 1 0 5Q13 5 11 3M11 9Q17 8 17 12V15H13V12Z",
    "M3 1H11L15 5V17H3ZM10 2V6H14ZM5 8H13V9.5H5ZM5 11H13V12.5H5ZM5 14H10V15H5Z",
    "M1 6H5L14 2V16L5 12H1ZM3 13H6L7 17H4ZM15 7Q19 9 15 11Z",
    "M1 2H13V10H7L3 13V10H1ZM5 13L7 11H14V6H17V14H15V17L11 14H5Z",
    "M1 2H17V16H1ZM3 4V6H15V4ZM3 8V14H6V8ZM8 8V14H15V8Z",
    "M9 1L11.5 6L17 7L13 11L14 17L9 14L4 17L5 11L1 7L6.5 6Z",
    "M1 8L9 1L17 8H15V16H11V10H7V16H3V8Z",
    "M4 4H14L16 6L17 14L15 15L11 12H7L3 15L1 14L2 6ZM5 6V7.5H3.5V9H5V10.5H6.5V9H8V7.5H6.5V6ZM10 8.5H12V10.5H10ZM12.5 6H14.5V8H12.5Z",
    "M2 4H16L9 10ZM2 10H16L9 16Z",
    "M2 4H11V1L17 6L11 10V7H2ZM16 11V14H7V17L1 12L7 8V11Z",
    "M7 1H11L12 4L15 3L17 7L15 9L17 11L15 15L12 14L11 17H7L6 14L3 15L1 11L3 9L1 7L3 3L6 4ZM9 6a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
];

const GREEN: Rgb = [0.61, 0.87, 0.29];
const BLUE: Rgb = [0.43, 0.69, 0.94];
const YELLOW: Rgb = [1., 0.82, 0.26];
const PAPER: Rgb = [1., 0.99, 0.94];
const RED: Rgb = [0.97, 0.46, 0.32];
const SHINE: Rgb = [1.; 3];
const CLEAR: Rgb = [0.; 3];
const CLASSIC: [&[(&str, Rgb)]; NAV.len() + 3] = [
    &[
        ("M3 8V16H15V8", PAPER),
        ("M1 8L9 1L17 8L15 10L9 5L3 10Z", RED),
        ("M7 16V11H11V16", GREEN),
        ("M4 7L9 3", SHINE),
    ],
    &[
        ("M2 2H16V13H9L4 17V13H2Z", GREEN),
        ("M4 4H14", SHINE),
        ("M5 7H13M5 10H10", CLEAR),
    ],
    &[
        ("M6.85 4.35A2.15 3.45 0 0 1 11.15 4.35A2.15 3.45 0 0 1 6.85 4.35Z", GREEN),
        ("M10.77 4.19A2.15 3.45 45 0 1 13.81 7.23A2.15 3.45 45 0 1 10.77 4.19Z", GREEN),
        ("M13.65 6.85A2.15 3.45 90 0 1 13.65 11.15A2.15 3.45 90 0 1 13.65 6.85Z", GREEN),
        ("M13.81 10.77A2.15 3.45 135 0 1 10.77 13.81A2.15 3.45 135 0 1 13.81 10.77Z", GREEN),
        ("M11.15 13.65A2.15 3.45 180 0 1 6.85 13.65A2.15 3.45 180 0 1 11.15 13.65Z", GREEN),
        ("M7.23 13.81A2.15 3.45 225 0 1 4.19 10.77A2.15 3.45 225 0 1 7.23 13.81Z", GREEN),
        ("M4.35 11.15A2.15 3.45 270 0 1 4.35 6.85A2.15 3.45 270 0 1 4.35 11.15Z", GREEN),
        ("M4.19 7.23A2.15 3.45 315 0 1 7.23 4.19A2.15 3.45 315 0 1 4.19 7.23Z", RED),
        ("M6 9a3 3 0 1 1 6 0a3 3 0 1 1-6 0Z", YELLOW),
        ("M8 8h1", SHINE),
    ],
    &[
        ("M8 14V11Q9 7 13 8Q17 8 17 14Z", BLUE),
        ("M10.3 5a2.7 2.7 0 1 1 5.4 0a2.7 2.7 0 1 1 -5.4 0Z", YELLOW),
        ("M1 16V13Q2 9 6 9Q11 9 12 16Z", GREEN),
        ("M2.7 6a3.3 3.3 0 1 1 6.6 0a3.3 3.3 0 1 1 -6.6 0Z", YELLOW),
        ("M4 12L6 11", SHINE),
    ],
    &[
        ("M3 2H14V16H3Z", PAPER),
        ("M1 5H5M1 9H5M1 13H5", CLEAR),
        ("M7 14L8 10L15 3L17 5L10 12Z", YELLOW),
        ("M13 5L15 7", CLEAR),
    ],
    &[
        ("M2 6H6L14 2V15L6 11H2Z", YELLOW),
        ("M2 6H6V11H2ZM3 11H6L7 16H4Z", BLUE),
        ("M16 7Q18 9 16 11", CLEAR),
        ("M8 7L12 5", SHINE),
    ],
    &[
        ("M1 2H13V10H6L3 13V10H1Z", BLUE),
        ("M3 4H10", SHINE),
        ("M6 7H17V14H15V17L11 14H6Z", YELLOW),
        ("M8 9H15", SHINE),
    ],
    &[
        ("M1 2H17V16H1Z", PAPER),
        ("M1 2H17V6H1Z", BLUE),
        ("M3 8H7V14H3Z", GREEN),
        ("M9 9H15M9 12H13", CLEAR),
        ("M3 4H9", SHINE),
    ],
    &[
        ("M9 1L11.3 6L17 7L13 11L14 16L9 13.5L4 16L5 11L1 7L6.7 6Z", YELLOW),
        ("M5 8L8 7L9 4.5", SHINE),
    ],
    &[
        ("M3 7H15V16H3Z", YELLOW),
        ("M1 8L9 1L17 8Z", RED),
        ("M7 10H11V16H7Z", BLUE),
    ],
    &[
        ("M5 4H13Q15 4 16 7L17 13Q17 16 14 15L11 12H7L4 15Q1 16 1 13L2 7Q3 4 5 4Z", BLUE),
        ("M4 8.5H8M6 6.5V10.5", CLEAR),
        ("M10 9.5a1.2 1.2 0 1 1 2.4 0a1.2 1.2 0 1 1-2.4 0Z", YELLOW),
        ("M12.5 7a1.2 1.2 0 1 1 2.4 0a1.2 1.2 0 1 1-2.4 0Z", RED),
        ("M4 5.5H10", SHINE),
    ],
    &[
        ("M2 3H16V7L9 14L2 7Z", GREEN),
        ("M4 5H14", SHINE),
    ],
    &[
        ("M1 4H11V1L17 6L11 10V7H1Z", GREEN),
        ("M17 11H7V8L1 12L7 17V14H17Z", BLUE),
    ],
    &[
        ("M2 2H16V16H2Z", BLUE),
        ("M5 5V13M9 5V13M13 5V13", CLEAR),
        ("M3.5 6H6.5V9H3.5ZM7.5 10H10.5V13H7.5ZM11.5 5H14.5V8H11.5Z", YELLOW),
    ],
];

pub(super) fn paths() -> impl Iterator<Item = &'static str> {
    ORIGINAL.into_iter().chain(CLASSIC.iter().flat_map(|layers| layers.iter().map(|l| l.0)))
}

pub(super) fn draw(pen: &Pen, skin: &str, slot: usize, x: f32, y: f32, color: Rgb, flip: bool) {
    unsafe {
        let mut m = windows::Foundation::Numerics::Matrix3x2::identity();
        (m.M31, m.M32) = (x, y);
        if flip { m.M22 = -1.; m.M32 += 18.; }
        pen.t.SetTransform(&m);
        if skin == "original" {
            pen.t.FillGeometry(&pen.tools.shapes[ORIGINAL[slot]], pen.ink(color), None);
        } else {
            for &(path, fill) in CLASSIC[slot] {
                let shape = &pen.tools.shapes[path];
                if fill != CLEAR && fill != SHINE {
                    pen.t.FillGeometry(shape, pen.ink(fill), None);
                }
                let stroke = if fill == SHINE { SHINE } else { [0.2, 0.275, 0.22] };
                pen.t.DrawGeometry(shape, pen.ink(stroke), 1.05, &pen.tools.stroke);
            }
        }
        pen.t.SetTransform(&windows::Foundation::Numerics::Matrix3x2::identity());
    }
}
