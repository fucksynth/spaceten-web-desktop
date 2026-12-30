// One webview per account. Tabs keep routes, scroll positions and the search you typed.
// Closing a tab never starts another chat connection or keeps a hidden page playing music.
(() => {
  const st = window.__st, R = st?.rf;
  if (!st?.site || !R || window !== top || st.pages) return;
  const { T } = R;
  const here = () => location.pathname + location.search + location.hash;
  const local = path => {
    if (typeof path !== "string" || !path || path.length > 4096) return "";
    try {
      const u = new URL(path, location.origin);
      if (u.origin === location.origin && !/^\/(?:api|public|assets|apps\/authorize|login|signup|auth|logout|reset_password|verify|invite)(?:\/|$)/i.test(u.pathname)
        && !u.pathname.startsWith("//") && !/[?&](?:token|code|key|password)=/i.test(u.search))
        return u.pathname + u.search + u.hash;
    } catch {}
    return "";
  };
  const names = () => ({
    home:T("домой","home"), messenger:T("сообщения","messages"), browse:T("люди","people"),
    activity:T("активность","activity"), blog:T("блог","blog"), forum:T("форум","forum"),
    clubs:T("клубы","clubs"), apps:T("игры и приложения","games and apps"), favs:T("избранное","favorites"), layouts:T("лейауты","layouts"),
    bulletins:T("бюллетени","bulletins"), settings:T("настройки","settings")
  });
  const title = path => {
    const [, kind, id] = path.split(/[/?#]/);
    if ((kind === "profile" || kind === "club") && id) return (kind === "profile" ? "@" : "") + id;
    return names()[kind] || kind || "SpaceTen";
  };
  const page = path => ({ path, name: title(path), y: 0 });
  const tab = path => ({ at: 0, items: [page(path)] });
  let tabs = [tab(here())], active = 0, managed = false, jumping = false;
  let recently = [], visited = [], user = "", pinned = [], last = "", timer, generation = 0;
  const current = () => tabs[active], entry = () => current().items[current().at];
  const send = () => {
    const data = JSON.stringify({ t:"pages", names:tabs.map(t => t.items[t.at].name), active, managed,
      back:current().at > 0, forward:current().at + 1 < current().items.length });
    if (data !== last) { last = data; st.say(JSON.parse(data)); }
  };
  const read = (key, storage = localStorage) => {
    try { return JSON.parse(storage.getItem(key)); } catch { return null; }
  };
  const save = (key, v, storage = localStorage) => {
    try { storage.setItem(key, JSON.stringify(v)); } catch {}
  };
  // Page reloads replace the document, including this script. Keep only the
  // open routes until the next load, without page titles, forms or back stacks.
  const snapshot = "st.reloadTabs";
  const resumable = path => local(path) && /^\/(?:home|profile|messenger|browse|people|activity|friends|blog|entry|forum|club|clubs|apps|favs|layouts|bulletin|bulletins|create_blog|create_bulletin)(?:\/|$)/.test(path);
  let pending = read(snapshot, sessionStorage);
  try { sessionStorage.removeItem(snapshot); } catch {}
  addEventListener("pagehide", () => {
    if (!user || tabs.length < 2 || !local(here())) return;
    const paths = tabs.map((t,i) => {
      const path = t.items[t.at].path.split(/[?#]/)[0];
      return i === active ? null : resumable(path) ? path : "";
    }).filter(p => p !== "");
    if (paths.length > 1) save(snapshot, { user, paths }, sessionStorage);
  });
  function resume() {
    if (managed || pending?.user !== user || performance.getEntriesByType("navigation")[0]?.type !== "reload") return;
    const paths = pending.paths;
    if (!Array.isArray(paths) || paths.length < 2 || paths.length > 24 ||
        paths.filter(p => p === null).length !== 1 || paths.some(p => p !== null && !resumable(p))) return;
    const opened = current();
    tabs = paths.map(p => p === null ? opened : tab(p));
    active = paths.indexOf(null);
    managed = true;
    send();
  }
  const remember = () => {
    const e = entry();
    if (e.path !== here() || !local(e.path)) return;
    const label = document.title.replace(/\s*[|·-]\s*spaceten.*$/i, "").trim();
    if (label && !/^spaceten/i.test(label)) e.name = label.slice(0,90);
    if (user && !/^\/(?:create_|edit_|settings|report|messenger|search)/.test(e.path) && !/\/(?:new|edit|create|edit_topic|new_topic|share|manage_members|blocked|requests)\/?$/.test(location.pathname)) {
      visited = [{ name:e.name, path:e.path }, ...visited.filter(o => o.path !== e.path)].slice(0,80);
    }
    send();
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(remember, 380); };
  function capture() {
    const e = entry();
    e.y = R.position();
    e.query = history.state?.rfq;
    st.flushDrafts?.();
  }
  function moved(kind) {
    if (jumping || here() === entry().path) return;
    const t = current(), p = here();
    if (kind === "replace") t.items[t.at] = page(p);
    else if (kind === "traverse" && t.items[t.at-1]?.path === p) t.at--;
    else if (kind === "traverse" && t.items[t.at+1]?.path === p) t.at++;
    else {
      t.items.splice(t.at + 1, Infinity, page(p));
      if (t.items.length > 60) t.items.shift();
      t.at = t.items.length-1;
    }
    send();
    later();
  }
  if (window.navigation) {
    navigation.addEventListener("navigate", e => {
      if (!jumping && e.destination.url !== location.href) capture();
    });
    navigation.addEventListener("currententrychange", e => moved(e.navigationType));
  } else addEventListener("popstate", () => moved("traverse"));
  // Switching tabs doesn't push a visit onto the other tab's back stack.
  let restore = null;
  function show() {
    st.closeView?.();
    st.close?.();
    st.closeMini?.();
    R.shut();
    const e = entry();
    restore = e.y;
    jumping = true;
    try {
      history.replaceState(e.query ? { rfq:e.query } : null, "", e.path);
      dispatchEvent(new PopStateEvent("popstate", { state:history.state }));
      if (!R.takes(location.pathname)) {
        const path = e.path;
        setTimeout(() => { if (here() === path) scrollTo(0,e.y); }, 200);
      }
    } finally { jumping = false; restore = null; }
    send();
    later();
  }
  function canLeave() {
    if (st.draft?.()) return false;
    return !R.unsaved() || confirm(T("вложения или правки не сохранятся. всё равно перейти?", "attachments or edits will be lost. switch anyway?"));
  }
  function open(path = "/home", background = false) {
    const p = local(path);
    if (!p || !local(here())) return false;
    if (tabs.length >= 24) { R.toast(T("открыто уже 24 вкладки","24 tabs are already open")); return true; }
    if (!background && !canLeave()) return true;
    capture();
    managed = true;
    tabs.push(tab(p));
    if (background) send();
    else { active = tabs.length - 1; show(); }
    return true;
  }
  function command(action, i = active) {
    if (!local(here())) return;
    if (action === "list") return st.library?.("tabs");
    if (action === "next" || action === "prev")
      return command("use", (active + tabs.length + (action === "next" ? 1 : -1)) % tabs.length);
    if (action === "add") return open();
    if (action === "undo") {
      if (!recently.length || tabs.length >= 24 || !canLeave()) return;
      capture();
      tabs.push(recently.pop());
      active = tabs.length-1;
      return show();
    }
    if (!tabs[i]) return;
    if (action === "close") {
      if (tabs.length < 2 || i === active && !canLeave()) return;
      capture();
      recently.push(tabs.splice(i,1)[0]);
      if (recently.length > 8) recently.shift();
      const changed = i === active;
      if (i < active || active === tabs.length) active--;
      return changed ? show() : send();
    }
    if (action === "use" && active !== i && canLeave()) {
      capture();
      active = i;
      show();
    }
  }
  function step(d, fallback) {
    if (!managed || !local(here())) return false;
    if (!canLeave()) return true;
    const t = current();
    if (t.items[t.at+d]) { capture(); t.at += d; show(); }
    else if (fallback) R.go(fallback);
    return true;
  }
  const link = e => e.composedPath().find(n => n instanceof HTMLAnchorElement && n.href);
  function follow(e) {
    if (e.defaultPrevented || !(e.button === 1 || e.button === 0 && e.ctrlKey)) return;
    const a = link(e);
    if (!a || a.hasAttribute("download") || !local(a.href)) return;
    if (open(a.href, !e.shiftKey)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  addEventListener("click", follow, true);
  addEventListener("auxclick", follow, true);

  const clubs = () => st.say({ t:"clubs", list:pinned.map(({ name,slug,unread }) => ({ name,slug,unread })) });
  const persist = () => {
    if (user) save("st.pinnedClubs:" + user, pinned.map(({id,name,slug,since}) => ({id,name,slug,since})));
    clubs();
  };
  const newest = rows => rows.reduce((time,e) => Math.max(time,Date.parse(e.created_at)||0),0);
  const mark = (id, rows) => {
    const c = pinned.find(x => x.id === id);
    const path = location.pathname.replace(/\/$/,"");
    if (!c || !["/club/"+c.slug, "/club/"+c.slug+"/entries"].includes(path) || document.hidden) return;
    const time = Math.max(c.since || 0, newest(rows));
    if (c.since === time && !c.unread) return;
    c.since = time;
    c.unread = 0;
    persist();
  };
  let polling = false, queued = false;
  const poll = async () => {
    if (document.hidden || !navigator.onLine || !user) return;
    if (polling) { queued = true; return; }
    polling = true;
    try {
      for (const c of [...pinned]) {
        if (!pinned.includes(c) || document.hidden) break;
        try {
          const rows = await R.entries("blog", { club:c.id })(1);
          if (!pinned.includes(c) || document.hidden) continue;
          if (c.since == null) { c.since = newest(rows); persist(); continue; }
          c.unread = rows.slice(0,20).filter(e => Date.parse(e.created_at) > c.since).length;
          clubs();
        } catch (e) {
          if (pinned.includes(c) && (e.status === 403 || e.status === 404)) {
            c.unread = 0;
            clubs();
          }
        }
      }
    } finally {
      polling = false;
      if (queued) { queued = false; poll(); }
    }
  };
  function reset() {
    if (!user && !managed && !pinned.length) return;
    user = "";
    pending = null;
    st.clearSearch?.();
    st.closeView?.();
    generation++;
    recently = []; visited = []; pinned = [];
    tabs = [tab(here())]; active = 0; managed = false; restore = null;
    clubs(); send();
  }
  function identify(id) {
    if (!id || id === user) return;
    if (user) reset();
    user = id;
    resume();
    pending = null;
    const list = read("st.pinnedClubs:"+user);
    pinned = Array.isArray(list) ? list.filter(c => typeof c?.name === "string" && R.ID.test(c.id) && /^[\w-]{1,64}$/.test(c.slug)).slice(0,6) : [];
    clubs(); poll(); later();
  }
  function unpin(id) {
    const i = pinned.findIndex(x => x.id === id);
    if (i < 0) return;
    pinned.splice(i,1);
    persist();
  }
  function pin(c) {
    if (!user || !R.ID.test(c.id) || typeof c.name !== "string" || !/^[\w-]{1,64}$/.test(c.username)) return;
    if (pinned.some(x => x.id === c.id)) return unpin(c.id);
    if (pinned.length >= 6) return R.toast(T("можно закрепить до 6 клубов","you can pin up to 6 clubs"));
    pinned.push({id:c.id, slug:c.username, name:c.name, since:null, unread:0});
    persist();
    poll();
  }
  st.pages = {
    open, command, step, identify, reset, mark, pin, unpin, pins:() => pinned.map(({id,name}) => ({id,name})),
    has:id => pinned.some(c=>c.id === id),
    list:() => tabs.map((t,index) => ({ index, name:t.items[t.at].name, tag:index === active ? T("открыта","active") : "" })),
    history:() => visited, clear:() => { visited=[]; },
    scroll:() => { const y = restore; restore = null; return y; },
    update:() => moved("push")
  };
  const start = () => {
    send();
    later();
    const mine = generation;
    R.me().then(me => { if (mine === generation && me?.id) identify(me.id); }).catch(() => {});
    if (document.head) new MutationObserver(ms => { if (ms.some(m => m.target.nodeName === "TITLE" || m.target.parentNode?.nodeName === "TITLE")) later(); }).observe(document.head, { subtree:true,characterData:true,childList:true });
  };
  if (document.body) start(); else addEventListener("DOMContentLoaded", start, { once:true });
  setInterval(poll, 120000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
})();
