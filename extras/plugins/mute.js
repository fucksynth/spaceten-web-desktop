// @name ru: скрыть людей
// @name en: mute people
// @about ru: прячет комменты, бюллетени и записи тех, кого не хочешь читать
// @about en: hides comments, bulletins and posts from people you'd rather not read
// @more ru: на странице профиля внизу слева кнопка «скрыть его комменты». после неё его комменты, ответы, бюллетени, темы на форуме и записи в блогах сворачиваются в тонкую строку «скрытый комментарий · показать», так что ничего не пропадает молча. если он ответил в чужой ветке, прячется только его ответ. чаты не трогает. список лежит только на этом компьютере, сам человек ничего не узнает.
// @more en: a profile page gets a "hide their comments" button in the bottom left corner. after that their comments, replies, bulletins, forum topics and blog posts fold into a thin "hidden comment · show" line, so nothing vanishes quietly. if they replied in someone else's thread, only their reply is hidden. chats are left alone. the list stays on this computer only, the person never finds out.
// @tags ru: люди, чтение
// @tags en: people, reading
// @author: fucksynth
// @version: 1.0
const ru = () => window.__sttr === "ru";
let live = true;
// [{ name, id }]. id is for the few links that point at /blog/user/<id> instead of a name
let people = spaceten.store.get("people", []);
if (!Array.isArray(people)) people = [];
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
  const h = { stub: stub(t), v: t.style.getPropertyValue("display"), p: t.style.getPropertyPriority("display") };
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
  const wait = () => {
    if (!live) return;
    if (host.shadowRoot) {
      hosts.add(host);
      mo.observe(host.shadowRoot, OPTS);
      later();
    } else if (host.isConnected) setTimeout(wait, 50);
  };
  wait();
});

// the button on a profile page
const btn = document.createElement("button");
btn.type = "button";
btn.className = "stp-mute-btn";
spaceten.css(`
.stp-mute-btn { all: unset; position: fixed; left: 16px; bottom: 16px; z-index: 2147483000; box-sizing: border-box; padding: 6px 11px; font: 13px/1.3 system-ui, sans-serif; color: #f2f2f2; background: rgba(28, 28, 32, .88); border: 1px solid rgba(255, 255, 255, .14); border-radius: 999px; box-shadow: 0 6px 20px rgba(0, 0, 0, .25); backdrop-filter: blur(6px); cursor: pointer; opacity: .8; }
.stp-mute-btn:hover, .stp-mute-btn:focus-visible { opacity: 1; }
.stp-mute-btn:focus-visible { outline: 2px solid rgba(255, 255, 255, .5); outline-offset: 1px; }`);
const who = () => {
  const m = /^\/profile\/([^/]+)\/?$/.exec(location.pathname);
  return m ? low(m[1]) : null;
};
// the profile itself links to /blog/user/<id>, that's where the id comes from
// the "view my: blog | bulletins" line first, then any such link that looks like an id and not a name
const findId = name => {
  for (const sel of ['.st-profile-index a[href^="/blog/user/"]', 'a[href^="/blog/user/"], a[href^="/bulletins/user/"]'])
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
  const t = ru() ? (on ? "показать его комменты" : "скрыть его комменты") : (on ? "show their comments" : "hide their comments");
  if (btn.textContent !== t) btn.textContent = t;
};
btn.addEventListener("click", () => {
  const name = who();
  if (!name) return;
  if (names.has(name)) people = people.filter(p => p.name !== name);
  else people.push({ name, id: findId(name) });
  save();
  label(name);
});
const tick = () => {
  const name = who();
  if (!name || !document.body) return btn.remove();
  label(name);
  if (!btn.isConnected) document.body.append(btn);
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
  btn.remove();
});
