// @name ru: без анимаций
// @name en: no animations
// @about ru: гифки на сайте стоят, пока не наведёшь мышь. профили со своим оформлением не трогает
// @about en: gifs on the site stand still until you point at them. profiles with a custom look stay as they are
// @more ru: гифки стоят на месте, пока не наведёшь мышь, а анимации интерфейса выключены. профили со своим оформлением не трогает.
// @more en: gifs stay still until you point at them, and the interface animations are off. profiles with their own look stay as they are.
// @tags ru: вид, чтение
// @tags en: look, reading
// @author: fucksynth
// @version: 1.0
spaceten.css(`
*, ::before, ::after { animation-duration: .001s !important; animation-iteration-count: 1 !important; transition-duration: .001s !important; }
canvas.stp-still { pointer-events: none; position: absolute; }`);
const on = new Map();
const freeze = img => {
  if (!img.naturalWidth || on.has(img) || img.width < 12) return;
  const c = document.createElement("canvas");
  c.className = "stp-still";
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext("2d").drawImage(img, 0, 0);
  // the picture keeps its place, we just lay a still frame over it
  const put = () => {
    c.style.cssText = `left:${img.offsetLeft}px;top:${img.offsetTop}px;width:${img.offsetWidth}px;height:${img.offsetHeight}px;object-fit:${getComputedStyle(img).objectFit}`;
  };
  put();
  img.after(c);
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
// only real gifs. the address doesn't say, so peek at the first bytes
const gif = async img => {
  if (!img.src.startsWith(location.origin)) return;
  if (!img.complete) await new Promise(r => img.addEventListener("load", r, { once: true }));
  const r = await fetch(img.src, { credentials: "same-origin", cache: "force-cache" });
  if (/image\/gif/.test(r.headers.get("content-type") ?? "") && img.isConnected) freeze(img);
  r.body?.cancel();
};
spaceten.each("img", img => gif(img).catch(() => {}));
const sweep = setInterval(() => on.forEach((f, img) => img.isConnected || (f(), on.delete(img))), 5000);
spaceten.undo(() => {
  clearInterval(sweep);
  on.forEach(f => f());
});
