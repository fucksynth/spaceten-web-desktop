const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const id = "00112233-0000-49bd-8811-123456789abc";
const listing = "/apps/" + id, play = "/api/v1" + listing + "/play";
const source = fs.readFileSync(path.join(__dirname, "../web/rf/apps.js"), "utf8");

function apps({ me = {}, fields, url = play, alive = true } = {}) {
  const routes = [], calls = [], links = [], buttons = {}, pictures = [];
  const app = { id, name:"test", category:"games", author_username:"demo", ...fields };
  const location = { origin:"https://example.test", assign:u => calls.push(u) };
  const node = () => ({ classList:{ add() {} } });
  const R = {
    T:(_, en) => en, route:(re, f) => routes.push([re, f]), me:async () => me,
    div:node, el:(tag, props) => { if (tag === "img") pictures.push(props.src); return node(); },
    input:node, head:node, icon:k => k, wake() {},
    link:to => { links.push(to); return node(); },
    btn:(what, click) => buttons[Array.isArray(what) ? what[1] : what] = { click },
    sure:(what, ask, click) => buttons[what] = { ask, click },
    get:async p => {
      calls.push(p);
      if (p === listing) return app;
      return { items:[app], has_more:true };
    },
    call:async (method, p) => { calls.push([method, p]); return { url }; },
  };
  const history = { pushState:(state, _, p) => calls.push([state.usr.appReturn, p]) };
  vm.runInNewContext(source, {
    window:{ __st:{ rf:R } }, document:{ cookie:"" }, location, history, URL, URLSearchParams,
  });
  const find = p => routes.find(([re]) => re.test(p));
  const open = async (p = listing, params) => {
    const [re, run] = find(p);
    return run(re.exec(p), new URLSearchParams(params), { head() {}, alive:() => alive, again:() => calls.push("refresh") });
  };
  return { calls, links, buttons, pictures, find, open };
}

test("the directory carries its filters across pages and leaves consent to SpaceTen", async () => {
  const { open, calls, links, find } = apps();
  assert.equal(find("/apps/authorize"), undefined);
  assert.equal(find("/apps/not-an-app"), undefined);
  await open("/apps", { q:"a & b", category:"games", page:2 });
  assert.equal(calls[0], "/apps?q=a+%26+b&page=2&category=games");
  assert.ok(links.includes(listing));
  assert.ok(links.includes("/apps?q=a+%26+b&category=games&page=3"));
  await open("/apps", { q:"z".repeat(90), category:"bogus", page:-1 });
  assert.equal(calls[1], "/apps?q="+"z".repeat(80)+"&page=1");
});

test("launch keeps the official player URL including its query", async () => {
  const { open, buttons, calls, pictures } = apps({ url:play+"?start=level%202", fields:{ screenshot_ids:[id,"../other"] } });
  await open();
  assert.deepEqual(calls, [listing]);
  assert.ok(pictures.length && pictures.every(p => p === "/api/v1"+listing+"/images/"+id));
  await buttons.launch.click();
  assert.deepEqual(calls, [listing, ["POST", listing+"/launch"], "https://example.test"+play+"?start=level%202"]);
});

test("a late launch or a different app or origin cannot redirect the client", async () => {
  for (const url of ["https://other.test"+play, play.replace("00112233","44556677"), "https://guest@example.test"+play, "/home", ""]) {
    const { open, buttons, calls } = apps({ url });
    await open();
    await assert.rejects(buttons.launch.click(), /unexpected launch address/);
    assert.equal(calls.length, 2);
  }
  const { open, buttons, calls } = apps({ alive:false });
  await open();
  await buttons.launch.click();
  assert.equal(calls.length, 2);
});

test("guests go back to the listing after login and support-only apps require the badge", async () => {
  const guest = apps({ me:null });
  await guest.open();
  assert.ok(!guest.buttons.launch);
  guest.buttons["sign in to launch"].click();
  assert.deepEqual(guest.calls.at(-1), [listing, "/login"]);
  for (const support_badge of [false, true]) {
    const { open, buttons } = apps({ fields:{ support_required:true }, me:{ support_badge } });
    await open();
    assert.equal(Boolean(buttons.launch.disabled), !support_badge);
  }
});

test("disconnect needs confirmation and refreshes the grant", async () => {
  const { open, buttons, calls } = apps({ fields:{ grant:{ scopes:["profile","friends"] } } });
  await open();
  const button = buttons["disconnect app"];
  assert.equal(button.ask, "disconnect?");
  assert.deepEqual(calls, [listing]);
  await button.click();
  assert.deepEqual(calls.slice(1), [["DELETE", listing+"/access"], "refresh"]);
});
