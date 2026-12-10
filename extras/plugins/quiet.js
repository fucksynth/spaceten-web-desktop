// @name ru: без автозапуска музыки
// @name en: no music autoplay
// @about ru: плееры в чужих профилях молчат, пока сам не нажмёшь
// @about en: players on other people's profiles stay quiet until you press play
// @more ru: встроенные плееры в чужих профилях больше не начинают играть сами. нажал play — играет.
// @more en: embedded players on other people's profiles stop starting by themselves. you press play, it plays.
// @tags ru: музыка
// @tags en: music
// @author: fucksynth
// @version: 1.1
let live = true;
const hush = f => {
  let u;
  try { u = new URL(f.src); } catch { return; }
  const on = ["autoplay", "auto_play", "autoStart"].filter(k => /^(1|true)$/i.test(u.searchParams.get(k) ?? ""));
  // some players start on their own without saying so in the address. without the permission they wait for a click
  const allow = f.getAttribute("allow") ?? "";
  const loud = f.matches(".profile-player") && /(^|;)\s*autoplay\b/i.test(allow);
  if (!on.length && !loud) return;
  on.forEach(k => u.searchParams.set(k, u.searchParams.get(k) === "1" ? "0" : "false"));
  if (loud) f.setAttribute("allow", allow.split(";").filter(x => !/^\s*autoplay\b/i.test(x)).join(";"));
  // a new address or the same one again, either way it reloads with the new rules
  f.src = u.href;
};
// custom profiles live in a shadow root, regular ones right on the page
const roots = new Map();
function look(host) {
  const root = host.shadowRoot;
  root.querySelectorAll("iframe").forEach(hush);
  if (roots.has(host)) return;
  // profiles you already left don't need watching
  roots.forEach((o, h) => h.isConnected || (o.disconnect(), roots.delete(h)));
  const o = new MutationObserver(() => root.querySelectorAll("iframe").forEach(hush));
  o.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  roots.set(host, o);
}
spaceten.each(".st-layout-boundary", el => {
  const wait = () => live && (el.shadowRoot ? look(el) : el.isConnected && setTimeout(wait, 50));
  wait();
});
spaceten.each("iframe", hush);
spaceten.undo(() => {
  live = false;
  roots.forEach(o => o.disconnect());
  roots.clear();
});
