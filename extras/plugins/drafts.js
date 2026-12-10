// @name ru: черновики
// @name en: drafts
// @about ru: недописанное сообщение не пропадёт, если уйти из чата
// @about en: a message you didn't finish stays there when you leave the chat
// @more ru: запоминает недописанное сообщение для каждого чата отдельно и подставляет его, когда вернёшься. хранит последние 30 черновиков.
// @more en: remembers an unfinished message for every chat and puts it back when you return. keeps the last 30 drafts.
// @tags ru: чат, удобство
// @tags en: chat, handy
// @author: fucksynth
// @version: 1.1
const key = () => /^\/messenger\/([\w-]+)\/?$/.exec(location.pathname)?.[1];
const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
// [chat, text] pairs, newest last. 1.0 kept a plain object, read that too
const all = () => {
  const v = spaceten.store.get("text", []);
  return Array.isArray(v) ? v : Object.entries(v);
};
const save = (id, v) => {
  const a = all().filter(([k]) => k !== id);
  if (v.trim()) a.push([id, v.slice(0, 8000)]);
  spaceten.store.set("text", a.slice(-30));
};
// every message box we watch and the chat it belongs to
const boxes = new Map();
const check = (t, b) => { if (t.value !== b.was) save(b.id, b.was = t.value); };
spaceten.each(".legacy-messenger .new-message textarea[name=body]", t => {
  const id = key();
  if (!id || id === "new") return;
  const old = all().find(([k]) => k === id)?.[1];
  if (old && !t.value) {
    // the site only believes it if it looks like typing
    set.call(t, old);
    t.dispatchEvent(new Event("input", { bubbles: true }));
  }
  boxes.set(t, { id, was: t.value });
});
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
  // the same box ended up in another chat, let it go
  else boxes.delete(t);
}), 400);
spaceten.undo(() => {
  clearInterval(tick);
  boxes.clear();
});
