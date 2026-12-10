// @name ru: крупный текст
// @name en: big text
// @about ru: сообщения, записи и комментарии читаются издалека
// @about en: messages, posts and comments you can read from across the room
// @more ru: увеличивает шрифт в чате, записях блога, бюллетенях, комментариях и блоке «о себе». удобно на большом мониторе или если глаза устали.
// @more en: makes the text bigger in chats, blog entries, bulletins, comments and blurbs. handy on a big screen or when your eyes are tired.
// @tags ru: чтение, вид
// @tags en: reading, look
// @author: fucksynth
// @version: 1.1
spaceten.css(`
.legacy-messenger .bubble-text, .legacy-messenger .new-message textarea, .st-body, .blog-entry-text, .blurb-content, .st-layout-text { font-size: 16px !important; line-height: 1.5 !important; }
.legacy-messenger .chat-display-name { font-size: 14px !important; }`);
