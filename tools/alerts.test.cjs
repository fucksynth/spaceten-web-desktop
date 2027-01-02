const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const js = fs.readFileSync(path.join(__dirname, "../web/site.js"), "utf8");
function part(from, to) {
  const start = js.indexOf(from), end = js.indexOf(to, start);
  assert.ok(start >= 0 && end > start);
  return js.slice(start, end);
}
const handlers = part("  const ours =", "  setInterval(")
  + part("  const GROUPS =", "  // avatars,")
  + part("  async function chats(", "  // something changed:");

function inbox(page, focus = true) {
  const alerts = [];
  const ctx = vm.createContext({
    location: new URL(page, "https://example.test"), URLSearchParams, URL,
    document: { hasFocus: () => focus }, window: { __st: { rf: { takes: () => true } } },
    me: "me", newest: 0, visited: () => 0, pic: async () => "",
    say(m) { if (m.t === "toast" || m.t === "many") alerts.push(m); },
    async get(p) {
      if (p === "/chat/conversations") return [
        { id: "one", unread: 1 }, { id: "two", unread: 1 }, { id: "muted", unread: 1, muted: true }
      ];
      if (p.endsWith("/messages")) return { messages: [] };
      assert.match(p, /^\/notifications\?category=(activity|friends)$/);
      const kind = p.endsWith("friends") ? "friend.request" : "blog.comment";
      return { items: [{ id: kind, kind, created_at: "2026-12-01T10:00:00Z" }] };
    }
  });
  vm.runInContext(handlers, ctx);
  return { ctx, alerts, next: { chats: {}, at: {} } };
}

test("first sync records unread chats and activity without alerts", async () => {
  const { ctx, alerts, next } = inbox("/");
  await ctx.chats(null, next);
  await ctx.news("activity", null, next);
  assert.equal(next.chats.one, 1);
  assert.ok(next.at.activity > 0);
  assert.deepEqual(alerts, []);
});

test("in a desktop chat only the other unmuted chat alerts, with sound", async () => {
  const { ctx, alerts, next } = inbox("/messenger/one");
  await ctx.chats({}, next);
  assert.deepEqual(alerts.map(m => [m.path, m.quiet]), [["/messenger/two", false]]);
});

test("a background chat alerts for both unmuted conversations", async () => {
  const { ctx, alerts, next } = inbox("/messenger/one", false);
  await ctx.chats({}, next);
  assert.deepEqual(alerts.map(m => m.path).sort(), ["/messenger/one", "/messenger/two"]);
  assert.ok(alerts.every(m => !m.quiet));
});

test("the site's messenger already plays its own sound", async () => {
  const { ctx, alerts, next } = inbox("/messenger/one");
  ctx.window.__st.rf.takes = () => false;
  await ctx.chats({}, next);
  assert.deepEqual(alerts.map(m => [m.tag, m.quiet]), [["two", true]]);
});

test("only activity visible in the floating window is skipped", async () => {
  const { ctx, alerts, next } = inbox("/");
  ctx.window.__st.activity = { news: group => group === "friends" };
  await ctx.news("friends", {}, next);
  assert.equal(alerts.length, 0);
  ctx.window.__st.cover = () => ({});
  await ctx.news("friends", {}, next);
  assert.equal(alerts.length, 1);
});

test("the friends tab suppresses requests but still shows comments", async () => {
  const { ctx, alerts, next } = inbox("/activity?category=friends");
  await ctx.news("friends", {}, next);
  await ctx.news("activity", {}, next);
  assert.deepEqual(alerts.map(m => m.kind), ["blog.comment"]);
});
