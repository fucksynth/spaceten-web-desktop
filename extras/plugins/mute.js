// @name ru: скрыть людей
// @name en: mute people
// @about ru: прячет комменты, бюллетени и записи тех, кого не хочешь читать
// @about en: hides comments, bulletins and posts from people you'd rather not read
// @more ru: в блоке «связаться» на профиле появляется строка «скрыть комменты». после неё его комменты, ответы, бюллетени, темы на форуме и записи в блогах сворачиваются в тонкую строку «скрытый комментарий · показать», так что ничего не пропадает молча. если он ответил в чужой ветке, прячется только его ответ. чаты не трогает. список лежит только на этом компьютере, сам человек ничего не узнает.
// @more en: a profile gets a "hide their comments" line in its "contacting" box. after that their comments, replies, bulletins, forum topics and blog posts fold into a thin "hidden comment · show" line, so nothing vanishes quietly. if they replied in someone else's thread, only their reply is hidden. chats are left alone. the list stays on this computer only, the person never finds out.
// @tags ru: люди, чтение
// @tags en: people, reading
// @author: fucksynth
// @version: 1.4
const ru = () => window.__sttr === "ru";
let live = true;
// [{ name, id }]. id is for the few links that point at /blog/user/<id> instead of a name
let people = spaceten.store.get("people", []);
if (!Array.isArray(people)) people = [];
// a broken or hand-edited list shouldn't take the whole plugin down
people = people.filter(p => p && typeof p.name === "string" && p.name).map(p => ({ name: p.name, id: typeof p.id === "string" ? p.id : null }));
const low = s => {
  try { return decodeURIComponent(s).toLowerCase(); } catch { return s.toLowerCase(); }
};
let names = new Set(), ids = new Set();
const remember = () => {
  names = new Set(people.map(p => p.name));
  ids = new Set(people.map(p => p.id?.toLowerCase()).filter(Boolean));
};
remember();

const LINK = 'a[href^="/profile/"], a[href^="/blog/user/"]';
const bad = a => {
  const m = /^\/(?:profile|blog\/user)\/([^/?#]+)/.exec(a.getAttribute("href") ?? "");
  return !!m && (names.has(low(m[1])) || ids.has(low(m[1])));
};
// the first name link that belongs to this block itself: not one in a reply inside it, not one in the text
const author = el => {
  for (const a of el.querySelectorAll(LINK)) {
    const b = a.parentElement.closest(".st-reply-branch, .st-body, .st-reply-context, .rf-ctext, .rf-c, article, tr");
    if (b === el) return a;
  }
  return null;
};
// comments and replies, rows of bulletin tables, blog entries and forum topics in lists
const SEL = [
  'article.st-comment[id^="comment-"]',
  'article.st-comment-reply[id^="comment-"]',
  'tr[id^="comment-"]',
  "article.blog-entry-box",
  "article.legacy-forum-topic",
  "table.bulletins-table:not(.session-list) > tbody > tr",
  // the same things on the app's own pages
  "article.rf-post",
  ".rf-c",
].join(", ");
// these have a face and a name but no link to the person: the app's forum list, and everything on the phone's own pages
const PHONE = ".stm-feed > .post, #stm-comments > .c, #stm-scr .wc", BARE = ".rf-topic, " + PHONE;
const TALK = ".st-comment-thread, .st-comment, .st-comment-reply, tr[id^='comment-'], .rf-thread, .rf-c, #stm-comments > .c, #stm-scr .wc";

// what the muted people look like, for the places with no links. asked only when such a place is on screen.
// the picture's id is nobody else's. without a picture there's only the name to go by
const looks = new Map();
const look = p => {
  const was = looks.get(p.name), now = Date.now();
  if (was && now < was.till) return was.face;
  const l = { face: was?.face ?? null, till: now + 60000 };
  looks.set(p.name, l);
  fetch("/api/v1/people/" + encodeURIComponent(p.name), { credentials: "same-origin" }).then(r => r.ok ? r.json() : null).then(d => {
    if (!live || d?.username?.toLowerCase() !== p.name) return;
    l.till = Date.now() + 600000;
    l.face = { pic: d.avatar_id || "", name: d.display_name || d.username };
    if (d.id && p.id !== d.id && people.includes(p)) {
      p.id = d.id;
      save();
    }
    later();
  }).catch(() => {});
  return l.face;
};
const barely = (el, faces) => {
  const pic = el.querySelector(".rf-face img, img.stm-ava")?.getAttribute("src")?.split("/").pop() ?? "";
  const name = (el.querySelector(".h b, .who b, .s > b") ?? el.querySelector("small"))?.firstChild?.textContent;
  return faces.some(f => f.pic ? f.pic === pic : !pic && f.name === name);
};
// on the phone the replies aren't inside the comment, they just follow it up to the next line
const tail = t => {
  const list = [t];
  if (t.matches("#stm-comments > .c:not(.sub)")) for (let n = t.nextElementSibling; n && !n.matches(".sep"); n = n.nextElementSibling) list.push(n);
  return list;
};

// what's hidden right now: element -> { stub, how it was }
const hidden = new Map();
// things you clicked "show" on, they stay out of it until the page goes away.
// the phone redraws a whole list for every reaction, so there the words remember it
const opened = new WeakSet(), read = new Set();
const words = t => t.matches(PHONE) ? [".h b, .who b, .s > b", ".ti", ".tx, .txt, .wc .s > div"].map(s => t.querySelector(s)?.textContent ?? "").join("\n") : "";
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// our own comments keep the line inside: the page counts what's in its lists, one more next to them would throw it off
const inside = t => t.matches("[data-c], .rf-thread");
const stub = t => {
  const row = t.tagName === "TR", phone = t.matches(PHONE), rf = t.matches(".rf-post, .rf-topic");
  const p = document.createElement(row ? inside(t) ? "td" : "tr" : "div");
  let box = p;
  if (row) {
    if (p.tagName === "TR") p.append(box = document.createElement("td"));
    box.colSpan = Math.max(1, [...t.cells].filter(c => !c.matches(".stp-mute-stub")).length);
  }
  p.className = "stp-mute-stub";
  // plain inline styles, the page's css doesn't reach custom profiles and ours wouldn't either
  const line = "border:1px dashed rgba(128,128,128,.45);border-radius:" + (rf ? 12 : 6) + "px;";
  box.style.cssText = "font:12px/1.4 system-ui,sans-serif;opacity:.65;" + (phone ? "font-size:13px;padding:10px 16px" : row ? "padding:2px 8px" : inside(t) ? "flex:1;grid-column:1/-1;padding:2px 8px;" + (t.tagName === "ARTICLE" ? "" : line) : rf ? "padding:6px 16px;" + line : "padding:2px 8px;margin:0 0 8px;" + line);
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = ru() ? "показать" : "show";
  b.style.cssText = "all:unset;cursor:pointer;text-decoration:underline;color:inherit;font:inherit";
  b.addEventListener("click", e => {
    e.preventDefault();
    e.stopPropagation();
    opened.add(t);
    const w = words(t);
    if (w) read.add(w);
    const back = hidden.get(t)?.was.map(x => x[0]) ?? [];
    show(t);
    if (!calm.matches) for (const n of back) n.animate?.([{ opacity: 0 }, {}], 160);
    later();
  });
  // a new language doesn't bring new nodes, so an old line gets redone when you come near it
  p.addEventListener("pointerenter", tongue);
  const talk = t.matches(TALK);
  box.append((ru() ? (talk ? "скрытый комментарий" : "скрытая запись") : (talk ? "hidden comment" : "hidden post")) + " · ", b);
  return p;
};
const put = (t, s) => inside(t) ? t.append(s) : t.before(s);
const hide = t => {
  const was = (inside(t) ? [...t.children] : tail(t)).map(n => [n, n.style.getPropertyValue("display"), n.style.getPropertyPriority("display")]);
  const h = { stub: stub(t), ru: ru(), was };
  for (const [n] of was) n.style.setProperty("display", "none", "important");
  put(t, h.stub);
  hidden.set(t, h);
};
const show = t => {
  const h = hidden.get(t);
  if (!h) return;
  hidden.delete(t);
  h.stub.remove();
  for (const [n, v, p] of h.was) {
    n.style.removeProperty("display");
    if (v) n.style.setProperty("display", v, p);
  }
};
const tongue = () => {
  const lang = ru();
  hidden.forEach((h, t) => {
    if (h.ru === lang) return;
    const s = stub(t);
    h.stub.replaceWith(s);
    h.stub = s;
    h.ru = lang;
  });
};

// custom profiles live in an open shadow root, document-wide lookups don't see in there
const hosts = new Set();
const roots = () => [document, ...[...hosts].map(h => h.shadowRoot).filter(Boolean)];
let queued = 0;
const later = () => { if (live) queued ||= requestAnimationFrame(pass); };
// only the profiles and the lists something is hidden in, the rest of the page comes through each()
const mo = new MutationObserver(later);
let lists = new Set();
const observe = () => {
  mo.disconnect();
  hosts.forEach(h => h.shadowRoot && mo.observe(h.shadowRoot, { childList: true, subtree: true }));
  lists.forEach(n => mo.observe(n, { childList: true }));
};

let at = "";
function pass() {
  queued = 0;
  if (!live) return;
  if (at !== location.pathname) {
    at = location.pathname;
    read.clear();
  }
  // profiles you already left don't need watching
  let moved = false;
  hosts.forEach(h => h.isConnected || (hosts.delete(h), moved = true));
  place();
  tongue();
  const want = new Set();
  // chats are never touched
  if (names.size && !location.pathname.startsWith("/messenger")) {
    for (const r of roots()) for (const el of r.querySelectorAll(SEL)) {
      if (el.closest(".legacy-messenger, .msg-box")) continue;
      const a = author(el);
      if (!a || !bad(a)) continue;
      // a top comment takes its whole thread along, a reply goes alone
      const t = el.matches("article.st-comment") && el.parentElement?.matches(".st-comment-thread") || el.matches(".rf-thread > .rf-c") ? el.parentElement : el;
      if (!opened.has(t)) want.add(t);
    }
    const bare = document.querySelectorAll(BARE), faces = bare.length ? people.map(look).filter(Boolean) : [];
    const gone = new Set();
    if (faces.length) for (const el of bare) {
      if (gone.has(el) || opened.has(el) || !barely(el, faces) || read.size && read.has(words(el))) continue;
      want.add(el);
      tail(el).forEach(n => gone.add(n));
    }
  }
  hidden.forEach((h, t) => { if (!want.has(t) || !t.isConnected) show(t); });
  want.forEach(t => {
    const h = hidden.get(t);
    if (!h) hide(t);
    // the site redrew around it and dropped the stub, put it back
    else if (!h.stub.isConnected) put(t, h.stub);
  });
  const now = new Set([...hidden.keys()].filter(t => !inside(t)).map(t => t.parentNode));
  if (moved || now.size !== lists.size || [...now].some(n => !lists.has(n))) {
    lists = now;
    observe();
  }
}

// one more line in the profile's own "contacting" box, dressed like the lines around it.
// the site's box (and a themed profile) has links with the site's icons, the app's plain profile has buttons, the phone has a menu
const make = kind => {
  const row = document.createElement(kind === "stm" ? "button" : "div"), text = document.createElement("span");
  let btn = row;
  if (kind === "site") {
    const col = document.createElement("div"), icon = document.createElement("img");
    row.className = "f-row stp-mute-row";
    col.className = "f-col";
    icon.className = "icon";
    icon.alt = "";
    icon.src = "/public/icons/comment.png";
    btn = document.createElement("a");
    btn.href = "#";
    btn.append(icon, text);
    col.append(btn);
    row.append(col);
  } else {
    if (kind === "rf") {
      row.className = "contact-item stp-mute-row";
      row.style.gridColumn = "1 / -1";
      btn = document.createElement("button");
      btn.className = "contact-aero";
      row.append(btn);
    }
    btn.type = "button";
    btn.append(...[kind === "rf" && window.__st?.rf?.icon?.("talk"), text].filter(Boolean));
  }
  btn.addEventListener("click", e => {
    e.preventDefault();
    e.stopPropagation();
    const s = subject();
    if (!s) return;
    if (names.has(s.name)) people = people.filter(p => p.name !== s.name);
    else people.push({ name: s.name, id: findId(s) });
    save();
    place();
  });
  row.addEventListener("pointerenter", () => place());
  return { row, text };
};
const rows = {};
// the profile says itself whose it is. the address doesn't always: it may hold an id, and it changes before the page does
const nameIn = r => {
  const box = r.querySelector(".st-profile-url");
  for (const s of [box?.querySelector("a")?.getAttribute("href"), box?.textContent]) {
    const m = /\/profile\/([^/?#\s]+)/.exec(s ?? "");
    if (m) return low(m[1]);
  }
  const m = /^\/profile\/([^/]+)\/?$/.exec(location.pathname);
  return m ? low(m[1]) : null;
};
// your own name, null until we know it. a themed profile of your own has the box too
let own = null;
const subject = () => {
  if (!/^\/profile(\/|$)/.test(location.pathname)) return null;
  const html = document.documentElement;
  if (html.hasAttribute("data-stm-scr")) {
    const box = document.querySelector("#stm-scr .menu"), m = /^@(\S+)/.exec(document.querySelector("#stm-scr .nick")?.textContent ?? "");
    return box && m ? { kind: "stm", box, name: low(m[1]), root: box } : null;
  }
  // under the app's own page the site's old one may still sit there, hidden
  const ours = html.classList.contains("rf-on");
  for (const h of ours ? hosts : [null, ...hosts]) {
    const r = h ? h.shadowRoot : document;
    if (!r || h && (!h.isConnected || h.matches(".rf-stage") !== ours)) continue;
    // your own profile has edit links: nothing to hide there
    if (r.querySelector('.st-profile-columns a[href="/edit_status"]')) return null;
    const box = r.querySelector(".st-profile-contact");
    if (!box) continue;
    const name = nameIn(r);
    if (!name || ours && (own === null || own === name)) return null;
    return { kind: ours && !box.querySelector(".f-row:not(.stp-mute-row)") ? "rf" : "site", box, name, root: r };
  }
  return null;
};
// the profile itself links to /blog/user/<id>, that's where the id comes from
// only the profile's own "view my: blog" line, "view blog" link and the contacting box. anything page-wide could be
// someone else's link (a comment, a themed profile's own html) and we'd end up hiding the wrong person
const findId = ({ root, name }) => {
  for (const sel of ['.st-profile-index a[href^="/blog/user/"], .st-profile-index a[href^="/bulletins/user/"]', '.st-profile-blogs a[href^="/blog/user/"]', '.st-profile-contact a[href^="/block_user?id="]'])
    for (const a of root.querySelectorAll(sel)) {
      const m = /^\/(?:(?:blog|bulletins)\/user\/|block_user\?id=)([0-9a-f-]{1,40})\/?$/i.exec(a.getAttribute("href") ?? "");
      if (m && low(m[1]) !== name) return m[1];
    }
  return null;
};
const save = () => {
  spaceten.store.set("people", people);
  remember();
  later();
};
const place = () => {
  const s = live ? subject() : null;
  for (const k in rows) if (k !== s?.kind) rows[k].row.remove();
  if (!s) return;
  // muted before the page had loaded its links, or from an address with an id in it? put that right now
  const id = findId(s), p = people.find(x => x.name === s.name) ?? (id && people.find(x => x.name === id.toLowerCase()));
  if (p && (p.name !== s.name || id && p.id !== id)) {
    p.name = s.name;
    p.id = id ?? p.id;
    save();
  }
  const { row, text } = rows[s.kind] ??= make(s.kind), on = names.has(s.name);
  let t = ru() ? (on ? "Показать комменты" : "Скрыть комменты") : (on ? "Show their comments" : "Hide their comments");
  if (s.kind !== "site") t = t.toLowerCase();
  if (text.textContent !== t) text.textContent = t;
  if (row.parentNode !== s.box) s.box.append(row);
};

spaceten.each(".st-layout-boundary, .rf-stage", host => {
  if (host.matches(".rf-stage")) window.__st?.rf?.me?.().then(m => { own = m?.username?.toLowerCase() ?? ""; }, () => { own ??= ""; }).then(later);
  // the root shows up right after the host, give up after ~10s instead of polling forever
  let tries = 200;
  const wait = () => {
    if (!live) return;
    if (host.shadowRoot) {
      hosts.add(host);
      mo.observe(host.shadowRoot, { childList: true, subtree: true });
      later();
    } else if (host.isConnected && --tries > 0) setTimeout(wait, 50);
  };
  wait();
});
spaceten.each([SEL, BARE, ".st-profile-contact", ".st-profile-url", "#stm-scr .menu"].join(", "), later);
later();
// pushState doesn't fire popstate, the navigation api sees every move. the second look is for a page that came in late
let again = 0;
const moved = () => {
  later();
  clearTimeout(again);
  again = setTimeout(later, 700);
};
if (window.navigation) spaceten.on(navigation, "currententrychange", moved);
else spaceten.on(window, "popstate", moved);
spaceten.on(window, "focus", later);
spaceten.undo(() => {
  live = false;
  clearTimeout(again);
  mo.disconnect();
  cancelAnimationFrame(queued);
  [...hidden.keys()].forEach(show);
  for (const k in rows) rows[k].row.remove();
});
