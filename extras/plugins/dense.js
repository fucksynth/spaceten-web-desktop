// @name ru: плотный чат
// @name en: dense chat
// @about ru: больше сообщений на экране, кнопки видны при наведении
// @about en: more messages on the screen, buttons show up when you hover
// @more ru: сжимает отступы между сообщениями, прячет пустые реакции, а кнопки ответа и закрепа показывает только при наведении.
// @more en: tightens the gaps between messages, hides empty reactions and shows reply and pin buttons only on hover.
// @tags ru: чат, вид
// @tags en: chat, look
// @author: fucksynth
// @version: 1.0
spaceten.css(`
.legacy-messenger .msg-box { margin-top: 2px !important; margin-bottom: 2px !important; }
.legacy-messenger .bubble { padding: 4px 9px !important; }
.legacy-messenger .msg-time { margin-top: 0 !important; margin-bottom: 2px !important; line-height: 1.2 !important; }
.legacy-messenger .msg-reactions:empty { display: none !important; }
@media (hover: hover) {
  .legacy-messenger .msg-action-btn { opacity: 0; }
  .legacy-messenger .msg-box:is(:hover, :focus-within) .msg-action-btn { opacity: 1; }
}`);
