// @name ru: быстрые клавиши
// @name en: hotkeys
// @about ru: alt+1 главная, alt+2 сообщения, alt+3 активность, alt+4 люди, ctrl+k поиск
// @about en: alt+1 home, alt+2 messages, alt+3 activity, alt+4 people, ctrl+k search
const pages = { Digit1: "/home", Digit2: "/messenger", Digit3: "/activity", Digit4: "/browse" };
spaceten.on(window, "keydown", e => {
  if (e.altKey && !e.ctrlKey && !e.shiftKey && pages[e.code]) {
    e.preventDefault();
    spaceten.go(pages[e.code]);
  }
  if (e.ctrlKey && !e.altKey && !e.shiftKey && e.code === "KeyK") {
    e.preventDefault();
    const q = document.getElementById("q");
    // messenger has no search box, so go where it is
    if (q) q.focus();
    else spaceten.go("/search");
  }
});
