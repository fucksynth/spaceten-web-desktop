// @name ru: черновики
// @name en: drafts
// @about ru: недописанное сообщение не пропадёт, если уйти из чата
// @about en: a message you didn't finish stays there when you leave the chat
// @more ru: запоминает недописанное сообщение для каждого чата отдельно. вернёшься — он виден в поле, начнёшь печатать — продолжится с того же места. собеседник не увидит «печатает», пока не начнёшь сам. хранит последние 30 черновиков.
// @more en: remembers an unfinished message for every chat. come back and it shows in the box, start typing and you carry on where you left off. the other side won't see "typing" until you actually type. keeps the last 30 drafts.
// @tags ru: чат, удобство
// @tags en: chat, handy
// @author: fucksynth
// @version: 1.3
// @for: chat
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
// our own chat and the phone's keep drafts themselves, this is for the site's chat
spaceten.each(".legacy-messenger .new-message textarea[name=body]", t => {
  const id = key();
  if (!id || id === "new") return;
  const b = { id, was: t.value, wait: null, ph: t.placeholder };
  const old = list.find(([k]) => k === id)?.[1];
  if (old && !t.value) {
    b.wait = old;
    t.placeholder = old;
  }
  // boxes of chats you left don't pile up
  boxes.forEach((o, x) => { if (!x.isConnected) { check(x, o); boxes.delete(x); } });
  boxes.set(t, b);
});
// real typing, paste, drop: drop the draft in first, the edit lands after it
spaceten.on(document, "beforeinput", e => {
  const b = boxes.get(e.target);
  if (e.isTrusted && b?.wait != null) fill(e.target, b);
}, true);
// the box empties (sent) or changes (an edit got cancelled) without an event, some time after a key or a click.
// so only then we look at it for a while, and stop once it's empty
let until = 0, timer = 0;
const look = () => {
  timer = 0;
  let more = false;
  boxes.forEach((b, t) => {
    // the url already moved on but the old chat isn't gone yet? skip it, it gets checked when it is
    if (!t.isConnected || key() === b.id) check(t, b);
    // left with its chat, whatever it had last is still its own
    if (!t.isConnected) boxes.delete(t);
    else if (t.value) more = true;
  });
  if (more && Date.now() < until) timer = setTimeout(look, 300);
};
const watch = () => {
  if (![...boxes.keys()].some(t => t.value)) return;
  until = Date.now() + 20000;
  timer ||= setTimeout(look, 300);
};
spaceten.on(document, "click", e => { if (e.target.closest?.(".legacy-messenger")) watch(); }, true);
// keys that don't make a beforeinput here: enter (the site sends on it) and deleting from an empty box.
// they just bring the draft back and do nothing else, so enter won't fire it off unseen
spaceten.on(document, "keydown", e => {
  const b = boxes.get(e.target);
  if (!b || !e.isTrusted || e.isComposing) return;
  if (b.wait == null) {
    if (e.key === "Enter" || e.key === "Escape") watch();
    return;
  }
  if (e.key !== "Enter" && e.key !== "Backspace" && e.key !== "Delete") return;
  e.preventDefault();
  e.stopPropagation();
  fill(e.target, b);
}, true);
// typing saves right away, so a quick jump to another chat loses nothing
spaceten.on(document, "input", e => {
  const t = e.target, b = boxes.get(t);
  if (!b || key() !== b.id) return;
  // another plugin put something in (a quick phrase) while the draft was still waiting: keep both
  if (b.wait != null && t.value) {
    set.call(t, b.wait.replace(/\s*$/, " ") + t.value);
    unfill(t, b);
  }
  check(t, b);
}, true);
spaceten.undo(() => {
  clearTimeout(timer);
  boxes.forEach((b, t) => unfill(t, b));
  boxes.clear();
});
