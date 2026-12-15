// @name ru: на всю ширину
// @name en: full width
// @about ru: сайт занимает всё окно, а не узкую полосу посередине
// @about en: the site takes the whole window instead of a skinny strip in the middle
// @more ru: убирает ограничение ширины, и сайт растягивается на всё окно, до 1500 пикселей.
// @more en: removes the width limit, so the site stretches across the window, up to 1500 pixels.
// @tags ru: вид
// @tags en: look
// @author: fucksynth
// @version: 1.2
spaceten.css(`
@media (min-width: 821px) {
  /* only the outermost one: user html in posts and blurbs can have its own .container */
  .container:not(.container .container, #rf *) { max-width: min(1500px, 96vw) !important; width: auto !important; }
  /* the app's own pages. a profile and the chat fill the window already */
  #rf .rf-view:not([data-full="1"]) { width: min(1500px, 100%); }
}`);

// a profile there lives in a shadow root. one with a theme keeps its width, the author drew it for that
let sheet = null;
const hosts = new Set();
spaceten.each(".rf-stage", host => {
  const root = host.shadowRoot;
  if (!root) return;
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(`@media (min-width: 821px) { .container:has(> main.st-profile-page:not(.st-theme-active)) { width: min(1500px, 100%); } }`);
  }
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  // drop the ones you already left so they don't pile up
  hosts.forEach(h => h.isConnected || hosts.delete(h));
  hosts.add(host);
});
spaceten.undo(() => {
  hosts.forEach(h => { h.shadowRoot.adoptedStyleSheets = h.shadowRoot.adoptedStyleSheets.filter(x => x !== sheet); });
  hosts.clear();
  // a page that's off the screen right now still holds the sheet and may come back, so leave it nothing to say
  sheet?.replaceSync("");
});
