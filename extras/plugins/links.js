// @name ru: чистые ссылки
// @name en: clean links
// @about ru: отрезает от ссылок метки слежки вроде utm и fbclid
// @about en: cuts tracking junk like utm and fbclid off links
// @more ru: перед тем как ты откроешь или скопируешь внешнюю ссылку, вырезает из неё utm, fbclid, gclid, yclid и похожие метки.
// @more en: right before you open or copy an outside link, cuts utm, fbclid, gclid, yclid and similar tags out of it.
// @tags ru: приватность
// @tags en: privacy
// @author: fucksynth
// @version: 1.0
const junk = /^(utm_\w+|fbclid|gclid|yclid|ysclid|igsh|igshid|mc_[ce]id|_openstat|twclid|ttclid)$/i;
const clean = e => {
  const a = e.composedPath().find(x => x instanceof HTMLAnchorElement && x.href);
  if (!a || !/^https?:/.test(a.protocol) || a.origin === location.origin) return;
  const u = new URL(a.href), bad = [...u.searchParams.keys()].filter(k => junk.test(k));
  if (!bad.length) return;
  bad.forEach(k => u.searchParams.delete(k));
  a.href = u.href;
};
// right before you click or copy it
for (const t of ["pointerdown", "contextmenu", "focusin"]) spaceten.on(document, t, clean, true);
