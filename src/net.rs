//! one small download function. it's windows' own http, so your proxy and vpn settings just work

use std::time::{Duration, Instant};
use windows::core::{Interface, HSTRING};
use windows::Foundation::{AsyncStatus, IAsyncInfo, Uri};
use windows::Storage::Streams::{DataReader, InputStreamOptions};
use windows::Web::Http::Filters::{HttpBaseProtocolFilter, HttpCacheReadBehavior, HttpCookieUsageBehavior};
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
    // start quick, then back off so a long wait doesn't spin
    let mut nap = 1;
    while op.Status()? == AsyncStatus::Started {
        if Instant::now() > end {
            let _ = op.Cancel();
            return Err(Fail("timed out".into()));
        }
        std::thread::sleep(Duration::from_millis(nap));
        nap = (nap * 2).min(50);
    }
    Ok(())
}

/// blocks until it's done, so never call it from the window thread
pub fn get(url: &str, redirects: bool, limit: usize) -> std::result::Result<Vec<u8>, String> {
    let https = url.get(..8).is_some_and(|s| s.eq_ignore_ascii_case("https://"));
    let run = || -> Result<Vec<u8>, Fail> {
        let f = HttpBaseProtocolFilter::new()?;
        f.CacheControl()?.SetReadBehavior(HttpCacheReadBehavior::NoCache)?;
        f.SetAllowAutoRedirect(redirects)?;
        // don't send the system's stored cookies along, old windows may lack this so it's best effort
        let _ = f.SetCookieUsageBehavior(HttpCookieUsageBehavior::NoCookies);
        let c = HttpClient::Create(&f)?;
        // headers only, the body is read by hand below so it can't grow past the limit
        let op = c.GetWithOptionAsync(&Uri::CreateUri(&HSTRING::from(url))?, HttpCompletionOption::ResponseHeadersRead)?;
        wait(&op.cast()?)?;
        let r = op.GetResults()?.EnsureSuccessStatusCode()?;
        // a redirect must not drop us from https to plain http
        if https && !r.RequestMessage()?.RequestUri()?.SchemeName()?.to_string().eq_ignore_ascii_case("https") {
            return Err(Fail("redirected off https".into()));
        }
        let body = r.Content()?;
        let mut want = 0;
        if let Ok(n) = body.Headers()?.ContentLength().and_then(|n| n.Value()) {
            if n > limit as u64 {
                return Err(Fail("way too big".into()));
            }
            want = n as usize;
        }
        let op = body.ReadAsInputStreamAsync()?;
        wait(&op.cast()?)?;
        let rd = DataReader::CreateDataReader(&op.GetResults()?)?;
        // hand back whatever arrived instead of waiting for a full piece, so the stall timer
        // means "no data for 30s" and a slow but alive download isn't cut off
        rd.SetInputStreamOptions(InputStreamOptions::Partial)?;
        let mut v = Vec::with_capacity(want);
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

/// sends json and reads the json answer, for the sticker server. "DELETE" with a key header works the same way.
/// blocks, so never from the window thread. errors carry the server's own words when it sent some
pub fn send(method: &str, url: &str, body: Option<&str>, key: Option<&str>, limit: usize) -> std::result::Result<Vec<u8>, String> {
    use windows::Storage::Streams::UnicodeEncoding;
    use windows::Web::Http::{HttpMethod, HttpRequestMessage, HttpStringContent};
    let run = || -> Result<(u16, Vec<u8>), Fail> {
        let f = HttpBaseProtocolFilter::new()?;
        f.CacheControl()?.SetReadBehavior(HttpCacheReadBehavior::NoCache)?;
        f.SetAllowAutoRedirect(false)?;
        let _ = f.SetCookieUsageBehavior(HttpCookieUsageBehavior::NoCookies);
        let c = HttpClient::Create(&f)?;
        let m = HttpRequestMessage::Create(&HttpMethod::Create(&HSTRING::from(method))?, &Uri::CreateUri(&HSTRING::from(url))?)?;
        if let Some(b) = body {
            let content = HttpStringContent::CreateFromStringWithEncodingAndMediaType(&HSTRING::from(b), UnicodeEncoding::Utf8, &HSTRING::from("application/json"))?;
            m.SetContent(&content)?;
        }
        if let Some(k) = key {
            m.Headers()?.TryAppendWithoutValidation(&HSTRING::from("X-Key"), &HSTRING::from(k))?;
        }
        let op = c.SendRequestWithOptionAsync(&m, HttpCompletionOption::ResponseHeadersRead)?;
        wait(&op.cast()?)?;
        let r = op.GetResults()?;
        let code = r.StatusCode()?.0 as u16;
        let op = r.Content()?.ReadAsInputStreamAsync()?;
        wait(&op.cast()?)?;
        let rd = DataReader::CreateDataReader(&op.GetResults()?)?;
        rd.SetInputStreamOptions(InputStreamOptions::Partial)?;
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
        Ok((code, v))
    };
    match run() {
        Ok((code, v)) if (200..300).contains(&code) => Ok(v),
        Ok((code, v)) => {
            let why = serde_json::from_slice::<serde_json::Value>(&v).ok().and_then(|j| j["error"].as_str().map(String::from));
            Err(why.unwrap_or_else(|| format!("http {code}")))
        }
        Err(e) => Err(e.0),
    }
}
