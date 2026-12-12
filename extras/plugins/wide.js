// @name ru: на всю ширину
// @name en: full width
// @about ru: сайт занимает всё окно, а не узкую полосу посередине
// @about en: the site takes the whole window instead of a skinny strip in the middle
// @more ru: убирает ограничение ширины, и сайт растягивается на всё окно, до 1500 пикселей.
// @more en: removes the width limit, so the site stretches across the window, up to 1500 pixels.
// @tags ru: вид
// @tags en: look
// @author: fucksynth
// @version: 1.1
spaceten.css(`
@media (min-width: 821px) {
  /* only the outermost one: user html in posts and blurbs can have its own .container */
  .container:not(.container .container) { max-width: min(1500px, 96vw) !important; width: auto !important; }
}`);
