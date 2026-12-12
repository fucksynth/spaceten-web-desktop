// @name ru: ник в углу
// @name en: username in the corner
// @about ru: рядом с именем на профиле — ник, типа @claude22. ткнул — скопировалось
// @about en: the username right next to the name on a profile, like @claude22. click it and it's copied
// @more ru: на профиле рядом с именем появляется @ник, в оформлении самого профиля. имя часто не совпадает с ником, а тут он всегда виден. клик копирует @ник, чтобы упомянуть или скинуть кому-то.
// @more en: a profile shows @username right next to the name, dressed like the rest of the profile. names often don't match usernames, this way it's always there. a click copies @name so you can mention them or send it to someone.
// @tags ru: люди, удобство
// @tags en: people, handy
// @author: fucksynth
// @version: 1.1
// sits right in the name heading, takes its font and color, just smaller and quieter
const tag = document.createElement("span");
tag.className = "stp-handle";
Object.assign(tag.style, { fontSize: ".55em", fontWeight: "normal", opacity: ".7", marginLeft: ".5em", cursor: "pointer", whiteSpace: "nowrap" });

// /profile/<name> and its subpages like /profile/<name>/friends
const who = () => {
  const m = /^\/profile\/([^/?#]+)/.exec(location.pathname);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
};
const heading = () => (document.querySelector(".st-layout-boundary")?.shadowRoot ?? document).querySelector("h1.st-profile-name");

let name = null, back = 0, done = false;
const paint = () => {
  const n = who(), h = n && heading();
  if (!h) return tag.remove();
  if (n !== name) {
    name = n;
    done = false;
    clearTimeout(back);
  }
  const t = done ? (window.__sttr === "ru" ? "скопировано" : "copied") : "@" + n;
  if (tag.textContent !== t) tag.textContent = t;
  const tip = window.__sttr === "ru" ? "скопировать" : "copy";
  if (tag.title !== tip) tag.title = tip;
  if (tag.parentNode !== h) h.append(tag);
};

tag.addEventListener("click", async e => {
  e.preventDefault();
  e.stopPropagation();
  if (!name) return;
  try {
    await navigator.clipboard.writeText("@" + name);
    done = true;
  } catch {}
  paint();
  clearTimeout(back);
  back = setTimeout(() => {
    done = false;
    paint();
  }, 1200);
});

// the site swaps pages without reloading and redraws the heading now and then, so just look now and then
spaceten.on(window, "popstate", () => setTimeout(paint));
const tick = setInterval(paint, 300);
paint();
spaceten.undo(() => {
  clearInterval(tick);
  clearTimeout(back);
  tag.remove();
});
