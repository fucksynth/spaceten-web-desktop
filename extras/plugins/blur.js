// @name ru: размытые картинки
// @name en: blurred pictures
// @about ru: чужие картинки в ленте, записях и чатах сначала размыты, нажал — открылась
// @about en: other people's pictures in the feed, posts and chats start blurred, tap to see one
// @more ru: картинки в ленте, записях, комментариях и сообщениях показываются размытыми. нажал на картинку — она проявляется, второе нажатие уже работает как обычно. аватарки и иконки не трогает. удобно в транспорте и на работе.
// @more en: pictures in the feed, posts, comments and messages show up blurred. tap one and it clears, the next tap works as usual. avatars and icons are left alone. handy on the bus and at work.
// @tags ru: картинки, вид
// @tags en: pictures, look
// @author: fucksynth
// @version: 1.2
const SEL = [
  // the site's own pages
  ".chat-media img", ".bubble img", ".blog-entry-box img", ".legacy-forum-topic img", ".bulletin-body img",
  // the phone app
  ".stm-feed .pic", "#stm-entry .pics img", "#stm-entry .body img", "#stm-chat .m:not(.stk, .me) .pics img",
  // the new pages and the new chat. the preview of your own draft isn't in an article, it stays clear
  "#rf .rf-pics img", "#rf article .rf-body img", "#rf .rf-layout > img", "#stx .stx-m:not(.stx-stk, .me) .stx-media img",
].join(",");
// not pictures, not other people's, or stickers
const NOT = ":not(.icon, .icon-small, .st-avatar, .pfp-fallback, .reaction-avatar img, .msg-box.self img, .st-sticker img)";
const PAGE = `:is(${SEL})${NOT}`, INNER = `.st-body img${NOT}`;
// the clip keeps the blur from spilling over the text around.
// the "no motion" plugin lays a still frame over gifs, that one would show everything, and the picture under it is see-through
const look = s => `
${s}:not(.stp-seen) { filter: blur(22px) saturate(.6) !important; opacity: 1 !important; clip-path: inset(0 round 12px); cursor: pointer; }
${s}:not(.stp-seen) + .stp-still { visibility: hidden !important; }
@media (prefers-reduced-motion: no-preference) { ${s} { transition: filter .3s ease-out; } }`;
spaceten.css(look(PAGE));

// what you've opened stays open when the page redraws or shows the same picture somewhere else
const shown = new Set();
const recall = img => { if (shown.has(img.src)) img.classList.add("stp-seen"); };
spaceten.each(PAGE, recall);

// posts with a look of their own sit in an open shadow root, page css doesn't reach in there
const sheet = new CSSStyleSheet(), rooms = new Set();
sheet.replaceSync(look(INNER));
spaceten.each("#rf .rf-themed", host => {
  for (const r of rooms) if (!r.host.isConnected) rooms.delete(r);
  const r = host.shadowRoot;
  if (!r) return;
  r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet];
  rooms.add(r);
  r.querySelectorAll(INNER).forEach(recall);
});

// the first tap only reveals: it must not open the post or the picture underneath.
// on window, so it's ahead of everything on document, other plugins too
const reveal = e => {
  const img = e.composedPath()[0];
  if (!(img instanceof HTMLImageElement) || img.classList.contains("stp-seen")) return;
  if (!img.matches(rooms.has(img.getRootNode()) ? INNER : PAGE)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  shown.add(img.src);
  img.classList.add("stp-seen");
};
spaceten.on(window, "click", reveal, true);
// enter on a picture opens it right away, without a click
spaceten.on(window, "keydown", e => { if (e.key === "Enter" || e.key === " ") reveal(e); }, true);
spaceten.undo(() => {
  for (const r of [document, ...rooms]) r.querySelectorAll(".stp-seen").forEach(i => i.classList.remove("stp-seen"));
  for (const r of rooms) r.adoptedStyleSheets = r.adoptedStyleSheets.filter(x => x !== sheet);
  rooms.clear();
});
