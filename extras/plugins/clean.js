// @name ru: без счётчиков букв
// @name en: no letter counters
// @about ru: убирает «0 / 254 characters» под полями. если перебрал, счётчик вернётся
// @about en: hides "0 / 254 characters" under the fields. go over the limit and it comes back
spaceten.css(`.st-field-limit:not([data-exceeded=true]) { display: none !important; }`);
