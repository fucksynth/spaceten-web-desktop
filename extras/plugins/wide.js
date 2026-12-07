// @name ru: на всю ширину
// @name en: full width
// @about ru: сайт занимает всё окно, а не узкую полосу посередине
// @about en: the site takes the whole window instead of a skinny strip in the middle
spaceten.css(`
@media (min-width: 821px) {
  .container { max-width: min(1500px, 96vw) !important; width: auto !important; }
}`);
