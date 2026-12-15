// @name ru: длинное свернуть
// @name en: fold long stuff
// @about ru: простыни в комментах и чатах сворачиваются, чтобы не листать их до конца
// @about en: walls of text in comments and chats fold up so you don't have to scroll past all of it
// @more ru: комменты и сообщения в чатах выше ~420 пикселей сворачиваются до 280 с плавным краем и кнопкой «развернуть». нажал, и видно всё, там же появится «свернуть». сам пост, который читаешь, не сворачивает, только комменты под ним.
// @more en: comments and chat messages taller than about 420 pixels fold down to 280 with a soft edge and an "unfold" button. click it to see everything, and "fold" shows up in the same place. the post you're reading never folds, only the comments under it.
// @tags ru: чтение, чат
// @tags en: reading, chat
// @author: fucksynth
// @version: 1.2
let live = true;
// comment bodies and chat messages: the site's own, the app's pages and chat, the phone's chat and wall.
// a post's own body isn't inside a comment, so it never matches
const SEL = [
  ".st-comment-main .st-body", ".msg-box .bubble-text",
  ".rf-comments .rf-ctext", "#stx .stx-t",
  "#stm-chat .m .b>span", "#stm-scr .wc .s>div", "#stm-comments .c .txt",
].join(",");
const TALL = 420, SHORT = 280;
const PROPS = ["max-height", "overflow", "mask-image", "-webkit-mask-image"];
const FADE = "linear-gradient(to bottom, #000 65%, transparent)";
const ru = () => window.__sttr === "ru";
const calm = matchMedia("(prefers-reduced-motion: reduce)"), finger = matchMedia("(pointer: coarse)");

// element -> { btn, open, anim, what its own styles were }
const folded = new Map();
// a chat draws a message anew when someone reads it or reacts. the ones you unfolded stay unfolded
const opened = new Set();
const keyOf = el => {
  const n = el.closest("[data-c], .stx-m, #stm-chat .m, [id^='msg-']");
  if (n) return n.dataset.c || n.dataset.id || n.id;
  // comments under a post on the phone have no id. who wrote it and what it says will do
  const c = el.closest("#stm-comments .c");
  return c && location.pathname + "|" + (c.querySelector(".who b")?.textContent ?? "") + "|" + el.textContent.length + "|" + el.textContent.slice(0, 120);
};
const back = (el, f, p) => {
  el.style.removeProperty(p);
  if (f.was[p][0]) el.style.setProperty(p, f.was[p][0], f.was[p][1]);
};
const squeeze = (el, f, on) => {
  if (!on) return PROPS.forEach(p => back(el, f, p));
  el.style.setProperty("max-height", SHORT + "px", "important");
  el.style.setProperty("overflow", "hidden", "important");
  el.style.setProperty("mask-image", FADE);
  el.style.setProperty("-webkit-mask-image", FADE);
};
const label = f => {
  f.btn.textContent = f.open ? (ru() ? "свернуть" : "fold") : (ru() ? "развернуть" : "unfold");
  f.btn.ariaExpanded = String(f.open);
};
const tallness = el => el.getBoundingClientRect().height;
// slides from one height to the other, then whatever comes last
const slide = (el, f, from, to, last) => {
  if (calm.matches || !el.animate || Math.abs(from - to) < 2) return last?.();
  const at = h => ({ height: h + "px", overflow: "hidden", boxSizing: "border-box" });
  const a = f.anim = el.animate([at(from), at(to)], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
  a.onfinish = () => {
    f.anim = null;
    last?.();
    a.cancel();
    dirty.add(el);
    later();
  };
};
// where the visible part starts: the box it scrolls in, through shadow roots too
const ceiling = el => {
  for (let n = el.parentNode; n && n !== document.documentElement; n = n.parentNode ?? n.host)
    if (n.nodeType === 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n.getBoundingClientRect().top;
  return 0;
};
const turn = (el, f) => {
  // the app's chats hold on to the end when something grows, and would scroll right past what you opened
  const room = f.open ? null : el.closest(".stx-scroll, #stm-chat .ls");
  const end = room && room.scrollHeight - room.scrollTop - room.clientHeight < 120;
  const from = tallness(el);
  f.anim?.cancel();
  f.anim = null;
  f.open = !f.open;
  label(f);
  const k = keyOf(el);
  if (k) f.open ? opened.add(k) : opened.delete(k);
  squeeze(el, f, false);
  if (f.open) {
    if (!end) return slide(el, f, from, tallness(el));
    // a tiny scroll up is how they learn you left the end. the full height has to be there by then, so no sliding
    const y = room.scrollTop;
    room.scrollTop = y - 4;
    room.dispatchEvent(new Event("scroll"));
    room.scrollTop = y;
    if (!calm.matches) el.animate?.([{ opacity: .4 }, { opacity: 1 }], 180);
  } else if (el.getBoundingClientRect().top >= ceiling(el)) slide(el, f, from, SHORT, () => squeeze(el, f, true));
  else {
    // folding a long one back up shouldn't leave you somewhere far below it
    squeeze(el, f, true);
    // the phone's top bar lies over the page, don't slide the start under it
    el.style.scrollMarginTop = "var(--stm-top, 0px)";
    el.scrollIntoView({ block: "nearest" });
    el.style.scrollMarginTop = "";
  }
};
const fold = (el, inline) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "stp-fold";
  btn.translate = false;
  // inline, so it looks the same inside custom profiles where our css doesn't go. the outline is for the keyboard
  btn.style.cssText = `all:unset;outline:revert;display:inline-block;align-self:flex-start;justify-self:start;box-sizing:border-box;margin:4px 0 2px;padding:${finger.matches ? "6px 14px" : "2px 10px"};font:12px/1.5 system-ui,sans-serif;color:inherit;background:rgba(128,128,128,.16);border:1px solid rgba(128,128,128,.32);border-radius:999px;cursor:pointer;user-select:none;-webkit-user-select:none`;
  const f = { btn, open: opened.has(keyOf(el)), anim: null, inline, was: {} };
  [...PROPS, "display"].forEach(p => { f.was[p] = [el.style.getPropertyValue(p), el.style.getPropertyPriority(p)]; });
  folded.set(el, f);
  btn.addEventListener("click", e => {
    e.preventDefault();
    e.stopPropagation();
    turn(el, f);
  });
  // a span has no height to limit
  if (inline) el.style.setProperty("display", "block", "important");
  label(f);
  el.after(btn);
  if (!f.open) squeeze(el, f, true);
  edits.observe(el, { childList: true, characterData: true, subtree: true });
};
const release = el => {
  const f = folded.get(el);
  if (!f) return;
  f.anim?.cancel();
  squeeze(el, f, false);
  if (f.inline) back(el, f, "display");
  f.btn.remove();
  folded.delete(el);
};

// pictures load and text gets edited, so heights change after the fact.
// folding right inside the observer resizes what it's watching and the browser
// throws "resizeobserver loop" errors, so it waits for the next frame
const dirty = new Set();
const watched = new WeakSet();
// a span never reports its size, so the bubble around it gets watched instead
const inside = new WeakMap();
const size = new ResizeObserver(list => {
  list.forEach(r => dirty.add(inside.get(r.target) ?? r.target));
  later();
});
// a folded box keeps its 280px even when its text gets edited down, so the size alone doesn't tell
const edits = new MutationObserver(() => {
  folded.forEach((f, el) => dirty.add(el));
  later();
});
let queued = 0;
const later = () => { if (live) queued ||= requestAnimationFrame(pass); };
// only looks and says what to do, so a page full of comments gets measured in one go
const plan = el => {
  const f = folded.get(el), inline = !f && getComputedStyle(el).display === "inline";
  if (!watched.has(el)) {
    watched.add(el);
    const box = inline && el.parentElement || el;
    if (box !== el) inside.set(box, el);
    size.observe(box);
  }
  if (!el.isConnected) return f && (() => release(el));
  // on the move, or on a page that's hidden right now and has no size at all
  if (f?.anim || !el.getClientRects().length) return;
  // scrollHeight is the full height even while it's folded
  const tall = (inline ? el.offsetHeight : el.scrollHeight) > TALL;
  if (!f) return tall && (() => fold(el, inline));
  if (!tall) return () => release(el);
  if (!f.btn.isConnected) return () => el.after(f.btn);
};
let shown = window.__sttr;
const relabel = () => {
  if (shown === window.__sttr) return;
  shown = window.__sttr;
  folded.forEach(label);
};
function pass() {
  queued = 0;
  if (!live) return;
  relabel();
  // gone from the page, stop holding on to them
  folded.forEach((f, el) => el.isConnected || dirty.add(el));
  const todo = [...dirty].map(plan);
  dirty.clear();
  todo.forEach(f => f && f());
}
const found = el => { dirty.add(el); later(); };
spaceten.each(SEL, found);

// custom profiles live in an open shadow root, document-wide lookups don't see in there
const mo = new MutationObserver(list => {
  for (const r of list) for (const n of r.addedNodes) {
    if (n.nodeType !== 1) continue;
    if (n.matches(SEL)) found(n);
    n.querySelectorAll(SEL).forEach(found);
  }
});
spaceten.each(".st-layout-boundary, .rf-stage", host => {
  // a shadow root that never comes shouldn't keep us asking forever
  let tries = 100;
  const wait = () => {
    if (!live) return;
    if (host.shadowRoot) {
      mo.observe(host.shadowRoot, { childList: true, subtree: true });
      host.shadowRoot.querySelectorAll(SEL).forEach(found);
    } else if (--tries > 0) setTimeout(wait, 50);
  };
  wait();
});
// the language can change on the fly, buttons follow once you're back on the page
spaceten.on(document, "pointerover", relabel, { passive: true });
spaceten.undo(() => {
  live = false;
  mo.disconnect();
  edits.disconnect();
  size.disconnect();
  cancelAnimationFrame(queued);
  [...folded.keys()].forEach(release);
  dirty.clear();
  opened.clear();
});
