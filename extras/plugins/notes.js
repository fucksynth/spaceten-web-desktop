// @name ru: заметки о людях
// @name en: notes on people
// @about ru: своя заметка прямо на профиле: кто это, откуда знаешь, о чём говорили
// @about en: your own note right on a profile: who that is, how you know them, what you talked about
// @more ru: на странице профиля под блоком «связаться» появляется блок «заметка» в оформлении самого профиля. пишешь, и оно сохраняется само. заметки лежат только на этом компьютере и никуда не уходят.
// @more en: a profile page gets a "note" box under its "contacting" box, dressed like the rest of the profile. type and it saves by itself. notes stay on this computer only and never go anywhere.
// @tags ru: люди, удобство
// @tags en: people, handy
// @author: fucksynth
// @version: 1.4
// a box like the profile's own ones: the same classes, so the profile's theme paints it too
const box = document.createElement("div");
box.className = "contact contact-box stp-notes";
box.dataset.stAutosave = "";
const bar = document.createElement("div"), title = document.createElement("h4"), inner = document.createElement("div"), text = document.createElement("textarea");
bar.className = "section-header heading heading-blue-dark";
bar.append(title);
inner.className = "inner";
text.maxLength = 4000;
text.rows = 4;
Object.assign(text.style, { width: "100%", boxSizing: "border-box", resize: "vertical", font: "inherit" });
inner.append(text);
box.append(bar, inner);

const ru = () => window.__sttr === "ru";
// /profile/<name> and nothing after it
const who = () => {
  const m = /^\/profile\/([^/]+)\/?$/.exec(location.pathname);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
};
const key = name => "@" + name.toLowerCase();
// custom profiles live in an open shadow root
// your own profile has edit links: no note about yourself
const contact = () => {
  const r = document.querySelector(".st-layout-boundary")?.shadowRoot ?? document;
  if (r.querySelector('.st-profile-columns a[href="/edit_status"]')) return null;
  return r.querySelector(".st-profile-contact")?.closest(".contact-box") ?? null;
};

let name = null, timer = 0, dead = false, focused = false;
const save = () => {
  clearTimeout(timer);
  timer = 0;
  if (!name) return;
  // a full storage shouldn't throw out of a timer
  try { spaceten.store.set(key(name), text.value.trim() ? text.value : undefined); } catch (e) { console.error(e); }
};
const put = (el, k, v) => { if (el[k] !== v) el[k] = v; };
const paint = () => {
  // the name people see, like the site's own headings say it. the username if there's none
  const shown = (document.querySelector(".st-layout-boundary")?.shadowRoot ?? document).querySelector("h1.st-profile-name")?.firstChild?.textContent?.trim() || name;
  put(title, "textContent", (ru() ? "Заметка о " : "Note on ") + shown);
  put(text, "placeholder", ru() ? "только для тебя, на этом компьютере" : "just for you, on this computer");
};

text.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(save, 400);
});
text.addEventListener("focus", () => { focused = true; });
// a box pulled out by a redraw loses focus without a blur, so this stays set and the focus comes back below
text.addEventListener("blur", () => { focused = false; if (timer) save(); });
// keys typed into the note are for the note, not for the site's shortcuts
text.addEventListener("keydown", e => e.stopPropagation());

// the site changes pages without reloading and redraws the profile now and then, so keep putting it back
const tick = () => {
  if (dead) return;
  const n = who();
  if (n !== name) {
    if (timer) save();
    name = n;
    if (n) text.value = String(spaceten.store.get(key(n), ""));
  }
  const at = n && contact();
  if (!at) { focused = false; return box.remove(); }
  paint();
  if (box.previousElementSibling === at) return;
  // moving the box drops focus, so typing on while the site redraws would get cut off
  const back = focused, a = text.selectionStart, b = text.selectionEnd;
  at.after(box);
  if (back) {
    text.focus({ preventScroll: true });
    text.setSelectionRange(a, b);
  }
};
const watch = setInterval(tick, 300);
tick();
spaceten.on(window, "popstate", () => setTimeout(tick, 0));
spaceten.undo(() => {
  // a tick already queued by popstate must not put the box back
  dead = true;
  clearInterval(watch);
  if (timer) save();
  box.remove();
});
