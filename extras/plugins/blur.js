// @name ru: размытые картинки
// @name en: blurred pictures
// @about ru: чужие картинки в ленте, записях и чатах сначала размыты, нажал — открылась
// @about en: other people's pictures in the feed, posts and chats start blurred, tap to see one
// @more ru: картинки в ленте, записях, комментариях и сообщениях показываются размытыми. нажал на картинку — она проявляется, второе нажатие уже работает как обычно. аватарки и иконки не трогает. удобно в транспорте и на работе.
// @more en: pictures in the feed, posts, comments and messages show up blurred. tap one and it clears, the next tap works as usual. avatars and icons are left alone. handy on the bus and at work.
// @tags ru: картинки, вид
// @tags en: pictures, look
// @author: fucksynth
// @version: 1.1
const SEL = [".chat-media img", ".stm-feed .pic", "#stm-entry .pics img", "#stm-entry .body img", "#stm-chat .m:not(.stk) .pics img", "#stx .stx-m:not(.stx-stk) .stx-media img", ".blog-entry-box img:not(.icon-small)", ".legacy-forum-topic img:not(.icon-small)", ".bulletin-body img", ".bubble img:not(.reaction-avatar img)"].join(",");
spaceten.css(`
:is(${SEL}):not(.stp-seen) { filter: blur(22px) saturate(.6); transform: scale(1.02); transition: filter .35s ease, transform .35s ease; cursor: pointer; }
:is(${SEL}).stp-seen { filter: none; transform: none; transition: filter .35s ease, transform .35s ease; }`);
// the first tap only reveals: it must not open the post or the picture underneath
spaceten.on(document, "click", e => {
  const img = e.target.closest?.(SEL);
  if (!img || img.classList.contains("stp-seen")) return;
  e.preventDefault();
  e.stopPropagation();
  img.classList.add("stp-seen");
}, true);
spaceten.undo(() => document.querySelectorAll(".stp-seen").forEach(i => i.classList.remove("stp-seen")));
