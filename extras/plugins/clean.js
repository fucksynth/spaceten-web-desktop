// @name ru: без счётчиков букв
// @name en: no letter counters
// @about ru: убирает «0 / 254 characters» под полями. если перебрал, счётчик вернётся
// @about en: hides "0 / 254 characters" under the fields. go over the limit and it comes back
// @more ru: под полями ввода сайт пишет, сколько букв осталось. плагин прячет счётчик, пока ты не упёрся в лимит.
// @more en: the site shows how many letters are left under every field. this hides the counter until you hit the limit.
// @tags ru: вид
// @tags en: look
// @author: fucksynth
// @version: 1.2
const RULE = `.st-field-limit:not([data-exceeded=true]) { display: none !important; }`;
spaceten.css(RULE + `.stp-room { display: none !important; }`);

// the editor on the new pages writes "0 / 24000" and nothing else about it, so read the numbers
const room = n => {
  const m = /^\s*(\d+) \/ (\d+)\s*$/.exec(n.textContent);
  n.classList.toggle("stp-room", !!m && +m[1] < +m[2]);
};
const counts = new MutationObserver(list => new Set(list.map(r => r.target)).forEach(room));
spaceten.each("#rf .rf-row > small.rf-right", n => {
  room(n);
  counts.observe(n, { childList: true });
});

// themed profiles render their fields inside an open shadow root, page css doesn't reach in there
const sheet = new CSSStyleSheet();
sheet.replaceSync(RULE);
const roots = new Set();
let live = true;
spaceten.each(".st-layout-boundary", host => {
  let ms = 50;
  const wait = () => {
    if (!live || !host.isConnected) return;
    const r = host.shadowRoot;
    // some never get one, so ask less and less often
    if (!r) return void setTimeout(wait, ms = Math.min(ms * 1.5, 2000));
    // drop roots of profiles we already left
    for (const x of roots) if (!x.host.isConnected) roots.delete(x);
    if (!r.adoptedStyleSheets.includes(sheet)) r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet];
    roots.add(r);
  };
  wait();
});
spaceten.undo(() => {
  live = false;
  counts.disconnect();
  document.querySelectorAll(".stp-room").forEach(n => n.classList.remove("stp-room"));
  for (const r of roots) r.adoptedStyleSheets = r.adoptedStyleSheets.filter(x => x !== sheet);
  roots.clear();
});
