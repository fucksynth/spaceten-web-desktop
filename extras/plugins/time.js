// @name ru: точное время
// @name en: exact time
// @about ru: наводишь на «3 часа назад» — видишь точную дату и время
// @about en: hover over "3 hours ago" and see the exact date and time
// @more ru: всё, где сайт пишет время словами («5 минут назад», «2 дня назад», «осталось 3 часа»), подчёркнуто пунктиром, а в подсказке точная дата и время по твоим часам, типа «11 декабря 2026, 14:05». у обычных дат с часами тоже появляется такая подсказка. ничего никуда не отправляет, берёт то, что сайт уже загрузил.
// @more en: everywhere the site writes time in words ("5 minutes ago", "2 days ago", "expires in 3 hours") gets a dotted underline, and the tooltip shows the exact date and time in your timezone, like "December 11, 2026, 2:05 PM". plain timestamps get the same tooltip too. nothing gets sent anywhere, it uses what the site already loaded.
// @tags ru: чтение, удобство
// @tags en: reading, handy
// @author: fucksynth
// @version: 1.2
// @for: original
const ru = () => window.__sttr === "ru";
let live = true;

// "11 декабря 2026, 14:05" / "December 11, 2026, 2:05 PM"
// one formatter per language, building them is the slow part
const fmts = {};
const fmt = r => fmts[r] ||= new Intl.DateTimeFormat(r ? "ru-RU" : "en-US", r
  ? { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }
  : { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
// the same dates come up on every pass, so the answers are kept
const said = new Map();
const exact = v => {
  const r = ru(), k = r + " " + v;
  if (said.has(k)) return said.get(k);
  if (said.size > 500) said.clear();
  const s = spell(v, r);
  said.set(k, s);
  return s;
};
const spell = (v, r) => {
  const d = new Date(v);
  if (isNaN(d)) return "";
  const p = {};
  for (const x of fmt(r).formatToParts(d)) p[x.type] = x.value;
  return r ? `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}` : `${p.month} ${p.day}, ${p.year}, ${p.hour}:${p.minute} ${p.dayPeriod ?? ""}`.trim();
};

// the site writes these in english and only then gets translated, so the english text in react's props is what we read.
// same math as the site: "N units ago" / "just now", and "Expires in N hours/days"
const UNITS = [["year", 31536e3], ["month", 2592e3], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
const ago = (v, now) => {
  const s = Math.max(0, (now - new Date(v).valueOf()) / 1e3);
  for (const [u, n] of UNITS) {
    const k = Math.floor(s / n);
    if (k) return k + " " + u + (k === 1 ? "" : "s") + " ago";
  }
  return "just now";
};
const left = (v, now) => {
  const h = Math.ceil((new Date(v).valueOf() - now) / 36e5);
  if (h <= 0) return "Expired";
  const k = h <= 24 ? h : Math.ceil(h / 24), u = h <= 24 ? "hour" : "day";
  return "Expires in " + k + " " + u + (k === 1 ? "" : "s");
};
const AGO = /(?:^|\s)((\d+) (year|month|week|day|hour|minute)s? ago|just now)$/;
const LEFT = /^Expires in (\d+) (hour|day)s?$/;
const SECS = Object.fromEntries(UNITS);

// what kind of time a piece of text is and which field of the post it came from
const parse = (s, before) => {
  let m = LEFT.exec(s);
  if (m) return { s, field: "expires_at", n: +m[1], u: m[2], left: true };
  m = AGO.exec(s);
  if (!m) return null;
  // "updated 3 hours ago" and "Last post: 3 hours ago" are updated_at, falling back to created_at like the site does
  const upd = /^updated /.test(s) || /Last post: $/.test(before ?? "");
  return { s, core: m[1], field: upd ? "updated" : "created_at", n: +(m[2] ?? 0), u: m[3] };
};
const valueOf = (o, field) => field === "updated" ? o.updated_at || o.created_at : o[field];
const has = (o, field) => (field === "updated" ? "created_at" : field) in o;
// 2: same text as the site would write right now. 1: could be that text from an earlier render. 0: no
const fits = (t, v) => {
  if (!v || isNaN(new Date(v))) return 0;
  const now = Date.now();
  if (t.left) {
    if (left(v, now) === t.s) return 2;
    return new Date(v).valueOf() - now <= t.n * SECS[t.u] * 1e3 ? 1 : 0;
  }
  if (ago(v, now) === t.core) return 2;
  return (now - new Date(v).valueOf()) / 1e3 >= t.n * (SECS[t.u] ?? 0) ? 1 : 0;
};

const fiberOf = n => {
  for (const k of Object.keys(n)) if (k.startsWith("__reactFiber$")) return n[k];
  return null;
};
const plain = o => o && typeof o === "object" && !o.$$typeof && !(o instanceof Node) && !(o instanceof Window);
// the post a time belongs to: props of the components above it first, then the data they hold
const lookup = (fiber, t) => {
  let key = null;
  for (let f = fiber, i = 0; f && i < 40; f = f.return, i++) {
    if (key == null && f.key != null) key = String(f.key);
    const found = [];
    const take = o => {
      if (!plain(o) || !has(o, t.field)) return;
      let score = fits(t, valueOf(o, t.field));
      if (!score) return;
      if (key != null && o.id != null && String(o.id) === key) score += 2;
      found.push({ score, v: valueOf(o, t.field) });
    };
    const props = f.memoizedProps;
    if (plain(props)) for (const k in props) if (k !== "children") take(props[k]);
    // list items without a component of their own: the list's data, matched by the item's key
    if ([0, 1, 11, 14, 15].includes(f.tag)) {
      const seen = new Set();
      const dig = (o, d) => {
        if (!o || typeof o !== "object" || seen.has(o) || seen.size > 2000) return;
        seen.add(o);
        if (Array.isArray(o)) return o.slice(0, 200).forEach(x => dig(x, d - 1));
        if (!plain(o)) return;
        take(o);
        if (d > 0) for (const k of Object.keys(o).slice(0, 40)) dig(o[k], d - 1);
      };
      for (let h = f.tag === 1 ? null : f.memoizedState, j = 0; h && j < 40; h = h.next, j++) dig(h.memoizedState, 4);
    }
    if (!found.length) continue;
    const best = Math.max(...found.map(x => x.score));
    const top = new Set(found.filter(x => x.score === best).map(x => new Date(x.v).valueOf()));
    // exact text, or the item's own record. and never two different answers
    if ((best >= 2) && top.size === 1) return found.find(x => x.score === best).v;
  }
  return null;
};

// where the site writes relative times (the lists, entry pages, layouts, friend requests, "joined")
const SPOTS = [
  ".blog-entry-meta",
  ".blog-entry-box > .blog-entry-category",
  ".legacy-forum-topic > small",
  ".publish-date",
  ".layout-meta",
  ".legacy-joined",
  ".legacy-request-date",
  ".legacy-request > div > p",
].join(", ");

// text node -> { s, v, at } so the react walk happens once per piece of text.
// on another page react can keep the node, and "2 days ago" there is somebody else's, so the address counts too
const memo = new WeakMap();
const solve = (node, fiber, s, before) => {
  const m = memo.get(node), at = location.pathname + location.search;
  if (m && m.s === s && m.at === at) return m.v;
  const t = parse(s, before);
  let v = null;
  // weird objects in react's data (throwing getters and such) just mean no answer
  try { v = t ? lookup(fiber, t) : null; } catch {}
  memo.set(node, { s, v, at });
  return v;
};
// [text node, iso] for each relative time inside a spot
const times = el => {
  const out = [];
  const kids = [...el.childNodes];
  let before = "";
  for (const n of kids) {
    if (n.nodeType !== 3) { before = ""; continue; }
    const f = fiberOf(n);
    if (!f || typeof f.memoizedProps !== "string") { before = ""; continue; }
    const v = solve(n, f.return, f.memoizedProps, before);
    if (v) out.push([n, v]);
    before = f.memoizedProps;
  }
  // a single string child has no fiber of its own, the element holds it
  if (!out.length && kids.length === 1 && kids[0].nodeType === 3) {
    const f = fiberOf(el);
    const s = f?.memoizedProps?.children;
    if (typeof s === "string") {
      const v = solve(kids[0], f, s, "");
      if (v) out.push([kids[0], v]);
    }
  }
  return out;
};

// the dotted line. a highlight doesn't touch the page's nodes, so react never notices
const CSS_TEXT = "::highlight(stp-time) { text-decoration: underline dotted; text-decoration-thickness: 1px; }";
const hl = typeof Highlight === "function" && window.CSS?.highlights ? new Highlight() : null;
if (hl) {
  CSS.highlights.set("stp-time", hl);
  spaceten.css(CSS_TEXT);
}
// text node -> its range. only what changed gets touched, so the page isn't repainted for nothing
const marks = new Map();
const underline = want => {
  marks.forEach((r, n) => {
    if (want.has(n) && r.startContainer === n && !r.startOffset && r.endOffset === n.length) return;
    hl.delete(r);
    marks.delete(n);
  });
  for (const n of want) {
    if (marks.has(n)) continue;
    const r = new Range();
    r.selectNodeContents(n);
    hl.add(r);
    marks.set(n, r);
  }
};
// the reforged pages write "3 h" or "yesterday at 14:05" into a <time> with the date and a tooltip, only the line is missing.
// a bare "14:05" is a time already
const wordy = el => el.firstChild?.nodeType === 3 && el.firstChild.data.trim() && !/^\d{1,2}:\d\d/.test(el.firstChild.data)
  && (el.getRootNode().host ?? el).closest("#rf");

// the elements whose title is ours
const titled = new Set();
const tip = (el, text) => {
  if (!titled.has(el)) {
    // somebody else's tooltip stays
    if (el.hasAttribute("title")) return;
    titled.add(el);
  }
  if (el.title !== text) el.title = text;
};
// the element doesn't hold a time anymore (react reused it): our title goes
const untip = el => {
  if (titled.delete(el)) el.removeAttribute("title");
};

// custom profiles live in an open shadow root, document-wide lookups and our css don't reach in there
const hosts = new Map();
const roots = () => [document, ...[...hosts.keys()].map(h => h.shadowRoot).filter(Boolean)];
let queued = 0;
const later = () => { queued ||= requestAnimationFrame(pass); };
// text changes too: the translation swaps the words in place
const OPTS = { childList: true, subtree: true, characterData: true };
// the new chat has its own times with tooltips, whatever moves in there is none of our business
const chat = n => (n.nodeType === 1 ? n : n.parentElement)?.closest("#stx, #stm-chat");
const mo = new MutationObserver(list => { if (!queued && list.some(r => !chat(r.target))) later(); });
// the document itself, so it works even before <html> is there
const observe = () => {
  mo.disconnect();
  mo.observe(document, OPTS);
  hosts.forEach((_, h) => h.shadowRoot && mo.observe(h.shadowRoot, OPTS));
};

function pass() {
  queued = 0;
  if (!live) return;
  let gone = false;
  hosts.forEach((_, h) => h.isConnected || (hosts.delete(h), gone = true));
  if (gone) observe();
  titled.forEach(el => el.isConnected || untip(el));
  const want = new Set();
  for (const r of roots()) {
    for (const el of r.querySelectorAll(SPOTS)) {
      const found = times(el);
      if (!found.length) { untip(el); continue; }
      for (const [n] of found) if (n.data.trim()) want.add(n);
      tip(el, found.length === 1 ? exact(found[0][1]) : found.map(([n, v]) => n.data.trim() + " — " + exact(v)).join("\n"));
    }
    // plain timestamps already say the time, they just get the same tooltip
    for (const el of r.querySelectorAll("time[datetime]")) {
      if (hl && wordy(el)) want.add(el.firstChild);
      if (el.hasAttribute("title") && !titled.has(el)) continue;
      const t = exact(el.getAttribute("datetime"));
      if (t) tip(el, t);
      else untip(el);
    }
  }
  if (hl) underline(want);
}

spaceten.each(".st-layout-boundary, #rf .rf-stage", host => {
  // a closed or never-made shadow root shouldn't keep us polling forever
  let tries = 100;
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
    } else if (host.isConnected && --tries > 0) setTimeout(wait, 50);
  };
  wait();
});

// a finger can't hover, so there a tap shows the same thing in a small bubble
spaceten.css(`
.stp-time-tip { position: fixed; z-index: 2147483600; box-sizing: border-box; max-width: calc(100vw - 16px); padding: 7px 11px; border-radius: 10px; background: #222; color: #fff; font: 13px/1.35 system-ui, sans-serif; white-space: pre-line; pointer-events: none; animation: stp-time-in .14s ease-out; }
@keyframes stp-time-in { from { opacity: 0; transform: translateY(4px); } }
@media (prefers-reduced-motion: reduce) { .stp-time-tip { animation: none; } }`);
let bubble = null, fade = 0;
const drop = () => {
  clearTimeout(fade);
  bubble?.remove();
  bubble = null;
};
const finger = matchMedia("(hover: none)");
spaceten.on(document, "click", e => {
  if (e.pointerType ? e.pointerType !== "touch" : !finger.matches) return;
  const path = e.composedPath().filter(n => n instanceof Element);
  const el = path.find(n => titled.has(n) || n.matches("time[datetime][title]"));
  // links and buttons keep their own tap
  if (!el || path.some(n => n.matches("a, button, summary, label")) || chat(el)) return;
  drop();
  bubble = document.createElement("div");
  bubble.className = "stp-time-tip";
  bubble.textContent = el.title;
  document.body.append(bubble);
  const w = bubble.offsetWidth, h = bubble.offsetHeight;
  bubble.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - w / 2)) + "px";
  bubble.style.top = (e.clientY - h - 14 < 8 ? e.clientY + 18 : e.clientY - h - 14) + "px";
  fade = setTimeout(drop, 3000);
});
spaceten.on(document, "pointerdown", drop, true);
spaceten.on(document, "scroll", drop, { capture: true, passive: true });

// a language switch rewrites the words on the page, so the observer sees it and the tooltips follow
observe();
later();
spaceten.on(window, "popstate", () => setTimeout(later, 0));
spaceten.undo(() => {
  live = false;
  drop();
  mo.disconnect();
  cancelAnimationFrame(queued);
  if (hl) {
    hl.clear();
    marks.clear();
    if (CSS.highlights.get("stp-time") === hl) CSS.highlights.delete("stp-time");
  }
  hosts.forEach((sheet, h) => {
    if (sheet && h.shadowRoot) h.shadowRoot.adoptedStyleSheets = h.shadowRoot.adoptedStyleSheets.filter(x => x !== sheet);
  });
  titled.forEach(el => el.removeAttribute("title"));
  titled.clear();
});
