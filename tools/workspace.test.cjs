const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const script = fs.readFileSync(path.join(__dirname, "../web/workspace.js"), "utf8");

function storage() {
  const values = new Map();
  return { setItem:(k,v) => values.set(k,v), getItem:k => values.get(k) ?? null, removeItem:k => values.delete(k) };
}

function app({ sessionStorage = storage(), user = "one", reload = false } = {}) {
  const events = {}, last = {}, location = new URL("https://example.test/home");
  const addEventListener = (name, f) => { events[name] = f; };
  const history = { replaceState(state, _, href) {
    history.state = state;
    location.href = new URL(href, location);
    events.currententrychange({ navigationType:"replace" });
  }};
  const state = { y:0, rows:[], dirty:false };
  const rf = {
    T:(_, en) => en, position:() => state.y, unsaved:() => state.dirty, shut(){}, takes:() => true,
    ID:/^[\w-]{8,64}$/, entries:() => async () => state.rows, toast:msg => { state.message = msg; }
  };
  const st = { site:true, say:m => { last[m.t] = m; }, rf, library:key => { state.library = key; } };
  const win = {
    location, history, __st:st, document:{ addEventListener }, addEventListener, navigation:{ addEventListener },
    setTimeout(){}, clearTimeout(){}, setInterval:f => { events.poll = f; }, confirm:() => false,
    URL, navigator:{ onLine:true }, sessionStorage, localStorage:storage(),
    performance:{ getEntriesByType:() => [{ type:reload ? "reload" : "navigate" }] },
    PopStateEvent:class {}, dispatchEvent:() => { state.y = st.pages.scroll(); }
  };
  vm.runInNewContext(script, { ...win, window:win, top:win });
  st.pages.identify(user);
  const visit = url => {
    const next = new URL(url, location);
    events.navigate({ destination:next });
    location.href = next.href;
    events.currententrychange({ navigationType:"push" });
  };
  return { pages:st.pages, state, last, location, visit, events, sessionStorage };
}

test("each tab has its own back stack and scroll, even at the same address", () => {
  const { pages, state, last, visit, location } = app();
  state.y = 350;
  visit("/clubs");
  state.y = 112;
  pages.open("/clubs", true);
  assert.equal(last.pages.active, 0);
  pages.command("next");
  assert.equal(state.y, 0);
  assert.equal(last.pages.back, false);
  pages.command("prev");
  assert.equal(state.y, 112);
  pages.step(-1);
  assert.equal(location.pathname, "/home");
  assert.equal(state.y, 350);
  assert.equal(last.pages.forward, true);
  pages.command("close");
  assert.equal(location.pathname, "/clubs");
  pages.command("undo");
  pages.step(1);
  assert.equal(state.y, 112);
  pages.command("list");
  assert.equal(state.library, "tabs");
});

test("unsafe routes stay out, protected forms stay put and the last tab stays open", () => {
  const { pages, state, location } = app();
  for (const p of ["//other.test/", "/api/v1/media/1", "/apps/authorize?client_id=x", "/login", "/auth", "/home?token=x"])
    assert.equal(pages.open(p), false);
  pages.command("close");
  assert.equal(pages.list().length, 1);
  state.dirty = true;
  pages.open("/clubs", true);
  pages.command("use", 1);
  pages.command("close");
  assert.equal(location.pathname, "/home");
  assert.equal(pages.list().length, 2);
  pages.reset();
  assert.equal(pages.list().length, 1);
});

test("a reload restores routes only for the same account, without searches", () => {
  const { pages, sessionStorage, events } = app();
  pages.open("/clubs?q=letters", true);
  pages.open("/apps?category=games", true);
  pages.open("/settings", true);
  events.pagehide();
  const next = app({ sessionStorage, reload:true });
  assert.equal(next.pages.list().length, 3);
  next.pages.command("next");
  assert.equal(next.location.pathname, "/clubs");
  assert.equal(next.location.search, "");
  next.pages.command("next");
  assert.equal(next.location.pathname, "/apps");
  assert.equal(next.location.search, "");
  next.events.pagehide();
  assert.equal(app({ sessionStorage, reload:true, user:"two" }).pages.list().length, 1);
});

test("first post in an empty pinned club counts until its own feed opens", async () => {
  const { pages, events, state, last, visit } = app();
  const club = { id:"club-001", name:"film", username:"film" };
  pages.pin(club);
  await new Promise(resolve => setImmediate(resolve));
  state.rows = [{ created_at:"2026-01-02T00:00:00Z" }];
  await events.poll();
  assert.equal(last.clubs.list[0].unread, 1);
  visit("/club/filmography");
  pages.mark(club.id, state.rows);
  assert.equal(last.clubs.list[0].unread, 1);
  visit("/club/film/entries");
  pages.mark(club.id, state.rows);
  assert.equal(last.clubs.list[0].unread, 0);
  pages.identify("two");
  assert.equal(last.clubs.list.length, 0);
  pages.identify("one");
  pages.unpin(pages.pins()[0].id);
  assert.equal(last.clubs.list.length, 0);
});
