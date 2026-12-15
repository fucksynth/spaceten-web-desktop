// @name ru: крупный текст
// @name en: big text
// @about ru: сообщения, записи и комментарии читаются издалека
// @about en: messages, posts and comments you can read from across the room
// @more ru: увеличивает шрифт в чате, записях блога, бюллетенях, комментариях и блоке «о себе». удобно на большом мониторе или если глаза устали.
// @more en: makes the text bigger in chats, blog entries, bulletins, comments and blurbs. handy on a big screen or when your eyes are tired.
// @tags ru: чтение, вид
// @tags en: reading, look
// @author: fucksynth
// @version: 1.3
const CSS_TEXT = `
.legacy-messenger .bubble-text, .legacy-messenger .new-message textarea, .st-body, .blog-entry-text, .blurb-content, .st-layout-text { font-size: 16px !important; line-height: 1.5 !important; }
.legacy-messenger .chat-display-name { font-size: 14px !important; }
/* the app's own pages. previews in a list too, but not the one-liners under people's names */
.rf-body { font-size: 17px !important; }
.rf-ctext, .rf-cut:not(.one) { font-size: 16px !important; line-height: 1.5 !important; }
.rf-wbox .rf-in { font-size: 16px !important; line-height: 1.3 !important; }
/* its chat. the name keeps its line height, the face next to it is placed by that */
#stx .stx-b { font-size: 16px; line-height: 1.5; }
#stx .stx-q { font-size: 13px; }
#stx .stx-m .who { font-size: 14px; line-height: 18px; }
#stx .stx-compose textarea { font-size: 16px; }
/* the phone starts bigger, so it goes further */
#stm-chat .m .b { font-size: 18px !important; }
#stm-chat .m .q { font-size: 15.5px !important; }
#stm-chat .in-row textarea { font-size: 17px !important; }
#stm-entry .body { font-size: 19px !important; }
#stm-entry .body.rich :is(h3, h4) { font-size: 21px !important; }
#stm-entry .body.rich :is(code, pre) { font-size: 16px !important; }
#stm-entry .c .txt, #stm-scr .fld div, #stm-scr .wc .s div, #stm-scr .pf .line, .stm-feed .post .tx { font-size: 17.5px !important; }`;
spaceten.css(CSS_TEXT);

// profiles and posts with a theme sit in an open shadow root, page css doesn't get in there
let live = true;
let sheet = null;
const hosts = new Set();
spaceten.each(".st-layout-boundary, .rf-stage, .rf-themed", host => {
  // the root comes a moment later. anyone can put that class in a post though, and there it never comes
  let tries = 40;
  const wait = () => {
    if (!live) return;
    const root = host.shadowRoot;
    if (root) {
      if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(CSS_TEXT); }
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      // drop hosts from pages you already left so they don't pile up
      hosts.forEach(h => h.isConnected || hosts.delete(h));
      hosts.add(host);
    } else if (host.isConnected && tries--) setTimeout(wait, 50);
  };
  wait();
});
spaceten.undo(() => {
  live = false;
  hosts.forEach(h => { if (h.shadowRoot) h.shadowRoot.adoptedStyleSheets = h.shadowRoot.adoptedStyleSheets.filter(x => x !== sheet); });
  hosts.clear();
  // a page that's off the screen right now still holds the sheet and may come back, so leave it nothing to say
  sheet?.replaceSync("");
});
