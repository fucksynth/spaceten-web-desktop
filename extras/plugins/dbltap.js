// @name ru: лайк двойным тапом
// @name en: double tap to like
// @about ru: два быстрых нажатия по записи ставят лайк, с сердечком
// @about en: two quick taps on a post like it, with a little heart
// @more ru: в приложении на телефоне открой запись блога или бюллетень и дважды быстро нажми по тексту или картинке — лайк поставится, в месте нажатия мелькнёт сердце. снять лайк можно обычной кнопкой под записью.
// @more en: in the phone app, open a blog post or a bulletin and tap its text or picture twice quickly: it gets a like and a heart pops where you tapped. take the like back with the usual button under the post.
// @tags ru: телефон, удобство
// @tags en: phone, handy
// @author: fucksynth
// @version: 1.1
spaceten.css(`
.stp-heart { position: fixed; z-index: 2147483600; width: 90px; height: 90px; margin: -45px 0 0 -45px; pointer-events: none; color: #f0506e; animation: stp-heart .7s cubic-bezier(.2,.8,.2,1) forwards; }
.stp-heart svg { width: 100%; height: 100%; fill: currentColor; filter: drop-shadow(0 6px 16px rgba(0,0,0,.35)); }
@keyframes stp-heart { 0% { transform: scale(.3); opacity: 0 } 25% { transform: scale(1.1); opacity: 1 } 60% { transform: scale(.95); opacity: 1 } 100% { transform: scale(1.2) translateY(-20px); opacity: 0 } }
@keyframes stp-heart-calm { 0%, 100% { opacity: 0 } 25%, 70% { opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .stp-heart { animation-name: stp-heart-calm; } }`);
// the post itself, on the phone and on a reforged page. the comments under it have pictures of their own
const POST = "#stm-entry > .body, #stm-entry > .pics, #stm-entry > h1, .rf-full > .rf-body, .rf-full > .rf-themed, .rf-full > .rf-pics, .rf-full > h1";
// these have a click of their own
const BUSY = "a,button,summary,video,audio,iframe,input,textarea,select";
const NONE = { t: 0, x: 0, y: 0 };
let last = NONE, finger = false, liked = 0, hold = 0;
const heart = (x, y) => {
  const h = document.createElement("div");
  h.className = "stp-heart";
  h.style.left = x + "px";
  h.style.top = y + "px";
  h.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 20.5s-8-4.9-8-11A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8 2.8c0 6.1-8 11-8 11z"/></svg>';
  document.body.append(h);
  setTimeout(() => h.remove(), 800);
};
spaceten.on(document, "pointerup", e => {
  finger = e.pointerType !== "mouse";
  const zone = e.target.closest?.(POST), hit = e.composedPath()[0];
  if (!zone || !e.isPrimary || e.button || hit.closest?.(BUSY)) return void (last = NONE);
  // a mouse opens a picture with the first click, there's nothing left to double
  if (!finger && hit.tagName === "IMG") return;
  const now = Date.now();
  const near = Math.hypot(e.clientX - last.x, e.clientY - last.y) < 40;
  if (now - last.t < 320 && near) {
    last = NONE;
    clearTimeout(hold);
    liked = now;
    const like = zone.parentElement.querySelector(":scope > .acts .like, :scope > .rf-acts > .rf-btn");
    if (!like) return;
    const had = like.classList.contains("on");
    // liked already: a double click with a mouse is for picking a word then
    if (had && !finger) return;
    heart(e.clientX, e.clientY);
    if (!had) like.click();
    getSelection()?.removeAllRanges();
    return;
  }
  last = { t: now, x: e.clientX, y: e.clientY };
});
// a tap on a picture opens it, and the second tap would land on the opened one. so it waits a moment for that second tap
spaceten.on(document, "click", e => {
  const img = e.composedPath()[0];
  if (!finger || !e.isTrusted || e.defaultPrevented || img.tagName !== "IMG" || !e.target.closest?.(POST) || img.closest(BUSY)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  clearTimeout(hold);
  if (Date.now() - liked > 400) hold = setTimeout(() => { if (img.isConnected) img.click(); }, 330);
}, true);
spaceten.undo(() => clearTimeout(hold));
spaceten.undo(() => document.querySelectorAll(".stp-heart").forEach(h => h.remove()));
