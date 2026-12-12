// @name ru: видео и музыка из ссылок
// @name en: video and music from links
// @about ru: ссылка на youtube, vimeo, spotify или soundcloud сразу показывает плеер под постом
// @about en: a youtube, vimeo, spotify or soundcloud link shows its player right under the post
// @more ru: находит в постах, комментах и сообщениях ссылки на youtube, vimeo, spotify и soundcloud и ставит под текстом их плеер. не больше трёх на пост, сами не играют, грузятся только когда докрутишь. ютуб открывается в режиме без куки. сама ссылка остаётся как была.
// @more en: finds youtube, vimeo, spotify and soundcloud links in posts, comments and messages and puts their player under the text. three per post at most, they never start by themselves and only load once you scroll to them. youtube runs in its no-cookie mode. the link itself stays as it was.
// @tags ru: музыка, видео
// @tags en: music, video
// @author: fucksynth
// @version: 1.1
let live = true;
const BODY = ".st-body, .blog-entry-text, .bubble-text";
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
  if (host === "open.spotify.com" && (m = /^\/(?:intl-[\w-]+\/)?(?:embed\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)\/?$/.exec(path))) {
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
  // text node by node: textContent glues paragraphs, "vimeo.com/123" + "456" would make a wrong id
  const w = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  for (let n; out.length < MAX && (n = w.nextNode());)
    if (n.data.includes("http")) for (const m of n.data.matchAll(URLS)) add(m[0]);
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
  // inline, so it looks the same inside custom profiles where our css doesn't go
  f.style.cssText = "display:block;width:100%;border:0;border-radius:8px;" + (e.tall ? "height:" + e.tall + "px" : "height:100%");
  if (e.tall) return f;
  const w = document.createElement("div");
  w.style.cssText = "width:100%;aspect-ratio:16/9";
  w.append(f);
  return w;
};

// body -> { box, text it was built from, what's in the box }
const done = new Map();
const build = body => {
  const old = done.get(body), text = body.textContent + "\n" + [...body.querySelectorAll("a[href]")].map(a => a.href).join(" ");
  if (old && old.text === text) {
    // the site redrew next to it and lost our box, put it back
    if (old.box && !old.box.isConnected) body.after(old.box);
    return;
  }
  const list = find(body), sig = list.map(e => e.src).join(" ");
  if (old && old.sig === sig) return void (old.text = text);
  old?.box?.remove();
  let box = null;
  if (list.length) {
    box = document.createElement("div");
    box.className = "stp-embeds";
    box.style.cssText = "display:flex;flex-direction:column;gap:8px;width:100%;max-width:480px;margin:8px 0;clear:both";
    list.forEach(e => box.append(frame(e)));
    body.after(box);
  }
  done.set(body, { box, text, sig });
};

// custom profiles live in an open shadow root, document-wide lookups don't see in there
const hosts = new Set();
let queued = 0;
const later = () => { queued ||= requestAnimationFrame(pass); };
const OPTS = { childList: true, subtree: true, characterData: true };
// our own boxes going in (and anything inside them) don't need a new pass
const ours = r => {
  const n = r.target.nodeType === 1 ? r.target : r.target.parentElement;
  if (n?.closest(".stp-embeds")) return true;
  return r.type === "childList" && !r.removedNodes.length && r.addedNodes.length > 0 && [...r.addedNodes].every(x => x.classList?.contains("stp-embeds"));
};
const mo = new MutationObserver(list => { if (!list.every(ours)) later(); });
const observe = () => {
  mo.disconnect();
  if (document.documentElement) mo.observe(document.documentElement, OPTS);
  hosts.forEach(h => h.shadowRoot && mo.observe(h.shadowRoot, OPTS));
};
function pass() {
  queued = 0;
  if (!live) return;
  let gone = false;
  hosts.forEach(h => h.isConnected || (hosts.delete(h), gone = true));
  if (gone) observe();
  done.forEach((d, body) => {
    if (body.isConnected) return;
    d.box?.remove();
    done.delete(body);
  });
  for (const r of [document, ...[...hosts].map(h => h.shadowRoot).filter(Boolean)])
    for (const body of r.querySelectorAll(BODY)) {
      // a body inside a body (quoted bits) is handled by the outer one
      if (body.parentElement?.closest(BODY)) continue;
      build(body);
    }
}
spaceten.each(".st-layout-boundary", host => {
  const wait = () => {
    if (!live) return;
    if (host.shadowRoot) {
      hosts.add(host);
      mo.observe(host.shadowRoot, OPTS);
      later();
    } else if (host.isConnected) setTimeout(wait, 50);
  };
  wait();
});
observe();
later();
spaceten.undo(() => {
  live = false;
  mo.disconnect();
  cancelAnimationFrame(queued);
  done.forEach(d => d.box?.remove());
  done.clear();
});
