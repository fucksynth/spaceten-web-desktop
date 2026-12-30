//! SpaceTen serves the player page and its iframe. Give it this account's cookies
//! and a window of its own. No desktop scripts, plugins or messages.
use super::*;
use tao::event_loop::EventLoopWindowTarget;
use tao::window::WindowId;
use url::Url;
use webview2_com::{NewWindowRequestedEventHandler, WindowCloseRequestedEventHandler};

pub struct Player {
    id: String,
    login: Option<SignIn>,
    view: WebView,
    window: Window,
}

struct SignIn {
    view: WebView,
    window: Window,
}

pub enum Action {
    Close,
    Full(bool),
    Origin(String),
    Login,
    Failed,
}

pub fn play_id(path: &str) -> Option<&str> {
    let route = path.split(['?', '#']).next()?;
    let id = route.strip_prefix("/api/v1/apps/")?.strip_suffix("/play")?;
    let uuid = id.len() == 36 && id.bytes().enumerate().all(|(i, b)| match i {
        8 | 13 | 18 | 23 => b == b'-',
        _ => b.is_ascii_hexdigit(),
    });
    (uuid && !path.chars().any(|c| c.is_control() || c.is_whitespace())).then_some(id)
}

fn same_player(url: &str, id: &str) -> bool {
    local(url).and_then(play_id).is_some_and(|other| other.eq_ignore_ascii_case(id))
}

/// Called from the main page's navigation handler. Build the window later, outside WebView2's callback.
pub fn launch(acct: &str, path: &str) -> bool {
    if play_id(path).is_none() {
        return false;
    }
    tell(Msg::Play(acct.into(), path.into()));
    true
}

// OAuth starts on the game's own server, then visits SpaceTen and returns to
// the game. A game can choose its own name for the start route.
fn web_url(raw: &str) -> Option<Url> {
    let url = Url::parse(raw).ok()?;
    let secure = url.scheme() == "https"
        || TEST && url.scheme() == "http" && url.host_str() == Some("127.0.0.1");
    (secure && url.username().is_empty() && url.password().is_none()).then_some(url)
}

fn sign_in_url(raw: &str, from: Option<&str>) -> bool {
    let Some(url) = web_url(raw) else { return false };
    let path = url.path().trim_end_matches('/');
    if local(url.as_str()).is_some() {
        return matches!(path, "/api/v1/oauth/authorize" | "/apps/authorize" | "/login");
    }
    // A link to the embedded app itself can also be the fallback for browsers
    // without third-party cookies. Links out to other websites stay external.
    if from.and_then(web_url).is_some_and(|frame| frame.origin() == url.origin()) {
        return true;
    }
    // Older runtimes don't always identify the frame that opened the window.
    matches!(path, "/auth/spaceten/start" | "/auth/spaceten" | "/login/spaceten" | "/oauth/spaceten/start")
        || from.is_none() && matches!(path, "/login" | "/auth" | "/auth/start" | "/oauth/start")
}

fn follow(owner: WindowId, url: String, from: Option<&str>) {
    if sign_in_url(&url, from) {
        tell(Msg::SignIn(owner, url));
    } else {
        external(&url);
    }
}

fn popups(core: &ICoreWebView2, owner: WindowId) -> windows::core::Result<()> {
    unsafe {
        let mut token = Default::default();
        core.add_NewWindowRequested(
            &NewWindowRequestedEventHandler::create(Box::new(move |_, args| {
                let Some(args) = args else { return Ok(()) };
                args.SetHandled(true)?;
                let mut uri = windows::core::PWSTR::null();
                args.Uri(&mut uri)?;
                let from = args.cast::<ICoreWebView2NewWindowRequestedEventArgs3>()
                    .and_then(|a| a.OriginalSourceFrameInfo())
                    .and_then(|frame| {
                        let mut src = windows::core::PWSTR::null();
                        frame.Source(&mut src)?;
                        Ok(webview2_com::take_pwstr(src))
                    }).ok();
                follow(owner, webview2_com::take_pwstr(uri), from.as_deref());
                Ok(())
            })),
            &mut token,
        )
    }
}

fn external(url: &str) {
    if url.starts_with("https://") || url.starts_with("http://") {
        win::open_url(url);
    }
}

fn failed(login: bool) {
    let why = if login {
        tr!("войдёшь в spaceten — попробуй ещё раз", "sign in to spaceten and try again")
    } else {
        tr!("попробуй открыть его ещё раз", "try opening it again")
    };
    toast::plain(tr!("приложение не открылось", "the app didn't open"), why);
}

impl App {
    pub fn playing_app(&self) -> bool {
        self.tabs.iter().any(|t| !t.players.is_empty())
    }

    pub fn play(&mut self, target: &EventLoopWindowTarget<Msg>, acct: &str, path: &str) {
        let Some(id) = play_id(path) else { return };
        let tab = &self.tabs[self.cur];
        if tab.id != acct || self.leaving {
            return;
        }
        if let Some(player) = tab.players.iter().find(|p| p.id.eq_ignore_ascii_case(id)) {
            show(&player.window, &player.view);
            return;
        }

        let theme = self.theme();
        let bg = back(theme);
        let title = format!("{} · {}", tr!("игры и приложения", "games and apps"), self.name(tab));
        let window = WindowBuilder::new()
            .with_title(title)
            .with_window_icon(Icon::from_rgba(icon::themed(64, false, icon_color()), 64, 64).ok())
            .with_theme(theme.map(|t| if t["dark"] == true { Theme::Dark } else { Theme::Light }))
            .with_background_color(bg)
            .with_drag_and_drop(false)
            .with_visible(false)
            .with_inner_size(LogicalSize::new(1080, 680))
            .with_min_inner_size(LogicalSize::new(360, 300))
            .build(target);
        let tab = &mut self.tabs[self.cur];
        let result = window.map_err(|e| e.to_string()).and_then(|window| {
            Player::new(window, tab, id, path, bg).map_err(|e| e.to_string())
        });
        match result {
            Ok(player) => {
                show(&player.window, &player.view);
                tab.players.push(player);
            }
            Err(e) => {
                win::log(&format!("app window: {e}"));
                failed(false);
            }
        }
    }

    pub fn sign_in(&mut self, target: &EventLoopWindowTarget<Msg>, owner: WindowId, url: &str) {
        if self.leaving { return; }
        let bg = back(self.theme());
        // The game can belong to a different account than the current tab.
        for tab in &mut self.tabs {
            let Some(game) = tab.players.iter_mut().find(|p| p.window.id() == owner) else { continue };
            if let Some(login) = &game.login {
                show(&login.window, &login.view);
                return;
            }
            match SignIn::new(target, &game.window, &mut tab._ctx, &tab.id, url, bg) {
                Ok(login) => {
                    show(&login.window, &login.view);
                    game.login = Some(login);
                }
                Err(_) => toast::plain(tr!("не получилось открыть вход", "couldn't open sign-in"), tr!("попробуй ещё раз", "try again")),
            }
            return;
        }
    }

    pub fn player(&mut self, window: WindowId, action: Action) {
        for tab in &mut self.tabs {
            if let Some(game) = tab.players.iter_mut().find(|p| p.login.as_ref().is_some_and(|l| l.window.id() == window)) {
                if let Action::Origin(origin) = action {
                    if let Some(login) = &game.login { login.window.set_title(&SignIn::title(&origin)); }
                } else {
                    game.login = None;
                    if matches!(action, Action::Failed | Action::Login) {
                        toast::plain(tr!("не получилось войти", "couldn't sign in"), tr!("попробуй ещё раз", "try again"));
                    }
                }
                return;
            }
            let Some(i) = tab.players.iter().position(|p| p.window.id() == window) else { continue };
            if matches!(action, Action::Origin(_)) { return; }
            if let Action::Full(on) = action {
                tab.players[i].window.set_fullscreen(on.then_some(Fullscreen::Borderless(None)));
            } else {
                tab.players.remove(i);
                match action {
                    Action::Failed => failed(false),
                    Action::Login => failed(true),
                    _ => {}
                }
            }
            break;
        }
    }
}

fn show(window: &Window, view: &WebView) {
    window.set_visible(true);
    window.set_minimized(false);
    window.set_focus();
    win::front(window.hwnd());
    let _ = view.focus();
}

impl Player {
    fn new(window: Window, tab: &mut Tab, id: &str, path: &str, bg: (u8, u8, u8, u8)) -> Result<Self, Box<dyn std::error::Error>> {
        let key = window.id();
        let allowed = id.to_owned();
        let view = WebViewBuilder::with_web_context(&mut tab._ctx)
            .with_additional_browser_args(browser_args(&tab.id))
            .with_background_color(bg)
            .with_devtools(TEST)
            .with_navigation_handler(move |url| {
                // Top level only. The iframe and its SDK stay under SpaceTen's control.
                if same_player(&url, &allowed) {
                    return true;
                }
                follow(key, url, None);
                false
            })
            // A full-window WebView follows WM_SIZE and focus itself.
            .build(&window)?;
        watch(&view, key, true)?;
        view.load_url(&format!("{SITE}{path}"))?;
        Ok(Self { id: id.into(), login: None, view, window })
    }
}

impl SignIn {
    fn new(target: &EventLoopWindowTarget<Msg>, parent: &Window, ctx: &mut WebContext,
           account: &str, url: &str, bg: (u8, u8, u8, u8)) -> Result<Self, Box<dyn std::error::Error>> {
        let origin = web_url(url).ok_or("invalid sign-in address")?.origin().ascii_serialization();
        let scale = parent.scale_factor();
        let monitor = parent.current_monitor();
        let bounds = monitor.as_ref().map(|m| m.size().to_logical::<i32>(scale)).unwrap_or(LogicalSize::new(512, 736));
        let size = LogicalSize::new((bounds.width - 32).clamp(340, 480), (bounds.height - 96).clamp(360, 640));
        let window = WindowBuilder::new()
            .with_title(Self::title(&origin))
            .with_owner_window(parent.hwnd())
            .with_window_icon(Icon::from_rgba(icon::themed(64, false, icon_color()), 64, 64).ok())
            .with_background_color(bg)
            .with_drag_and_drop(false)
            .with_visible(false)
            .with_inner_size(size)
            .with_min_inner_size(LogicalSize::new(340, 360))
            .build(target)?;
        if let (Ok(pos), Some(screen)) = (parent.outer_position(), monitor) {
            let (outer, popup) = (parent.outer_size(), window.outer_size());
            let center = |p: i32, width: u32, length: u32, start: i32, total: u32| {
                let x: i32 = p + (width as i32 - length as i32) / 2;
                x.clamp(start, start + total.saturating_sub(length) as i32)
            };
            window.set_outer_position(PhysicalPosition::new(
                center(pos.x, outer.width, popup.width, screen.position().x, screen.size().width),
                center(pos.y, outer.height, popup.height, screen.position().y, screen.size().height),
            ));
        }
        let key = window.id();
        // Keep all redirects in the same standalone WebView. Never forward a
        // callback to the OS, inject desktop scripts or put its URL in the title.
        let view = WebViewBuilder::with_web_context(ctx)
            .with_additional_browser_args(browser_args(account))
            .with_background_color(bg)
            .with_devtools(TEST)
            .with_navigation_handler(|raw| web_url(&raw).is_some())
            .with_on_page_load_handler(move |_, raw| {
                if let Some(page) = web_url(&raw) {
                    tell(Msg::Player(key, Action::Origin(page.origin().ascii_serialization())));
                }
            })
            .with_new_window_req_handler(|url| {
                external(&url);
                false
            })
            .build(&window)?;
        watch(&view, key, false)?;
        view.load_url(url)?;
        Ok(Self { view, window })
    }

    fn title(origin: &str) -> String {
        format!("{} · {origin}", tr!("вход", "sign in"))
    }
}

fn watch(view: &WebView, key: WindowId, player: bool) -> windows::core::Result<()> {
    unsafe {
        let core = view.controller().CoreWebView2()?;
        let settings = core.Settings()?;
        settings.SetIsWebMessageEnabled(false)?;
        settings.SetAreHostObjectsAllowed(false)?;
        let mut token = Default::default();
        if player {
            popups(&core, key)?;
            core.add_ContainsFullScreenElementChanged(
                &ContainsFullScreenElementChangedEventHandler::create(Box::new(move |core, _| {
                    if let Some(core) = core {
                        let mut full = Default::default();
                        core.ContainsFullScreenElement(&mut full)?;
                        tell(Msg::Player(key, Action::Full(full.as_bool())));
                    }
                    Ok(())
                })),
                &mut token,
            )?;
        }
        core.add_WindowCloseRequested(
            &WindowCloseRequestedEventHandler::create(Box::new(move |_, _| {
                tell(Msg::Player(key, Action::Close));
                Ok(())
            })),
            &mut token,
        )?;
        core.add_ProcessFailed(
            &ProcessFailedEventHandler::create(Box::new(move |_, args| {
                if let Some(args) = args {
                    let mut kind = Default::default();
                    args.ProcessFailedKind(&mut kind)?;
                    if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED {
                        tell(Msg::Player(key, Action::Failed));
                    }
                }
                Ok(())
            })),
            &mut token,
        )?;
        core.add_NavigationCompleted(
            &NavigationCompletedEventHandler::create(Box::new(move |_, args| {
                let Some(args) = args else { return Ok(()) };
                let (mut ok, mut why, mut status) = (Default::default(), Default::default(), 0);
                args.IsSuccess(&mut ok)?;
                args.WebErrorStatus(&mut why)?;
                if let Ok(a) = args.cast::<ICoreWebView2NavigationCompletedEventArgs2>() {
                    a.HttpStatusCode(&mut status)?;
                }
                let cancelled = why == COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED || why == COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_ABORTED;
                if !cancelled && (!ok.as_bool() || status >= 400) {
                    tell(Msg::Player(key, if status == 401 { Action::Login } else { Action::Failed }));
                }
                Ok(())
            })),
            &mut token,
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const ID: &str = "cfec098d-900b-46bf-a876-a8ee098c0a5a";

    #[test]
    fn play_links() {
        let path = format!("/api/v1/apps/{ID}/play");
        for tail in ["", "?start=abc%2Fdef&mode=1#board", "#level-2"] {
            assert_eq!(play_id(&format!("{path}{tail}")), Some(ID));
            assert!(same_player(&format!("{SITE}{path}{tail}"), ID));
        }
        assert!(!same_player(&format!("{SITE}.example{path}"), ID));
        assert!(!same_player(&format!("https://example.org{path}"), ID));
        assert!(!same_player(&format!("{SITE}{path}"), "dfec098d-900b-46bf-a876-a8ee098c0a5a"));
    }

    #[test]
    fn login_from_an_embedded_game() {
        let frame = Some("https://game.example/embed");
        for url in [
            format!("{SITE}/apps/authorize?client_id=demo"),
            format!("{SITE}/api/v1/oauth/authorize?state=demo"),
            format!("{SITE}/login"),
            "https://game.example/connect?via=spaceten".into(),
            "https://auth.example/auth/spaceten/start".into(),
        ] {
            assert!(sign_in_url(&url, frame));
        }
        assert!(sign_in_url("https://game.example/auth/start", None));
        for url in [
            "https://game.example.invalid/help", "https://game.example@other.example/login",
            "https://game.example:8443/help", "javascript:void(0)", "http://game.example/login",
            "file:///auth/spaceten/start", "https://other.example/links?next=/apps/authorize",
        ] {
            assert!(!sign_in_url(url, frame));
        }
        assert!(!sign_in_url(&format!("{SITE}/apps/{ID}"), frame));
    }

    #[test]
    fn only_a_player_page() {
        for path in [
            "/apps".into(), format!("/apps/{ID}"), format!("/api/v1/apps/{ID}/play/"),
            format!("/api/v1/apps/{ID}/play/other"), format!("/api/v1/apps/{ID}/play?x=\0"),
            format!("/api/v1/apps/{ID}/login"), "/api/v1/apps/game/play".into(),
            format!("/api/v1/apps/{}/play", ID.replace('-', "0")),
            format!("/api/v1/apps/{}/play", ID.replace('a', "g")),
        ] {
            assert_eq!(play_id(&path), None, "{path}");
        }
    }
}
