// @name ru: картинки крупно
// @name en: big pictures
// @about ru: жмёшь на картинку, и она открывается на весь экран. ещё раз или esc, и закрылась
// @about en: click a picture to see it full screen. click again or hit esc to close
// @more ru: клик по картинке в посте или комменте открывает её на весь экран. клик ещё раз или esc закрывает. картинки внутри кнопок и ссылок на другие страницы не трогает.
// @more en: click a picture in a post or comment to see it full screen. click again or press esc to close. pictures inside buttons and links to other pages are left alone.
// @tags ru: картинки
// @tags en: pictures
// @author: fucksynth
// @version: 1.2
const box = document.createElement("div"), img = document.createElement("img");
box.append(img);
box.className = "stp-pictures";
spaceten.css(`
.stp-pictures { position: fixed; inset: 0; z-index: 99999; display: grid; place-items: center; background: rgba(0, 0, 0, .86); cursor: zoom-out; }
.stp-pictures img { max-width: 96vw; max-height: 96vh; object-fit: contain; }`);
// drop the src too, so the old picture doesn't flash before the next one loads
const close = () => { box.remove(); img.removeAttribute("src"); };
const media = src => { try { return new URL(src).pathname.startsWith("/api/v1/media/"); } catch { return false; } };

spaceten.on(document, "click", e => {
  if (box.isConnected) return close();
  if (e.button || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
  const path = e.composedPath(), pic = path[0];
  // currentSrc is the one actually shown when the site uses srcset
  const src = pic instanceof HTMLImageElement && (pic.currentSrc || pic.src);
  if (!src || !media(src)) return;
  // pictures inside links and buttons already do something, don't get in the way.
  // except a link that just opens this same picture in a new window, that's what we replace
  const busy = path.filter(x => x instanceof Element && x.matches("a, button, label, [role=button]"));
  if (busy.length > 1 || busy[0] && !(busy[0] instanceof HTMLAnchorElement && (busy[0].href === pic.src || busy[0].href === src))) return;
  if (pic.naturalWidth <= pic.clientWidth && pic.clientWidth < 60) return;
  img.src = src;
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
// back/forward moves the page under the viewer, don't leave it hanging there
spaceten.on(window, "popstate", close);
spaceten.undo(close);
