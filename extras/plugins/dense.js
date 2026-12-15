// @name ru: плотный чат
// @name en: dense chat
// @about ru: больше сообщений на экране, кнопки видны при наведении
// @about en: more messages on the screen, buttons show up when you hover
// @more ru: сжимает отступы между сообщениями, прячет пустые реакции, а кнопки ответа и закрепа показывает только при наведении.
// @more en: tightens the gaps between messages, hides empty reactions and shows reply and pin buttons only on hover.
// @tags ru: чат, вид
// @tags en: chat, look
// @author: fucksynth
// @version: 1.2
spaceten.css(`
.legacy-messenger .msg-box { margin-top: 2px !important; margin-bottom: 2px !important; }
.legacy-messenger .bubble { padding: 4px 9px !important; }
.legacy-messenger .msg-time { margin-top: 0 !important; margin-bottom: 2px !important; line-height: 1.2 !important; }
.legacy-messenger .msg-reactions:empty { display: none !important; }
/* the desktop app dresses the site's chat up and its rules are stronger, so it takes a few of its own */
main.stc.legacy-messenger article.msg-box { margin: 1px 0 !important; }
main.stc.legacy-messenger article.msg-box[data-stc~=start] { margin-top: 6px !important; }
main.stc.legacy-messenger .bubble:not(.has-chat-media, .st-sticker) { padding: 4px 10px !important; }
main.stc.legacy-messenger .msg-box[data-stc~=end] .msg-time { margin-top: 1px !important; }
/* the app's own chat. its buttons show up on hover anyway. stickers have no bubble to squeeze */
#stx .stx-m[data-g~=s] { margin-top: 5px; }
#stx .stx-m:not(.stx-stk) .stx-b { padding: 4px 10px; }
#stx .stx-m:not(.stx-stk) .stx-media { margin: 0 -6px 4px; }
#stx .stx-m:not(.stx-stk) .stx-b:not(:has(.stx-t)) .stx-media { margin-bottom: 0; }
#stx .stx-m .who { margin-bottom: 1px; }
#stx .stx-m .face { left: 3px; top: 19px; width: 28px; height: 28px; }
#stx .stx-time { margin-top: 1px; line-height: 1.2; }
#stx .stx-day { margin: 8px 0 3px; }
/* and the one on the phone */
#stm-chat .m { margin-top: 1px !important; }
#stm-chat .m.s { margin-top: 5px !important; }
#stm-chat .m:not(.stk) .b { padding: 5px 11px !important; }
#stm-chat .m:not(.stk) .pics { margin: -1px -7px 4px !important; }
#stm-chat .m:not(.stk) .pics:last-child { margin-bottom: -1px !important; }
#stm-chat .m .tm { padding-top: 1px !important; }
#stm-chat .day { margin: 8px 0 4px !important; }
@media (hover: hover) {
  .legacy-messenger .msg-action-btn { opacity: 0; transition: opacity .12s; }
  /* pinned mark stays, and the buttons stay while the message menu is open */
  .legacy-messenger .msg-box:is(:hover, :focus-within, :has(.legacy-message-actions)) .msg-action-btn,
  .legacy-messenger .msg-pin-btn.active { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) { .legacy-messenger .msg-action-btn { transition: none; } }`);
