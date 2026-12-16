// the bit everything else hangs on: talking to the app and running plugins
(() => {
  const site = location.origin === "{SITE}";
  if (window !== top || !(site || location.origin === "https://spaceten.localhost")) return;

  // what you're in the middle of. an update waits for it
  // only real typing counts, not text a page or plugin puts in by itself
  const drafts = new Set();
  let touched = 0;
  for (const t of ["pointerdown", "keydown", "wheel"]) addEventListener(t, e => { if (e.isTrusted) touched = Date.now(); }, { capture: true, passive: true });
  addEventListener("input", e => {
    if (!e.isTrusted) return;
    const el = e.composedPath()[0];
    for (const d of drafts) if (!d.isConnected) drafts.delete(d);
    // boxes that save themselves (plugin notes) never hold an update back, and a search has nothing to lose
    if (el.closest?.("[data-st-autosave]")) return;
    if (el.isContentEditable || el.matches?.("textarea,input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file],[type=search])")) drafts.add(el);
  }, true);

  // something broke: it goes to log.txt on this computer, so there's something to go by later. the same one only once, and ten a page at most
  const told = new Set();
  const oops = text => {
    text = String(text).slice(0, 700);
    if (told.has(text) || told.size >= 10) return;
    told.add(text);
    st.say({ t: "oops", text: location.pathname + " " + text });
  };
  const broke = (what, e) => { console.error(what, e); oops(what + ": " + (e?.stack || e)); };
  addEventListener("error", e => {
    // a picture that didn't load lands here too, and the resize one is harmless
    if (e instanceof ErrorEvent && !/ResizeObserver loop/.test(e.message)) oops(e.error?.stack || `${e.message} ${e.filename}:${e.lineno}`);
  });
  addEventListener("unhandledrejection", e => { const x = e.reason; if (x instanceof Error && !/^(Abort|Timeout)Error$/.test(x.name)) oops(x.stack || x); });

  const running = new Map();
  const st = {
    site,
    say: m => window.ipc.postMessage(JSON.stringify(m)),
    broke,

    // can we restart without losing anything? the app asks before an update
    // every box you typed in counts, not just the last one
    free() {
      let typed = false;
      for (const d of drafts) {
        if (!d.isConnected) drafts.delete(d);
        else if (String(d.value ?? d.textContent ?? "").trim()) typed = true;
      }
      // the profile and theme editors sit in a closed shadow root or a webview of their own,
      // so their typing never gets here. while one is open, we're not free
      const making = st.editing?.() || document.documentElement?.hasAttribute("data-spaceten-edit");
      const here = document.hasFocus() && Date.now() - touched < 60000;
      st.say({ t: "free", ok: !typed && !making && !here, at: site ? location.pathname + location.search : new URLSearchParams(location.search).get("to") });
    },

    // a plugin is just a function. whatever it adds through its api gets cleaned up when you turn it off
    plugin(id, run) {
      if (!site) return;
      st.off(id);
      const undo = [];
      running.set(id, undo);
      const live = () => running.get(id) === undo;
      // stuff added after the plugin got turned off is undone right away instead of sticking around
      const keep = f => {
        if (live()) return undo.push(f);
        try { f(); } catch (e) { broke("plugin " + id, e); }
      };
      const ready = f => document.body || document.readyState !== "loading" ? f() : addEventListener("DOMContentLoaded", f, { once: true });
      const api = {
        id,
        // add some css
        css(text) {
          if (!live()) return;
          const s = new CSSStyleSheet();
          s.replaceSync(text);
          // assign a new array, push fails where the list is frozen
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, s];
          keep(() => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(x => x !== s); });
        },
        // addEventListener that removes itself
        on(target, type, f, o) {
          if (!live()) return;
          target.addEventListener(type, f, o);
          keep(() => target.removeEventListener(type, f, o));
        },
        // runs f for every element that matches, now and later
        each(selector, f) {
          if (!live()) return;
          // a broken selector would throw on every mutation from inside the observer, so check it once here
          try { document.createDocumentFragment().querySelector(selector); } catch (e) { broke("plugin " + id, e); return; }
          const seen = new WeakSet();
          const hit = el => {
            if (seen.has(el)) return;
            seen.add(el);
            try { f(el); } catch (e) { broke("plugin " + id, e); }
          };
          const scan = () => document.querySelectorAll(selector).forEach(hit);
          // new nodes get checked right away, cheap. a full rescan catches the rest
          // (class changes, sibling selectors) but at most once a frame
          let queued = 0;
          const o = new MutationObserver(list => {
            for (const r of list) for (const n of r.addedNodes) {
              if (n.nodeType !== 1 || !n.isConnected) continue;
              if (n.matches(selector)) hit(n);
              n.querySelectorAll(selector).forEach(hit);
            }
            queued ||= requestAnimationFrame(() => { queued = 0; if (live()) scan(); });
          });
          ready(() => {
            if (!live()) return;
            scan();
            o.observe(document.documentElement, { childList: true, subtree: true });
          });
          keep(() => { o.disconnect(); cancelAnimationFrame(queued); });
        },
        // open a page without reloading
        // a leftover timer from a plugin that's off can't move you around
        go: p => { if (live()) window.__go(p); },
        // remembers things between launches
        store: {
          get(k, or = null) {
            try { return JSON.parse(localStorage.getItem(key(id, k))) ?? or; } catch { return or; }
          },
          // full storage or a value json can't take shouldn't blow up the plugin halfway through a click
          set(k, v) {
            try { v === undefined ? localStorage.removeItem(key(id, k)) : localStorage.setItem(key(id, k), JSON.stringify(v)); }
            catch (e) { broke("plugin " + id, e); }
          },
        },
        // anything else you want undone
        undo: f => keep(f),
      };
      try { run(api); } catch (e) { broke("plugin " + id, e); }
    },

    off(id) {
      const undo = running.get(id) ?? [];
      running.delete(id);
      for (const f of undo.reverse()) try { f(); } catch (e) { broke("plugin " + id, e); }
    },
  };
  // id can't leak into the key part, so "a:b"+"c" and "a"+"b:c" stay apart
  const key = (id, k) => "spaceten-plugin:" + encodeURIComponent(id) + ":" + k;
  // the page can't swap these out. other scripts still hang their own stuff on __st
  for (const k of Object.keys(st)) Object.defineProperty(st, k, { writable: false, configurable: false });
  Object.defineProperty(window, "__st", { value: st });
})();
