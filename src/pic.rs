//! pictures for the panel: avatars and album covers. any format windows knows, squared and shrunk

use windows::core::Result;
use windows::Win32::Graphics::Imaging::*;
use windows::Win32::System::Com::*;

/// a square, premultiplied bgra. small enough to pass around
#[derive(Clone, PartialEq)]
pub struct Pic {
    pub n: u32,
    pub px: Vec<u8>,
}

pub const SIZE: u32 = 96;

fn decode(b: &[u8], spotify: bool) -> Result<Pic> {
    unsafe {
        // balanced init: don't leave the ui thread stuck in mta, webview wants sta there
        struct Com(bool);
        impl Drop for Com {
            fn drop(&mut self) {
                if self.0 {
                    unsafe { CoUninitialize() };
                }
            }
        }
        // the shared mta stays alive for good. without this, our uninit can be the last one out and tear it down
        // under another thread still using winrt (the player, notifications), and that thread crashes
        static MTA: std::sync::Once = std::sync::Once::new();
        MTA.call_once(|| { let _ = CoIncrementMTAUsage(); });
        let _com = Com(CoInitializeEx(None, COINIT_MULTITHREADED).is_ok());
        let f: IWICImagingFactory = CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER)?;
        let s = f.CreateStream()?;
        s.InitializeFromMemory(b)?;
        let frame = f.CreateDecoderFromStream(&s, std::ptr::null(), WICDecodeMetadataCacheOnDemand)?.GetFrame(0)?;
        // junk from the net can claim any size. empty or giant pictures are not avatars
        let (mut w, mut h) = (0, 0);
        frame.GetSize(&mut w, &mut h)?;
        if w == 0 || h == 0 || w > 16384 || h > 16384 || w as u64 * h as u64 > 64 << 20 {
            return Err(windows::Win32::Foundation::E_INVALIDARG.into());
        }
        let c = f.CreateFormatConverter()?;
        c.Initialize(&frame, &GUID_WICPixelFormat32bppPBGRA, WICBitmapDitherTypeNone, None, 0.0, WICBitmapPaletteTypeCustom)?;
        let n = w.min(h);
        let mut cut = WICRect { X: ((w - n) / 2) as i32, Y: ((h - n) / 2) as i32, Width: n as i32, Height: n as i32 };
        // spotify likes to put its logo under the cover. the sides are empty then, so cut the real cover out
        if spotify && (w, h) == (300, 300) {
            let mut side = vec![0u8; 24 * 220 * 4];
            c.CopyPixels(&WICRect { X: 2, Y: 4, Width: 24, Height: 220 }, 24 * 4, &mut side)?;
            if side.chunks(4).all(|p| p == &side[..4]) {
                cut = WICRect { X: 33, Y: 0, Width: 234, Height: 234 };
            }
        }
        let k = f.CreateBitmapClipper()?;
        k.Initialize(&c, &cut)?;
        let z = f.CreateBitmapScaler()?;
        z.Initialize(&k, SIZE, SIZE, WICBitmapInterpolationModeFant)?;
        let mut px = vec![0; (SIZE * SIZE * 4) as usize];
        z.CopyPixels(std::ptr::null(), SIZE * 4, &mut px)?;
        Ok(Pic { n: SIZE, px })
    }
}

pub fn load(b: &[u8], spotify: bool) -> Option<Pic> {
    decode(b, spotify).ok()
}

impl Pic {
    /// the color you'd name if someone asked what color the cover is. none if it's black and white
    pub fn color(&self) -> Option<[u8; 3]> {
        let mut sums = [[0f32; 4]; 12];
        let mut all = 0f32;
        for p in self.px.chunks_exact(4) {
            // see-through bits are not part of the picture. the rest is premultiplied, so undo that first
            if p[3] == 0 {
                continue;
            }
            let a = p[3] as f32 / 255.0;
            let (b, g, r) = ((p[0] as f32 / a).min(255.0), (p[1] as f32 / a).min(255.0), (p[2] as f32 / a).min(255.0));
            let (hi, lo) = (r.max(g).max(b), r.min(g).min(b));
            let d = hi - lo;
            all += 1.0;
            if d < 28.0 {
                continue;
            }
            let h = if hi == r { ((g - b) / d).rem_euclid(6.0) } else if hi == g { (b - r) / d + 2.0 } else { (r - g) / d + 4.0 };
            let k = (d / 255.0) * (hi / 255.0) * a;
            let s = &mut sums[(h * 2.0) as usize % 12];
            [r * k, g * k, b * k, k].iter().enumerate().for_each(|(i, v)| s[i] += v);
        }
        let s = sums.into_iter().max_by(|a, b| a[3].total_cmp(&b[3]))?;
        (s[3] > all * 0.015).then(|| [s[0], s[1], s[2]].map(|v| (v / s[3]) as u8))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pictures() {
        let p = load(include_bytes!("../docs/icon.png"), false).unwrap();
        assert_eq!(p.px.len(), (SIZE * SIZE * 4) as usize);
        let [r, _, b] = p.color().unwrap();
        assert!(b > 180 && r < 90, "our icon is blue");
        assert!(load(b"nope", false).is_none());
        assert!(Pic { n: 1, px: vec![90, 90, 90, 255] }.color().is_none());
    }
}
