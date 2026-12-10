// @name ru: черновики
// @name en: drafts
// @about ru: недописанное сообщение не пропадёт, если уйти из чата
// @about en: a message you didn't finish stays there when you leave the chat
// @more ru: запоминает недописанное сообщение для каждого чата отдельно и подставляет его, когда вернёшься. хранит последние 30 черновиков.
// @more en: remembers an unfinished message for every chat and puts it back when you return. keeps the last 30 drafts.
// @tags ru: чат, удобство
// @tags en: chat, handy
// @author: fucksynth
// @version: 1.0
const key = () => /^\/messenger\/([\w-]+)$/.exec(location.pathname)?.[1];
const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
spaceten.each(".legacy-messenger .new-message textarea[name=body]", t => {
  const id = key(), all = () => spaceten.store.get("text", {});
  if (!id || id === "new") return;
  const old = all()[id];
  if (old && !t.value) {
    // the site only believes it if it looks like typing
    set.call(t, old);
    t.dispatchEvent(new Event("input", { bubbles: true }));
  }
  const save = v => {
    const a = all();
    delete a[id];
    if (v.trim()) a[id] = v.slice(0, 8000);
    spaceten.store.set("text", Object.fromEntries(Object.entries(a).slice(-30)));
  };
  let was = t.value;
  const timer = setInterval(() => {
    // the same box can end up in another chat
    if (!t.isConnected || key() !== id) return clearInterval(timer);
    if (t.value !== was) save(was = t.value);
  }, 400);
  spaceten.undo(() => clearInterval(timer));
});
