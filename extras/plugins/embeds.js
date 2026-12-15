// @name ru: видео и музыка из ссылок
// @name en: video and music from links
// @about ru: ссылка на youtube, vimeo, spotify или soundcloud сразу показывает плеер под постом
// @about en: a youtube, vimeo, spotify or soundcloud link shows its player right under the post
// @more ru: находит в постах, комментах и сообщениях ссылки на youtube, vimeo, spotify и soundcloud и ставит под текстом их плеер. не больше трёх на пост, сами не играют, грузятся только когда докрутишь. ютуб открывается в режиме без куки. сама ссылка остаётся как была.
// @more en: finds youtube, vimeo, spotify and soundcloud links in posts, comments and messages and puts their player under the text. three per post at most, they never start by themselves and only load once you scroll to them. youtube runs in its no-cookie mode. the link itself stays as it was.
// @tags ru: музыка, видео
// @tags en: music, video
// @author: fucksynth
// @version: 1.2
let live = true;
// where people's text sits: the site, our pages, our chat, the phone's post page and chat
const CHAT = ".stx-t, #stm-chat .m .b>span", PHONE = "#stm-entry .body";
const CUT = ".blog-entry-text, .rf-post .rf-cut";
const BODY = [".st-body, .bubble-text, .rf-body, .rf-ctext, #stm-entry .c .txt", CUT, CHAT, PHONE].join(", ");
const MAX = 3;

// "1h2m3s", "90s" or "90" into seconds
const secs = t => {
  if (!t) return 0;
  if (/^\d+$/.test(t)) return +t;
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
};
// an address into { src, tall } or nothing. tall: a fixed height instead of 16:9
const pick = raw => {
  let u;
  try { u = new URL(raw); } catch { return null; }
  // the site sends outside links through /leave?to=
  if (u.origin === location.origin && u.pathname === "/leave") return pick(u.searchParams.get("to") ?? "");
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const path = u.pathname;
  let m, id;
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = path === "/watch" ? u.searchParams.get("v") : (m = /^\/(?:shorts|embed|live|v)\/([\w-]{11})(?:[/?]|$)/.exec(path)) && m[1];
  } else if (host === "youtu.be") {
    id = path.slice(1).split("/")[0];
  }
  if (id) {
    if (!/^[\w-]{11}$/.test(id)) return null;
    const start = secs(u.searchParams.get("t") ?? u.searchParams.get("start") ?? "");
    return { src: "https://www.youtube-nocookie.com/embed/" + id + "?rel=0" + (start ? "&start=" + start : "") };
  }
  if (host === "vimeo.com" && (m = /^\/(\d+)(?:\/([0-9a-f]+))?\/?$/.exec(path)) || host === "player.vimeo.com" && (m = /^\/video\/(\d+)\/?$/.exec(path))) {
    // unlisted videos carry a hash, the player needs it too
    const h = m[2] ?? u.searchParams.get("h");
    return { src: "https://player.vimeo.com/video/" + m[1] + (h && /^[0-9a-f]+$/.test(h) ? "?h=" + h : "") };
  }
  if (host === "open.spotify.com" && (m = /^\/(?:intl-[\w-]+\/)?(?:embed\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]{22})\/?$/.exec(path))) {
    return { src: "https://open.spotify.com/embed/" + m[1] + "/" + m[2], tall: m[1] === "track" || m[1] === "episode" ? 152 : 352 };
  }
  // a track is /user/track, a playlist /user/sets/name. short on.soundcloud.com links can't be played in place
  if (host === "soundcloud.com" && (m = /^\/([\w-]+)\/((?:sets\/)?[\w-]+)\/?$/.exec(path)) && !/^(discover|stream|search|you|upload|charts|pages|settings)$/.test(m[1])) {
    const set = m[2].startsWith("sets/");
    return { src: "https://w.soundcloud.com/player/?url=" + encodeURIComponent("https://soundcloud.com/" + m[1] + "/" + m[2]) + "&auto_play=false&visual=false&show_comments=false", tall: set ? 300 : 166 };
  }
  return null;
};

// every link in a body: real ones and ones that are just text.
// ascii only, so "https://youtu.be/xxxxxxxxxxxкруто" still ends at the id
const URLS = /https?:\/\/[\w\-.~:/?#[\]@!$&()*+,;=%]+/g;
const find = body => {
  const out = [], seen = new Set();
  const add = raw => {
    const e = pick(raw.replace(/[)\].,!?;:»"']+$/, ""));
    if (e && !seen.has(e.src) && out.length < MAX) {
      seen.add(e.src);
      out.push(e);
    }
  };
  for (const a of body.querySelectorAll("a[href]")) {
    if (out.length >= MAX) return out;
    add(a.href);
  }
  // a list shows only the start of a post, and an address cut in half leads to someone else's video.
  // youtube and spotify ids have a fixed length and fail by themselves, the other two don't
  const cut = body.matches(CUT) && body.textContent.length > 200;
  // text node by node: textContent glues paragraphs, "vimeo.com/123" + "456" would make a wrong id
  const w = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  for (let n; out.length < MAX && (n = w.nextNode());)
    if (n.data.includes("http")) {
      // a link's own words are often shortened, its address was already read above
      const a = n.parentElement.closest("a[href]");
      if (a && body.contains(a)) continue;
      for (const m of n.data.matchAll(URLS))
        if (!cut || !/vimeo|soundcloud/i.test(m[0]) || /[^\s.…]/.test(n.data.slice(m.index + m[0].length))) add(m[0]);
    }
  return out;
};
const frame = e => {
  const f = document.createElement("iframe");
  f.src = e.src;
  f.loading = "lazy";
  f.allowFullscreen = true;
  f.setAttribute("allow", "encrypted-media; picture-in-picture; fullscreen; clipboard-write");
  f.referrerPolicy = "strict-origin-when-cross-origin";
  f.title = new URL(e.src).hostname;
  // inline, so it looks the same inside custom profiles where our css doesn't go.
  // color-scheme: on a dark page the browser puts white behind a frame that didn't ask for dark, you'd see it in the corners
  f.style.cssText = "display:block;width:100%;border:0;border-radius:12px;color-scheme:light;" + (e.tall ? "height:" + e.tall + "px" : "height:100%");
  if (e.tall) return f;
  const w = document.createElement("div");
  w.style.cssText = "width:100%;aspect-ratio:16/9";
  w.append(f);
  return w;
};

// body -> { box, text it was built from, what's in the box }. weak, a page you left takes its bodies with it
const done = new WeakMap();
// every box we made, to take them back when the plugin goes off
const boxes = new Set();
// only the text itself and the spot it stands in are watched, not the page
const mo = new MutationObserver(list => {
  const again = new Set();
  for (const r of list) {
    const e = r.target.nodeType === 3 ? r.target.parentElement : r.target;
    const body = e?.closest && outer(e);
    if (body) { again.add(body); continue; }
    // a comment being edited: its text is out for a while, the player goes with it
    for (const n of r.removedNodes) if (done.has(n) && !n.isConnected) {
      done.get(n).box?.remove();
      done.delete(n);
    }
    for (const n of e?.children ?? []) if (n.matches(BODY)) again.add(n);
  }
  again.forEach(build);
});
// a body inside a body (quoted bits) is handled by the outer one
const outer = e => {
  let b = e.closest(BODY);
  for (let p; b && (p = b.parentElement?.closest(BODY));) b = p;
  return b;
};
function build(body) {
  // the preview under the editor is redrawn while you type, a player there would reload all the time
  if (!live || !body.isConnected || outer(body) !== body || body.closest(".rf-preview")) return;
  const old = done.get(body), text = body.textContent + "\n" + [...body.querySelectorAll("a[href]")].map(a => a.href).join(" ");
  if (!old) {
    mo.observe(body, { childList: true, subtree: true, characterData: true });
    mo.observe(body.parentNode, { childList: true });
  }
  const list = old?.text === text ? null : find(body), sig = list ? list.map(e => e.src).join(" ") : old.sig;
  if (old && old.sig === sig) {
    old.text = text;
    // the site redrew next to it and lost our box, put it back
    if (old.box && old.box.parentNode !== body.parentNode) body.after(old.box);
    return;
  }
  old?.box?.remove();
  let box = null;
  if (list.length) {
    box = document.createElement("div");
    box.className = "stp-embeds";
    // a bubble is as wide as what's in it, so there the box says how wide it wants to be. the phone's post has its text inset
    box.style.cssText = "display:flex;flex-direction:column;gap:8px;box-sizing:border-box;clear:both;" +
      (body.matches(CHAT) ? "width:400px;max-width:100%;margin:6px 0 2px" : body.matches(PHONE) ? "max-width:480px;margin:10px 16px 0" : "width:100%;max-width:480px;margin:8px 0");
    list.forEach(e => box.append(frame(e)));
    body.after(box);
    boxes.forEach(b => b.deref() || boxes.delete(b));
    boxes.add(new WeakRef(box));
  }
  done.set(body, { box, text, sig });
}

// right as a text appears, before it's drawn, so nothing jumps a frame later
spaceten.each(BODY, build);
// profiles and dressed up posts live in an open shadow root, document-wide lookups don't see in there
const rooms = new MutationObserver(list => {
  for (const r of list) for (const n of r.addedNodes) if (n.nodeType === 1 && n.isConnected) {
    if (n.matches(BODY)) build(n);
    n.querySelectorAll(BODY).forEach(build);
  }
});
spaceten.each(".st-layout-boundary, .rf-stage, .rf-themed", host => {
  // the site opens its box a moment after the host shows up. longer and longer waits, then give up
  const enter = (wait = 50) => {
    const sh = host.shadowRoot;
    if (!live || !host.isConnected) return;
    if (!sh) return void (wait < 10000 && setTimeout(enter, wait, wait * 2));
    rooms.observe(sh, { childList: true, subtree: true });
    sh.querySelectorAll(BODY).forEach(build);
  };
  enter();
});
spaceten.undo(() => {
  live = false;
  mo.disconnect();
  rooms.disconnect();
  boxes.forEach(b => b.deref()?.remove());
  boxes.clear();
});
