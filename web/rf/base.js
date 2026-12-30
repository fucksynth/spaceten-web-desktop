// reforged: our own pages instead of the site's. from the site only the api is left.
// this file is the ground the pages stand on: the router, requests, colors and the small parts every page uses.
// a page is R.route(regex, async (match, query, ctx) => node). a path nobody took belongs to the site, and it shows as it always did
(() => {
  const st = window.__st;
  if (window !== top || !st?.site || !st.say) return;
  const R = st.rf = {};
  const T = R.T = (ru, en) => window.__sttr === "en" ? en : ru;
  // a theme's fonts. a box of its own can't have them, so they sit in the document and their names are made up (clean.js)
  R.fonts = s => { if (s) document.head.append(Object.assign(document.createElement("style"), { className: "rf-fonts", textContent: s })); };
  const API = "/api/v1", ID = R.ID = /^[\w-]{8,64}$/;

  // "original" in settings gives the whole site back. the app tells us before the page starts
  R.on = () => window.__stpages !== "original";

  // ---- the api
  const kept = new Map();
  class Fail extends Error { constructor(m, status) { super(m); this.status = status; } }
  const words = async r => {
    const d = await r.json().catch(() => null);
    const m = typeof d?.detail === "string" ? d.detail : Array.isArray(d?.detail) ? d.detail.map(x => x?.msg).filter(Boolean).join(", ") : "";
    if (r.status === 429) return T("слишком часто, подожди немного", "too fast, wait a bit");
    // a wrong password is a 401 too, and then the site's own words say more
    if (r.status === 401 && (!m || /sign in/i.test(m))) { who = null; return T("сначала войди", "log in first"); }
    return m || T("сайт ответил ", "the site said ") + r.status;
  };
  // no internet, no answer, or a page from some proxy instead of one: say it like a person would
  const ask = async (path, o) => {
    try { return await fetch(API + path, { credentials: "same-origin", ...o }); }
    catch (e) { throw new Fail(e.name === "TimeoutError" ? T("сайт долго не отвечает", "the site takes too long to answer") : T("не получилось достучаться до сайта", "couldn't reach the site"), 0); }
  };
  // a page you just saw opens at once when you go back to it. anything you change throws the memory away
  R.get = (path, age = 15000) => {
    // while you design your profile the page gets the draft, not what's saved (panel.js)
    const d = st.draft?.();
    if (d && (path === "/people/" + d.id || path === "/people/" + encodeURIComponent(d.username))) return real(path, 60000).then(p => ({ ...p, ...d.now }));
    return real(path, age);
  };
  const real = (path, age) => {
    const was = kept.get(path);
    if (was && Date.now() - was.at < age) return was.p;
    const p = ask(path, { signal: AbortSignal.timeout(30000) }).then(async r => {
      if (!r.ok) throw new Fail(await words(r), r.status);
      return r.json().catch(() => { throw new Fail(T("сайт ответил что-то непонятное", "the site answered something odd"), r.status); });
    });
    // the oldest one makes room
    kept.delete(path);
    if (kept.size > 80) kept.delete(kept.keys().next().value);
    kept.set(path, { at: Date.now(), p });
    p.catch(() => { if (kept.get(path)?.p === p) kept.delete(path); });
    return p;
  };
  R.call = async (method, path, body) => {
    let r;
    try {
      r = await ask(path, {
        method,
        headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), "X-SpaceTen-Request": "1" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } finally {
      // a lost answer doesn't mean it didn't happen. what you've read only changes the notifications, the rest stays remembered
      if (path === "/notifications/ack") { for (const k of kept.keys()) if (k.startsWith("/notifications")) kept.delete(k); } else kept.clear();
    }
    if (!r.ok) throw new Fail(await words(r), r.status);
    return r.status === 204 ? null : r.json().catch(() => null);
  };
  let who = null, turn = 0;
  R.me = async () => {
    if (who) return who;
    const mine = turn;
    try {
      const me = (await R.get("/auth/me", 60000)) ?? null;
      // you could have switched accounts while we asked
      if (mine === turn) who = me;
      return me;
    } catch (e) { if (e.status !== 401) throw e; return null; }
  };
  R.forget = () => { who = null; turn++; kept.clear(); };

  // ---- motion. short, and only on the thing that changed. whoever asked windows for less of it gets none
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), EASE = "cubic-bezier(.2,.8,.2,1)";
  const move = R.move = (n, frames, ms = 180, more = {}) => calm.matches || !n?.animate ? null : n.animate(frames, { duration: ms, easing: EASE, ...more });
  // folded: no height of its own, no padding or border that would still stick out
  const FLAT = { height: 0, opacity: 0, paddingBlock: 0, marginBlock: 0, borderBlockWidth: 0, minHeight: 0, overflow: "clip" };
  const tall = n => ({ height: getComputedStyle(n).height, opacity: 1, overflow: "clip" });
  // the gap next to it opens and closes along, or the rest would hop by it at the end
  const gap = (n, open) => {
    const next = n.nextElementSibling, k = next ?? n.previousElementSibling, g = n.parentElement && parseFloat(getComputedStyle(n.parentElement).rowGap);
    if (!k || !g) return;
    const side = next ? "marginTop" : "marginBottom", m = parseFloat(getComputedStyle(k)[side]) || 0, f = [{ [side]: m - g + "px" }, { [side]: m + "px" }];
    move(k, open ? f : f.reverse(), 200);
  };
  // something opens up under your mouse, or folds away and is gone: the rest slides, nothing jumps
  const unfold = list => {
    if (calm.matches || !list.length) return;
    // all the sizes first, then all the motion
    const to = list.map(tall);
    gap(list.at(-1), true);
    list.forEach((n, i) => move(n, [FLAT, to[i]], 200));
  };
  R.grow = n => { unfold([n]); return n; };
  R.gone = async n => {
    // the last one of a list takes the list with it, then the list says it's empty
    const home = n.parentElement, off = () => { n.remove(); if (home && !home.childElementCount) lists.get(home.nextElementSibling)?.empty?.(); };
    if (calm.matches || !n.isConnected) return off();
    n.style.pointerEvents = "none";
    const beside = k => k && Math.abs(k.offsetTop - n.offsetTop) < 2 && k.offsetLeft !== n.offsetLeft, over = a => a?.finished.catch(() => {});
    // a table row has no height of its own to fold
    if (getComputedStyle(n).display.startsWith("table")) await over(move(n, [{ opacity: 1 }, { opacity: 0 }], 140, { fill: "forwards" }));
    // one of several in a row: it fades, and the others glide over to fill the hole
    else if (beside(n.nextElementSibling) || beside(n.previousElementSibling)) {
      await over(move(n, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.96)" }], 130, { fill: "forwards" }));
      const kin = [...n.parentElement?.children || []].filter(k => k !== n), was = kin.map(k => k.getBoundingClientRect());
      n.remove();
      const is = kin.map(k => k.getBoundingClientRect());
      kin.forEach((k, i) => {
        const x = was[i].left - is[i].left, y = was[i].top - is[i].top;
        if (x || y) move(k, [{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }], 220);
      });
    } else {
      const from = tall(n);
      gap(n, false);
      await over(move(n, [from, FLAT], 200, { fill: "forwards" }));
    }
    off();
  };
  // ---- building
  const el = R.el = (tag, props = {}, ...kids) => {
    const { data, style, ...rest } = props, e = Object.assign(document.createElement(tag), rest);
    if (data) Object.assign(e.dataset, data);
    if (style) e.style.cssText = style;
    e.append(...kids.flat(9).filter(k => k != null && k !== false && k !== ""));
    return e;
  };
  const div = R.div = (cls, ...kids) => el("div", { className: cls }, ...kids);
  const ICONS = {
    heart: "M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z", talk: "M4 5h16v11H9.500L5 20v-4H4z", star: "M12 4l2.500 5.200 5.600.7-4.100 3.900 1 5.600-5-2.700-5 2.700 1-5.600-4.100-3.900 5.600-.7z",
    play: "M7 4l12 8-12 8z", next: "M9 5l7 7-7 7", sort: "M3 6h18M3 12h12M3 18h6",
    more: "M6 12h.01M12 12h.01M18 12h.01", plus: "M12 5v14M5 12h14", back: "M15 5l-7 7 7 7", close: "M6 6l12 12M18 6 6 18", clip: "M16.500 6.500 8.400 14.600a2 2 0 0 0 2.800 2.800l8.100-8.100a4 4 0 0 0-5.700-5.700L5.500 11.700a6 6 0 0 0 8.500 8.500L20 14.200",
    send: "M4 12 20 4l-6 16-3-7z", smile: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.500 14.500a4.500 4.500 0 0 0 7 0M9 9.500h.01M15 9.500h.01", reply: "M10 7 4 12l6 5M4 12h10a6 6 0 0 1 6 6", pin: "M9 4h6l-1 6 4 3H6l4-3zM12 13v7", lock: "M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3",
    edit: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", trash: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13", flag: "M6 21V4h11l-2 4 2 4H6", link: "M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1", user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20a7.500 7.500 0 0 1 15 0",
    eye: "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.500 4.500", check: "M5 12.500l4.500 4.500L19 7.500", brush: "M4 20c3 0 5-1 5-3.500A2.500 2.500 0 0 0 4 16.500C4 18 3 19 4 20zM9 15l9.500-10.500 1.500 1.500L11 17",
    copy: "M9 9h11v11H9zM15 9V4H4v11h5", block: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM6 6l12 12", sub: "M6 18a1.500 1.500 0 1 0 0-.01M5 11a8 8 0 0 1 8 8M5 5a14 14 0 0 1 14 14",
  };
  R.icon = (d, cls = "") => {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("class", "rf-i " + cls);
    p.setAttribute("d", ICONS[d] || "");
    s.append(p);
    return s;
  };
  // was the keyboard the last thing you touched
  let keyed = false;
  addEventListener("keydown", () => { keyed = true; }, true);
  addEventListener("pointerdown", () => { keyed = false; }, true);
  // off while it works. the browser takes the focus away from a switched off button, so whoever walks by keyboard gets it back
  const held = async (b, f) => {
    const back = keyed && b.getRootNode().activeElement === b;
    b.disabled = true;
    try { return await f(); } finally {
      b.disabled = false;
      const now = document.activeElement;
      if (back && b.isConnected && (!now || now === document.body || now === root)) b.focus({ preventScroll: true });
    }
  };
  // a button does its thing once: it's off until the thing is done, and a failure says why
  const btn = R.btn = (what, f, cls = "", title = "") => {
    const b = el("button", { type: "button", className: "rf-btn " + cls, title, ariaLabel: title }, what);
    b.onclick = async e => {
      e.stopPropagation();
      if (b.disabled) return;
      await held(b, () => f(b, e)).catch(x => R.toast(x.message, true));
    };
    return b;
  };
  // for things you can't take back: the first click asks, the second does it
  R.sure = (what, ask, f, cls = "") => {
    let t = 0, at = 0;
    const back = () => { t = 0; b.replaceChildren(...[what].flat()); b.classList.remove("bad"); };
    const b = btn(what, async () => {
      if (!t) {
        t = setTimeout(back, 3500);
        at = Date.now();
        b.replaceChildren(ask);
        b.classList.add("bad");
        return;
      }
      // the second half of a double click isn't a yes
      if (Date.now() - at < 350) return;
      clearTimeout(t);
      t = 0;
      try { await f(b); } catch (e) { back(); throw e; }
    }, cls);
    return b;
  };
  R.link = (path, props, ...kids) => el("a", { href: path, ...(typeof props === "string" ? { className: props } : props) }, ...kids);
  R.pic = id => id && ID.test(id) ? API + "/media/" + id : "";
  R.name = p => p?.display_name || p?.username || T("кто-то", "someone");
  // the id of a post or a comment is its own, the person's is author_id there
  R.to = p => "/profile/" + encodeURIComponent(p?.username || p?.author_id || p?.id || "");
  R.face = (p, size = 40, cls = "") => {
    const src = R.pic(p?.avatar_id), box = el("span", { className: "rf-face " + cls, style: `--s:${size}px` });
    const letter = () => { box.prepend(([...R.name(p).trim()][0] || "?").toUpperCase()); box.classList.add("no"); };
    if (src) {
      const i = el("img", { alt: "", loading: "lazy", decoding: "async" });
      // a picture that's gone leaves the letter, not a broken square
      i.onerror = () => { i.remove(); letter(); };
      i.src = src;
      box.append(i);
    } else letter();
    if (p?.online) box.append(el("i"));
    return box;
  };
  R.badge = p => p?.verified ? el("span", { className: "rf-ok", title: p.verification_reason || T("подтверждён", "verified") }, R.icon("check")) : null;
  R.user = (p, cls = "") => R.link(R.to(p), "rf-user " + cls, R.name(p), R.badge(p));

  const date = s => new Date(s);
  R.full = s => isNaN(date(s)) ? "" : date(s).toLocaleString(T("ru-RU", "en-GB"), { dateStyle: "long", timeStyle: "short" });
  R.ago = s => {
    const d = date(s), m = Math.floor((Date.now() - d) / 60000), loc = T("ru-RU", "en-GB");
    if (isNaN(d)) return "";
    if (m < 1) return T("только что", "just now");
    if (m < 60) return m + T(" мин", " min");
    if (m < 60 * 12) return Math.floor(m / 60) + T(" ч", " h");
    const time = d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === new Date().toDateString()) return time;
    if (d.toDateString() === new Date(Date.now() - 864e5).toDateString()) return T("вчера в ", "yesterday at ") + time;
    return d.toLocaleDateString(loc, { day: "numeric", month: "short", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
  };
  R.when = s => el("time", { title: R.full(s), textContent: R.ago(s), dateTime: s });
  // 1 запись, 2 записи, 5 записей
  R.many = (n, ru, en) => {
    if (window.__sttr === "en") return n + " " + (n === 1 ? en[0] : en[1]);
    const a = n % 10, b = n % 100;
    return n + " " + (a === 1 && b !== 11 ? ru[0] : a > 1 && a < 5 && (b < 12 || b > 14) ? ru[1] : ru[2]);
  };

  R.toast = (t, bad) => {
    // the settings cover the page, and what's said about something in there has to be on top of them
    const home = st.cover?.() ?? root;
    home?.querySelector(".rf-toast")?.remove();
    const b = el("div", { className: "rf-toast" + (bad ? " bad" : ""), role: bad ? "alert" : "status" }, t);
    home?.append(b);
    move(b, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], 200);
    setTimeout(async () => { await move(b, [{ opacity: 1 }, { opacity: 0, transform: "translateY(8px)" }], 160, { fill: "forwards" })?.finished; b.remove(); }, bad ? 5000 : 2600);
  };
  // a little menu under a button. closes on any click outside, esc, or scroll
  let shut = null;
  R.menu = (at, items) => {
    if (shut) {
      const same = shut.at === at;
      shut();
      if (same) return;
    }
    const box = div("rf-menu", items.filter(Boolean)), walk = keyed;
    root.append(box);
    const r = at.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, up = r.bottom + h + 12 > innerHeight, left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w));
    box.style.left = left + "px";
    box.style.top = (up ? Math.max(8, r.top - h - 6) : r.bottom + 6) + "px";
    // it comes out of the button you pressed
    box.style.transformOrigin = Math.max(0, r.left + r.width / 2 - left) + "px " + (up ? "100%" : "0");
    move(box, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], 140);
    at.ariaExpanded = "true";
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    const out = e => {
      const way = e.composedPath();
      if (e.type !== "keydown") {
        // the button itself closes it with its click, or it'd close here and open right again
        if (!way.includes(box) && !(e.type === "pointerdown" && way.includes(at))) shut?.();
        return;
      }
      if (e.key === "Escape") { e.stopPropagation(); return shut?.(); }
      if (!step[e.key] || e.altKey || e.ctrlKey || way[0].matches?.("input,textarea,select")) return;
      e.preventDefault();
      e.stopPropagation();
      const all = [...box.querySelectorAll("button:not(:disabled),a[href]")], i = all.indexOf(document.activeElement);
      all.at(i < 0 ? (step[e.key] > 0 ? 0 : -1) : (i + step[e.key]) % all.length)?.focus();
    };
    const when = ["pointerdown", "keydown", "wheel", "resize"];
    shut = () => {
      shut = null;
      when.forEach(t => removeEventListener(t, out, true));
      at.ariaExpanded = null;
      if (box.contains(document.activeElement)) at.focus({ preventScroll: true });
      box.style.pointerEvents = "none";
      const a = move(box, [{ opacity: 1 }, { opacity: 0, transform: "scale(.97)" }], 90, { fill: "forwards" }), off = () => box.remove();
      a ? a.finished.then(off, off) : off();
    };
    shut.at = at;
    when.forEach(t => addEventListener(t, out, true));
    if (walk) box.querySelector("button,a[href]")?.focus({ preventScroll: true });
  };
  R.item = (icon, text, f, cls = "") => btn([R.icon(icon), text], async b => { if (!cls.includes("stay")) shut?.(); await f(b); }, "item " + cls);
  R.shut = () => shut?.();
  R.empty = (title, text) => div("rf-empty", el("b", { textContent: title }), text && el("span", { textContent: text }));
  R.wait = () => div("rf-wait", el("i"), el("i"), el("i"));

  // ---- text from people
  // links get clickable, everything else stays plain text. nothing from the server ever goes in as html here
  R.text = s => {
    const f = document.createDocumentFragment(), re = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])|(^|[\s(])@([\w.]{1,31}\w)/g;
    let at = 0, m;
    s = String(s ?? "");
    while ((m = re.exec(s))) {
      f.append(s.slice(at, m.index));
      if (m[1]) f.append(R.away(m[1], m[1].length > 60 ? m[1].slice(0, 57) + "…" : m[1]));
      else f.append(m[2], R.link("/profile/" + m[3], {}, "@" + m[3]));
      at = re.lastIndex;
    }
    f.append(s.slice(at));
    return f;
  };
  // a link to this very site opens right here, others go to your browser
  R.away = (url, text) => {
    let u = null;
    try { u = new URL(url); } catch {}
    // the address comes from people: anything that isn't a plain web or mail one stays text
    if (!u || !/^(https?|mailto):$/.test(u.protocol)) return el("span", {}, text);
    const own = u.origin === location.origin && !u.pathname.startsWith("/api/");
    return el("a", own ? { href: u.pathname + u.search + u.hash } : { href: u.href, target: "_blank", rel: "noopener noreferrer" }, text);
  };
  R.pics = list => {
    const ids = (list || []).filter(x => ID.test(x));
    if (!ids.length) return null;
    return el("div", { className: "rf-pics", data: { n: Math.min(ids.length, 4) } }, ids.map(id => {
      const i = el("img", { src: R.pic(id), alt: "", loading: "lazy", decoding: "async", tabIndex: 0, role: "button", ariaLabel: T("открыть картинку", "open the picture") });
      i.onkeydown = e => { if (e.key === "Enter" || e.key === " ") i.onclick(e); };
      i.onclick = e => { e.preventDefault(); e.stopPropagation(); st.view(R.pic(id), ids.map(R.pic)); };
      return i;
    }));
  };

  // ---- parts of a page
  // tabs: [label, path, is it this one]. button: what you can make here
  R.head = (title, { sub, tabs, button, back } = {}) => div("rf-head",
    div("rf-head-top", back && btn(R.icon("back"), () => R.back(back), "icon", T("назад", "back")), div("rf-head-name", el("h1", {}, title), sub && el("small", {}, sub)), button),
    tabs && el("nav", { className: "rf-tabs" }, tabs.filter(Boolean).map(([t, p, on]) => R.link(p, { className: on ? "on" : "", ariaCurrent: on ? "page" : null }, t))));
  R.make = (text, path) => R.link(path, "rf-btn go", R.icon("plus"), text);
  // parts of a page that are still getting their first things: the page waits a moment for them (sync).
  // kept by the element, so a page you've left already can't slip its lists into the one you're on
  const lists = new WeakMap();
  const note = (n, o) => { n.dataset.rfWait = ""; lists.set(n, o); };
  const within = nodes => nodes.flatMap(n => [n, ...n.querySelectorAll("[data-rf-wait]")]).map(n => lists.get(n)).filter(Boolean);
  // ---- memory. in a long list the cards far off the screen are only empty boxes of the same height: their pictures are let go of,
  // and there's nothing to lay out or paint in them. they fill up again (from the disk, mostly) well before you get there
  const FAR = 3000;
  const light = () => {
    const away = new Map();
    const drop = n => {
      // it's being typed in, or a menu is open on it
      if (away.has(n) || n.contains(document.activeElement)) return;
      n.style.minHeight = n.offsetHeight + "px";
      const pics = [...n.querySelectorAll("img[src]")].filter(i => i.complete && /^(https?:|\/)/.test(i.getAttribute("src"))).map(i => {
        const was = [i, i.getAttribute("src")];
        i.removeAttribute("src");
        return was;
      });
      away.set(n, pics);
      n.classList.add("rf-far");
      // in a list you scroll for long they pile up before you ever leave it
      if ((let_go += pics.length + 1) > 300) tidy();
    };
    const back = n => {
      const pics = away.get(n);
      if (!pics) return;
      away.delete(n);
      n.classList.remove("rf-far");
      // the box keeps its height till the pictures are in, so nothing jumps
      Promise.all(pics.map(([i, src]) => new Promise(done => {
        for (const t of ["load", "error"]) i.addEventListener(t, done, { once: true });
        // a lazy one waits for the screen, and this one was here already
        i.loading = "eager";
        i.src = src;
      }))).then(() => { if (!away.has(n)) { n.style.minHeight = ""; if (!n.getAttribute("style")) n.removeAttribute("style"); } });
    };
    const o = new IntersectionObserver(list => { for (const x of list) if (x.isIntersecting) back(x.target); else if (x.target.isConnected) drop(x.target); }, { root, rootMargin: FAR + "px 0px" });
    const watch = nodes => { nodes.forEach(n => n instanceof Element && o.observe(n)); return nodes; };
    watch.off = () => { o.disconnect(); away.clear(); };
    return watch;
  };
  // the engine is in no hurry to throw old pages out, so after a big one we ask it to. never while you're doing something
  let tidied = 0, tidying = 0, let_go = 0;
  const heavy = n => !!n && (n.querySelectorAll("img").length > 60 || n.querySelectorAll("*").length > 2500 || !!n.querySelector(".rf-stage"));
  const tidy = R.tidy = (ms = 2500) => {
    // one that's on its way already does for everybody
    tidying ||= setTimeout(function go() {
      // it stops the page for a blink, so it waits till you're done scrolling and typing
      if (Date.now() - busyAt < 1500) return void (tidying = setTimeout(go, 1500));
      tidying = let_go = 0;
      tidied = Date.now();
      st.say({ t: "tidy" });
    }, Math.max(ms, 8000 - (Date.now() - tidied)));
  };
  let busyAt = 0;
  for (const t of ["wheel", "keydown", "pointerdown", "touchmove"]) addEventListener(t, () => { busyAt = Date.now(); }, { capture: true, passive: true });

  // a list that keeps going while you scroll. load(page) gives items, a short page means that's all of them
  R.feed = (load, draw, { size = 20, none, cls = "rf-list" } = {}) => {
    const box = div(cls), foot = div("rf-foot"), seen = new Set();
    let lit = null;
    const watch = nodes => (lit ??= light())(nodes);
    let page = 0, running = null, done = false, newest = 0;
    const take = list => {
      const got = list.filter(x => !seen.has(x.id) && seen.add(x.id));
      newest = Math.max(newest, ...got.map(x => Date.parse(x.created_at) || 0));
      return got.map(draw).filter(Boolean);
    };
    const next = async () => {
      // a quick answer never shows the dots
      const idle = setTimeout(() => foot.replaceChildren(R.wait()), page ? 120 : 450);
      try {
        const got = await load(page + 1), list = Array.isArray(got) ? got : got.items;
        page++;
        clearTimeout(idle);
        box.append(...watch(rise(take(list))));
        done = Array.isArray(got) ? list.length < size : !got.more;
        foot.replaceChildren();
        if (done) o.disconnect();
        if (!seen.size) empty();
        return true;
      } catch (e) {
        clearTimeout(idle);
        foot.replaceChildren(div("rf-empty", el("b", { textContent: e.message }), btn(T("ещё раз", "try again"), more)));
        return false;
      }
    };
    const empty = () => { if (done && !box.childElementCount) foot.replaceChildren(none || R.empty(T("тут пока пусто", "nothing here yet"))); };
    // the observer only speaks when the end comes near, not while it stays there. so keep going till it's far again
    const near = () => foot.isConnected && foot.getBoundingClientRect().top < innerHeight + 800;
    const all = async () => { let ok; do ok = await next(); while (ok && !done && near()); return ok; };
    const more = () => done ? Promise.resolve(false) : running ??= all().finally(() => { running = null; });
    // something new came in: it goes on top, what you're reading stays where it is
    const fresh = load.fresh && (async () => {
      const got = await load.fresh();
      if (!box.isConnected || running || !page) return;
      // an older one that moved up because something got deleted isn't news
      const news = take(got.filter(x => !(Date.parse(x.created_at) <= newest)));
      if (!news.length) return;
      if (done) foot.replaceChildren();
      box.prepend(...news);
      watch(news);
      unfold(news);
    });
    // the page scrolls inside #rf: without it as the root the 800px don't count, and the next ones only start at the very end
    const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) more(); }, { root, rootMargin: "800px 0px" });
    o.observe(foot);
    // it starts right away, and the page waits a moment for it, so you see the list and not an empty place for one
    const parts = [box, foot];
    note(foot, { ready: parts.ready = more(), more, fresh, empty, get done() { return done; }, close() { o.disconnect(); lit?.off(); done = true; } });
    return parts;
  };
  // each one comes in a little after the one above
  const rise = list => {
    if (!calm.matches) list.slice(0, 12).forEach((n, i) => { n.style.setProperty("--i", i); n.classList.add("rf-rise"); n.addEventListener("animationend", e => { if (e.target === n) rest(n); }); });
    return list;
  };
  // as if it never moved: what was on screen already has no reason to come in again
  const rest = n => {
    if (!n.classList.contains("rf-rise")) return;
    n.classList.remove("rf-rise");
    n.style.removeProperty("--i");
    if (!n.getAttribute("style")) n.removeAttribute("style");
  };
  const risen = n => [...n.querySelectorAll(".rf-rise"), ...(n.matches(".rf-rise") ? [n] : [])];
  // new contents for a place that already has some: the old ones stay until the new ones are here
  R.swap = (hold, parts) => {
    const turn = hold.turn = {};
    const ready = (async () => {
      await Promise.race([parts.ready, new Promise(r => setTimeout(r, 400))]);
      if (hold.turn !== turn) return;
      const next = [parts].flat(4).filter(Boolean), was = [...hold.children].flatMap(n => [...n.children]);
      was.forEach(rest);
      // whoever was found before and is found again doesn't come in again, only the new ones do
      if (was.length) for (const n of next.flatMap(risen)) {
        const c = n.cloneNode(true);
        rest(c);
        if (was.some(o => o.isEqualNode(c))) rest(n);
      }
      within([...hold.children]).forEach(l => l.close?.());
      hold.replaceChildren(...next);
    })();
    note(hold, { ready });
    return ready;
  };
  R.field = (label, input, about) => el("label", { className: "rf-field" }, el("span", { textContent: label }), input, about && el("small", { textContent: about }));
  R.input = (value = "", props = {}) => el("input", { className: "rf-in", type: "text", spellcheck: true, value: value ?? "", ...props });
  R.area = (value = "", props = {}) => {
    const t = el("textarea", { className: "rf-in", spellcheck: true, value: value ?? "", ...props });
    // it's as tall as what's in it. while we measure, the page gets shorter for a moment and could lose its place
    const grow = () => {
      if (!t.clientWidth) return;
      const s = view && scroller(), y = s?.scrollTop;
      t.style.height = "auto";
      t.style.height = Math.min(t.scrollHeight + 2, 620) + "px";
      if (s && s.scrollTop !== y) s.scrollTop = y;
    };
    t.addEventListener("input", grow);
    // it may show up later, sit in a closed <details>, or get narrower with the window
    let wide = 0;
    new ResizeObserver(() => {
      if (t.clientWidth === wide) return;
      wide = t.clientWidth;
      // don't resize the field inside its own resize notification
      if (wide) requestAnimationFrame(grow);
    }).observe(t);
    return t;
  };
  R.select = (value, options, f) => {
    const s = el("select", { className: "rf-in" }, options.map(([v, t]) => el("option", { value: v, textContent: t, selected: String(v) === String(value) })));
    if (f) s.onchange = () => f(s.value);
    return s;
  };
  R.check = (on, f) => {
    const c = el("input", { type: "checkbox", className: "rf-check", checked: !!on });
    if (f) c.onchange = () => held(c, () => f(c.checked)).catch(e => { c.checked = !c.checked; R.toast(e.message, true); });
    return c;
  };
  // the site's picture with letters. only a person reads it, we just show it and pass on what you typed
  R.captcha = () => {
    const img = el("img", { alt: T("капча", "captcha") }), input = R.input("", { placeholder: T("буквы с картинки", "letters from the picture"), autocomplete: "off", spellcheck: false });
    let id = null, turn = 0;
    const renew = async () => {
      const mine = ++turn;
      input.value = "";
      id = null;
      try {
        const r = await ask("/auth/captcha");
        if (!r.ok) throw new Fail(await words(r), r.status);
        const c = await r.json();
        if (mine !== turn) return;
        id = c.id;
        const src = String(c.image ?? c.svg ?? c.url ?? "");
        img.src = /^(data:image\/|\/api\/)/.test(src) ? src : src.startsWith("<svg") ? "data:image/svg+xml," + encodeURIComponent(src) : "data:image/png;base64," + src;
      } catch (e) { if (mine === turn) R.toast(T("капча не загрузилась: ", "the captcha didn't load: ") + e.message, true); }
    };
    renew();
    return { node: div("rf-captcha", img, btn("↻", renew, "icon", T("другая картинка", "another one")), input), renew, get value() { return { captcha_id: id, captcha: input.value.trim() }; }, ok: () => !!id && !!input.value.trim(), focus: () => input.focus() };
  };
  // up to `max` pictures: button, paste, drop. they go up only when you send
  R.attach = (box, text, max = 4) => {
    const files = [], row = div("rf-thumbs"), pick = el("input", { type: "file", multiple: true, accept: "image/jpeg,image/png,image/webp,image/gif", hidden: true });
    const show = () => row.replaceChildren(...files.map((f, i) => div("", el("img", { src: f.url, alt: "" }), btn("×", () => { URL.revokeObjectURL(f.url); files.splice(i, 1); show(); }, "", T("убрать", "remove")))));
    const add = list => {
      for (const file of list) {
        if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type) || !file.size || file.size > 10 << 20) { R.toast(T("только jpg, png, webp или gif до 10 мб", "only jpg, png, webp or gif up to 10 mb"), true); continue; }
        if (files.length >= max) { R.toast(T("больше картинок нельзя: ", "no more pictures: ") + max, true); break; }
        files.push({ file, url: URL.createObjectURL(file) });
      }
      show();
    };
    pick.onchange = () => { add([...pick.files]); pick.value = ""; };
    // office copies text together with a picture of it, and it's the text you want
    text?.addEventListener("paste", e => { const g = [...e.clipboardData?.files || []]; if (g.length && !e.clipboardData.getData("text/plain")) { e.preventDefault(); add(g); } });
    box?.addEventListener("dragover", e => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); });
    box?.addEventListener("drop", e => { const g = [...e.dataTransfer?.files || []]; if (g.length) { e.preventDefault(); add(g); } });
    return {
      row, pick, files, button: btn(R.icon("clip"), () => pick.click(), "icon", T("прикрепить картинки", "attach pictures")),
      async upload(say) { const ids = []; for (const f of files) { say?.(ids.length + 1, files.length); ids.push(f.id ??= await st.upload(f.file)); } return ids; },
      clear() { files.forEach(f => URL.revokeObjectURL(f.url)); files.length = 0; show(); },
    };
  };

  // ---- the router
  const routes = [];
  // parts that keep up by themselves wherever you've scrolled to, the comments. on: it has been on the page, so once it's off it's gone for good
  // held by a thread only, or a page you left long ago would stay in memory with all its pictures
  const living = new Set(), doing = new WeakMap();
  R.live = (box, f) => { doing.set(box, f); living.add(new WeakRef(box)); };
  // new posts, if you're near the top to see them come in. new comments always
  R.fresh = () => {
    if (!root?.isConnected) return null;
    const now = [];
    for (const l of living) { const box = l.deref(); if (!box) living.delete(l); else if (box.isConnected) now.push(doing.get(box)); }
    const some = root.scrollTop < 300 ? within([view]).filter(l => l.fresh) : [];
    if (some.length) kept.clear();
    return Promise.all([...some.map(l => l.fresh()), ...now.map(f => f())]).catch(() => {});
  };
  R.route = (re, f, o = {}) => routes.push({ re, f, ...o });
  // the chat is ours too, but it lives in chat.js and draws itself
  const CHAT = /^\/messenger(\/[\w-]{8,64})?\/?$/;
  // pages you asked to see the old way, just for now
  let plain = "";
  const find = path => {
    if (!R.on() || plain === path) return null;
    for (const r of routes) { const m = r.re.exec(path); if (m) return { ...r, m }; }
    return null;
  };
  // is this address ours? site.js asks, so it doesn't hold a picture of the old page over it
  R.takes = path => R.on() && (CHAT.test(path) && localStorage.getItem("spaceten-chat-site") !== "1" || !!find(path));
  // instead: the page you're on isn't worth coming back to (a form you've sent, a thing you've deleted)
  R.go = (path, instead) => {
    const u = new URL(path, location.origin);
    if (u.origin !== location.origin) return;
    const p = u.pathname + u.search + u.hash;
    if (p === location.pathname + location.search + location.hash) return jump(true) ? undefined : R.again();
    if (!R.takes(u.pathname)) return window.__go(p);
    history[instead === true ? "replaceState" : "pushState"](null, "", p);
    if (instead === true) scrolls.delete(here());
    moved();
  };
  // the first page the app opened has nothing of the site behind it, only the app's own waiting screen
  R.back = (or = "/home") => st.pages?.step(-1, or) || ((window.navigation ? navigation.canGoBack : history.length > 1) ? history.back() : R.go(or));
  // the same page as the site makes it, until you leave it
  R.original = () => { plain = location.pathname; sync(); wake(); };
  R.reforged = () => { plain = ""; sync(); };

  // shown: the address we're at or on the way to. mounted: the one that's on screen. said: was it english
  let root = null, view = null, now = 0, at = null, shown = "", mounted = "", scrolls = new Map(), waiting = 0, key = "", dirty = false, said = false, left = "";
  const here = () => window.navigation?.currentEntry?.key ?? location.href;
  // the site's own router only hears about a move when the page is the site's. ours don't concern it, so it doesn't load them twice
  const wake = R.wake = () => dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  function moved() {
    if (location.pathname !== plain) plain = "";
    st.chatSync?.();
    sync();
    if (!R.takes(location.pathname)) wake();
  }
  addEventListener("popstate", e => {
    if (location.pathname !== plain) plain = "";
    const ours = R.takes(location.pathname);
    st.chatSync?.();
    sync();
    if (ours) e.stopImmediatePropagation();
  }, true);

  // the site moves by itself sometimes: / turns into /home, a login takes you in
  for (const k of ["pushState", "replaceState"]) {
    const f = history[k];
    history[k] = function (...a) {
      const r = f.apply(this, a);
      queueMicrotask(() => {
        if (location.pathname !== plain) plain = "";
        if (location.pathname + location.search !== shown) sync();
      });
      return r;
    };
  }

  function build() {
    view = el("div", { className: "rf-view" });
    // it can take the focus, so the arrows and page down scroll right after a new page came in
    root = R.root = el("div", { id: "rf", tabIndex: -1, style: "outline:0" }, view);
    root.addEventListener("input", () => { dirty = true; });
    // a file that missed its box would open instead of the page
    for (const t of ["dragover", "drop"]) root.addEventListener(t, e => { if (!e.defaultPrevented && e.dataTransfer?.types.includes("Files")) { e.preventDefault(); e.dataTransfer.dropEffect = "none"; } });
    root.addEventListener("scroll", () => { busyAt = Date.now(); if (key) scrolls.set(key, root.scrollTop); }, { passive: true });
    root.addEventListener("click", e => {
      const a = e.target.closest?.("a[href]") ?? e.composedPath().find(n => n instanceof HTMLAnchorElement && n.hasAttribute("href"));
      if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || /^\/(api|public|assets)\//.test(u.pathname)) return;
      e.preventDefault();
      // the tab you pressed is the chosen one at once, the list catches up
      const row = a.closest(".rf-tabs,.rf-chips"), was = row?.querySelector("a.on");
      if (was && was !== a) {
        slid = { ...spot(was), row: row.matches(".rf-tabs") ? ".rf-tabs" : ".rf-chips", at: performance.now() };
        was.classList.remove("on");
        a.classList.add("on");
        slide(a, slid);
      }
      R.go(u.pathname + u.search + u.hash);
    });
    // pictures don't pop in. one you've seen already is there at once, so it doesn't blink on every page
    const seen = new Set();
    root.addEventListener("load", e => {
      const i = e.target;
      if (i.tagName !== "IMG" || /^(data|blob):/.test(i.src) || seen.has(i.src)) return;
      if (seen.size > 2000) seen.clear();
      seen.add(i.src);
      move(i, [{ opacity: 0 }, { opacity: 1 }], 160);
    }, true);
  }
  // the mark behind the chosen tab travels from where it was. the page often comes faster than it gets there:
  // then the new page's tab carries on from the same moment
  let slid = null;
  const spot = a => ({ x: a.offsetLeft - a.parentElement.offsetLeft, y: a.offsetTop - a.parentElement.offsetTop, w: a.offsetWidth });
  const slide = (a, from) => {
    const to = spot(a);
    if (Math.abs(from.y - to.y) > 4 || !to.w || Math.abs(from.x - to.x) < 2) return;
    const m = move(a, [{ transform: `translateX(${from.x - to.x}px) scaleX(${from.w / to.w})` }, { transform: "none" }], 220, { pseudoElement: "::before" });
    if (m && from.at) m.currentTime = performance.now() - from.at;
  };
  const DAY = { bg: "#f3f3f3", card: "#ffffff", raised: "#ebebeb", line: "#d9d9d9", text: "#151515", muted: "#666666", accent: "#1751d5", link: "#1751d5" };
  R.palette = () => st.palette?.() || DAY;
  const painted = new WeakMap();
  function paint(root = R.root) {
    const p = R.palette(), sig = Object.keys(DAY).map(k => p[k]).join() + !!p.dark;
    // it gets asked every second, and nearly always nothing changed
    if (painted.get(root) === sig) return;
    painted.set(root, sig);
    for (const k of Object.keys(DAY)) root.style.setProperty("--" + k, p[k]);
    // text on the accent: whichever of black and white reads better. a theme may say #abc too
    const hex = p.accent.length < 7 ? p.accent.replace(/[\da-f]/gi, "$&$&") : p.accent, [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    root.style.setProperty("--on", r * .299 + g * .587 + b * .114 > 150 ? "#111" : "#fff");
    root.style.colorScheme = p.dark ? "dark" : "light";
  }
  const css = el("style");
  R.css = s => { css.textContent += s; };

  // the page goes, and the lists in it stop watching for the end and for their pictures. the engine holds on to whatever is still being watched
  function empty() {
    if (heavy(view)) tidy();
    within([...view.children]).forEach(l => l.close?.());
    view.replaceChildren();
  }
  function sync(again) {
    const r = find(location.pathname), path = location.pathname + location.search;
    const html = document.documentElement;
    if (!html) return;
    html.classList.toggle("rf-on", !!r || R.takes(location.pathname));
    // you asked for the site's own page: a thin line on top takes you back
    const line = document.querySelector("body>.rf-line-back");
    if (plain && plain === location.pathname && document.body) {
      if (!line) document.body.prepend(el("div", { className: "rf-line-back" }, T("так эту страницу показывает сайт", "this is the site's own page"), btn("reforged", () => R.reforged(), "go")));
      if (!css.isConnected) document.head.append(css);
      paint(document.body.firstElementChild);
    } else line?.remove();
    shut?.();
    if (!r) {
      // whatever was still loading has nowhere to come in anymore
      now++;
      if (root?.isConnected) {
        root.remove();
        // the page waits for you for a while, a big one not for long
        const big = heavy(view);
        clearTimeout(waiting);
        waiting = setTimeout(() => { if (!root.isConnected) { empty(); left = ""; if (big) tidy(500); } }, big ? 15000 : 60000);
      }
      left = mounted || left;
      shown = mounted = key = "";
      at = null;
      // on its own pages the site changes things without telling us: who you are, what you wrote
      if (!html.classList.contains("rf-on")) { R.forget(); left = ""; }
      return;
    }
    if (!document.body) return;
    if (!root) build();
    if (!css.isConnected) document.head.append(css);
    if (!root.isConnected) {
      // back from the chat to the page you left: it's still here while it loads again. any other page starts empty
      clearTimeout(waiting);
      if (left !== path) empty();
      document.body.append(root);
    }
    paint();
    const requested = st.pages?.scroll();
    if (path === shown && !again && requested == null) {
      // the same page, another place on it: a jump to something, or back from one
      const k = here(), y = scrolls.get(k);
      if (mounted !== path || k === key) return;
      key = k;
      y == null ? jump(true) : scroller().scrollTo({ top: y, behavior: "instant" });
      return;
    }
    // asked to load again before it ever came: then it's still the first time
    if (mounted !== path) again = false;
    const same = at === r.f && !again, back = requested ?? scrolls.get(here());
    shown = path;
    said = window.__sttr === "en";
    let titled = false;
    const mine = ++now;
    const q = new URLSearchParams(location.search);
    const ctx = { alive: () => mine === now && root.isConnected, again: () => mine === now && sync(true), head: t => { if (mine === now) { titled = true; document.title = t + " | spaceten"; } } };
    // the old page stays till the new one is ready. it dims if that takes a while, and only a really slow one gets the dots
    const before = view.firstElementChild, still = again || left === path && !!before;
    const t = again ? 0 : setTimeout(() => { if (mine === now) view.classList.add("busy"); }, 160), t2 = again ? 0 : setTimeout(() => { if (mine === now) { key = ""; view.classList.remove("busy"); view.replaceChildren(...(same && view.firstElementChild?.matches(".rf-head") ? [view.firstElementChild] : []), R.wait()); } }, before ? 900 : 250);
    (async () => r.f(r.m, q, ctx))().then(async node => {
      const got = [node].flat(4).filter(Boolean);
      // nothing on screen yet: the top of the page shows right away and the list comes in under it
      await Promise.race([Promise.all(within(got).map(l => l.ready)), new Promise(r => setTimeout(r, before ? 600 : 60))]);
      return got;
    }).catch(e => {
      if (!titled && mine === now) document.title = "spaceten";
      return [e.status === 404
        ? R.empty(T("такого тут нет", "there's no such thing here"), T("может, удалили или адрес с ошибкой", "maybe it was deleted, or the address is wrong"))
        : div("rf-empty", el("b", { textContent: e.message }), div("rf-row", btn(T("ещё раз", "try again"), () => sync(true), "go"), e.status === 401 && R.link("/login", "rf-btn", T("войти", "log in")), btn(T("открыть как на сайте", "open the site's page"), () => R.original())))];
    }).then(fresh => {
      clearTimeout(t);
      clearTimeout(t2);
      if (mine !== now) return;
      // a fresh load is hidden until the page is there (site.js). ours is
      html.removeAttribute("data-spaceten-load");
      const parts = l => l.flatMap(n => n.matches(".rf-cols") ? [...n.children] : [n]), top = scroller().scrollTop, fonts = [...document.querySelectorAll("style.rf-fonts")];
      const had = parts([...view.children]), on = same && view.querySelector(".rf-tabs a.on"), tab = on && { ...spot(on), row: ".rf-tabs" };
      const focus = document.activeElement, free = !focus || focus === document.body || root.contains(focus);
      key = "";
      dirty = false;
      at = r.f;
      mounted = path;
      view.classList.remove("busy");
      view.dataset.wide = r.wide ? "1" : "";
      view.dataset.full = r.full ? "1" : "";
      // the same page once more: nothing comes in anew
      left = "";
      if (still) fresh.flatMap(risen).forEach(rest);
      empty();
      view.replaceChildren(...fresh);
      const from = slid && performance.now() - slid.at < 220 ? slid : tab, to = from && !still && view.querySelector(from.row + " a.on");
      if (to) slide(to, from);
      slid = null;
      // the head just changes its words, and what was here already just stays. only what you asked for comes in, and lists do it themselves
      if (!still) for (const n of parts(fresh)) {
        const stage = n.matches(".rf-stage");
        if (n.matches(".rf-head,.rf-pbar,.rf-foot,.rf-chips") || n.querySelector(".rf-rise") || !stage && (!n.childElementCount || had.some(o => o.isEqualNode(n)))) continue;
        move(n, [{ opacity: 0, transform: stage ? "none" : "translateY(8px)" }, { opacity: 1, transform: "none" }], 200);
      }
      if (!view.querySelector(".rf-stage,.rf-themed")) fonts.forEach(f => f.remove()); else fonts.slice(0, -6).forEach(f => f.remove());
      const s = scroller();
      if (s !== root) {
        s.addEventListener("scroll", () => { if (key && s.isConnected) scrolls.set(key, s.scrollTop); }, { passive: true });
        s.tabIndex = -1;
        s.style.outline = "0";
      }
      if (free) s.focus({ preventScroll: true });
      reach(again ? top : back ?? 0, mine);
      if (!again && (back == null || requested === 0)) jump();
    });
  }
  // back to where you were. a long list or the comments may still be on their way, so it waits for them a moment, unless you move yourself
  async function reach(y, mine) {
    const s = scroller(), end = Date.now() + 2500, moves = ["wheel", "pointerdown", "keydown"];
    const go = () => { s.scrollTo({ top: y, behavior: "instant" }); return Math.abs(s.scrollTop - y) < 2; };
    if (go()) { key = here(); return; }
    const stop = () => {
      moves.forEach(t => removeEventListener(t, stop, true));
      if (mine === now && !key) scrolls.set(key = here(), s.scrollTop);
    };
    moves.forEach(t => addEventListener(t, stop, { capture: true, passive: true }));
    while (!key && mine === now && Date.now() < end) {
      const l = within([view]).find(l => l.more && !l.done);
      if (!l) await new Promise(r => setTimeout(r, 60));
      // it failed and says so itself, no point in asking again and again
      else if (!await l.more()) break;
      if (key || mine !== now) break;
      risen(view).forEach(rest);
      if (go()) break;
    }
    stop();
  }
  // a profile scrolls inside its own box
  const scroller = () => view.querySelector(":scope>.rf-stage")?.shadowRoot.querySelector("[data-profile-layout-root]") ?? root;
  const jump = soft => {
    let id = location.hash.slice(1);
    try { id = decodeURIComponent(id); } catch {}
    if (!id || !view) return false;
    const q = "#" + CSS.escape(id), own = view.querySelector(q), n = own ?? view.querySelector(":scope>.rf-stage")?.shadowRoot.querySelector(q);
    n?.scrollIntoView({ block: own ? "center" : "start", behavior: soft && !calm.matches ? "smooth" : "instant" });
    return !!n;
  };
  R.position = () => root?.isConnected ? scroller().scrollTop : window.scrollY;
  R.unsaved = () => root?.isConnected && (root.querySelector('.rf-thumbs img[src^="blob:"]') ||
    dirty && root.querySelector(".rf-form:not([data-autosave])"));
  R.again = () => sync(true);
  R.sync = sync;
  // the theme or the switch in settings changed while you look
  R.look = () => {
    const line = document.querySelector("body>.rf-line-back");
    if (line) paint(line);
    if (!root?.isConnected) return;
    paint();
    // another language: the words on the page follow, unless you're in the middle of typing or designing
    if (said !== (window.__sttr === "en") && !dirty && mounted === shown && !st.draft?.()) sync(true);
  };
  // the app flips this when you change the view in settings. it also says which one it is before every page, in the same
  // script with the theme and the volume: there's no document yet, so just remember it and touch nothing
  let started = false;
  window.__stpages_set = v => {
    const was = window.__stpages;
    window.__stpages = v;
    if (document.documentElement) document.documentElement.dataset.stSkin = v;
    if (!started || was === v) return;
    plain = "";
    sync();
    st.chatSync?.();
    if (!R.takes(location.pathname)) wake();
  };
  R.start = () => { const go = () => { document.documentElement.dataset.stSkin = window.__stpages || "reforged"; started = true; sync(); }; document.body ? go() : addEventListener("DOMContentLoaded", go, { once: true }); };
  setInterval(R.look, 1000);
})();
