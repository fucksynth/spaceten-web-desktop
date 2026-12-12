// @name ru: крупный текст
// @name en: big text
// @about ru: сообщения, записи и комментарии читаются издалека
// @about en: messages, posts and comments you can read from across the room
// @more ru: увеличивает шрифт в чате, записях блога, бюллетенях, комментариях и блоке «о себе». удобно на большом мониторе или если глаза устали.
// @more en: makes the text bigger in chats, blog entries, bulletins, comments and blurbs. handy on a big screen or when your eyes are tired.
// @tags ru: чтение, вид
// @tags en: reading, look
// @author: fucksynth
// @version: 1.2
const CSS_TEXT = `
.legacy-messenger .bubble-text, .legacy-messenger .new-message textarea, .st-body, .blog-entry-text, .blurb-content, .st-layout-text { font-size: 16px !important; line-height: 1.5 !important; }
.legacy-messenger .chat-display-name { font-size: 14px !important; }`;
spaceten.css(CSS_TEXT);

// themed profiles render blurbs and posts in an open shadow root, page css doesn't get in there
let live = true;
let sheet = null;
const hosts = new Set();
spaceten.each(".st-layout-boundary", host => {
  const wait = () => {
    if (!live) return;
    const root = host.shadowRoot;
    if (root) {
      if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(CSS_TEXT); }
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      // drop hosts from pages you already left so they don't pile up
      hosts.forEach(h => h.isConnected || hosts.delete(h));
      hosts.add(host);
    } else if (host.isConnected) setTimeout(wait, 50);
  };
  wait();
});
spaceten.undo(() => {
  live = false;
  hosts.forEach(h => { if (h.shadowRoot) h.shadowRoot.adoptedStyleSheets = h.shadowRoot.adoptedStyleSheets.filter(x => x !== sheet); });
  hosts.clear();
});
