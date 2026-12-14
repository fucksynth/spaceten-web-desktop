// @name ru: лайк двойным тапом
// @name en: double tap to like
// @about ru: два быстрых нажатия по записи ставят лайк, с сердечком
// @about en: two quick taps on a post like it, with a little heart
// @more ru: в приложении на телефоне открой запись блога или бюллетень и дважды быстро нажми по тексту или картинке — лайк поставится, в месте нажатия мелькнёт сердце. снять лайк можно обычной кнопкой под записью.
// @more en: in the phone app, open a blog post or a bulletin and tap its text or picture twice quickly: it gets a like and a heart pops where you tapped. take the like back with the usual button under the post.
// @tags ru: телефон, удобство
// @tags en: phone, handy
// @author: fucksynth
// @version: 1.0
spaceten.css(`
.stp-heart { position: fixed; z-index: 2147483600; width: 90px; height: 90px; margin: -45px 0 0 -45px; pointer-events: none; color: #f0506e; animation: stp-heart .7s cubic-bezier(.2,.8,.2,1) forwards; }
.stp-heart svg { width: 100%; height: 100%; fill: currentColor; filter: drop-shadow(0 6px 16px rgba(0,0,0,.35)); }
@keyframes stp-heart { 0% { transform: scale(.3); opacity: 0 } 25% { transform: scale(1.1); opacity: 1 } 60% { transform: scale(.95); opacity: 1 } 100% { transform: scale(1.2) translateY(-20px); opacity: 0 } }`);
let last = { t: 0, x: 0, y: 0 };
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
  const zone = e.target.closest?.("#stm-entry .body, #stm-entry .pics, #stm-entry h1");
  if (!zone || e.pointerType === "mouse" && e.button !== 0) return;
  const now = Date.now();
  const near = Math.hypot(e.clientX - last.x, e.clientY - last.y) < 40;
  if (now - last.t < 320 && near) {
    last = { t: 0, x: 0, y: 0 };
    heart(e.clientX, e.clientY);
    const like = document.querySelector("#stm-entry .acts .like");
    if (like && !like.classList.contains("on")) like.click();
    getSelection()?.removeAllRanges();
    return;
  }
  last = { t: now, x: e.clientX, y: e.clientY };
});
spaceten.undo(() => document.querySelectorAll(".stp-heart").forEach(h => h.remove()));
