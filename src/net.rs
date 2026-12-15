//! one small download function. it's windows' own http, so your proxy and vpn settings just work

use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::time::Duration;
use windows::core::{Interface, RuntimeType, HSTRING};
use windows::Foundation::{AsyncOperationCompletedHandler, AsyncOperationWithProgressCompletedHandler, AsyncStatus, IAsyncInfo, IAsyncOperationWithProgress, Uri};
use windows::Storage::Streams::{DataReader, InputStreamOptions, UnicodeEncoding};
use windows::Web::Http::Filters::{HttpBaseProtocolFilter, HttpCacheReadBehavior, HttpCacheWriteBehavior, HttpCookieUsageBehavior};
use windows::Web::Http::{HttpClient, HttpCompletionOption, HttpMethod, HttpRequestMessage, HttpStringContent, IHttpContent};

/// how long one step may hang with nothing happening
const STALL: Duration = Duration::from_secs(30);
/// read this much at a time, the limit is checked between pieces
const PIECE: u32 = 256 * 1024;
/// an upload is a single step for us, so a big one gets extra time: enough for a line this slow, in bytes a second
const SLOW: u64 = 32 * 1024;

struct Fail(String);

impl From<windows::core::Error> for Fail {
    fn from(e: windows::core::Error) -> Self {
        let m = e.message();
        Fail(if m.is_empty() { format!("{:?}", e.code()) } else { m })
    }
}

/// winrt http has no timeout of its own, so we wait for the "done" call ourselves and cancel if it never comes.
/// `hook` puts that call on the operation, each kind has its own type for it
fn wait(op: &IAsyncInfo, patience: Duration, hook: impl FnOnce(Sender<()>) -> windows::core::Result<()>) -> Result<(), Fail> {
    if op.Status()? != AsyncStatus::Started {
        return Ok(());
    }
    let (tx, rx) = channel();
    hook(tx)?;
    if rx.recv_timeout(patience) == Err(RecvTimeoutError::Timeout) {
        let _ = op.Cancel();
        return Err(Fail("timed out".into()));
    }
    Ok(())
}

/// waits for one http step and hands back what it made
fn step<T: RuntimeType + 'static, P: RuntimeType + 'static>(op: IAsyncOperationWithProgress<T, P>, patience: Duration) -> Result<T, Fail> {
    wait(&op.cast()?, patience, |tx| {
        op.SetCompleted(&AsyncOperationWithProgressCompletedHandler::<T, P>::new(move |_, _| {
            let _ = tx.send(());
            Ok(())
        }))
    })?;
    Ok(op.GetResults()?)
}

/// a client that keeps nothing: no cache, no cookies
fn client(redirects: bool) -> Result<HttpClient, Fail> {
    let f = HttpBaseProtocolFilter::new()?;
    let cache = f.CacheControl()?;
    cache.SetReadBehavior(HttpCacheReadBehavior::NoCache)?;
    // we never read it back, so don't leave a copy of every update in the system's cache. nice to have, not worth failing over
    let _ = cache.SetWriteBehavior(HttpCacheWriteBehavior::NoCache);
    f.SetAllowAutoRedirect(redirects)?;
    // don't send the system's stored cookies along, old windows may lack this so it's best effort
    let _ = f.SetCookieUsageBehavior(HttpCookieUsageBehavior::NoCookies);
    Ok(HttpClient::Create(&f)?)
}

/// reads the body by hand, so it can't grow past the limit
fn read(body: &IHttpContent, limit: usize) -> Result<Vec<u8>, Fail> {
    let mut want = 0;
    if let Ok(n) = body.Headers()?.ContentLength().and_then(|n| n.Value()) {
        if n > limit as u64 {
            return Err(Fail("way too big".into()));
        }
        want = n as usize;
    }
    let rd = DataReader::CreateDataReader(&step(body.ReadAsInputStreamAsync()?, STALL)?)?;
    // hand back whatever arrived instead of waiting for a full piece, so the stall timer
    // means "no data for 30s" and a slow but alive download isn't cut off
    rd.SetInputStreamOptions(InputStreamOptions::Partial)?;
    let mut v = Vec::with_capacity(want);
    loop {
        let op = rd.LoadAsync(PIECE)?;
        wait(&op.cast()?, STALL, |tx| {
            op.SetCompleted(&AsyncOperationCompletedHandler::<u32>::new(move |_, _| {
                let _ = tx.send(());
                Ok(())
            }))
        })?;
        let n = op.GetResults()? as usize;
        if n == 0 {
            return Ok(v);
        }
        let at = v.len();
        if at + n > limit {
            return Err(Fail("way too big".into()));
        }
        v.resize(at + n, 0);
        rd.ReadBytes(&mut v[at..])?;
    }
}

/// blocks until it's done, so never call it from the window thread
pub fn get(url: &str, redirects: bool, limit: usize) -> std::result::Result<Vec<u8>, String> {
    let https = url.get(..8).is_some_and(|s| s.eq_ignore_ascii_case("https://"));
    let run = || -> Result<Vec<u8>, Fail> {
        let c = client(redirects)?;
        let op = c.GetWithOptionAsync(&Uri::CreateUri(&HSTRING::from(url))?, HttpCompletionOption::ResponseHeadersRead)?;
        let r = step(op, STALL)?.EnsureSuccessStatusCode()?;
        // a redirect must not drop us from https to plain http
        if https && !r.RequestMessage()?.RequestUri()?.SchemeName()?.to_string().eq_ignore_ascii_case("https") {
            return Err(Fail("redirected off https".into()));
        }
        read(&r.Content()?, limit)
    };
    run().map_err(|e| e.0)
}

/// sends json and reads the json answer, for the sticker server. "DELETE" with a key header works the same way.
/// blocks, so never from the window thread. errors carry the server's own words when it sent some
pub fn send(method: &str, url: &str, body: Option<&str>, key: Option<&str>, limit: usize) -> std::result::Result<Vec<u8>, String> {
    let run = || -> Result<(u16, Vec<u8>), Fail> {
        let m = HttpRequestMessage::Create(&HttpMethod::Create(&HSTRING::from(method))?, &Uri::CreateUri(&HSTRING::from(url))?)?;
        if let Some(b) = body {
            let content = HttpStringContent::CreateFromStringWithEncodingAndMediaType(&HSTRING::from(b), UnicodeEncoding::Utf8, &HSTRING::from("application/json"))?;
            m.SetContent(&content)?;
        }
        if let Some(k) = key {
            m.Headers()?.TryAppendWithoutValidation(&HSTRING::from("X-Key"), &HSTRING::from(k))?;
        }
        let patience = STALL + Duration::from_secs(body.map_or(0, |b| b.len() as u64) / SLOW);
        let c = client(false)?;
        let r = step(c.SendRequestWithOptionAsync(&m, HttpCompletionOption::ResponseHeadersRead)?, patience)?;
        let code = r.StatusCode()?.0 as u16;
        match r.Content().map_err(Fail::from).and_then(|c| read(&c, limit)) {
            // the host's own error page can be over the limit or cut short. the code says more than that does
            Err(_) if !(200..300).contains(&code) => Ok((code, vec![])),
            v => Ok((code, v?)),
        }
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
