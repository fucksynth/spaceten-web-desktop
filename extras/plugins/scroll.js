// @name ru: прокрутка на месте
// @name en: keep the scroll
// @about ru: вернулся назад, и страница там же, где ты её оставил, а не в самом верху
// @about en: go back and the page is right where you left it, not at the very top
// @more ru: запоминает, докуда ты докрутил каждую страницу, и когда возвращаешься назад или идёшь вперёд, крутит туда же. ждёт до двух секунд, пока страница догрузится. начнёшь крутить сам в это время, и он отстанет.
// @more en: remembers how far down you were on every page, and when you go back or forward, takes you to the same spot. waits up to two seconds for the page to finish loading. start scrolling yourself in that time and it backs off.
// @tags ru: удобство, чтение
// @tags en: handy, reading
// @author: fucksynth
// @version: 1.4
// @for: original
// custom profiles scroll inside their own frame in a shadow root, everything else scrolls the page
const pane = () => {
  const r = document.querySelector(".st-layout-boundary")?.shadowRoot;
  const h = r && [...r.children].find(e => e.tagName === "HTML");
  return h && h.scrollHeight > h.clientHeight + 4 && getComputedStyle(h).overflowY !== "visible" ? h : null;
};
const scroller = () => pane() ?? document.scrollingElement ?? document.documentElement;
// asked every time: a plugin can start before there's a document
const root = () => document.documentElement;
// the phone app opens its own pages over the same address, so those get a spot of their own
const at = () => location.pathname + location.search + "#" + (root()?.getAttribute("data-stm-page") ?? "");
// reforged pages remember their place themselves, and a chat opens on what's new
const ours = () => !!root()?.matches(".rf-on, .stx-on");
// address -> how far down. newest last, the oldest go once there's too many
const spots = new Map();
let job = null;

const note = () => {
  if (ours()) return;
  const k = at();
  // our own scrolling while we put a page back doesn't count
  if (job && job.k === k) return;
  spots.delete(k);
  spots.set(k, scroller().scrollTop);
  if (spots.size > 200) spots.delete(spots.keys().next().value);
};
const stop = (gaveUp = false) => {
  if (!job) return;
  clearInterval(job.t);
  // whatever it ended on is the spot now. unless the page never got there, then keep the old spot for next time
  if (!gaveUp && at() === job.k) {
    spots.delete(job.k);
    spots.set(job.k, scroller().scrollTop);
  }
  job = null;
};
const step = () => {
  if (!job) return;
  if (at() !== job.k) return stop();
  if (performance.now() - job.t0 > 2000) return stop(true);
  const s = scroller(), room = s.scrollHeight - s.clientHeight;
  if (room + 1 < job.y) return void (job.ok = 0);
  if (Math.abs(s.scrollTop - job.y) > 2) {
    s.scrollTop = job.y;
    job.ok = 0;
  // there and it stayed there for a moment, the site isn't going to move it anymore
  } else if (++job.ok >= 6) stop();
};

spaceten.on(window, "scroll", note, { passive: true });
// the inner frame's scrolling doesn't reach window, so listen right in there too
const roots = new Set(), inner = { capture: true, passive: true };
let off = false;
const drop = r => { r.removeEventListener("scroll", note, inner); roots.delete(r); };
const hook = (el, n = 0) => {
  if (off || !el.isConnected) return;
  for (const r of roots) if (!r.host.isConnected) drop(r);
  const r = el.shadowRoot;
  // the box can be there a moment before what's inside it
  if (!r) return void (n < 10 && setTimeout(hook, 100, el, n + 1));
  if (roots.has(r)) return;
  r.addEventListener("scroll", note, inner);
  roots.add(r);
};
spaceten.each(".st-layout-boundary", el => hook(el));
spaceten.undo(() => { off = true; roots.forEach(drop); });
// a page you open anew starts at the top, whatever it was the last time
if (window.navigation) spaceten.on(navigation, "currententrychange", e => { if (e.navigationType === "push") spots.delete(at()); });
spaceten.on(window, "popstate", e => {
  // the app opens pages with a made up popstate, those are new pages and start at the top.
  // a real one is back or forward
  if (!e.isTrusted) return stop();
  stop();
  if (ours()) return;
  // back or forward between anchors on the same page: the browser's jump to the anchor is the point, leave it be
  let id = location.hash.slice(1);
  try { id = decodeURIComponent(id); } catch {}
  if (id && document.getElementById(id)) return;
  const k = at(), y = spots.get(k);
  // a page you left at the very top goes back to the top too, the one before it could've been way down
  if (y === undefined) return;
  job = { k, y, t0: performance.now(), ok: 0, t: setInterval(step, 50) };
  step();
});
// any move of yours wins. a click or a key may be about to leave the page too, and one you never
// scrolled has no spot yet, so grab where it is right now
for (const t of ["wheel", "touchstart", "keydown", "pointerdown"]) spaceten.on(window, t, e => {
  if (!e.isTrusted) return;
  if (job) stop();
  else if (t === "keydown" || t === "pointerdown") note();
}, { capture: true, passive: true });

// the browser's own try at it comes too early for a page that's still loading, so it's ours now
const was = history.scrollRestoration;
history.scrollRestoration = "manual";
spaceten.undo(() => {
  if (job) clearInterval(job.t);
  job = null;
  history.scrollRestoration = was;
});
