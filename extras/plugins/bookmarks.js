// @name ru: закладки
// @name en: bookmarks
// @about ru: ☆ у комментов, записей и тем. нажал — сохранилось, список потом на странице избранного
// @about en: a ☆ on comments, posts and topics. click it to save, the list is on your favorites page
// @more ru: у коммента рядом с «ответить», у записи в блоге, бюллетеня или темы на форуме рядом с автором есть ☆. клик — и оно в закладках (★). на странице избранного (favs) внизу появляется раздел «закладки»: свежие сверху, есть поиск, клик ведёт прямо к нужному месту, × убирает. до 500 штук. всё лежит только на этом компьютере.
// @more en: a comment has a ☆ next to "reply", a blog post, bulletin or forum topic has one next to the author. click it and it's bookmarked (★). your favorites page (favs) gets a "bookmarks" section at the bottom: newest on top, with search, a click takes you right to the spot, × removes it. up to 500 of them. everything stays on this computer only.
// @tags ru: чтение, удобство
// @tags en: reading, handy
// @author: fucksynth
// @version: 1.2
const ru = () => window.__sttr === "ru";
const MAX = 500;
let live = true;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// [{ kind, title, author, url, at }], newest first
// a link only ever points somewhere on this site: "/..." but not "//host"
const okUrl = u => typeof u === "string" && /^\/(?![/\\])/.test(u);
// someone's href -> path on this site, or null if it leads anywhere else
const local = href => {
  try {
    const u = new URL(href, location.href);
    return u.origin === location.origin ? u.pathname + u.search + u.hash : null;
  } catch { return null; }
};
let items = spaceten.store.get("items", []);
if (!Array.isArray(items)) items = [];
// whatever is in storage gets checked, a broken entry shouldn't take the whole thing down
{
  const seen = new Set();
  items = items.filter(x => x && okUrl(x.url) && !seen.has(x.url) && seen.add(x.url)).map(x => ({
    kind: String(x.kind ?? ""), title: String(x.title ?? ""), author: String(x.author ?? ""), url: x.url, at: Number(x.at) || 0,
  }));
}
let saved = new Set(items.map(x => x.url));
const save = () => {
  items = items.slice(0, MAX);
  spaceten.store.set("items", items);
  saved = new Set(items.map(x => x.url));
  paintStars();
  if (section.isConnected) fill();
};

const squash = s => String(s ?? "").replace(/\s+/g, " ").trim();
const cut = s => (s = squash(s)).length > 120 ? s.slice(0, 119) + "…" : s;
const kindOf = path => /^\/forum\//.test(path) ? "forum" : /^\/bulletins?\//.test(path) ? "bulletin" : "blog";

// the first name link that belongs to this block itself, not one in a reply or in the text
const author = el => {
  for (const a of el.querySelectorAll('a[href^="/profile/"]')) {
    const b = a.parentElement.closest(".st-reply-branch, .st-body, .st-reply-context, article, tr");
    if (b === el) return squash(a.textContent);
  }
  return "";
};
// what a comment says. "↪ name" in front of an answer isn't part of it. only a picture in there? then it has no words
const said = body => {
  const re = body?.firstChild;
  return body ? cut(re?.className === "rf-re" ? body.textContent.slice(re.textContent.length) : body.textContent) : "";
};
// the address of the post you're reading. layouts aren't posts, they have their own favorites
const entry = () => /^\/(blog|bulletin|forum\/topic)\/[^/?#]+/.exec(location.pathname)?.[0] ?? null;
// the part of a block that's its own and not a nested reply's
const own = (el, sel) => {
  for (const x of el.querySelectorAll(sel)) if (x.closest('article, tr[id^="comment-"]') === el) return x;
  return null;
};

// the star is the site's own kind of button so it looks like it belongs.
// the few inline bits are for places where the site's class has no style
const button = cls => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls + " stp-bookmarks-star";
  if (cls === "link-button") Object.assign(b.style, { background: "none", border: "0", padding: "0", font: "inherit", color: "inherit", cursor: "pointer" });
  return b;
};
// a bit of text in front of the star, like the " -- " in a meta line
const lead = (text, b) => {
  const s = document.createElement("span");
  s.className = "stp-bookmarks-spot";
  s.append(text, b);
  return s;
};

// everything that can get a star: where it goes and what gets saved
const KINDS = [
  {
    sel: 'article.st-comment[id^="comment-"], article.st-comment-reply[id^="comment-"], tr[id^="comment-"]',
    // next to reply / edit / delete. logged out there's no such row, then after the name
    put(el, b) {
      const row = own(el, ".st-comment-actions");
      if (row) return row.append(b("st-classic-button"));
      own(el, ".st-byline")?.append(lead(" ", b("link-button")));
    },
    url: el => location.pathname + location.search + "#" + el.id,
    what: (el, url) => ({ kind: "comment", title: said(own(el, ".st-body")), author: author(el), url }),
  },
  {
    // blog entries and bulletins in lists, forum topics
    sel: "article.blog-entry-box, article.legacy-forum-topic",
    put(el, b) {
      el.querySelector(":scope > .blog-entry-meta")?.append(lead(" -- ", b("link-button")));
    },
    url: el => {
      const a = el.querySelector(":scope > a.blog-entry-title[href]");
      return a && local(a.getAttribute("href"));
    },
    what: (el, url) => ({ kind: kindOf(url), title: cut(el.querySelector(":scope > a.blog-entry-title")?.textContent) || url, author: squash(el.querySelector('.blog-entry-meta a[href^="/profile/"]')?.textContent), url }),
  },
  {
    // the entry page itself: a line in the "view blog / view profile / report" list, or under the author
    sel: ".publish-info",
    put(el, b) {
      const page = el.closest(".legacy-publication") ?? el.getRootNode();
      const acts = page.querySelector?.(".blog-actions");
      if (acts) {
        const row = document.createElement("div");
        row.className = "blog-action-item stp-bookmarks-spot";
        row.append(b("link-button"));
        return acts.append(row);
      }
      el.append(lead(document.createElement("br"), b("link-button")));
    },
    url: entry,
    what: (el, url) => {
      const page = el.closest(".legacy-publication") ?? el.getRootNode();
      const t = page.querySelector?.(".blog-title");
      return { kind: kindOf(url), title: cut(t?.textContent) || url, author: squash(el.querySelector('a[href^="/profile/"]')?.textContent), url };
    },
    long: true,
  },
  {
    // "from / subject" tables with bulletins and blog entries
    sel: "table.bulletins-table:not(.session-list) > tbody > tr",
    put(el, b) {
      el.querySelector(":scope > td.bulletin-subject").append(lead(" ", b("link-button")));
    },
    url: el => {
      const a = el.querySelector(":scope > td.bulletin-subject a[href]");
      return a && local(a.getAttribute("href"));
    },
    what: (el, url) => ({ kind: kindOf(url), title: cut(el.querySelector(":scope > td.bulletin-subject a")?.textContent) || url, author: squash(el.querySelector(":scope > td:first-child a")?.textContent), url }),
  },
  // the app's own pages
  {
    sel: '.rf-c[id^="comment-"]',
    put(el, b) {
      // before "more", it's always the last one
      const row = el.querySelector(":scope > .rf-cmain > .rf-cacts");
      row?.insertBefore(b("rf-btn soft"), row.lastElementChild);
    },
    url: el => location.pathname + location.search + "#" + el.id,
    what: (el, url) => ({ kind: "comment", title: said(el.querySelector(":scope > .rf-cmain > .rf-ctext")), author: squash(el.querySelector(".rf-cby .rf-user")?.textContent), url }),
  },
  {
    sel: "article.rf-post",
    put(el, b) {
      const row = el.querySelector(":scope > .rf-acts");
      row?.insertBefore(b("rf-btn soft"), row.querySelector(":scope > .rf-right"));
    },
    url: el => {
      const a = el.querySelector(":scope > a.rf-title[href]");
      return a && local(a.getAttribute("href"));
    },
    what: (el, url) => ({ kind: kindOf(url), title: cut(el.querySelector(":scope > a.rf-title")?.textContent) || url, author: squash(el.querySelector(".rf-by .rf-user")?.textContent), url }),
  },
  {
    // a topic in the forum's list is one big link
    sel: "a.rf-topic[href]",
    put: (el, b) => el.append(b("rf-btn soft")),
    url: el => local(el.getAttribute("href")),
    // the small line goes "name · when · section"
    what: (el, url) => ({ kind: kindOf(url), title: cut(el.querySelector("b")?.textContent) || url, author: squash(el.querySelector("small")?.firstChild?.textContent), url }),
  },
  {
    sel: "article.rf-full",
    put: (el, b) => el.querySelector(":scope > .rf-acts")?.append(b("rf-btn soft")),
    url: entry,
    what: (el, url) => ({ kind: kindOf(url), title: cut(el.querySelector(":scope > h1")?.textContent) || url, author: squash(el.querySelector(".rf-by .rf-user")?.textContent), url }),
    long: true,
  },
  {
    // a post in the phone app, next to the author. comments there have no address to come back to
    sel: "#stm-entry > .by",
    put(el, b) {
      const s = b("stp-bookmarks-phone");
      Object.assign(s.style, { fontSize: "22px", lineHeight: "1", padding: "8px 4px" });
      el.append(s);
    },
    url: entry,
    what: (el, url) => ({ kind: kindOf(url), title: cut(el.parentElement?.querySelector(":scope > h1")?.textContent) || url, author: squash(el.querySelector(".s b")?.textContent), url }),
  },
];
const ALL = KINDS.map(k => k.sel).join(", ");

// our pages keep showing the old one for a moment while the address is already the new one, and they never reuse a block.
// so there a star remembers its address from the start
const still = el => !!(el.getRootNode().host ?? el).closest("#rf, #stm-entry");

// star -> { k, url() }, and what each block got (the star or the span around it)
const stars = new Map();
const added = new Map();
const paintStar = b => {
  const s = stars.get(b);
  const url = s?.url();
  const on = !!url && saved.has(url);
  const t = s?.k.long ? (on ? (ru() ? "★ в закладках" : "★ bookmarked") : (ru() ? "☆ в закладки" : "☆ bookmark")) : (on ? "★" : "☆");
  if (b.textContent !== t) b.textContent = t;
  const tip = on ? (ru() ? "убрать из закладок" : "remove bookmark") : (ru() ? "в закладки" : "bookmark");
  if (b.title !== tip) b.title = tip;
  if (b.ariaPressed !== String(on)) b.ariaPressed = String(on);
  if (b.classList.contains("rf-btn")) b.classList.toggle("on", on);
};
const paintStars = () => stars.forEach((_, b) => paintStar(b));
const attach = (el, k) => {
  // nothing to save here (yet), no star. the next pass looks again
  const first = k.url(el);
  if (!okUrl(first)) return;
  const address = still(el) ? () => first : () => k.url(el);
  let made = null;
  k.put(el, cls => {
    const b = button(cls);
    b.translate = false;
    b.addEventListener("click", e => {
      e.preventDefault();
      e.stopPropagation();
      const url = address();
      if (!okUrl(url)) return;
      const on = !saved.has(url);
      if (on) items.unshift({ ...k.what(el, url), at: Date.now() });
      else items = items.filter(i => i.url !== url);
      save();
      if (on && !calm.matches) b.animate([{ transform: "none" }, { transform: "scale(1.25)" }, { transform: "none" }], { duration: 220, easing: "ease-out" });
    });
    stars.set(b, { k, url: address });
    paintStar(b);
    return made = b;
  });
  if (made) added.set(el, made.parentElement?.classList.contains("stp-bookmarks-spot") ? made.parentElement : made);
};

// where pages live: the site's, our own, a post in the phone app. the chat and the panel aren't in there, so they never wake us
const boxes = new Set();
// profiles live in an open shadow root, document-wide lookups don't see in there
const hosts = new Set();
// under our own page the site's one is still there, hidden. nothing to look for in it
const roots = () => [document.getElementById("rf") ?? document, ...[...hosts].map(h => h.shadowRoot).filter(Boolean)];
let queued = 0;
const later = () => { queued ||= requestAnimationFrame(pass); };
const OPTS = { childList: true, subtree: true };
const ours = n => n.nodeType === 1 && !!n.closest(".stp-bookmarks-spot, .stp-bookmarks-star, .stp-bookmarks-section");
const mo = new MutationObserver(list => {
  if (seek) landing ||= setTimeout(land, 30);
  for (const r of list) {
    if (ours(r.target)) continue;
    if (r.removedNodes.length || ![...r.addedNodes].every(ours)) return later();
  }
});
const observe = () => {
  mo.disconnect();
  boxes.forEach(b => mo.observe(b, OPTS));
  hosts.forEach(h => h.shadowRoot && mo.observe(h.shadowRoot, OPTS));
};

let here = "";
function pass() {
  queued = 0;
  if (!live) return;
  // the site may keep the same blocks for another page, the url (and the star) changes with it
  const now = location.pathname + location.search;
  if (here !== now || shown !== window.__sttr) {
    here = now;
    shown = window.__sttr;
    paintStars();
  }
  let gone = false;
  hosts.forEach(h => h.isConnected || (hosts.delete(h), gone = true));
  if (gone) observe();
  // blocks that went away, or the site redrew the row and dropped our star
  added.forEach((node, el) => {
    if (el.isConnected && node.isConnected) return;
    node.remove();
    added.delete(el);
  });
  stars.forEach((_, b) => b.isConnected || stars.delete(b));
  for (const r of roots()) for (const el of r.querySelectorAll(ALL)) {
    if (added.has(el) || el.closest(".legacy-messenger, .msg-box")) continue;
    attach(el, KINDS.find(k => el.matches(k.sel)));
  }
  favs();
}

spaceten.each("#root, #rf, #stm-entry", box => {
  boxes.add(box);
  mo.observe(box, OPTS);
  later();
});
// only a real profile, not the little preview in the editor: its address isn't a profile's
spaceten.each(".st-layout-boundary, .rf-view > .rf-stage", host => {
  let tries = 200;
  const wait = () => {
    if (!live) return;
    if (host.shadowRoot) {
      hosts.add(host);
      mo.observe(host.shadowRoot, OPTS);
      later();
    } else if (host.isConnected && --tries > 0) setTimeout(wait, 50);
  };
  wait();
});

// the list: a section at the bottom of the favorites page, made like the site's own sections there
const section = document.createElement("div");
section.className = "stp-bookmarks-section";
section.translate = false;
const head = document.createElement("div");
const search = document.createElement("input");
search.type = "search";
search.maxLength = 80;
// words in a search box are nothing to lose, they shouldn't hold an update back
search.dataset.stAutosave = "";
const list = document.createElement("div");
list.className = "stp-bookmarks-list";
// the body gets the same frame as the site's own boxes on that page, read off one of them
const body = document.createElement("div");
body.append(search, list);
section.append(head, body);
// on our own favorites page it's one of our cards. everything is under #rf, the site never meets these rules
spaceten.css(`
#rf .stp-bookmarks-section{padding:16px;border:1px solid var(--line);border-radius:16px;background:var(--card);color:var(--text)}
#rf .stp-bookmarks-head{margin-bottom:10px;font-size:17px;font-weight:700}
#rf .stp-bookmarks-search{max-width:360px;margin-bottom:8px}
#rf .stp-bookmarks-item{display:flex;align-items:center;gap:12px;padding:7px 0;border-top:1px solid var(--line)}
#rf .stp-bookmarks-item:first-child{border-top:0}
#rf .stp-bookmarks-item a{flex:0 1 auto;min-width:0;color:var(--text);font-weight:600;overflow-wrap:anywhere}
#rf .stp-bookmarks-item a:hover{color:var(--link)}
#rf .stp-bookmarks-item small{flex:1 0 auto;max-width:50%}
#rf .stp-bookmarks-list>.legacy-collection-empty{padding:10px 0;border:0;background:none;color:var(--muted)}`);
// true on our page, false on the site's
let rf = null;
const dress = now => {
  if (rf === now) return false;
  rf = now;
  head.className = rf ? "stp-bookmarks-head" : "section-header heading-orange";
  search.className = "stp-bookmarks-search" + (rf ? " rf-in" : "");
  search.style.cssText = rf ? "" : "display:block;box-sizing:border-box;width:100%;max-width:320px;margin:6px 0";
  body.style.cssText = rf ? "" : "padding:6px 8px";
  section.style.marginTop = "";
  return true;
};

const KIND = { comment: ["коммент", "comment"], blog: ["запись", "blog post"], bulletin: ["бюллетень", "bulletin"], forum: ["тема", "topic"] };
let fmt = null, fmtLang;
const when = t => {
  if (!t) return "";
  try {
    if (fmtLang !== ru()) {
      fmtLang = ru();
      fmt = new Intl.DateTimeFormat(fmtLang ? "ru-RU" : "en-US", { day: "numeric", month: "short", year: "numeric" });
    }
    return fmt.format(new Date(t));
  } catch { return ""; }
};
function fill() {
  const q = search.value.trim().toLowerCase();
  const shown = q ? items.filter(x => (x.title + " " + x.author).toLowerCase().includes(q)) : items;
  list.replaceChildren(...shown.map(x => {
    const row = document.createElement("div");
    row.className = "stp-bookmarks-item";
    if (!rf) row.style.margin = "4px 0";
    const a = document.createElement("a");
    a.href = x.url;
    a.textContent = x.title || (ru() ? "без слов" : "no words");
    a.addEventListener("click", e => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      open(x.url);
    });
    const meta = document.createElement("small");
    meta.textContent = (rf ? "" : " — ") + [(KIND[x.kind] ?? KIND.comment)[ru() ? 0 : 1], x.author, when(x.at)].filter(Boolean).join(" · ") + " ";
    const del = button(rf ? "rf-btn soft" : "link-button");
    del.classList.remove("stp-bookmarks-star");
    del.textContent = rf ? "×" : "[×]";
    del.title = ru() ? "убрать" : "remove";
    del.addEventListener("click", () => {
      items = items.filter(i => i !== x);
      save();
    });
    row.append(a, meta, del);
    return row;
  }));
  if (!shown.length) {
    const p = document.createElement("div");
    p.className = "legacy-collection-empty";
    p.textContent = q ? (ru() ? "ничего не нашлось." : "nothing found.") : (ru() ? "закладок пока нет. жми ☆ у коммента или записи." : "no bookmarks yet. hit ☆ next to a comment or a post.");
    list.append(p);
  }
}
let lang;
// the favorites page, ours or the site's. with ours on screen the site's one can be there too, hidden under it
const spot = () => {
  if (location.pathname.replace(/\/+$/, "") !== "/favs") return null;
  if (!document.getElementById("rf")) return document.querySelector("main.legacy-favorites");
  const view = document.querySelector("#rf > .rf-view");
  return view?.querySelector('.rf-tabs a.on[href="/favs"]') && !view.querySelector(":scope > .rf-wait") ? view : null;
};
function favs() {
  const main = spot();
  if (!main) {
    // ours stays up till the next page is ready and goes away with it. pulling the list out first would make it jump
    if (section.isConnected && !section.closest("#rf")) section.remove();
    return;
  }
  if (dress(main.matches(".rf-view")) || lang !== window.__sttr || !section.isConnected) {
    lang = window.__sttr;
    head.textContent = rf ? (ru() ? "закладки" : "bookmarks") : (ru() ? "Закладки" : "Bookmarks");
    search.placeholder = ru() ? "поиск по закладкам" : "search bookmarks";
    fill();
  }
  const ref = !rf && !body.style.border && main.querySelector(".legacy-collection-empty:not(.stp-bookmarks-list *)");
  if (ref) {
    const c = getComputedStyle(ref), b = c.borderLeftWidth + " " + c.borderLeftStyle + " " + c.borderLeftColor;
    if (body.style.border !== b) body.style.border = b;
    if (section.style.marginTop !== "18px") section.style.marginTop = "18px";
  }
  // the site adds its own bits later, keep ours at the very bottom
  if (main.lastElementChild !== section) {
    const typing = section.contains(document.activeElement);
    main.append(section);
    if (typing) search.focus({ preventScroll: true });
  }
}
// keys typed here are for the search, not for the site's shortcuts
search.addEventListener("keydown", e => e.stopPropagation());
search.addEventListener("input", fill);

// open the page, and once the spot shows up scroll to it. the observer says when to look, so nothing ticks meanwhile
let seek = null, landing = 0;
const find = id => {
  // the same comment can also sit in the site's hidden page, that one is no use
  for (const r of roots()) for (const el of r.querySelectorAll("#" + CSS.escape(id))) if (el.getClientRects().length) return el;
  return null;
};
function land() {
  landing = 0;
  if (!live || !seek) return;
  if (Date.now() > seek.until) return void (seek = null);
  const el = location.pathname + location.search === seek.path && find(seek.id);
  if (!el) return;
  seek = null;
  el.scrollIntoView({ block: "center" });
  // a ring around it for a second, so you see which one it was
  if (!calm.matches) el.animate([{ outline: "2px solid #f0a818", outlineOffset: "3px" }, { outline: "2px solid transparent", outlineOffset: "3px" }], { duration: 1400, easing: "ease-in" });
}
const open = url => {
  const h = url.indexOf("#");
  const path = h < 0 ? url : url.slice(0, h);
  let id = "";
  try { id = h < 0 ? "" : decodeURIComponent(url.slice(h + 1)); } catch { id = url.slice(h + 1); }
  seek = id ? { id, path, until: Date.now() + 6000 } : null;
  spaceten.go(path);
  if (seek) landing ||= setTimeout(land, 30);
};

// the language can change on the fly. nobody tells us, but the mouse has to come back to the page before you'd notice
let shown = window.__sttr;
spaceten.on(document, "pointerover", () => { if (shown !== window.__sttr) later(); }, { passive: true });
spaceten.on(window, "popstate", () => setTimeout(later, 0));
spaceten.undo(() => {
  live = false;
  clearTimeout(landing);
  mo.disconnect();
  cancelAnimationFrame(queued);
  added.forEach(node => node.remove());
  added.clear();
  stars.clear();
  boxes.clear();
  hosts.clear();
  section.remove();
});
