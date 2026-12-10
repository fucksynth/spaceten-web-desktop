// @name ru: картинки крупно
// @name en: big pictures
// @about ru: жмёшь на картинку, и она открывается на весь экран. ещё раз или esc, и закрылась
// @about en: click a picture to see it full screen. click again or hit esc to close
// @more ru: клик по картинке в посте или комменте открывает её на весь экран. клик ещё раз или esc закрывает. картинки внутри ссылок и кнопок не трогает.
// @more en: click a picture in a post or comment to see it full screen. click again or press esc to close. pictures inside links and buttons are left alone.
// @tags ru: картинки
// @tags en: pictures
// @author: fucksynth
// @version: 1.0
const box = document.createElement("div"), img = document.createElement("img");
box.append(img);
box.className = "stp-pictures";
spaceten.css(`
.stp-pictures { position: fixed; inset: 0; z-index: 99999; display: grid; place-items: center; background: rgba(0, 0, 0, .86); cursor: zoom-out; }
.stp-pictures img { max-width: 96vw; max-height: 96vh; object-fit: contain; }`);
const close = () => box.remove();

spaceten.on(document, "click", e => {
  if (box.isConnected) return close();
  if (e.button || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
  // pictures inside links and buttons already do something, don't get in the way
  const pic = e.composedPath()[0];
  if (!(pic instanceof HTMLImageElement) || !pic.src.includes("/api/v1/media/")) return;
  if (e.composedPath().some(x => x instanceof Element && x.matches("a, button, label, [role=button]"))) return;
  if (pic.naturalWidth <= pic.clientWidth && pic.clientWidth < 60) return;
  img.src = pic.src;
  document.body.append(box);
  e.preventDefault();
  e.stopPropagation();
}, true);
spaceten.on(window, "keydown", e => {
  if (e.key === "Escape" && box.isConnected) {
    close();
    e.stopPropagation();
  }
}, true);
spaceten.undo(close);
