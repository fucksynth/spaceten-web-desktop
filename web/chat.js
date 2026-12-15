// our own chat. on /messenger the site's chat steps aside and this one takes the whole page:
// conversations on the left, your messages on the right and theirs on the left, everything moves smoothly.
// it talks to the same api and the same sockets the site uses, nothing else. the site's chat is one click away in the header
(() => {
  if (window !== top) return;
  const st = window.__st;
  if (!st?.say) return;
  const T = (ru, en) => window.__sttr === "en" ? en : ru;
  const SITE = "spaceten-chat-site";
  const API = "/api/v1";
  const ID = /^[\w-]{8,64}$/;
  const H = { "Content-Type": "application/json", "X-SpaceTen-Request": "1" };
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

  async function get(p) {
    const r = await fetch(API + p, { credentials: "same-origin" });
    if (!r.ok) throw Object.assign(Error(String(r.status)), { status: r.status });
    return r.json();
  }
  async function call(method, p, body) {
    const r = await fetch(API + p, { method, credentials: "same-origin", headers: H, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!r.ok) {
      const d = await r.json().catch(() => null);
      throw Object.assign(Error(typeof d?.detail === "string" ? d.detail : String(r.status)), { status: r.status });
    }
    return r.status === 204 ? null : r.json().catch(() => null);
  }
  const pic = id => id && ID.test(id) ? API + "/media/" + id : "";
  // where we are: the list, or one conversation. /messenger/new and the rest belong to the site
  const here = () => {
    if (localStorage.getItem(SITE) === "1") return null;
    const m = location.pathname.match(/^\/messenger(?:\/([\w-]{8,64}))?\/?$/);
    return m ? { id: m[1] || null } : null;
  };

  // ---- looks
  const css = document.createElement("style");
  css.textContent = `
html.stx-on main.legacy-messenger{display:none!important}
html.stx-on,html.stx-on body{overflow:hidden!important}
#stx{--r:16px;--e:cubic-bezier(.2,.8,.2,1);
  --side:color-mix(in srgb,var(--t) 4%,var(--b));--hover:color-mix(in srgb,var(--t) 8%,var(--b));--sel:color-mix(in srgb,var(--t) 13%,var(--b));
  --line:color-mix(in srgb,var(--t) 11%,var(--b));--muted:color-mix(in srgb,var(--t) 58%,var(--b));--their:color-mix(in srgb,var(--t) 9%,var(--b));
  --mine:color-mix(in srgb,var(--a) 32%,var(--b));--input:color-mix(in srgb,var(--t) 7%,var(--b));
  position:fixed;inset:0;z-index:40;display:flex;background:var(--b);color:var(--t);font:14px/1.4 "Segoe UI",system-ui,sans-serif;animation:stx-fade .25s var(--e)}
#stx *{box-sizing:border-box}
#stx [hidden]{display:none!important}
#stx,#stx header{text-align:left}
#stx button{font:inherit;color:inherit;cursor:pointer}
#stx img{display:block}
.stx-side{flex:none;width:280px;display:flex;flex-direction:column;background:var(--side);border-right:1px solid var(--line)}
.stx-icon{flex:none;width:32px;height:32px;display:grid;place-items:center;border:0;border-radius:8px;background:none;color:var(--muted)!important;transition:background .15s,color .15s,transform .15s var(--e)}
.stx-icon:hover{background:var(--hover);color:var(--t)!important}
.stx-icon:active{transform:scale(.9)}
.stx-icon svg{width:20px;height:20px}
.stx-list{flex:1;overflow-y:auto;padding:8px 0;scrollbar-width:thin;scrollbar-color:var(--sel) transparent}
.stx-label-add{display:flex;align-items:center;justify-content:space-between;padding-right:10px!important}
.stx-label-add .stx-icon{width:22px;height:22px}
.stx-label-add .stx-icon svg{width:16px;height:16px}
.stx-label{padding:10px 16px 4px;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}
.stx-c{display:flex;align-items:center;gap:10px;width:calc(100% - 16px);margin:1px 8px;padding:6px 8px;border:0;border-radius:8px;background:none;text-align:left;transition:background .15s var(--e),transform .15s var(--e)}
.stx-c:hover{background:var(--hover)}
.stx-c.on{background:var(--sel)}
.stx-c:active{transform:scale(.985)}
.stx-av{flex:none;width:36px;height:36px;border-radius:50%;object-fit:cover;background:var(--sel)}
.stx-letter{display:grid;place-items:center;color:var(--t);font-weight:700;background:color-mix(in srgb,var(--a) 45%,var(--b))!important}
.stx-c div{flex:1;min-width:0}
.stx-c b,.stx-c small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stx-c b{font-weight:600}
.stx-c.new b{color:var(--t)}
.stx-c small{color:var(--muted);font-size:12px}
.stx-badge{flex:none;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#f23f43;color:#fff;font:700 11px/18px "Segoe UI",sans-serif;text-align:center;animation:stx-pop .25s var(--e)}
.stx-mark{flex:none;color:var(--muted);font-size:12px}
.stx-main{position:relative;flex:1;min-width:0;display:flex;flex-direction:column}
.stx-head{flex:none;display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 12px 6px 16px;border-bottom:1px solid var(--line);box-shadow:0 1px 3px rgba(0,0,0,.14);z-index:2}
.stx-head .stx-av{width:30px;height:30px}
.stx-head div{flex:1;min-width:0}
.stx-head a{color:var(--t);font-weight:700;text-decoration:none}
.stx-head a:hover{text-decoration:underline}
.stx-head small{display:block;color:var(--muted);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:color .2s}
.stx-head small.typing{color:var(--a)}
.stx-dots i{display:inline-block;width:4px;height:4px;margin:0 1px;border-radius:50%;background:currentColor;animation:stx-dot 1.2s infinite}
.stx-dots i:nth-child(2){animation-delay:.15s}.stx-dots i:nth-child(3){animation-delay:.3s}
.stx-pins{flex:none;max-height:0;overflow:hidden;border-bottom:1px solid transparent;transition:max-height .25s var(--e),border-color .25s}
.stx-pins.open{max-height:220px;overflow-y:auto;border-color:var(--line)}
.stx-pins button{display:block;width:100%;padding:7px 16px;border:0;background:none;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .15s}
.stx-pins button:hover{background:var(--hover)}
.stx-pins button::before{content:"📌 ";opacity:.7}
.stx-scroll{flex:1;overflow-y:auto;overflow-x:hidden;padding:8px 16px 4px;scrollbar-width:thin;scrollbar-color:var(--sel) transparent;overscroll-behavior:contain}
.stx-scroll.fresh{animation:stx-fade .3s var(--e)}
#stx .stx-top{padding:18px 0 8px;text-align:center;color:var(--muted);font-size:12px}
.stx-day{display:flex;align-items:center;gap:10px;margin:18px 0 6px;color:var(--muted);font-size:11px;font-weight:600}
.stx-day::before,.stx-day::after{content:"";flex:1;height:1px;background:var(--line)}
.stx-m{position:relative;display:flex;flex-direction:column;align-items:flex-start;padding:0 0 0 44px;margin:1px 0}
.stx-m.me{align-items:flex-end;padding:0 0 0 44px}
.stx-m[data-g~=s]{margin-top:12px}
.stx-m .who{display:none;margin:0 0 3px 4px;font-weight:700;font-size:13px}
.stx-m:not(.me)[data-g~=s] .who{display:block}
#stx .stx-m .face{display:none;position:absolute;left:0;top:21px;width:34px;height:34px;border-radius:50%;object-fit:cover;background:var(--sel)}
#stx .stx-m:not(.me)[data-g~=s] .face{display:block}
#stx .stx-m:not(.me)[data-g~=s] .face.stx-letter{display:grid}
.stx-row{position:relative;display:flex;align-items:center;max-width:min(72%,640px)}
.stx-m.me .stx-row{flex-direction:row-reverse}
.stx-b{position:relative;min-width:0;padding:7px 12px;border-radius:var(--r);background:var(--their);overflow-wrap:break-word;white-space:pre-wrap;transition:background .25s,border-radius .2s,opacity .25s,box-shadow .3s}
.stx-m.me .stx-b{background:var(--mine)}
.stx-m:not(.me):not([data-g~=s]) .stx-b{border-top-left-radius:5px}
.stx-m:not(.me):not([data-g~=e]) .stx-b{border-bottom-left-radius:5px}
.stx-m.me:not([data-g~=s]) .stx-b{border-top-right-radius:5px}
.stx-m.me:not([data-g~=e]) .stx-b{border-bottom-right-radius:5px}
.stx-b a{color:color-mix(in srgb,var(--a) 70%,var(--t));text-decoration:underline;text-underline-offset:2px}
.stx-b .ed{margin-left:6px;color:var(--muted);font-size:11px;white-space:nowrap}
.stx-m.pending .stx-b{opacity:.55}
.stx-m.failed .stx-b{box-shadow:0 0 0 2px #e5484d;cursor:pointer}
.stx-m.flash .stx-b{box-shadow:0 0 0 3px color-mix(in srgb,var(--a) 60%,transparent)}
.stx-q{display:block;width:100%;margin:-1px 0 5px;padding:3px 8px;border:0;border-left:3px solid color-mix(in srgb,var(--a) 70%,var(--t));border-radius:4px;background:color-mix(in srgb,var(--t) 7%,transparent);color:var(--muted)!important;font-size:12px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stx-q b{color:var(--t);margin-right:5px}
.stx-media{display:grid;gap:3px;margin:-3px -8px 4px;border-radius:12px;overflow:hidden}
.stx-b:not(:has(.stx-t)) .stx-media{margin-bottom:-3px}
.stx-media[data-n="2"],.stx-media[data-n="4"]{grid-template-columns:1fr 1fr}
.stx-media[data-n="3"]{grid-template-columns:1fr 1fr}.stx-media[data-n="3"] img:first-child{grid-column:1/-1}
.stx-media img{width:100%;max-width:340px;max-height:340px;min-height:60px;object-fit:cover;background:var(--sel);cursor:zoom-in;transition:filter .2s}
.stx-media img:hover{filter:brightness(1.08)}
.stx-m.stx-stk .stx-b{padding:0;background:none!important}
.stx-m.stx-stk .stx-media{margin:0;border-radius:0;overflow:visible}
.stx-m.stx-stk .stx-media img{width:auto;max-width:160px;max-height:160px;min-height:0;object-fit:contain;background:none;cursor:default}
/* the hover bar floats next to the bubble and takes no room, so it never squeezes the text */
.stx-act{position:absolute;z-index:3;top:50%;left:calc(100% + 6px);display:flex;gap:2px;padding:2px;border-radius:8px;background:var(--side);box-shadow:0 2px 8px rgba(0,0,0,.25);white-space:nowrap;opacity:0;transform:translateY(-50%) scale(.9);pointer-events:none;transition:opacity .15s var(--e),transform .15s var(--e)}
.stx-m.me .stx-act{left:auto;right:calc(100% + 6px)}
.stx-m:hover .stx-act,.stx-m.menu .stx-act{opacity:1;transform:translateY(-50%);pointer-events:auto}
.stx-act .stx-icon{width:28px;height:28px}
.stx-act .stx-icon svg{width:17px;height:17px}
.stx-rx{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px}
.stx-rx button{display:flex;align-items:center;gap:4px;height:24px;padding:0 8px;border:1px solid var(--line);border-radius:12px;background:var(--input);font-size:13px;transition:transform .15s var(--e),background .15s,border-color .15s;animation:stx-pop .25s var(--e)}
.stx-rx button:hover{transform:scale(1.06)}
.stx-rx button.mine{border-color:color-mix(in srgb,var(--a) 70%,transparent);background:color-mix(in srgb,var(--a) 18%,var(--b))}
.stx-rx small{font-size:11px;color:var(--muted)}
.stx-time{display:none;margin:3px 6px 0;color:var(--muted);font-size:11px}
.stx-m[data-g~=e] .stx-time{display:block}
.stx-at{align-self:center;padding:0 6px;color:var(--muted);font-size:11px;white-space:nowrap}
.stx-pop{position:absolute;z-index:5;bottom:calc(100% - 6px);display:flex;flex-direction:column;min-width:170px;padding:5px;border:1px solid var(--line);border-radius:10px;background:var(--side);box-shadow:0 8px 24px rgba(0,0,0,.35);animation:stx-pop .16s var(--e)}
.stx-m:not(.me) .stx-pop{left:44px}.stx-m.me .stx-pop{right:0}
.stx-pop.rx{flex-direction:row;min-width:0}
.stx-pop.rx button{width:34px;height:34px;border:0;border-radius:8px;background:none;font-size:19px;transition:background .12s,transform .12s var(--e)}
.stx-pop.rx button:hover{background:var(--hover);transform:scale(1.15)}
.stx-pop .it{padding:7px 10px;border:0;border-radius:6px;background:none;text-align:left;transition:background .12s}
.stx-pop .it:hover{background:var(--hover)}
.stx-pop .it.bad{color:#f06b6e}
.stx-pop .it.bad:hover{background:#da373c;color:#fff}
.stx-down{position:absolute;right:24px;bottom:96px;z-index:3;padding:7px 14px;border:0;border-radius:99px;background:var(--a);color:#fff!important;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.3);opacity:0;transform:translateY(10px);pointer-events:none;transition:opacity .2s var(--e),transform .2s var(--e)}
.stx-down.show{opacity:1;transform:none;pointer-events:auto}
.stx-bottom{flex:none;padding:0 16px 14px}
.stx-bar{display:flex;align-items:center;gap:8px;max-height:0;overflow:hidden;padding:0 12px;border-radius:10px 10px 0 0;background:color-mix(in srgb,var(--t) 4%,var(--b));font-size:12px;color:var(--muted);transition:max-height .2s var(--e),padding .2s}
.stx-bar.open{max-height:40px;padding:7px 12px}
.stx-bar span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stx-bar b{color:var(--t)}
.stx-bar .stx-icon{width:22px;height:22px}
.stx-files{display:flex;gap:8px;flex-wrap:wrap;padding:0}
.stx-files:not(:empty){padding:8px 4px}
.stx-files div{position:relative;width:72px;height:72px;border-radius:8px;overflow:hidden;animation:stx-pop .2s var(--e)}
.stx-files img{width:100%;height:100%;object-fit:cover}
.stx-files button{position:absolute;top:3px;right:3px;width:20px;height:20px;border:0;border-radius:50%;background:rgba(0,0,0,.65);color:#fff!important;font-size:13px;line-height:20px;padding:0}
.stx-compose{display:flex;align-items:flex-end;gap:2px;padding:5px 6px;border:1px solid transparent;border-radius:12px;background:var(--input);transition:border-color .2s,box-shadow .2s}
.stx-bar.open~.stx-compose{border-top-left-radius:0;border-top-right-radius:0}
.stx-compose:focus-within{border-color:color-mix(in srgb,var(--a) 45%,transparent);box-shadow:0 0 0 3px color-mix(in srgb,var(--a) 14%,transparent)}
/* the site styles every textarea, ours keeps its own size */
#stx .stx-compose textarea{flex:1;width:auto!important;min-width:0;min-height:0!important;height:34px;max-height:200px;margin:0!important;padding:7px 8px!important;border:0!important;border-radius:0!important;outline:0;box-shadow:none!important;resize:none;background:none!important;color:var(--t)!important;font:inherit;line-height:20px}
.stx-compose .stx-icon{width:34px;height:34px}
.stx-compose .send{color:var(--a)!important}
.stx-compose .attach-btn{flex:none;width:34px!important;height:34px!important;padding:6px!important;border:0!important;border-radius:8px!important;background:none!important;color:var(--muted)!important;box-shadow:none!important;transition:background .15s,color .15s}
.stx-compose .attach-btn:hover{background:var(--hover)!important;color:var(--t)!important}
.stx-note{min-height:16px;padding:4px 6px 0;font-size:11px;color:var(--muted);transition:color .2s}
.stx-note.bad{color:#f06b6e}
.stx-cant{padding:14px;border-radius:10px;background:var(--input);color:var(--muted);text-align:center}
#stx .stx-empty{flex:1;display:grid;place-items:center;align-content:center;gap:8px;color:var(--muted);text-align:center}
.stx-empty b{font-size:16px;color:var(--t)}
.stx-drop{position:absolute;inset:8px;z-index:6;display:grid;place-items:center;border:2px dashed var(--a);border-radius:14px;background:color-mix(in srgb,var(--b) 80%,transparent);font-size:16px;font-weight:600;opacity:0;pointer-events:none;transition:opacity .15s}
.stx-drop.show{opacity:1}
.stx-view{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(0,0,0,.82);opacity:0;pointer-events:none;transition:opacity .2s var(--e);cursor:zoom-out}
.stx-view.show{opacity:1;pointer-events:auto}
.stx-view img{max-width:92vw;max-height:88vh;border-radius:8px;transform:scale(.94);transition:transform .25s var(--e);box-shadow:0 10px 40px rgba(0,0,0,.5)}
.stx-view.show img{transform:none}
.stx-m.in .stx-row{animation:stx-in .28s var(--e)}
.stx-m.me.in .stx-row{animation-name:stx-in-me}
.stx-m.out{animation:stx-out .22s var(--e) forwards}
.stx-sheet{position:absolute;left:12px;right:12px;bottom:12px;z-index:8;display:flex;flex-direction:column;gap:8px;max-height:min(60%,420px);padding:10px 12px 12px;border:1px solid var(--line);border-radius:14px;background:var(--side);box-shadow:0 -6px 30px rgba(0,0,0,.35);opacity:0;transform:translateY(24px);transition:opacity .22s var(--e),transform .25s var(--e)}
.stx-sheet.show{opacity:1;transform:none}
.stx-sheet-top{display:flex;align-items:center;gap:6px}
.stx-sheet-top div{flex:1;min-width:0}
.stx-sheet-top b{display:block;font-size:15px}
.stx-sheet-top small{color:var(--muted);font-size:12px}
.stx-sheet-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:6px;overflow-y:auto;scrollbar-width:thin}
.stx-sheet-grid img{width:100%;aspect-ratio:1;object-fit:contain;border-radius:8px;transition:transform .15s var(--e),background .15s}
.stx-sheet-grid img:hover{transform:scale(1.08);background:var(--hover)}
.stx-add{align-self:stretch;height:36px;border:0;border-radius:10px;background:var(--a);color:#fff!important;font-weight:600;transition:filter .15s,opacity .2s}
.stx-add:hover{filter:brightness(1.1)}
.stx-add.done{background:var(--hover);color:var(--muted)!important;cursor:default}
.stx-card{display:flex;align-items:center;gap:10px;width:100%;margin-top:6px;padding:6px 8px;border:1px solid var(--line);border-radius:10px;background:color-mix(in srgb,var(--t) 5%,transparent);text-align:left;white-space:normal;transition:background .15s}
.stx-card:hover{background:var(--hover)}
.stx-card-pics{display:grid;grid-template-columns:1fr 1fr;gap:2px;width:44px;flex:none}
.stx-card-pics img{width:21px;height:21px;object-fit:contain}
.stx-card b{display:block}
.stx-card small{color:var(--muted);font-size:12px}
.stx-m.stx-stk[data-pack] .stx-media img{cursor:pointer}
#stx .stk{margin:0 0 6px!important;border:1px solid var(--line)!important;border-radius:12px!important;background:var(--side)!important;animation:stx-pop .2s var(--e);transform-origin:bottom left}
@keyframes stx-in{from{opacity:0;transform:translate(-10px,8px)}}
@keyframes stx-in-me{from{opacity:0;transform:translate(10px,8px)}}
@keyframes stx-out{to{opacity:0;transform:scale(.96);max-height:0;margin:0}}
@keyframes stx-fade{from{opacity:0;transform:translateY(4px)}}
@keyframes stx-pop{from{opacity:0;transform:scale(.94) translateY(4px)}}
@keyframes stx-dot{0%,60%,100%{opacity:.3;transform:none}30%{opacity:1;transform:translateY(-3px)}}
@media (max-width:700px){.stx-side{width:68px}.stx-c div,.stx-c .stx-badge,.stx-label span{display:none}.stx-label-add{justify-content:center;padding:10px 0 4px!important}}
@media (prefers-reduced-motion:reduce){#stx *,#stx{animation:none!important;transition:none!important}}
`;

  // ---- little helpers for building
  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids.flat().filter(k => k != null && k !== false));
    return e;
  };
  const ICONS = {
    plus: "M12 5v14M5 12h14",
    send: "M4 12 20 4l-6 16-3-7z",
    clip: "M16.5 6.5 8.4 14.6a2 2 0 0 0 2.8 2.8l8.1-8.1a4 4 0 0 0-5.7-5.7L5.5 11.7a6 6 0 0 0 8.5 8.5L20 14.2",
    reply: "M10 7 4 12l6 5M4 12h10a6 6 0 0 1 6 6",
    smile: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01",
    more: "M6 12h.01M12 12h.01M18 12h.01",
    pin: "M9 4h6l-1 6 4 3H6l4-3zM12 13v7",
    site: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
    close: "M6 6l12 12M18 6 6 18",
    gear: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  };
  const icon = (d, title) => {
    const b = el("button", { type: "button", className: "stx-icon", title: title || "", ariaLabel: title || "" });
    b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[d]}"/></svg>`;
    return b;
  };
  function face(id, name, cls = "stx-av") {
    const src = pic(id);
    if (src) return el("img", { className: cls, src, alt: "", loading: "lazy" });
    const f = el("span", { className: cls + " stx-letter", textContent: ([...(name || "?").trim()][0] || "?").toUpperCase() });
    return f;
  }
  const clock = s => { const d = new Date(s); return isNaN(d) ? "" : d.toLocaleTimeString(T("ru-RU", "en-GB"), { hour: "2-digit", minute: "2-digit" }); };
  const full = s => { const d = new Date(s); return isNaN(d) ? "" : d.toLocaleString(T("ru-RU", "en-GB")); };
  const dayOf = s => { const d = new Date(s); return isNaN(d) ? "" : d.toDateString(); };
  const dayName = s => {
    const d = new Date(s), now = new Date(), y = new Date(Date.now() - 864e5);
    if (d.toDateString() === now.toDateString()) return T("сегодня", "today");
    if (d.toDateString() === y.toDateString()) return T("вчера", "yesterday");
    return d.toLocaleDateString(T("ru-RU", "en-GB"), { day: "numeric", month: "long", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
  };
  // plain text with links, nothing from the message ever lands as html
  function text(s) {
    const f = document.createDocumentFragment();
    const re = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;
    let at = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > at) f.append(s.slice(at, m.index));
      f.append(el("a", { href: m[1], textContent: m[1], target: "_blank", rel: "noreferrer" }));
      at = m.index + m[1].length;
    }
    if (at < s.length) f.append(s.slice(at));
    return f;
  }

  // ---- state
  let me = null, my = null;
  let convs = [], cid = null, conv = null, can = true;
  const msgs = new Map();
  let pins = [], cursor = null, nextBefore = null, loadingOld = false, typing = false, typingOff = null;
  let reply = null, editing = null, files = [], pop = null;
  let root = null, ui = {};
  const nodes = new Map();
  let ws = null, wsTry = 0, wsPing = null, sum = null, sumPing = null, revision = "";
  let loadedOnce = false, meReady = Promise.resolve();

  // ---- the frame
  function build() {
    ui.list = el("div", { className: "stx-list" });
    const side = el("aside", { className: "stx-side" }, ui.list);

    ui.face = el("span", { className: "stx-av" });
    ui.name = el("a", { href: "#" });
    ui.name.onclick = e => { e.preventDefault(); if (conv?.username) go("/profile/" + encodeURIComponent(conv.username)); };
    ui.status = el("small");
    ui.pinBtn = icon("pin", T("закреплённые", "pinned"));
    ui.pinBtn.onclick = () => ui.pins.classList.toggle("open");
    const old = icon("site", T("чат сайта", "the site's chat"));
    old.onclick = () => {
      localStorage.setItem(SITE, "1");
      sync();
      // the site slept under our pages, it has to look at the address first
      if (st.rf?.on()) { st.rf.sync(); st.rf.wake(); }
    };
    ui.head = el("header", { className: "stx-head" }, ui.face, el("div", {}, ui.name, ui.status), ui.pinBtn, old);
    ui.pins = el("div", { className: "stx-pins" });
    ui.top = el("div", { className: "stx-top" });
    ui.msgs = el("div");
    ui.scroll = el("div", { className: "stx-scroll" }, ui.top, ui.msgs);
    ui.scroll.addEventListener("scroll", scrolled, { passive: true });
    new ResizeObserver(() => { if (stick) ui.scroll.scrollTop = ui.scroll.scrollHeight; }).observe(ui.msgs);
    ui.down = el("button", { type: "button", className: "stx-down", textContent: T("новые сообщения ↓", "new messages ↓") });
    ui.down.onclick = () => bottom(true);

    ui.bar = el("div", { className: "stx-bar" });
    ui.files = el("div", { className: "stx-files" });
    ui.input = el("textarea", { rows: 1, maxLength: 8000, placeholder: T("написать сообщение", "write a message"), spellcheck: true });
    ui.input.addEventListener("input", () => { grow(); typed(); });
    ui.input.addEventListener("keydown", keys);
    ui.input.addEventListener("paste", e => {
      const got = [...(e.clipboardData?.files || [])].filter(f => /^image\//.test(f.type));
      if (got.length) { e.preventDefault(); attach(got); }
    });
    ui.pick = el("input", { type: "file", multiple: true, accept: "image/jpeg,image/png,image/webp,image/gif", hidden: true });
    ui.pick.onchange = () => { attach([...ui.pick.files]); ui.pick.value = ""; };
    const clip = icon("clip", T("прикрепить картинки", "attach pictures"));
    clip.classList.add("attach-btn");
    clip.onclick = () => ui.pick.click();
    const go2 = icon("send", T("отправить", "send"));
    go2.classList.add("send");
    go2.onclick = () => submit();
    ui.compose = el("div", { className: "stx-compose" }, ui.pick, clip, ui.input, go2);
    ui.note = el("div", { className: "stx-note" });
    ui.cant = el("div", { className: "stx-cant", hidden: true, textContent: T("этот человек ограничил новые сообщения", "this person has restricted new messages") });
    ui.bottom = el("div", { className: "stx-bottom" }, ui.bar, ui.files, ui.compose, ui.cant, ui.note);
    ui.drop = el("div", { className: "stx-drop", textContent: T("отпусти, чтобы прикрепить", "drop to attach") });
    ui.empty = el("div", { className: "stx-empty" }, el("b", { textContent: T("выбери беседу слева", "pick a conversation on the left") }), el("span", { textContent: T("или начни новую кнопкой +", "or start a new one with +") }));
    ui.main = el("section", { className: "stx-main" }, ui.head, ui.pins, ui.scroll, ui.down, ui.bottom, ui.drop, ui.empty);
    let depth = 0;
    ui.main.addEventListener("dragenter", e => { if (e.dataTransfer?.types?.includes("Files") && cid && can) { depth++; ui.drop.classList.add("show"); } });
    ui.main.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; ui.drop.classList.remove("show"); } });
    ui.main.addEventListener("dragover", e => { if (cid) e.preventDefault(); });
    ui.main.addEventListener("drop", e => {
      e.preventDefault();
      depth = 0;
      ui.drop.classList.remove("show");
      attach([...(e.dataTransfer?.files || [])]);
    });
    ui.view = el("div", { className: "stx-view" }, el("img", { alt: "" }));
    ui.view.onclick = () => ui.view.classList.remove("show");
    root = el("div", { id: "stx" }, side, ui.main, ui.view);
    root.addEventListener("click", e => {
      if (pop && !pop.contains(e.target)) closePop();
      if (ui.sheet && !ui.sheet.contains(e.target) && !e.target.closest?.(".stx-card, .stx-media")) closeSheet();
    });
    root.addEventListener("dblclick", e => {
      const m = e.target.closest?.(".stx-m");
      if (!m || e.target.closest("a,button,img,textarea,.stx-pop")) return;
      const x = msgs.get(m.dataset.id);
      if (x && !x.pending) { getSelection()?.removeAllRanges(); startReply(x); }
    });
  }

  function paint() {
    // our pages are around: the same colors they have
    if (st.rf?.on()) {
      const p = st.rf.palette();
      return [["--b", p.bg], ["--t", p.text], ["--a", p.accent]].forEach(x => root.style.setProperty(...x));
    }
    const site = document.querySelector("main.legacy-messenger");
    const rgb = c => /^rgba?\(/.test(c || "") && !/,\s*0\)$/.test(c) ? c : null;
    let bg = null;
    for (let e = site || document.body; e && !bg; e = e.parentElement) bg = rgb(getComputedStyle(e).backgroundColor);
    bg ||= "rgb(30,31,34)";
    const t = rgb(getComputedStyle(site?.querySelector(".chat-display-name, .chat-name") || document.body).color) || "rgb(220,221,222)";
    let a = getComputedStyle(site?.querySelector(".chat-header .chat-display-name") || document.body).color || "";
    const n = (a.match(/\d+/g) || []).slice(0, 3).map(Number);
    if (n.length < 3 || Math.max(...n) - Math.min(...n) < 40) a = "rgb(88,101,242)";
    root.style.setProperty("--b", bg);
    root.style.setProperty("--t", t);
    root.style.setProperty("--a", a);
  }

  // the site's router follows the address, so we change it the way it understands
  function go(path) {
    if (location.pathname + location.search === path) return;
    history.pushState(history.state, "", path);
    dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
    sync();
  }

  // ---- conversations
  async function loadList() {
    try {
      convs = await get("/chat/conversations");
      drawList();
      if (cid && !conv) {
        const c = convs.find(c => c.id === cid);
        if (c) head(c);
      }
    } catch {}
  }
  function drawList() {
    if (!ui.list) return;
    const shown = convs;
    const pinned = shown.filter(c => c.pinned), rest = shown.filter(c => !c.pinned);
    const row = c => {
      const b = el("button", { type: "button", className: "stx-c" + (c.id === cid ? " on" : "") + (c.unread ? " new" : "") },
        face(c.avatar_id, c.display_name || c.username),
        el("div", {}, el("b", { textContent: c.display_name || c.username || "?" }), el("small", { textContent: c.status || "@" + (c.username || "") })),
        c.muted ? el("span", { className: "stx-mark", textContent: "🔕", title: T("без уведомлений", "muted") }) : null,
        c.unread ? el("span", { className: "stx-badge", textContent: c.unread > 99 ? "99+" : String(c.unread) }) : null);
      b.onclick = () => go("/messenger/" + c.id);
      return b;
    };
    const kids = [];
    if (pinned.length) kids.push(el("div", { className: "stx-label", textContent: T("закреплённые", "pinned") }), ...pinned.map(row));
    const add = icon("plus", T("новая беседа", "new conversation"));
    add.onclick = () => go("/messenger/new");
    kids.push(el("div", { className: "stx-label stx-label-add" }, el("span", { textContent: T("личные сообщения", "direct messages") }), add), ...rest.map(row));
    if (!shown.length) kids.push(el("div", { className: "stx-label", textContent: T("бесед пока нет", "no conversations yet") }));
    ui.list.replaceChildren(...kids);
  }
  async function loadMe() {
    try {
      // right after a page load the site may not know yet, give it a few tries
      for (let i = 0; i < 20 && !me; i++) {
        me = await st.account?.().catch(() => null) ?? null;
        if (!me) await new Promise(r => setTimeout(r, 300));
      }
      if (!me) return;
      my = await get("/people/" + me);
    } catch {}
  }

  // ---- one conversation
  function head(c) {
    const f = face(c.avatar_id, c.display_name || c.username);
    ui.face.replaceWith(f);
    ui.face = f;
    ui.name.textContent = c.display_name || c.username || "?";
    if (!typing) ui.status.textContent = c.status || "@" + (c.username || "");
  }
  const drafts = new Map();
  function open(id) {
    closeSocket();
    if (cid && ui.input.value && !editing) drafts.set(cid, ui.input.value); else if (cid) drafts.delete(cid);
    ui.input.value = (id && drafts.get(id)) || "";
    grow();
    files.forEach(f => URL.revokeObjectURL(f.url));
    readUpTo = 0;
    cid = id;
    conv = null;
    msgs.clear();
    nodes.clear();
    ui.msgs.replaceChildren();
    pins = [];
    cursor = nextBefore = null;
    reply = editing = null;
    files = [];
    drawBar();
    drawFiles();
    note("");
    typingNow(false);
    ui.pins.classList.remove("open");
    ui.down.classList.remove("show");
    closeSheet();
    ui.empty.hidden = !!id;
    for (const x of [ui.head, ui.scroll, ui.bottom, ui.pins]) x.hidden = !id;
    drawList();
    if (!id) return;
    const c = convs.find(c => c.id === id);
    if (c) head(c);
    ui.scroll.classList.remove("fresh");
    void ui.scroll.offsetWidth;
    ui.scroll.classList.add("fresh");
    ui.top.textContent = T("загружаю…", "loading…");
    loadedOnce = false;
    (me ? Promise.resolve() : meReady).then(() => refresh(true)).then(() => { socket(); ui.input.focus(); });
  }

  async function refresh(first) {
    const id = cid;
    if (!id) return;
    let d;
    try { d = await get("/chat/conversations/" + id + "/messages"); } catch (e) {
      if (id === cid) ui.top.textContent = T("не получилось открыть беседу", "couldn't open the conversation") + " (" + e.message + ")";
      return;
    }
    if (id !== cid) return;
    conv = d.conversation || conv;
    can = conv?.can_send !== false;
    ui.compose.hidden = !can;
    ui.cant.hidden = can;
    if (conv) head(conv);
    if (typeof d.cursor === "number") cursor = Math.max(cursor ?? 0, d.cursor);
    if (first) nextBefore = d.next_before ?? null;
    const near = nearBottom();
    let fresh = 0;
    // the latest page replaces what we had for those positions; anything older that we loaded stays
    const low = Math.min(...(d.messages || []).map(m => m.position));
    for (const [k, m] of msgs) if (!m.pending && !m.failed && m.position >= low && !(d.messages || []).some(x => x.id === k)) msgs.delete(k);
    for (const m of d.messages || []) {
      if (m.deleted_at) { msgs.delete(m.id); continue; }
      if (!msgs.has(m.id)) fresh++;
      // our own message came back from the server, the draft goes
      for (const [k, p] of msgs) if (p.pending && p.client_id === m.client_id) msgs.delete(k);
      msgs.set(m.id, m);
    }
    pins = (d.pins || [...msgs.values()].filter(m => m.pinned && !m.deleted_at));
    drawPins();
    draw(first ? false : true);
    ui.top.textContent = nextBefore ? "" : T("это начало беседы", "this is the start of the conversation");
    if (first || !loadedOnce) { loadedOnce = true; bottom(false); }
    else if (fresh) {
      const theirs = [...msgs.values()].slice(-fresh).some(m => m.sender_id !== me);
      if (near || !theirs) bottom(true); else ui.down.classList.add("show");
    }
    seen();
  }

  async function older() {
    if (loadingOld || !nextBefore || !cid) return;
    loadingOld = true;
    const id = cid, h = ui.scroll.scrollHeight;
    ui.top.textContent = T("загружаю…", "loading…");
    try {
      const d = await get("/chat/conversations/" + id + "/messages?before=" + nextBefore);
      if (id !== cid) return;
      for (const m of d.messages || []) if (!m.deleted_at) msgs.set(m.id, m);
      nextBefore = d.next_before ?? null;
      draw(false);
      // stay where you were, the new old stuff grows above
      ui.scroll.scrollTop += ui.scroll.scrollHeight - h;
    } catch {} finally {
      loadingOld = false;
      if (cid === id) ui.top.textContent = nextBefore ? "" : T("это начало беседы", "this is the start of the conversation");
    }
  }

  // mark what's on screen as read, the way the site does it: only when you can actually see it
  let readUpTo = 0;
  function seen() {
    if (!cid || document.visibilityState !== "visible") return;
    const last = [...msgs.values()].filter(m => !m.pending && m.sender_id !== me).reduce((a, m) => Math.max(a, m.position), 0);
    if (last <= readUpTo) return;
    readUpTo = last;
    call("PATCH", "/chat/conversations/" + cid + "/preferences", { read_through: last }).then(() => {
      const c = convs.find(c => c.id === cid);
      if (c?.unread) { c.unread = 0; drawList(); }
    }).catch(() => {});
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") seen(); else sendTyping(false); });

  // ---- drawing messages
  const sorted = () => [...msgs.values()].sort((a, b) => a.position - b.position);
  const nameOf = id => id === me ? (my?.display_name || my?.username || T("ты", "you")) : (conv?.display_name || conv?.username || "?");
  function quote(p) {
    if (!p) return null;
    const what = p.deleted ? T("сообщение удалено", "message deleted") : (p.body || "").trim() || (p.media_id ? "🖼 " + T("картинка", "picture") : "…");
    const q = el("button", { type: "button", className: "stx-q" }, el("b", { textContent: nameOf(p.sender_id) }), what.slice(0, 200));
    q.onclick = () => jump(p.position);
    return q;
  }
  function msgNode(m) {
    const mine = m.sender_id === me;
    const b = el("div", { className: "stx-b" });
    const q = quote(m.reply_preview);
    if (q) b.append(q);
    const media = (m.media || []).filter(x => ID.test(x)).slice(0, 4);
    if (media.length) {
      const g = el("div", { className: "stx-media" });
      g.dataset.n = media.length;
      for (const id of media) {
        const img = el("img", { src: pic(id), alt: "", loading: "lazy", decoding: "async" });
        img.onclick = () => { if (n.dataset.pack) sheet(n.dataset.pack); else if (!n.classList.contains("stx-stk")) view(img.src); };
        img.addEventListener("load", () => sticker(n, img, m), { once: true });
        g.append(img);
      }
      b.append(g);
    }
    if ((m.body || "").length) b.append(el("span", { className: "stx-t" }, text(m.body)));
    const packLink = (m.body || "").match(/https?:\/\/[^\s/]+\/p\/([a-z0-9]{6,24})(?![\w/])/);
    if (packLink && st.stickers?.view) b.append(card(packLink[1]));
    if (m.edited_at) b.append(el("span", { className: "ed", textContent: T("(изм.)", "(edited)"), title: full(m.edited_at) }));
    if (m.failed) b.title = T("не отправилось — нажми, чтобы ещё раз", "didn't send — click to try again");
    b.onclick = e => { if (m.failed && !e.target.closest("a")) retry(m); };
    const act = el("div", { className: "stx-act" });
    if (!m.pending) {
      const r = icon("smile", T("реакция", "react")), rp = icon("reply", T("ответить", "reply")), mo = icon("more", T("ещё", "more"));
      r.onclick = e => { e.stopPropagation(); reactions(n, m); };
      rp.onclick = () => startReply(m);
      mo.onclick = e => { e.stopPropagation(); menu(n, m); };
      act.append(el("span", { className: "stx-at", textContent: clock(m.created_at), title: full(m.created_at) }), r, rp, mo);
    }
    const rx = el("div", { className: "stx-rx" });
    const counts = new Map();
    for (const x of m.reactions || []) {
      const c = counts.get(x.reaction) || { n: 0, mine: false };
      c.n++;
      if (x.account_id === me) c.mine = true;
      counts.set(x.reaction, c);
    }
    for (const [emo, c] of counts) {
      const p = el("button", { type: "button", className: c.mine ? "mine" : "" }, emo, c.n > 1 ? el("small", { textContent: c.n }) : null);
      p.onclick = () => react(m, c.mine ? null : emo);
      rx.append(p);
    }
    const time = el("div", { className: "stx-time", title: full(m.created_at) }, clock(m.created_at), mine && !m.pending && !m.failed ? " · " + (m.read ? T("прочитано", "read") : T("отправлено", "sent")) : "", m.pending ? " · " + T("отправляю…", "sending…") : "", m.pinned ? " · 📌" : "");
    const n = el("div", { className: "stx-m" + (mine ? " me" : "") + (m.pending ? " pending" : "") + (m.failed ? " failed" : "") },
      face(conv?.avatar_id, conv?.display_name || conv?.username, "face"),
      el("div", { className: "who", textContent: nameOf(m.sender_id) }),
      el("div", { className: "stx-row" }, b, act), rx.childElementCount ? rx : null, time);
    n.dataset.id = m.id;
    return n;
  }
  // a small lone picture with see-through parts is a sticker: no bubble
  const sentStickers = () => st.stickers?.sent?.() ?? new Set();
  const known = new Map(), asking = new Set();
  let lookupSoon = 0;
  // ask the sticker server about lone pictures we haven't asked about, a batch at a time
  function lookup() {
    clearTimeout(lookupSoon);
    lookupSoon = setTimeout(async () => {
      if (!st.stickers?.lookup) return;
      const ids = [...msgs.values()].filter(m => !m.pending && (m.media || []).length === 1 && !(m.body || "").trim() && !m.reply_preview)
        .map(m => m.media[0]).filter(id => ID.test(id) && !known.has(id) && !asking.has(id)).slice(0, 200);
      if (!ids.length) return;
      ids.forEach(id => asking.add(id));
      try {
        const r = await st.stickers.lookup(ids);
        // a sticker that just went out may reach the server a moment after we asked: fresh ones get asked again
        const fresh = new Set([...msgs.values()].filter(m => Date.now() - Date.parse(m.created_at) < 20000).map(m => (m.media || [])[0]));
        let again = false;
        for (const id of ids) {
          if (r?.[id] || !fresh.has(id)) known.set(id, r?.[id] || null);
          else again = true;
        }
        if (again) setTimeout(lookup, 2500);
        // the ones that turned out to be stickers lose their bubble and learn their pack
        for (const [mid, v] of nodes) {
          const m = msgs.get(mid);
          const k = m && known.get((m.media || [])[0]);
          if (k) { v.node.classList.add("stx-stk"); v.node.dataset.pack = k.pack; }
        }
      } catch {} finally { ids.forEach(id => asking.delete(id)); }
    }, 250);
  }
  function sticker(n, img, m) {
    if ((m.media || []).length !== 1 || (m.body || "").trim() || m.reply_preview) return;
    const k = known.get(m.media[0]);
    if (k) { n.classList.add("stx-stk"); n.dataset.pack = k.pack; return; }
    if (img.naturalWidth > 320 || img.naturalHeight > 320) return;
    let clear = sentStickers().has(m.media[0]);
    if (!clear) {
      try {
        const c = el("canvas", { width: 24, height: 24 }), x = c.getContext("2d", { willReadFrequently: true });
        x.drawImage(img, 0, 0, 24, 24);
        const d = x.getImageData(0, 0, 24, 24).data;
        for (let i = 3; i < d.length; i += 4) if (d[i] < 200) { clear = true; break; }
      } catch {}
    }
    if (clear) n.classList.add("stx-stk");
  }
  // ---- shared packs: the sheet with a whole pack, and the card under a pack link
  async function sheet(id) {
    closeSheet();
    const box = el("div", { className: "stx-sheet" }, el("div", { className: "stx-sheet-top" }, el("b", { textContent: T("набор стикеров", "sticker pack") })));
    ui.sheet = box;
    ui.main.append(box);
    requestAnimationFrame(() => box.classList.add("show"));
    try {
      const p = await st.stickers.view(id);
      if (ui.sheet !== box) return;
      const x = icon("close", T("закрыть", "close"));
      x.onclick = closeSheet;
      const add = el("button", { type: "button", className: "stx-add" + (p.have ? " done" : ""), textContent: p.have ? T("уже у тебя ✓", "already yours ✓") : T("добавить себе", "add to mine") });
      add.onclick = async () => {
        if (p.have) return;
        add.disabled = true;
        add.textContent = T("скачиваю…", "downloading…");
        try { await st.stickers.take(id); p.have = true; add.textContent = T("добавлено ✓", "added ✓"); add.classList.add("done"); }
        catch (e) { add.disabled = false; add.textContent = T("не вышло, ещё раз", "failed, try again"); note(e.message, true); }
      };
      const link = el("button", { type: "button", className: "stx-icon", title: T("скопировать ссылку", "copy the link") });
      link.textContent = "🔗";
      link.onclick = () => { navigator.clipboard?.writeText(p.link).catch(() => {}); note(T("ссылка скопирована", "link copied")); };
      box.replaceChildren(
        el("div", { className: "stx-sheet-top" }, el("div", {}, el("b", { textContent: p.name }), el("small", { textContent: p.count + " " + T("стикеров", "stickers") })), link, x),
        el("div", { className: "stx-sheet-grid" }, p.urls.map(u => el("img", { src: u, alt: "", loading: "lazy" }))),
        add);
    } catch (e) {
      if (ui.sheet === box) box.querySelector("b").textContent = T("набор не открылся: ", "couldn't open the pack: ") + e.message;
    }
  }
  function closeSheet() {
    const s = ui.sheet;
    ui.sheet = null;
    if (!s) return;
    s.classList.remove("show");
    setTimeout(() => s.remove(), 250);
  }
  function card(id) {
    const c = el("button", { type: "button", className: "stx-card" }, el("span", { textContent: "🧩 " + T("набор стикеров", "sticker pack") }));
    c.onclick = e => { e.stopPropagation(); sheet(id); };
    st.stickers.view(id, 4).then(p => {
      c.replaceChildren(el("div", { className: "stx-card-pics" }, p.urls.slice(0, 4).map(u => el("img", { src: u, alt: "" }))),
        el("div", {}, el("b", { textContent: p.name }), el("small", { textContent: p.count + " " + T("стикеров · открыть", "stickers · open") })));
    }).catch(() => { c.remove(); });
    return c;
  }

  const sig = m => JSON.stringify([m.body, m.media, m.reactions, m.pinned, m.edited_at, m.read, m.reply_preview, m.pending, m.failed, conv?.avatar_id]);

  function draw(animate) {
    lookup();
    const list = sorted();
    const want = [];
    let lastDay = "";
    list.forEach((m, i) => {
      const day = dayOf(m.created_at);
      if (day && day !== lastDay) {
        lastDay = day;
        const k = "day:" + day;
        if (!nodes.has(k)) nodes.set(k, { node: el("div", { className: "stx-day", textContent: dayName(m.created_at) }), sig: k });
        want.push(k);
      }
      const s = sig(m);
      let have = nodes.get(m.id);
      if (!have || have.sig !== s) {
        const node = msgNode(m);
        if (have) have.node.replaceWith(node);
        else if (animate) { node.classList.add("in"); setTimeout(() => node.classList.remove("in"), 400); }
        have = { node, sig: s };
        nodes.set(m.id, have);
      }
      // groups: one person in a row, no more than 7 minutes apart, same day
      const p = list[i - 1], nx = list[i + 1], t = Date.parse(m.created_at);
      const s1 = !p || p.sender_id !== m.sender_id || t - Date.parse(p.created_at) > 7 * 60e3 || dayOf(p.created_at) !== day;
      const e1 = !nx || nx.sender_id !== m.sender_id || Date.parse(nx.created_at) - t > 7 * 60e3 || dayOf(nx.created_at) !== day;
      const g = [s1 && "s", e1 && "e"].filter(Boolean).join(" ");
      if (have.node.dataset.g !== g) have.node.dataset.g = g;
      want.push(m.id);
      if (!have.node.dataset.pack && known.get((m.media || [])[0])) { have.node.classList.add("stx-stk"); have.node.dataset.pack = known.get(m.media[0]).pack; }
    });
    // gone ones fade out, the rest fall into place in order
    const keep = new Set(want);
    for (const [k, v] of nodes) {
      if (keep.has(k)) continue;
      nodes.delete(k);
      if (animate && !k.startsWith("day:")) { v.node.classList.add("out"); setTimeout(() => v.node.remove(), 230); } else v.node.remove();
    }
    let at = ui.msgs.firstChild;
    for (const k of want) {
      const n = nodes.get(k).node;
      while (at && at.classList?.contains("out")) at = at.nextSibling;
      if (n !== at) ui.msgs.insertBefore(n, at); else at = at.nextSibling;
    }
  }
  function drawPins() {
    ui.pinBtn.hidden = !pins.length;
    ui.pins.replaceChildren(...pins.slice(0, 20).map(p => {
      const b = el("button", { type: "button", textContent: (p.body || "").trim() || "🖼 " + T("картинка", "picture") });
      b.onclick = () => { ui.pins.classList.remove("open"); jump(p.position); };
      return b;
    }));
    if (!pins.length) ui.pins.classList.remove("open");
  }

  // ---- scrolling
  const nearBottom = () => ui.scroll.scrollHeight - ui.scroll.scrollTop - ui.scroll.clientHeight < 90;
  function bottom(smooth) {
    stick = true;
    ui.down.classList.remove("show");
    requestAnimationFrame(() => ui.scroll.scrollTo({ top: ui.scroll.scrollHeight, behavior: smooth ? "smooth" : "auto" }));
  }
  let stick = true;
  function scrolled() {
    stick = nearBottom();
    if (ui.scroll.scrollTop < 80) older();
    if (nearBottom()) ui.down.classList.remove("show");
    if (pop) closePop();
  }
  async function jump(position) {
    for (let i = 0; i < 12; i++) {
      const m = [...msgs.values()].find(m => m.position === position);
      if (m) {
        const n = nodes.get(m.id)?.node;
        if (!n) return;
        n.scrollIntoView({ behavior: "smooth", block: "center" });
        n.classList.add("flash");
        setTimeout(() => n.classList.remove("flash"), 1400);
        return;
      }
      if (!nextBefore || nextBefore < position) return;
      await older();
    }
  }

  // ---- popups on a message
  function closePop() {
    pop?.closest(".stx-m")?.classList.remove("menu");
    pop?.remove();
    pop = null;
  }
  function reactions(n, m) {
    closePop();
    pop = el("div", { className: "stx-pop rx" });
    for (const emo of ["❤️", "👍", "😂", "😮", "😢", "🔥", "👎", "💯"]) {
      const b = el("button", { type: "button", textContent: emo });
      const mine = (m.reactions || []).some(x => x.account_id === me && x.reaction === emo);
      b.onclick = () => { closePop(); react(m, mine ? null : emo); };
      pop.append(b);
    }
    n.classList.add("menu");
    n.append(pop);
  }
  function menu(n, m) {
    closePop();
    const mine = m.sender_id === me;
    const it = (t, f, bad) => { const b = el("button", { type: "button", className: "it" + (bad ? " bad" : ""), textContent: t }); b.onclick = e => { e.stopPropagation(); f(b); }; return b; };
    pop = el("div", { className: "stx-pop" },
      it(T("ответить", "reply"), () => { closePop(); startReply(m); }),
      (m.media || []).length && st.stickers?.save ? it(T("в стикеры", "to stickers"), async () => {
        closePop();
        try {
          const blob = await fetch(pic(m.media[0]), { credentials: "same-origin" }).then(r => { if (!r.ok) throw Error(r.status); return r.blob(); });
          await st.stickers.save(blob);
          note(T("добавлено в стикеры", "added to stickers"));
        } catch (e) { note(T("не вышло: ", "didn't work: ") + e.message, true); }
      }) : null,
      (m.body || "").trim() ? it(T("скопировать текст", "copy text"), () => { navigator.clipboard?.writeText(m.body).catch(() => {}); closePop(); note(T("текст скопирован", "text copied")); }) : null,
      mine && (m.body || "").trim() ? it(T("изменить", "edit"), () => { closePop(); startEdit(m); }) : null,
      it(m.pinned ? T("открепить", "unpin") : T("закрепить", "pin"), () => { closePop(); act(m, { action: "pin", pinned: !m.pinned }); }),
      it(T("удалить у себя", "delete for me"), b => sure(b, () => act(m, { action: "hide" }, true)), true),
      mine ? it(T("удалить у всех", "delete for everyone"), b => sure(b, () => act(m, { action: "delete" }, true)), true) : null);
    n.classList.add("menu");
    n.append(pop);
  }
  function sure(b, f) {
    if (b.dataset.sure) { closePop(); return f(); }
    b.dataset.sure = "1";
    b.textContent = T("точно? нажми ещё раз", "sure? click again");
  }
  async function act(m, body, gone) {
    try {
      await call("PATCH", "/chat/conversations/" + cid + "/messages/" + m.id, body);
      if (gone) { msgs.delete(m.id); pins = pins.filter(p => p.id !== m.id); drawPins(); draw(true); }
      refresh();
    } catch (e) { note(T("не вышло: ", "didn't work: ") + e.message, true); }
  }
  async function react(m, emo) {
    // show it right away, the server agrees a moment later
    const was = m.reactions || [];
    m.reactions = was.filter(x => x.account_id !== me).concat(emo ? [{ account_id: me, reaction: emo }] : []);
    draw(true);
    try { await call("PATCH", "/chat/conversations/" + cid + "/messages/" + m.id, { action: "react", reaction: emo }); }
    catch (e) { m.reactions = was; draw(true); note(T("реакция не встала: ", "reaction failed: ") + e.message, true); }
  }
  function view(src) {
    ui.view.firstChild.src = src;
    ui.view.classList.add("show");
  }

  // ---- writing
  function grow() {
    ui.input.style.height = "34px";
    ui.input.style.height = Math.min(200, ui.input.scrollHeight) + "px";
  }
  function note(t, bad) {
    ui.note.textContent = t || "";
    ui.note.classList.toggle("bad", !!bad);
    clearTimeout(note.t);
    if (t && !bad) note.t = setTimeout(() => { ui.note.textContent = ""; }, 2500);
  }
  function drawBar() {
    const x = icon("close", T("отмена", "cancel"));
    x.onclick = () => { reply = editing = null; if (x.dataset.e) { ui.input.value = ""; grow(); } drawBar(); ui.input.focus(); };
    if (editing) {
      x.dataset.e = "1";
      ui.bar.replaceChildren(el("span", {}, T("изменяешь сообщение · ", "editing a message · "), el("b", { textContent: "esc" }), T(" — отмена", " to cancel")), x);
    } else if (reply) {
      ui.bar.replaceChildren(el("span", {}, T("ответ для ", "replying to "), el("b", { textContent: nameOf(reply.sender_id) }), ": ", ((reply.body || "").trim() || "🖼").slice(0, 120)), x);
    }
    ui.bar.classList.toggle("open", !!(reply || editing));
  }
  function startReply(m) {
    editing = null;
    reply = m;
    drawBar();
    ui.input.focus();
  }
  function startEdit(m) {
    reply = null;
    editing = m;
    ui.input.value = m.body || "";
    grow();
    drawBar();
    ui.input.focus();
    ui.input.setSelectionRange(ui.input.value.length, ui.input.value.length);
  }
  function drawFiles() {
    ui.files.replaceChildren(...files.map((f, i) => {
      const x = el("button", { type: "button", textContent: "×", title: T("убрать", "remove") });
      x.onclick = () => { URL.revokeObjectURL(f.url); files.splice(i, 1); drawFiles(); };
      return el("div", {}, el("img", { src: f.url, alt: "" }), x);
    }));
  }
  function attach(list) {
    if (!cid || !can) return;
    let bad = 0;
    for (const f of list) {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type) || f.size > 10 << 20) { bad++; continue; }
      if (files.length >= 4) { note(T("не больше 4 картинок", "4 pictures at most"), true); break; }
      files.push({ file: f, url: URL.createObjectURL(f) });
    }
    if (bad) note(T("только jpeg, png, webp или gif до 10 МБ", "only jpeg, png, webp or gif up to 10 MB"), true);
    drawFiles();
    ui.input.focus();
  }
  function keys(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
    else if (e.key === "Escape" && (reply || editing)) { if (editing) { ui.input.value = ""; grow(); } reply = editing = null; drawBar(); }
    else if (e.key === "ArrowUp" && !ui.input.value && !reply && !editing) {
      const last = sorted().reverse().find(m => m.sender_id === me && !m.pending && (m.body || "").trim());
      if (last) { e.preventDefault(); startEdit(last); }
    }
  }
  async function submit() {
    if (!cid || !can) return;
    const body = ui.input.value.replace(/\s+$/, "");
    if (editing) {
      const m = editing;
      if (!body.trim()) return note(T("пустым сообщение не сделать — удали его", "can't be empty, delete it instead"), true);
      editing = null;
      drawBar();
      ui.input.value = "";
      grow();
      if (body !== m.body) {
        m.body = body;
        m.edited_at = new Date().toISOString();
        draw(true);
        try { await call("PATCH", "/chat/conversations/" + cid + "/messages/" + m.id, { action: "edit", body }); } catch (e) { note(T("не изменилось: ", "didn't change: ") + e.message, true); }
        refresh();
      }
      return;
    }
    const pics = files.splice(0);
    if (!body.trim() && !pics.length) return;
    const draft = { id: "tmp-" + crypto.randomUUID(), client_id: crypto.randomUUID(), sender_id: me, body, media: [], reply_to: reply?.id ?? null,
      reply_preview: reply ? { sender_id: reply.sender_id, position: reply.position, body: reply.body, media_id: reply.media?.[0], deleted: false } : null,
      position: Math.max(0, ...[...msgs.values()].map(m => m.position)) + .5, created_at: new Date().toISOString(), reactions: [], pending: true, pics };
    reply = null;
    drawBar();
    drawFiles();
    ui.input.value = "";
    grow();
    sendTyping(false);
    msgs.set(draft.id, draft);
    draw(true);
    bottom(true);
    await deliver(draft);
  }
  async function deliver(d) {
    try {
      if (d.pics?.length > d.media.length) {
        note(T("загружаю картинки…", "uploading pictures…"));
        for (let i = d.media.length; i < d.pics.length; i++) d.media.push(await st.upload(d.pics[i].file));
        note("");
      }
      const id = cid;
      await call("POST", "/chat/conversations/" + id + "/messages", { client_id: d.client_id, body: d.body, reply_to: d.reply_to, media: d.media });
      d.pics?.forEach(p => URL.revokeObjectURL(p.url));
      if (id === cid) await refresh();
    } catch (e) {
      d.pending = false;
      d.failed = true;
      draw(true);
      note(T("не отправилось: ", "didn't send: ") + e.message, true);
    }
  }
  function retry(m) {
    m.failed = false;
    m.pending = true;
    draw(true);
    deliver(m);
  }

  // ---- typing
  let typingAt = 0, typingStop = null;
  function sendTyping(on) {
    if (ws?.readyState !== 1 || !ws.ready) return;
    try { ws.send(JSON.stringify({ type: "typing", active: on })); } catch {}
  }
  function typed() {
    clearTimeout(typingStop);
    if (!ui.input.value) return sendTyping(false);
    if (Date.now() - typingAt > 1800) { typingAt = Date.now(); sendTyping(true); }
    typingStop = setTimeout(() => sendTyping(false), 2800);
  }
  function typingNow(on) {
    typing = on;
    clearTimeout(typingOff);
    ui.status.classList.toggle("typing", on);
    if (on) {
      ui.status.replaceChildren(T("печатает ", "typing "), el("span", { className: "stx-dots" }, el("i"), el("i"), el("i")));
      typingOff = setTimeout(() => typingNow(false), 6000);
    } else if (conv || convs.find(c => c.id === cid)) head(conv || convs.find(c => c.id === cid));
  }

  // ---- sockets: one for the conversation, one for the list
  const wsUrl = p => { const u = new URL(API + p, location.origin); u.protocol = location.protocol === "https:" ? "wss:" : "ws:"; return u.toString(); };
  function closeSocket() {
    clearInterval(wsPing);
    if (ws) { ws.onclose = null; try { ws.close(); } catch {} }
    ws = null;
  }
  function socket() {
    closeSocket();
    if (!cid) return;
    const id = cid;
    const s = ws = new WebSocket(wsUrl("/chat/ws/" + id + "?typing=true" + (cursor != null ? "&after=" + cursor : "")));
    s.onopen = () => { wsTry = 0; };
    s.onmessage = e => {
      let p;
      try { p = JSON.parse(e.data); } catch { return; }
      if (p.type === "typing") { s.ready = true; typingNow(!!p.active); return; }
      if (p.type !== "events") return;
      if (typeof p.cursor === "number") cursor = Math.max(cursor ?? 0, p.cursor);
      let again = false;
      for (const ev of p.events || []) {
        if ((ev.kind === "message.hide" || ev.kind === "message.delete") && msgs.has(ev.message_id)) msgs.delete(ev.message_id);
        else again = true;
      }
      if (typing) typingNow(false);
      // a deleted message can't stay pinned
      pins = pins.filter(p => msgs.has(p.id) || p.position < Math.min(...[...msgs.values()].map(m => m.position)));
      drawPins();
      draw(true);
      if (again) refresh();
    };
    s.onclose = e => {
      clearInterval(wsPing);
      if (ws !== s || cid !== id || e.code === 1008) return;
      const wait = Math.min(12000, 350 * 2 ** wsTry++) * (0.8 + Math.random() * 0.4);
      setTimeout(() => { if (cid === id && ws === s) { refresh(); socket(); } }, wait);
    };
    wsPing = setInterval(() => { if (s.readyState === 1) s.send('{"type":"ping"}'); }, 8000);
  }
  function summary() {
    if (sum) return;
    const s = sum = new WebSocket(wsUrl("/chat/ws?summary=true"));
    s.onmessage = e => {
      let p;
      try { p = JSON.parse(e.data); } catch { return; }
      if (p.type !== "inbox" || typeof p.revision !== "string") return;
      const r = p.revision.split(":", 2).join(":");
      if (r !== revision) { revision = r; loadList(); }
    };
    s.onclose = () => { clearInterval(sumPing); sum = null; if (root?.isConnected) setTimeout(summary, 3000); };
    sumPing = setInterval(() => { if (s.readyState === 1) s.send('{"type":"ping"}'); }, 18000);
  }

  // ---- on and off with the address
  let was = null;
  function sync() {
    const h = here();
    if (!document.documentElement) return;
    document.documentElement.classList.toggle("stx-on", !!h);
    if (!h) {
      if (root?.isConnected) {
        // the text you were typing waits for you when you come back
        if (cid && ui.input.value && !editing) drafts.set(cid, ui.input.value);
        root.remove(); closeSocket(); try { sum?.close(); } catch {} cid = null;
      }
      return;
    }
    if (!root) build();
    if (!css.isConnected) document.head.append(css);
    if (!root.isConnected) {
      document.body.append(root);
      paint();
      meReady = loadMe();
      loadList();
      summary();
      was = undefined;
    }
    if (h.id !== was) { was = h.id; open(h.id); }
  }
  // the site moves around without reloading, so we look at the address after every move
  for (const k of ["pushState", "replaceState"]) {
    const f = history[k];
    history[k] = function (...a) { const r = f.apply(this, a); queueMicrotask(sync); return r; };
  }
  addEventListener("popstate", () => queueMicrotask(sync));
  addEventListener("keydown", e => {
    if (e.key === "Escape" && ui.view?.classList.contains("show")) ui.view.classList.remove("show");
    else if (e.key === "Escape" && pop) closePop();
    else if (e.key === "Escape" && ui.sheet) closeSheet();
  });
  // back to ours from the site's chat
  st.chatBack = () => { localStorage.removeItem(SITE); sync(); st.rf?.sync(); };
  st.chatSync = sync;
  const start = () => { sync(); setInterval(() => { if (root?.isConnected) { loadList(); } }, 45000); };
  if (document.body) start(); else addEventListener("DOMContentLoaded", start, { once: true });
})();
