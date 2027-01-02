// this one lives on the site's page. it listens to the same socket the site does and tells the app what came in.
// it never marks stuff as read. it only writes when you ask: an answer you typed into a notification, and mood.js if you turned it on
(() => {
  if (window !== top || location.origin !== "{SITE}") return;

  const say = m => {
    if (m.t === "gone") window.__st?.dismissAlerts?.(m.group, m.tags);
    window.ipc.postMessage(JSON.stringify(m));
  };
  let shown = "";
  const count = (messages, other) => {
    const s = messages + " " + other;
    if (s !== shown) say({ t: "counts", messages, other });
    shown = s;
  };
  const get = async u => {
    const r = await fetch("/api/v1" + u, { credentials: "same-origin", cache: "no-store" });
    if (!r.ok) throw Error(r.status);
    return r.json();
  };

  // window not focused? then for the site it's a hidden tab. otherwise a chat left open under another window would read itself
  const real = Object.getOwnPropertyDescriptor(Document.prototype, "visibilityState").get;
  const now = () => real.call(document) === "visible" && document.hasFocus() ? "visible" : "hidden";
  let seen = now();
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => seen });
  Object.defineProperty(document, "hidden", { configurable: true, get: () => seen !== "visible" });
  const check = () => {
    const s = now();
    if (s === seen) return;
    seen = s;
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  };
  document.addEventListener("visibilitychange", e => { if (e.isTrusted) seen = now(); }, true);
  addEventListener("focus", check);
  addEventListener("blur", check);
  setInterval(check, 1000);

  // the site wipes the page the moment you click and then builds the new one bit by bit: an empty box, the footer jumps up,
  // the scrollbar pops in and everything shifts sideways. so we hold up a picture of the old page and swap it for the new one
  // once it's done loading. a fresh load stays hidden for a moment the same way
  // the picture lets clicks through, otherwise a quick second click while it fades lands on nothing
  const look = new CSSStyleSheet();
  look.replaceSync(".notification-list li[data-unread=true]{box-shadow:inset 3px 0 0 #e0435a}.notification-list li[data-unread=true] a b{font-weight:800}.notification-list li[data-unread=false]{opacity:.62}html{scrollbar-gutter:stable}html[data-spaceten-load] body{visibility:hidden}::view-transition-group(root),::view-transition-old(root),::view-transition-new(root){animation-duration:.12s;animation-timing-function:ease-out}::view-transition{pointer-events:none}@media(prefers-reduced-motion:reduce){::view-transition-group(root),::view-transition-old(root),::view-transition-new(root){animation:none!important}}");
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, look];
  const hold = () => document.documentElement.setAttribute("data-spaceten-load", "");
  document.documentElement ? hold() : new MutationObserver((_, o) => document.documentElement && (o.disconnect(), hold())).observe(document, { childList: true });

  // small things fade in and out instead of popping. not if windows says no animations
  const calm = matchMedia("(prefers-reduced-motion:reduce)");
  const ease = (el, frames, ms, fill = "none") => el.animate(frames, { duration: calm.matches ? 0 : ms, easing: "cubic-bezier(.2,.8,.2,1)", fill });

  // what the page is still waiting for from the site
  let flying = 0;
  const POKE = "/api/v1/staff/edit-windows";
  const fetch0 = window.fetch;
  // pictures put into a blog post's text with our button. they get attached to the post when it's saved,
  // an unattached picture is only visible to you
  const inlined = new Set();
  async function withPics(path, o) {
    let d;
    try { d = JSON.parse(o.body); } catch { return o; }
    if (typeof d?.body !== "string" || (path === "/api/v1/entries" && d.kind !== "blog")) return o;
    const refs = [...d.body.matchAll(/\/api\/v1\/media\/([0-9a-f-]{36})/g)].map(m => m[1]).filter(id => inlined.has(id));
    if (!refs.length) return o;
    let media = Array.isArray(d.media) ? d.media : [];
    // an edit without a media list keeps the old one, so ask what's attached now
    if (!Array.isArray(d.media) && path !== "/api/v1/entries") {
      try { media = (await fetch0.call(window, path, { credentials: "same-origin" }).then(r => r.json())).media || []; } catch {}
    }
    d.media = [...new Set([...media, ...refs])];
    return { ...o, body: JSON.stringify(d) };
  }
  // the site's own page still starts under ours, and both ask for the same things at the same moment. one answer does for two.
  // only while the page starts, only the same plain question, and not after anything got changed
  const ONCE = /^\/api\/v1\/(auth\/me$|layout-tags$|me\/requests\?|entries\?|entries\/[\w-]+(\?|$)|categories\/|people(\?|\/[^/]+(\?|$)|\/[^/]+\/friends$))/;
  const shared = new Map();
  let starting = true;
  setTimeout(() => { starting = false; shared.clear(); }, 5000);
  function once(path, u, o, ask) {
    if (!starting) return ask();
    if (!/^get$/i.test(o?.method || u?.method || "GET")) { shared.clear(); starting = false; return ask(); }
    if (typeof u !== "string" || !ONCE.test(path)) return ask();
    const was = shared.get(path);
    if (was && performance.now() - was.at < 1500) return was.body.then(([b, r]) => new Response(b, r), ask);
    const p = ask();
    const body = p.then(async r => { if (!r.ok) throw 0; const c = r.clone(); return [await c.arrayBuffer(), { status: c.status, headers: c.headers }]; });
    body.catch(() => {});
    shared.set(path, { at: performance.now(), body });
    return p;
  }
  window.fetch = function (u, o) {
    let path = String(u?.url ?? u);
    if (path.startsWith(location.origin)) path = path.slice(location.origin.length);
    // our own nudge, see fresh(). it never leaves the page
    if (path === POKE && o?.method === "NUDGE") return Promise.resolve(new Response("{}", { headers: { "Content-Type": "application/json" } }));
    // once over: the second pass carries a mark, so it goes straight out
    if (inlined.size && !o?.__stpics && /^\/api\/v1\/entries(\/[\w-]{1,64})?$/.test(path) && /^(post|patch)$/i.test(o?.method || "") && typeof o?.body === "string")
      return withPics(path, o).then(o2 => window.fetch(u, { ...o2, __stpics: 1 }));
    // always window: native fetch throws "illegal invocation" if someone calls it off another object
    const p = once(path, u, o, () => fetch0.apply(window, arguments));
    if (path.startsWith("/api/v1/") && !path.startsWith("/api/v1/media/")) {
      flying++;
      const done = () => { flying--; };
      p.then(done, done);
    }
    return p;
  };
  // the site's own "loading" bits: an empty route, a busy page, its little spinner
  const BUSY = ".st-route-pending,main[aria-busy=true],#root .st-daisy";
  const loading = () => flying > 0 || !document.getElementById("root")?.childElementCount || !!document.querySelector(BUSY);
  // the new page is ready when nothing's loading and nothing's been redrawn for a moment. or when we've waited enough
  function settle(max) {
    return new Promise(done => {
      const t0 = performance.now();
      let last = t0;
      const o = new MutationObserver(() => { last = performance.now(); });
      // only the site's own part: what we draw outside of it isn't the page still loading
      o.observe(document.getElementById("root") || document, { childList: true, subtree: true, characterData: true });
      const check = () => {
        const t = performance.now();
        if (t - t0 > max || (t - t0 > 40 && t - last > 60 && !loading())) {
          o.disconnect();
          done();
        } else setTimeout(check, 16);
      };
      setTimeout(check, 16);
    });
  }
  addEventListener("DOMContentLoaded", () => settle(1500).then(() => document.documentElement.removeAttribute("data-spaceten-load")));
  setTimeout(() => document.documentElement?.removeAttribute("data-spaceten-load"), 3000);

  // picked: the link we're already taking you through, so a second click on it doesn't fire twice
  let moving = false, picked = null;
  function smooth(change) {
    if (moving || typeof document.startViewTransition !== "function" || real.call(document) !== "visible") return void change();
    moving = true;
    try {
      const vt = document.startViewTransition(async () => {
        try { await change(); } catch {}
        // nothing on screen moves while we hold the picture, so not for long
        await settle(700);
      });
      // a skipped or timed out transition rejects these, no need to spam the console
      vt.ready.catch(() => {});
      vt.finished.catch(() => {}).finally(() => { moving = false; picked = null; });
    } catch {
      picked = null;
      moving = false;
      change();
    }
  }

  // a click on a link goes through the picture too. the click itself happens a frame later, once the old page is on the picture
  let passing = false;
  addEventListener("click", e => {
    if (passing || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !e.isTrusted) return;
    const a = e.composedPath().find(n => n instanceof HTMLAnchorElement);
    // double click on a link mid-transition: the first one is on its way already
    if (moving && a && a === picked) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    // a reply link opens its little box right here (see below), no page to move to
    if (!a?.href || (a.target && a.target !== "_self") || a.hasAttribute("download") || replyOf(a)) return;
    // "#" is a button dressed as a link or a jump inside the page. whoever made it handles the click (the name on top of our chat does)
    if (a.getAttribute("href").startsWith("#")) return;
    const u = new URL(a.href, location.href), rf = window.__st?.rf;
    // our own pages have a router of their own. a link on the site's page that leads to ours goes there too
    if (rf?.root && e.composedPath().includes(rf.root)) return;
    if (u.origin === location.origin && rf?.takes(u.pathname)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return rf.go(u.pathname + u.search + u.hash);
    }
    if (moving) return;
    if (u.origin !== location.origin || /^\/(api|public|assets)\//.test(u.pathname) || /^\/log(out|in)\b/.test(u.pathname)) return;
    if (u.pathname === location.pathname && u.search === location.search) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    smooth(() => {
      // the site may have redrawn the link away in that frame. a detached link goes nowhere, so do it by hand
      if (!a.isConnected) {
        history.pushState(null, "", u.pathname + u.search + u.hash);
        dispatchEvent(new PopStateEvent("popstate", { state: null }));
        return;
      }
      passing = true;
      try { a.click(); } finally { passing = false; }
    });
    if (moving) picked = a;
  }, true);

  // Cancel before the browser sends a GET. By NavigationStarting the request may
  // already be on the wire, and only the player window needs to load this page.
  const player = u => {
    if (u.origin !== location.origin || u.username || u.password ||
        !/^\/api\/v1\/apps\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\/play$/i.test(u.pathname)) return false;
    say({ t: "play", path: u.pathname + u.search + u.hash });
    return true;
  };
  window.navigation?.addEventListener("navigate", e => {
    if (e.cancelable && !e.defaultPrevented && e.downloadRequest == null && player(new URL(e.destination.url))) e.preventDefault();
  });

  // go to a page without reloading, so your music doesn't cut off
  Object.defineProperty(window, "__go", { value: p => {
    // paths come from notifications, i.e. from the server. only ever a page of this site
    let u = null;
    try { u = new URL(String(p), location.origin); } catch {}
    if (!u || u.origin !== location.origin) return;
    p = u.pathname + u.search + u.hash;
    if (player(u)) return;
    if (location.pathname + location.search === p) return;
    if (window.__st?.rf?.takes(u.pathname)) return window.__st.rf.go(p);
    smooth(() => {
      history.pushState(null, "", p);
      dispatchEvent(new PopStateEvent("popstate", { state: null }));
    });
  } });

  // back and forward, from the panel, alt+arrows and the side buttons of the mouse
  const step = d => {
    // the picture is only for the site's own pages. nowhere to go, another document or a page of ours: no point in holding the screen still
    const nav = window.navigation, to = nav?.entries()[nav.currentEntry?.index + d];
    if (!to?.sameDocument || !to.url || window.__st?.rf?.takes(new URL(to.url).pathname)) return history.go(d);
    smooth(() => new Promise(done => {
      // no popstate? drop the listener too, or it'd hang around for some later one
      const pop = () => { clearTimeout(t); done(); };
      const t = setTimeout(() => { removeEventListener("popstate", pop); done(); }, 500);
      addEventListener("popstate", pop, { once: true });
      history.go(d);
    }));
  };
  Object.defineProperty(window, "__nav", { value: d => d ? window.__st?.pages?.step(d) || step(d) : location.reload() });
  // alt+arrows are hotkeys now, you can change them in settings (panel.js)
  addEventListener("mouseup", e => {
    if (e.button !== 3 && e.button !== 4) return;
    e.preventDefault();
    window.__nav(e.button === 3 ? -1 : 1);
  }, true);

  // new posts and comments show up by themselves. we nudge the site's own data: it fetches the lists that are on screen again
  // and redraws them in place, the scroll and what you're typing stay put. nothing extra goes to the server
  let helper = null, nudged = 0;
  async function request() {
    if (helper !== null) return helper;
    try {
      const src = [...document.scripts].find(s => /\/assets\/index-[\w-]+\.js$/.test(s.src))?.src;
      const m = src && await import(src);
      // only if it still goes through fetch the way we expect, otherwise the nudge can't be caught
      helper = (m && Object.values(m).find(f => typeof f === "function" && String(f).includes("X-SpaceTen-Request") && String(f).includes('fetch("/api/v1"+'))) || false;
    } catch { helper = false; }
    return helper;
  }
  async function fresh(soon) {
    const st = window.__st;
    if (st?.keepup === false || st?.editing?.() || moving || real.call(document) !== "visible" || Date.now() - nudged < (soon ? 4000 : 20000)) return;
    if (/^\/(login|signup|banned|edit_|settings)/.test(location.pathname)) return;
    if (st?.rf?.takes(location.pathname)) return nudged = Date.now(), void st.rf.fresh();
    // half-typed comment or inline edit? a redraw could eat it, wait till the box is empty or left
    const el = document.activeElement;
    const box = el && (el.isContentEditable || el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && /^(text|search|url|email|tel)$/.test(el.type)));
    if (box && String(el.isContentEditable ? el.textContent : el.value).trim()) return;
    // stamp it before the await, so two calls at once don't both go
    nudged = Date.now();
    const f = await request();
    if (!f) return;
    // a made-up method: even if it ever slipped past us, the server would just say no
    try { await f(POKE.slice(7), "NUDGE", { __spaceten_fresh: 1 }); } catch {}
  }
  setInterval(() => fresh(false), 30000);
  let away = 0;
  addEventListener("blur", () => { away = Date.now(); });
  addEventListener("focus", () => { if (away && Date.now() - away > 15000) fresh(true); });

  // the app asks for something from the site on studio's behalf: the page already has your login, your proxy and a browser that trusts the site.
  // plain xhr, so nothing on the page dresses it up first
  if (window.__st) window.__st.pull = (id, path) => {
    const x = new XMLHttpRequest();
    const back = (ok, status, body) => say({ t: "pulled", id, ok, status, body });
    // only the site's own api. the url parser folds "..", "%2e" and "//host" tricks before we look
    let u = null;
    try { u = new URL(String(path), location.origin); } catch {}
    if (!u || u.origin !== location.origin || !u.pathname.startsWith("/api/v1/")) return back(false, 0, "");
    x.open("GET", u.href);
    x.timeout = 15000;
    x.onload = () => back(x.status >= 200 && x.status < 300, x.status, x.responseText);
    x.onerror = x.ontimeout = () => back(false, 0, "");
    x.send();
  };

  // a gallery for attachments in a post or message
  let unview = null;
  if (window.__st) window.__st.closeView = () => unview?.();
  if (window.__st) window.__st.view = (path, group = []) => {
    const media = raw => {
      try {
        const u = new URL(String(raw), location.origin);
        if (u.origin === location.origin && (u.pathname.startsWith("/api/v1/media/") ||
            /^\/api\/v1\/apps\/[\da-f-]{36}\/images\/[\da-f-]{36}$/i.test(u.pathname))) return u.href;
      } catch {}
    };
    const first = media(path);
    if (!first || !document.body) return;
    unview?.();
    const urls = [...new Set(group.map(media).filter(Boolean))];
    if (!urls.includes(first)) urls.unshift(first);
    const was = document.activeElement, box = document.createElement("div");
    box.className = "stq-view";
    box.tabIndex = -1;
    box.setAttribute("role","dialog");
    box.setAttribute("aria-modal","true");
    box.setAttribute("aria-label",T("картинка","picture"));
    box.style.cssText = "position:fixed;inset:0;z-index:2147483646;outline:none";
    const root = box.attachShadow({mode:"closed"}), css = document.createElement("style");
    css.textContent = `
      main{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;background:#08080be6;color:#fff;user-select:none;touch-action:none;font:14px "Segoe UI",sans-serif}
      img{max-width:94vw;max-height:calc(100vh - 124px);object-fit:contain;touch-action:none}
      footer{position:absolute;bottom:15px;display:flex;align-items:center;flex-wrap:wrap;justify-content:center;max-width:96vw;padding:4px;gap:3px;background:#1e1e22f5;border:1px solid #ffffff25;border-radius:12px}
      button{color:inherit;font:inherit;background:none;border:0;border-radius:8px;cursor:pointer;padding:7px 10px}
      button:hover,button:focus-visible{background:#ffffff24}
      button:disabled{opacity:.5}
      .edge{position:absolute;font-size:23px;background:#1e1e22cc;min-width:36px}
      .exit{right:12px;top:12px}.prev{left:12px}.next{right:12px}
      output{padding:0 10px;color:#ddd;font-variant-numeric:tabular-nums}
    `;
    const main = document.createElement("main"), img = new Image(), bar = document.createElement("footer"), pos = document.createElement("output");
    img.draggable = false;
    img.alt = T("картинка","picture");
    main.append(img,bar);
    root.append(css,main);
    const button = (text, fn, label, cls) => {
      const b = document.createElement("button");
      b.textContent = text;
      b.title = b.ariaLabel = label || text;
      b.type = "button";
      if (cls) b.className = "edge "+cls;
      b.onclick = fn;
      (cls ? main : bar).append(b);
      return b;
    };
    let i = urls.indexOf(first), scale = 1, x = 0, y = 0, drag = null;
    const clamp = (n, limit) => Math.max(-limit, Math.min(n, limit));
    const paint = () => {
      x = clamp(x,Math.max(0,(img.clientWidth*scale-innerWidth)/2+24));
      y = clamp(y,Math.max(0,(img.clientHeight*scale-innerHeight)/2+62));
      img.style.transform = "translate("+x+"px,"+y+"px) scale("+scale+")";
      img.style.cursor = drag ? "grabbing" : scale > 1 ? "grab" : "zoom-in";
      reset.textContent = Math.round(scale*100)+"%";
    };
    function zoom(next, dx = 0, dy = 0) {
      next = Math.min(8,Math.max(1,next));
      x = next === 1 ? 0 : dx + (x-dx)*next/scale;
      y = next === 1 ? 0 : dy + (y-dy)*next/scale;
      scale = next;
      paint();
    }
    const turn = d => {
      i = (i+d+urls.length)%urls.length;
      drag = null;
      zoom(1);
      img.src = urls[i];
      pos.textContent = (i+1)+" / "+urls.length;
      img.alt = T("картинка","picture");
    };
    const close = unview = () => {
      unview = null;
      removeEventListener("keydown", key, true);
      removeEventListener("resize", paint);
      removeEventListener("popstate",close);
      window.navigation?.removeEventListener("navigate",close);
      box.remove();
      was?.focus?.({preventScroll:true});
    };
    button("×", close, T("закрыть","close"),"exit");
    if (urls.length > 1) {
      button("‹",()=>turn(-1),T("назад","previous"),"prev");
      button("›",()=>turn(1),T("дальше","next"),"next");
      bar.append(pos);
    }
    button("−",()=>zoom(scale/1.25),T("уменьшить","zoom out"));
    const reset = button("100%",()=>zoom(1),T("вписать в окно","fit to window"));
    button("+",()=>zoom(scale*1.25),T("увеличить","zoom in"));
    const label = T("копировать","copy");
    let feedback;
    const copy = button(label, async () => {
      copy.disabled = true;
      try {
        if (!img.naturalWidth || img.naturalWidth*img.naturalHeight > 32000000) throw Error();
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext("2d").drawImage(img,0,0);
        const png = new Promise((ok,no)=>canvas.toBlob(b => b ? ok(b) : no(Error()), "image/png"));
        await navigator.clipboard.write([new ClipboardItem({"image/png":png})]);
        copy.textContent = T("скопировано","copied");
      } catch { copy.textContent = T("не скопировалось","copy failed"); }
      copy.disabled = false;
      clearTimeout(feedback);
      feedback = setTimeout(()=>copy.textContent=label,1800);
    });
    const save = button(T("скачать","download"), async () => {
      const u = new URL(urls[i]);
      save.disabled = true;
      try {
        const r = await fetch(u.href, {credentials:"same-origin"});
        if (!r.ok) throw Error();
        const blob = await r.blob(), ext = (blob.type.split("/")[1] || "").split("+")[0].replace(/[^a-z0-9]/g, "").replace("jpeg","jpg") || "png";
        const a = document.createElement("a"), href = URL.createObjectURL(blob);
        a.href = href;
        a.download = "spaceten-" + u.pathname.split("/").pop().slice(0,8) + "." + ext;
        a.click();
        setTimeout(() => URL.revokeObjectURL(href),60000);
        save.textContent = T("скачать","download");
      } catch { save.textContent = T("ещё раз","try again"); }
      save.disabled = false;
    });
    function key(e) {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") turn(-1);
      else if (e.key === "ArrowRight") turn(1);
      else if (e.key === "+" || e.key === "=") zoom(scale*1.25);
      else if (e.key === "-") zoom(scale/1.25);
      else if (e.key === "0") zoom(1);
      else if (e.ctrlKey && e.code === "KeyC") copy.click();
      else if (e.key === "Tab" && !e.ctrlKey) {
        const buttons = [...root.querySelectorAll("button:enabled")], n = buttons.indexOf(root.activeElement);
        buttons[(n + (e.shiftKey ? -1 : 1) + buttons.length)%buttons.length].focus();
      } else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    main.onwheel = e => { e.preventDefault(); zoom(scale*(e.deltaY<0?1.2:1/1.2),e.clientX-innerWidth/2,e.clientY-innerHeight/2); };
    main.onclick = e => { if (e.target === main) close(); };
    img.onpointerdown = e => {
      if (e.button) return;
      img.setPointerCapture(e.pointerId);
      drag = { ax:e.clientX, ay:e.clientY, x,y };
    };
    img.onpointermove = e => {
      if (!drag || scale === 1) return;
      x = drag.x+e.clientX-drag.ax;
      y = drag.y+e.clientY-drag.ay;
      paint();
    };
    img.onpointerup = e => {
      if (!drag) return;
      const click = Math.hypot(e.clientX-drag.ax,e.clientY-drag.ay)<4;
      drag = null;
      if (click) zoom(scale === 1 ? 2 : 1,e.clientX-innerWidth/2,e.clientY-innerHeight/2);
      else paint();
    };
    img.onpointercancel = () => { drag=null; paint(); };
    img.onerror = () => img.alt = T("картинка не открылась","couldn't open the picture");
    img.onload = paint;
    addEventListener("keydown",key,true);
    addEventListener("resize",paint);
    addEventListener("popstate",close);
    window.navigation?.addEventListener("navigate",close);
    document.body.append(box);
    box.focus({preventScroll:true});
    turn(0);
    ease(box,[{opacity:0},{opacity:1}],130);
  };

  // a few site links send you off to a separate page just to type a comment: "reply" under a comment on themed profiles,
  // "add comment" under comments and "post forum reply" in a topic. here they open a little box right where you are.
  // it posts exactly what the site's own form would, and only when you hit send
  const T = (ru, en) => window.__sttr === "en" ? en : ru;
  const ID = /^[\w-]{1,64}$/;
  // what such a link would do, or null. the page-transition click above asks too, so it leaves these alone
  function replyOf(a) {
    if (!a?.href || a.origin !== location.origin) return null;
    let u = null;
    try { u = new URL(a.href); } catch { return null; }
    const q = u.searchParams;
    if (a.classList.contains("st-classic-button") && q.get("parent")) {
      const res = q.get("resource"), target = q.get("target"), parent = q.get("parent");
      if (q.get("edit") || !["people", "entries"].includes(res) || !ID.test(target) || !ID.test(parent)) return null;
      const home = a.closest(".st-comment-main, article, td:last-child") || a.parentElement;
      return { res, target, parent, who: q.get("author") || "", home, after: home.querySelector(":scope > .st-comment-footer") };
    }
    // "add comment" under a profile's, entry's or layout's comments
    // the native box has a button, profiles a plain link next to "view all" that goes to the same page
    const add = (a.classList.contains("st-classic-button") && a.closest(".st-native-comment-actions")) ||
      (a.parentElement?.classList.contains("st-profile-comment-nav") && /^(add comment|добавить комментарий)$/i.test(a.textContent.trim()) && a.parentElement);
    let m = add && /^\/(profile|blog|bulletin|layouts)\/([^/]+)\/comments\/?$/.exec(u.pathname);
    if (m && !u.search) {
      let key = m[2];
      try { key = decodeURIComponent(key); } catch { return null; }
      if (!/^[\w.-]{1,64}$/.test(key)) return null;
      return { res: m[1] === "profile" ? "people" : "entries", target: key, parent: null, who: "", home: add.parentElement, after: add };
    }
    // "post forum reply" in a topic
    m = /^\/forum\/reply\/([\w-]{1,64})\/?$/.exec(u.pathname);
    const head = m && a.closest(".legacy-replies-heading");
    if (head && !u.search) return { res: "entries", target: m[1], parent: null, forum: true, who: "", home: head.parentElement, after: head };
    return null;
  }
  // a profile link names the person, the api wants their id
  const ids = new Map();
  async function idOf(name) {
    if (/^[0-9a-f-]{36}$/i.test(name)) return name;
    if (!ids.has(name)) {
      const r = await fetch("/api/v1/people/" + encodeURIComponent(name), { credentials: "same-origin" });
      const id = r.ok ? (await r.json())?.id : null;
      if (typeof id !== "string" || !ID.test(id)) throw Error(r.status || "?");
      ids.set(name, id);
    }
    return ids.get(name);
  }
  // pictures go up the way the site sends them: the file first, then wait till the server has chewed it
  const PICS = /^image\/(jpeg|png|webp|gif)$/, PIC_MAX = 10 << 20, PIC_N = 4;
  async function upload(file) {
    const fd = new FormData();
    fd.set("file", file);
    const r = await fetch("/api/v1/media", { method: "POST", credentials: "same-origin", headers: { "X-SpaceTen-Request": "1" }, body: fd });
    const d = await r.json().catch(() => null), id = r.ok ? d?.id : null;
    // this text goes straight to the person, a bare "413" tells them nothing
    if (typeof id !== "string" || !ID.test(id)) throw Error(r.status === 429 ? T("слишком часто, подожди немного", "too fast, wait a bit")
      : !r.ok && typeof d?.detail === "string" && d.detail ? d.detail : T("картинка не загрузилась, сайт ответил ", "the picture didn't upload, the site said ") + r.status);
    for (let i = 0; i < 37; i++) {
      // a small one is often ready right away
      await new Promise(k => setTimeout(k, i < 3 ? 200 : i < 12 ? 450 : 950));
      const s = await fetch("/api/v1/media/" + id + "/status", { credentials: "same-origin" }).then(x => x.ok ? x.json() : null).catch(() => null);
      if (s?.state === "ready") return id;
      if (s?.state === "rejected") throw Error(T("картинку не приняли", "the picture was rejected"));
    }
    throw Error(T("картинка ещё обрабатывается, попробуй ещё раз", "the picture is still processing, try again"));
  }
  // stickers.js sends pictures the same way
  if (window.__st) window.__st.upload = upload;
  addEventListener("click", e => {
    if (e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
    const way = e.composedPath(), a = way.find(n => n instanceof HTMLAnchorElement);
    const r0 = replyOf(a), ours = window.__st?.rf?.root;
    // our own pages have their own comment box
    if (!r0 || !r0.home || (ours && way.includes(ours))) return;
    const { res, parent, who, home, after } = r0;
    e.preventDefault();
    e.stopImmediatePropagation();
    const was = home.querySelector(":scope > .stq-reply");
    if (was) return was.querySelector("textarea").focus();
    const f = document.createElement("form"), t = document.createElement("textarea"), go = document.createElement("button"), no = document.createElement("button"), err = document.createElement("span");
    // the site's own reply form, same classes, so the profile's theme dresses it like the rest
    f.className = "stq-reply st-form st-reply-form";
    t.maxLength = 10000;
    t.rows = parent ? 3 : 4;
    t.placeholder = parent ? T("ответ для ", "reply to ") + who : r0.forum ? T("твой ответ в теме", "your reply") : T("твой комментарий", "your comment");
    t.style.width = "100%";
    t.style.boxSizing = "border-box";
    go.type = "submit";
    go.className = "st-classic-button";
    const label = parent || r0.forum ? T("Ответить", "Post Reply") : T("Добавить комментарий", "Add Comment");
    go.textContent = label;
    no.type = "button";
    no.className = "st-classic-button";
    no.textContent = T("Отмена", "Cancel");
    // picked pictures, shown like the site's own form shows them. the forum takes text only
    // up: pictures that made it already, so a second try doesn't send them again
    const files = [], urls = [], up = new Map();
    const grid = document.createElement("div"), pick = document.createElement("input"), lab = document.createElement("label");
    grid.className = "st-comment-upload-grid";
    pick.type = "file";
    pick.accept = "image/jpeg,image/png,image/webp,image/gif";
    pick.multiple = true;
    lab.append(T("Прикрепить картинки (до 4) ", "Attach images (optional, up to 4) "), pick);
    const show = () => {
      urls.forEach(u => URL.revokeObjectURL(u));
      urls.length = 0;
      grid.replaceChildren(...files.map((file, i) => {
        const th = document.createElement("div"), img = document.createElement("img"), x = document.createElement("button");
        th.className = "st-comment-upload-thumb";
        urls.push(img.src = URL.createObjectURL(file));
        img.alt = img.title = file.name;
        x.type = "button";
        x.textContent = "×";
        x.title = T("убрать картинку", "Remove image");
        x.onclick = () => { files.splice(i, 1); show(); };
        th.append(img, x);
        return th;
      }));
      grid.hidden = !files.length;
      lab.hidden = files.length >= PIC_N;
    };
    const add = list => {
      err.textContent = "";
      for (const file of list) {
        if (files.length >= PIC_N) { err.textContent = T("не больше 4 картинок", "4 pictures at most"); break; }
        if (!PICS.test(file.type) || !file.size || file.size > PIC_MAX) { err.textContent = T("только jpg, png, webp или gif до 10 мб", "only jpg, png, webp or gif up to 10 mb"); continue; }
        files.push(file);
      }
      show();
    };
    pick.onchange = () => { add([...pick.files || []]); pick.value = ""; };
    // pasting or dropping a picture into the box attaches it too
    t.addEventListener("paste", k => {
      const got = [...k.clipboardData?.files || []].filter(x => PICS.test(x.type));
      if (r0.forum || !got.length) return;
      k.preventDefault();
      add(got);
    });
    t.addEventListener("dragover", k => { if (!r0.forum && k.dataTransfer?.types.includes("Files")) k.preventDefault(); });
    t.addEventListener("drop", k => {
      const got = [...k.dataTransfer?.files || []].filter(x => PICS.test(x.type));
      if (r0.forum || !got.length) return;
      k.preventDefault();
      add(got);
    });
    let off = false;
    const gone = () => { off = true; urls.forEach(u => URL.revokeObjectURL(u)); f.remove(); };
    no.onclick = gone;
    t.addEventListener("keydown", k => {
      k.stopPropagation();
      if (k.key === "Escape") gone();
      // the same as in the chat: enter sends, shift+enter is a new line
      if (k.key === "Enter" && !k.shiftKey && !k.isComposing) {
        k.preventDefault();
        f.requestSubmit();
      }
    });
    f.onsubmit = async k => {
      k.preventDefault();
      const body = t.value.trim();
      if ((!body && !files.length) || go.disabled) return;
      go.disabled = true;
      err.textContent = "";
      try {
        const target = res === "people" ? await idOf(r0.target) : r0.target;
        // sent only now: a box you cancel leaves nothing on the server
        const media = [];
        for (const file of files) {
          go.textContent = T("загружаю картинки… ", "uploading… ") + (media.length + 1) + "/" + files.length;
          if (!up.has(file)) up.set(file, await upload(file));
          // cancelled while the pictures were on their way: then nothing gets posted
          if (off) return;
          media.push(up.get(file));
        }
        if (off) return;
        // the forum sends just the text, everything else the full form
        const r = await fetch("/api/v1/" + res + "/" + target + "/comments", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-SpaceTen-Request": "1" },
          body: JSON.stringify(r0.forum ? { body } : { body, media, parent_id: parent }),
        });
        if (!r.ok) {
          let m = "";
          try { m = (await r.json()).detail; } catch {}
          throw Error(typeof m === "string" && m ? m : r.status);
        }
        gone();
        dispatchEvent(new Event("spaceten:comment-posted"));
        fresh(true);
      } catch (x) {
        err.textContent = T("не ушло: ", "didn't go through: ") + x.message;
      }
      go.textContent = label;
      go.disabled = false;
    };
    const acts = document.createElement("div");
    acts.className = "st-actions";
    acts.append(go, no, err);
    err.style.color = "#e0435a";
    err.setAttribute("role", "alert");
    show();
    r0.forum ? f.append(t, acts) : f.append(t, lab, grid, acts);
    after && after.parentNode === home ? after.after(f) : home.append(f);
    ease(f, [{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], 160);
    t.focus();
  }, true);

  // "insert picture" in the blog editor: the picture goes up now and lands in the text where the cursor is,
  // no html to write. on save it's attached to the post too (see withPics), the site shows attached pictures to everyone
  const POST_EDIT = /^\/(create_blog|edit_blog\/[\w-]+)\/?$/;
  function blogPics() {
    if (!POST_EDIT.test(location.pathname)) return;
    const body = document.querySelector("form textarea[name=body]");
    if (!body || body.parentElement.querySelector(".stq-pic")) return;
    const row = document.createElement("div"), btn = document.createElement("button"), pick = document.createElement("input"), say = document.createElement("small");
    row.className = "stq-pic";
    row.style.margin = "4px 0";
    btn.type = "button";
    btn.textContent = T("Вставить картинку", "Insert picture");
    pick.type = "file";
    pick.accept = "image/jpeg,image/png,image/webp,image/gif";
    pick.multiple = true;
    pick.hidden = true;
    say.style.marginLeft = ".6em";
    const hint = () => T("до 4 на запись, можно вставить через ctrl+v или перетащить в текст", "up to 4 per post, paste with ctrl+v or drop into the text too");
    say.textContent = hint();
    btn.onclick = () => pick.click();
    const put = async list => {
      list = list.filter(f => PICS.test(f.type) && f.size && f.size <= PIC_MAX);
      if (!list.length) { say.textContent = T("только jpg, png, webp или gif до 10 мб", "only jpg, png, webp or gif up to 10 mb"); return; }
      btn.disabled = true;
      try {
        for (const [i, f] of list.entries()) {
          if ([...body.value.matchAll(/\/api\/v1\/media\//g)].length >= PIC_N) throw Error(T("в записи уже 4 картинки", "the post has 4 pictures already"));
          say.textContent = T("загружаю ", "uploading ") + (i + 1) + "/" + list.length + "…";
          const id = await upload(f);
          inlined.add(id);
          // its own line, where the cursor was
          const at = body.selectionEnd ?? body.value.length;
          const pre = at && body.value[at - 1] !== "\n" ? "\n" : "";
          body.setRangeText(pre + '<img src="/api/v1/media/' + id + '" alt="">\n', at, at, "end");
          body.dispatchEvent(new Event("input", { bubbles: true }));
        }
        say.textContent = hint();
      } catch (x) {
        say.textContent = T("не вышло: ", "didn't work: ") + x.message;
      }
      btn.disabled = false;
      body.focus();
    };
    pick.onchange = () => { put([...pick.files || []]); pick.value = ""; };
    body.addEventListener("paste", k => {
      const got = [...k.clipboardData?.files || []].filter(x => PICS.test(x.type));
      if (!got.length) return;
      k.preventDefault();
      put(got);
    });
    body.addEventListener("dragover", k => { if (k.dataTransfer?.types.includes("Files")) k.preventDefault(); });
    body.addEventListener("drop", k => {
      const got = [...k.dataTransfer?.files || []].filter(x => PICS.test(x.type));
      if (!got.length) return;
      k.preventDefault();
      put(got);
    });
    row.append(btn, pick, say);
    body.after(row);
  }
  // a picture that's in the post's text is attached too, and the site shows attached ones again under the post.
  // once is enough: drop the repeat from that grid
  function noTwice() {
    if (!/^\/blog\/[\w-]+\/?$/.test(location.pathname)) return;
    for (const grid of document.querySelectorAll(".st-media")) {
      const text = grid.closest(".blog-content, .blog-entry, article")?.querySelector(".st-body");
      if (!text) continue;
      const inText = new Set([...text.querySelectorAll("img")].map(i => i.getAttribute("src")));
      let left = 0;
      for (const img of grid.querySelectorAll("img")) {
        const cell = img.closest(".st-media > *") || img;
        if (cell === grid) continue;
        const dup = inText.has(img.getAttribute("src"));
        // the site styles these cells with display, which beats [hidden]
        const want = dup ? "none" : "";
        if (cell.style.display !== want) cell.style.display = want;
        if (!dup) left++;
      }
      const box = grid.parentElement?.classList.contains("st-comment-media") ? grid.parentElement : grid;
      const all = left ? "" : "none";
      if (box.style.display !== all) box.style.display = all;
    }
  }
  // our own pages do both themselves, the site's page is hidden under them
  const ours = () => !!window.__st?.rf?.takes(location.pathname);
  setInterval(() => { if (!ours()) { blogPics(); noTwice(); } }, 700);

  // double click a chat message to reply to it, same as its little reply arrow
  addEventListener("dblclick", e => {
    if (e.button !== 0) return;
    const path = e.composedPath();
    const box = path.find(n => n instanceof Element && n.matches(".legacy-messenger .msg-box"));
    if (!box) return;
    // links, pictures, buttons and reactions keep their own double click
    if (path.some(n => n instanceof Element && n !== box && box.contains(n) && n.matches("a,button,img,video,audio,iframe,input,textarea,.msg-reactions,[contenteditable]"))) return;
    const btn = box.querySelector(".msg-action-btn:not([aria-haspopup])");
    if (!btn || btn.disabled) return;
    getSelection()?.removeAllRanges();
    btn.click();
  }, true);

  // the site's own notification categories
  const GROUPS = ["activity", "friends", "relationships"];
  // only skip what's actually in front of you, not every other chat or activity tab
  function looking(group, id) {
    if (!document.hasFocus() || window.__st?.cover?.()) return false;
    const path = location.pathname.replace(/\/$/, "");
    if (group === "messages") return path === "/messenger/" + id;
    return path === "/activity" && (new URLSearchParams(location.search).get("category") || "activity") === group;
  }

  // avatars, cropped square and turned into png, cause windows can't load them from the web
  const pics = new Map();
  // the promise goes in the cache, so the same face asked twice at once (toast + panel row) is fetched once
  function pic(id) {
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return Promise.resolve("");
    let p = pics.get(id);
    if (!p) {
      if (pics.size > 60) pics.clear();
      p = (async () => {
        const r = await fetch("/api/v1/media/" + id, { credentials: "same-origin" });
        if (!r.ok) throw 0;
        const b = await createImageBitmap(await r.blob());
        try {
          const c = document.createElement("canvas"), n = Math.min(b.width, b.height);
          c.width = c.height = 96;
          c.getContext("2d").drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, 96, 96);
          return c.toDataURL("image/png").split(",")[1];
        } finally { b.close(); }
      })().catch(() => {
        // failed ones aren't kept, next time we try again
        if (pics.get(id) === p) pics.delete(id);
        return "";
      });
      pics.set(id, p);
    }
    return p;
  }

  // lastMe: the socket reconnects and we ask who you are again. till the answer comes it's still you for the follow list
  let me = null, lastMe = null;

  // tells the panel who you are. the mood and status are there too, so it knows when they change
  let told = "";
  const out = () => {
    me = lastMe = null;
    window.__st?.closeMini?.();
    window.__st?.activity?.logout();
    window.__st?.dismissAlerts?.();
    window.__st?.pages?.reset();
    window.__st?.settingsAvatar?.("");
    if (told !== "out") say({ t: "me" });
    if (told !== "out") say({ t: "who", list: [], n: 0 });
    if (told !== "out") say({ t: "online", list: [], n: 0 });
    online = "";
    told = "out";
  };
  async function hello() {
    me ??= (await get("/auth/me")).id;
    window.__st?.pages?.identify(me);
    const p = await get("/people/" + me);
    const s = JSON.stringify([p.id, p.display_name, p.username, p.mood, p.status, p.avatar_id]);
    if (s === told) return;
    const image = await pic(p.avatar_id);
    told = s;
    window.__st?.settingsAvatar?.(image);
    say({ t: "me", name: p.display_name || p.username, path: "/profile/" + encodeURIComponent(p.username), mood: p.mood ?? "", status: p.status ?? "", image });
  }
  // mood.js needs the same things, no point in writing them twice
  if (window.__st) Object.assign(window.__st, { get, hello, account: async () => me ??= live ? (await get("/auth/me")).id : null });

  // an answer you typed right into a notification. goes out exactly like the site sends it
  if (window.__st) window.__st.reply = async (chat, text) => {
    let ok = false;
    try {
      const r = await fetch("/api/v1/chat/conversations/" + encodeURIComponent(chat) + "/messages", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-SpaceTen-Request": "1" },
        body: JSON.stringify({ client_id: crypto.randomUUID(), body: text, reply_to: null, media: [] }),
      });
      ok = r.ok;
    } catch {}
    say({ t: "sent", ok, chat, text: ok ? "" : text });
  };

  // the activity badge goes out once you've been to the activity page, and only lights up again for stuff that came after.
  // the site itself counts until you click every single one, which nobody does. this stays here, the server isn't told anything
  let mail = 0, newest = 0;
  const visitKey = () => "spaceten-desktop:visit:" + me;
  const visited = () => +localStorage.getItem(visitKey()) || 0;
  const visit = () => {
    if (!me || !/^\/activity/.test(location.pathname) || !document.hasFocus()) return;
    // the site's clock, not this computer's: a pc that runs late would count stuff you've already seen
    localStorage.setItem(visitKey(), Math.max(Date.now(), newest));
    count(mail, 0);
  };
  addEventListener("focus", () => setTimeout(visit));

  // friends who are online right now, for the row in the panel. one small request a minute, and only while you're logged in
  let online = "";
  async function friends() {
    if (!live || !me || window.__st?.friends === false) return;
    const who = me, list = (await get("/people/" + who + "/friends")).filter(p => p.online);
    // logged out meanwhile? these aren't your friends anymore
    if (me !== who) return;
    const s = JSON.stringify(list.map(p => p.id));
    if (s === online) return;
    online = s;
    const faces = await Promise.all(list.slice(0, 5).map(async p => ({ name: p.display_name || p.username || "?", path: "/profile/" + encodeURIComponent(p.username), image: await pic(p.avatar_id) })));
    say({ t: "online", list: faces, n: list.length });
  }
  setInterval(() => friends().catch(() => {}), 60000);
  if (window.__st) window.__st.friendsNow = () => { online = ""; friends().catch(() => {}); };

  // follow someone: their new blog entries, bulletins and forum topics come as notifications.
  // the list lives here, per account. we only read the site's public lists, nothing gets written
  const KINDS = { blog: "/blog/", bulletin: "/bulletin/", forum: "/forum/topic/" };
  const followKey = () => "spaceten-desktop:follow:" + (me ?? lastMe);
  const following = () => {
    try { const l = JSON.parse(localStorage.getItem(followKey())); return Array.isArray(l) ? l : []; } catch { return []; }
  };
  const keep = list => localStorage.setItem(followKey(), JSON.stringify(list.slice(0, 30)));
  let watching = false;
  async function watch() {
    if (!live || !me || watching) return;
    watching = true;
    try {
      for (const f of following()) {
        for (const [kind, at] of Object.entries(KINDS)) {
          let items = [];
          try { items = await get("/entries?" + new URLSearchParams({ kind, compact: "true", author: f.id, page: 1 })); } catch { continue; }
          if (!Array.isArray(items)) continue;
          // it could have been unfollowed while we were busy
          const list = following(), x = list.find(y => y.id === f.id);
          if (!x) break;
          x.seen ??= {};
          const was = x.seen[kind];
          const newest = Math.max(was || 0, ...items.map(i => Date.parse(i.created_at) || 0));
          // the first look only takes notes, old stuff isn't news
          const fresh = was === undefined ? [] : items.filter(i => Date.parse(i.created_at) > was).slice(0, 3);
          x.seen[kind] = newest;
          keep(list);
          for (const i of fresh.reverse()) {
            say({ t: "toast", group: "follow", tag: String(i.id), name: i.display_name || i.username || f.name, kind: "follow." + kind, title: (i.title || i.preview || "").slice(0, 120), path: at + i.id, avatar: i.avatar_id ?? "", image: await pic(i.avatar_id) });
          }
        }
      }
    } finally {
      watching = false;
    }
  }
  setTimeout(() => watch().catch(() => {}), 20000);
  setInterval(() => watch().catch(() => {}), 300000);
  if (window.__st) Object.assign(window.__st, {
    following: () => me ?? lastMe ? following().map(f => ({ id: f.id, name: f.name })) : [],
    unfollow: id => { keep(following().filter(f => f.id !== id)); bell(); },
    follows: id => following().some(f => f.id === id),
    // on and off with one call, says which one it is now
    follow: p => {
      if (!(me ?? lastMe)) {
        // right after a load we don't know yet whose list it is. ask first, or it'd be written down for nobody
        get("/auth/me").then(d => {
          me ??= d.id;
          if (!following().some(f => f.id === p.id)) keep([{ id: p.id, name: p.username }, ...following()]);
          return watch();
        }).catch(() => {});
        return true;
      }
      const list = following(), on = list.some(f => f.id === p.id);
      keep(on ? list.filter(f => f.id !== p.id) : [{ id: p.id, name: p.username }, ...list]);
      if (!on) watch().catch(() => {});
      return !on;
    },
    watchNow: () => watch().catch(() => {}),
  });

  // the link on someone's profile: one more line in their own "contacting" box, with the site's own icon, so it looks like it was always there
  let them = null;
  const contact = () => (document.querySelector(".st-layout-boundary")?.shadowRoot ?? document).querySelector(".st-profile-contact");
  const bell = () => {
    const box = contact();
    let row = box?.querySelector(":scope > .stq-follow");
    if (!them || !box) return row?.remove();
    if (!row) {
      row = document.createElement("div");
      row.className = "f-row stq-follow";
      const col = document.createElement("div"), a = document.createElement("a"), icon = document.createElement("img");
      col.className = "f-col";
      icon.className = "icon";
      icon.alt = "";
      icon.src = "/public/icons/bell.png";
      a.href = "#";
      a.append(icon, document.createElement("span"));
      a.addEventListener("click", e => {
        e.preventDefault();
        if (!them) return;
        const list = following(), on = list.some(f => f.id === them.id);
        keep(on ? list.filter(f => f.id !== them.id) : [{ id: them.id, name: them.username }, ...list]);
        bell();
        // a fresh follow takes its first notes right away
        if (!on) watch().catch(() => {});
      });
      col.append(a);
      row.append(col);
      box.append(row);
    }
    const on = following().some(f => f.id === them.id), a = row.querySelector("a");
    const text = on ? T("Слежу за записями ✓", "Following posts ✓") : T("Следить за записями", "Follow posts");
    if (a.lastChild.textContent !== text) a.lastChild.textContent = text;
    a.title = T("новые записи в блоге, бюллетени и темы на форуме придут уведомлением", "new blog entries, bulletins and forum topics come as notifications");
  };
  let asked = "";
  async function profile() {
    // our own profile page has no such line, so don't ask for the person a second time
    const m = !ours() && /^\/profile\/([^/?#]+)\/?$/.exec(location.pathname);
    let name = "";
    try { name = m ? decodeURIComponent(m[1]) : ""; } catch { name = m[1]; }
    if (name === asked) return bell();
    asked = name;
    them = null;
    bell();
    if (!name) return;
    // the socket isn't up yet (fresh load right onto a profile) or you're logged out: look again next tick, it's free
    if (!live) return void (asked = "");
    try {
      me ??= (await get("/auth/me")).id;
      const p = await get("/people/" + encodeURIComponent(name));
      if (asked !== name || !p?.id || p.id === me) return;
      them = { id: p.id, username: p.username || name };
    } catch (x) {
      // network hiccup or the site's busy: one more try in a bit. a 4xx (no such person) stays as is
      if (!/^4\d\d$/.test(x?.message)) setTimeout(() => { if (asked === name && !them) asked = ""; }, 30000);
    }
    bell();
  }
  setInterval(() => profile().catch(() => {}), 700);

  // the panel highlights the section you're in
  let place = "";
  const where = () => {
    const p = location.pathname;
    if (p === place) return;
    // just left the page where you edit yourself
    if (/^\/(edit_|settings)/.test(place) && live) hello().catch(() => {});
    place = p;
    window.__st?.pages?.update();
    say({ t: "at", path: p });
    visit();
  };
  where();
  window.navigation?.addEventListener("currententrychange", () => setTimeout(where));
  addEventListener("popstate", () => setTimeout(where));

  // which chats got new messages since last time. `old` is empty on the very first run, then we just take notes and stay quiet
  async function chats(old, next) {
    const list = await get("/chat/conversations");
    const fresh = [], wrote = list.filter(c => c.unread && !c.muted);
    const faces = wrote.slice(0, 2).map(async c => ({ name: c.display_name || c.username || "?", path: "/messenger/" + c.id, image: await pic(c.avatar_id) }));
    say({ t: "who", list: await Promise.all(faces), n: wrote.length });
    for (const c of list) {
      const n = c.unread ?? 0, was = old?.chats?.[c.id] ?? 0;
      if (n) next.chats[c.id] = n;
      if (old && !c.muted && n > was && !looking("messages", c.id)) fresh.push([c, n - was]);
    }
    const gone = Object.keys(old?.chats ?? {}).filter(id => !next.chats[id]);
    if (gone.length) say({ t: "gone", group: "messages", tags: gone });
    if (!fresh.length) return;
    // only the site's own messenger already plays a sound
    const quiet = document.hasFocus() && /^\/messenger(\/(?!new)|$)/.test(location.pathname) && !ours();
    if (fresh.length > 3) return say({ t: "many", group: "messages", n: fresh.length, quiet, path: "/messenger" });
    for (const [c, n] of fresh) {
      let text = [];
      try {
        const d = await get("/chat/conversations/" + c.id + "/messages");
        text = d.messages.filter(m => m.sender_id !== me && !m.deleted_at).slice(-Math.min(n, 3))
          .map(m => (m.body ?? "").trim().slice(0, 300) || (m.media?.length ? null : "")).filter(x => x !== "");
      } catch {}
      if (looking("messages", c.id)) continue;
      say({ t: "toast", group: "messages", tag: c.id, name: c.display_name || c.username || "", text, n, quiet, path: "/messenger/" + c.id, avatar: c.avatar_id ?? "", image: await pic(c.avatar_id) });
    }
  }

  // same thing for likes, comments, friend requests and so on
  async function news(g, old, next) {
    const { items, next_before } = await get("/notifications?category=" + g);
    const shown = window.__st?.activity?.news(g, items, next_before);
    const was = old?.at?.[g] ?? 0;
    const fresh = old ? items.filter(x => !x.read_at && !x.seen_at && Date.parse(x.created_at) > was) : [];
    next.at[g] = Math.max(was, ...items.map(x => Date.parse(x.created_at) || 0));
    newest = Math.max(newest, next.at[g]);
    // for the badge: not opened yet and newer than your last look at the activity page
    const since = visited();
    const n = items.filter(x => !x.read_at && Date.parse(x.created_at) > since).length;
    if (!fresh.length || looking(g) || (shown && document.hasFocus() && !window.__st?.cover?.())) return n;
    if (fresh.length > 3) return say({ t: "many", group: g, n: fresh.length, path: g === "activity" ? "/activity" : "/activity?category=" + g }), n;
    for (const x of fresh.reverse()) {
      say({ t: "toast", group: g, tag: x.id, name: x.display_name || "", kind: x.kind, service: x.service_message ?? "", path: x.path, avatar: x.avatar_id ?? "", image: await pic(x.avatar_id) });
    }
    return n;
  }

  // something changed: update the counter, figure out what's new, write it down.
  // notes live in localStorage, so stuff you missed while the app was off still shows up
  async function sync(d) {
    const counts = d.counts ?? await get("/notifications/summary");
    me ??= (await get("/auth/me")).id;
    window.__st?.activity?.counts(counts, me);
    mail = counts.messages | 0;
    visit();
    // nobody ever looked at activity on this account in the app: the site's own number, as before
    if (!visited()) count(mail, GROUPS.reduce((s, g) => s + (counts[g] | 0), 0));
    if (told === "" || told === "out") hello().catch(() => {});
    if (!online) friends().catch(() => {});
    const key = "spaceten-desktop:" + me;
    let old = null;
    try { old = JSON.parse(localStorage.getItem(key)); } catch {}
    const next = { chats: {}, at: { ...old?.at } };
    const keep = [];
    if (counts.messages || Object.keys(old?.chats ?? {}).length) {
      keep.push(chats(old, next).catch(() => { next.chats = old?.chats ?? {}; }));
    } else say({ t: "who", list: [], n: 0 });
    const other = [];
    for (const g of GROUPS) {
      if (counts[g]) other.push(news(g, old, next).catch(() => counts[g] | 0));
      else say({ t: "gone", group: g });
    }
    await Promise.all(keep);
    const n = (await Promise.all(other)).reduce((s, n) => s + (n | 0), 0);
    if (visited()) count(mail, n);
    // you were looking at activity while this was on its way
    visit();
    localStorage.setItem(key, JSON.stringify(next));
  }

  // one at a time. while we're busy only the newest update matters, so the rest get dropped
  let last = "", rev = "", wait = null, busy = false;
  async function inbox(d) {
    const s = JSON.stringify([d.revision, d.counts]);
    if (s === last) return;
    // something happened on the site: maybe a comment under what you're looking at
    if (rev && d.revision && d.revision !== rev) setTimeout(() => fresh(true), 800);
    rev = d.revision || rev;
    last = s;
    wait = d;
    if (busy) return;
    busy = true;
    while (wait) {
      const x = wait;
      wait = null;
      try { await sync(x); } catch {
        // network hiccup or the site's busy. try again unless something newer showed up
        last = "";
        setTimeout(() => { if (!last && live) inbox(x); }, 15000);
      }
      await new Promise(r => setTimeout(r, 700));
    }
    busy = false;
  }

  // peek into the socket the site opens anyway. no extra connections, no extra load
  let live = false;
  const Base = window.WebSocket;
  window.WebSocket = class WebSocket extends Base {
    constructor(u, ...p) {
      super(u, ...p);
      if (new URL(this.url).pathname !== "/api/v1/chat/ws") return;
      // new socket, could be a different account already
      lastMe = me ?? lastMe;
      me = null;
      rev = "";
      told = "";
      last = "";
      live = true;
      this.addEventListener("message", e => {
        try {
          const d = JSON.parse(e.data);
          if (d.type === "inbox") inbox(d);
        } catch {}
      });
    }
  };

  // the site got updated while we were asleep and the page died into a blank screen. in a browser you'd hit f5, but nobody's here to hit it
  let blank = 0;
  setInterval(() => {
    const root = document.getElementById("root");
    blank = root && !root.childElementCount ? blank + 1 : 0;
    const was = +sessionStorage.getItem("spaceten-desktop:reload") || 0;
    if (blank > 4 && Date.now() - was > 120000) {
      sessionStorage.setItem("spaceten-desktop:reload", Date.now());
      location.reload();
    }
  }, 4000);

  // logged out, nothing to count
  setInterval(() => {
    if (!/^\/(login|signup|banned)/.test(location.pathname)) return;
    live = false;
    count(0, 0);
    out();
  }, 3000);
})();
