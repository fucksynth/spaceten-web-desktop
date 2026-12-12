// @name ru: кнопка наверх
// @name en: back to top
// @about ru: круглая кнопка в углу, чтобы одним нажатием вернуться наверх длинной страницы
// @about en: a round button in the corner takes you back to the top of a long page in one click
// @more ru: когда прокрутишь страницу вниз, в правом нижнем углу появляется круглая кнопка. нажал, и страница плавно уезжает наверх.
// @more en: once you scroll down a page, a round button shows up in the bottom right corner. click it and the page glides back to the top.
// @tags ru: удобство
// @tags en: handy
// @author: fucksynth
// @version: 1.2
spaceten.css(`
.stp-top { all: unset; position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; box-sizing: border-box; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; font: 18px/1 system-ui, sans-serif; color: #f2f2f2; background: rgba(28, 28, 32, .82); border: 1px solid rgba(255, 255, 255, .14); box-shadow: 0 6px 20px rgba(0, 0, 0, .25); backdrop-filter: blur(6px); cursor: pointer; opacity: 0; visibility: hidden; transition: opacity .2s, visibility .2s; }
.stp-top.on { opacity: .8; visibility: visible; }
.stp-top.on:hover, .stp-top.on:focus-visible { opacity: 1; }
.stp-top:focus-visible { outline: 2px solid rgba(255, 255, 255, .5); outline-offset: 2px; }`);
// custom profiles scroll inside their own frame in a shadow root, everything else scrolls the page
const pane = () => {
  const r = document.querySelector(".st-layout-boundary")?.shadowRoot;
  const h = r && [...r.children].find(e => e.tagName === "HTML");
  return h && h.scrollHeight > h.clientHeight + 4 && getComputedStyle(h).overflowY !== "visible" ? h : null;
};
const scroller = () => pane() ?? document.scrollingElement ?? document.documentElement;
const btn = document.createElement("button");
btn.type = "button";
btn.className = "stp-top";
btn.textContent = "↑";
// the language can flip any time, so the hint is fixed up right before it shows
const label = () => {
  const t = window.__sttr === "ru" ? "наверх" : "to the top";
  if (btn.title !== t) {
    btn.title = t;
    btn.setAttribute("aria-label", t);
  }
};
btn.addEventListener("pointerenter", label);
btn.addEventListener("focus", label);
btn.addEventListener("click", () => {
  scroller().scrollTo({ top: 0, behavior: "smooth" });
  btn.blur();
});

// while shown, a slow check catches pages that got swapped without any scroll
let tick = 0;
const check = () => {
  if (!document.body) return;
  if (!btn.isConnected) document.body.append(btn);
  label();
  const on = scroller().scrollTop > 1000;
  if (btn.classList.contains("on") !== on) btn.classList.toggle("on", on);
  if (on && !tick) tick = setInterval(check, 1000);
  else if (!on && tick) tick = clearInterval(tick) ?? 0;
};
// scroll fires a lot, look once a frame at most
let queued = 0;
const place = () => { queued ||= requestAnimationFrame(() => { queued = 0; check(); }); };
spaceten.on(window, "scroll", place, { passive: true });
spaceten.on(window, "resize", place);
// scrolls inside a custom profile's shadow root never reach the window, listen there too
const roots = new Set();
const opts = { capture: true, passive: true };
spaceten.each(".st-layout-boundary", el => {
  for (const r of roots) if (!r.host.isConnected) { r.removeEventListener("scroll", place, opts); roots.delete(r); }
  const r = el.shadowRoot;
  if (!r || roots.has(r)) return;
  r.addEventListener("scroll", place, opts);
  roots.add(r);
});
check();
spaceten.undo(() => {
  clearInterval(tick);
  cancelAnimationFrame(queued);
  for (const r of roots) r.removeEventListener("scroll", place, opts);
  roots.clear();
  btn.remove();
});
