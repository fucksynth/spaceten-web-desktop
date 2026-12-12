// @name ru: скрыть людей
// @name en: mute people
// @about ru: прячет комменты, бюллетени и записи тех, кого не хочешь читать
// @about en: hides comments, bulletins and posts from people you'd rather not read
// @more ru: в блоке «связаться» на профиле появляется строка «скрыть комменты». после неё его комменты, ответы, бюллетени, темы на форуме и записи в блогах сворачиваются в тонкую строку «скрытый комментарий · показать», так что ничего не пропадает молча. если он ответил в чужой ветке, прячется только его ответ. чаты не трогает. список лежит только на этом компьютере, сам человек ничего не узнает.
// @more en: a profile gets a "hide their comments" line in its "contacting" box. after that their comments, replies, bulletins, forum topics and blog posts fold into a thin "hidden comment · show" line, so nothing vanishes quietly. if they replied in someone else's thread, only their reply is hidden. chats are left alone. the list stays on this computer only, the person never finds out.
// @tags ru: люди, чтение
// @tags en: people, reading
// @author: fucksynth
// @version: 1.3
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
  ids = new Set(people.map(p => p.id).filter(Boolean));
};
remember();

const LINK = 'a[href^="/profile/"], a[href^="/blog/user/"]';
const bad = a => {
  const h = a.getAttribute("href") ?? "";
  let m = /^\/profile\/([^/?#]+)/.exec(h);
  if (m) return names.has(low(m[1]));
  m = /^\/blog\/user\/([^/?#]+)/.exec(h);
  return !!m && (ids.has(m[1]) || names.has(low(m[1])));
};
// the first name link that belongs to this block itself: not one in a reply inside it, not one in the text
const author = el => {
  for (const a of el.querySelectorAll(LINK)) {
    const b = a.parentElement.closest(".st-reply-branch, .st-body, .st-reply-context, article, tr");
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
].join(", ");

// what's hidden right now: element -> { stub, how it was }
const hidden = new Map();
// things you clicked "show" on, they stay out of it until the page goes away
const opened = new WeakSet();
const stub = t => {
  const row = t.tagName === "TR";
  const p = document.createElement(row ? "tr" : "div");
  let box = p;
  if (row) {
    box = document.createElement("td");
    box.colSpan = Math.max(1, t.cells.length);
    p.append(box);
  }
  p.className = "stp-mute-stub";
  // plain inline styles, the page's css doesn't reach custom profiles and ours wouldn't either
  box.style.cssText = "font:12px/1.4 system-ui,sans-serif;opacity:.65;padding:2px 8px;" + (row ? "" : "margin:0 0 8px;border:1px dashed rgba(128,128,128,.45);border-radius:6px");
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = ru() ? "показать" : "show";
  b.style.cssText = "all:unset;cursor:pointer;text-decoration:underline;color:inherit;font:inherit";
  b.addEventListener("click", e => {
    e.preventDefault();
    e.stopPropagation();
    opened.add(t);
    show(t);
  });
  const talk = t.matches(".st-comment-thread, .st-comment, .st-comment-reply, tr[id^='comment-']");
  box.append((ru() ? (talk ? "скрытый комментарий" : "скрытая запись") : (talk ? "hidden comment" : "hidden post")) + " · ", b);
  return p;
};
const hide = t => {
  const h = { stub: stub(t), ru: ru(), v: t.style.getPropertyValue("display"), p: t.style.getPropertyPriority("display") };
  t.style.setProperty("display", "none", "important");
  t.before(h.stub);
  hidden.set(t, h);
};
const show = t => {
  const h = hidden.get(t);
  if (!h) return;
  hidden.delete(t);
  h.stub.remove();
  t.style.removeProperty("display");
  if (h.v) t.style.setProperty("display", h.v, h.p);
};

// custom profiles live in an open shadow root, document-wide lookups don't see in there
const hosts = new Set();
const roots = () => [document, ...[...hosts].map(h => h.shadowRoot).filter(Boolean)];
let queued = 0;
const later = () => { queued ||= requestAnimationFrame(pass); };
const OPTS = { childList: true, subtree: true };
const mo = new MutationObserver(later);
const observe = () => {
  mo.disconnect();
  if (document.documentElement) mo.observe(document.documentElement, OPTS);
  hosts.forEach(h => h.shadowRoot && mo.observe(h.shadowRoot, OPTS));
};

function pass() {
  queued = 0;
  if (!live) return;
  // profiles you already left don't need watching
  let gone = false;
  hosts.forEach(h => h.isConnected || (hosts.delete(h), gone = true));
  if (gone) observe();
  const want = new Set();
  // chats are never touched
  if (names.size && !location.pathname.startsWith("/messenger")) for (const r of roots()) for (const el of r.querySelectorAll(SEL)) {
    if (el.closest(".legacy-messenger, .msg-box")) continue;
    const a = author(el);
    if (!a || !bad(a)) continue;
    // a top comment takes its whole thread along, a reply goes alone
    const t = el.matches("article.st-comment") && el.parentElement?.matches(".st-comment-thread") ? el.parentElement : el;
    want.add(t);
  }
  hidden.forEach((h, t) => { if (!want.has(t) || !t.isConnected) show(t); });
  want.forEach(t => {
    if (opened.has(t)) return;
    const h = hidden.get(t);
    if (!h) hide(t);
    // the site redrew around it and dropped the stub, put it back
    else if (!h.stub.isConnected) t.before(h.stub);
  });
}

spaceten.each(".st-layout-boundary", host => {
  // the root shows up right after the host, give up after ~10s instead of polling forever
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

// one more line in the profile's own "contacting" box, with the site's comment icon
const row = document.createElement("div");
row.className = "f-row stp-mute-row";
const col = document.createElement("div"), btn = document.createElement("a"), icon = document.createElement("img"), words = document.createElement("span");
col.className = "f-col";
icon.className = "icon";
icon.alt = "";
icon.src = "/public/icons/comment.png";
btn.href = "#";
btn.append(icon, words);
col.append(btn);
row.append(col);
const contact = () => {
  for (const r of roots()) {
    // your own profile has edit links: nothing to hide there
    if (r.querySelector('.st-profile-columns a[href="/edit_status"]')) return null;
    const c = r.querySelector(".st-profile-contact");
    if (c) return c;
  }
  return null;
};
const who = () => {
  const m = /^\/profile\/([^/]+)\/?$/.exec(location.pathname);
  return m ? low(m[1]) : null;
};
// the profile itself links to /blog/user/<id>, that's where the id comes from
// only the profile's own "view my: blog" line and "view blog" link. anything page-wide could be
// someone else's link (a comment, a themed profile's own html) and we'd end up hiding the wrong person
const findId = name => {
  for (const sel of ['.st-profile-index a[href^="/blog/user/"], .st-profile-index a[href^="/bulletins/user/"]', '.st-profile-blogs a[href^="/blog/user/"]'])
    for (const r of roots()) for (const a of r.querySelectorAll(sel)) {
      const m = /^\/(?:blog|bulletins)\/user\/([0-9a-f-]{1,40})\/?$/i.exec(a.getAttribute("href") ?? "");
      if (m && low(m[1]) !== name) return m[1];
    }
  return null;
};
const save = () => {
  spaceten.store.set("people", people);
  remember();
  later();
};
const label = name => {
  const on = names.has(name);
  const t = ru() ? (on ? "Показать комменты" : "Скрыть комменты") : (on ? "Show their comments" : "Hide their comments");
  if (words.textContent !== t) words.textContent = t;
};
btn.addEventListener("click", e => {
  e.preventDefault();
  const name = who();
  if (!name) return;
  if (names.has(name)) people = people.filter(p => p.name !== name);
  else people.push({ name, id: findId(name) });
  save();
  label(name);
});
const tick = () => {
  // the language switch only swaps text, no new nodes, so the stubs get redone here
  const lang = ru();
  hidden.forEach((h, t) => {
    if (h.ru === lang) return;
    const s = stub(t);
    if (h.stub.parentNode) h.stub.replaceWith(s);
    h.stub = s;
    h.ru = lang;
  });
  const name = who();
  const box = name && contact();
  if (!box) return row.remove();
  label(name);
  if (row.parentNode !== box) box.append(row);
  // muted before the page had loaded its links? fill the id in now
  const p = people.find(x => x.name === name);
  if (p && !p.id) {
    const id = findId(name);
    if (id) {
      p.id = id;
      save();
    }
  }
};
const watch = setInterval(tick, 300);
tick();
observe();
later();
spaceten.on(window, "popstate", () => setTimeout(() => { tick(); later(); }, 0));
spaceten.undo(() => {
  live = false;
  clearInterval(watch);
  mo.disconnect();
  cancelAnimationFrame(queued);
  [...hidden.keys()].forEach(show);
  row.remove();
});
