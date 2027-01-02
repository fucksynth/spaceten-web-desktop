// A companion to /activity. Lives outside both routers and never saves notifications.
(() => {
  const st = window.__st, R = st?.rf;
  if (!st?.site || !R || window !== top) return;
  const { T } = R, groups = ["activity", "friends", "relationships"];
  const KEY = "spaceten:activity-window:1";
  const host = document.createElement("spaceten-activity");
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `
<style>
:host{all:initial;position:fixed;z-index:2147483630;display:block;inset:auto 16px 16px auto;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);font:13px/1.4 "Segoe UI",sans-serif;color:var(--text);--radius:14px;--small:8px}
:host([hidden]),[hidden]{display:none!important}
*{box-sizing:border-box}
section{display:flex;flex-direction:column;overflow:hidden;resize:both;min-width:min(328px,calc(100vw - 16px));min-height:min(240px,calc(100vh - 16px));width:min(408px,calc(100vw - 32px));height:min(532px,calc(100vh - 32px));max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);border-radius:var(--radius);border:1px solid var(--line);background:var(--card);box-shadow:0 8px 36px #0003,0 1px 5px #0002}
section.fold{resize:none;min-height:0;height:auto!important;width:min(264px,calc(100vw - 16px))!important}
.fold>:not(header){display:none}
button,a{font:inherit;color:inherit;border:0;background:none;cursor:pointer;text-decoration:none}
button{display:inline-flex;align-items:center;justify-content:center;gap:4px;border-radius:var(--small);padding:6px}
button:hover:not(:disabled),a:hover{background:var(--raised)}
button:disabled{color:var(--muted);opacity:.5;cursor:default}
:focus-visible{outline:2px solid var(--link);outline-offset:-2px}
svg{display:block;width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}
header,nav,footer{display:flex;align-items:center;flex:none;user-select:none}
header{min-height:42px;gap:2px;padding:5px 8px 5px 14px;cursor:move;touch-action:none;background:var(--bg);border-bottom:1px solid var(--line)}
header strong{flex:1;display:flex;align-items:center;gap:8px;font-weight:600}
header strong svg{color:var(--link)}
nav{padding:6px 8px;gap:4px;flex-wrap:wrap;border-bottom:1px solid var(--line)}
nav button{padding:6px 8px;flex:auto;color:var(--muted);font-size:12px}
nav [aria-pressed=true]{background:var(--raised);color:var(--link);font-weight:600}
nav i{font-style:normal;font-variant-numeric:tabular-nums}
main{min-height:0;flex:1;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
main a{display:grid;align-items:start;grid-template-columns:32px minmax(0,1fr) 6px;gap:10px;padding:12px 14px;border-bottom:1px solid color-mix(in srgb,var(--line) 65%,transparent);overflow-wrap:anywhere}
.rf-face{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;overflow:hidden;background:var(--raised);color:var(--link);font-weight:600}
.rf-face img{width:100%;height:100%;object-fit:cover}
b{font-weight:600}
time{display:block;color:var(--muted);font-size:11px;margin-top:3px}
.unread:after{content:"";background:var(--accent);width:6px;height:6px;border-radius:50%;margin-top:6px}
footer{gap:4px;padding:6px 14px;border-top:1px solid var(--line);color:var(--muted);font-size:12px}
footer span{margin-right:auto}footer button{color:var(--text)}
p{margin:0;padding:24px 12px;text-align:center;color:var(--muted)}
p button{color:var(--link)}
:host([skin=icq]){--radius:5px;--small:3px;font:12px/1.4 Tahoma,sans-serif}
:host([skin=icq]) header{background:linear-gradient(var(--card),var(--raised))}
:host([skin=icq]) nav button{box-shadow:inset 0 0 0 1px var(--line)}
:host([skin=original]){--radius:0px;--small:0px;font:13px/1.4 Arial,sans-serif}
:host([skin=original]) header{background:#164391;color:white}
:host([skin=original]) header strong svg{color:white}
:host([skin=original]) header button:hover{background:#ffffff30}
:host(:not([skin=reforged])) .rf-face{border-radius:var(--small)}
:host(:not([skin=reforged])) main a{padding:8px 12px}
</style>
<section role="dialog">
<header><strong><svg viewBox="0 0 18 18"><path d="M5 8a4 4 0 0 1 8 0v3l2 2H3l2-2zM8 15h2"/></svg><span></span></strong>
<button id="settings"><svg viewBox="0 0 18 18"><path d="M2 5h4m4 0h6M2 13h7m4 0h3"/><circle cx="8" cy="5" r="2"/><circle cx="11" cy="13" r="2"/></svg></button>
<button id="fold"><svg viewBox="0 0 18 18"><path d="M4 9h10"/></svg></button>
<button id="close"><svg viewBox="0 0 18 18"><path d="M4 4l10 10M14 4L4 14"/></svg></button></header>
<nav></nav><main></main>
<footer><span role="status"></span><button id="prev">←</button><output></output><button id="next">→</button><button id="full"><svg viewBox="0 0 18 18"><path d="M4 14L14 4M5 4h9v9"/></svg></button></footer>
</section>`;
  const $ = s => root.querySelector(s), box = $("section"), header = $("header"), list = $("main");
  host.hidden = true;
  let owner, generation = 0, items = [], next, counts = {}, drag, pending = false;
  let cat = "activity", pages = [null], folded = false;
  const active = () => !host.hidden;
  const path = () => "/activity" + (cat === "activity" ? "" : "?category=" + cat);
  const label = (id, title) => { $(id).title = $(id).ariaLabel = title; };
  function paint() {
    if (!active()) return;
    host.setAttribute("skin", window.__stpages || "reforged");
    const p = R.palette();
    for (const key of ["bg","card","raised","line","text","muted","accent","link"]) host.style.setProperty("--" + key, p[key]);
    host.style.colorScheme = p.dark ? "dark" : "light";
    $("strong span").textContent = box.ariaLabel = T("активность", "activity");
    label("#settings", T("настройки уведомлений","notification settings"));
    label("#close", T("закрыть","close"));
    label("#fold", folded ? T("развернуть","expand") : T("свернуть","collapse"));
    label("#prev", T("назад","previous"));
    label("#next", T("дальше","next"));
    label("#full", T("открыть страницу","open full page"));
    $("#fold path").setAttribute("d", folded ? "M4 9h10M9 4v10" : "M4 9h10");
    const names = [T("всё","everything"),T("друзья","friends"),T("отношения","relationships")];
    groups.forEach((g,i) => {
      const b = $("nav").children[i];
      b.firstChild.textContent = names[i];
      b.lastChild.textContent = counts[g] || "";
      b.lastChild.hidden = !counts[g];
      b.setAttribute("aria-pressed", String(cat === g));
    });
    footer();
  }
  function footer() {
    $("#prev").disabled = pending || pages.length < 2;
    $("#next").disabled = pending || !next;
    $("output").textContent = pages.length;
    const n = items.filter(x => !x.read_at).length;
    $("footer span").textContent = pending ? T("загружаю…","loading…") : items.length ? T("на странице: ","on this page: ") + items.length + T(" · не прочитано: "," · unread: ") + n : "";
  }
  function save() {
    if (!active() || !owner) return;
    const {left,top} = host.getBoundingClientRect();
    try { sessionStorage.setItem(KEY,JSON.stringify({owner,cat,folded,left,top,width:box.style.width,height:box.style.height})); } catch {}
  }
  function place(x,y) {
    const rect = host.getBoundingClientRect();
    host.style.left = Math.max(8,Math.min(x,innerWidth-rect.width-8)) + "px";
    host.style.top = Math.max(8,Math.min(y,innerHeight-rect.height-8)) + "px";
    host.style.right = host.style.bottom = "auto";
  }
  function fit() {
    if (!active()) return;
    const r = host.getBoundingClientRect();
    place(r.left,r.top);
    save();
  }
  new ResizeObserver(fit).observe(box);
  addEventListener("resize",fit);
  header.onpointerdown = e => {
    if (e.button || e.target.closest("button")) return;
    const r = host.getBoundingClientRect();
    drag = [e.clientX-r.left,e.clientY-r.top];
    header.setPointerCapture(e.pointerId);
  };
  header.onpointermove = e => { if (drag && header.hasPointerCapture(e.pointerId)) place(e.clientX-drag[0],e.clientY-drag[1]); };
  header.onlostpointercapture = () => { drag = null; save(); };
  function message(text,retry) {
    const p = document.createElement("p");
    p.textContent = text;
    if (retry) {
      const b = document.createElement("button");
      b.textContent = T("ещё раз","try again");
      b.onclick = () => owner ? load() : open();
      p.append(" ",b);
    }
    list.replaceChildren(p);
  }
  function render() {
    const rows = items.map(n => {
      const a = document.createElement("a"), text = document.createElement("span");
      const who = {...n,id:n.actor_id};
      a.href = typeof n.path === "string" && /^\/(?![/\\])/.test(n.path) ? n.path : n.username || n.actor_id ? R.to(who) : path();
      if (a.origin !== location.origin) a.href = path();
      if (!n.read_at) a.className = "unread";
      if (n.service_message) text.textContent = n.service_message;
      else {
        const name = document.createElement("b");
        name.textContent = R.name(n);
        text.append(name," ",R.notificationText(n));
      }
      text.append(R.when(n.created_at));
      a.append(R.face(who,32),text);
      a.onclick = e => {
        e.preventDefault();
        if (!n.read_at && n.id) {
          const group = cat, old = counts[group];
          n.read_at = true;
          a.classList.remove("unread");
          counts[group] = Math.max(0,(old || 0)-1);
          paint();
          R.call("POST","/notifications/ack",{ids:[n.id],state:"read"}).catch(() => {
            if (!items.includes(n)) return;
            n.read_at = null;
            a.classList.add("unread");
            counts[group] = old;
            paint();
          });
        }
        window.__go(a.pathname+a.search+a.hash);
      };
      return a;
    });
    list.replaceChildren(...rows);
    if (!rows.length) message(T("тут пока тихо","quiet so far"));
    footer();
  }
  async function load() {
    const turn = ++generation;
    pending = true;
    items = [];
    next = null;
    paint();
    message(T("загружаю…","loading…"));
    const before = pages.at(-1);
    try {
      const data = await R.get("/notifications?category=" + cat + (before ? "&before=" + encodeURIComponent(before) : ""),0);
      if (turn !== generation) return;
      if (!Array.isArray(data.items)) throw Error();
      items = data.items;
      next = data.next_before;
      render();
      list.scrollTop = 0;
    } catch (e) {
      if (turn !== generation) return;
      if (e.status === 401) message(T("сначала войди","log in first"));
      else message(T("не получилось загрузить уведомления","couldn't load notifications"),true);
    } finally {
      if (turn === generation) { pending = false; footer(); }
    }
  }
  function close() {
    generation++;
    host.hidden = true;
    owner = null;
    items = [];
    counts = {};
    pending = false;
    list.replaceChildren();
    try { sessionStorage.removeItem(KEY); } catch {}
  }
  async function open(saved) {
    if (!document.documentElement) return;
    if (!host.isConnected) document.documentElement.append(host);
    const turn = ++generation;
    cat = groups.includes(saved?.cat) ? saved.cat : "activity";
    pages = [null];
    folded = !!saved?.folded;
    box.classList.toggle("fold",folded);
    if (saved) {
      for (const k of ["width","height"]) if (/^\d+(\.\d+)?px$/.test(saved[k])) box.style[k] = saved[k];
    }
    const start = async () => {
      try {
        const me = await R.get("/auth/me",0);
        if (generation !== turn) return;
        if (!me?.id || (saved && me.id !== saved.owner)) return close();
        owner = me.id;
        host.hidden = false;
        if (Number.isFinite(saved?.left) && Number.isFinite(saved?.top)) place(saved.left,saved.top);
        paint();
        fit();
        R.get("/notifications/summary",0).then(d => {
          if (active() && owner === me.id && d) { counts = {...d}; paint(); }
        }).catch(() => {});
        load();
      } catch (e) {
        if (generation !== turn) return;
        if (saved) return close();
        message(e.status === 401 ? T("сначала войди","log in first") : T("нет связи с сайтом","can't reach the site"), e.status !== 401);
      }
    };
    if (!saved) {
      next = null;
      host.hidden = false;
      paint();
      message(T("загружаю…","loading…"));
    }
    await start();
  }
  for (const g of groups) {
    const b = document.createElement("button");
    b.append(document.createElement("span"),document.createElement("i"));
    b.onclick = () => {
      if (!owner) return;
      cat = g;
      pages = [null];
      save();
      load();
    };
    $("nav").append(b);
  }
  $("#prev").onclick = () => { if (pages.length>1) { pages.pop(); load(); } };
  $("#next").onclick = () => { if (next) { pages.push(next); load(); } };
  $("#close").onclick = close;
  $("#settings").onclick = () => st.notificationSettings();
  $("#full").onclick = () => window.__go(path());
  $("#fold").onclick = () => {
    folded = !folded;
    box.classList.toggle("fold",folded);
    paint();
    fit();
  };
  root.addEventListener("keydown",e => {
    if (e.key === "Escape") { e.stopPropagation(); close(); }
  });
  st.activity = {
    toggle: () => active() ? close() : open(),
    logout: () => { if (active() || owner) close(); },
    paint,
    counts(data,id) {
      if (!active() || !owner) return;
      if (owner !== id) return close();
      counts = {...data};
      paint();
    },
    news(group, fresh, cursor) {
      if (!active() || !owner || pending || cat !== group || pages.length !== 1 || !Array.isArray(fresh)) return;
      if (fresh[0]?.id !== items[0]?.id) {
        // Don't move the list under the pointer. The section button reloads page one.
        if (list.scrollTop < 4 && !list.matches(":hover")) {
          items = fresh;
          next = cursor;
          render();
          return !folded;
        }
        return;
      }
      if (fresh.some((x,i) => !!x.read_at !== !!items[i]?.read_at)) {
        const top = list.scrollTop;
        items = fresh;
        render();
        list.scrollTop = top;
      }
    }
  };
  function restore() {
    if (active()) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY));
      if (saved?.owner) open(saved);
    } catch {}
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded",restore,{once:true});
  else restore();
})();
