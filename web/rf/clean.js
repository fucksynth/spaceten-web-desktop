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
  const MAX = { nodes: 1200, deep: 24, img: 32, iframe: 3, text: 50000, rules: 700, css: 72000, sheets: 40, fonts: 32 };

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
  // the pieces of a value that count as one: a comment, a string, a url(). what looks like a url inside a string isn't one,
  // and a quote inside a comment opens nothing, so they have to be read in order and not just searched for
  const TOKEN = /\/\*[^]*?\*\/|"[^"\\\n\r\f]*(?:\\[^][^"\\\n\r\f]*)*"|'[^'\\\n\r\f]*(?:\\[^][^'\\\n\r\f]*)*'|(?<![\w\u0080-\uffff-])url\(\s*(?:("[^"\\\n\r\f]*(?:\\[^][^"\\\n\r\f]*)*"|'[^'\\\n\r\f]*(?:\\[^][^'\\\n\r\f]*)*')|([^\s"'()\\]*))\s*\)/gi;
  const STEP = new RegExp(TOKEN.source + "|\\\\[^]|[()[\\]{};]", "gi");
  // a font comes from the site's own folder or from https, nothing else of this site can be asked for
  const font = u => {
    if (/[\s\\]/.test(u)) return false;
    try {
      const x = new URL(u, location.origin);
      return x.origin === location.origin ? /^\/fonts\/[\w.-]+\.woff2?$/.test(x.pathname) : !!address(u, false);
    } catch { return false; }
  };
  // every url() has to be one we'd show as a picture, or the whole line goes
  const fine = (name, value) => {
    if (!/^[\w\u0080-\uffff-]+$/.test(name) || /^(behavior|-moz-binding|(-webkit-)?app-region)$/i.test(name)) return false;
    if (value.length > (value.includes("data:") ? 200000 : 8192)) return false;
    let ok = true, deep = 0;
    const rest = value.replace(TOKEN, (all, quoted, bare) => {
      if (all[0] === "/") return " ";
      if (all[0] === '"' || all[0] === "'") return "@";
      const u = (quoted ? quoted.slice(1, -1).replace(/\\(["'()])/g, "$1") : bare).trim();
      if (!u.startsWith("#") && !(name === "src" ? font(u) : address(u))) ok = false;
      return " ";
    });
    // whatever is left has no reason to have an escape, a brace or half a string in it
    if (!ok || /[\\{}<>"']|\/\*|(?:url|src|image|expression)\s*\(|javascript:/i.test(rest)) return false;
    // image-set takes an address as a plain string too, right away or through a variable
    if (/image-set\s*\(/i.test(rest) && /@|--|attr\(/i.test(rest)) return false;
    for (const c of rest) if (c === "(" || c === "[") deep++; else if ((c === ")" || c === "]") && --deep < 0) return false;
    return !deep;
  };
  // declarations one by one, the bad ones go and the rest stay. rename puts in the made up names of fonts
  const lines = (style, rename) => {
    const text = style.cssText;
    let out = "", from = 0, deep = 0;
    const take = to => {
      const at = text.indexOf(":", from);
      if (at < 0 || at >= to) return;
      const name = text.slice(from, at).trim();
      let value = text.slice(at + 1, to).trim();
      if (rename && /^(font|font-family|--.*)$/.test(name)) value = rename(value);
      if (value && fine(name, value)) out += `${name}:${value};`;
    };
    for (const { 0: c, index } of text.matchAll(STEP)) {
      if (c === "(" || c === "[" || c === "{") deep++;
      else if (c === ")" || c === "]" || c === "}") deep--;
      else if (c === ";" && deep <= 0) { take(index); from = index + 1; }
    }
    take(text.length);
    return out;
  };
  // what R.html made and css_of still has to look at: places with a font of their own, and players a theme may hide.
  // a profile is built in one go, so whatever is still here a moment later isn't waiting for anything
  const waiting = [];
  const wait = e => { if (!waiting.length) queueMicrotask(() => { waiting.length = 0; }); waiting.push(e); };
  const met = q => { try { return matchMedia(q).matches; } catch { return false; } };
  const can = q => { try { return CSS.supports(q); } catch { return false; } };
  let count = 0;
  // whole <style> text -> { css, fonts }. the fonts go into the document, a shadow root can't have its own.
  // a zero character stands between styles: each one is read on its own, so a brace somebody forgot doesn't eat the next
  R.css_of = text => {
    const id = "rf" + ++count, names = new Map(), fonts = [], sheets = [], mine = waiting.splice(0);
    const players = mine.filter(e => e.localName === "iframe");
    let left = MAX.css, rules = MAX.rules, rename = null;
    for (const t of String(text ?? "").split("\0")) {
      if (left <= 0 || sheets.length >= MAX.sheets) break;
      if (!t.trim()) continue;
      const sheet = new CSSStyleSheet();
      // a comment on top goes with what's in it, the site does the same
      try { sheet.replaceSync(t.slice(0, left).replace(/^(?:\s*<!--[^]*?-->)+/, "")); sheets.push(sheet); } catch {}
      left -= t.length;
    }
    // the fonts first: a name may be used before the font itself comes
    for (const r of sheets.flatMap(s => [...s.cssRules]).filter(r => r instanceof CSSFontFaceRule).slice(0, MAX.fonts)) {
      const was = r.style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "").toLowerCase(), body = lines(r.style);
      if (!/^[\p{L}\p{N}_ -]{1,80}$/u.test(was) || !/(^|;)src:/.test(body)) continue;
      if (!names.has(was)) names.set(was, id + "-" + names.size);
      fonts.push(`@font-face{${body}font-family:"${names.get(was)}"}`);
    }
    if (names.size) {
      // longer names first, or "foo" would bite a piece off "foo bar"
      const any = [...names.keys()].sort((a, b) => b.length - a.length).join("|");
      const re = new RegExp(`${TOKEN.source}|(?<![\\w-])(?:${any})(?![\\w-])`, "gi");
      rename = v => v.replace(re, s => { const to = names.get(s.replace(/^["']|["']$/g, "").trim().toLowerCase()); return to ? `"${to}"` : s; });
    }
    // live: does what's inside count right now, on this screen
    const walk = (list, deep, live) => {
      let out = "";
      for (const r of list) {
        if (--rules < 0 || deep > 8) break;
        if (r instanceof CSSStyleRule) {
          if (r.selectorText.length > 1200 || /:host|::slotted|::part|\\/i.test(r.selectorText)) continue;
          // a youtube player hidden by the theme is background music, and a hidden one doesn't play
          if (live && players.length && (r.style.display === "none" || r.style.visibility === "hidden" && /^0(px|%)?$/.test(r.style.width)))
            for (const e of players) try { if (e.matches(r.selectorText)) hush(e); } catch {}
          // the profile's own root stands in for the document's
          const sel = r.selectorText.replace(/:root\b/g, "[data-profile-layout-root]");
          out += `${sel}{${lines(r.style, rename)}${r.cssRules?.length ? walk(r.cssRules, deep + 1, live) : ""}}\n`;
        } else if (r instanceof CSSKeyframesRule) {
          if (/^[a-z_][\w-]{0,80}$/i.test(r.name)) out += `@keyframes ${r.name}{${[...r.cssRules].slice(0, 100).map(k => `${k.keyText}{${lines(k.style, rename)}}`).join("")}}\n`;
        } else if (r instanceof CSSGroupingRule) {
          const head = r.cssText.split("{", 1)[0].trim();
          // half a string in here would turn everything after it inside out
          if (head.length > 600 || !/^@(media|supports|container|layer)\b/i.test(head) || /["'\\};]|\/\*/.test(head)) continue;
          const now = r instanceof CSSMediaRule ? met(r.conditionText) : r instanceof CSSSupportsRule ? can(r.conditionText) : /^@layer/i.test(head);
          out += `${head}{${walk(r.cssRules, deep + 1, live && now)}}\n`;
        } else if (window.CSSNestedDeclarations && r instanceof CSSNestedDeclarations) out += lines(r.style, rename);
      }
      return out;
    };
    const css = sheets.map(s => walk(s.cssRules, 0, true)).join("");
    if (rename) for (const e of mine) if (e.localName !== "iframe") e.style.cssText = lines(e.style, rename);
    return { css, fonts: fonts.join("\n") };
  };

  // ---- players. whatever link it was, it turns into the service's own little player
  // [its address, how tall it is unless they say]
  const PLAYERS = [
    [/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/, (u, q) => {
      const id = u.hostname.endsWith("youtu.be") ? u.pathname.replace(/^\/|\/$/g, "") : /^\/(?:embed|shorts|live|v)\/([\w-]+)/.exec(u.pathname)?.[1] ?? q.get("v");
      const one = /^[\w-]{6,20}$/.test(id || "") && id !== "videoseries", list = q.get("list");
      if (!one && !/^[\w-]{8,90}$/.test(list || "")) return null;
      const p = new URLSearchParams({ playsinline: "1" });
      for (const k of ["autoplay", "loop", "mute", "controls", "start", "end"]) if (/^\d{1,6}$/.test(q.get(k) ?? "")) p.set(k, q.get(k));
      for (const k of ["list", "playlist"]) if (/^[\w,-]{6,300}$/.test(q.get(k) ?? "")) p.set(k, q.get(k));
      const t = /^(\d{1,6})s?$/.exec(q.get("t") ?? "");
      if (t && !p.has("start")) p.set("start", t[1]);
      // youtube only repeats a list, so a single song has to be a list of itself
      if (one && p.get("loop") === "1" && !p.has("list") && !p.has("playlist")) p.set("playlist", id);
      return ["https://www.youtube-nocookie.com/embed/" + (one ? id : "videoseries") + "?" + p, 235];
    }],
    [/^open\.spotify\.com$/, (u, q) => { const m = /\/(track|album|playlist|artist|show|episode)\/(\w{10,40})/.exec(u.pathname); return m && [`https://open.spotify.com/embed/${m[1]}/${m[2]}${q.get("theme") === "0" ? "?theme=0" : ""}`, m[1] === "track" ? 152 : 352]; }],
    [/^(www\.|w\.|m\.|on\.)?soundcloud\.com$/, (u, q) => {
      // old codes still have http in there
      const url = (u.hostname === "w.soundcloud.com" ? q.get("url") || "" : u.origin + u.pathname).replace(/^http:/i, "https:").replace(/[?#].*$/, "");
      return /^https:\/\/(api\.|www\.|m\.)?soundcloud\.com\/[\w%:./-]+$/.test(url) ? ["https://w.soundcloud.com/player/?" + new URLSearchParams({ url, auto_play: q.get("auto_play") === "true" ? "true" : "false" }), 166] : null;
    }],
    [/(^|\.)vimeo\.com$/, (u, q) => {
      const m = /\/(?:video\/)?(\d{5,12})/.exec(u.pathname), p = new URLSearchParams();
      if (!m) return null;
      // h is the key of an unlisted one, it won't open without it
      if (/^[a-f\d]{6,32}$/i.test(q.get("h") ?? "")) p.set("h", q.get("h"));
      if (q.get("autoplay") === "1") p.set("autoplay", "1");
      return ["https://player.vimeo.com/video/" + m[1] + (p.size ? "?" + p : ""), 360];
    }],
    [/(^|\.)mixcloud\.com$/, (u, q) => {
      const feed = (/^\/widget\/iframe\/?$/.test(u.pathname) ? q.get("feed") ?? "" : u.pathname).replace(/^https?:\/\/(www\.)?mixcloud\.com/, "");
      return /^\/[\w%-]+\/(sets\/)?[\w%-]+\/?$/.test(feed) ? ["https://www.mixcloud.com/widget/iframe/?" + new URLSearchParams({ feed, autoplay: q.get("autoplay") === "1" ? "1" : "0", hide_cover: q.get("hide_cover") === "0" ? "0" : "1" }), 120] : null;
    }],
    [/^(embed\.)?music\.apple\.com$/, (u, q) => /^\/\w\w\/(album|playlist|song)\//.test(u.pathname) ? ["https://embed.music.apple.com" + u.pathname + (/^\d+$/.test(q.get("i") ?? "") ? "?i=" + q.get("i") : ""), 180] : null],
    [/(^|\.)bandcamp\.com$/, u => /^\/EmbeddedPlayer\//.test(u.pathname) ? ["https://bandcamp.com" + u.pathname, 120] : null],
    [/^((www|player|clips)\.)?twitch\.tv$/, (u, q) => {
      const own = u.hostname === "player.twitch.tv", path = u.pathname, parent = location.hostname;
      const clip = u.hostname === "clips.twitch.tv" ? /^\/embed\/?$/.test(path) ? q.get("clip") : path.slice(1).replace(/\/$/, "") : /^\/(?:\w+\/)?clip\/([\w-]+)\/?$/.exec(path)?.[1];
      if (/^[\w-]{5,100}$/.test(clip || "")) return ["https://clips.twitch.tv/embed?" + new URLSearchParams({ clip, parent }), 360];
      const video = own ? /^v?(\d+)$/.exec(q.get("video") ?? "")?.[1] : /^\/videos\/(\d+)/.exec(path)?.[1], channel = own ? q.get("channel") : /^\/(\w+)\/?$/.exec(path)?.[1];
      if (!video && !/^\w{1,30}$/.test(channel || "") || u.hostname === "clips.twitch.tv") return null;
      // it starts by itself unless it's told not to
      return ["https://player.twitch.tv/?" + new URLSearchParams({ ...(video ? { video: "v" + video } : { channel }), parent, autoplay: "false", muted: "false" }), 360];
    }],
    [/^((www|widget)\.)?deezer\.com$/, u => {
      const m = /^\/(?:[a-z]+\/)?(?:widget\/\w+\/)?(track|album|playlist|episode|podcast)\/(\d+)\/?$/i.exec(u.pathname), kind = m?.[1].toLowerCase();
      return m && [`https://widget.deezer.com/widget/dark/${kind === "podcast" ? "episode" : kind}/${m[2]}`, kind === "track" ? 100 : 300];
    }],
    [/^(www\.)?hearthis\.at$/, u => { const m = /^\/[\w-]+\/[\w-]+/.exec(u.pathname.replace(/^\/embed\/(\d+).*$/, "/embed/$1")); return m && [m[0].startsWith("/embed/") ? `https://hearthis.at${m[0]}/` : `https://hearthis.at${m[0].replace(/\/embed$/, "")}/embed/?hcolor=%230066cc`, 150]; }],
    [/^(www\.)?giphy\.com$/, u => { const m = /^\/(?:gifs\/(?:[^/]+-)?|embed\/)([a-z\d]{10,})\/?$/i.exec(u.pathname); return m && ["https://giphy.com/embed/" + m[1], 280]; }],
    [/^(www\.)?iheart\.com$/, u => /^\/(live|artist|playlist|podcast|play)\//.test(u.pathname) ? ["https://www.iheart.com" + u.pathname.replace(/\/$/, "") + "?embed=true", 220] : null],
    [/^geo\.dailymotion\.com$/, (u, q) => {
      const p = new URLSearchParams();
      for (const k of ["video", "playlist"]) if (/^[a-z\d]+$/i.test(q.get(k) ?? "")) p.set(k, q.get(k));
      return /^\/player\/[\w-]{3,40}\.html$/.test(u.pathname) && p.size ? ["https://geo.dailymotion.com" + u.pathname + "?" + p, 360] : null;
    }],
  ];
  // music with no face: a dot in the corner. it has to be there to play, whatever the theme says about players
  function hush(e) {
    for (const k of ["id", "width", "height"]) e.removeAttribute(k);
    e.className = "profile-player-background";
    e.style.cssText = "position:fixed!important;display:block!important;visibility:visible!important;width:1px!important;height:1px!important;left:0;bottom:0;margin:0;border:0;opacity:.01!important;pointer-events:none!important";
    e.tabIndex = -1;
    e.ariaHidden = "true";
    e.loading = "eager";
  }
  function player(f, opt) {
    let u, got = null;
    // old generators wrote & in the address as &amp; twice over, or as a bare ;
    const src = (f.getAttribute("src") || "").trim().replace(/&(?:amp;|;amp;|;)+/gi, "&").replace(/;(?=[a-z][\w-]*=)/gi, "&").replace(/([?&][^=&#]+=[^&#;]*);(?=[&#]|$)/gi, "$1");
    try { u = new URL(src, location.origin); } catch { return null; }
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    for (const [host, make] of PLAYERS) if (host.test(u.hostname)) { got = make(u, u.searchParams); break; }
    if (!got) return null;
    const e = document.createElement("iframe"), tube = got[0].startsWith("https://www.youtube"), loud = /[?&]auto_?play=(1|true)\b/.test(got[0]);
    e.setAttribute("sandbox", "allow-scripts allow-same-origin");
    e.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    e.referrerPolicy = "strict-origin-when-cross-origin";
    const w = f.getAttribute("width"), h = f.getAttribute("height");
    // zero by zero is how people put background music on a profile. it has to exist to play
    const quiet = /^0(px)?$/.test(w || "") && /^0(px)?$/.test(h || "") || /display\s*:\s*none/i.test(f.getAttribute("style") || "") || opt.theme && tube && loud;
    if (quiet) hush(e);
    else {
      // in a profile the theme may know its player by a class or an id
      if (opt.loose) attributes(f, e, "iframe", opt);
      e.classList.add("profile-player");
      e.width = /^(\d{1,4}|\d{1,3}%)$/.test(w || "") && parseInt(w) ? w : "100%";
      // a post is wider than a profile's column
      e.height = /^\d{1,4}$/.test(h || "") && +h >= 1 && +h <= 1080 ? h : tube && !opt.loose ? 315 : got[1];
      // a lazy one inside something hidden never loads, and there's often music in there
      e.loading = loud ? "eager" : "lazy";
      // weaker than a border from the theme
      e.setAttribute("frameborder", "0");
      if (opt.ids && tube) wait(e);
    }
    e.title = (f.getAttribute("title") || "").trim().slice(0, 100) || new URL(got[0]).hostname.split(".").at(-2) + " player";
    e.src = got[0];
    return e;
  }

  // ---- html
  // rf- and stx- are the app's own: a post dressed as our menu or button would fool people
  const NAME = /^(?!(?:rf|stx)-)[\p{L}\p{N}_-]{1,81}$/iu;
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
        if (s) to.style.cssText = s;
        // outside of a profile nothing may climb out of its place
        if (!opt.loose && !/^(static|relative)?$/.test(to.style.position)) to.style.removeProperty("position");
        if (opt.ids && tag !== "iframe" && /font|--/.test(s)) wait(to);
      } else if (/^(title|lang|dir|role)$/.test(name)) to.setAttribute(name, value.slice(0, 240));
      else if (/^(aria|data)-[\w-]{1,50}$/.test(name) && !/^data-(st[a-z]?(-|$)|rf|spaceten)/.test(name)) to.setAttribute(name, value.slice(0, 500));
      else if (/^(td|th)$/.test(tag) && /^(col|row)span$/.test(name) && /^\d{1,2}$/.test(value)) to.setAttribute(name, value);
      else if (tag === "th" && name === "scope" && /^(row|col)(group)?$/.test(value)) to.setAttribute(name, value);
      else if (tag === "details" && name === "open") to.setAttribute("open", "");
      else if (tag === "marquee" && (name === "direction" && /^(left|right|up|down)$/.test(value) || name === "behavior" && /^(scroll|slide|alternate)$/.test(value) || /^(loop|scrollamount|scrolldelay)$/.test(name) && /^-?\d{1,4}$/.test(value))) to.setAttribute(name, value);
      else if (tag === "font" && name === "color" && /^[\w#]{1,30}$/.test(value)) to.setAttribute(name, value);
      else if (tag === "font" && name === "size" && /^[+-]?[1-7]$/.test(value)) to.setAttribute(name, value);
      else if (tag === "font" && name === "face" && /^[\w ,'"-]{1,120}$/.test(value)) to.setAttribute(name, value);
      else if (/^(table|td|th|tr|col|img|hr|div|p|h[1-6]|caption)$/.test(tag) && /^(align|valign|width|height|border|cellpadding|cellspacing|bgcolor)$/.test(name) && /^[\w#%.]{1,20}$/.test(value)) to.setAttribute(name, value);
    }
    if (tag !== "font") return;
    // the site turns these into a style, with sizes of its own. what's in the style attribute is stronger
    const size = Number(from.getAttribute("size")), color = from.getAttribute("color"), face = from.getAttribute("face"), s = to.style;
    if (color && !s.color) s.color = color;
    if (Number.isInteger(size) && size >= 1 && size <= 7 && !s.fontSize) s.fontSize = (.7 + size * .16).toFixed(2) + "rem";
    if (/^[\w\s,-]{1,120}$/.test(face || "") && !s.fontFamily) {
      s.fontFamily = face;
      if (opt.ids) wait(to);
    }
  }
  // text -> { node, css, players }. opt.ids keeps ids (profiles), opt.loose allows position (profiles live in their own box),
  // opt.links makes plain addresses clickable, opt.marks draws **bold** and the rest, opt.theme is the theme's own code: a player that starts by itself there is background music
  R.html = (text, opt = {}) => {
    const out = { node: document.createDocumentFragment(), css: "", players: 0 };
    text = String(text ?? "");
    if (text.length > MAX.text) { out.node.append(R.T("слишком длинно, не показать", "too long to show")); return out; }
    // an inert document: nothing in it loads or runs
    const doc = new DOMParser().parseFromString("<body>" + text, "text/html");
    doc.querySelectorAll("style").forEach(s => { out.css += "\0" + s.textContent; });
    let nodes = 0, imgs = 0;
    const walk = (from, to, deep, links) => {
      for (const n of from.childNodes) {
        if (n.nodeType === 3) { to.append(links ? opt.marks && n.data.trim() ? R.marks(n.data) : R.text(n.data) : n.data); continue; }
        if (n.nodeType !== 1 || ++nodes > MAX.nodes || deep > MAX.deep) continue;
        const tag = n.localName;
        if (GONE.has(tag)) continue;
        if (tag === "iframe") {
          const p = out.players < MAX.iframe ? player(n, opt) : null;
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
          i.decoding = "async";
          i.alt = (n.getAttribute("alt") || "").slice(0, 240);
          i.src = src;
          to.append(i);
          continue;
        }
        if (tag === "source") {
          if (from.localName !== "picture") continue;
          const set = (n.getAttribute("srcset") || "").split(",").map(x => {
            const m = /^(\S+)(?:\s+(\d+(?:\.\d+)?x|\d+w))?$/.exec(x.trim()), a = m && address(m[1], false);
            return a ? a + (m[2] ? " " + m[2] : "") : "";
          }).filter(Boolean).join(", "), type = n.getAttribute("type") || "", media = n.getAttribute("media") || "";
          if (!set) continue;
          const s = document.createElement("source");
          if (/^image\/(png|jpe?g|gif|webp|avif)$/i.test(type)) s.type = type;
          if (media.length < 180 && /^[\w\s():.,%/-]+$/.test(media)) s.media = media;
          s.srcset = set;
          to.append(s);
          continue;
        }
        const e = document.createElement(TAGS.has(tag) ? tag : "span");
        attributes(n, e, tag, opt);
        if (tag === "blink") e.classList.add("st-profile-blink");
        if (tag === "a") {
          const h = n.getAttribute("href") || "";
          if (opt.ids && /^#[\p{L}\p{N}_-]+$/u.test(h)) e.setAttribute("href", h);
          else if (h.trim().startsWith("#")) {
            // a link to nowhere, people make buttons out of them. it used to take you home
            e.setAttribute("href", "#");
            e.onclick = x => x.preventDefault();
          } else {
            let u = null;
            try { u = new URL(h, location.origin); } catch {}
            if (h && u && /^https?:$/.test(u.protocol) && !u.username && !u.password) {
              const own = u.origin === location.origin;
              // a path like //somewhere.else alone would lead off the site, so it keeps its whole address. from the api only pictures open
              if (!own || !/^\/+api\//i.test(u.pathname) || MEDIA.test(u.pathname)) e.href = own && !u.pathname.startsWith("//") ? u.pathname + u.search + u.hash : u.href;
              if (!own || u.pathname.startsWith("/api/")) { e.target = "_blank"; e.rel = "noopener noreferrer nofollow ugc"; }
            }
          }
        }
        // an address inside a link is that link already, and code stays the way it was typed
        walk(n, e, deep + 1, links && !/^(a|code|pre|option)$/.test(tag));
        to.append(e);
      }
    };
    walk(doc.body, out.node, 0, !!opt.links);
    return out;
  };
  // ---- marks in blog posts and bulletins: **bold**, *slanted*, __under__, ~~gone~~, ||spoiler||, `code`, [words](address), > quotes.
  // the rules are the site's own to the letter, so a post reads the same here and there
  const STYLE = { "**": "strong", "*": "em", "__": "u", "~~": "s", "||": "spoiler" };
  const CODE = /(?<![\\`])`(?!`)(?<code>(?:\\[\\`]|[^\\`\r\n]|\\(?![\\`]))+)`(?!`)/;
  const MARK = [
    /\\(?<escaped>[\\*_~|>`[\]])/, CODE,
    /\[(?<label>[^\][\r\n]+)\]\((?<to>https?:\/\/(?:\\[)\\]|\([^\s<>"()]*\)|[^\\\s<>"()])+)\)/,
    /(?<![\p{L}\p{N}_@./-])(?<bare>(?:https?:\/\/|www\.)[^\s<>"']+)/u,
    /(?<run>\*+|_{2,}|~{2,}|\|{2,})/,
  ].map(r => r.source).join("|");
  const FENCE = /^```[\w+#.-]*[ \t]*\r?\n(?<block>(?:[^\r\n]*\r?\n)*?)^```[ \t]*(?=\r?$)/;
  const BLOCK = new RegExp(FENCE.source + "|" + /^(?<quote>(?:\*\*)?>[^\r\n]*(?:\r?\n>[^\r\n]*)*)/.source, "gm");
  const GUARD = new RegExp([FENCE, CODE, /<!--[\s\S]*?-->|<\/?[a-z](?:[^<>"']|"[^"]*"|'[^']*')*>|</].map(r => r.source).join("|"), "gim");
  const word = /[\p{L}\p{N}_]/u, solid = /\S/;
  // tags inside of code are only text. without a single real tag it isn't html at all ("i <3 you" is words), and the answer is empty
  R.guard = s => {
    s = String(s ?? "");
    let tags = false;
    const t = s.replace(GUARD, (x, ...more) => {
      if (x[0] !== "<") return x.replace(/&/g, "&amp;").replace(/</g, "&lt;");
      tags ||= /[a-z!/]/i.test(s[more.find(Number.isInteger) + 1] ?? "");
      return x;
    });
    return tags ? t : "";
  };
  // text -> a tree. cut: the end may be missing, then a spoiler nobody closed hides everything after it
  const tree = (text, cut, linked = true) => {
    const re = new RegExp(MARK, "giu"), top = [], open = [], now = () => open.at(-1)?.kids ?? top;
    let buf = "", at = 0;
    const flush = () => { if (buf) now().push({ t: "text", v: buf }); buf = ""; };
    for (let m = re.exec(text); m; m = re.exec(text)) {
      buf += text.slice(at, m.index);
      at = re.lastIndex;
      const { escaped, code, label, to, bare, run } = m.groups;
      if (escaped !== undefined) buf += escaped;
      else if (code !== undefined) { flush(); now().push({ t: "code", v: code.replace(/\\([\\`])/g, "$1") }); }
      else if (to !== undefined) { flush(); now().push(linked ? { t: "link", to: to.replace(/\\([)\\])/g, "$1"), kids: tree(label, cut, false), v: m[0] } : { t: "plain", v: m[0] }); }
      else if (bare !== undefined) {
        // marks right after an address close what's around it, they aren't part of it
        const end = /([*_~|]+)[.,!?;:]*$/.exec(bare);
        if (end && open.some(o => end[1].includes(o.mark))) re.lastIndex = at = m.index + end.index;
        buf += text.slice(m.index, at);
      } else {
        const before = text[m.index - 1] ?? "", after = text[at] ?? "";
        const opens = solid.test(after) && (run !== "__" || !word.test(before)), closes = solid.test(before) && (run !== "__" || !word.test(after));
        for (let x = run; x;) {
          const last = open.at(-1);
          if (last && closes && (x === last.mark || x.startsWith(last.mark) && x.startsWith("***") || last.mark === "||" && x === "||||")) {
            flush();
            open.pop();
            now().push({ t: "style", mark: last.mark, kids: last.kids });
            x = x.slice(last.mark.length);
            continue;
          }
          const mark = x === "***" ? "**" : x;
          if (!opens || !Object.hasOwn(STYLE, mark) || open.some(o => o.mark === mark)) { buf += x; break; }
          flush();
          open.push({ mark, kids: [] });
          x = x.slice(mark.length);
        }
      }
    }
    buf += text.slice(at);
    flush();
    while (open.length) {
      const o = open.pop();
      if (cut && o.mark === "||") now().push({ t: "style", ...o }); else now().push({ t: "plain", v: o.mark }, ...o.kids);
    }
    return top;
  };
  const words = list => list.map(x => x.v !== undefined && x.t !== "link" ? x.v : words(x.kids)).join("");
  const secret = list => list.some(x => x.t === "style" && (x.mark === "||" || secret(x.kids)));
  // closed, it's only as wide as what's in it. the words themselves come when you ask for them
  const spoiler = (make, wide) => {
    const b = R.el("button", { type: "button", className: "publication-spoiler", title: R.T("показать спойлер", "show the spoiler"), ariaLabel: R.T("показать спойлер", "show the spoiler"), style: `inline-size:${Math.min(Math.max(wide, 2), 60)}ch` });
    const box = R.el("span", { className: "publication-spoiler-frame" }, b);
    b.onclick = e => {
      e.preventDefault();
      e.stopPropagation();
      const open = R.el("span", { className: "publication-spoiler-revealed", tabIndex: -1 }, make());
      box.replaceChildren(open);
      if (!e.detail) open.focus({ preventScroll: true });
      R.move(open, [{ opacity: 0, filter: "blur(4px)" }, { opacity: 1, filter: "none" }], 180);
    };
    return box;
  };
  const leaf = (n, text, href) => href && text.trim() ? R.away(href, n) : n;
  const grow = (list, o) => list.map(x => {
    if (x.t === "style") {
      if (x.mark === "||") return spoiler(() => grow(x.kids, o), Math.max(...words(x.kids).split(/\r?\n/).map(s => s.length)));
      return R.el(STYLE[x.mark], {}, grow(x.kids, o));
    }
    if (x.t === "link") {
      const inner = { links: o.links, auto: false };
      let ok = false;
      try { const u = new URL(x.to); ok = !u.username && !u.password; } catch {}
      if (!ok) return x.v;
      if (!o.links) return grow(x.kids, inner);
      // a spoiler can't open inside of a link, so the link goes inside of the spoiler
      return secret(x.kids) ? grow(x.kids, { ...inner, href: x.to }) : R.away(x.to, grow(x.kids, inner));
    }
    if (x.t === "code") return leaf(R.el("code", { textContent: x.v }), x.v, o.href);
    return o.href ? leaf(x.v, x.v, o.href) : o.auto && x.t === "text" ? R.text(x.v) : x.v;
  });
  // flat: for the lists, everything in one line and nothing to click but spoilers
  R.marks = (text, { flat = false } = {}) => {
    const out = document.createDocumentFragment(), s = String(text ?? "");
    const line = t => { if (t) out.append(...grow(tree(t, flat), { links: !flat, auto: !flat }).flat(9)); };
    let at = 0;
    for (const m of s.matchAll(BLOCK)) {
      const { block, quote } = m.groups;
      line(s.slice(at, m.index).replace(/\r?\n$/, ""));
      if (flat) out.append(" ");
      if (block !== undefined) {
        const code = R.el("code", { textContent: block.replace(/\r?\n$/, "") });
        out.append(flat ? code : R.el("pre", { className: "publication-code" }, code));
      } else {
        const ended = quote.endsWith("||"), folds = quote.startsWith("**>") && (ended || flat);
        const inner = (folds && ended ? quote.slice(0, -2) : quote).replace(/^(?:\*\*)?>[ \t]?/gm, "");
        const make = () => grow(tree(inner, flat), { links: !flat, auto: !flat });
        if (flat) out.append(...(folds ? [spoiler(make, 12)] : make().flat(9)));
        else {
          const q = R.el("blockquote", { className: "publication-quote" }, make());
          out.append(folds ? R.el("details", { className: "publication-quote-details" }, R.el("summary", { textContent: R.T("показать цитату", "show the quote") }), q) : q);
        }
      }
      if (flat) out.append(" ");
      at = m.index + m[0].length;
      at += s.startsWith("\r\n", at) ? 2 : s[at] === "\n" ? 1 : 0;
    }
    line(s.slice(at));
    return out;
  };
  // is there anything to draw at all, roughly
  R.marked = s => /\*|__|~~|\|\||`|\]\(|^>/m.test(String(s ?? ""));
  // what it looks like in a post with a look of its own too, so it's here and not with the rest of the styles. a theme can say otherwise
  R.marksCss = `:where(.rf-body,.st-body) img[src^='/api/v1/media/']:not(a *,button *,summary *){cursor:zoom-in}
:where(.publication-code){margin:.5em 0;padding:.5em .7em;border-radius:8px;background:#78869b25;white-space:pre;overflow-x:auto}
:where(.publication-quote,.publication-quote-details){margin:.5em 0;padding:.35em .8em;border-inline-start:3px solid #5488c9;border-radius:0 8px 8px 0;background:#5488c918;white-space:pre-wrap}
:where(.publication-quote-details .publication-quote){margin:.3em 0 0;padding:0;border:0;background:none}
:where(.publication-quote-details summary){cursor:pointer}
:where(.publication-spoiler-frame){display:inline-block;max-inline-size:100%;margin-inline:.1em;vertical-align:bottom}
:where(.publication-spoiler){appearance:none;max-inline-size:100%;block-size:1.25em;margin:0;padding:0;border:0;border-radius:5px;font:inherit;color:inherit;cursor:pointer;vertical-align:-.25em;background:radial-gradient(circle,currentColor .7px,transparent 1px) 0 0/5px 5px,radial-gradient(circle,currentColor .6px,transparent .9px) 2px 3px/7px 6px,#78869b40;opacity:.62;transition:opacity .15s}
:where(.publication-spoiler:hover){opacity:.85}
:where(.publication-spoiler:focus-visible,.publication-spoiler-revealed:focus-visible){outline:2px solid #5488c9;outline-offset:2px}`;

  // a post: html if there's some in it, and line breaks the way they were typed. marks: only blog posts and bulletins have them
  R.body = (text, cls = "rf-body", marks = false) => {
    let s = String(text ?? "");
    if (marks) { const t = R.guard(s); if (!t) return R.div(cls + " lines", R.marks(s)); s = t; }
    else if (!/<[a-z!/][^>]*>/i.test(s)) return R.div(cls + " lines", R.text(s));
    const { node } = R.html(s, { links: true, marks });
    const box = R.div(cls + (/<(p|br|div|table|h\d|ul|ol|blockquote)\b/i.test(s) ? "" : " lines"), node);
    // a margin or a transform can't carry it over the buttons around. a post with a look of its own already sits in a box
    if (cls === "rf-body") box.style.contain = "paint";
    // a picture in the text opens like the ones under it. not the tiny ones, those are part of a line, and not in a link
    box.addEventListener("click", x => {
      const i = x.target;
      if (!i.matches("img[src^='/api/v1/media/']") || i.closest("a,button,summary") || i.clientWidth < 60 && i.naturalWidth <= i.clientWidth) return;
      x.preventDefault();
      st.view?.(i.getAttribute("src"), [...box.querySelectorAll("img[src^='/api/v1/media/']")].filter(pic => !pic.closest("a,button,summary") && (pic.clientWidth >= 60 || pic.naturalWidth > pic.clientWidth)).map(pic => pic.src));
    });
    return box;
  };
})();
