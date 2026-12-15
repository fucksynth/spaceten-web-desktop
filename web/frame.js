// volume. this one runs in every frame, even inside youtube and soundcloud, cause that's where the music is
(() => {
  if (window.__stv) return;
  const M = HTMLMediaElement.prototype, vol = Object.getOwnPropertyDescriptor(M, "volume"), play = M.play;
  let all = 1, beeps = 1;
  // a page may have its own global called "parent", grab the real one while nobody's here yet
  const up = parent;

  // the page sets its own volume and reads it back like nothing happened. we only scale what comes out
  const want = new WeakMap(), wired = new WeakSet(), known = new Set();
  const own = el => /^https?:\/\/[^/]+\/public\/sounds\//.test(el.currentSrc || el.src);
  const apply = el => vol.set.call(el, (want.get(el) ?? 1) * (wired.has(el) ? 1 : all * (own(el) ? beeps : 1)));
  // pages that make an Audio per beep leave dead refs behind, sweep them once the pile doubles
  let sweep = 64;
  const track = el => {
    known.add(new WeakRef(el));
    if (known.size < sweep) return;
    for (const r of known) r.deref() || known.delete(r);
    sweep = Math.max(64, known.size * 2);
  };
  function meet(el) {
    if (!want.has(el)) {
      want.set(el, vol.get.call(el));
      track(el);
    }
    apply(el);
  }
  Object.defineProperty(M, "volume", {
    ...vol,
    get() { return want.get(this) ?? vol.get.call(this); },
    set(v) {
      if (!(this instanceof HTMLMediaElement)) return vol.set.call(this, v);
      const n = +v;
      // let the browser complain about nonsense. valid levels go straight to the scaled value,
      // a raw set first would fire volumechange twice and pages that react to it can ping-pong forever
      if (!(n >= 0 && n <= 1)) vol.set.call(this, n);
      if (!want.has(this)) track(this);
      want.set(this, n);
      apply(this);
    },
  });
  M.play = function () {
    meet(this);
    return play.call(this);
  };
  // players that start on their own never call play()
  const listen = root => ["loadstart", "play"].forEach(t => root.addEventListener(t, e => e.target instanceof HTMLMediaElement && meet(e.target), true));
  listen(document);
  // profiles live in a shadow root, and media events don't get out of there
  const shadow = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (o) {
    const r = shadow.call(this, o);
    listen(r);
    return r;
  };

  // some players draw sound by hand. put our own knob right before the speakers
  // weak, so contexts the page dropped without close() don't stay alive because of us
  const knobs = new WeakMap(), gains = new Set(), connect = AudioNode.prototype.connect, cut = AudioNode.prototype.disconnect;
  const knob = t => {
    if (!(t instanceof AudioDestinationNode) || t.context instanceof OfflineAudioContext) return t;
    if (!knobs.has(t.context)) {
      // pages that make a context per beep would pile them up otherwise
      for (const r of gains) {
        const g = r.deref();
        (!g || g.context.state === "closed") && gains.delete(r);
      }
      const g = t.context.createGain();
      g.gain.value = all;
      connect.call(g, t);
      knobs.set(t.context, g);
      gains.add(new WeakRef(g));
    }
    return knobs.get(t.context);
  };
  AudioNode.prototype.connect = function (t, ...a) {
    connect.call(this, knob(t), ...a);
    return t instanceof AudioNode ? t : undefined;
  };
  AudioNode.prototype.disconnect = function (t, ...a) {
    return t instanceof AudioNode ? cut.call(this, knob(t), ...a) : cut.apply(this, arguments);
  };
  const source = AudioContext.prototype.createMediaElementSource;
  AudioContext.prototype.createMediaElementSource = function (el) {
    const n = source.call(this, el);
    // goes through the knob now, so don't turn it down twice
    wired.add(el);
    meet(el);
    return n;
  };

  const kids = new Set();
  function set(a, b) {
    [all, beeps] = [a, b].map(v => Math.min(1, Math.max(0, +v || 0)));
    for (const r of known) {
      const el = r.deref();
      el ? apply(el) : known.delete(r);
    }
    for (const r of gains) {
      const g = r.deref();
      !g || g.context.state === "closed" ? gains.delete(r) : (g.gain.value = all);
    }
    // window[i] skips frames inside shadow roots (profiles), so also tell every frame that asked
    const to = new Set();
    for (let i = 0; i < window.length; i++) to.add(window[i]);
    for (const r of kids) {
      const w = r.deref();
      w && !w.closed ? to.add(w) : kids.delete(r);
    }
    for (const w of to) w.postMessage({ __stv: [all, beeps] }, "*");
  }
  Object.defineProperty(window, "__stv", { value: set });
  addEventListener("message", e => {
    const v = e.data?.__stv;
    if (v === "?") {
      // a child frame that showed up after the last change wants the current levels
      e.stopImmediatePropagation();
      let mine = false;
      try { mine = e.source?.parent === window; } catch {}
      if (!mine) return;
      if (![...kids].some(r => r.deref() === e.source)) kids.add(new WeakRef(e.source));
      e.source.postMessage({ __stv: [all, beeps] }, "*");
      return;
    }
    if (!Array.isArray(v)) return;
    e.stopImmediatePropagation();
    if (window !== top && e.source === up) set(...v);
  }, true);
  // frames made later (players loading after you moved the slider) start at the right volume
  if (window !== top) up.postMessage({ __stv: "?" }, "*");
})();
