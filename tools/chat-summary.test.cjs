const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

// Exercise the actual inbox handlers without a live account or WebView.
function inbox() {
  const js = fs.readFileSync(path.join(__dirname, "../web/chat.js"), "utf8");
  const start = js.indexOf("  let sumRetry");
  const end = js.indexOf("// the network is back", start);
  assert.ok(start >= 0 && end > start);
  const timers = new Set(), sockets = [];
  const schedule = handler => { timers.add(handler); return handler; };
  const cancel = handler => timers.delete(handler);
  const ctx = vm.createContext({
    root: { isConnected: true }, sum: null, sumTry: 0, sumPing: null, revision: "",
    setTimeout: schedule, clearTimeout: cancel, setInterval: schedule, clearInterval: cancel,
    wsUrl: p => p, loadList() {},
    WebSocket: class {
      constructor() { sockets.push(this); }
      close() { this.closing = true; }
    }
  });
  vm.runInContext(js.slice(start, end), ctx);
  return { ctx, timers, sockets };
}

test("reopening before the previous socket finishes closing", () => {
  const { ctx, timers, sockets } = inbox();
  ctx.summary();
  ctx.closeSummary();
  assert.ok(sockets[0].closing);
  ctx.summary();
  assert.equal(sockets.length, 2);
  sockets[0].onmessage({ data: '{"type":"inbox","revision":"old"}' });
  sockets[0].onclose();
  assert.equal(ctx.revision, "");
  assert.equal(ctx.sum, sockets[1]);
  assert.equal(timers.size, 1);
  sockets[1].onmessage({ data: '{"type":"inbox","revision":"new"}' });
  assert.equal(ctx.revision, "new");
});

test("network recovery cancels backoff and leaving cancels pending retries", () => {
  const { ctx, timers, sockets } = inbox();
  ctx.summary();
  sockets[0].onclose();
  assert.equal(timers.size, 1);
  ctx.summary();
  assert.equal(timers.size, 1);
  sockets[1].onclose();
  ctx.closeSummary();
  assert.equal(timers.size, 0);
  assert.equal(ctx.sumTry, 0);
});
