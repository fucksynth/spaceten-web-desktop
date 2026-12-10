// @name ru: без анимаций
// @name en: no animations
// @about ru: гифки на сайте стоят, пока не наведёшь мышь. профили со своим оформлением не трогает
// @about en: gifs on the site stand still until you point at them. profiles with a custom look stay as they are
// @more ru: гифки стоят на месте, пока не наведёшь мышь, а анимации интерфейса выключены. профили со своим оформлением не трогает.
// @more en: gifs stay still until you point at them, and the interface animations are off. profiles with their own look stay as they are.
// @tags ru: вид, чтение
// @tags en: look, reading
// @author: fucksynth
// @version: 1.1
spaceten.css(`
*, ::before, ::after { animation-duration: .001s !important; animation-iteration-count: 1 !important; transition-duration: .001s !important; }
canvas.stp-still { pointer-events: none; position: absolute; }`);
const on = new Map();
let live = true;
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
    const a = img.getBoundingClientRect(), b = c.getBoundingClientRect();
    c.style.cssText = `left:${a.left - b.left}px;top:${a.top - b.top}px;width:${a.width}px;height:${a.height}px;object-fit:${getComputedStyle(img).objectFit}`;
  };
  img.after(c);
  put();
  img.style.opacity = "0";
  const size = new ResizeObserver(put);
  size.observe(img);
  const show = e => {
    const over = e.type === "pointerenter";
    img.style.opacity = over ? "" : "0";
    c.style.visibility = over ? "hidden" : "";
  };
  img.addEventListener("pointerenter", show);
  img.addEventListener("pointerleave", show);
  on.set(img, () => {
    size.disconnect();
    img.removeEventListener("pointerenter", show);
    img.removeEventListener("pointerleave", show);
    img.style.opacity = "";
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
const gif = async img => {
  // site icons and such say what they are, no need to ask
  if (!img.src.startsWith(location.origin + "/") || /\.(png|jpe?g|webp|svg|ico|avif)(\?|$)/i.test(img.src)) return;
  if (!img.complete) await new Promise(r => {
    img.addEventListener("load", r, { once: true });
    img.addEventListener("error", r, { once: true });
  });
  const src = img.src;
  if (await isGif(src) && live && img.isConnected && img.src === src) freeze(img);
};
spaceten.each("img", img => { gif(img).catch(() => {}); });
const sweep = setInterval(() => on.forEach((f, img) => img.isConnected || (f(), on.delete(img))), 5000);
spaceten.undo(() => {
  live = false;
  clearInterval(sweep);
  on.forEach(f => f());
});
