// @name ru: заметки о людях
// @name en: notes on people
// @about ru: своя заметка прямо на профиле: кто это, откуда знаешь, о чём говорили
// @about en: your own note right on a profile: who that is, how you know them, what you talked about
// @more ru: на странице профиля под блоком «связаться» появляется блок «заметка» в оформлении самого профиля. пишешь, и оно сохраняется само. заметки лежат только на этом компьютере и никуда не уходят.
// @more en: a profile page gets a "note" box under its "contacting" box, dressed like the rest of the profile. type and it saves by itself. notes stay on this computer only and never go anywhere.
// @tags ru: люди, удобство
// @tags en: people, handy
// @author: fucksynth
// @version: 1.5
// a box like the profile's own ones: the same classes, so the profile's theme paints it too
const box = document.createElement("div"), bar = document.createElement("div"), title = document.createElement("h4"), inner = document.createElement("div"), text = document.createElement("textarea");
box.dataset.stAutosave = "";
box.translate = false;
bar.append(title);
text.maxLength = 4000;
text.rows = 4;
// it grows with what you write. one of the profile looks has a two column box, the note takes both
Object.assign(text.style, { width: "100%", boxSizing: "border-box", resize: "vertical", font: "inherit", gridColumn: "1 / -1", fieldSizing: "content", maxHeight: "60vh" });
inner.append(text);
box.append(bar, inner);
// the phone's own screen has no boxes to look like, so there it gets its own clothes.
// nothing can be selected on that screen, and ios won't let you type into a thing like that
spaceten.css(`
#stm-scr .stp-notes-stm { margin: 12px 16px 0; padding: 11px 14px 12px; border-radius: 14px; background: var(--stm-card); color: var(--stm-text); font-size: 16px; -webkit-user-select: text; user-select: text; }
#stm-scr .stp-notes-stm h4 { margin: 0 0 6px; padding: 0; color: var(--stm-muted); font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
#stm-scr .stp-notes-stm textarea { display: block; margin: 0; padding: 0; border: 0; border-radius: 0; outline: 0; background: none; color: inherit; }`);
let worn = null;
const dress = kind => {
  if (worn === kind) return;
  worn = kind;
  const stm = kind === "stm";
  box.className = stm ? "stp-notes stp-notes-stm" : "contact contact-box stp-notes";
  bar.className = stm ? "" : "section-header heading heading-blue-dark";
  inner.className = stm ? "" : "inner";
  // the app's own pages have a look for text boxes, themes know it too
  text.className = kind === "rf" ? "rf-in" : "";
  text.style.minHeight = stm ? "3em" : "6em";
};

const ru = () => window.__sttr === "ru";
const key = name => "@" + name.toLowerCase();
// /profile/<name> and nothing after it
const who = () => {
  const m = /^\/profile\/([^/?#]+)\/?$/.exec(location.pathname);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// the url can hold an id instead of the name, or the name in other case, and it changes before the page does.
// the profile's own "all friends" link has the real one, its address box too. links people wrote in themselves don't count
const real = r => {
  for (const [sel, re] of [['.st-profile-columns .friends a[href^="/friends/"]', /\/friends\/([^/?#]+)/], ['.st-profile-url a[href*="/profile/"]', /\/profile\/([^/?#]+)/]])
    for (const a of r.querySelectorAll(sel)) {
      if (a.closest(".blurb-content, .data-col, .st-layout-text, .st-profile-comments, #code")) continue;
      let n = re.exec(a.getAttribute("href"))?.[1];
      try { n = decodeURIComponent(n ?? ""); } catch {}
      if (n && !uuid.test(n)) return n;
    }
  return null;
};
// where the profile on screen lives: the app's own page, or the site's, plain or with a theme in an open shadow root.
// under the app's page the site's old one may still sit there, hidden
const ours = () => document.documentElement.classList.contains("rf-on");
const place = () => {
  if (ours()) return document.querySelector("#rf .rf-view > .rf-stage")?.shadowRoot ?? null;
  return who() ? document.querySelector(".st-layout-boundary")?.shadowRoot ?? document : null;
};

// your own name, null until we know it: there's no note about yourself
let own = null, live = true;
// whose profile is it and what does the note go under
const spot = () => {
  if (document.documentElement.hasAttribute("data-stm-scr")) {
    const pf = document.querySelector("#stm-scr > .pf"), m = /^@(\S+)/.exec(pf?.querySelector(".nick")?.textContent ?? "");
    // only other people have the "..." button
    if (!m || !pf.querySelector(".dots")) return null;
    return { kind: "stm", at: document.querySelector("#stm-scr > .own") ?? document.querySelector("#stm-scr > .menu") ?? pf, name: m[1], shown: pf.querySelector("h1")?.textContent };
  }
  const r = place(), kind = ours() ? "rf" : "site";
  // on the site your own profile has edit links
  if (!r || r.querySelector('.st-profile-columns a[href="/edit_status"]')) return null;
  const at = r.querySelector(".st-profile-contact")?.closest(".contact-box"), name = at && (real(r) ?? who());
  if (!name || kind === "rf" && (own === null || own === name.toLowerCase())) return null;
  // the id is only for notes written before under an address with an id in it
  const id = r.querySelector('.st-profile-contact a[href^="/block_user?id="], .mood a[href^="/blog/user/"], .st-profile-index a[href^="/blog/user/"]')?.getAttribute("href").match(/[0-9a-f-]{36}$/i)?.[0];
  return { kind, at, name, id, low: kind === "rf" && !!at.querySelector(".contact-item"), shown: r.querySelector("h1.st-profile-name")?.firstChild?.textContent };
};

let name = null, timer = 0, focused = false;
const save = () => {
  clearTimeout(timer);
  timer = 0;
  if (name) spaceten.store.set(key(name), text.value.trim() ? text.value : undefined);
};
const flush = () => { if (timer) save(); };
const load = (n, id) => {
  let t = String(spaceten.store.get(key(n), ""));
  const old = id && key(id) !== key(n) && String(spaceten.store.get(key(id), ""));
  if (old) {
    // one person, one note. the old one goes only after the new one is really written down
    if (!t.includes(old)) t = t ? t + "\n" + old : old;
    spaceten.store.set(key(n), t);
    if (spaceten.store.get(key(n)) === t) spaceten.store.set(key(id), undefined);
  }
  return t;
};
const put = (el, k, v) => { if (el[k] !== v) el[k] = v; };
const paint = s => {
  // the name people see, like the headings around say it. the username if there's none
  const t = (ru() ? "Заметка о " : "Note on "), shown = s.shown?.trim() || name;
  put(title, "textContent", (s.low || s.kind === "stm" ? t.toLowerCase() : t) + shown);
  put(text, "ariaLabel", title.textContent);
  put(text, "placeholder", ru() ? "только для тебя, на этом устройстве" : "just for you, on this device");
};

text.addEventListener("input", e => {
  // the page would take it for an unsent text of its own and stop following the language
  e.stopPropagation();
  clearTimeout(timer);
  timer = setTimeout(save, 400);
});
text.addEventListener("focus", () => { focused = true; });
// a box pulled out by a redraw loses focus without a blur, so this stays set and the focus comes back below
text.addEventListener("blur", () => { focused = false; flush(); });
// keys typed into the note are for the note, not for the site's shortcuts
text.addEventListener("keydown", e => e.stopPropagation());

const look = () => {
  if (!live) return;
  const s = spot();
  if (!s) {
    flush();
    name = null;
    focused = false;
    return box.remove();
  }
  if (name === null || key(s.name) !== key(name)) {
    flush();
    name = s.name;
    focused = false;
    text.style.height = "";
    text.value = load(name, s.id);
  }
  dress(s.kind);
  paint(s);
  // anywhere below is fine: insisting on the very next place would fight with whoever else puts a box there
  if (box.parentNode === s.at.parentNode && s.at.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING) return;
  // moving the box drops focus, so typing on while the page redraws would get cut off
  const back = focused, a = text.selectionStart, b = text.selectionEnd;
  s.at.after(box);
  if (back) {
    text.focus({ preventScroll: true });
    text.setSelectionRange(a, b);
  }
};
// redraws put it back right away, before anyone sees it missing. only the profile itself is watched, not the whole page
const mo = new MutationObserver(look);
const OPTS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href"] };
spaceten.each(".st-profile-contact, #stm-scr > .pf", look);
spaceten.each("main.st-profile-page", el => {
  mo.observe(el, OPTS);
  look();
});
// only a real profile, not the little previews in the editors
spaceten.each(".st-layout-boundary, #rf .rf-view > .rf-stage", host => {
  if (host.matches(".rf-stage")) window.__st?.rf?.me?.().then(m => { own = m?.username?.toLowerCase() ?? ""; }, () => { own ??= ""; }).then(look);
  // the root can show up a bit after its host. no root in ~10s means there won't be one
  let tries = 200;
  const wait = () => {
    if (!live) return;
    if (host.shadowRoot) {
      mo.observe(host.shadowRoot, OPTS);
      look();
    } else if (host.isConnected && --tries > 0) setTimeout(wait, 50);
  };
  wait();
});
// switching between the app's page and the site's one only flips a mark on <html>. it may not be there yet when we start
const flip = new MutationObserver(look);
spaceten.each("html", el => flip.observe(el, { attributes: true, attributeFilter: ["class", "data-stm-scr"] }));
spaceten.on(window, "popstate", () => setTimeout(look));
// closing the app right after the last letter shouldn't cost you that letter
spaceten.on(window, "pagehide", flush);
spaceten.on(document, "visibilitychange", flush);
spaceten.undo(() => {
  live = false;
  mo.disconnect();
  flip.disconnect();
  flush();
  box.remove();
});
