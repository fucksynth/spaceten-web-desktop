// @name ru: без анимаций
// @name en: no animations
// @about ru: гифки на сайте стоят, пока не наведёшь мышь. профили со своим оформлением не трогает
// @about en: gifs on the site stand still until you point at them. profiles with a custom look stay as they are
// @more ru: гифки стоят на месте, пока не наведёшь мышь, а анимации интерфейса выключены. профили со своим оформлением не трогает.
// @more en: gifs stay still until you point at them, and the interface animations are off. profiles with their own look stay as they are.
// @tags ru: вид, чтение
// @tags en: look, reading
// @author: fucksynth
// @version: 1.3
// a profile with its own look keeps everything, its animations too
const OWN = ".st-custom-theme", REST = `:not(${OWN}, ${OWN} *)`;
// animations take no time at all, or their first frame would blink. transitions keep a blink of it, the site may wait for their end
const CSS_TEXT = `
${REST}, ${REST}::before, ${REST}::after { animation-duration: 0s !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; transition-duration: .001s !important; transition-delay: 0s !important; }
canvas.stp-still { pointer-events: none; position: absolute; }`;
spaceten.css(CSS_TEXT);
// page changes fade through parts of their own, * doesn't reach them
spaceten.css(`::view-transition-group(*), ::view-transition-image-pair(*), ::view-transition-old(*), ::view-transition-new(*) { animation-duration: 0s !important; animation-delay: 0s !important; }`);
let live = true;
// our pages and the app move things from js, css can't stop those. they still end and tell about it, just right away
const proto = Element.prototype, animate = proto.animate;
const instant = function (frames, o) {
  return animate.call(this, frames, live ? { ...(typeof o === "object" ? o : {}), duration: 0, delay: 0, endDelay: 0, iterations: 1 } : o);
};
if (animate) proto.animate = instant;

const on = new Map();
const thaw = img => {
  on.get(img)?.();
  on.delete(img);
};
const freeze = img => {
  if (!img.naturalWidth || on.has(img) || img.width < 12) return;
  const c = document.createElement("canvas"), k = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
  c.className = "stp-still";
  // a huge gif doesn't need a huge still frame
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  let over = false;
  // the picture keeps its place, we just lay a still frame over it.
  // the frame has no left or top, so it moves along when something above grows. we only add how far off it landed
  const put = () => {
    // gone from the page, the frame goes too
    if (!img.isConnected) {
      checked.delete(img);
      return thaw(img);
    }
    const a = img.getBoundingClientRect(), s = getComputedStyle(img);
    // round avatars stay round, frames around pictures stay too
    c.style.cssText = `box-sizing:border-box;margin:0;max-width:none;max-height:none;width:${a.width}px;height:${a.height}px;padding:${s.padding};border:${s.border};object-fit:${s.objectFit};object-position:${s.objectPosition};border-radius:${s.borderRadius};visibility:${over ? "hidden" : "inherit"}`;
    const b = c.getBoundingClientRect();
    c.style.transform = `translate(${a.left - b.left}px,${a.top - b.top}px)`;
  };
  img.after(c);
  put();
  const was = img.style.opacity;
  img.style.opacity = "0";
  // it also speaks up when the picture leaves the page
  const size = new ResizeObserver(put);
  size.observe(img);
  const show = e => {
    over = e.type === "pointerenter";
    img.style.opacity = over ? was : "0";
    c.style.visibility = over ? "hidden" : "inherit";
  };
  img.addEventListener("pointerenter", show);
  img.addEventListener("pointerleave", show);
  on.set(img, () => {
    size.disconnect();
    img.removeEventListener("pointerenter", show);
    img.removeEventListener("pointerleave", show);
    img.style.opacity = was;
    c.remove();
  });
};
// only real gifs. the address doesn't always say, so peek at the headers, once per address
const seen = new Map();
const GIF = /^data:image\/gif|\.gif(\?|$)/i;
const isGif = src => {
  if (seen.size > 1000) seen.clear();
  if (!seen.has(src)) seen.set(src, fetch(src, { credentials: "same-origin", cache: "force-cache" }).then(r => {
    r.body?.cancel();
    return /image\/gif/.test(r.headers.get("content-type") ?? "");
    // no luck with the network isn't an answer, ask again next time
  }).catch(() => { seen.delete(src); return false; }));
  return seen.get(src);
};
// which address each picture was last checked with. the site reuses img tags and just swaps src
const checked = new WeakMap();
const gif = async img => {
  // not loaded yet: the load listener below picks it up
  if (!img.complete) return;
  const src = img.currentSrc || img.src;
  if (checked.get(img) === src) return;
  checked.set(img, src);
  // a new picture in an old tag, the old still frame has to go
  thaw(img);
  if (img.closest(OWN)) return;
  // site icons and such say what they are, no need to ask. pictures from other places won't answer, there only the address counts
  if (!GIF.test(src) && (!src.startsWith(location.origin + "/") || /\.(png|jpe?g|webp|svg|ico|avif)(\?|$)/i.test(src) || !await isGif(src))) return;
  if (live && img.isConnected && (img.currentSrc || img.src) === src) freeze(img);
};
const check = img => { gif(img).catch(() => {}); };
const loaded = e => { if (e.target instanceof HTMLImageElement) check(e.target); };
spaceten.each("img", check);
// load doesn't bubble, so catch it on the way down. covers late loads and swapped src
spaceten.on(document, "load", loaded, true);

// on our pages every profile sits in a shadow root, the plain ones too. those get the same treatment
const rooms = new Set();
let sheet = null;
const added = new MutationObserver(list => {
  for (const r of list) for (const n of r.addedNodes) {
    if (n.nodeType !== 1) continue;
    if (n.localName === "img") check(n);
    else n.querySelectorAll("img").forEach(check);
  }
});
const leave = r => {
  r.removeEventListener("load", loaded, true);
  r.adoptedStyleSheets = r.adoptedStyleSheets.filter(x => x !== sheet);
  rooms.delete(r);
};
spaceten.each(".rf-stage", host => {
  rooms.forEach(r => r.host.isConnected || leave(r));
  const r = host.shadowRoot;
  if (!r || r.querySelector(OWN)) return;
  if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(CSS_TEXT); }
  r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet];
  r.addEventListener("load", loaded, true);
  added.observe(r, { childList: true, subtree: true });
  rooms.add(r);
  r.querySelectorAll("img").forEach(check);
});
spaceten.undo(() => {
  live = false;
  // someone may have wrapped it after us, then ours stays and just passes things through
  if (proto.animate === instant) proto.animate = animate;
  added.disconnect();
  rooms.forEach(leave);
  on.forEach(f => f());
  on.clear();
  seen.clear();
});
