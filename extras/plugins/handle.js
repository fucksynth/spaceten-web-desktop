// @name ru: ник в углу
// @name en: username in the corner
// @about ru: на чужом профиле слева сверху маленькое окошко с ником, типа @claude22. ткнул — скопировалось
// @about en: a small box with the username in the top left of a profile, like @claude22. click it and it's copied
// @more ru: на странице профиля слева сверху висит окошко с юзернеймом человека: @ник. на профилях с темой ник часто не видно вообще, а тут он всегда есть. клик копирует @ник, чтобы упомянуть или скинуть кому-то.
// @more en: a profile page gets a small box in the top left with the person's username: @name. themed profiles often hide it completely, this one is always there. a click copies @name so you can mention them or send it to someone.
// @tags ru: люди, удобство
// @tags en: people, handy
// @author: fucksynth
// @version: 1.0
spaceten.css(`
.stp-handle { all: unset; position: fixed; left: 12px; top: 12px; z-index: 2147483000; box-sizing: border-box; max-width: 260px; padding: 5px 11px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font: 600 13px/1.4 system-ui, sans-serif; color: #f2f2f2; background: rgba(28, 28, 32, .86); border: 1px solid rgba(255, 255, 255, .14); border-radius: 8px; box-shadow: 0 6px 20px rgba(0, 0, 0, .25); backdrop-filter: blur(6px); cursor: pointer; opacity: 0; transform: translateY(-4px); transition: opacity .2s, transform .2s; }
.stp-handle.on { opacity: .92; transform: none; }
.stp-handle.on:hover { opacity: 1; }
.stp-handle:focus-visible { outline: 2px solid rgba(255, 255, 255, .5); outline-offset: 2px; }
.stp-handle.done { color: #8be39a; }`);

const box = document.createElement("button");
box.type = "button";
box.className = "stp-handle";

// /profile/<name> and its subpages like /profile/<name>/friends
const who = () => {
  const m = /^\/profile\/([^/?#]+)/.exec(location.pathname);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
};

let name = null, back = 0;
const paint = () => {
  if (!document.body) return;
  if (!box.isConnected) document.body.append(box);
  const n = who();
  if (n !== name) {
    name = n;
    clearTimeout(back);
    box.classList.remove("done");
    if (n) box.textContent = "@" + n;
  }
  box.classList.toggle("on", !!n);
  box.style.visibility = n ? "" : "hidden";
  const t = window.__sttr === "ru" ? "скопировать" : "copy";
  if (box.title !== t) box.title = t;
};

box.addEventListener("click", async () => {
  if (!name) return;
  const ru = window.__sttr === "ru";
  try {
    await navigator.clipboard.writeText("@" + name);
    box.textContent = ru ? "скопировано" : "copied";
  } catch {
    box.textContent = ru ? "не вышло" : "didn't work";
  }
  box.classList.add("done");
  box.blur();
  clearTimeout(back);
  back = setTimeout(() => {
    box.classList.remove("done");
    if (name) box.textContent = "@" + name;
  }, 1200);
});

// the site swaps pages without reloading, so just look now and then
spaceten.on(window, "popstate", () => setTimeout(paint));
const tick = setInterval(paint, 300);
paint();
spaceten.undo(() => {
  clearInterval(tick);
  clearTimeout(back);
  box.remove();
});
