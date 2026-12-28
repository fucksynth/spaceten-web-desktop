const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

// Run the actual routes with no network. Record what they ask for before a page is drawn.
function clubs(overrides = {}) {
  const routes = [], calls = [], links = [], actions = new Map();
  const club = { id: "club-id", username: "letters", name: "books", state: "active", posting: "members", ...overrides };
  const node = () => ({});
  const R = {
    T: (_, en) => en, route: (re, f) => routes.push([re, f]), me: async () => ({ id: "me" }),
    div: node, el: node, link: node, icon: node, head: node, face: node, badge: node, many: node,
    empty: node, sure: node, live() {}, chips: node,
    make: (_, to) => { links.push(to); return node(); },
    btn: (label, action) => { actions.set(label, action); return node(); },
    call: (method, url, body) => calls.push([method, url, body.action]),
    get: async url => {
      calls.push(url);
      if (url === "/clubs/letters") return club;
      if (url === "/categories/club") return [];
      return Array.from({ length: 21 }, (_, id) => ({ id }));
    },
    entries: (kind, q) => { calls.push([kind, q.club]); return () => []; },
    feed: load => load,
    searchFeed: (q, ctx, hint, feed) => [hint, feed(q.get("q") || "")],
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../web/rf/clubs.js"), "utf8"), {
    window: { __st: { rf: R } }, URLSearchParams,
  });
  const open = (url, q) => {
    const [re, f] = routes.find(([re]) => re.test(url));
    return f(re.exec(url), new URLSearchParams(q), { head() {}, alive: () => false });
  };
  return { calls, actions, links, open };
}

test("club directory keeps the section and search term when loading more", async () => {
  const { open, calls } = clubs();
  const load = (await open("/clubs/category/books-and-stories", { q: "a&b" })).at(-1);
  const page = await load(2);
  assert.equal(page.items.length, 20);
  assert.equal(page.more, true);
  assert.equal(calls.at(-1), "/clubs?page=2&q=a%26b&mine=false&category=books-and-stories");
});

test("private clubs show only the request until accepted, even on a direct link", async () => {
  const { open, calls, actions, links } = clubs({ private: true, pending: true });
  await open("/club/letters/members");
  await open("/club/letters/entries/new");
  assert.deepEqual(links, []);
  assert.deepEqual(calls, ["/clubs/letters", "/clubs/letters"]);
  await actions.get("cancel request")();
  assert.deepEqual(calls.at(-1), ["POST", "/clubs/letters/members", "cancel"]);
});

test("members write to the right club and the feed uses the id", async () => {
  const { open, calls, links } = clubs({ role: "member" });
  await open("/club/letters");
  assert.deepEqual(links, ["/club/letters/entries/new"]);
  assert.deepEqual(calls.at(-1), ["blog", "club-id"]);
});

test("frozen clubs keep the feed but no join or write action", async () => {
  const { open, calls, actions, links } = clubs({ state: "frozen", posting: "everyone" });
  await open("/club/letters/entries");
  assert.equal(actions.has("join"), false);
  assert.deepEqual(links, []);
  assert.deepEqual(calls.at(-1), ["blog", "club-id"]);
});

test("hidden members and owner requests aren't fetched by a member", async () => {
  const { open, calls } = clubs({ private: true, role: "member", hide_members: true });
  await open("/club/letters/members");
  await open("/club/letters/requests");
  assert.deepEqual(calls, ["/clubs/letters", "/clubs/letters"]);
});
