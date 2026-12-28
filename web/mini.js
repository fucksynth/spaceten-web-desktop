// A short hover shouldn't count as a profile visit.
(() => {
  const st = window.__st, R = st?.rf;
  if (!R || window !== top) return;
  const { T, el } = R;
  const host = document.createElement("spaceten-mini");
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<style>
:host{all:initial;position:fixed;display:block;z-index:2147483631;width:min(310px,calc(100vw - 16px));font:13px/1.4 "Segoe UI",sans-serif;color:var(--text);--r:14px;--s:8px}
:host([skin=icq]),:host([skin=original]){--r:3px;--s:2px;font:12px/1.45 Tahoma,sans-serif}
section{background:var(--card);border:1px solid var(--line);border-radius:var(--r);box-shadow:0 6px 24px #0003;overflow:auto;max-height:calc(100vh - 18px)}
a,footer,.rf-hold,button{display:flex;align-items:center;gap:6px}
a{padding:14px;gap:12px;color:inherit;text-decoration:none}
a:hover b{color:var(--link)}
.rf-face{position:relative;display:grid;place-items:center;width:54px;height:54px;flex:none;background:var(--raised);color:var(--link);font:bold 22px system-ui;border-radius:var(--r)}
img{width:54px;height:54px;border-radius:inherit;object-fit:cover}
i{position:absolute;right:-2px;bottom:-2px;width:11px;height:11px;border-radius:50%;background:#23b560;border:2px solid var(--card)}
div{min-width:0;color:var(--muted);font-size:12px}
b,small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
b{color:var(--text);font-size:15px}
small{font-size:inherit}
p{margin:0 14px 13px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
footer{border-top:1px solid var(--line);padding:9px;flex-wrap:wrap}
button{justify-content:center;border-radius:var(--s);border:1px solid var(--line);padding:6px 8px;background:var(--raised);color:inherit;font:inherit;cursor:pointer}
footer>*,button{flex:auto}
button:hover{color:var(--link);border-color:var(--link)}
button:disabled{opacity:.6}
svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.7}
</style><section></section>`;
  const box = root.querySelector("section");
  let anchor, timer, leave, version = 0;
  function close() {
    clearTimeout(timer);
    clearTimeout(leave);
    anchor = null;
    version++;
    host.remove();
    box.replaceChildren();
  }
  function later() {
    clearTimeout(leave);
    leave = setTimeout(() => {
      if (!box.querySelector("button:disabled")) close();
      else later();
    }, 220);
  }
  async function show(a, key, ticket, club) {
    const at = location.href;
    try {
      const [p, me] = await Promise.all([R.get((club ? "/clubs/" : "/people/") + encodeURIComponent(decodeURIComponent(key))), R.me()]);
      if (ticket !== version || !a.isConnected || location.href !== at || !p?.id) return;
      const palette = R.palette();
      for (const k of ["card","text","raised","line","muted","link"]) host.style.setProperty("--" + k, palette[k]);
      host.setAttribute("skin", window.__stpages || "reforged");
      const info = club ? el("div", {}, el("b", {}, p.name),
        el("small", {}, R.many(p.members || 0, ["участник","участника","участников"], ["member","members"])),
        p.private && T("закрытый клуб","private club")) : el("div", {}, el("b", {}, R.name(p)),
        p.username && el("small", {}, "@" + p.username),
        [p.online && T("в сети","online"), p.friend_count != null && T("друзей: ","friends: ") + p.friend_count].filter(Boolean).join(" · "));
      const link = R.link(a.pathname, {}, R.face(club ? {display_name:p.name,avatar_id:p.avatar_id} : p,54), info);
      link.onclick = e => {
        if (e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        close();
        R.go(a.pathname);
      };
      box.replaceChildren(link);
      if (p.status || p.intro || p.mood) box.append(el("p", {}, p.status || p.intro || p.mood));
      if (club && (!p.private || p.role)) {
        if (p.description) box.append(el("p", {}, p.description));
        if (me) box.append(el("footer", {}, R.btn(st.pages?.has(p.id) ? T("убрать с панели","unpin from sidebar") : T("закрепить слева","pin to sidebar"), () => { st.pages?.pin(p); close(); })));
      }
      if (!club && me && me.id !== p.id && !p.blocked) box.append(el("footer", {}, R.write(p), R.friend(p)));
      document.documentElement.append(host);
      const r = a.getBoundingClientRect(), w = host.offsetWidth, h = host.offsetHeight;
      host.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px";
      host.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.bottom + h + 14 <= innerHeight ? r.bottom + 6 : r.top - h - 6)) + "px";
    } catch { if (ticket === version) close(); }
  }
  document.addEventListener("pointerover", e => {
    if (e.pointerType === "touch" || e.buttons) return;
    if (e.target === host) return clearTimeout(leave);
    const a = e.target.closest?.("a[href]");
    const club = a?.pathname?.startsWith("/club/");
    const key = a?.origin === location.origin && a.pathname.match(/^\/(?:profile|club)\/([^/]+)\/?$/)?.[1];
    if (!key || key === "me") return;
    if (anchor === a) return clearTimeout(leave);
    close();
    anchor = a;
    timer = setTimeout(() => show(a, key, version, club), 380);
  }, true);
  document.addEventListener("pointerout", e => {
    if (!anchor || !(e.target === host || anchor.contains(e.target))) return;
    if (e.relatedTarget === host || (e.relatedTarget instanceof Node && anchor.contains(e.relatedTarget))) return;
    if (host.isConnected) later();
    else close();
  }, true);
  document.addEventListener("pointerdown", e => { if (anchor && e.target !== host) close(); }, true);
  document.addEventListener("keydown", e => { if (anchor && e.key === "Escape") close(); }, true);
  for (const event of ["scroll","resize","popstate","pagehide","blur"]) window.addEventListener(event, () => { if (anchor) close(); }, event === "scroll");
  window.navigation?.addEventListener("navigate", close);
  st.closeMini = close;
})();
