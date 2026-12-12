// @name ru: ник в углу
// @name en: username in the corner
// @about ru: рядом с именем на профиле — ник, типа @claude22. ткнул — скопировалась ссылка на профиль
// @about en: the username right next to the name on a profile, like @claude22. click it and the profile link is copied
// @more ru: на профиле рядом с именем появляется @ник, в оформлении самого профиля. имя часто не совпадает с ником, а тут он всегда виден. клик копирует ссылку на профиль, чтобы скинуть кому-то.
// @more en: a profile shows @username right next to the name, dressed like the rest of the profile. names often don't match usernames, this way it's always there. a click copies the profile link so you can send it to someone.
// @tags ru: люди, удобство
// @tags en: people, handy
// @author: fucksynth
// @version: 1.3
// sits right in the name heading, takes its font and color, just smaller and quieter
const tag = document.createElement("span");
tag.className = "stp-handle";
Object.assign(tag.style, { fontSize: ".55em", fontWeight: "normal", opacity: ".7", marginLeft: ".5em", cursor: "pointer", whiteSpace: "nowrap" });

// /profile/<name> and its subpages like /profile/<name>/comments
const who = () => {
  const m = /^\/profile\/([^/?#]+)/.exec(location.pathname);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
};
const heading = () => (document.querySelector(".st-layout-boundary")?.shadowRoot ?? document).querySelector("h1.st-profile-name");
// the url can hold a user id instead of the name, or the name in other case.
// the profile's own "[view all]" friends link always has the real one. look only inside the profile, the site menu has yours too
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const real = (h, n) => {
  const a = h.closest(".st-profile-columns")?.querySelector('.friends a[href^="/friends/"]');
  const m = a && /^\/friends\/([^/?#]+)/.exec(a.pathname);
  if (m) try { return decodeURIComponent(m[1]); } catch { return m[1]; }
  return uuid.test(n) ? null : n;
};

let name = null, back = 0, done = false, dead = false;
const paint = () => {
  if (dead) return;
  const u = who(), h = u && heading(), n = h && real(h, u);
  if (!n) return tag.remove();
  if (n !== name) {
    name = n;
    done = false;
    clearTimeout(back);
  }
  const t = done ? (window.__sttr === "ru" ? "ссылка скопирована" : "link copied") : "@" + n;
  if (tag.textContent !== t) tag.textContent = t;
  const tip = window.__sttr === "ru" ? "скопировать ссылку на профиль" : "copy the profile link";
  if (tag.title !== tip) tag.title = tip;
  if (tag.parentNode !== h) h.append(tag);
};

tag.addEventListener("click", async e => {
  e.preventDefault();
  e.stopPropagation();
  if (!name || dead) return;
  try {
    await navigator.clipboard.writeText(location.origin + "/profile/" + encodeURIComponent(name));
    done = true;
  } catch {}
  if (dead) return;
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
  dead = true;
  clearInterval(tick);
  clearTimeout(back);
  tag.remove();
});
