// @name ru: кнопка наверх
// @name en: back to top
// @about ru: круглая кнопка в углу, чтобы одним нажатием вернуться наверх длинной страницы
// @about en: a round button in the corner takes you back to the top of a long page in one click
// @more ru: когда прокрутишь страницу вниз, в правом нижнем углу появляется круглая кнопка. нажал, и страница плавно уезжает наверх. если включены заметки о людях, кнопка встаёт над их карточкой.
// @more en: once you scroll down a page, a round button shows up in the bottom right corner. click it and the page glides back to the top. with notes on people turned on, the button sits above their card.
// @tags ru: удобство
// @tags en: handy
// @author: fucksynth
// @version: 1.1
spaceten.css(`
.stp-top { all: unset; position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; box-sizing: border-box; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; font: 18px/1 system-ui, sans-serif; color: #f2f2f2; background: rgba(28, 28, 32, .82); border: 1px solid rgba(255, 255, 255, .14); box-shadow: 0 6px 20px rgba(0, 0, 0, .25); backdrop-filter: blur(6px); cursor: pointer; opacity: 0; visibility: hidden; transition: opacity .2s, visibility .2s, bottom .2s; }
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
btn.addEventListener("click", () => {
  scroller().scrollTo({ top: 0, behavior: "smooth" });
  btn.blur();
});

const place = () => {
  if (!document.body) return;
  if (!btn.isConnected) document.body.append(btn);
  const on = scroller().scrollTop > 1000;
  if (btn.classList.contains("on") !== on) btn.classList.toggle("on", on);
  const t = window.__sttr === "ru" ? "наверх" : "to the top";
  if (btn.title !== t) {
    btn.title = t;
    btn.setAttribute("aria-label", t);
  }
  // the notes card lives in the same corner, stand on top of it
  const card = document.querySelector(".stp-notes");
  const b = (card?.isConnected && card.offsetHeight ? 16 + card.offsetHeight + 10 : 16) + "px";
  if (btn.style.bottom !== b) btn.style.bottom = b;
};
spaceten.on(window, "scroll", place, { passive: true });
spaceten.on(window, "resize", place);
// the notes card comes and goes and opens up without any scrolling
const tick = setInterval(place, 400);
place();
spaceten.undo(() => {
  clearInterval(tick);
  btn.remove();
});
