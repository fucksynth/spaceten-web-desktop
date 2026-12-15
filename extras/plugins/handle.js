// @name ru: ник в углу
// @name en: username in the corner
// @about ru: рядом с именем на профиле — ник, типа @synth22. ткнул — скопировалась ссылка на профиль
// @about en: the username right next to the name on a profile, like @synth22. click it and the profile link is copied
// @more ru: на профиле рядом с именем появляется @ник, в оформлении самого профиля. имя часто не совпадает с ником, а тут он всегда виден. клик копирует ссылку на профиль, чтобы скинуть кому-то.
// @more en: a profile shows @username right next to the name, dressed like the rest of the profile. names often don't match usernames, this way it's always there. a click copies the profile link so you can send it to someone.
// @tags ru: люди, удобство
// @tags en: people, handy
// @author: fucksynth
// @version: 1.5
// sits right in the name heading, takes its font and color, just smaller and quieter
const tag = document.createElement("span");
tag.className = "stp-handle";
tag.translate = false;
tag.tabIndex = 0;
tag.role = "button";
Object.assign(tag.style, { fontSize: ".55em", fontWeight: "normal", opacity: ".7", marginLeft: ".5em", cursor: "pointer", whiteSpace: "nowrap" });
// the phone's own screen already has the @username under the name, so there it only learns to be tapped.
// ios sends no taps from plain text without the cursor
spaceten.css("#stm-scr .pf .nick { cursor: pointer; }");
const T = (ru, en) => window.__sttr === "ru" ? ru : en;

// /profile/<name> and its subpages like /profile/<name>/comments
const who = () => {
  const m = /^\/profile\/([^/?#]+)/.exec(location.pathname);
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

// said: how the copying went, for a moment instead of the name
let name = null, back = 0, said = null, live = true;
const words = ok => ok ? T("ссылка скопирована", "link copied") : T("не скопировалось", "couldn't copy");
const look = () => {
  if (!live) return;
  const r = place(), h = r?.querySelector("h1.st-profile-name"), u = h && who(), n = h && (real(r) ?? (u && !uuid.test(u) ? u : null));
  if (!n) return tag.remove();
  if (n !== name) {
    name = n;
    said = null;
    clearTimeout(back);
  }
  const t = said === null ? "@" + n : words(said), tip = T("скопировать ссылку на профиль", "copy the profile link");
  if (tag.textContent !== t) tag.textContent = t;
  if (tag.title !== tip) tag.title = tip;
  if (tag.parentNode !== h) h.append(tag);
};
const copy = async n => {
  try {
    await navigator.clipboard.writeText(location.origin + "/profile/" + encodeURIComponent(n));
    return true;
  } catch { return false; }
};
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const say = ok => {
  said = ok;
  look();
  if (!calm.matches) tag.animate?.([{ opacity: 0 }, { opacity: .7 }], { duration: 140, easing: "ease-out" });
};
const press = async e => {
  e.preventDefault();
  e.stopPropagation();
  const n = name;
  if (!n || !live) return;
  const ok = await copy(n);
  // you could be on someone else's page by now
  if (!live || n !== name) return;
  clearTimeout(back);
  say(ok);
  back = setTimeout(() => say(null), 1200);
};
tag.addEventListener("click", press);
tag.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") press(e); });

// the phone: "@name · here for a year", only the last part gives way for a moment
let undo = null;
spaceten.on(document, "click", async e => {
  const nick = e.target.closest?.("#stm-scr .pf .nick"), m = /^@(\S+)/.exec(nick?.textContent ?? "");
  if (!m) return;
  const ok = await copy(m[1]), last = nick.lastChild;
  if (!live || !last) return;
  undo?.();
  const was = last.textContent, t = setTimeout(() => undo?.(), 1200);
  last.textContent = words(ok);
  undo = () => {
    undo = null;
    clearTimeout(t);
    last.textContent = was;
  };
});

// redraws put it back right away, before anyone sees it missing. only the profile itself is watched, not the whole page
const mo = new MutationObserver(look);
const OPTS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["href"] };
spaceten.each("h1.st-profile-name", look);
spaceten.each("main.st-profile-page", el => {
  mo.observe(el, OPTS);
  look();
});
// only a real profile, not the little previews in the editors
spaceten.each(".st-layout-boundary, #rf .rf-view > .rf-stage", host => {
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
spaceten.undo(() => {
  live = false;
  mo.disconnect();
  flip.disconnect();
  clearTimeout(back);
  undo?.();
  tag.remove();
});
