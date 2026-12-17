// @name ru: короткое время в чате
// @name en: short times in chat
// @about ru: вместо полной даты с секундами — просто «23:18», и одно время на пачку сообщений
// @about en: instead of the full date with seconds, just «23:18», and one time per run of messages
// @more ru: под сообщениями пишет только часы и минуты, дату — если это не сегодня. если человек написал несколько сообщений подряд за пару минут, время остаётся только под последним. «прочитано» и «изменено» никуда не деваются.
// @more en: shows just hours and minutes under messages, plus the date if it isn't today. when someone sends a few messages within a couple of minutes, only the last one keeps its time. «read» and «edited» stay where they are.
// @tags ru: чат, вид
// @tags en: chat, look
// @author: fucksynth
// @version: 1.1
// @for: chat
// the last one of a run says it all. "edited" belongs to one message, so it stays
spaceten.css(`
.legacy-messenger .msg-box.stp-run > .msg-time > :is(time, .msg-status) { display: none; }
.legacy-messenger .msg-box.stp-run > .msg-time:not(:has(> span:not(.msg-status))) { display: none; }
.legacy-messenger .msg-time { font-size: 12px; opacity: .75; }`);
// the app's own chat already writes "23:18" once per run, this one is for the site's chat
const pad = n => String(n).padStart(2, "0");
const short = (d, now) => {
  const hm = pad(d.getHours()) + ":" + pad(d.getMinutes());
  if (d.toDateString() === now.toDateString()) return hm;
  const y = d.getFullYear() === now.getFullYear() ? "" : "." + String(d.getFullYear()).slice(2);
  return pad(d.getDate()) + "." + pad(d.getMonth() + 1) + y + " " + hm;
};
const full = d => d.toLocaleString(window.__sttr === "ru" ? "ru-RU" : "en-GB");
// what we wrote over: time -> { was, now, title }
const wrote = new WeakMap();
const write = (t, d, now) => {
  const s = short(d, now), w = wrote.get(t) ?? {};
  if (t.textContent !== s) {
    // not our own text from yesterday, so it's the site's
    if (t.textContent !== w.now) w.was = t.textContent;
    t.textContent = w.now = s;
  }
  // somebody else's tooltip stays
  const title = full(d);
  if (!t.hasAttribute("title") || (t.title === w.title && title !== w.title)) t.title = w.title = title;
  wrote.set(t, w);
};
const tidy = () => {
  const now = new Date();
  const list = [...document.querySelectorAll(".legacy-messenger .msg-box")].map(box => {
    const t = box.querySelector(":scope > .msg-time time"), d = t && new Date(t.getAttribute("datetime"));
    const ok = d && !isNaN(d);
    if (ok) write(t, d, now);
    return { box, at: ok ? +d : 0, mine: box.classList.contains("self"), status: box.querySelector(":scope > .msg-time .msg-status")?.textContent };
  });
  // a run: same side, next one within 3 minutes, and nothing new to say about "read". only the last one keeps the time
  list.forEach((a, i) => {
    const b = list[i + 1];
    const run = !!(a.at && b?.at && b.box === a.box.nextElementSibling && a.mine === b.mine && a.status === b.status && b.at - a.at < 180000);
    a.box.classList.toggle("stp-run", run);
  });
};
let queued = 0;
const o = new MutationObserver(() => later());
const later = () => {
  queued ||= requestAnimationFrame(() => {
    queued = 0;
    tidy();
    // our own writes aren't news
    o.takeRecords();
  });
};
spaceten.each(".legacy-messenger .msg-box", later);
spaceten.each(".legacy-messenger .legacy-message-list, .legacy-messenger .msgs-area", el => o.observe(el, { childList: true, subtree: true, characterData: true }));
// at midnight "today" turns into a date. a sleeping computer can miss that, so coming back counts too
let night = 0;
const wait = () => {
  const d = new Date();
  night = setTimeout(() => { later(); wait(); }, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 1) - d);
};
wait();
spaceten.on(document, "visibilitychange", () => { if (!document.hidden) later(); });
spaceten.on(window, "focus", later);
spaceten.undo(() => {
  o.disconnect();
  clearTimeout(night);
  cancelAnimationFrame(queued);
  document.querySelectorAll(".stp-run").forEach(b => b.classList.remove("stp-run"));
  // the site won't write its dates again by itself
  for (const t of document.querySelectorAll(".legacy-messenger .msg-time time")) {
    const w = wrote.get(t);
    if (!w) continue;
    if (w.was != null && t.textContent === w.now) t.textContent = w.was;
    if (w.title && t.title === w.title) t.removeAttribute("title");
  }
});
