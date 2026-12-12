// @name ru: подсветка упоминаний
// @name en: mention highlight
// @about ru: где тебя упомянули, твой ник подсвечен жёлтым, сразу видно
// @about en: wherever someone mentions you, your username lights up in yellow so you spot it right away
// @more ru: в комментах, записях, чатах и блоках профиля твой ник — с @ или просто словом, без разницы большие буквы или маленькие — подсвечивается мягким жёлтым. работает и на светлых, и на тёмных темах. сайт спрашивается только один раз, чтобы узнать твой ник, дальше всё помнит само.
// @more en: in comments, posts, chats and profile blurbs your username, with @ or as a plain word, any case, gets a soft yellow highlight. works on light and dark themes alike. the site is only asked once to find out your username, after that it's remembered.
// @tags ru: люди, чтение
// @tags en: people, reading
// @author: fucksynth
// @version: 1.0
let live = true;
// { id, name } of whoever is logged in
let me = spaceten.store.get("me", null);
let re = null;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const build = () => {
  const n = me?.name;
  // a whole word: no letter, digit or _ right before (or an @ for the bare name, so emails don't count) and none right after
  re = n ? new RegExp("(?<![\\p{L}\\p{N}_@])@?" + esc(n) + "(?![\\p{L}\\p{N}_])", "giu") : null;
  later();
};

// only reads, nothing gets posted anywhere
const get = async path => {
  const r = await fetch("/api/v1" + path, { credentials: "same-origin", headers: { Accept: "application/json" } });
  if (r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw new Error(r.status);
  return r.json();
};
let asked = 0, busy = false;
const whoami = async () => {
  if (busy || !live || Date.now() - asked < 60000) return;
  busy = true;
  asked = Date.now();
  try {
    const a = await get("/auth/me");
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
    if (me?.id === id && me.name) return;
    const p = await get("/people/" + encodeURIComponent(id));
    const name = p?.username ?? a?.username;
    if (!live || !name) return;
    me = { id, name };
    spaceten.store.set("me", me);
    build();
  } catch {
    // site hiccup, try again on a later page
  } finally {
    busy = false;
  }
};

// a highlight paints over the text without touching the page's nodes, so the site's own redraws never trip over it
const CSS_TEXT = "::highlight(stp-mentions-hit) { background-color: rgba(255, 210, 40, .38); }";
const hl = typeof Highlight === "function" && window.CSS?.highlights ? new Highlight() : null;
if (hl) {
  CSS.highlights.set("stp-mentions-hit", hl);
  spaceten.css(CSS_TEXT);
}

const SEL = ".st-body, .blog-entry-text, .bubble-text, .blurb-content";
const SKIP = "input, textarea, select, script, style, noscript, [contenteditable]:not([contenteditable=false])";
const scan = (box, out) => {
  const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, {
    acceptNode: n => !n.data.trim() || n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    re.lastIndex = 0;
    for (const m of n.data.matchAll(re)) {
      const r = new Range();
      r.setStart(n, m.index);
      r.setEnd(n, m.index + m[0].length);
      out.push(r);
    }
  }
};

// custom profiles live in an open shadow root, document-wide lookups and our css don't reach in there
const hosts = new Map();
const roots = () => [document, ...[...hosts.keys()].map(h => h.shadowRoot).filter(Boolean)];
let queued = 0;
function later() { queued ||= requestAnimationFrame(pass); }
const OPTS = { childList: true, subtree: true, characterData: true };
const mo = new MutationObserver(later);
const observe = () => {
  mo.disconnect();
  if (document.documentElement) mo.observe(document.documentElement, OPTS);
  hosts.forEach((_, h) => h.shadowRoot && mo.observe(h.shadowRoot, OPTS));
};

function pass() {
  queued = 0;
  if (!live || !hl) return;
  let gone = false;
  hosts.forEach((_, h) => h.isConnected || (hosts.delete(h), gone = true));
  if (gone) observe();
  // the ranges get rebuilt every time, nothing in the page changes so this never feeds itself
  const out = [];
  if (re) for (const r of roots()) {
    const boxes = [...r.querySelectorAll(SEL)];
    // a box inside another box would be counted twice
    for (const b of boxes) if (!b.parentElement?.closest(SEL)) scan(b, out);
  }
  hl.clear();
  out.forEach(r => hl.add(r));
}

spaceten.each(".st-layout-boundary", host => {
  const wait = () => {
    if (!live) return;
    if (host.shadowRoot) {
      let sheet = null;
      if (hl) {
        sheet = new CSSStyleSheet();
        sheet.replaceSync(CSS_TEXT);
        host.shadowRoot.adoptedStyleSheets = [...host.shadowRoot.adoptedStyleSheets, sheet];
      }
      hosts.set(host, sheet);
      mo.observe(host.shadowRoot, OPTS);
      later();
    } else if (host.isConnected) setTimeout(wait, 50);
  };
  wait();
});

build();
observe();
whoami();
// logged in or out somewhere along the way? look again, at most once a minute
spaceten.on(window, "popstate", () => setTimeout(() => {
  later();
  if (!location.pathname.startsWith("/login")) whoami();
}, 0));
spaceten.undo(() => {
  live = false;
  mo.disconnect();
  cancelAnimationFrame(queued);
  if (hl) {
    hl.clear();
    if (CSS.highlights.get("stp-mentions-hit") === hl) CSS.highlights.delete("stp-mentions-hit");
  }
  hosts.forEach((sheet, h) => {
    if (sheet && h.shadowRoot) h.shadowRoot.adoptedStyleSheets = h.shadowRoot.adoptedStyleSheets.filter(x => x !== sheet);
  });
});
