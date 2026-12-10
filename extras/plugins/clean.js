// @name ru: без счётчиков букв
// @name en: no letter counters
// @about ru: убирает «0 / 254 characters» под полями. если перебрал, счётчик вернётся
// @about en: hides "0 / 254 characters" under the fields. go over the limit and it comes back
// @more ru: под полями ввода сайт пишет, сколько букв осталось. плагин прячет счётчик, пока ты не упёрся в лимит.
// @more en: the site shows how many letters are left under every field. this hides the counter until you hit the limit.
// @tags ru: вид
// @tags en: look
// @author: fucksynth
// @version: 1.0
spaceten.css(`.st-field-limit:not([data-exceeded=true]) { display: none !important; }`);
