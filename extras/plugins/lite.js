// @name ru: лёгкие страницы
// @name en: lite pages
// @about ru: картинки и плееры за экраном не грузятся, тяжёлые блоки не рисуются, а лента докручивается сама
// @about en: pictures and players off screen don't load, heavy blocks aren't drawn, and the feed keeps going by itself
// @more ru: разгружает длинные страницы. картинки и встроенные плееры далеко за экраном получают ленивую загрузку, а посты и комментарии, до которых ещё далеко, браузер не рисует, пока не докрутишь. плюс бесконечная лента: у низа страницы он сам жмёт «показать ещё», и лента едет дальше без кликов. на другую страницу сам не уводит, окна и формы не трогает, чат тоже.
// @more en: takes weight off long pages. pictures and embedded players far below the screen get lazy loading, and posts and comments that are still far away aren't drawn until you scroll to them. plus an endless feed: near the bottom it hits "show more" for you, so the feed keeps going without clicks. it never takes you to another page and leaves dialogs, forms and chats alone.
// @tags ru: скорость, чтение
// @tags en: speed, reading
// @author: Dekavan
// @version: 1.2
// @for: original
let live = true;

// chats (the site's, the app's own, the phone's) and open dialogs keep their own loading
const OFF = ".legacy-messenger, #stx, #stm-chat, dialog, [role=dialog], form";

// the browser waits with lazy ones by itself, but the mark comes too late for something that already started.
// so what turns out to be far below starts over: the request is dropped and goes out again when you get close
const held = new Set();
let fresh = false;
const media = new IntersectionObserver(list => {
  for (const { target: el, isIntersecting, boundingClientRect: r } of list) {
    // one look is enough, from here on the browser knows what to do
    media.unobserve(el);
    // no box at all means hidden, and a hidden lazy one would never load
    if (isIntersecting || !el.isConnected || !el.getClientRects().length) continue;
    if (el.localName === "img") {
      if (el.complete) continue;
      el.loading = "lazy";
      el.decoding = "async";
      const src = el.getAttribute("src");
      if (src) el.setAttribute("src", src);
      if (held.size > 200) held.forEach(x => (!x.isConnected || x.complete) && held.delete(x));
      held.add(el);
    } else if (r.width > 2) {
      // a frame only listens to the mark when it's put in, so put it back where it was. 1x1 is background music, it stays
      el.loading = "lazy";
      el.parentNode.insertBefore(el, el.nextSibling);
    }
  }
}, { rootMargin: "800px 0px", scrollMargin: "800px 0px" });
spaceten.each("img, iframe", el => {
  if (el.loading === "lazy" || el.closest(OFF)) return;
  // a player that was here before the plugin may be playing already, don't restart it
  if (el.localName === "iframe" && !fresh) return;
  media.observe(el);
});
fresh = true;

// posts and comments still far down aren't laid out until you get close.
// content-visibility does the skipping. the size is always on, so the browser remembers how tall a block was and nothing jumps
spaceten.css(`.stp-lite { contain-intrinsic-size: auto 300px; } .stp-lite-far { content-visibility: auto; }`);
const heavy = new Set();
let most = 300;
// scrollMargin: our pages scroll in a box of their own, the plain margin doesn't reach into it
const blocks = new IntersectionObserver(list => {
  for (const e of list) {
    e.target.classList.add("stp-lite");
    e.target.classList.toggle("stp-lite-far", !e.isIntersecting);
  }
}, { rootMargin: "1200px 0px", scrollMargin: "1200px 0px" });
spaceten.each(".st-comment-main, .blog-entry-text, .st-entry, .rf-post, .rf-topic, .rf-thread", el => {
  // the chat has its own scrolling and jumping heights, leave it be
  if (el.closest(OFF)) return;
  // pages come and go, let go of the blocks that left with them
  if (heavy.size > most) {
    heavy.forEach(x => x.isConnected || (blocks.unobserve(x), heavy.delete(x)));
    most = Math.max(300, heavy.size * 2);
  }
  heavy.add(el);
  el.classList.add("stp-lite");
  blocks.observe(el);
});

// the feed keeps going: near the bottom, click "show more" for you. our own feeds do it by themselves, their comments don't
const NEXT = /^(show more|показать ещё|показать еще|load more|загрузить ещё|загрузить еще|more comments|ещё комментарии)$/i;
// a link only counts when it stays on this page: no address, or just a #
const stays = el => el.localName !== "a" || !el.getAttribute("href") || el.getAttribute("href").startsWith("#");
const bottom = s => s.scrollHeight - s.scrollTop - s.clientHeight < 700;
// the site is busy building the next page, a click now would be lost
const busy = () => !!document.querySelector(".st-route-pending, main[aria-busy='true']");
// s is what scrolls: the document, our page's box, or a profile inside its own root
const more = s => {
  const rooms = s === document.scrollingElement ? [document, ...[...document.querySelectorAll(".st-layout-boundary")].map(h => h.shadowRoot).filter(Boolean)] : [s];
  for (const room of rooms) for (const el of room.querySelectorAll("a, button")) {
    // the label first, it's the cheap one. then only things you can actually see, never inside a form, a dialog or a chat
    if (!NEXT.test((el.textContent || "").trim()) && !NEXT.test((el.getAttribute("aria-label") || "").trim())) continue;
    if (el.disabled || el.getAttribute("aria-disabled") === "true" || el.closest(OFF) || !stays(el)) continue;
    if (!el.offsetParent && getComputedStyle(el).position !== "fixed") continue;
    return el;
  }
  return null;
};
let stop = null, timer = 0, at = null, dead = null;
function tick(s) {
  if (!live || stop || !s.isConnected || !bottom(s) || busy()) return;
  const height = s.scrollHeight;
  // the last click here brought nothing and the page is still the same: not a feed, or its end
  if (dead && dead.at === location.href && Math.abs(dead.height - height) < 60) return;
  const b = more(s);
  if (!b) return;
  let frame = 0;
  // a spinner is small, new posts are not
  const grew = () => s.scrollHeight > height + 60;
  const fin = () => {
    stop();
    dead = grew() ? null : { at: location.href, height: s.scrollHeight };
    // a short batch can leave you at the bottom, with nothing left to scroll
    if (!dead) poke(s);
  };
  const mo = new MutationObserver(() => {
    frame ||= requestAnimationFrame(() => { frame = 0; if (grew() && !busy()) fin(); });
  });
  const to = setTimeout(fin, 6000);
  stop = () => { mo.disconnect(); cancelAnimationFrame(frame); clearTimeout(to); stop = null; };
  mo.observe(s, { childList: true, subtree: true });
  b.click();
}
// scrolling fires a lot, look a few times a second at most, and once more after it stops
function poke(s) {
  at = s;
  timer ||= setTimeout(() => { timer = 0; tick(at); }, 200);
}
// a scroll inside a box doesn't bubble, so catch it on the way down. chats, menus and code boxes scroll too, they don't count
const scrolled = e => {
  const t = e.target, s = t === document ? document.scrollingElement : t.id === "rf" || t.matches?.("[data-profile-layout-root]") ? t : null;
  if (s) poke(s);
};
const LISTEN = { capture: true, passive: true };
spaceten.on(window, "scroll", scrolled, LISTEN);
// a profile on our pages scrolls inside its shadow root, and that never gets out
const stages = new Set();
spaceten.each(".rf-view > .rf-stage", host => {
  stages.forEach(r => r.host.isConnected || stages.delete(r));
  if (!host.shadowRoot) return;
  stages.add(host.shadowRoot);
  host.shadowRoot.addEventListener("scroll", scrolled, LISTEN);
});

spaceten.undo(() => {
  live = false;
  stop?.();
  clearTimeout(timer);
  media.disconnect();
  blocks.disconnect();
  stages.forEach(r => r.removeEventListener("scroll", scrolled, LISTEN));
  held.forEach(el => { if (el.isConnected) el.loading = "eager"; });
  heavy.forEach(el => el.classList.remove("stp-lite", "stp-lite-far"));
  stages.clear();
  held.clear();
  heavy.clear();
});
