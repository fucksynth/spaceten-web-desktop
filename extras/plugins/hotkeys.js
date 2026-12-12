// @name ru: быстрые клавиши
// @name en: hotkeys
// @about ru: alt+1 главная, alt+2 сообщения, alt+3 активность, alt+4 люди
// @about en: alt+1 home, alt+2 messages, alt+3 activity, alt+4 people
// @more ru: alt+1 главная, alt+2 сообщения, alt+3 активность, alt+4 люди. с 1.0.0 клавиши есть прямо в настройках, там их можно поменять — плагин нужен только старым версиям.
// @more en: alt+1 home, alt+2 messages, alt+3 activity, alt+4 people. since 1.0.0 the app has hotkeys in settings that you can change, this one is only for older versions.
// @tags ru: удобство
// @tags en: handy
// @author: fucksynth
// @version: 1.3
const pages = { Digit1: "/home", Digit2: "/messenger", Digit3: "/activity", Digit4: "/browse" };
const typing = "textarea,input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit]),[contenteditable],[contenteditable] *";
spaceten.on(window, "keydown", e => {
  // the app has its own hotkeys in settings now, the same combos and you can change them
  if (window.__stkeys || e.defaultPrevented || e.repeat) return;
  if (!e.altKey || e.ctrlKey || e.shiftKey || e.metaKey || !pages[e.code]) return;
  // typing somewhere: don't throw away the text by jumping off the page
  const at = e.composedPath()[0];
  if (at instanceof Element && at.matches(typing)) return;
  e.preventDefault();
  spaceten.go(pages[e.code]);
});
