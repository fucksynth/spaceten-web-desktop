// puts the song into your mood and puts the old mood back. only runs if you turned it on.
// the note about the old mood stays in localStorage, so even if the app dies, the next start cleans up
(() => {
  const st = window.__st;
  if (!st?.account) return;

  const read = k => {
    try { return JSON.parse(localStorage.getItem(k)); } catch { return null; }
  };
  async function write(mood) {
    const r = await fetch("/api/v1/me/profile", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-SpaceTen-Request": "1" },
      body: JSON.stringify({ mood }),
    });
    if (!r.ok) throw Error(r.status);
  }

  // text is the song, null means "it's over, put things back"
  async function set(text) {
    const me = await st.account();
    if (!me) throw Error("not logged in");
    const key = "spaceten-desktop-mood:" + me, note = read(key);
    if (text === null && !note) return;
    const now = (await st.get("/people/" + me)).mood ?? "";
    // `set` is what we wrote last. it's something else now? then you changed it yourself, and that's the one to keep
    const mine = note && now === note.set;
    if (text === null) {
      if (mine) await write(note.was);
      localStorage.removeItem(key);
    } else if (now !== text) {
      // write it down first. if we die in the middle, the old mood isn't lost
      const was = mine ? note.was : now;
      localStorage.setItem(key, JSON.stringify({ was, set: text }));
      try {
        await write(text);
      } catch (e) {
        note ? localStorage.setItem(key, JSON.stringify({ ...note, was })) : localStorage.removeItem(key);
        throw e;
      }
    }
    st.hello().catch(() => {});
  }

  // one at a time, in order
  let queue = Promise.resolve();
  st.mood = text => {
    queue = queue.then(() => set(text)).then(() => true, e => {
      console.warn("mood", e);
      return false;
    }).then(ok => st.say({ t: "mood", ok, text }));
    return queue;
  };
  // before logging out. don't wait forever if the site is stuck
  st.calm = () => Promise.race([st.mood(null), new Promise(r => setTimeout(r, 4000))]);
})();
