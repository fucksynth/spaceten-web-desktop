// @name ru: быстрые фразы
// @name en: quick phrases
// @about ru: свои заготовки над полем сообщения — одно нажатие, и фраза в поле
// @about en: your own ready-made lines above the message box, one tap puts one in
// @more ru: над полем ввода в чате появляется ряд фраз. нажал — фраза встаёт в поле, можно дописать и отправить. «+» сохраняет то, что сейчас написано в поле, как новую фразу. чтобы убрать фразу, подержи её палец (или правый клик). хранится до 30 фраз.
// @more en: a row of phrases shows up above the chat box. tap one and it goes into the box, add to it and send. «+» keeps whatever is in the box as a new phrase. to remove one, hold it (or right click). keeps up to 30.
// @tags ru: чат, удобство
// @tags en: chat, handy
// @author: fucksynth
// @version: 1.2
spaceten.css(`
.stp-ph { display: flex; gap: 6px; overflow-x: auto; padding: 6px 2px 8px; scrollbar-width: none; -webkit-user-select: none; user-select: none; }
.stp-ph::-webkit-scrollbar { display: none; }
.stp-ph button { all: unset; flex: none !important; box-sizing: border-box; max-width: 220px; width: auto !important; height: 32px !important; padding: 0 13px !important; border-radius: 16px !important; font: 14px/32px -apple-system, system-ui, sans-serif !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: inherit; background: rgba(127,127,127,.16) !important; cursor: pointer; transition: transform .14s, background-color .14s, opacity .14s; }
.stp-ph button:focus-visible { outline: 2px solid currentColor !important; outline-offset: -2px; }
.stp-ph button:active { transform: scale(.94); background: rgba(127,127,127,.28) !important; }
.stp-ph button.add { max-width: none; opacity: .8; }
.stp-ph button.ask { background: rgba(229,72,77,.35) !important; }
/* no box to put it in (they restricted messages), no phrases either */
.stp-ph:not(:has(~ :is(.new-message, .stx-compose, .in-row):not([hidden]))) { display: none; }
#stm-chat .stp-ph { padding: 8px 12px; }
@media (prefers-reduced-motion: reduce) { .stp-ph button { transition: none; } .stp-ph button:active { transform: none; } }`);
const ru = () => window.__sttr === "ru" || (window.__sttr == null && /^ru/.test(navigator.language));
const START = { ru: ["привет!", "щас отвечу", "ахах", "спасибо!", "ок"], en: ["hey!", "one sec", "haha", "thanks!", "ok"] };
const MAX = 30, LONG = 300;
let list = spaceten.store.get("list", null);
list = Array.isArray(list) ? list.filter(p => typeof p === "string" && p).slice(0, MAX) : null;
// plugins start before the app says which language it is, so the ready-made ones are picked when they're needed
const all = () => list ?? START[ru() ? "ru" : "en"];
const rows = new Set();
const keep = l => {
  spaceten.store.set("list", list = l);
  rows.forEach(r => r.redraw());
};
const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
const put = (t, text) => {
  const v = t.value ? t.value.replace(/\s*$/, " ") + text : text;
  set.call(t, t.maxLength > 0 ? v.slice(0, t.maxLength) : v);
  t.dispatchEvent(new Event("input", { bubbles: true }));
  t.focus();
  // the drafts plugin may have put an unfinished message in front of it
  t.setSelectionRange(t.value.length, t.value.length);
};
const pill = text => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  // says something for a moment, then it's itself again
  b.say = (words, ms) => {
    clearTimeout(b.back);
    b.textContent = words;
    b.back = setTimeout(b.calm, ms);
  };
  b.calm = () => { clearTimeout(b.back); b.textContent = text; b.classList.remove("ask"); };
  return b;
};
const phrase = (p, t) => {
  const b = pill(p);
  let held = 0, gone = false;
  // asks right on the button, the second tap removes it
  const ask = () => {
    b.classList.add("ask");
    b.say((ru() ? "убрать «" : "remove «") + p + "»?", 3000);
  };
  const let_go = () => { clearTimeout(held); held = 0; };
  b.addEventListener("pointerdown", e => {
    let_go();
    gone = false;
    if (!e.button) held = setTimeout(() => { gone = true; ask(); }, 600);
  });
  for (const k of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(k, let_go);
  b.addEventListener("contextmenu", e => { e.preventDefault(); if (held) gone = true; let_go(); ask(); });
  b.addEventListener("click", () => {
    // letting go after a hold is a click too
    if (gone) return void (gone = false);
    if (b.classList.contains("ask")) return keep(all().filter(x => x !== p));
    put(t, p);
  });
  return b;
};
const plus = (row, t) => {
  const a = pill("+");
  a.className = "add";
  a.title = ru() ? "сохранить текст из поля как фразу" : "keep the text in the box as a phrase";
  a.addEventListener("click", () => {
    const v = t.value.trim().slice(0, LONG).trim(), l = all();
    if (!v) {
      a.say(ru() ? "сначала напиши фразу в поле" : "type the phrase in the box first", 2500);
      t.focus();
    } else if (l.includes(v)) a.say(ru() ? "такая уже есть" : "already here", 2000);
    else if (l.length >= MAX) a.say(ru() ? "уже " + MAX + " фраз, убери лишнюю" : "that's " + MAX + " already, remove one first", 2500);
    else keep([...l, v]);
    // it's the last one in the row, keep it and the new phrase in sight
    row.scrollLeft = row.scrollWidth;
  });
  return a;
};
// the site's chat, and the ones the windows and the phone app bring
spaceten.each(".legacy-messenger .new-message textarea[name=body], #stx .stx-compose textarea, #stm-chat .in-row textarea", t => {
  const form = t.closest(".new-message, .stx-compose, .in-row"), home = form?.parentElement;
  if (!home) return;
  // a row left from an older box would type into nowhere. rows of chats that are gone go too,
  // but our own chats only step out of the page and come back
  for (const r of rows) if (r.parentElement === home || (!r.isConnected && !r.closest("#stx, #stm-chat"))) { r.remove(); rows.delete(r); }
  const row = document.createElement("div");
  row.className = "stp-ph";
  // your own words, the site's translation has no business here
  row.translate = false;
  row.redraw = () => {
    row.lang_ru = ru();
    row.replaceChildren(...all().map(p => phrase(p, t)), plus(row, t));
  };
  row.redraw();
  // a press doesn't take the focus from the box, so the phone's keyboard stays where it is
  row.addEventListener("mousedown", e => e.preventDefault());
  // a plain mouse wheel can get to the far ones too
  row.addEventListener("wheel", e => {
    if (e.deltaX || e.ctrlKey || row.scrollWidth <= row.clientWidth) return;
    e.preventDefault();
    row.scrollLeft += e.deltaY;
  }, { passive: false });
  // the reply bar sticks to the box, so the row goes above both
  (home.querySelector(":scope > .stx-bar, :scope > .re") ?? form).before(row);
  rows.add(row);
});
// the language got switched while the chat was open
spaceten.on(document, "focusin", e => {
  if (e.target.localName === "textarea") rows.forEach(r => { if (r.lang_ru !== ru()) r.redraw(); });
});
spaceten.undo(() => { rows.forEach(r => r.remove()); rows.clear(); });
