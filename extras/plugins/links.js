// @name ru: чистые ссылки
// @name en: clean links
// @about ru: отрезает от ссылок метки слежки вроде utm и fbclid
// @about en: cuts tracking junk like utm and fbclid off links
// @more ru: перед тем как ты откроешь или скопируешь внешнюю ссылку, вырезает из неё utm, fbclid, gclid, yclid и похожие метки.
// @more en: right before you open or copy an outside link, cuts utm, fbclid, gclid, yclid and similar tags out of it.
// @tags ru: приватность
// @tags en: privacy
// @author: fucksynth
// @version: 1.2
const junk = /^(utm_\w+|fbclid|gclid|gbraid|wbraid|dclid|msclkid|yclid|ysclid|igsh|igshid|mc_[ce]id|_openstat|twclid|ttclid|_hsenc|_hsmi|mkt_tok|mibextid|srsltid|li_fat_id|_gl)$/i;
// "si" in a share link says who shared it. elsewhere it can mean anything
const SI = /(^|\.)(youtube\.com|youtu\.be|spotify\.com)$/i;
// param name out of a raw "k=v" piece, without throwing on broken escapes
const name = p => {
  const k = p.split("=", 1)[0].replace(/\+/g, " ");
  try { return decodeURIComponent(k); } catch { return k; }
};
// links we touched: original href back when the plugin goes off
const was = new WeakMap(), touched = new Set();
const clean = e => {
  const a = e.composedPath().find(x => x instanceof HTMLAnchorElement && x.href);
  if (!a || !/^https?:$/.test(a.protocol) || a.origin === location.origin || !a.search) return;
  const u = new URL(a.href);
  // filter the raw query by hand: going through searchParams re-encodes every other param and can break the link
  const all = u.search.slice(1).split("&"), si = SI.test(u.hostname);
  const keep = all.filter(p => { const k = name(p); return !junk.test(k) && !(si && k === "si"); });
  if (keep.length === all.length) return;
  u.search = keep.join("&");
  if (!was.has(a)) {
    // forget links that are gone, or the list only grows
    for (const r of touched) if (!r.deref()) touched.delete(r);
    touched.add(new WeakRef(a));
  }
  // there was junk in it, so the page put this address here itself, maybe a new one into an old link
  const orig = a.getAttribute("href");
  a.href = u.href;
  was.set(a, { orig, now: a.href });
};
// right before you click or copy it
for (const t of ["pointerdown", "contextmenu", "focusin"]) spaceten.on(document, t, clean, true);
spaceten.undo(() => {
  for (const r of touched) {
    const a = r.deref();
    // put the original back unless the site already changed the link itself
    if (a && was.has(a) && a.href === was.get(a).now) a.setAttribute("href", was.get(a).orig);
  }
  touched.clear();
});
