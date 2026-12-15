// puts the song (or the game) into your mood or status and puts the old text back. only runs if you turned it on.
// the note about the old text stays in localStorage, so even if the app dies, the next start cleans up
(() => {
  const st = window.__st;
  if (!st?.account) return;

  const read = k => {
    try { return JSON.parse(localStorage.getItem(k)); } catch { return null; }
  };
  // a stuck site shouldn't stall the queue forever
  const within = (p, ms) => {
    let t;
    return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Error("timeout")), ms); })]).finally(() => clearTimeout(t));
  };
  // a newer call cuts the wait short, so putting things back on quit never sits behind a song
  let wake = null;
  const nap = ms => new Promise(r => {
    const t = setTimeout(r, ms);
    wake = () => { clearTimeout(t); r(); };
  }).finally(() => { wake = null; });
  // songs no closer than this, the site doesn't like being hammered when you skip through a playlist
  const GAP = 8000;
  let wrote = 0;
  const FIELDS = ["status", "mood"];
  async function write(field, text) {
    wrote = Date.now();
    const r = await fetch("/api/v1/me/profile", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-SpaceTen-Request": "1" },
      body: JSON.stringify({ [field]: text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw Error(r.status);
    // the answer is the profile as the site kept it. if it tidied the text up, that's what we'll see next time, so remember that
    const p = await r.json().catch(() => null);
    return typeof p?.[field] === "string" ? p[field] : text;
  }

  // text is the song, null means "it's over, put things back", and then every field we touched goes back
  async function set(text, field, stale) {
    if (text !== null && Date.now() - wrote < GAP) {
      await nap(GAP - (Date.now() - wrote));
      // another song came in while we waited, that one wins
      if (stale()) return null;
    }
    const me = await within(st.account(), 10000);
    if (!me) throw Error("not logged in");
    if (text === null) {
      for (const f of FIELDS) await put(me, f, null);
    } else {
      // the song moved to another field? the old one gets its text back first
      for (const f of FIELDS) if (f !== field) await put(me, f, null);
      await put(me, field, text, stale);
      if (stale()) return null;
    }
    st.hello().catch(() => {});
    return true;
  }

  async function put(me, field, text, stale) {
    const key = "spaceten-desktop-" + field + ":" + me, note = read(key);
    if (text === null && !note) return;
    const now = (await within(st.get("/people/" + me), 10000))[field] ?? "";
    // `set` is what we wrote last. it's something else now? then you changed it yourself, and that's the one to keep.
    // `prev` is there when the last write failed halfway, we can't know if the site took it or not.
    // `text` is the song as we sent it, so a tidied-up copy of the same song doesn't get written again
    const mine = !!note && (now === note.set || (note.prev != null && now === note.prev));
    if (text === null) {
      if (mine && now !== note.was) await write(field, note.was);
      localStorage.removeItem(key);
    } else if (now !== text && !(mine && now === note.set && note.text === text)) {
      // you paused or skipped while we were asking. don't write a song that has to go right away, quitting waits for this
      if (stale()) return;
      // write it down first. if we die in the middle, the old mood isn't lost
      const was = mine ? note.was : now;
      localStorage.setItem(key, JSON.stringify({ was, set: text, prev: now }));
      const kept = await write(field, text);
      localStorage.setItem(key, JSON.stringify({ was, set: kept, text }));
    }
  }

  // one at a time, in order. a song that got overtaken stays quiet, the newer one answers
  let queue = Promise.resolve(), ticket = 0;
  st.mood = (text, field) => {
    field = FIELDS.includes(field) ? field : "status";
    const mine = ++ticket, stale = () => mine !== ticket;
    wake?.();
    queue = queue.then(() => stale() && text !== null ? null : set(text, field, stale)).then(null, e => {
      console.warn("mood", e);
      return text !== null && stale() ? null : false;
    }).then(ok => { if (ok !== null) st.say({ t: "mood", ok, text, field }); });
    return queue;
  };
  // before logging out. don't wait forever if the site is stuck
  st.calm = () => Promise.race([st.mood(null), new Promise(r => setTimeout(r, 4000))]);
})();
