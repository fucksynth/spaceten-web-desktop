// @name ru: лёгкие страницы
// @name en: lite pages
// @about ru: картинки и плееры за экраном не грузятся, тяжёлые блоки не рисуются, а лента докручивается сама
// @about en: pictures and players off screen don't load, heavy blocks aren't drawn, and the feed keeps going by itself
// @more ru: разгружает длинные страницы. картинки и встроенные плееры далеко за экраном получают ленивую загрузку, а посты и комментарии, до которых ещё далеко, браузер не рисует, пока не докрутишь. плюс бесконечная лента: у низа страницы он сам жмёт «показать ещё», и лента едет дальше без кликов. на другую страницу сам не уводит, окна и формы не трогает, чат тоже.
// @more en: takes weight off long pages. pictures and embedded players far below the screen get lazy loading, and posts and comments that are still far away aren't drawn until you scroll to them. plus an endless feed: near the bottom it hits "show more" for you, so the feed keeps going without clicks. it never takes you to another page and leaves dialogs, forms and chats alone.
// @tags ru: скорость, чтение
// @tags en: speed, reading
// @author: Dekavan
// @version: 1.1
let live = true;

// what's far off screen loads later, what's close loads right away
const seen = new Set();
// chats (the site's and the app's own) and open dialogs keep their own loading
const OFF = ".legacy-messenger, #stx, dialog, [role=dialog], form";
const lazy = el => {
  if (!live) return;
  if (el.localName === "img") {
    el.loading = "lazy";
    el.decoding = "async";
    el.setAttribute("fetchpriority", "low");
  } else if (el.localName === "iframe") {
    el.loading = "lazy";
  }
};
const near = el => {
  if (el.localName === "img") {
    el.loading = "eager";
    el.removeAttribute("fetchpriority");
  } else if (el.localName === "iframe") {
    el.loading = "eager";
  }
};
const media = new IntersectionObserver(list => {
  for (const e of list) e.isIntersecting ? near(e.target) : lazy(e.target);
}, { rootMargin: "800px 0px" });
spaceten.each("img, iframe", el => {
  if (el.closest(OFF)) return;
  seen.add(el);
  media.observe(el);
});

// posts and comments still far down aren't laid out until you get close.
// content-visibility does the skipping, contain-intrinsic-size keeps the scrollbar from jumping
spaceten.css(`.stp-lite-far { content-visibility: auto; contain-intrinsic-size: auto 300px; }`);
const heavy = new Set();
const blocks = new IntersectionObserver(list => {
  for (const e of list) e.target.classList.toggle("stp-lite-far", !e.isIntersecting);
}, { rootMargin: "1200px 0px" });
spaceten.each(".st-comment-main, .blog-entry-text, .st-entry", el => {
  // the chat has its own scrolling and jumping heights, leave it be
  if (el.closest(OFF)) return;
  heavy.add(el);
  blocks.observe(el);
});

// the site reuses and drops elements as you move around, so let go of the gone ones now and then
const sweep = setInterval(() => {
  seen.forEach(el => el.isConnected || (media.unobserve(el), seen.delete(el)));
  heavy.forEach(el => el.isConnected || (blocks.unobserve(el), heavy.delete(el)));
}, 15000);

// the feed keeps going: near the bottom, click the site's own "next" for you
const NEXT = /^(show more|показать ещё|показать еще|load more|загрузить ещё|загрузить еще)$/i;
// a link only counts when it stays on this page: no address, or just a #
const stays = el => el.localName !== "a" || !el.getAttribute("href") || el.getAttribute("href").startsWith("#");
const scroller = () => document.scrollingElement || document.documentElement;
const bottom = () => scroller().scrollHeight - scroller().scrollTop - innerHeight < 700;
// the site is busy building the next page, a click now would be lost
const busy = () => !!document.querySelector(".st-route-pending, main[aria-busy='true']");
const more = () => {
  // the site's own label. only things you can actually see, never inside a form, a dialog or a chat
  for (const el of document.querySelectorAll("a, button")) {
    if (el.disabled || el.getAttribute("aria-disabled") === "true") continue;
    if (el.closest(OFF) || !stays(el)) continue;
    if (!el.offsetParent && getComputedStyle(el).position !== "fixed") continue;
    const t = (el.textContent || "").trim(), l = (el.getAttribute("aria-label") || "").trim();
    if (NEXT.test(t) || NEXT.test(l)) return el;
  }
  return null;
};
let running = false, stalled = false, checked = 0;
function tick() {
  if (!live || running || stalled || !bottom() || busy()) return;
  // scrolling fires a lot, no point in hunting for the button on every event
  const now = performance.now();
  if (now - checked < 500) return;
  checked = now;
  const b = more();
  if (!b) return;
  running = true;
  let t0 = now, changed = false, done = false;
  const fin = () => {
    if (done) return;
    done = true;
    mo.disconnect();
    clearTimeout(to);
    running = false;
    // nothing moved at all: not a feed, or the very last page. stop trying until the page changes
    if (!changed) stalled = true;
  };
  const mo = new MutationObserver(() => {
    if (performance.now() - t0 < 300) return;
    changed = true;
    if (!busy()) fin();
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });
  const to = setTimeout(fin, 6000);
  b.click();
}
spaceten.on(window, "scroll", () => { if (bottom()) tick(); }, { passive: true });
// a real page change means a fresh feed to follow
spaceten.on(window, "popstate", () => { stalled = false; });
let where = location.pathname;
const watch = setInterval(() => {
  if (location.pathname === where) return;
  where = location.pathname;
  stalled = false;
}, 1000);

spaceten.undo(() => {
  live = false;
  clearInterval(sweep);
  clearInterval(watch);
  media.disconnect();
  blocks.disconnect();
  seen.forEach(el => { if (el.isConnected) near(el); });
  heavy.forEach(el => el.classList.remove("stp-lite-far"));
  seen.clear();
  heavy.clear();
});
