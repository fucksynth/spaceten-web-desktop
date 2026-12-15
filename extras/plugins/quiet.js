// @name ru: без автозапуска музыки
// @name en: no music autoplay
// @about ru: плееры в чужих профилях молчат, пока сам не нажмёшь
// @about en: players on other people's profiles stay quiet until you press play
// @more ru: встроенные плееры в чужих профилях больше не начинают играть сами. нажал play — играет.
// @more en: embedded players on other people's profiles stop starting by themselves. you press play, it plays.
// @tags ru: музыка
// @tags en: music
// @author: fucksynth
// @version: 1.3
let live = true;
// what we took away from a player, to give it back when the plugin goes
const took = new WeakMap();
const hush = f => {
  let u;
  try { u = new URL(f.src); } catch { return; }
  // both kinds of player: the one you see and the 1x1 one for background music
  const ours = f.matches(".profile-player, .profile-player-background");
  // twitch starts by itself unless it's told not to
  const twitch = ours && /^(player|clips)\.twitch\.tv$/.test(u.hostname) && !u.searchParams.has("autoplay");
  const on = ["autoplay", "auto_play", "autoStart"].filter(k => /^(1|true)$/i.test(u.searchParams.get(k) ?? ""));
  // some players start on their own without saying so in the address. without the permission they wait for a click
  const allow = f.getAttribute("allow") ?? "";
  const loud = ours && /(^|;)\s*autoplay\b/i.test(allow);
  if (!on.length && !loud && !twitch) return;
  on.forEach(k => u.searchParams.set(k, u.searchParams.get(k) === "1" ? "0" : "false"));
  if (twitch) u.searchParams.set("autoplay", "false");
  if (loud) {
    const now = allow.split(";").filter(x => !/^\s*autoplay\b/i.test(x)).join(";");
    took.set(f, { allow, now });
    f.setAttribute("allow", now);
  }
  // a new address or the same one again, either way it reloads with the new rules
  f.src = u.href;
};
// only look at what changed, not every iframe on every mutation (themed profiles can be busy)
const seen = list => {
  for (const r of list) {
    if (r.type === "attributes") { if (r.target.localName === "iframe") hush(r.target); continue; }
    for (const n of r.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.localName === "iframe") hush(n);
      else n.querySelectorAll("iframe").forEach(hush);
    }
  }
};
// custom profiles live in a shadow root, regular ones right on the page. on our pages all of them do, and posts with their own look too
const roots = new Map();
function look(host) {
  if (roots.has(host)) return;
  // profiles you already left don't need watching
  roots.forEach((o, h) => h.isConnected || (o.disconnect(), roots.delete(h)));
  const root = host.shadowRoot;
  root.querySelectorAll("iframe").forEach(hush);
  const o = new MutationObserver(seen);
  o.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  roots.set(host, o);
}
const timers = new Set();
spaceten.each(".st-layout-boundary, .rf-stage, .rf-themed", el => {
  // the site attaches the shadow root right on mount, so this rarely waits. give up after a few seconds
  let tries = 100;
  const wait = () => {
    if (!live || !el.isConnected) return;
    if (el.shadowRoot) return look(el);
    if (tries--) { const t = setTimeout(() => { timers.delete(t); wait(); }, 50); timers.add(t); }
  };
  wait();
});
spaceten.each("iframe", hush);
// the page can reuse an iframe and just swap its address when you go from one profile to another
const page = new MutationObserver(seen);
page.observe(document, { subtree: true, attributes: true, attributeFilter: ["src"] });
spaceten.undo(() => {
  live = false;
  page.disconnect();
  timers.forEach(clearTimeout);
  timers.clear();
  // whatever is on now isn't restarted, but the next thing in the same player may play again
  for (const r of [document, ...[...roots.keys()].map(h => h.shadowRoot)]) r.querySelectorAll("iframe").forEach(f => {
    const t = took.get(f);
    if (t && f.getAttribute("allow") === t.now) f.setAttribute("allow", t.allow);
  });
  roots.forEach(o => o.disconnect());
  roots.clear();
});
