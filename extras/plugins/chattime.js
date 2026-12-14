// @name ru: короткое время в чате
// @name en: short times in chat
// @about ru: вместо полной даты с секундами — просто «23:18», и одно время на пачку сообщений
// @about en: instead of the full date with seconds, just «23:18», and one time per run of messages
// @more ru: под сообщениями пишет только часы и минуты, дату — если это не сегодня. если человек написал несколько сообщений подряд за пару минут, время остаётся только под последним. «прочитано» и «изменено» никуда не деваются.
// @more en: shows just hours and minutes under messages, plus the date if it isn't today. when someone sends a few messages within a couple of minutes, only the last one keeps its time. «read» and «edited» stay where they are.
// @tags ru: чат, вид
// @tags en: chat, look
// @author: fucksynth
// @version: 1.0
spaceten.css(`
.legacy-messenger .msg-box.stp-run > .msg-time { display: none; }
.legacy-messenger .msg-time { font-size: 12px; opacity: .75; }`);
const pad = n => String(n).padStart(2, "0");
const short = d => {
  const now = new Date(), hm = pad(d.getHours()) + ":" + pad(d.getMinutes());
  if (d.toDateString() === now.toDateString()) return hm;
  const y = d.getFullYear() === now.getFullYear() ? "" : "." + String(d.getFullYear()).slice(2);
  return pad(d.getDate()) + "." + pad(d.getMonth() + 1) + y + " " + hm;
};
const when = box => {
  const t = box.querySelector(":scope > .msg-time time");
  const d = t && new Date(t.getAttribute("datetime"));
  return d && !isNaN(d) ? d : null;
};
const tidy = () => {
  for (const t of document.querySelectorAll(".legacy-messenger .msg-time time")) {
    const d = new Date(t.getAttribute("datetime"));
    if (isNaN(d)) continue;
    const s = short(d);
    if (t.textContent !== s) {
      t.textContent = s;
      t.title = d.toLocaleString();
    }
  }
  // a run: same side, next one within 3 minutes. only the last one keeps the time
  for (const box of document.querySelectorAll(".legacy-messenger .msg-box")) {
    const next = box.nextElementSibling;
    const mine = box.classList.contains("self");
    const a = when(box), b = next?.classList.contains("msg-box") ? when(next) : null;
    const run = !!(a && b && next.classList.contains("self") === mine && b - a < 180000 && !box.querySelector(":scope > .msg-time .msg-status"));
    box.classList.toggle("stp-run", run);
  }
};
let queued = 0;
const later = () => { queued ||= requestAnimationFrame(() => { queued = 0; tidy(); }); };
spaceten.each(".legacy-messenger .msg-box", later);
const o = new MutationObserver(later);
spaceten.each(".legacy-messenger .legacy-message-list, .legacy-messenger .msgs-area", el => o.observe(el, { childList: true, subtree: true, characterData: true }));
const tick = setInterval(later, 60000);
spaceten.undo(() => {
  o.disconnect();
  clearInterval(tick);
  cancelAnimationFrame(queued);
  document.querySelectorAll(".stp-run").forEach(b => b.classList.remove("stp-run"));
});
