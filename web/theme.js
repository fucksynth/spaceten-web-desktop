// themes. a theme is just a handful of colors, this goes through the site's own css and repaints it.
// so when the site changes something, themes don't fall apart. custom profiles have their own styles and stay as their owners made them
(() => {
  const st = window.__st;
  if (!st) return;

  const NAMES = { white: "#fff", black: "#000", red: "#f00", blue: "#00f", green: "#008000", gray: "#808080", grey: "#808080", silver: "#c0c0c0", orange: "#ffa500", yellow: "#ff0", navy: "#000080", purple: "#800080", pink: "#ffc0cb", darkred: "#8b0000", lightgray: "#d3d3d3", lightgrey: "#d3d3d3", whitesmoke: "#f5f5f5" };
  // names only as whole words, not inside var(--red) or blue-500
  const COLOR = new RegExp("rgba?\\([^()]*\\)|#[0-9a-f]{3,8}\\b|(?<![\\w-])(?:" + Object.keys(NAMES).join("|") + ")\\b(?!-)", "gi");
  // the 8 colors go straight into css text, so only plain hex gets in
  const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  const KEYS = ["bg", "card", "raised", "line", "text", "muted", "accent", "link"];

  // null if it's not something we can read, like rgb(var(--x))
  function parse(c) {
    c = NAMES[c.toLowerCase()] ?? c;
    if (c[0] === "#") {
      let h = c.slice(1);
      if (h.length !== 3 && h.length !== 4 && h.length !== 6 && h.length !== 8) return null;
      if (h.length < 5) h = [...h].map(x => x + x).join("");
      const n = h.match(/../g).map(x => parseInt(x, 16));
      return [n[0], n[1], n[2], n.length > 3 ? n[3] / 255 : 1];
    }
    // rgb(100% 0% 0% / 50%): percents mean 0..255 for the channels and 0..1 for alpha
    const n = (c.match(/[\d.]+%?/g) ?? []).map((x, i) => x.endsWith("%") ? parseFloat(x) * (i < 3 ? 2.55 : 0.01) : +x);
    if (n.length < 3 || n.some(isNaN)) return null;
    return [n[0], n[1], n[2], n[3] ?? 1];
  }
  const text = ([r, g, b, a]) => a >= 1 ? `rgb(${[r, g, b].map(Math.round)})` : `rgba(${[r, g, b].map(Math.round)},${+a.toFixed(3)})`;
  const mix = (a, b, k) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k);

  function hsl([r, g, b]) {
    [r, g, b] = [r / 255, g / 255, b / 255];
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
    if (!d) return [0, 0, l];
    const h = hi === r ? (g - b) / d % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, d / (1 - Math.abs(2 * l - 1)), l];
  }
  function rgb(h, s, l) {
    const a = s * Math.min(l, 1 - l), f = n => {
      const k = (n + h / 30) % 12;
      return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    };
    return [f(0), f(8), f(4)];
  }
  // greys slide between a few fixed stops
  function slide(stops, l) {
    for (let i = 1; i < stops.length; i++) {
      const [a, x] = stops[i - 1], [b, y] = stops[i];
      if (l >= b) return mix(y, x, (l - b) / (a - b));
    }
    return stops.at(-1)[1];
  }

  // palette in, four ways to repaint a color out: backgrounds, text, lines, shadows
  function painter(p) {
    // just r,g,b: the alpha always comes from the color being repainted
    const c = Object.fromEntries(KEYS.map(k => [k, parse(p[k]).slice(0, 3)]));
    const [ah, as] = hsl(c.accent), base = hsl(c.card)[2], dark = !!p.dark;
    const black = [0, 0, 0], white = [255, 255, 255];
    const grey = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 14;
    // the site is blue all over, so "blue" really means "the theme's main color"
    const blue = h => h > 190 && h < 255;
    const tone = (h, s) => blue(h) ? [ah, Math.min(s, as)] : [h, s];
    const fills = [[1, c.card], [0.965, c.raised], [0.9, mix(c.raised, c.line, 0.35)], [0.8, c.line], [0.5, mix(c.line, c.muted, 0.5)], [0.25, dark ? mix(c.bg, black, 0.3) : [64, 64, 64]], [0, dark ? mix(c.bg, black, 0.5) : black]];
    const inks = [[1, white], [0.75, white], [0.62, c.muted], [0.4, mix(c.text, c.muted, 0.6)], [0.2, c.text], [0, c.text]];
    const lines = [[1, c.line], [0.6, c.line], [0.35, mix(c.line, c.muted, 0.45)], [0, mix(c.line, c.muted, 0.6)]];

    const fill = ([r, g, b, a]) => {
      let [h, s, l] = hsl([r, g, b]);
      if (a < 1) {
        // glossy highlights and dim overlays. shiny white on a dark page looks awful
        if (l > 0.85) return dark ? [...(a > 0.6 ? c.raised : white), a > 0.6 ? a : a * 0.12] : [r, g, b, a];
        if (grey(r, g, b)) return [r, g, b, a];
      }
      if (grey(r, g, b)) return [...slide(fills, l), a];
      const main = blue(h);
      [h, s] = tone(h, s);
      // white text sits on these, so they can't be too light
      if (!dark) return [...(l > 0.8 ? mix(rgb(h, s, l), c.card, 0.35) : rgb(h, s, main && l > 0.5 ? l * 0.72 : l)), a];
      if (l > 0.78) return [...rgb(h, Math.min(s, main ? 0.42 : 0.26), base + 0.06 + (1 - l) * 0.45), a];
      // red badges and green "online" dots are tiny, keep them visible
      if (!main) return [...rgb(h, s * 0.9, Math.min(0.46, Math.max(0.36, l * 0.9))), a];
      return [...rgb(h, s * 0.85, Math.min(0.36, Math.max(0.13, l * 0.54))), a];
    };
    const ink = ([r, g, b, a]) => {
      const [h, s, l] = hsl([r, g, b]);
      if (grey(r, g, b)) return [...slide(inks, l), a];
      if (blue(h)) return l > 0.75 ? [...mix(white, c.link, 0.3), a] : [...c.link, a];
      return dark ? [...rgb(h, Math.min(s, 0.85), Math.max(l, 0.68)), a] : [r, g, b, a];
    };
    const line = ([r, g, b, a]) => {
      let [h, s, l] = hsl([r, g, b]);
      if (grey(r, g, b)) return [...slide(lines, l), a];
      [h, s] = tone(h, s);
      return dark ? [...rgb(h, s * (l > 0.8 ? 0.3 : 0.6), l > 0.8 ? base + 0.14 : Math.min(0.42, l * 0.6)), a] : [...rgb(h, s, l), a];
    };
    const shade = v => {
      const [, , l] = hsl(v);
      return dark && l > 0.6 ? [...v.slice(0, 3), v[3] * 0.08] : v;
    };
    return { fill, ink, line, shade };
  }

  function role(p) {
    if (p.startsWith("--")) return /surface|background|pressed|bg/.test(p) ? "fill" : /divider|border|line/.test(p) ? "line" : "ink";
    if (/^(color|fill|stroke|caret-color|text-decoration-color|-webkit-text-fill-color)$/.test(p)) return "ink";
    if (/^(border|outline|column-rule)-(.*-)?(color|source)$/.test(p)) return "line";
    if (/shadow$/.test(p)) return "shade";
    if (/^background-(color|image)$/.test(p)) return "fill";
  }

  // border: 1px solid var(--x) leaves its longhands empty, the text is only on the shorthand
  function whole(style, p) {
    const up = p.startsWith("border-") ? ["border-color"] : [];
    for (let q = p; q.includes("-");) up.push(q = q.slice(0, q.lastIndexOf("-")));
    return up.find(q => style.getPropertyValue(q));
  }

  // a value cut into plain text and [role, color]. strings and pictures in url() are not colors, leave them alone
  function cut(v, how, base, out) {
    v.split(/(url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*')/).forEach((x, i) => {
      if (i % 2) {
        // our copy lives in the page, so a path relative to the css file has to be spelled out
        const u = x.startsWith("url(") ? x.slice(4, -1).trim().replace(/^["']|["']$/g, "") : "";
        return out.push(!u || /^([a-z][a-z\d+.-]*:|[/#])/i.test(u) || !URL.canParse(u, base) ? x : `url("${new URL(u, base).href}")`);
      }
      let at = 0;
      for (const m of x.matchAll(COLOR)) {
        const k = parse(m[0]);
        if (!k || !k[3]) continue;
        out.push(x.slice(at, m.index), [how, k]);
        at = m.index + m[0].length;
      }
      out.push(x.slice(at));
    });
  }

  // everything in a sheet that has to do with color, in the same order. "transparent", "none" and var() go in too:
  // our copy comes after the original, and without them a repainted color would win over a later rule that takes it away
  function read(rules, base, out = []) {
    for (const r of rules) {
      const own = r.selectorText !== undefined;
      if (!own && (!r.cssRules || r.type === CSSRule.KEYFRAMES_RULE)) continue;
      const from = out.length;
      out.push(own ? r.selectorText + "{" : r.cssText.slice(0, r.cssText.indexOf("{") + 1));
      if (own) {
        const seen = new Set();
        for (let p of r.style) {
          const how = role(p), flag = how && r.style.getPropertyPriority(p) ? "!important;" : ";";
          if (!how) continue;
          let v = r.style.getPropertyValue(p);
          if (!v && !p.startsWith("--") && (p = whole(r.style, p))) v = r.style.getPropertyValue(p);
          if (!v || seen.has(p)) continue;
          seen.add(p);
          out.push(p + ":");
          cut(v, how, base, out);
          out.push(flag);
        }
      }
      if (r.cssRules?.length) read(r.cssRules, base, out);
      out.length === from + 1 ? out.pop() : out.push("}");
    }
    return out;
  }
  const repaint = (parts, paint) => parts.map(x => typeof x === "string" ? x : text(paint[x[0]](x[1]))).join("");

  let now = null, paint = null, key = "";
  const extra = new CSSStyleSheet();
  // link -> { s: our <style>, sheet and paint it was made from, parts: what read() found in the sheet }
  const done = new Map();

  // our version goes right after the original, so the order of things stays the same
  function dress(link) {
    let rules;
    try { rules = link.sheet?.cssRules; } catch {}
    if (!paint || !rules) return;
    const d = done.get(link) ?? { s: document.createElement("style") };
    // the sheet is read once, after that a new theme only fills in other colors
    if (d.sheet !== link.sheet) {
      d.s.dataset.spaceten = "theme";
      d.parts = read(rules, link.href);
      d.sheet = link.sheet;
      d.paint = null;
    }
    if (d.paint !== paint) {
      d.s.textContent = repaint(d.parts, paint);
      d.paint = paint;
    }
    if (d.s.previousSibling !== link) link.after(d.s);
    done.set(link, d);
  }
  // the page stays hidden until every stylesheet is in and repainted, otherwise the site's own colors flash first
  const ready = () => [...document.querySelectorAll("link[rel=stylesheet]")].every(l => l.sheet);
  function all(force) {
    for (const [l, d] of done) if (!l.isConnected) d.s.remove(), done.delete(l);
    document.querySelectorAll("link[rel=stylesheet]").forEach(dress);
    if (force || ready()) show();
  }
  const show = () => document.documentElement?.removeAttribute("data-spaceten-wait");

  st.theme = p => {
    // anything but hex colors means no theme, a broken one shouldn't get into the css
    if (p && !KEYS.every(k => typeof p[k] === "string" && HEX.test(p[k]))) {
      console.warn("theme: bad colors");
      p = null;
    }
    now = p;
    // our own pages wear the same colors, don't make them wait for their next look
    queueMicrotask(() => st.rf?.look?.());
    // only what we paint with: the app adds an id and a name and sorts the keys its own way
    const k = p && st.site ? JSON.stringify([...KEYS.map(k => p[k].toLowerCase()), !!p.dark, p.css]) : "";
    // the same palette comes again (the editor, then the app echoing it back): it's all painted already,
    // and touching the sheets would make the browser restyle the whole page for nothing
    if (paint && k === key) {
      if (document.readyState !== "loading") all();
      return;
    }
    paint = k ? painter(p) : null;
    key = k;
    if (!paint) {
      done.forEach(d => d.s.remove());
      extra.replaceSync("");
      return show();
    }
    // profiles get the plain light look back, their css expects it
    extra.replaceSync(`:root{color-scheme:${p.dark ? "dark" : "light"};scrollbar-color:${p.line} ${p.bg};accent-color:${p.accent}}:where(input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=color]),textarea,select){background-color:${p.raised};color:${p.text};border-color:${p.line}}:where(button,input[type=submit],input[type=button]){background-color:${p.line};color:${p.text}}html,body{background-color:${p.bg}}body{color:${p.text}}[data-spaceten-wait] body{visibility:hidden}.st-layout-boundary{color-scheme:light;color:#000}${typeof p.css === "string" ? p.css : ""}`);
    if (!document.adoptedStyleSheets.includes(extra)) document.adoptedStyleSheets.push(extra);
    if (document.readyState === "loading") {
      // don't flash a white page in someone's face at 3am
      // the theme may be gone by the time <html> shows up
      const hold = () => paint && document.documentElement.setAttribute("data-spaceten-wait", "");
      document.documentElement ? hold() : new MutationObserver((_, o) => document.documentElement && (o.disconnect(), hold())).observe(document, { childList: true });
      setTimeout(show, 1500);
    } else all();
  };
  st.palette = () => now;

  if (st.site) {
    document.addEventListener("load", e => {
      if (!(e.target instanceof HTMLLinkElement && e.target.rel === "stylesheet")) return;
      dress(e.target);
      if (document.readyState !== "loading" && ready()) show();
    }, true);
    addEventListener("DOMContentLoaded", () => { if (paint) all(); });
    // everything is in by now, show the page whatever happened (a sheet that failed to load never gets a .sheet)
    addEventListener("load", () => { if (paint) all(true); show(); });
  }
})();
