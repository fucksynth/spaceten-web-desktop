//! one small download function. it's windows' own http, so your proxy and vpn settings just work

use windows::core::{HSTRING, Result};
use windows::Foundation::Uri;
use windows::Storage::Streams::DataReader;
use windows::Web::Http::Filters::{HttpBaseProtocolFilter, HttpCacheReadBehavior};
use windows::Web::Http::HttpClient;

/// blocks until it's done, so never call it from the window thread
pub fn get(url: &str, redirects: bool, limit: usize) -> std::result::Result<Vec<u8>, String> {
    let run = || -> Result<Vec<u8>> {
        let f = HttpBaseProtocolFilter::new()?;
        f.CacheControl()?.SetReadBehavior(HttpCacheReadBehavior::NoCache)?;
        f.SetAllowAutoRedirect(redirects)?;
        let r = HttpClient::Create(&f)?.GetAsync(&Uri::CreateUri(&HSTRING::from(url))?)?.get()?.EnsureSuccessStatusCode()?;
        let b = r.Content()?.ReadAsBufferAsync()?.get()?;
        let mut v = vec![0; b.Length()? as usize];
        DataReader::FromBuffer(&b)?.ReadBytes(&mut v)?;
        Ok(v)
    };
    let v = run().map_err(|e| e.message())?;
    if v.len() > limit {
        return Err("way too big".into());
    }
    Ok(v)
}
