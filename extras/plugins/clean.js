// @name ru: без счётчиков букв
// @name en: no letter counters
// @about ru: убирает «0 / 254 characters» под полями. если перебрал, счётчик вернётся
// @about en: hides "0 / 254 characters" under the fields. go over the limit and it comes back
// @more ru: под полями ввода сайт пишет, сколько букв осталось. плагин прячет счётчик, пока ты не упёрся в лимит.
// @more en: the site shows how many letters are left under every field. this hides the counter until you hit the limit.
// @tags ru: вид
// @tags en: look
// @author: fucksynth
// @version: 1.1
const RULE = `.st-field-limit:not([data-exceeded=true]) { display: none !important; }`;
spaceten.css(RULE);

// themed profiles render their fields inside an open shadow root, page css doesn't reach in there
const sheet = new CSSStyleSheet();
sheet.replaceSync(RULE);
const roots = new Set();
let live = true;
spaceten.each(".st-layout-boundary", host => {
  const wait = () => {
    if (!live || !host.isConnected) return;
    const r = host.shadowRoot;
    if (!r) return void setTimeout(wait, 50);
    // drop roots of profiles we already left
    for (const x of roots) if (!x.host.isConnected) roots.delete(x);
    if (!r.adoptedStyleSheets.includes(sheet)) r.adoptedStyleSheets = [...r.adoptedStyleSheets, sheet];
    roots.add(r);
  };
  wait();
});
spaceten.undo(() => {
  live = false;
  for (const r of roots) r.adoptedStyleSheets = r.adoptedStyleSheets.filter(x => x !== sheet);
  roots.clear();
});
