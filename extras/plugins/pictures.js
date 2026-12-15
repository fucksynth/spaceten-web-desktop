// @name ru: картинки крупно
// @name en: big pictures
// @about ru: жмёшь на картинку, и она открывается на весь экран. ещё раз или esc, и закрылась
// @about en: click a picture to see it full screen. click again or hit esc to close
// @more ru: клик по картинке в посте или комменте открывает её на весь экран. клик ещё раз или esc закрывает. картинки внутри кнопок и ссылок на другие страницы не трогает.
// @more en: click a picture in a post or comment to see it full screen. click again or press esc to close. pictures inside buttons and links to other pages are left alone.
// @tags ru: картинки
// @tags en: pictures
// @author: fucksynth
// @version: 1.3
// the app has a viewer of its own: fades in, esc, a download button. the same one everywhere beats two that look different
const VIEW = "body > .stq-view";
let open = null;
const close = () => {
  if (open?.isConnected) open.click();
  open = null;
};

spaceten.on(document, "click", e => {
  if (e.button || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
  const path = e.composedPath(), pic = path[0], view = window.__st?.view;
  // a click on the open picture closes it, that's the viewer's job
  if (!view || !(pic instanceof HTMLImageElement) || pic.closest(VIEW)) return;
  // currentSrc is the one actually shown when the site uses srcset
  const src = pic.currentSrc || pic.src;
  if (!src.startsWith(location.origin + "/api/v1/media/")) return;
  // stickers in a chat open their pack
  if (pic.closest("#stm-chat .m.stk, #stx .stx-stk, .bubble.st-sticker")) return;
  // pictures inside links and buttons already do something, don't get in the way.
  // except a link that just opens this same picture in a new window, that's what we replace
  const busy = path.filter(x => x instanceof Element && x.matches("a, button, label, [role=button]"));
  if (busy.length > 1 || busy[0] && !(busy[0] instanceof HTMLAnchorElement && (busy[0].href === pic.src || busy[0].href === src))) return;
  if (pic.naturalWidth <= pic.clientWidth && pic.clientWidth < 60) return;
  e.preventDefault();
  e.stopPropagation();
  view(src);
  // the one before may still be fading out, ours is the last
  open = [...document.querySelectorAll(VIEW)].at(-1) ?? null;
}, true);
// back/forward moves the page under the viewer, don't leave it hanging there
spaceten.on(window, "popstate", close);
spaceten.undo(close);
