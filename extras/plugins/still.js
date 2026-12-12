// @name ru: без анимаций
// @name en: no animations
// @about ru: гифки на сайте стоят, пока не наведёшь мышь. профили со своим оформлением не трогает
// @about en: gifs on the site stand still until you point at them. profiles with a custom look stay as they are
// @more ru: гифки стоят на месте, пока не наведёшь мышь, а анимации интерфейса выключены. профили со своим оформлением не трогает.
// @more en: gifs stay still until you point at them, and the interface animations are off. profiles with their own look stay as they are.
// @tags ru: вид, чтение
// @tags en: look, reading
// @author: fucksynth
// @version: 1.2
spaceten.css(`
*, ::before, ::after { animation-duration: .001s !important; animation-iteration-count: 1 !important; transition-duration: .001s !important; }
canvas.stp-still { pointer-events: none; position: absolute; }`);
const on = new Map();
let live = true;
const thaw = img => {
  on.get(img)?.();
  on.delete(img);
};
const freeze = img => {
  if (!img.naturalWidth || on.has(img) || img.width < 12) return;
  const c = document.createElement("canvas");
  c.className = "stp-still";
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext("2d").drawImage(img, 0, 0);
  // the picture keeps its place, we just lay a still frame over it
  // measured against where the canvas really lands, so tables and odd parents don't throw it off
  const put = () => {
    c.style.cssText = "left:0;top:0";
    const a = img.getBoundingClientRect(), b = c.getBoundingClientRect(), s = getComputedStyle(img);
    // round avatars stay round
    c.style.cssText = `left:${a.left - b.left}px;top:${a.top - b.top}px;width:${a.width}px;height:${a.height}px;object-fit:${s.objectFit};object-position:${s.objectPosition};border-radius:${s.borderRadius}`;
  };
  img.after(c);
  put();
  const was = img.style.opacity;
  img.style.opacity = "0";
  const size = new ResizeObserver(put);
  size.observe(img);
  const show = e => {
    const over = e.type === "pointerenter";
    img.style.opacity = over ? was : "0";
    c.style.visibility = over ? "hidden" : "";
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
// only real gifs. the address doesn't say, so peek at the headers, once per address
const seen = new Map();
const isGif = src => {
  if (/\.gif(\?|$)/i.test(src)) return true;
  if (!seen.has(src)) seen.set(src, fetch(src, { credentials: "same-origin", cache: "force-cache" }).then(r => {
    r.body?.cancel();
    return /image\/gif/.test(r.headers.get("content-type") ?? "");
  }).catch(() => false));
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
  // site icons and such say what they are, no need to ask
  if (!src.startsWith(location.origin + "/") || /\.(png|jpe?g|webp|svg|ico|avif)(\?|$)/i.test(src)) return;
  if (await isGif(src) && live && img.isConnected && (img.currentSrc || img.src) === src) freeze(img);
};
const check = img => { gif(img).catch(() => {}); };
spaceten.each("img", check);
// load doesn't bubble, so catch it on the way down. covers late loads and swapped src
spaceten.on(document, "load", e => { if (e.target instanceof HTMLImageElement) check(e.target); }, true);
const sweep = setInterval(() => on.forEach((f, img) => img.isConnected || thaw(img)), 5000);
spaceten.undo(() => {
  live = false;
  clearInterval(sweep);
  on.forEach(f => f());
  on.clear();
});
