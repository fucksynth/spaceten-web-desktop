// the settings panel that slides out from the right. lives in a closed shadow root, so the site's css can't mess it up and it can't mess up the site
(() => {
  const st = window.__st;
  if (!st) return;

  const T = {
    ru: { open: "настройки (ctrl+,)", title: "настройки", close: "закрыть", sound: "звук", volume: "громкость", beeps: "звуки сайта", theme: "тема", plugins: "плагины", none: "пока пусто", update: "обновить", wait: "качаю…", bad: "не скачался, попробуй позже",
      alerts: "уведомления", notify: "показывать", text: "текст сообщений", chime: "со звуком", blocked: "выключены в windows, включить", window: "окно", zoom: "масштаб", auto: "запускать вместе с windows", tray: "крестик прячет в трей", github: "темы и плагины с github", inside: "github не ответил, список из программы", soon: "есть новая версия, поставлю, как отвлечёшься", stuck: "не могу обновиться в этой папке" },
    en: { open: "settings (ctrl+,)", title: "settings", close: "close", sound: "sound", volume: "volume", beeps: "site sounds", theme: "theme", plugins: "plugins", none: "nothing here yet", update: "update", wait: "downloading…", bad: "didn't download, try later",
      alerts: "notifications", notify: "show them", text: "message text", chime: "with sound", blocked: "off in windows, turn on", window: "window", zoom: "zoom", auto: "start with windows", tray: "x hides to tray", github: "themes and plugins from github", inside: "github didn't answer, using the built-in list", soon: "got a new version, i'll install it once you're idle", stuck: "can't update in this folder" },
  };
  const LIGHT = { dark: false, bg: "#f3f3f3", card: "#ffffff", raised: "#f0f0f0", line: "#dcdcdc", text: "#111111", muted: "#6b6b6b", accent: "#1751d5" };
  const CSS = `
:host{all:initial}
*{box-sizing:border-box}
#tab{position:fixed;right:0;top:50%;width:9px;height:54px;margin-top:-27px;padding:0;border:1px solid var(--line);border-right:0;background:var(--card);cursor:pointer;z-index:2147483646;opacity:.55;transition:width .12s,opacity .12s}
#tab::before{content:"";position:absolute;left:3px;top:17px;bottom:17px;width:1px;background:var(--muted)}
#tab:hover,#tab:focus-visible{width:18px;opacity:1}
#tab[hidden],#veil[hidden]{display:none}
#veil{position:fixed;inset:0;z-index:2147483646}
aside{position:fixed;right:0;top:0;bottom:0;width:min(300px,100vw);display:flex;flex-direction:column;background:var(--card);color:var(--text);border-left:1px solid var(--line);font:13px/1.45 system-ui,"Segoe UI",sans-serif;text-align:left;z-index:2147483647;transform:translateX(100%);visibility:hidden;transition:transform .16s ease-out,visibility 0s .16s;color-scheme:light}
aside.dark{color-scheme:dark}
aside.on{transform:none;visibility:visible;transition:transform .16s ease-out}
@media(prefers-reduced-motion:reduce){aside,aside.on,#tab{transition:none}}
header,footer{display:flex;align-items:center;justify-content:space-between;gap:10px;flex:none;padding:0 16px;height:44px;border-bottom:1px solid var(--line)}
footer{height:auto;padding:9px 16px;border:0;border-top:1px solid var(--line);color:var(--muted);font-size:12px}
main{flex:1;min-height:0;overflow:auto;padding:4px 16px 20px;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
h2{font:inherit;color:var(--muted);margin:16px 0 4px}
button{font:inherit;color:inherit;background:none;border:0;border-radius:0;padding:0;cursor:pointer;text-align:left}
button:hover{text-decoration:underline;text-underline-offset:3px}
:focus-visible{outline:1px solid var(--text);outline-offset:2px}
.f{display:flex;align-items:center;gap:10px;min-height:28px}
.f>span:first-child{flex:1;min-width:0}
label.f{cursor:pointer}
input[type=range]{width:118px;height:18px;margin:0;appearance:none;background:none;cursor:pointer}
input[type=range]::-webkit-slider-runnable-track{height:1px;background:var(--muted)}
input[type=range]::-webkit-slider-thumb{appearance:none;width:7px;height:15px;margin-top:-7px;background:var(--text)}
input[type=checkbox]{margin:0;width:14px;height:14px;accent-color:var(--text);flex:none;cursor:inherit}
output{width:30px;text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}
.t{display:flex;align-items:center;gap:10px;width:100%;min-height:28px}
.t i{display:flex;width:36px;height:16px;flex:none;border:1px solid var(--line)}
.t i b{flex:1}
.t[aria-checked=true]{text-decoration:underline;text-underline-offset:3px}
.p{padding:5px 0}
.p small{display:block;font-size:12px;color:var(--muted);margin-right:24px}
.p button{font-size:12px;color:var(--muted);text-decoration:underline;text-underline-offset:3px}
.off{opacity:.45}
.z button{width:22px;text-align:center}
.z output{width:40px;text-align:center;color:inherit}`;

  let root, box, tab, veil, state = null, open = false;

  // tiny helper so we don't write createElement fifty times
  function el(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k in e && k !== "list" ? (e[k] = v) : e.setAttribute(k, v);
    e.append(...kids.filter(x => x !== null && x !== undefined));
    return e;
  }
  const set = (key, value) => st.say({ t: "set", key, value });

  function colors() {
    const p = st.palette?.() ?? LIGHT;
    for (const k of ["bg", "card", "raised", "line", "text", "muted", "accent"]) {
      box.style.setProperty("--" + k, p[k]);
      tab.style.setProperty("--" + k, p[k]);
    }
    box.classList.toggle("dark", !!p.dark);
  }

  function draw() {
    if (!state || !box) return;
    const w = T[state.lang] ?? T.en, name = x => x?.[state.lang] ?? x?.en ?? "";
    const slider = (key, title) => {
      const out = el("output", {}, String(Math.round(state[key] * 100)));
      const r = el("input", { type: "range", min: 0, max: 100, value: Math.round(state[key] * 100), ariaLabel: title });
      r.oninput = () => {
        out.value = r.value;
        state[key] = r.value / 100;
        // you hear it right away, the app saves it once you let go
        window.__stv?.(state.volume, state.sounds);
      };
      r.onchange = () => set(key, state[key]);
      return el("label", { className: "f" }, el("span", {}, title), r, out);
    };
    const check = (key, title, off) => {
      const c = el("input", { type: "checkbox", checked: state[key], disabled: !!off });
      c.onchange = () => set(key, c.checked);
      return el("label", { className: "f" + (off ? " off" : "") }, el("span", {}, title), c);
    };
    const themes = state.themes.map(t => {
      const b = el("button", { className: "t", role: "radio", ariaChecked: String(t.id === state.theme) }, el("i", {}, ...t.colors.map(c => {
        const x = el("b");
        x.style.background = c;
        return x;
      })), name(t.name));
      b.onclick = () => set("theme", t.id);
      return b;
    });
    const plugins = state.plugins.map(p => {
      const c = el("input", { type: "checkbox", checked: p.on, disabled: p.state === "wait" });
      c.onchange = () => st.say({ t: "plugin", id: p.id, on: c.checked });
      let note = null;
      if (p.state) note = el("small", {}, w[p.state]);
      else if (p.update) {
        note = el("button", {}, w.update);
        note.onclick = () => st.say({ t: "plugin", id: p.id, on: true });
      }
      return el("div", { className: "p" }, el("label", { className: "f" }, el("span", {}, name(p.name)), c), el("small", {}, name(p.about)), note);
    });
    const blocked = el("button", { className: "f" }, w.blocked);
    blocked.onclick = () => set("windows", true);
    const minus = el("button", { ariaLabel: w.zoom + " −" }, "−"), plus = el("button", { ariaLabel: w.zoom + " +" }, "+");
    minus.onclick = () => set("zoom", state.zoom - 0.1);
    plus.onclick = () => set("zoom", state.zoom + 0.1);
    const close = el("button", {}, w.close);
    close.onclick = () => toggle(false);

    // redrawing throws away focus and scroll, so put them back
    const old = box.querySelector("main"), at = old?.scrollTop ?? 0;
    const spot = [...box.querySelectorAll("button,input")].indexOf(root.activeElement);
    box.replaceChildren(
      el("header", {}, el("span", {}, w.title), close),
      el("main", {},
        el("h2", {}, w.sound), slider("volume", w.volume), slider("sounds", w.beeps),
        el("h2", {}, w.theme), el("div", { role: "radiogroup", ariaLabel: w.theme }, ...themes),
        el("h2", {}, w.plugins), ...(plugins.length ? plugins : [el("small", {}, w.none)]),
        el("h2", {}, w.alerts), state.notify && !state.allowed ? blocked : check("notify", w.notify), check("text", w.text, !state.notify), check("sound", w.chime, !state.notify),
        el("h2", {}, w.window), el("div", { className: "f z" }, el("span", {}, w.zoom), minus, el("output", {}, Math.round(state.zoom * 100) + "%"), plus), check("auto", w.auto), check("tray", w.tray)),
      el("footer", {}, el("span", {}, state.update ? w[state.update] : state.github ? w.github : w.inside), el("span", {}, state.version)));
    box.querySelector("main").scrollTop = at;
    if (spot >= 0) box.querySelectorAll("button,input")[spot]?.focus();
    box.setAttribute("aria-label", w.title);
    tab.title = w.open;
    tab.ariaLabel = w.open;
  }

  function toggle(on = !open) {
    if (!box) return;
    open = on;
    if (on) st.say({ t: "panel" });
    box.classList.toggle("on", on);
    tab.hidden = on;
    veil.hidden = !on;
    if (on) setTimeout(() => box.querySelector("header button")?.focus({ preventScroll: true }), 170);
  }

  // the app sends this every time something changes
  st.state = s => {
    state = s;
    if (!box) return;
    colors();
    draw();
  };
  st.open = () => toggle(true);

  function build() {
    const host = document.createElement("spaceten-settings");
    root = host.attachShadow({ mode: "closed" });
    const s = new CSSStyleSheet();
    s.replaceSync(CSS);
    root.adoptedStyleSheets = [s];
    box = el("aside", { role: "dialog" });
    tab = el("button", { id: "tab" });
    tab.onclick = () => toggle(true);
    // catches clicks outside, so closing the panel doesn't also press whatever was under it
    veil = el("div", { id: "veil", hidden: true });
    veil.onclick = () => toggle(false);
    root.append(tab, veil, box);
    document.documentElement.append(host);
    colors();
    draw();
    // typing in here is none of the site's business
    for (const t of ["keydown", "keyup", "keypress"]) host.addEventListener(t, e => e.key === "Escape" && t === "keydown" ? toggle(false) : e.stopPropagation());
    addEventListener("keydown", e => {
      if (e.ctrlKey && !e.altKey && e.code === "Comma") {
        e.preventDefault();
        toggle();
      } else if (e.key === "Escape" && open) toggle(false);
    }, true);
    st.say({ t: "panel" });
  }
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", build) : build();
})();
