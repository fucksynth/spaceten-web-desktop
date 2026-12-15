//! what's playing on this computer. windows knows it already, that's the same thing you see when you touch the volume keys

use crate::pic::{self, Pic};
use crate::{extras::hash, tell, win, Msg};
use std::collections::BTreeSet;
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::time::{Duration, Instant, SystemTime};
use windows::core::{Interface, Result};
use windows::Foundation::{AsyncStatus, IAsyncOperation, TimeSpan};
use windows::Media::Control::*;
use windows::Media::MediaPlaybackType;
use windows::Storage::Streams::DataReader;

/// the groups you can switch on and off
pub const SOURCES: [&str; 5] = ["spotify", "yandex", "apple", "players", "browsers"];
/// how often we compare the mood with the track
const BEAT: Duration = Duration::from_secs(1);
/// the same when there's no music to look for. games and cleaning up after a song need the beat too
const IDLE: Duration = Duration::from_secs(2);
/// you pressed something: for this long we look often, so the panel answers right away
const ALERT: Duration = Duration::from_secs(2);
const QUICK: Duration = Duration::from_millis(150);
/// players go blank for a moment between songs. shorter than this doesn't count as gone, or the panel would blink
const BLINK: Duration = Duration::from_millis(900);

#[derive(Clone)]
pub struct Track {
    pub source: &'static str,
    pub title: String,
    pub artist: String,
    pub playing: bool,
    pub len: f64,
    pos: f64,
    at: Instant,
    rate: f64,
    pub seek: bool,
    pub next: bool,
    pub prev: bool,
    pub cover: Option<Pic>,
    pub color: Option<[u8; 3]>,
}

impl Track {
    /// where the song is right now, without asking anyone
    pub fn now(&self) -> f64 {
        let gone = if self.playing { self.at.elapsed().as_secs_f64() * self.rate } else { 0.0 };
        (self.pos + gone).clamp(0.0, self.len.max(0.0))
    }

    /// you dragged the slider. show it there right away, the player catches up in a moment
    pub fn jump(&mut self, to: f64) {
        (self.pos, self.at) = (to, Instant::now());
    }

    fn same(&self, o: &Track) -> bool {
        (self.source, &self.title, &self.artist, self.playing) == (o.source, &o.title, &o.artist, o.playing)
            && (self.seek, self.next, self.prev, self.len as i64) == (o.seek, o.next, o.prev, o.len as i64)
            && self.cover == o.cover
            && (self.now() - o.now()).abs() < 1.5
    }

    #[cfg(test)]
    pub fn sample(title: &str, artist: &str, cover: Option<Pic>) -> Track {
        let color = cover.as_ref().and_then(Pic::color);
        Track { source: "spotify", title: title.into(), artist: artist.into(), playing: false, len: 214.0, pos: 97.0, at: Instant::now(), rate: 1.0, seek: true, next: true, prev: true, cover, color }
    }
}

#[derive(Debug)]
pub enum Cmd {
    /// listen to these sources. empty means leave me alone
    Use(BTreeSet<String>),
    Toggle,
    Next,
    Prev,
    Seek(f64),
}

/// who's playing, going by the name windows gives the app. not on the list means it's not music: games, calls, video players
fn source(id: &str) -> Option<&'static str> {
    let id = id.to_lowercase();
    let has = |l: &[&str]| l.iter().any(|x| id.contains(x));
    if has(&[crate::ID, "webview"]) {
        None
    } else if has(&["spotify"]) {
        Some("spotify")
    } else if has(&["yandex.desktop.music", "yandexmusic", "yandex.music", "yandex music", "яндекс музыка", "яндекс.музыка"]) {
        Some("yandex")
    } else if has(&["applemusic", "itunes"]) {
        Some("apple")
    } else if has(&["aimp", "foobar2000", "winamp", "musicbee", "mediamonkey", "zunemusic", "tidal", "deezer", "youtube-music", "youtube music", "ytmdesktop", "cider", "qobuz", "strawberry", "clementine", "dopamine"]) {
        Some("players")
    } else if has(&["chrome", "msedge", "microsoftedge", "firefox", "mozilla", "308046b0af4a39cb", "opera", "brave", "vivaldi", "yandex", "browser", "thorium", "librewolf", "zen"]) {
        Some("browsers")
    } else {
        None
    }
}

/// a song or just some video. real players don't lie about it. in a browser a song comes with an album, a youtube video doesn't
fn music(source: &str, artist: &str, album: &str, video: bool) -> bool {
    !video && (source != "browsers" || (!artist.trim().is_empty() && !album.trim().is_empty()))
}

/// like .get(), but gives up. a frozen player would otherwise freeze this thread for good
fn wait<T: windows::core::RuntimeType + 'static>(op: IAsyncOperation<T>) -> Result<T> {
    let end = Instant::now() + Duration::from_secs(3);
    while op.Status()? == AsyncStatus::Started {
        if Instant::now() >= end {
            let _ = op.Cancel();
            return Err(windows::Win32::Foundation::E_ABORT.into());
        }
        std::thread::sleep(Duration::from_millis(5));
    }
    op.GetResults()
}

fn secs(t: TimeSpan) -> f64 {
    t.Duration as f64 / 1e7
}

type Session = GlobalSystemMediaTransportControlsSession;

struct Watch {
    manager: Option<GlobalSystemMediaTransportControlsSessionManager>,
    /// the one we're showing
    now: Option<(String, Session)>,
    /// cover we already decoded: song, hash of the file, picture, its color
    cover: (String, String, Option<Pic>, Option<[u8; 3]>),
    /// when this song came up. the cover often shows up a bit later than the title, so we keep looking for a while
    since: Instant,
    last: Option<Track>,
}

impl Watch {
    /// everything about one player. none if it's not music
    fn read(s: &Session, source: &'static str) -> Result<Option<(Track, GlobalSystemMediaTransportControlsSessionMediaProperties)>> {
        let p = wait(s.TryGetMediaPropertiesAsync()?)?;
        let (title, artist, album) = (p.Title()?.to_string(), p.Artist()?.to_string(), p.AlbumTitle()?.to_string());
        let info = s.GetPlaybackInfo()?;
        let video = info.PlaybackType().and_then(|t| t.Value()).is_ok_and(|t| t == MediaPlaybackType::Video);
        if title.trim().is_empty() || !music(source, &artist, &album, video) {
            return Ok(None);
        }
        let playing = info.PlaybackStatus()? == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;
        let rate = info.PlaybackRate().and_then(|r| r.Value()).ok().filter(|r| *r > 0.0).unwrap_or(1.0);
        let can = info.Controls()?;
        let t = s.GetTimelineProperties()?;
        let start = secs(t.StartTime()?);
        // some players report an end before the start. never negative, the slider clamps with it and would panic
        let len = (secs(t.EndTime()?) - start).max(0.0);
        // the player said where it was some time ago, the rest is on us
        let ago = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).map_or(0.0, |d| d.as_secs_f64()) - (t.LastUpdatedTime()?.UniversalTime as f64 / 1e7 - 11_644_473_600.0);
        let ago = if playing && (0.0..86_400.0).contains(&ago) { ago * rate } else { 0.0 };
        let pos = (secs(t.Position()?) - start + ago).clamp(0.0, len.max(0.0));
        let clean = |s: String| s.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(200).collect();
        Ok(Some((
            Track {
                source,
                title: clean(title),
                artist: clean(artist),
                playing,
                len,
                pos,
                at: Instant::now(),
                rate,
                seek: can.IsPlaybackPositionEnabled()? && len > 1.0,
                next: can.IsNextEnabled()?,
                prev: can.IsPreviousEnabled()?,
                cover: None,
                color: None,
            },
            p,
        )))
    }

    fn picture(p: &GlobalSystemMediaTransportControlsSessionMediaProperties) -> Result<Vec<u8>> {
        let s = wait(p.Thumbnail()?.OpenReadAsync()?)?;
        let n = s.Size()?.min(8_000_000) as u32;
        let r = DataReader::CreateDataReader(&s)?;
        // the bytes come from the player's process, so this can hang just like the rest
        wait(r.LoadAsync(n)?.cast::<IAsyncOperation<u32>>()?)?;
        let mut b = vec![0; r.UnconsumedBufferLength()? as usize];
        r.ReadBytes(&mut b)?;
        Ok(b)
    }

    /// test builds read the song from a file, there are no players on a server
    fn fake(on: &BTreeSet<String>) -> Option<Track> {
        let v: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(crate::dir().join("song.json")).ok()?).ok()?;
        let s = |k: &str| v[k].as_str().unwrap_or("").to_string();
        let src = source(&s("app")).filter(|x| on.contains(*x))?;
        if !music(src, &s("artist"), &s("album"), v["video"] == true) {
            return None;
        }
        let cover = std::fs::read(s("cover")).ok().and_then(|b| pic::load(&b, src == "spotify"));
        let color = cover.as_ref().and_then(Pic::color);
        let pos = v["pos"].as_f64().unwrap_or(0.0);
        let gone = v["at"].as_f64().map_or(0.0, |t| SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).map_or(0.0, |d| d.as_secs_f64()) - t);
        let playing = v["playing"] != false;
        Some(Track { source: src, title: s("title"), artist: s("artist"), playing, len: 214.0, pos: pos + if playing { gone } else { 0.0 }, at: Instant::now(), rate: 1.0, seek: true, next: true, prev: true, cover, color })
    }

    fn look(&mut self, on: &BTreeSet<String>) -> Result<Option<Track>> {
        if crate::TEST {
            return Ok(Self::fake(on));
        }
        if self.manager.is_none() {
            self.manager = Some(wait(GlobalSystemMediaTransportControlsSessionManager::RequestAsync()?)?);
        }
        let was = self.now.as_ref().map(|n| n.0.clone());
        let mut best: Option<(u8, String, Session, Track, _)> = None;
        for s in self.manager.as_ref().unwrap().GetSessions()? {
            // one broken player shouldn't hide the others
            let Ok(id) = s.SourceAppUserModelId().map(|i| i.to_string()) else { continue };
            let Some(src) = source(&id).filter(|s| on.contains(*s)) else { continue };
            let Ok(Some((t, p))) = Self::read(&s, src) else { continue };
            // playing beats paused, and the one you were listening to beats the rest
            let score = 1 + t.playing as u8 * 2 + (was.as_deref() == Some(&id)) as u8;
            if best.as_ref().map_or(true, |b| score > b.0) {
                best = Some((score, id, s, t, p));
            }
        }
        let Some((_, id, s, mut t, p)) = best else { return Ok(None) };
        self.now = Some((id, s));
        let song = format!("{}\n{}\n{}", t.source, t.title, t.artist);
        if self.cover.0 != song {
            self.cover = (song, String::new(), None, None);
            self.since = Instant::now();
        }
        // the first one can still be from the song before, so check again even if there is one
        let age = self.since.elapsed().as_secs();
        if age < 5 || (age < 30 && self.cover.2.is_none()) {
            if let Ok(b) = Self::picture(&p) {
                let h = hash(&b);
                if self.cover.1 != h {
                    self.cover.2 = pic::load(&b, t.source == "spotify");
                    self.cover.3 = self.cover.2.as_ref().and_then(Pic::color);
                    self.cover.1 = h;
                }
            }
        }
        (t.cover, t.color) = (self.cover.2.clone(), self.cover.3);
        Ok(Some(t))
    }

    fn obey(&self, c: &Cmd) -> Result<()> {
        if crate::TEST {
            win::log(&format!("player {c:?}"));
        }
        let Some((_, s)) = &self.now else { return Ok(()) };
        match c {
            Cmd::Toggle => wait(s.TryTogglePlayPauseAsync()?)?,
            Cmd::Next => wait(s.TrySkipNextAsync()?)?,
            Cmd::Prev => wait(s.TrySkipPreviousAsync()?)?,
            // we show the spot counted from the start of the timeline, the player wants it absolute
            Cmd::Seek(to) => {
                let start = s.GetTimelineProperties().and_then(|t| t.StartTime()).map_or(0, |t| t.Duration);
                wait(s.TryChangePlaybackPositionAsync(start + (to.max(0.0) * 1e7) as i64)?)?
            }
            Cmd::Use(_) => true,
        };
        Ok(())
    }
}

fn run(rx: Receiver<Cmd>) {
    let mut w = Watch { manager: None, now: None, cover: Default::default(), since: Instant::now(), last: None };
    let mut on = BTreeSet::new();
    let mut beat = Instant::now();
    let mut moaned = false;
    // a command we pulled out early while squashing seeks
    let mut held: Option<Cmd> = None;
    // you pressed a button just now, and whether it was the slider
    let (mut pressed, mut sought): (Option<Instant>, bool) = (None, false);
    // since when nobody's playing
    let mut gone: Option<Instant> = None;
    loop {
        pressed = pressed.filter(|p| p.elapsed() < ALERT);
        let nap = if on.is_empty() { IDLE } else if pressed.is_some() { QUICK } else { BEAT };
        let c = match held.take() {
            Some(c) => Ok(c),
            None => rx.recv_timeout(nap),
        };
        match c {
            Ok(Cmd::Use(s)) => on = s,
            Ok(mut c) => {
                // holding an arrow key sends a seek per repeat. only the last one matters, the rest would just queue up for seconds
                if let Cmd::Seek(to) = &mut c {
                    loop {
                        match rx.try_recv() {
                            Ok(Cmd::Seek(x)) => *to = x,
                            Ok(other) => {
                                held = Some(other);
                                break;
                            }
                            Err(_) => break,
                        }
                    }
                }
                let _ = w.obey(&c);
                pressed = Some(Instant::now());
                if !matches!(c, Cmd::Seek(_)) {
                    // the next press goes out right away, and if there is none, we look in a moment
                    continue;
                }
                sought = true;
                // give the player a moment to actually do it
                std::thread::sleep(Duration::from_millis(250));
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
        let mut t = if on.is_empty() {
            None
        } else {
            w.look(&on).unwrap_or_else(|e| {
                if !moaned {
                    win::log(&format!("music: {e}"));
                }
                moaned = true;
                w.manager = None;
                None
            })
        };
        if t.is_some() {
            gone = None;
        } else if w.last.as_ref().is_some_and(|l| on.contains(l.source)) && gone.get_or_insert_with(Instant::now).elapsed() < BLINK {
            t = w.last.clone();
        } else {
            (w.now, gone) = (None, None);
        }
        let same = match (&w.last, &t) {
            (Some(a), Some(b)) => a.same(b),
            (a, b) => a.is_none() && b.is_none(),
        };
        // the panel moved the slider without waiting. if the player didn't go along, tell it once more where the song really is
        let settle = sought && pressed.map_or(true, |p| p.elapsed() >= ALERT);
        if settle {
            sought = false;
        }
        if !same || settle {
            w.last = t.clone();
            tell(Msg::Track(t.map(Box::new)));
        }
        if beat.elapsed() >= BEAT {
            beat = Instant::now();
            tell(Msg::Beat);
        }
    }
}

pub fn start() -> Sender<Cmd> {
    let (tx, rx) = channel();
    std::thread::spawn(move || run(rx));
    tx
}

/// the site gives a mood 60 characters and a status 280, so long ones get cut to `room`
pub fn mood(template: &str, title: &str, artist: &str, room: usize) -> String {
    // nobody told us the artist? then don't leave a lonely dash
    let t = if artist.is_empty() && (template.contains("{артист}") || template.contains("{artist}")) { "♪ {track}" } else { template };
    // one pass, so a title that looks like a placeholder (or has odd bytes in it) stays as it is
    let keys = [("{артист}", artist), ("{artist}", artist), ("{трек}", title), ("{track}", title)];
    let (mut s, mut rest) = (String::new(), t);
    loop {
        let hit = keys.iter().filter_map(|&(k, v)| rest.find(k).map(|i| (i, k, v))).min_by_key(|x| x.0);
        let Some((i, k, v)) = hit else { break };
        s.push_str(&rest[..i]);
        s.push_str(v);
        rest = &rest[i + k.len()..];
    }
    s.push_str(rest);
    fit(&s, room)
}

/// one line, no longer than `room`
pub fn fit(s: &str, room: usize) -> String {
    let s = s.split_whitespace().collect::<Vec<_>>().join(" ");
    // the site counts like javascript does, an emoji is two
    if s.encode_utf16().count() <= room {
        return s;
    }
    let mut n = 1;
    let cut: String = s.chars().take_while(|c| { n += c.len_utf16(); n <= room }).collect();
    cut.trim_end().to_string() + "…"
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sources() {
        for (id, s) in [("Spotify.exe", Some("spotify")), ("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify", Some("spotify")), ("ru.yandex.desktop.music", Some("yandex")), ("Yandex.ABCDEF", Some("browsers")), ("AppleInc.AppleMusicWin_nzyj5cx40ttqa!App", Some("apple")), ("AIMP.exe", Some("players")), ("Chrome", Some("browsers")), ("MSEdge", Some("browsers")), ("308046B0AF4A39CB", Some("browsers")), ("vlc.exe", None), ("Discord", None), (crate::ID, None)] {
            assert_eq!(source(id), s, "{id}");
        }
    }

    #[test]
    fn not_every_video_is_a_song() {
        assert!(music("spotify", "", "", false));
        assert!(music("browsers", "artist", "album", false));
        assert!(!music("browsers", "some channel", "", false));
        assert!(!music("players", "a", "b", true));
    }

    #[test]
    fn moods() {
        assert_eq!(mood("♪ {артист} — {трек}", "song", "band", 60), "♪ band — song");
        assert_eq!(mood("♪ {artist} - {track}", "song", "", 60), "♪ song");
        assert_eq!(mood("{track} {artist}", "{artist}", "x", 60), "{artist} x");
        for t in ["я".repeat(200), "😀".repeat(50)] {
            let m = mood("♪ {artist} — {track}", &t, "band", 60);
            assert!(m.encode_utf16().count() <= 60 && m.ends_with('…'));
        }
    }
}
