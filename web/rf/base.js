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
    if (r.status === 401) return T("сначала войди", "log in first");
    return m || T("сайт ответил ", "the site said ") + r.status;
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
    const p = fetch(API + path, { credentials: "same-origin" }).then(async r => {
      if (!r.ok) throw new Fail(await words(r), r.status);
      return r.json();
    });
    if (kept.size > 80) kept.clear();
    kept.set(path, { at: Date.now(), p });
    p.catch(() => { if (kept.get(path)?.p === p) kept.delete(path); });
    return p;
  };
  R.call = async (method, path, body) => {
    const r = await fetch(API + path, {
      method, credentials: "same-origin",
      headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), "X-SpaceTen-Request": "1" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    kept.clear();
    if (!r.ok) throw new Fail(await words(r), r.status);
    return r.status === 204 ? null : r.json().catch(() => null);
  };
  let who = null;
  R.me = async () => {
    try { who ??= (await R.get("/auth/me", 60000)) ?? null; } catch (e) { if (e.status !== 401) throw e; who = null; }
    return who;
  };
  R.forget = () => { who = null; kept.clear(); };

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
  // a button does its thing once: it's off until the thing is done, and a failure says why
  const btn = R.btn = (what, f, cls = "", title = "") => {
    const b = el("button", { type: "button", className: "rf-btn " + cls, title, ariaLabel: title }, what);
    b.onclick = async e => {
      e.stopPropagation();
      if (b.disabled) return;
      b.disabled = true;
      try { await f(b, e); } catch (x) { R.toast(x.message, true); } finally { b.disabled = false; }
    };
    return b;
  };
  // for things you can't take back: the first click asks, the second does it
  R.sure = (what, ask, f, cls = "") => {
    let t = 0;
    const b = btn(what, async () => {
      if (!t) {
        t = setTimeout(() => { t = 0; b.replaceChildren(...[what].flat()); b.classList.remove("bad"); }, 3500);
        b.replaceChildren(ask);
        b.classList.add("bad");
        return;
      }
      clearTimeout(t);
      t = 0;
      await f(b);
    }, cls);
    return b;
  };
  R.link = (path, props, ...kids) => el("a", { href: path, ...(typeof props === "string" ? { className: props } : props) }, ...kids);
  R.pic = id => id && ID.test(id) ? API + "/media/" + id : "";
  R.name = p => p?.display_name || p?.username || T("кто-то", "someone");
  R.to = p => "/profile/" + encodeURIComponent(p?.username || p?.id || p?.author_id || "");
  R.face = (p, size = 40, cls = "") => {
    const src = R.pic(p?.avatar_id), s = `--s:${size}px`;
    const box = el("span", { className: "rf-face " + cls, style: s });
    if (src) box.append(el("img", { src, alt: "", loading: "lazy", decoding: "async" }));
    else {
      box.textContent = ([...R.name(p).trim()][0] || "?").toUpperCase();
      box.classList.add("no");
    }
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
    root?.querySelector(".rf-toast")?.remove();
    const b = div("rf-toast" + (bad ? " bad" : ""), t);
    root?.append(b);
    setTimeout(() => b.remove(), bad ? 5000 : 2600);
  };
  // a little menu under a button. closes on any click outside, esc, or scroll
  let shut = null;
  R.menu = (at, items) => {
    if (shut) return shut();
    const box = div("rf-menu", items.filter(Boolean));
    root.append(box);
    const r = at.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px";
    box.style.top = (r.bottom + h + 12 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + "px";
    const out = e => { if (e.type !== "keydown" ? !box.contains(e.target) : e.key === "Escape") { e.type === "keydown" && e.stopPropagation(); shut?.(); } };
    shut = () => { box.remove(); ["pointerdown", "keydown", "wheel"].forEach(t => removeEventListener(t, out, true)); shut = null; };
    ["pointerdown", "keydown", "wheel"].forEach(t => addEventListener(t, out, true));
  };
  R.item = (icon, text, f, cls = "") => btn([R.icon(icon), text], async b => { if (!cls.includes("stay")) shut?.(); await f(b); }, "item " + cls);
  R.shut = () => shut?.();
  R.empty = (title, text) => div("rf-empty", el("b", { textContent: title }), text && el("span", { textContent: text }));
  R.wait = () => div("rf-wait", el("i"), el("i"), el("i"));

  // ---- text from people
  // links get clickable, everything else stays plain text. nothing from the server ever goes in as html here
  R.text = s => {
    const f = document.createDocumentFragment(), re = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])|(^|[\s(])@([\w.]{2,32})/g;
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
    const own = u?.origin === location.origin && !u.pathname.startsWith("/api/");
    return el("a", own ? { href: u.pathname + u.search + u.hash } : { href: u ? u.href : "#", target: "_blank", rel: "noopener noreferrer" }, text);
  };
  R.pics = list => {
    const ids = (list || []).filter(x => ID.test(x));
    if (!ids.length) return null;
    return el("div", { className: "rf-pics", data: { n: Math.min(ids.length, 4) } }, ids.map(id => {
      const i = el("img", { src: R.pic(id), alt: "", loading: "lazy", decoding: "async" });
      i.onclick = e => { e.preventDefault(); e.stopPropagation(); st.view(R.pic(id)); };
      return i;
    }));
  };

  // ---- parts of a page
  // tabs: [label, path, is it this one]. button: what you can make here
  R.head = (title, { sub, tabs, button, back } = {}) => div("rf-head",
    div("rf-head-top", back && btn(R.icon("back"), () => history.length > 1 ? history.back() : R.go(back), "icon", T("назад", "back")), div("rf-head-name", el("h1", {}, title), sub && el("small", {}, sub)), button),
    tabs && el("nav", { className: "rf-tabs" }, tabs.filter(Boolean).map(([t, p, on]) => R.link(p, on ? "on" : "", t))));
  R.make = (text, path) => R.link(path, "rf-btn go", R.icon("plus"), text);
  // a list that keeps going while you scroll. load(page) gives items, a short page means that's all of them
  R.feed = (load, draw, { size = 20, none, cls = "rf-list" } = {}) => {
    const box = div(cls), foot = div("rf-foot");
    let page = 0, busy = false, done = false;
    const seen = new Set();
    const more = async () => {
      if (busy || done) return;
      busy = true;
      foot.replaceChildren(R.wait());
      try {
        const got = await load(++page), list = Array.isArray(got) ? got : got.items;
        const fresh = list.filter(x => !seen.has(x.id) && seen.add(x.id));
        box.append(...fresh.map(draw).filter(Boolean));
        done = Array.isArray(got) ? list.length < size : !got.more;
        foot.replaceChildren();
        if (done && !seen.size) foot.append(none || R.empty(T("тут пока пусто", "nothing here yet")));
        busy = false;
        // a tall window with a short first page: keep going till there's something to scroll
        if (!done && foot.isConnected && foot.getBoundingClientRect().top < innerHeight + 600) more();
      } catch (e) {
        page--;
        busy = false;
        foot.replaceChildren(div("rf-empty", el("b", { textContent: e.message }), btn(T("ещё раз", "try again"), more)));
      }
    };
    // something new came in: it goes on top, what you're reading stays where it is
    if (load.fresh) alive = async () => {
      const list = (await load.fresh()).filter(x => !seen.has(x.id) && seen.add(x.id));
      if (box.isConnected && !busy) box.prepend(...list.map(draw).filter(Boolean));
    };
    const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) more(); }, { rootMargin: "800px 0px" });
    o.observe(foot);
    return [box, foot];
  };
  R.field = (label, input, about) => el("label", { className: "rf-field" }, el("span", { textContent: label }), input, about && el("small", { textContent: about }));
  R.input = (value = "", props = {}) => el("input", { className: "rf-in", type: "text", spellcheck: true, value: value ?? "", ...props });
  R.area = (value = "", props = {}) => {
    const t = el("textarea", { className: "rf-in", spellcheck: true, value: value ?? "", ...props });
    const grow = () => { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight + 2, 620) + "px"; };
    t.addEventListener("input", grow);
    queueMicrotask(() => requestAnimationFrame(grow));
    return t;
  };
  R.select = (value, options, f) => {
    const s = el("select", { className: "rf-in" }, options.map(([v, t]) => el("option", { value: v, textContent: t, selected: String(v) === String(value) })));
    if (f) s.onchange = () => f(s.value);
    return s;
  };
  R.check = (on, f) => {
    const c = el("input", { type: "checkbox", className: "rf-check", checked: !!on });
    if (f) c.onchange = async () => { try { await f(c.checked); } catch (e) { c.checked = !c.checked; R.toast(e.message, true); } };
    return c;
  };
  // the site's picture with letters. only a person reads it, we just show it and pass on what you typed
  R.captcha = () => {
    const img = el("img", { alt: T("капча", "captcha") }), input = R.input("", { placeholder: T("буквы с картинки", "letters from the picture"), autocomplete: "off", spellcheck: false });
    let id = null;
    const renew = async () => {
      input.value = "";
      const c = await fetch(API + "/auth/captcha", { credentials: "same-origin" }).then(r => r.json());
      id = c.id;
      const src = String(c.image ?? c.svg ?? c.url ?? "");
      img.src = /^(data:image\/|\/api\/)/.test(src) ? src : src.startsWith("<svg") ? "data:image/svg+xml," + encodeURIComponent(src) : "data:image/png;base64," + src;
    };
    renew().catch(() => {});
    return { node: div("rf-captcha", img, btn("↻", renew, "icon", T("другая картинка", "another one")), input), renew, get value() { return { captcha_id: id, captcha: input.value.trim() }; }, ok: () => !!input.value.trim(), focus: () => input.focus() };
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
    text?.addEventListener("paste", e => { const g = [...e.clipboardData?.files || []]; if (g.length) { e.preventDefault(); add(g); } });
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
  let alive = null;
  R.fresh = () => { kept.clear(); return root?.isConnected && root.scrollTop < 300 ? alive?.()?.catch?.(() => {}) : null; };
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
  R.go = path => {
    const u = new URL(path, location.origin);
    if (u.origin !== location.origin) return;
    const p = u.pathname + u.search + u.hash;
    if (p === location.pathname + location.search + location.hash) return R.again();
    if (!R.takes(u.pathname)) return window.__go(p);
    history.pushState(null, "", p);
    moved();
  };
  // the same page as the site makes it, until you leave it
  R.original = () => { plain = location.pathname; sync(); wake(); };
  R.reforged = () => { plain = ""; sync(); };

  let root = null, view = null, now = 0, at = null, scrolls = new Map(), key = "";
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
    root = R.root = el("div", { id: "rf" }, view);
    root.addEventListener("scroll", () => { if (key) scrolls.set(key, root.scrollTop); }, { passive: true });
    root.addEventListener("click", e => {
      const a = e.target.closest?.("a[href]") ?? e.composedPath().find(n => n instanceof HTMLAnchorElement);
      if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
      e.preventDefault();
      R.go(u.pathname + u.search + u.hash);
    });
  }
  const DAY = { bg: "#f3f3f3", card: "#ffffff", raised: "#ebebeb", line: "#d9d9d9", text: "#151515", muted: "#666666", accent: "#1751d5", link: "#1751d5" };
  R.palette = () => st.palette?.() || DAY;
  function paint(root = R.root) {
    const p = R.palette();
    for (const k of Object.keys(DAY)) root.style.setProperty("--" + k, p[k]);
    // text on the accent: whichever of black and white reads better
    const [r, g, b] = [1, 3, 5].map(i => parseInt(p.accent.slice(i, i + 2), 16));
    root.style.setProperty("--on", r * .299 + g * .587 + b * .114 > 150 ? "#111" : "#fff");
    root.style.colorScheme = p.dark ? "dark" : "light";
  }
  const css = el("style");
  R.css = s => { css.textContent += s; };

  let shown = "";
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
    if (!r) { root?.remove(); shown = ""; at = null; key = ""; return; }
    if (!document.body) return;
    if (!root) build();
    if (!css.isConnected) document.head.append(css);
    if (!root.isConnected) document.body.append(root);
    paint();
    shut?.();
    if (path === shown && !again) return jump();
    alive = null;
    const same = at === r.f && !again, back = scrolls.get(here());
    shown = path;
    at = r.f;
    const mine = ++now;
    const q = new URLSearchParams(location.search);
    const ctx = { alive: () => mine === now && root.isConnected, again: () => mine === now && sync(true), head: t => { document.title = t + " | spaceten"; } };
    // an instant answer never flashes a spinner
    const t = setTimeout(() => { if (mine === now && !again) { key = ""; view.replaceChildren(R.wait()); root.scrollTop = 0; } }, same ? 350 : 120);
    (async () => r.f(r.m, q, ctx))().then(node => node, e => e.status === 404
      ? R.empty(T("такого тут нет", "there's no such thing here"), T("может, удалили или адрес с ошибкой", "maybe it was deleted, or the address is wrong"))
      : div("rf-empty", el("b", { textContent: e.message }), div("rf-row", btn(T("ещё раз", "try again"), () => sync(true), "go"), e.status === 401 && R.link("/login", "rf-btn", T("войти", "log in")), btn(T("открыть как на сайте", "open the site's page"), () => R.original())))).then(node => {
      clearTimeout(t);
      if (mine !== now) return;
      key = "";
      // a fresh load is hidden until the page is there (site.js). ours is
      html.removeAttribute("data-spaceten-load");
      const top = scroller().scrollTop;
      const fonts = [...document.querySelectorAll("style.rf-fonts")];
      view.replaceChildren(...[node].flat(4).filter(Boolean));
      if (!view.querySelector(".rf-stage,.rf-themed")) fonts.forEach(f => f.remove()); else fonts.slice(0, -6).forEach(f => f.remove());
      view.dataset.wide = r.wide ? "1" : "";
      view.dataset.full = r.full ? "1" : "";
      if (scroller() !== root) scroller().addEventListener("scroll", e => { if (key) scrolls.set(key, e.target.scrollTop); }, { passive: true });
      if (!again) { view.classList.remove("in"); void view.offsetWidth; view.classList.add("in"); }
      scroller().scrollTop = again ? top : back ?? 0;
      key = here();
      if (back == null && !again) jump();
    });
  }
  // a profile scrolls inside its own box
  const scroller = () => view.querySelector(":scope>.rf-stage")?.shadowRoot.querySelector("[data-profile-layout-root]") ?? root;
  const jump = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id) view.querySelector("#" + CSS.escape(id))?.scrollIntoView({ block: "center" }); };
  R.again = () => sync(true);
  R.sync = sync;
  // the theme or the switch in settings changed while you look
  R.look = () => { if (root?.isConnected) paint(); };
  // the app flips this when you change the view in settings. it also says which one it is before every page, in the same
  // script with the theme and the volume: there's no document yet, so just remember it and touch nothing
  let started = false;
  window.__stpages_set = v => {
    const was = window.__stpages;
    window.__stpages = v;
    if (!started || was === v) return;
    plain = "";
    sync();
    st.chatSync?.();
    if (!R.takes(location.pathname)) wake();
  };
  R.start = () => { const go = () => { started = true; sync(); }; document.body ? go() : addEventListener("DOMContentLoaded", go, { once: true }); };
  setInterval(R.look, 1000);
})();
