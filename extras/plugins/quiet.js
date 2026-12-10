// @name ru: без автозапуска музыки
// @name en: no music autoplay
// @about ru: плееры в чужих профилях молчат, пока сам не нажмёшь
// @about en: players on other people's profiles stay quiet until you press play
// @more ru: встроенные плееры в чужих профилях больше не начинают играть сами. нажал play — играет.
// @more en: embedded players on other people's profiles stop starting by themselves. you press play, it plays.
// @tags ru: музыка
// @tags en: music
// @author: fucksynth
// @version: 1.0
const hush = f => {
  let u;
  try { u = new URL(f.src); } catch { return; }
  const on = ["autoplay", "auto_play", "autoStart"].filter(k => /^(1|true)$/i.test(u.searchParams.get(k) ?? ""));
  if (!on.length) return;
  on.forEach(k => u.searchParams.set(k, u.searchParams.get(k) === "1" ? "0" : "false"));
  f.src = u.href;
};
const roots = new WeakSet();
function look(root) {
  root.querySelectorAll("iframe").forEach(hush);
  if (roots.has(root)) return;
  roots.add(root);
  const o = new MutationObserver(() => look(root));
  o.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  spaceten.undo(() => o.disconnect());
}
// custom profiles sit in a shadow root, regular ones right on the page
spaceten.each(".st-layout-boundary", el => {
  const wait = () => el.shadowRoot ? look(el.shadowRoot) : el.isConnected && setTimeout(wait, 50);
  wait();
});
spaceten.each("iframe", hush);
