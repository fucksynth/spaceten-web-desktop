// the bit everything else hangs on: talking to the app and running plugins
(() => {
  const site = location.origin === "{SITE}";
  if (window !== top || !(site || location.origin === "http://spaceten.localhost")) return;

  // what you're in the middle of. an update waits for it
  let draft = null, touched = 0;
  for (const t of ["pointerdown", "keydown", "wheel"]) addEventListener(t, () => { touched = Date.now(); }, { capture: true, passive: true });
  addEventListener("input", e => {
    const el = e.composedPath()[0];
    if (el.isContentEditable || el.matches?.("textarea,input:not([type=checkbox],[type=radio],[type=range],[type=color])")) draft = el;
  }, true);

  const running = new Map();
  const st = {
    site,
    say: m => window.ipc.postMessage(JSON.stringify(m)),

    // can we restart without losing anything? the app asks before an update
    free() {
      const typed = draft?.isConnected && (draft.value ?? draft.textContent);
      const here = document.hasFocus() && Date.now() - touched < 60000;
      st.say({ t: "free", ok: !typed && !here, at: site ? location.pathname + location.search : new URLSearchParams(location.search).get("to") });
    },

    // a plugin is just a function. whatever it adds through its api gets cleaned up when you turn it off
    plugin(id, run) {
      if (!site) return;
      st.off(id);
      const undo = [];
      running.set(id, undo);
      const ready = f => document.body ? f() : addEventListener("DOMContentLoaded", f, { once: true });
      const api = {
        id,
        // add some css
        css(text) {
          const s = new CSSStyleSheet();
          s.replaceSync(text);
          document.adoptedStyleSheets.push(s);
          undo.push(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(x => x !== s); });
        },
        // addEventListener that removes itself
        on(target, type, f, o) {
          target.addEventListener(type, f, o);
          undo.push(() => target.removeEventListener(type, f, o));
        },
        // runs f for every element that matches, now and later
        each(selector, f) {
          const seen = new WeakSet();
          const scan = () => document.querySelectorAll(selector).forEach(el => {
            if (seen.has(el)) return;
            seen.add(el);
            try { f(el); } catch (e) { console.error("plugin " + id, e); }
          });
          const o = new MutationObserver(scan);
          ready(() => {
            if (running.get(id) !== undo) return;
            scan();
            o.observe(document.documentElement, { childList: true, subtree: true });
          });
          undo.push(() => o.disconnect());
        },
        // open a page without reloading
        go: p => window.__go(p),
        // remembers things between launches
        store: {
          get(k, or = null) {
            try { return JSON.parse(localStorage.getItem("spaceten-plugin:" + id + ":" + k)) ?? or; } catch { return or; }
          },
          set: (k, v) => localStorage.setItem("spaceten-plugin:" + id + ":" + k, JSON.stringify(v)),
        },
        // anything else you want undone
        undo: f => undo.push(f),
      };
      try { run(api); } catch (e) { console.error("plugin " + id, e); }
    },

    off(id) {
      const undo = running.get(id) ?? [];
      running.delete(id);
      for (const f of undo.reverse()) try { f(); } catch (e) { console.error("plugin " + id, e); }
    },
  };
  Object.defineProperty(window, "__st", { value: st });
})();
