// @name ru: быстрые клавиши
// @name en: hotkeys
// @about ru: alt+1 главная, alt+2 сообщения, alt+3 активность, alt+4 люди
// @about en: alt+1 home, alt+2 messages, alt+3 activity, alt+4 people
// @more ru: alt+1 главная, alt+2 сообщения, alt+3 активность, alt+4 люди. поиск и так на ctrl+k.
// @more en: alt+1 home, alt+2 messages, alt+3 activity, alt+4 people. search is already on ctrl+k.
// @tags ru: удобство
// @tags en: handy
// @author: fucksynth
// @version: 1.1
const pages = { Digit1: "/home", Digit2: "/messenger", Digit3: "/activity", Digit4: "/browse" };
spaceten.on(window, "keydown", e => {
  if (e.altKey && !e.ctrlKey && !e.shiftKey && pages[e.code]) {
    e.preventDefault();
    spaceten.go(pages[e.code]);
  }
});
