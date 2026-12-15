// @name ru: тёплый экран вечером
// @name en: warm screen at night
// @about ru: с девяти вечера до семи утра сайт становится чуть теплее и темнее, глазам легче
// @about en: from 9 pm to 7 am the site gets a bit warmer and dimmer, easier on the eyes
// @more ru: с 21:00 до 7:00 по часам компьютера накрывает сайт лёгким тёплым оттенком и чуть приглушает яркость. включается и выключается плавно, время проверяет раз в минуту. кликать он не мешает.
// @more en: from 21:00 to 7:00 by your computer's clock, lays a light warm tint over the site and dims it a little. fades in and out smoothly and checks the time once a minute. it never gets in the way of clicks.
// @tags ru: вид, глаза
// @tags en: look, eyes
// @author: fucksynth
// @version: 1.2
// a layer on top that only blends. a filter on html would break everything fixed on the page
spaceten.css(`
.stp-warm { position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; background: rgb(240, 160, 80); mix-blend-mode: multiply; opacity: 0; transition: opacity 2s ease; }
.stp-warm.on { opacity: .22; }
@media (prefers-reduced-motion: reduce) { .stp-warm { transition: none; } }`);
const layer = document.createElement("div");
layer.className = "stp-warm";
layer.setAttribute("aria-hidden", "true");
const night = () => {
  const h = new Date().getHours();
  return h >= 21 || h < 7;
};
let fading = 0, frame = 0;
const check = () => {
  if (!document.body) return;
  if (night()) {
    if (layer.isConnected) return void layer.classList.add("on");
    document.body.append(layer);
    // one frame at zero first, so it fades in instead of popping up
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => layer.classList.add("on")); });
  } else if (layer.isConnected) {
    // a fade-in still waiting for its frame (rAF sleeps while hidden) must not land in the daytime
    cancelAnimationFrame(frame);
    if (!layer.classList.contains("on")) return void layer.remove();
    layer.classList.remove("on");
    clearTimeout(fading);
    fading = setTimeout(() => night() || layer.remove(), 2100);
  }
};
const tick = setInterval(check, 60000);
// before the page has a body there's nothing to lay it on yet
spaceten.on(document, "DOMContentLoaded", check);
// timers barely run while the window is hidden, so look again when it comes back
spaceten.on(document, "visibilitychange", () => document.hidden || check());
check();
spaceten.undo(() => {
  clearInterval(tick);
  clearTimeout(fading);
  cancelAnimationFrame(frame);
  layer.remove();
});
