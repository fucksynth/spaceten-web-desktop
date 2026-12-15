// @name ru: кнопка наверх
// @name en: back to top
// @about ru: круглая кнопка в углу, чтобы одним нажатием вернуться наверх длинной страницы
// @about en: a round button in the corner takes you back to the top of a long page in one click
// @more ru: когда прокрутишь страницу вниз, в правом нижнем углу появляется круглая кнопка. нажал, и страница плавно уезжает наверх.
// @more en: once you scroll down a page, a round button shows up in the bottom right corner. click it and the page glides back to the top.
// @tags ru: удобство
// @tags en: handy
// @author: fucksynth
// @version: 1.3
// the phone app has --stm-bot: there it sits above the tabs, the round plus and the comment box
spaceten.css(`
.stp-top { all: unset; position: fixed; right: 16px; bottom: calc(var(--stm-bot, -68px) + 84px); z-index: 2147483000; box-sizing: border-box; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; font: 18px/1 system-ui, sans-serif; color: #f2f2f2; background: rgba(28, 28, 32, .82); border: 1px solid rgba(255, 255, 255, .14); box-shadow: 0 6px 20px rgba(0, 0, 0, .25); backdrop-filter: blur(6px); cursor: pointer; opacity: 0; visibility: hidden; transition: opacity .2s, visibility .2s; }
.stp-top.on { opacity: .8; visibility: visible; }
.stp-top.on:hover, .stp-top.on:focus-visible { opacity: 1; }
.stp-top:focus-visible { outline: 2px solid rgba(255, 255, 255, .5); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .stp-top { transition: none; } }`);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// custom profiles scroll inside their own frame in a shadow root, everything else scrolls the page
const pane = () => {
  const r = document.querySelector(".st-layout-boundary")?.shadowRoot;
  const h = r && [...r.children].find(e => e.tagName === "HTML");
  return h && h.scrollHeight > h.clientHeight + 4 && getComputedStyle(h).overflowY !== "visible" ? h : null;
};
// reforged pages scroll in #rf, and a profile there in its own box
const own = () => {
  const rf = document.getElementById("rf");
  return rf && (rf.querySelector(":scope > .rf-view > .rf-stage")?.shadowRoot?.querySelector("[data-profile-layout-root]") ?? rf);
};
const scroller = () => own() ?? pane() ?? document.scrollingElement ?? document.documentElement;
// a chat has its own button, and it goes down
const chat = () => document.documentElement.matches(".stx-on, [data-stm-chat]:not([data-stm-page])");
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
  const s = scroller();
  s.scrollTo({ top: 0, behavior: calm.matches ? "instant" : "smooth" });
  btn.blur();
  // so the arrows and page down go on scrolling the page
  s.focus?.({ preventScroll: true });
  place();
});

const check = () => {
  if (!document.body) return;
  if (!btn.isConnected) document.body.append(btn);
  const on = !chat() && scroller().scrollTop > 1000;
  if (on) label();
  if (btn.classList.contains("on") !== on) btn.classList.toggle("on", on);
};
// scroll fires a lot, look once a frame at most
let queued = 0;
const place = () => { queued ||= requestAnimationFrame(() => { queued = 0; check(); }); };
const opts = { capture: true, passive: true };
// capture: a scroll inside #rf doesn't bubble up here
spaceten.on(window, "scroll", place, opts);
spaceten.on(window, "resize", place);
// scrolls inside a profile's shadow root never reach the window, listen there too
const roots = new Set();
let off = false;
const hook = (el, n = 0) => {
  if (off || !el.isConnected) return;
  for (const r of roots) if (!r.host.isConnected) { r.removeEventListener("scroll", place, opts); roots.delete(r); }
  const r = el.shadowRoot;
  // the box can be there a moment before what's inside it
  if (!r) return void (n < 10 && setTimeout(hook, 100, el, n + 1));
  if (roots.has(r)) return;
  r.addEventListener("scroll", place, opts);
  roots.add(r);
};
// new parts of a reforged page mean a new page, and it can come without any scroll
spaceten.each(".st-layout-boundary, .rf-view > *", el => {
  if (el.matches(".st-layout-boundary, .rf-stage")) hook(el);
  place();
});
// off to another page: it hides at once, and the next scroll brings it back if there's a reason to
const at = () => location.pathname + location.search;
let was = at();
const moved = () => {
  if (was === at()) return;
  was = at();
  btn.classList.remove("on");
};
spaceten.on(window, "popstate", moved);
if (window.navigation) spaceten.on(navigation, "currententrychange", moved);
check();
spaceten.undo(() => {
  off = true;
  cancelAnimationFrame(queued);
  for (const r of roots) r.removeEventListener("scroll", place, opts);
  roots.clear();
  btn.remove();
});
