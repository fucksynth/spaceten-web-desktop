//! one small download function. it's windows' own http, so your proxy and vpn settings just work

use std::time::{Duration, Instant};
use windows::core::{Interface, HSTRING};
use windows::Foundation::{AsyncStatus, IAsyncInfo, Uri};
use windows::Storage::Streams::DataReader;
use windows::Web::Http::Filters::{HttpBaseProtocolFilter, HttpCacheReadBehavior};
use windows::Web::Http::{HttpClient, HttpCompletionOption};

/// how long one step may hang with nothing happening
const STALL: Duration = Duration::from_secs(30);
/// read this much at a time, the limit is checked between pieces
const PIECE: u32 = 256 * 1024;

struct Fail(String);

impl From<windows::core::Error> for Fail {
    fn from(e: windows::core::Error) -> Self {
        let m = e.message();
        Fail(if m.is_empty() { format!("{:?}", e.code()) } else { m })
    }
}

/// winrt http has no timeout of its own, so we watch the operation and cancel it if it hangs
fn wait(op: &IAsyncInfo) -> Result<(), Fail> {
    let end = Instant::now() + STALL;
    while op.Status()? == AsyncStatus::Started {
        if Instant::now() > end {
            let _ = op.Cancel();
            return Err(Fail("timed out".into()));
        }
        std::thread::sleep(Duration::from_millis(5));
    }
    Ok(())
}

/// blocks until it's done, so never call it from the window thread
pub fn get(url: &str, redirects: bool, limit: usize) -> std::result::Result<Vec<u8>, String> {
    let https = url.starts_with("https://");
    let run = || -> Result<Vec<u8>, Fail> {
        let f = HttpBaseProtocolFilter::new()?;
        f.CacheControl()?.SetReadBehavior(HttpCacheReadBehavior::NoCache)?;
        f.SetAllowAutoRedirect(redirects)?;
        let c = HttpClient::Create(&f)?;
        // headers only, the body is read by hand below so it can't grow past the limit
        let op = c.GetWithOptionAsync(&Uri::CreateUri(&HSTRING::from(url))?, HttpCompletionOption::ResponseHeadersRead)?;
        wait(&op.cast()?)?;
        let r = op.GetResults()?.EnsureSuccessStatusCode()?;
        // a redirect must not drop us from https to plain http
        if https && r.RequestMessage()?.RequestUri()?.SchemeName()?.to_string() != "https" {
            return Err(Fail("redirected off https".into()));
        }
        let body = r.Content()?;
        if let Ok(n) = body.Headers()?.ContentLength().and_then(|n| n.Value()) {
            if n > limit as u64 {
                return Err(Fail("way too big".into()));
            }
        }
        let op = body.ReadAsInputStreamAsync()?;
        wait(&op.cast()?)?;
        let rd = DataReader::CreateDataReader(&op.GetResults()?)?;
        let mut v = Vec::new();
        loop {
            let op = rd.LoadAsync(PIECE)?;
            wait(&op.cast()?)?;
            let n = op.GetResults()? as usize;
            if n == 0 {
                break;
            }
            if v.len() + n > limit {
                return Err(Fail("way too big".into()));
            }
            let at = v.len();
            v.resize(at + n, 0);
            rd.ReadBytes(&mut v[at..])?;
        }
        Ok(v)
    };
    run().map_err(|e| e.0)
}
