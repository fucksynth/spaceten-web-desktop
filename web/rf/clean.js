// html and css that people write into profiles and posts. the same tags and tricks work as on the site, so old profiles stay
// the way they were made. nothing here goes into the page as text: it's parsed in an empty document, and every node
// we show is made again from a short list of things that can't hurt. whatever isn't on the list is gone
(() => {
  const st = window.__st, R = st?.rf;
  if (!R) return;
  const set = s => new Set(s.split(" "));
  const TAGS = set("a abbr address article aside b bdi bdo blockquote br caption center cite code col colgroup data dd del details dfn div dl dt em fieldset figcaption figure font footer h1 h2 h3 h4 h5 h6 header hgroup hr i img ins kbd label legend li main map mark marquee menu meter nav ol optgroup option output p picture pre progress q rp rt ruby s samp section small source span strike strong sub summary sup table tbody td tfoot th thead time tr u ul var wbr");
  // these go away with everything inside. style too, its text was taken out before
  const GONE = set("base embed form input link math meta object script select style svg template textarea video audio noscript frame frameset applet portal title");
  const MEDIA = /^\/api\/v1\/media\/[0-9a-f-]{36}$/i, DATA = /^data:image\/(avif|gif|jpeg|png|webp|svg\+xml)[;,]/i;
  const MAX = { nodes: 1200, deep: 24, img: 32, iframe: 3, text: 50000, rules: 700, css: 72000 };

  // a picture's address: https with no port, or a picture of this site, or one right in the text
  const address = (s, data = true) => {
    s = String(s ?? "").trim();
    if (data && DATA.test(s)) return s.length < 200000 ? s : null;
    if (!s || s.length > 2048 || /[\s\\]/.test(s)) return null;
    let u;
    try { u = new URL(s, location.origin); } catch { return null; }
    if (u.origin === location.origin) return MEDIA.test(u.pathname) ? u.pathname : null;
    return u.protocol === "https:" && !u.port && !u.username && !u.password && !u.hash ? u.href : null;
  };

  // ---- css
  // every url() has to be one we'd show as a picture, or the whole line goes
  const fine = (name, value) => {
    if (/^(behavior|-moz-binding)$/i.test(name) || value.length > (value.includes("data:") ? 200000 : 8192)) return false;
    if (/expression\s*\(|javascript:|\bimage\s*\(|\bsrc\s*\(|@import/i.test(value)) return false;
    for (const m of value.matchAll(/url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)]*))\s*\)/gi)) {
      const u = (m[1] ?? m[2] ?? m[3] ?? "").replace(/\\(["'()])/g, "$1").trim();
      if (!u.startsWith("#") && !address(u)) return false;
    }
    if (/image-set\([^)]*["']/i.test(value)) return false;
    return true;
  };
  const lines = style => {
    for (const n of [...style]) if (!fine(n, style.getPropertyValue(n))) style.removeProperty(n);
    // the browser may keep a short form whose pieces it can't show one by one
    return style.cssText && fine("", style.cssText) ? style.cssText : "";
  };
  let count = 0;
  // whole <style> text -> { css, fonts }. the fonts go into the document, a shadow root can't have its own
  R.css_of = text => {
    const id = "rf" + ++count, names = new Map(), fonts = [];
    let left = MAX.rules;
    const walk = (list, deep) => {
      let out = "";
      for (const r of list) {
        if (--left < 0 || deep > 8) break;
        if (r instanceof CSSStyleRule) {
          if (r.selectorText.length > 1200 || /:host|::slotted|::part|\\/.test(r.selectorText)) continue;
          // the profile's own root stands in for the document's
          const sel = r.selectorText.replace(/:root\b/g, "[data-profile-layout-root]");
          out += `${sel}{${lines(r.style)}${r.cssRules?.length ? walk(r.cssRules, deep + 1) : ""}}\n`;
        } else if (r instanceof CSSFontFaceRule) {
          const was = r.style.getPropertyValue("font-family").replace(/^["']|["']$/g, "").trim();
          if (fonts.length >= 32 || !/^[\p{L}\p{N}_ -]{1,80}$/u.test(was)) continue;
          const src = r.style.getPropertyValue("src");
          const ok = src && [...src.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)].every(m => /^\/fonts\/[\w.-]+\.woff2?$/.test(m[1]) || /^https:/.test(address(m[1], false) ?? ""));
          if (!ok) continue;
          if (!names.has(was)) names.set(was, id + "-" + names.size);
          const rest = ["font-weight", "font-style", "font-stretch", "font-display", "unicode-range"].map(k => [k, r.style.getPropertyValue(k)]).filter(x => x[1]).map(x => x.join(":")).join(";");
          fonts.push(`@font-face{font-family:"${names.get(was)}";src:${src};${rest}}`);
        } else if (r instanceof CSSKeyframesRule) {
          if (!/^[a-z_][\w-]{0,80}$/i.test(r.name) || r.cssRules.length > 100) continue;
          out += `@keyframes ${r.name}{${[...r.cssRules].map(k => `${k.keyText}{${lines(k.style)}}`).join("")}}\n`;
        } else if (r instanceof CSSMediaRule) out += `@media ${r.conditionText}{${walk(r.cssRules, deep + 1)}}\n`;
        else if (r instanceof CSSSupportsRule) out += `@supports ${r.conditionText}{${walk(r.cssRules, deep + 1)}}\n`;
        else if (window.CSSContainerRule && r instanceof CSSContainerRule) out += `@container ${r.conditionText}{${walk(r.cssRules, deep + 1)}}\n`;
        else if (window.CSSLayerBlockRule && r instanceof CSSLayerBlockRule) out += walk(r.cssRules, deep + 1);
        else if (window.CSSNestedDeclarations && r instanceof CSSNestedDeclarations) out += lines(r.style);
      }
      return out;
    };
    const sheet = new CSSStyleSheet();
    try { sheet.replaceSync(String(text).replace(/<!--|-->/g, "").slice(0, MAX.css)); } catch { return { css: "", fonts: "" }; }
    let css = walk(sheet.cssRules, 0);
    for (const [was, now] of names) {
      const esc = was.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      css = css.replace(new RegExp(`(["'])${esc}\\1`, "g"), `"${now}"`).replace(new RegExp(`((?:font-family|font|--[\\w-]+)\\s*:[^;{}]*?)(?<![\\w"-])${esc}(?![\\w"-])`, "gi"), `$1"${now}"`);
    }
    return { css, fonts: fonts.join("\n") };
  };

  // ---- players. whatever link it was, it turns into the service's own little player
  const PLAYERS = [
    [/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/, (u, q) => {
      const id = u.hostname.endsWith("youtu.be") ? u.pathname.slice(1) : q.get("v") ?? /^\/(?:embed|shorts|live|v)\/([\w-]+)/.exec(u.pathname)?.[1];
      const list = q.get("list");
      if (!/^[\w-]{6,20}$/.test(id || "") && !/^[\w-]{10,60}$/.test(list || "")) return null;
      const p = new URLSearchParams({ playsinline: "1" });
      for (const k of ["autoplay", "loop", "mute", "controls", "start", "end"]) if (/^\d{1,6}$/.test(q.get(k) ?? "")) p.set(k, q.get(k));
      for (const k of ["list", "playlist"]) if (/^[\w,-]{6,300}$/.test(q.get(k) ?? "")) p.set(k, q.get(k));
      return ["https://www.youtube-nocookie.com/embed/" + (/^[\w-]{6,20}$/.test(id || "") && id !== "videoseries" ? id : "videoseries") + "?" + p, 315];
    }],
    [/^open\.spotify\.com$/, u => { const m = /\/(track|album|playlist|artist|show|episode)\/(\w{10,40})/.exec(u.pathname); return m && [`https://open.spotify.com/embed/${m[1]}/${m[2]}`, m[1] === "track" || m[1] === "episode" ? 152 : 352]; }],
    [/^(www\.|w\.|m\.|on\.)?soundcloud\.com$/, (u, q) => {
      const url = u.hostname === "w.soundcloud.com" ? q.get("url") : u.origin + u.pathname;
      return /^https:\/\/(api\.|www\.|m\.)?soundcloud\.com\/[\w%:./-]+$/.test(url || "") ? ["https://w.soundcloud.com/player/?" + new URLSearchParams({ url, auto_play: q.get("auto_play") === "true" ? "true" : "false" }), 166] : null;
    }],
    [/(^|\.)vimeo\.com$/, u => { const m = /\/(?:video\/)?(\d{5,12})/.exec(u.pathname); return m && ["https://player.vimeo.com/video/" + m[1], 315]; }],
    [/(^|\.)mixcloud\.com$/, (u, q) => { const f = q.get("feed") ?? u.pathname; return /^\/[\w%-]+\/[\w%-]+\/?$/.test(f.replace(/^https:\/\/www\.mixcloud\.com/, "")) ? ["https://www.mixcloud.com/widget/iframe/?" + new URLSearchParams({ feed: f.replace(/^https:\/\/www\.mixcloud\.com/, "") }), 120] : null; }],
    [/^(embed\.)?music\.apple\.com$/, u => /^\/\w\w\/(album|playlist|song)\//.test(u.pathname) ? ["https://embed.music.apple.com" + u.pathname + u.search, 175] : null],
    [/(^|\.)bandcamp\.com$/, u => /^\/EmbeddedPlayer\//.test(u.pathname) ? ["https://bandcamp.com" + u.pathname, 120] : null],
    [/^(player|clips)\.twitch\.tv$/, (u, q) => { q.set("parent", location.hostname); return [u.origin + u.pathname + "?" + q, 315]; }],
    [/^(www\.)?twitch\.tv$/, u => { const v = /^\/videos\/(\d+)/.exec(u.pathname), c = /^\/(\w{3,30})\/?$/.exec(u.pathname); return v || c ? ["https://player.twitch.tv/?" + new URLSearchParams({ ...(v ? { video: v[1] } : { channel: c[1] }), parent: location.hostname, autoplay: "false" }), 315] : null; }],
    [/^widget\.deezer\.com$|^hearthis\.at$|^giphy\.com$|^www\.iheart\.com$|^geo\.dailymotion\.com$/, u => [u.href, 300]],
  ];
  function player(f) {
    let u, got = null;
    try { u = new URL(f.getAttribute("src") || "", location.origin); } catch { return null; }
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    for (const [host, make] of PLAYERS) if (host.test(u.hostname)) { got = make(u, u.searchParams); break; }
    if (!got) return null;
    const e = document.createElement("iframe");
    e.setAttribute("sandbox", "allow-scripts allow-same-origin");
    e.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    e.referrerPolicy = "strict-origin-when-cross-origin";
    const w = f.getAttribute("width"), h = f.getAttribute("height");
    // zero by zero is how people put background music on a profile. it has to exist to play
    const quiet = /^0(px)?$/.test(w || "") && /^0(px)?$/.test(h || "") || /display\s*:\s*none/i.test(f.getAttribute("style") || "");
    if (quiet) {
      e.className = "profile-player-background";
      e.style.cssText = "position:fixed;width:1px;height:1px;left:0;bottom:0;border:0;opacity:.01;pointer-events:none";
    } else {
      e.className = "profile-player";
      e.width = /^(\d{1,4}|\d{1,3}%)$/.test(w || "") && parseInt(w) ? w : "100%";
      e.height = /^\d{1,4}$/.test(h || "") && +h >= 1 && +h <= 1080 ? h : got[1];
      e.loading = "lazy";
      e.style.border = "0";
    }
    e.src = got[0];
    return e;
  }

  // ---- html
  const NAME = /^[\p{L}_-][\p{L}\p{N}_-]{0,80}$/u;
  function attributes(from, to, tag, opt) {
    for (const { name, value } of from.attributes) {
      if (name === "class") {
        const c = value.split(/\s+/).filter(x => NAME.test(x)).slice(0, 30);
        if (c.length) to.className = c.join(" ");
      } else if (name === "id") { if (NAME.test(value) && opt.ids) to.id = value; }
      else if (name === "style") {
        const probe = document.createElement("i");
        probe.style.cssText = value.slice(0, 8192);
        const s = lines(probe.style);
        // outside of a profile nothing may climb out of its place
        if (s) to.style.cssText = opt.loose ? s : s.replace(/position\s*:\s*(fixed|absolute|sticky)[^;]*;?/gi, "");
      } else if (/^(title|lang|dir|role)$/.test(name)) to.setAttribute(name, value.slice(0, 240));
      else if (/^(aria|data)-[\w-]{1,40}$/.test(name) && !/^data-(st|rf)/.test(name)) to.setAttribute(name, value.slice(0, 500));
      else if (/^(td|th)$/.test(tag) && /^(col|row)span$/.test(name) && /^\d{1,2}$/.test(value)) to.setAttribute(name, value);
      else if (tag === "details" && name === "open") to.setAttribute("open", "");
      else if (tag === "marquee" && (name === "direction" && /^(left|right|up|down)$/.test(value) || name === "behavior" && /^(scroll|slide|alternate)$/.test(value) || /^(loop|scrollamount|scrolldelay)$/.test(name) && /^-?\d{1,4}$/.test(value))) to.setAttribute(name, value);
      else if (tag === "font" && name === "color" && /^[\w#]{1,30}$/.test(value)) to.setAttribute(name, value);
      else if (tag === "font" && name === "size" && /^[+-]?[1-7]$/.test(value)) to.setAttribute(name, value);
      else if (tag === "font" && name === "face" && /^[\w ,'"-]{1,120}$/.test(value)) to.setAttribute(name, value);
      else if (/^(table|td|th|tr|col|img|hr|div|p|h[1-6]|caption)$/.test(tag) && /^(align|valign|width|height|border|cellpadding|cellspacing|bgcolor)$/.test(name) && /^[\w#%.]{1,20}$/.test(value)) to.setAttribute(name, value);
    }
  }
  // text -> { node, css, players }. opt.ids keeps ids (profiles), opt.loose allows position (profiles live in their own box)
  R.html = (text, opt = {}) => {
    const out = { node: document.createDocumentFragment(), css: "", players: 0 };
    text = String(text ?? "");
    if (text.length > MAX.text) { out.node.append(R.T("слишком длинно, не показать", "too long to show")); return out; }
    // an inert document: nothing in it loads or runs
    const doc = new DOMParser().parseFromString("<body>" + text, "text/html");
    doc.querySelectorAll("style").forEach(s => { out.css += s.textContent + "\n"; });
    let nodes = 0, imgs = 0;
    const walk = (from, to, deep) => {
      for (const n of from.childNodes) {
        if (n.nodeType === 3) { to.append(opt.links ? R.text(n.data) : n.data); continue; }
        if (n.nodeType !== 1 || ++nodes > MAX.nodes || deep > MAX.deep) continue;
        const tag = n.localName;
        if (GONE.has(tag)) continue;
        if (tag === "iframe") {
          const p = out.players < MAX.iframe ? player(n) : null;
          if (p) { out.players++; to.append(p); }
          continue;
        }
        if (tag === "img") {
          const src = address(n.getAttribute("src"));
          if (!src || ++imgs > MAX.img) continue;
          const i = document.createElement("img");
          attributes(n, i, tag, opt);
          i.loading = "lazy";
          i.referrerPolicy = "no-referrer";
          i.alt = (n.getAttribute("alt") || "").slice(0, 240);
          i.src = src;
          to.append(i);
          continue;
        }
        if (tag === "source") continue;
        const e = document.createElement(TAGS.has(tag) ? tag : "span");
        attributes(n, e, tag, opt);
        if (tag === "blink") e.classList.add("st-profile-blink");
        if (tag === "a") {
          const h = n.getAttribute("href") || "";
          if (opt.ids && /^#[\p{L}\p{N}_-]+$/u.test(h)) e.setAttribute("href", h);
          else {
            let u = null;
            try { u = new URL(h, location.origin); } catch {}
            if (h && u && /^https?:$/.test(u.protocol)) {
              const own = u.origin === location.origin && !u.pathname.startsWith("/api/");
              e.href = own ? u.pathname + u.search + u.hash : u.href;
              if (!own) { e.target = "_blank"; e.rel = "noopener noreferrer nofollow ugc"; }
            }
          }
        }
        // a link inside a link breaks the page apart
        walk(n, e, deep + 1);
        to.append(e);
      }
    };
    walk(doc.body, out.node, 0);
    return out;
  };
  // a post: html if there's some in it, and line breaks the way they were typed
  R.body = (text, cls = "rf-body") => {
    const s = String(text ?? "");
    if (!/<[a-z!/][^>]*>/i.test(s)) return R.div(cls + " lines", R.text(s));
    const { node } = R.html(s, { links: true });
    return R.div(cls + (/<(p|br|div|table|h\d|ul|ol|blockquote)\b/i.test(s) ? "" : " lines"), node);
  };
})();
