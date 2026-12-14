// @name ru: ответ свайпом
// @name en: swipe to reply
// @about ru: потяни сообщение вправо — и пишешь ответ на него
// @about en: drag a message to the right and you're replying to it
// @more ru: в чате потяни любое сообщение пальцем вправо — появится стрелка, отпустил, и снизу уже ответ на это сообщение, поле ввода в фокусе. на компьютере то же самое делает двойной клик по сообщению.
// @more en: in a chat, drag any message to the right with your finger, an arrow shows up, let go and you're replying to that message with the box focused. on a computer a double click on a message does the same.
// @tags ru: чат, телефон
// @tags en: chat, phone
// @author: fucksynth
// @version: 1.0
spaceten.css(`
.legacy-messenger .msg-box { touch-action: pan-y; }
.legacy-messenger .msg-box > .message-wrap { transition: transform .22s cubic-bezier(.2,.8,.2,1); }
.legacy-messenger .msg-box.stp-sw > .message-wrap { transition: none; }
.stp-sw-arrow { position: absolute; left: 6px; top: 50%; width: 30px; height: 30px; margin-top: -15px; border-radius: 50%; display: grid; place-items: center; background: rgba(127,127,127,.25); color: inherit; opacity: 0; transform: scale(.6); transition: opacity .15s, transform .15s; pointer-events: none; }
.stp-sw-arrow.go { opacity: 1; transform: scale(1); }
.stp-sw-arrow svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }`);
const NEED = 56, MAX = 80;
// the reply button is the one drawing the reply icon; its label may be translated, the icon name isn't
const replyBtn = box => [...box.querySelectorAll(".msg-action-btn")].find(b => /chat-reply/.test(b.querySelector("use")?.getAttribute("href") ?? ""));
const reply = box => {
  const b = replyBtn(box);
  if (!b || b.disabled) return false;
  b.click();
  setTimeout(() => document.querySelector(".legacy-messenger .new-message textarea[name=body]")?.focus(), 30);
  return true;
};
let cur = null;
const arrow = () => {
  const a = document.createElement("span");
  a.className = "stp-sw-arrow";
  a.innerHTML = '<svg viewBox="0 0 24 24"><path d="M10 7 5 12l5 5M5 12h9a5 5 0 0 1 5 5v1"/></svg>';
  return a;
};
spaceten.on(document, "touchstart", e => {
  const box = e.target.closest?.(".legacy-messenger .msg-box");
  const t = e.touches[0];
  // the left edge belongs to the system's back swipe
  if (!box || e.touches.length > 1 || t.clientX < 30 || e.target.closest("a,button,textarea,input")) return;
  cur = { box, x: t.clientX, y: t.clientY, dx: 0, on: null, a: null };
}, { passive: true });
spaceten.on(document, "touchmove", e => {
  if (!cur) return;
  const t = e.touches[0], dx = t.clientX - cur.x, dy = t.clientY - cur.y;
  if (cur.on === null) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    cur.on = dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.4;
    if (!cur.on) return void (cur = null);
    cur.box.classList.add("stp-sw");
    if (getComputedStyle(cur.box).position === "static") cur.box.style.position = "relative";
    cur.box.prepend(cur.a = arrow());
  }
  cur.dx = Math.max(0, Math.min(MAX, dx * .7));
  cur.box.querySelector(":scope > .message-wrap").style.transform = `translateX(${cur.dx}px)`;
  cur.a.classList.toggle("go", cur.dx >= NEED);
}, { passive: true });
const end = () => {
  if (!cur) return;
  const c = cur;
  cur = null;
  if (!c.on) return;
  c.box.classList.remove("stp-sw");
  const w = c.box.querySelector(":scope > .message-wrap");
  if (w) w.style.transform = "";
  setTimeout(() => c.a?.remove(), 200);
  if (c.dx >= NEED) {
    navigator.vibrate?.(10);
    reply(c.box);
  }
};
spaceten.on(document, "touchend", end, { passive: true });
spaceten.on(document, "touchcancel", end, { passive: true });
spaceten.on(document, "dblclick", e => {
  const box = e.target.closest?.(".legacy-messenger .msg-box");
  if (!box || e.target.closest("a,button,textarea,input")) return;
  if (reply(box)) getSelection()?.removeAllRanges();
});
spaceten.undo(() => {
  document.querySelectorAll(".stp-sw-arrow").forEach(a => a.remove());
  document.querySelectorAll(".legacy-messenger .msg-box > .message-wrap").forEach(w => { w.style.transform = ""; });
});
