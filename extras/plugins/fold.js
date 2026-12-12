// @name ru: длинное свернуть
// @name en: fold long stuff
// @about ru: простыни в комментах и чатах сворачиваются, чтобы не листать их до конца
// @about en: walls of text in comments and chats fold up so you don't have to scroll past all of it
// @more ru: комменты и сообщения в чатах выше ~420 пикселей сворачиваются до 280 с плавным краем и кнопкой «развернуть». нажал, и видно всё, там же появится «свернуть». сам пост, который читаешь, не сворачивает, только комменты под ним.
// @more en: comments and chat messages taller than about 420 pixels fold down to 280 with a soft edge and an "unfold" button. click it to see everything, and "fold" shows up in the same place. the post you're reading never folds, only the comments under it.
// @tags ru: чтение, чат
// @tags en: reading, chat
// @author: fucksynth
// @version: 1.1
let live = true;
// comment bodies and chat messages. a post's own body isn't inside a comment, so it never matches
const SEL = ".st-comment-main .st-body, .msg-box .bubble-text";
const TALL = 420, SHORT = 280;
const PROPS = ["max-height", "overflow", "mask-image", "-webkit-mask-image"];
const FADE = "linear-gradient(to bottom, #000 65%, transparent)";
const ru = () => window.__sttr === "ru";

// element -> { btn, open, what its own styles were }
const folded = new Map();
const watched = new Set();
const squeeze = (el, on) => {
  const f = folded.get(el);
  if (on) {
    el.style.setProperty("max-height", SHORT + "px", "important");
    el.style.setProperty("overflow", "hidden", "important");
    el.style.setProperty("mask-image", FADE);
    el.style.setProperty("-webkit-mask-image", FADE);
  } else PROPS.forEach(p => {
    el.style.removeProperty(p);
    if (f.was[p][0]) el.style.setProperty(p, f.was[p][0], f.was[p][1]);
  });
  label(f, on);
};
const label = (f, on) => { f.btn.textContent = on ? (ru() ? "развернуть" : "unfold") : (ru() ? "свернуть" : "fold"); };
const fold = el => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "stp-fold";
  btn.translate = false;
  // inline, so it looks the same inside custom profiles where our css doesn't go
  btn.style.cssText = "all:unset;display:inline-block;box-sizing:border-box;margin:4px 0 2px;padding:2px 10px;font:12px/1.5 system-ui,sans-serif;color:inherit;background:rgba(128,128,128,.16);border:1px solid rgba(128,128,128,.32);border-radius:999px;cursor:pointer";
  const f = { btn, open: false, was: {} };
  PROPS.forEach(p => { f.was[p] = [el.style.getPropertyValue(p), el.style.getPropertyPriority(p)]; });
  folded.set(el, f);
  btn.addEventListener("click", e => {
    e.preventDefault();
    e.stopPropagation();
    f.open = !f.open;
    squeeze(el, !f.open);
    // folding a long one back up shouldn't leave you somewhere far below it
    if (!f.open && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
  });
  el.after(btn);
  squeeze(el, true);
};
const release = el => {
  const f = folded.get(el);
  if (!f) return;
  if (!f.open) squeeze(el, false);
  f.btn.remove();
  folded.delete(el);
};
const check = el => {
  if (!live) return;
  const f = folded.get(el);
  if (!el.isConnected) return release(el);
  // scrollHeight is the full height even while it's folded
  if (!f) {
    if (el.scrollHeight > TALL) fold(el);
  } else if (el.scrollHeight <= TALL) release(el);
  else if (!f.btn.isConnected) el.after(f.btn);
};
// pictures load and text gets edited, so heights change after the fact.
// folding right inside the observer resizes what it's watching and the browser
// throws "resizeobserver loop" errors, so it waits for the next frame
const dirty = new Set();
const size = new ResizeObserver(list => {
  list.forEach(r => dirty.add(r.target));
  later();
});

// custom profiles live in an open shadow root, document-wide lookups don't see in there
const hosts = new Set();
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
  let gone = false;
  hosts.forEach(h => h.isConnected || (hosts.delete(h), gone = true));
  if (gone) observe();
  // a folded box keeps its 280px even when its text gets edited down, so the observer
  // never hears about it. recheck those here (gone ones get released too)
  folded.forEach((f, el) => dirty.add(el));
  dirty.forEach(check);
  dirty.clear();
  // gone from the page, stop holding on to them
  watched.forEach(el => el.isConnected || (size.unobserve(el), watched.delete(el)));
  for (const r of [document, ...[...hosts].map(h => h.shadowRoot).filter(Boolean)])
    for (const el of r.querySelectorAll(SEL)) {
      if (watched.has(el)) continue;
      watched.add(el);
      size.observe(el);
      check(el);
    }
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
// the language can change on the fly, buttons follow
let shown = window.__sttr;
const watch = setInterval(() => {
  if (shown === window.__sttr) return;
  shown = window.__sttr;
  folded.forEach(f => label(f, !f.open));
}, 1000);
observe();
later();
spaceten.undo(() => {
  live = false;
  clearInterval(watch);
  mo.disconnect();
  size.disconnect();
  cancelAnimationFrame(queued);
  [...folded.keys()].forEach(release);
  watched.clear();
  dirty.clear();
  hosts.clear();
});
