// @name ru: заметки о людях
// @name en: notes on people
// @about ru: своя заметка в углу профиля: кто это, откуда знаешь, о чём говорили
// @about en: your own note in the corner of a profile: who that is, how you know them, what you talked about
// @more ru: на странице профиля в правом нижнем углу есть маленькая карточка с заметкой об этом человеке. пишешь, и оно сохраняется само. если заметка есть, рядом с именем карандаш. заметки лежат только на этом компьютере и никуда не уходят.
// @more en: a small card in the bottom right corner of a profile page holds your note about that person. type and it saves by itself. a pencil next to the name means there's a note. notes stay on this computer only and never go anywhere.
// @tags ru: люди, удобство
// @tags en: people, handy
// @author: fucksynth
// @version: 1.0
spaceten.css(`
.stp-notes { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; box-sizing: border-box; max-width: 260px; font: 13px/1.4 system-ui, sans-serif; color: #f2f2f2; background: rgba(28, 28, 32, .9); border: 1px solid rgba(255, 255, 255, .14); border-radius: 10px; box-shadow: 0 6px 20px rgba(0, 0, 0, .25); backdrop-filter: blur(6px); }
.stp-notes.open { width: 260px; }
.stp-notes-head { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 6px; width: 100%; padding: 6px 10px; cursor: pointer; font: inherit; color: inherit; }
.stp-notes-head:focus-visible { outline: 2px solid rgba(255, 255, 255, .5); outline-offset: -2px; border-radius: 10px; }
.stp-notes-title { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.stp-notes-pen, .stp-notes-fold { flex: none; opacity: .75; }
.stp-notes-pen { display: none; }
.stp-notes.has .stp-notes-pen { display: inline; }
.stp-notes-fold { margin-left: auto; }
.stp-notes textarea { display: none; box-sizing: border-box; width: calc(100% - 16px); height: 130px; min-height: 60px; max-height: 60vh; margin: 0 8px 8px; padding: 6px 8px; resize: vertical; font: 13px/1.4 system-ui, sans-serif; color: inherit; background: rgba(255, 255, 255, .08); border: 1px solid rgba(255, 255, 255, .16); border-radius: 6px; outline: none; }
.stp-notes textarea:focus { border-color: rgba(255, 255, 255, .35); }
.stp-notes.open textarea { display: block; }`);

const card = document.createElement("div");
card.className = "stp-notes";
const head = document.createElement("button");
head.type = "button";
head.className = "stp-notes-head";
const pen = document.createElement("span"), title = document.createElement("span"), fold = document.createElement("span");
pen.className = "stp-notes-pen";
pen.textContent = "✎";
title.className = "stp-notes-title";
fold.className = "stp-notes-fold";
head.append(pen, title, fold);
const text = document.createElement("textarea");
text.maxLength = 4000;
card.append(head, text);

const ru = () => window.__sttr === "ru";
// /profile/<name> and nothing after it
const who = () => {
  const m = /^\/profile\/([^/]+)\/?$/.exec(location.pathname);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
};
const key = name => "@" + name.toLowerCase();

let name = null, timer = 0;
const save = () => {
  clearTimeout(timer);
  timer = 0;
  if (!name) return;
  const v = text.value.trim() ? text.value : undefined;
  spaceten.store.set(key(name), v);
  card.classList.toggle("has", !!v);
};
// only touch what actually changed, this runs a few times a second
const put = (el, k, v) => { if (el[k] !== v) el[k] = v; };
const paint = () => {
  const open = card.classList.contains("open");
  put(title, "textContent", (ru() ? "заметка о " : "note on ") + name);
  put(fold, "textContent", open ? "▾" : "▴");
  put(head, "title", open ? (ru() ? "свернуть" : "fold") : (ru() ? "открыть заметку" : "open the note"));
  put(text, "placeholder", ru() ? "только для тебя, на этом компьютере" : "just for you, on this computer");
};
const show = n => {
  // whatever was typed for the last person goes where it belongs first
  if (timer) save();
  name = n;
  if (!n) return card.remove();
  text.value = spaceten.store.get(key(n), "");
  card.classList.toggle("has", !!text.value.trim());
  card.classList.toggle("open", !!spaceten.store.get("open", false));
  paint();
  if (!card.isConnected) document.body.append(card);
};

head.addEventListener("click", () => {
  const open = !card.classList.contains("open");
  card.classList.toggle("open", open);
  spaceten.store.set("open", open);
  paint();
  if (open) text.focus();
});
text.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(save, 400);
});
text.addEventListener("blur", () => { if (timer) save(); });
// keys typed into the note are for the note, not for the site's shortcuts
text.addEventListener("keydown", e => e.stopPropagation());

// the site changes pages without reloading, so just keep an eye on the address
let was;
const tick = () => {
  const n = who();
  if (n !== was) {
    was = n;
    document.body ? show(n) : (was = undefined);
  } else if (name && card.isConnected) paint();
};
const watch = setInterval(tick, 300);
tick();
spaceten.on(window, "popstate", () => setTimeout(tick, 0));
spaceten.undo(() => {
  clearInterval(watch);
  if (timer) save();
  card.remove();
});
