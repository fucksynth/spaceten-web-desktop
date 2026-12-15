// @name ru: быстрые фразы
// @name en: quick phrases
// @about ru: свои заготовки над полем сообщения — одно нажатие, и фраза в поле
// @about en: your own ready-made lines above the message box, one tap puts one in
// @more ru: над полем ввода в чате появляется ряд фраз. нажал — фраза встаёт в поле, можно дописать и отправить. «+» сохраняет то, что сейчас написано в поле, как новую фразу. чтобы убрать фразу, подержи её палец (или правый клик). хранится до 30 фраз.
// @more en: a row of phrases shows up above the chat box. tap one and it goes into the box, add to it and send. «+» keeps whatever is in the box as a new phrase. to remove one, hold it (or right click). keeps up to 30.
// @tags ru: чат, удобство
// @tags en: chat, handy
// @author: fucksynth
// @version: 1.1
spaceten.css(`
.stp-ph { display: flex; gap: 6px; overflow-x: auto; padding: 6px 2px 8px; scrollbar-width: none; -webkit-user-select: none; user-select: none; }
.stp-ph::-webkit-scrollbar { display: none; }
.stp-ph button { all: unset; flex: none !important; box-sizing: border-box; max-width: 220px; width: auto !important; height: 32px !important; padding: 0 13px !important; border-radius: 16px !important; font: 14px/32px -apple-system, system-ui, sans-serif !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: inherit; background: rgba(127,127,127,.16) !important; cursor: pointer; transition: transform .14s, background-color .14s; }
.stp-ph button:active { transform: scale(.94); background: rgba(127,127,127,.28) !important; }
.stp-ph button.add { padding: 0 12px; font-weight: 600; opacity: .8; }`);
const ru = () => window.__sttr === "ru" || (window.__sttr == null && /^ru/.test(navigator.language));
const START = { ru: ["привет!", "щас отвечу", "ахах", "спасибо!", "ок"], en: ["hey!", "one sec", "haha", "thanks!", "ok"] };
let list = spaceten.store.get("list", null);
if (!Array.isArray(list)) list = START[ru() ? "ru" : "en"];
const save = () => spaceten.store.set("list", list.slice(0, 30));
const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
const put = (t, text) => {
  const v = t.value ? t.value.replace(/\s*$/, " ") + text : text;
  set.call(t, v);
  t.dispatchEvent(new Event("input", { bubbles: true }));
  t.focus();
  t.setSelectionRange?.(v.length, v.length);
};
const rows = new Set();
const draw = (row, t) => {
  row.replaceChildren(...list.map(p => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = p;
    let held = 0, gone = false;
    const drop = () => {
      if (!confirm((ru() ? "убрать фразу «" : "remove «") + p + "»?")) return;
      list = list.filter(x => x !== p);
      save();
      rows.forEach(r => r.isConnected && r.redraw());
    };
    b.addEventListener("pointerdown", () => { gone = false; held = setTimeout(() => { gone = true; drop(); }, 600); });
    b.addEventListener("pointerup", () => clearTimeout(held));
    b.addEventListener("pointerleave", () => clearTimeout(held));
    b.addEventListener("contextmenu", e => { e.preventDefault(); clearTimeout(held); if (!gone) drop(); gone = true; });
    b.addEventListener("click", () => { if (gone) return void (gone = false); put(t, p); });
    return b;
  }), (() => {
    const a = document.createElement("button");
    a.type = "button";
    a.className = "add";
    a.textContent = "+";
    a.title = ru() ? "сохранить текст из поля как фразу" : "keep the text in the box as a phrase";
    a.addEventListener("click", () => {
      const v = t.value.trim();
      if (!v) return void alert(ru() ? "сначала напиши фразу в поле, потом нажми +" : "type the phrase in the box first, then tap +");
      if (!list.includes(v)) { list = [...list, v.slice(0, 300)]; save(); }
      rows.forEach(r => r.isConnected && r.redraw());
    });
    return a;
  })());
};
// the site's chat, and the ones the windows and the phone app bring
spaceten.each(".legacy-messenger .new-message textarea[name=body], #stx .stx-compose textarea, #stm-chat .in-row textarea", t => {
  const form = t.closest(".new-message, .stx-compose, .in-row");
  if (!form || form.previousElementSibling?.classList.contains("stp-ph")) return;
  const row = document.createElement("div");
  row.className = "stp-ph";
  row.redraw = () => draw(row, t);
  row.redraw();
  form.before(row);
  rows.add(row);
});
spaceten.undo(() => { rows.forEach(r => r.remove()); rows.clear(); });
