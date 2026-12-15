// @name ru: подсветка упоминаний
// @name en: mention highlight
// @about ru: где тебя упомянули, твой ник подсвечен жёлтым, сразу видно
// @about en: wherever someone mentions you, your username lights up in yellow so you spot it right away
// @more ru: в комментах, записях, чатах и блоках профиля твой ник — с @ или просто словом, без разницы большие буквы или маленькие — подсвечивается мягким жёлтым. работает и на светлых, и на тёмных темах. сайт спрашивается только один раз, чтобы узнать твой ник, дальше всё помнит само.
// @more en: in comments, posts, chats and profile blurbs your username, with @ or as a plain word, any case, gets a soft yellow highlight. works on light and dark themes alike. the site is only asked once to find out your username, after that it's remembered.
// @tags ru: люди, чтение
// @tags en: people, reading
// @author: fucksynth
// @version: 1.2
// no highlights in this browser: nothing to show, so nothing to ask or watch either
if (typeof Highlight !== "function" || !window.CSS?.highlights) return;
let live = true;
// { id, name } of whoever is logged in
let me = spaceten.store.get("me", null);
let re = null;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const build = () => {
  const n = me?.name;
  // a whole word: no letter, digit or _ on either side. no @ glued to it either, emails don't count
  re = n ? new RegExp("(?<![\\p{L}\\p{N}_@])@?" + esc(n) + "(?![\\p{L}\\p{N}_]|@[\\p{L}\\p{N}])", "giu") : null;
  later();
};

// only reads, nothing gets posted anywhere
const get = async path => {
  const r = await fetch("/api/v1" + path, { credentials: "same-origin", headers: { Accept: "application/json" } });
  if (r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw new Error(r.status);
  return r.json();
};
let busy = false, again = false, known = false;
const whoami = async () => {
  if (!live) return;
  // a check asked for mid-flight runs right after, so a fresh login isn't missed
  if (busy) return void (again = true);
  busy = true;
  try {
    const a = await get("/auth/me");
    if (!live) return;
    known = true;
    const id = a?.id ?? a?.user?.id;
    if (!id) {
      // logged out, nothing to look for
      if (me) {
        me = null;
        spaceten.store.set("me", undefined);
        build();
      }
      return;
    }
    // /auth/me already has the username, the profile is only a fallback. a renamed account gets picked up too
    let name = a?.username ?? a?.user?.username;
    if (!name) {
      if (me?.id === id && me.name) return;
      name = (await get("/people/" + encodeURIComponent(id)))?.username;
    }
    if (!live || !name || me?.id === id && me.name === name) return;
    me = { id, name };
    spaceten.store.set("me", me);
    build();
  } catch {
    // site hiccup, the next page you open tries again
    known = false;
  } finally {
    busy = false;
    if (again && live) {
      again = false;
      whoami();
    }
  }
};

// a highlight paints over the text without touching the page's nodes, so the site's own redraws never trip over it
const CSS_TEXT = "::highlight(stp-mentions-hit) { background-color: rgba(255, 210, 40, .38); }";
const hl = new Highlight();
CSS.highlights.set("stp-mentions-hit", hl);
spaceten.css(CSS_TEXT);

// where people write: the site's own pages, the reforged ones, the new chat, the phone app
const SEL = [
  ".st-body, .blog-entry-text, .bubble-text, .blurb-content, .st-profile-blurbs .section, .interests-table .data-col",
  ".rf-body, .rf-ctext, .rf-cut",
  "#stx .stx-t",
  "#stm-chat .m .b > span, #stm-entry .body, #stm-entry .txt, #stm-scr .fld > div, #stm-scr .wc .s > div, .stm-feed .tx",
].join(", ");
// custom profiles and posts with a look of their own live in an open shadow root
const HOST = ".st-layout-boundary, #rf .rf-stage, #rf .rf-themed", ANY = SEL + ", " + HOST;
const SKIP = "input, textarea, select, script, style, noscript, [contenteditable]:not([contenteditable=false])";
const scan = (box, out) => {
  const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, {
    acceptNode: n => !n.data.trim() || n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    for (const m of n.data.matchAll(re)) {
      const r = new Range();
      r.setStart(n, m.index);
      r.setEnd(n, m.index + m[0].length);
      out.push(r);
    }
  }
};

// document-wide lookups and our css don't reach into a shadow root, so each one gets its own
const hosts = new Map();
const roots = () => [document, ...[...hosts.keys()].map(h => h.shadowRoot).filter(Boolean)];
let queued = 0;
function later() { queued ||= requestAnimationFrame(pass); }
const OPTS = { childList: true, subtree: true, characterData: true };
// only changes in or around the boxes we read count, a ticking clock or a menu elsewhere doesn't cost a rescan
const near = n => !!(n.nodeType === 1 ? n : n.parentElement)?.closest(SEL);
const holds = n => n.nodeType === 1 && (n.matches(ANY) || !!n.querySelector(ANY));
const mo = new MutationObserver(list => {
  if (queued || !re) return;
  for (const r of list) {
    if (near(r.target) || [...r.addedNodes].some(holds) || [...r.removedNodes].some(holds)) return later();
  }
});
const observe = () => {
  mo.disconnect();
  // the document itself: at launch we run before there's an <html>
  mo.observe(document, OPTS);
  hosts.forEach((_, h) => h.shadowRoot && mo.observe(h.shadowRoot, OPTS));
};

const join = h => {
  if (hosts.has(h) || !h.shadowRoot) return;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS_TEXT);
  h.shadowRoot.adoptedStyleSheets = [...h.shadowRoot.adoptedStyleSheets, sheet];
  hosts.set(h, sheet);
  mo.observe(h.shadowRoot, OPTS);
};
const leave = (sheet, h) => { h.shadowRoot.adoptedStyleSheets = h.shadowRoot.adoptedStyleSheets.filter(x => x !== sheet); };

let shown = [];
const same = (a, b) => a.startContainer === b.startContainer && a.startOffset === b.startOffset && a.endOffset === b.endOffset;
function pass() {
  queued = 0;
  if (!live) return;
  let gone = false;
  hosts.forEach((sheet, h) => {
    if (h.isConnected) return;
    // take our css back too, in case the same host shows up again after we're off
    leave(sheet, h);
    hosts.delete(h);
    gone = true;
  });
  if (gone) observe();
  // one that went away and came back
  document.querySelectorAll(HOST).forEach(join);
  // the ranges get rebuilt every time, nothing in the page changes so this never feeds itself
  const out = [];
  if (re) for (const r of roots()) {
    const boxes = [...r.querySelectorAll(SEL)];
    // a box inside another box would be counted twice
    for (const b of boxes) if (!b.parentElement?.closest(SEL)) scan(b, out);
  }
  // a new message without your name in it: what's lit stays as it is, nothing to repaint
  if (out.length === shown.length && out.every((r, i) => same(r, shown[i]))) return;
  shown = out;
  hl.clear();
  out.forEach(r => hl.add(r));
}

spaceten.each(HOST, host => {
  // the site attaches the shadow root right away, so don't wait on it forever
  let tries = 40;
  const wait = () => {
    if (!live) return;
    if (host.shadowRoot) {
      join(host);
      later();
    } else if (host.isConnected && --tries > 0) setTimeout(wait, 50);
  };
  wait();
});

build();
observe();
whoami();
// asked once at start, and on the next page if that failed. after that only when leaving a login/signup page, that's where the account changes.
// logging out leaves the old name lit, harmless, and the next login fixes it
const AUTH = /^\/(login|signup|qr-login|reset-password|logout)(\/|$)/;
let path = location.pathname;
const moved = () => setTimeout(() => {
  const was = path;
  path = location.pathname;
  if (was !== path && (!known || AUTH.test(was) && !AUTH.test(path))) whoami();
}, 0);
// pushState doesn't fire popstate, the navigation api sees every move
if (window.navigation) spaceten.on(navigation, "currententrychange", moved);
else spaceten.on(window, "popstate", moved);
spaceten.undo(() => {
  live = false;
  mo.disconnect();
  cancelAnimationFrame(queued);
  hl.clear();
  if (CSS.highlights.get("stp-mentions-hit") === hl) CSS.highlights.delete("stp-mentions-hit");
  hosts.forEach(leave);
  hosts.clear();
});
