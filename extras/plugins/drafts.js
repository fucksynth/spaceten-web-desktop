// @name ru: черновики
// @name en: drafts
// @about ru: недописанное сообщение не пропадёт, если уйти из чата
// @about en: a message you didn't finish stays there when you leave the chat
// @more ru: запоминает недописанное сообщение для каждого чата отдельно. вернёшься — он виден в поле, начнёшь печатать — продолжится с того же места. собеседник не увидит «печатает», пока не начнёшь сам. хранит последние 30 черновиков.
// @more en: remembers an unfinished message for every chat. come back and it shows in the box, start typing and you carry on where you left off. the other side won't see "typing" until you actually type. keeps the last 30 drafts.
// @tags ru: чат, удобство
// @tags en: chat, handy
// @author: fucksynth
// @version: 1.2
const key = () => /^\/messenger\/([\w-]+)\/?$/.exec(location.pathname)?.[1];
const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
// [chat, text] pairs, newest last. 1.0 kept a plain object, read that too.
// parsed once, every keystroke saves so no need to re-read it each time
let list = (() => {
  const v = spaceten.store.get("text", []);
  return Array.isArray(v) ? v : Object.entries(v);
})();
const save = (id, v) => {
  list = list.filter(([k]) => k !== id);
  if (v.trim()) list.push([id, v.slice(0, 8000)]);
  list = list.slice(-30);
  spaceten.store.set("text", list);
};
// every message box we watch and the chat it belongs to
const boxes = new Map();
const check = (t, b) => { if (t.value !== b.was) save(b.id, b.was = t.value); };
// putting text in through the site's onChange makes it tell the other side "typing",
// so the draft only sits in the placeholder until you really start editing
const fill = (t, b) => {
  const text = b.wait;
  t.placeholder = b.ph;
  b.wait = null;
  if (t.value) return;
  // the site only believes it if it looks like typing
  set.call(t, text);
  t.dispatchEvent(new Event("input", { bubbles: true }));
};
const unfill = (t, b) => {
  if (b.wait == null) return;
  t.placeholder = b.ph;
  b.wait = null;
};
spaceten.each(".legacy-messenger .new-message textarea[name=body]", t => {
  const id = key();
  if (!id || id === "new") return;
  const b = { id, was: t.value, wait: null, ph: t.placeholder };
  const old = list.find(([k]) => k === id)?.[1];
  if (old && !t.value) {
    b.wait = old;
    t.placeholder = old;
  }
  boxes.set(t, b);
});
// real typing, paste, drop: drop the draft in first, the edit lands after it
spaceten.on(document, "beforeinput", e => {
  const b = boxes.get(e.target);
  if (e.isTrusted && b?.wait != null) fill(e.target, b);
}, true);
// keys that don't make a beforeinput here: enter (the site sends on it) and deleting from an empty box.
// they just bring the draft back and do nothing else, so enter won't fire it off unseen
spaceten.on(document, "keydown", e => {
  const b = boxes.get(e.target);
  if (!e.isTrusted || b?.wait == null || e.isComposing) return;
  if (e.key !== "Enter" && e.key !== "Backspace" && e.key !== "Delete") return;
  e.preventDefault();
  e.stopPropagation();
  fill(e.target, b);
}, true);
// typing saves right away, so a quick jump to another chat loses nothing
spaceten.on(document, "input", e => {
  const b = boxes.get(e.target);
  if (b && key() === b.id) check(e.target, b);
}, true);
// the rest, like the box emptying after send, gets caught here
const tick = setInterval(() => boxes.forEach((b, t) => {
  if (!t.isConnected) {
    // left with its chat, whatever it had last is still its own
    check(t, b);
    boxes.delete(t);
  } else if (key() === b.id) check(t, b);
  // url already moved on but the old chat isn't gone yet. it will be on the next tick, checked then
}), 400);
spaceten.undo(() => {
  clearInterval(tick);
  boxes.forEach((b, t) => unfill(t, b));
  boxes.clear();
});
