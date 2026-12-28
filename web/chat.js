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

  // what went wrong, in words a person gets
  async function words(r) {
    if (r.status === 429) return T("слишком часто, подожди немного", "too fast, wait a bit");
    if (r.status === 401) return T("сначала войди", "log in first");
    const d = (await r.json().catch(() => null))?.detail;
    return (typeof d === "string" ? d : Array.isArray(d) ? d.map(x => x?.msg).filter(Boolean).join(", ") : "") || T("сайт ответил ", "the site said ") + r.status;
  }
  // a request that hangs would hold everything after it, so each one has an end
  async function ask(p, o = {}) {
    const r = await fetch(API + p, { credentials: "same-origin", signal: AbortSignal.timeout(30000), ...o }).catch(() => { throw Error(T("нет связи", "no connection")); });
    if (!r.ok) throw Object.assign(Error(await words(r)), { status: r.status });
    return r;
  }
  const get = p => ask(p).then(r => r.json());
  const call = (method, p, body) => ask(p, { method, headers: H, body: body === undefined ? undefined : JSON.stringify(body) }).then(r => r.status === 204 ? null : r.json().catch(() => null));
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const move = (n, frames, ms = 180, more) => st.rf?.move?.(n, frames, ms, more) ?? null;
  const POP = [{ opacity: 0, transform: "scale(.94) translateY(4px)" }, { opacity: 1, transform: "none" }];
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
html[data-st-skin=original] #stx{--r:0px;font-family:Arial,sans-serif}
html[data-st-skin=original] #stx :is(.stx-b,.stx-c,.stx-av,.stx-compose){border-radius:0}
html[data-st-skin=original] #stx .stx-head{border-bottom:3px solid var(--a);background:var(--side)}
html[data-st-skin=original] #stx .stx-c.on{box-shadow:inset 3px 0 var(--a)}
html[data-st-skin=icq] #stx{--r:3px;--sel:color-mix(in srgb,var(--a) 18%,var(--b));--mine:color-mix(in srgb,var(--a) 17%,var(--b));font:13px/1.4 Tahoma,Arial,sans-serif}
html[data-st-skin=icq] #stx .stx-head{background:linear-gradient(var(--b),var(--sel));border-bottom:1px solid var(--line);box-shadow:inset 0 1px #fff8}
html[data-st-skin=icq] #stx .stx-side{background:var(--b);border-right:1px solid var(--line)}
html[data-st-skin=icq] #stx .stx-c{border-radius:2px;gap:7px;padding:5px 8px;border:1px solid transparent}
html[data-st-skin=icq] #stx .stx-c.on{border-color:var(--a);background:linear-gradient(var(--b),var(--sel))}
html[data-st-skin=icq] #stx .stx-av{border-radius:3px;outline:1px solid var(--line)}
html[data-st-skin=icq] #stx .stx-b{border-radius:3px;padding:5px 9px;border:1px solid var(--line)}
html[data-st-skin=icq] #stx .stx-compose{border-radius:2px;box-shadow:inset 1px 1px 3px #0002}
html[data-st-skin=icq] #stx .stx-compose .send{border-radius:3px;border:1px solid var(--line);background:linear-gradient(var(--b),var(--sel))}
html[data-st-skin=icq] #stx .stx-compose .send:active{box-shadow:inset 1px 2px 3px #0003}
html.stx-on main.legacy-messenger{display:none!important}
html.stx-on,html.stx-on body{overflow:hidden!important}
#stx{--r:16px;--e:cubic-bezier(.2,.8,.2,1);
  --side:color-mix(in srgb,var(--t) 4%,var(--b));--hover:color-mix(in srgb,var(--t) 8%,var(--b));--sel:color-mix(in srgb,var(--t) 13%,var(--b));
  --line:color-mix(in srgb,var(--t) 11%,var(--b));--muted:color-mix(in srgb,var(--t) 58%,var(--b));--their:color-mix(in srgb,var(--t) 9%,var(--b));
  --mine:color-mix(in srgb,var(--a) 32%,var(--b));--input:color-mix(in srgb,var(--t) 7%,var(--b));
  position:fixed;inset:0;z-index:40;display:flex;background:var(--b);color:var(--t);font:14px/1.4 "Segoe UI",system-ui,sans-serif}
#stx *{box-sizing:border-box}
#stx [hidden]{display:none!important}
#stx,#stx header{text-align:left}
#stx button{font:inherit;color:inherit;cursor:pointer}
#stx :is(a,button,img):focus-visible{outline:2px solid var(--a);outline-offset:1px}
#stx .stx-media img:focus-visible{outline-offset:-2px}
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
.stx-c{position:relative;display:flex;align-items:center;gap:10px;width:calc(100% - 16px);margin:1px 8px;padding:6px 8px;border:0;border-radius:8px;background:none;text-align:left;transition:background .15s var(--e),transform .15s var(--e)}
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
.stx-badge{flex:none;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#f23f43;color:#fff;font:700 11px/18px "Segoe UI",sans-serif;text-align:center}
.stx-mark{flex:none;color:var(--muted);font-size:12px}
.stx-main{position:relative;flex:1;min-width:0;display:flex;flex-direction:column}
.stx-head{flex:none;display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 12px 6px 16px;border-bottom:1px solid var(--line);box-shadow:0 1px 3px rgba(0,0,0,.14);z-index:2}
.stx-head .stx-av{display:block;width:30px;height:30px}.stx-head .stx-letter{display:grid}#stx .stx-who{flex:none;border-radius:50%;text-decoration:none;transition:opacity .15s}.stx-who:hover{opacity:.82}
#stx .stx-m a.who{color:inherit;text-decoration:none}#stx .stx-m a.who:hover{text-decoration:underline}
.stx-head div{flex:1;min-width:0}
.stx-head a{color:var(--t);font-weight:700;text-decoration:none}
.stx-head a:hover{text-decoration:underline}
.stx-head small{display:block;color:var(--muted);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:color .2s}
.stx-head small.typing{color:var(--a)}
.stx-dots i{display:inline-block;width:4px;height:4px;margin:0 1px;border-radius:50%;background:currentColor;animation:stx-dot 1.2s infinite}
.stx-dots i:nth-child(2){animation-delay:.15s}.stx-dots i:nth-child(3){animation-delay:.3s}
.stx-pins{flex:none;max-height:0;overflow:hidden;border-bottom:1px solid transparent;transition:max-height .2s var(--e),border-color .2s}
.stx-pins.open{max-height:220px;overflow-y:auto;border-color:var(--line)}
.stx-pins button{display:block;width:100%;padding:7px 16px;border:0;background:none;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .15s}
.stx-pins button:hover{background:var(--hover)}
.stx-pins button::before{content:"📌 ";opacity:.7}
.stx-pop.stx-menu{position:fixed;bottom:auto;z-index:9;min-width:210px}
.stx-find{flex:none;display:flex;flex-direction:column;max-height:min(60%,460px);border-bottom:1px solid var(--line);background:var(--side)}
.stx-find[hidden]{display:none}
.stx-find>div:first-child{display:flex;align-items:center;gap:6px;padding:8px 10px 8px 16px}
#stx .stx-find input{flex:1;min-width:0;height:34px;margin:0;padding:0 12px;border:1px solid transparent;border-radius:10px;outline:0;background:var(--input);color:var(--t);font:inherit;box-shadow:none}
#stx .stx-find input:focus{border-color:color-mix(in srgb,var(--a) 45%,transparent)}
.stx-hits{overflow-y:auto;padding:0 8px;scrollbar-width:thin;scrollbar-color:var(--sel) transparent}.stx-hits:not(:empty){padding-bottom:8px}
.stx-hits button{display:block;width:100%;padding:7px 8px;border:0;border-radius:8px;background:none;text-align:left;transition:background .15s}
.stx-hits button:hover,.stx-hits button:focus-visible{background:var(--hover)}
.stx-hits b{font-weight:600}.stx-hits small{margin-left:8px;color:var(--muted);font-size:12px}
.stx-hits span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.stx-hits mark{background:color-mix(in srgb,var(--a) 35%,transparent);color:inherit;border-radius:3px}
.stx-hits p{margin:0;padding:6px 8px;color:var(--muted);font-size:12px}
.stx-scroll{flex:1;overflow-y:auto;overflow-x:hidden;padding:8px 16px 4px;scrollbar-width:thin;scrollbar-color:var(--sel) transparent;overscroll-behavior:contain}
/* always this tall: the words in it come and go, and the messages under it stay put */
#stx .stx-top{min-height:46px;padding:18px 0 8px;text-align:center;color:var(--muted);font-size:12px}
#stx .stx-again{margin-left:6px;padding:0;border:0;background:none;color:var(--a);text-decoration:underline;text-underline-offset:2px}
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
.stx-b{position:relative;min-width:0;padding:7px 12px;border-radius:var(--r);background:var(--their);overflow-wrap:break-word;white-space:pre-wrap;transition:background .2s,border-radius .2s,opacity .2s,box-shadow .2s}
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
.stx-m:hover .stx-act,.stx-m.menu .stx-act,.stx-act:has(:focus-visible){opacity:1;transform:translateY(-50%);pointer-events:auto}
.stx-act .stx-icon{width:28px;height:28px}
.stx-act .stx-icon svg{width:17px;height:17px}
.stx-rx{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px}
.stx-rx button{display:flex;align-items:center;gap:4px;height:24px;padding:0 8px;border:1px solid var(--line);border-radius:12px;background:var(--input);font-size:13px;transition:transform .15s var(--e),background .15s,border-color .15s}
.stx-rx button.new{animation:stx-pop .2s var(--e)}
.stx-rx button:hover{background:var(--hover)}
.stx-rx button:active{transform:scale(.92)}
.stx-rx button.mine{border-color:color-mix(in srgb,var(--a) 70%,transparent);background:color-mix(in srgb,var(--a) 18%,var(--b))}
.stx-rx small{font-size:11px;color:var(--muted)}
.stx-time{display:none;margin:3px 6px 0;color:var(--muted);font-size:11px}
.stx-m[data-g~=e] .stx-time{display:block}
.stx-at{align-self:center;padding:0 6px;color:var(--muted);font-size:11px;white-space:nowrap}
.stx-pop{position:absolute;z-index:5;bottom:calc(100% - 6px);display:flex;flex-direction:column;min-width:170px;padding:5px;border:1px solid var(--line);border-radius:10px;background:var(--side);box-shadow:0 8px 24px rgba(0,0,0,.35)}
.stx-m:not(.me) .stx-pop{left:44px}.stx-m.me .stx-pop{right:0}
.stx-pop.rx{flex-direction:row;min-width:0}
.stx-pop.rx button{width:34px;height:34px;border:0;border-radius:8px;background:none;font-size:19px;transition:background .12s,transform .12s var(--e)}
.stx-pop.rx button:hover{background:var(--hover)}
.stx-pop.rx button:active{transform:scale(.88)}
.stx-pop .it{padding:7px 10px;border:0;border-radius:6px;background:none;text-align:left;transition:background .12s}
.stx-pop .it:hover{background:var(--hover)}
.stx-pop .it.bad{color:#f06b6e}
.stx-pop .it.bad:hover{background:#da373c;color:#fff}
.stx-down{position:absolute;right:24px;bottom:96px;z-index:3;padding:7px 14px;border:0;border-radius:99px;background:var(--a);color:var(--on)!important;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.3);opacity:0;transform:translateY(10px);pointer-events:none;transition:opacity .2s var(--e),transform .2s var(--e)}
.stx-down.show{opacity:1;transform:none;pointer-events:auto}
.stx-bottom{flex:none;padding:0 16px 14px}
.stx-bar{display:flex;align-items:center;gap:8px;max-height:0;overflow:hidden;padding:0 12px;border-radius:10px 10px 0 0;background:color-mix(in srgb,var(--t) 4%,var(--b));font-size:12px;color:var(--muted);transition:max-height .2s var(--e),padding .2s}
.stx-bar.open{max-height:40px;padding:7px 12px}
.stx-bar span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.stx-bar b{color:var(--t)}
.stx-bar .stx-icon{width:22px;height:22px}
.stx-files{display:flex;gap:8px;flex-wrap:wrap;padding:0}
.stx-files:not(:empty){padding:8px 4px}
.stx-files div{position:relative;width:72px;height:72px;border-radius:8px;overflow:hidden}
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
.stx-sheet{position:absolute;left:12px;right:12px;bottom:12px;z-index:8;display:flex;flex-direction:column;gap:8px;max-height:min(60%,420px);padding:10px 12px 12px;border:1px solid var(--line);border-radius:14px;background:var(--side);box-shadow:0 -6px 30px rgba(0,0,0,.35);opacity:0;transform:translateY(24px);transition:opacity .2s var(--e),transform .22s var(--e)}
.stx-sheet.show{opacity:1;transform:none}
.stx-sheet-top{display:flex;align-items:center;gap:6px}
.stx-sheet-top div{flex:1;min-width:0}
.stx-sheet-top b{display:block;font-size:15px}
.stx-sheet-top small{color:var(--muted);font-size:12px}
.stx-sheet-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:6px;overflow-y:auto;scrollbar-width:thin}
.stx-sheet-grid img{width:100%;aspect-ratio:1;object-fit:contain;border-radius:8px;transition:background .15s}
.stx-sheet-grid img:hover{background:var(--hover)}
.stx-add{align-self:stretch;height:36px;border:0;border-radius:10px;background:var(--a);color:var(--on)!important;font-weight:600;transition:filter .15s,opacity .2s}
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
@keyframes stx-pop{from{opacity:0;transform:scale(.94) translateY(4px)}}
@keyframes stx-dot{0%,60%,100%{opacity:.3;transform:none}30%{opacity:1;transform:translateY(-3px)}}
@media (max-width:700px){.stx-side{width:68px}.stx-c div,.stx-c .stx-mark,.stx-label span{display:none}.stx-c .stx-badge{position:absolute;top:2px;right:0}.stx-label-add{justify-content:center;padding:10px 0 4px!important}}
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
    find: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.5 4.5",
    again: "M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.5M20 4.5v5h-5",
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
  // a face or a name that takes you to the person
  const who = (what, cls = "stx-who") => { const to = toProfile(conv); return el("a", { className: cls, tabIndex: cls === "who" ? 0 : -1, ...(to ? { href: to, title: T("открыть профиль", "open the profile") } : {}) }, what); };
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
      // a link to this very site opens right here, others go to your browser
      f.append(st.rf?.away?.(m[1], m[1]) ?? el("a", { href: m[1], textContent: m[1], target: "_blank", rel: "noreferrer" }));
      at = m.index + m[1].length;
    }
    if (at < s.length) f.append(s.slice(at));
    return f;
  }

  // ---- state
  let me = null, my = null;
  let convs = null, cid = null, conv = null, can = true;
  let msgs = new Map();
  let pins = [], cursor = null, nextBefore = null, loadingOld = null, typing = false, typingOff = null;
  let reply = null, editing = null, held = "", files = [], pop = null;
  let root = null, ui = {};
  const nodes = new Map();
  let ws = null, wsTry = 0, wsPing = null, sum = null, sumTry = 0, sumPing = null, revision = "";
  let loadedOnce = false, meReady = Promise.resolve(), opened = 0;
  // conversations you were in, as you left them: coming back is instant, the news gets added after
  const rooms = new Map();
  // pictures you just sent are still here, no need to wait for them to come back from the server
  const local = new Map();
  // unfinished messages, by conversation. they live through a reload
  const DRAFTS = "spaceten-chat-drafts", kept = read(DRAFTS);
  const drafts = new Map((Array.isArray(kept?.list) ? kept.list : []).filter(x => Array.isArray(x) && typeof x[1] === "string"));
  let owner = kept?.me ?? null;
  function keepDraft() {
    if (!cid) return;
    const v = editing ? held : ui.input.value;
    if ((v.trim() ? v : undefined) === drafts.get(cid)) return;
    drafts.delete(cid);
    if (v.trim()) drafts.set(cid, v);
    try { localStorage.setItem(DRAFTS, JSON.stringify({ me: me ?? owner, list: [...drafts].slice(-30) })); } catch {}
  }
  addEventListener("pagehide", () => keepDraft());
  st.chatDrafts = id => {
    keepDraft();
    if ((me ?? owner) !== id) return [];
    return [...drafts].slice(-30).reverse().map(([key,text]) => {
      const c = inList(key);
      return { path:"/messenger/"+encodeURIComponent(key), name:c?.display_name || c?.username || T("сообщение","message"), text };
    });
  };

  // ---- the frame
  function build() {
    ui.list = el("div", { className: "stx-list" });
    ui.pinned = el("div", { className: "stx-label", textContent: T("закреплённые", "pinned") });
    const add = icon("plus", T("новая беседа", "new conversation"));
    add.onclick = () => go("/messenger/new");
    ui.direct = el("div", { className: "stx-label stx-label-add" }, el("span", { textContent: T("личные сообщения", "direct messages") }), add);
    ui.none = el("div", { className: "stx-label", textContent: T("бесед пока нет", "no conversations yet") });
    const side = el("aside", { className: "stx-side" }, ui.list);

    ui.face = el("span", { className: "stx-av" });
    // a real link: the page's own routers know what to do with it
    ui.name = el("a", { title: T("открыть профиль", "open the profile") });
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
    const look = icon("find", T("поиск в беседе (ctrl+f)", "search in this conversation (ctrl+f)"));
    look.onclick = () => ui.find.hidden ? seek() : unseek();
    const more = icon("more", T("ещё", "more"));
    more.onclick = e => { e.stopPropagation(); const r = more.getBoundingClientRect(); convMenu(inList(cid) ?? conv, r.right, r.bottom + 6, more, !e.detail); };
    ui.head = el("header", { className: "stx-head" }, ui.face, el("div", {}, ui.name, ui.status), look, ui.pinBtn, old, more);
    ui.q = el("input", { type: "search", maxLength: 120, spellcheck: false, placeholder: T("поиск в беседе", "search in this conversation"), ariaLabel: T("поиск в беседе", "search in this conversation") });
    ui.q.addEventListener("input", () => { clearTimeout(hunt.t); hunt.t = setTimeout(hunt, 250); });
    ui.q.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); ui.hits.querySelector("button")?.click(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); ui.hits.querySelector("button")?.focus(); }
    });
    ui.hits = el("div", { className: "stx-hits", role: "status" });
    ui.hits.addEventListener("keydown", e => {
      const to = { ArrowDown: "nextElementSibling", ArrowUp: "previousElementSibling" }[e.key];
      if (!to) return;
      e.preventDefault();
      (document.activeElement[to] ?? (to[0] === "p" ? ui.q : null))?.focus();
    });
    const shutFind = icon("close", T("закрыть", "close"));
    shutFind.onclick = () => unseek();
    ui.find = el("div", { className: "stx-find", hidden: true }, el("div", {}, ui.q, shutFind), ui.hits);
    ui.pins = el("div", { className: "stx-pins" });
    ui.top = el("div", { className: "stx-top" });
    ui.msgs = el("div");
    ui.scroll = el("div", { className: "stx-scroll" }, ui.top, ui.msgs);
    ui.scroll.addEventListener("scroll", scrolled, { passive: true });
    // a picture loaded, the box under it grew, the window changed: whoever was at the bottom stays there
    const ro = new ResizeObserver(() => { if (stick) rest(); });
    ro.observe(ui.msgs);
    ro.observe(ui.scroll);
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
    ui.note = el("div", { className: "stx-note", role: "status" });
    ui.cant = el("div", { className: "stx-cant", hidden: true, textContent: T("этот человек ограничил новые сообщения", "this person has restricted new messages") });
    ui.bottom = el("div", { className: "stx-bottom" }, ui.bar, ui.files, ui.compose, ui.cant, ui.note);
    ui.drop = el("div", { className: "stx-drop", textContent: T("отпусти, чтобы прикрепить", "drop to attach") });
    ui.empty = el("div", { className: "stx-empty" }, el("b"), el("span"));
    ui.main = el("section", { className: "stx-main" }, ui.head, ui.find, ui.pins, ui.scroll, ui.down, ui.bottom, ui.drop, ui.empty);
    let depth = 0;
    ui.main.addEventListener("dragenter", e => { if (e.dataTransfer?.types?.includes("Files") && cid && can) { depth++; ui.drop.classList.add("show"); } });
    ui.main.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; ui.drop.classList.remove("show"); } });
    // with no conversation open too: a dropped file would open instead of the page
    const isFiles = e => e.dataTransfer?.types?.includes("Files");
    ui.main.addEventListener("dragover", e => { if (isFiles(e)) e.preventDefault(); });
    ui.main.addEventListener("drop", e => {
      if (!isFiles(e)) return;
      e.preventDefault();
      depth = 0;
      ui.drop.classList.remove("show");
      attach([...(e.dataTransfer?.files || [])]);
    });
    root = el("div", { id: "stx" }, side, ui.main);
    root.addEventListener("click", e => {
      if (pop && !pop.contains(e.target)) closePop();
      if (ui.sheet && !ui.sheet.contains(e.target) && !e.target.closest?.(".stx-card, .stx-media")) closeSheet();
      // our own router takes links before they get here. without it the site's has to hear about the move, or the whole page reloads
      const a = e.target.closest?.("a[href]");
      if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target || a.origin !== location.origin || a.pathname.startsWith("/api/")) return;
      e.preventDefault();
      go(a.pathname + a.search + a.hash);
    });
    root.addEventListener("dblclick", e => {
      const m = e.target.closest?.(".stx-m");
      if (!m || e.target.closest("a,button,img,textarea,.stx-pop")) return;
      const x = msgs.get(m.dataset.id);
      if (x && !x.pending && !x.failed) { getSelection()?.removeAllRanges(); startReply(x); }
    });
  }

  let looks = "";
  const light = c => { const [r, g, b] = /^#/.test(c) ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : (c.match(/\d+/g) || [0, 0, 0]).map(Number); return r * .299 + g * .587 + b * .114 > 150; };
  // runs every second for a theme changed while you look, so it only touches the page when the colors are new
  function paint(again) {
    const ours = !!st.rf?.on(), from = ours ? "rf" : "site";
    const set = (b, t, a) => {
      const k = [from, b, t, a].join("|");
      if (k === looks) return;
      looks = k;
      [["--b", b], ["--t", t], ["--a", a], ["--on", light(a) ? "#111" : "#fff"]].forEach(x => root.style.setProperty(...x));
      root.style.colorScheme = light(b) ? "light" : "dark";
    };
    // our pages are around: the same colors they have
    if (ours) {
      const p = st.rf.palette();
      return set(p.bg, p.text, p.accent);
    }
    if (!again && looks.startsWith("site")) return;
    const site = document.querySelector("main.legacy-messenger");
    const rgb = c => /^rgba?\(/.test(c || "") && !/,\s*0\)$/.test(c) ? c : null;
    let bg = null;
    for (let e = site || document.body; e && !bg; e = e.parentElement) bg = rgb(getComputedStyle(e).backgroundColor);
    const t = rgb(getComputedStyle(site?.querySelector(".chat-display-name, .chat-name") || document.body).color) || "rgb(220,221,222)";
    let a = getComputedStyle(site?.querySelector(".chat-header .chat-display-name") || document.body).color || "";
    const n = (a.match(/\d+/g) || []).slice(0, 3).map(Number);
    if (n.length < 3 || Math.max(...n) - Math.min(...n) < 40) a = "rgb(88,101,242)";
    set(bg || "rgb(30,31,34)", t, a);
  }

  // the site's router follows the address, so we change it the way it understands
  function go(path) {
    if (location.pathname + location.search === path) return;
    history.pushState(history.state, "", path);
    dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
    sync();
  }

  // puts the nodes of a box in this order and touches only those out of place. ones on their way out stay where they are
  function place(box, want) {
    let at = box.firstChild;
    for (const n of want) {
      while (at?.classList?.contains("out")) at = at.nextSibling;
      if (n !== at) box.insertBefore(n, at); else at = at.nextSibling;
    }
  }
  const again = f => { const b = el("button", { type: "button", className: "stx-again", textContent: T("ещё раз", "try again") }); b.onclick = () => f(); return b; };

  // ---- conversations
  let listAsked = 0, listAt = 0;
  const inList = id => convs?.find(c => c.id === id);
  async function loadList() {
    const turn = ++listAsked;
    try {
      const d = await get("/chat/conversations");
      // a slow old answer doesn't undo a newer one
      if (turn < listAt) return;
      listAt = turn;
      convs = d.filter(c => c && ID.test(c.id));
      drawList();
      const c = cid && !conv && inList(cid);
      if (c) head(c);
    } catch (e) {
      // the list we have is better than an error. none yet? then say so
      if (!convs && ui.list) ui.list.replaceChildren(el("div", { className: "stx-label", textContent: T("беседы не загрузились: ", "couldn't load conversations: ") + e.message }), again(loadList));
    }
  }

  // every conversation keeps its row, and only what's new in it is made again
  const rows = new Map();
  let order = "";
  function row(c) {
    const name = c.display_name || c.username || "?";
    // you're looking at this one right now, it has nothing unread
    const unread = c.id === cid && document.visibilityState === "visible" ? 0 : +c.unread || 0;
    let r = rows.get(c.id);
    if (!r) {
      rows.set(c.id, r = { node: el("button", { type: "button" }), unread });
      r.node.onclick = () => go("/messenger/" + c.id);
      r.node.oncontextmenu = e => { e.preventDefault(); const now = inList(c.id); if (now) convMenu(now, e.clientX, e.clientY, r.node); };
    }
    const who = c.avatar_id + "|" + name, s = JSON.stringify([who, c.username, c.status, !!c.muted, unread]);
    if (r.sig !== s) {
      if (r.who !== who) { r.who = who; r.face = face(c.avatar_id, name); }
      const badge = unread ? el("span", { className: "stx-badge", textContent: unread > 99 ? "99+" : String(unread) }) : null;
      r.node.title = name;
      r.node.replaceChildren(...[r.face,
        el("div", {}, el("b", { textContent: name }), el("small", { textContent: c.status || "@" + (c.username || "") })),
        c.muted ? el("span", { className: "stx-mark", textContent: "🔕", title: T("без уведомлений", "muted") }) : null, badge].filter(Boolean));
      if (unread > r.unread) move(badge, POP, 200);
      Object.assign(r, { sig: s, unread });
    }
    const cls = "stx-c" + (c.id === cid ? " on" : "") + (unread ? " new" : "");
    if (r.node.className !== cls) r.node.className = cls;
    r.node.ariaCurrent = c.id === cid ? "page" : null;
    return r.node;
  }
  function drawList() {
    if (!ui.list || !convs) return;
    const pinned = convs.filter(c => c.pinned), others = convs.filter(c => !c.pinned);
    const now = [...pinned.map(c => c.id), "-", ...others.map(c => c.id)].join(), moved = now !== order;
    // where the rows were, to let them slide to where they go
    const tops = moved && order ? new Map([...rows].map(([id, r]) => [id, r.node.offsetTop])) : null;
    order = now;
    const want = [...(pinned.length ? [ui.pinned, ...pinned.map(row)] : []), ui.direct, ...others.map(row), ...(convs.length ? [] : [ui.none])];
    if (!moved) return;
    const keep = new Set(want), ids = new Set(convs.map(c => c.id));
    for (const n of [...ui.list.children]) if (!keep.has(n)) n.remove();
    for (const id of [...rows.keys()]) if (!ids.has(id)) rows.delete(id);
    place(ui.list, want);
    if (!tops) return;
    const to = [...rows].map(([id, r]) => [r.node, tops.get(id), r.node.offsetTop]);
    for (const [n, a, b] of to) if (a == null) move(n, [{ opacity: 0 }, { opacity: 1 }]); else if (a !== b) move(n, [{ transform: `translateY(${a - b}px)` }, { transform: "none" }], 200);
  }

  // somebody else logged in: nothing of the one before stays around
  function forget() {
    me = my = convs = null;
    revision = order = "";
    listAt = ++listAsked;
    rooms.clear();
    rows.clear();
    ui.list?.replaceChildren();
    local.forEach(u => URL.revokeObjectURL(u));
    local.clear();
  }
  async function loadMe() {
    let now = null;
    // right after a page load the site may not know yet, give it a few tries
    for (let i = 0; i < (me ? 1 : 20) && !now; i++) {
      if (i) await new Promise(r => setTimeout(r, 300));
      now = await st.account?.().catch(() => null) ?? null;
    }
    if (!now || now === me) return;
    const other = !!me, id = cid;
    if (other) { leave(); forget(); loadList(); }
    me = now;
    if (owner && owner !== me) {
      drafts.clear();
      localStorage.removeItem(DRAFTS);
      if (cid) { ui.input.value = ""; grow(); }
    }
    owner = me;
    if (other && id && root?.isConnected) open(id);
    // your name is only for quotes, the messages don't wait for it
    get("/people/" + me).then(p => { if (now === me) { my = p; if (cid && loadedOnce) draw(false); } }).catch(() => {});
  }

  // ---- one conversation
  const toProfile = c => c?.username || c?.other_id ? "/profile/" + encodeURIComponent(c.username || c.other_id) : null;
  let headSig = "";
  function head(c) {
    const to = toProfile(c), name = c.display_name || c.username || "?", s = JSON.stringify([c.avatar_id, name, to]);
    if (s !== headSig) {
      headSig = s;
      const f = el("a", { className: "stx-who", tabIndex: -1, title: T("открыть профиль", "open the profile") }, face(c.avatar_id, name));
      for (const a of [f, ui.name]) to ? a.href = to : a.removeAttribute("href");
      ui.face.replaceWith(f);
      ui.face = f;
      ui.name.textContent = name;
    }
    const status = c.status || "@" + (c.username || "");
    if (!typing && ui.status.textContent !== status) ui.status.textContent = status;
  }
  const topLine = (t, f) => ui.top.replaceChildren(...[t, f && again(f)].filter(Boolean));
  const start = () => topLine(nextBefore ? "" : T("это начало беседы", "this is the start of the conversation"));
  // put the conversation away as it is: what you typed, picked and didn't send yet waits for you
  function leave() {
    closeSocket();
    flying = null;
    if (!cid) return;
    closePop();
    closeSheet();
    keepDraft();
    stopEdit();
    const list = sorted(), extra = list.length - 80;
    if (extra > 0) {
      for (const m of list.slice(0, extra)) msgs.delete(m.id);
      nextBefore = list[extra].position;
    }
    rooms.delete(cid);
    rooms.set(cid, { conv, msgs, pins, cursor, nextBefore, readUpTo, files, reply, ok: loadedOnce });
    for (const [k, r] of rooms) {
      if (rooms.size <= 12) break;
      if (!r.files.length && ![...r.msgs.values()].some(m => m.pending || m.failed)) rooms.delete(k);
    }
    cid = conv = null;
    msgs = new Map();
  }
  function open(id) {
    leave();
    unseek(true);
    const turn = ++opened, r = rooms.get(id);
    cid = id;
    ({ conv, msgs, pins, cursor, nextBefore, readUpTo, files, reply, ok: loadedOnce } = r || { conv: null, msgs: new Map(), pins: [], cursor: null, nextBefore: null, readUpTo: 0, files: [], reply: null, ok: false });
    can = conv?.can_send !== false;
    wsTry = 0;
    nodes.clear();
    ui.msgs.replaceChildren();
    typing = false;
    clearTimeout(typingOff);
    ui.status.classList.remove("typing");
    ui.status.textContent = "";
    ui.pins.classList.remove("open");
    ui.down.classList.remove("show");
    ui.empty.hidden = !!id;
    for (const x of [ui.head, ui.scroll, ui.bottom, ui.pins]) x.hidden = !id;
    ui.compose.hidden = !can;
    ui.cant.hidden = can;
    drawBar();
    drawFiles();
    drawPins();
    note("");
    topLine("");
    ui.input.value = (id && drafts.get(id)) || "";
    drawList();
    if (!id) {
      ui.empty.firstChild.textContent = T("выбери беседу слева", "pick a conversation on the left");
      ui.empty.lastChild.textContent = T("или начни новую кнопкой +", "or start a new one with +");
      return;
    }
    // it can only be measured once it's on screen
    grow();
    const c = conv || inList(id);
    if (c) head(c);
    else {
      // not in the list yet: better nobody's name than the last one's
      const f = el("span", { className: "stx-av" });
      ui.face.replaceWith(f);
      ui.face = f;
      ui.name.textContent = headSig = "";
      ui.name.removeAttribute("href");
    }
    stick = true;
    if (msgs.size) { draw(false); rest(); }
    if (loadedOnce) start();
    // a quick answer never shows the word
    else setTimeout(() => { if (turn === opened && cid && !loadedOnce && !ui.top.childNodes.length) topLine(T("загружаю…", "loading…")); }, 250);
    if (can) ui.input.focus({ preventScroll: true });
    const still = () => turn === opened && cid === id;
    (me ? Promise.resolve() : meReady).then(() => still() && refresh()).then(() => still() && socket());
  }

  // one question at a time. whoever asks meanwhile gets an answer that was asked for after them, so an old one never lands on top of a new one
  let flying = null;
  function refresh() {
    if (!cid) return Promise.resolve();
    const f = flying;
    if (f) return f.next ??= f.p.then(() => f.id === cid ? refresh() : undefined);
    const mine = flying = { id: cid };
    return mine.p = pull(mine).finally(() => { if (flying === mine) flying = null; });
  }
  const put = m => { const old = msgs.get(m.id); if (old) Object.assign(old, m); else msgs.set(m.id, m); };
  async function pull(mine) {
    let d;
    try { d = await get("/chat/conversations/" + mine.id + "/messages"); } catch (e) {
      if (flying !== mine) return;
      if (!loadedOnce) topLine(T("не получилось открыть беседу: ", "couldn't open the conversation: ") + e.message, () => { topLine(T("загружаю…", "loading…")); refresh(); });
      else if (e.status === 403 || e.status === 404) note(e.message, true);
      return;
    }
    if (flying !== mine) return;
    const first = !loadedOnce, list = Array.isArray(d.messages) ? d.messages : [];
    conv = d.conversation || conv;
    can = conv?.can_send !== false;
    ui.compose.hidden = !can;
    ui.cant.hidden = can;
    if (conv) head(conv);
    if (typeof d.cursor === "number") cursor = Math.max(cursor ?? 0, d.cursor);
    const near = nearBottom(), ids = new Set(list.map(m => m.id));
    // the latest page replaces what we had for those positions; anything older that we loaded stays.
    // not one message in common? a lot happened while we were away (or it was all cleared), and there'd be a hole in between. start over from this page
    const whole = !list.some(m => msgs.has(m.id)), low = Math.min(...list.map(m => m.position));
    if (whole) nextBefore = d.next_before ?? null;
    const unsent = [];
    for (const [k, m] of msgs) if (m.pending || m.failed) unsent.push(m); else if (whole || (m.position >= low && !ids.has(k))) msgs.delete(k);
    let fresh = 0, theirs = false;
    for (const m of list) {
      if (m.deleted_at) { msgs.delete(m.id); continue; }
      if (!msgs.has(m.id)) {
        fresh++;
        if (m.sender_id !== me) theirs = true;
        // our own message came back from the server. it takes the draft's place on screen, nothing moves
        const p = unsent.find(p => p.client_id === m.client_id);
        if (p) {
          const v = nodes.get(p.id);
          msgs.delete(p.id);
          if (v) { nodes.delete(p.id); nodes.set(m.id, v); }
        }
      }
      put(m);
    }
    pins = Array.isArray(d.pins) ? d.pins : sorted().filter(m => m.pinned);
    drawPins();
    loadedOnce = true;
    draw(!first);
    start();
    if (first) {
      stick = true;
      rest();
      move(ui.msgs, [{ opacity: 0 }, { opacity: 1 }], 140);
      if (convs && !inList(cid)) loadList();
    } else if (fresh) {
      if (near || !theirs) bottom(true); else ui.down.classList.add("show");
    }
    seen();
    // a short page leaves nothing to scroll, and scrolling is what brings the older ones
    if (whole && ui.scroll.scrollTop < 300) older();
  }

  async function older() {
    if (loadingOld === msgs || !nextBefore || !cid || !loadedOnce) return;
    const home = loadingOld = msgs, from = nextBefore;
    let more = false;
    topLine(T("загружаю…", "loading…"));
    try {
      const d = await get("/chat/conversations/" + cid + "/messages?before=" + from);
      if (home !== msgs || from !== nextBefore) return;
      const list = Array.isArray(d.messages) ? d.messages : [];
      const n = nodes.get(sorted()[0]?.id)?.node, y = n?.getBoundingClientRect().top;
      for (const m of list) if (!m.deleted_at) put(m);
      nextBefore = d.next_before ?? null;
      draw(false);
      start();
      // stay where you were, the new old stuff grows above
      if (stick) rest(); else if (n) ui.scroll.scrollTop += n.getBoundingClientRect().top - y;
      more = !!list.length && ui.scroll.scrollTop < 300;
    } catch (e) {
      if (home === msgs) topLine(T("старые сообщения не загрузились: ", "couldn't load older messages: ") + e.message, older);
      return "failed";
    } finally {
      if (loadingOld === home) loadingOld = null;
    }
    if (more) await older();
  }

  // mark what's on screen as read, the way the site does it: only when you can actually see it
  let readUpTo = 0;
  function seen() {
    if (!cid || document.visibilityState !== "visible") return;
    let last = 0;
    for (const m of msgs.values()) if (!m.pending && m.sender_id !== me && m.position > last) last = m.position;
    if (last <= readUpTo) return;
    const id = cid, home = msgs, was = readUpTo;
    readUpTo = last;
    call("PATCH", "/chat/conversations/" + id + "/preferences", { read_through: last }).then(() => {
      const c = inList(id);
      if (c?.unread) { c.unread = 0; drawList(); }
      // didn't get through: the next look tries again
    }, () => { if (home === msgs && readUpTo === last) readUpTo = was; });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (root?.isConnected) paint();
      seen();
    } else sendTyping(false);
  });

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
  const lone = m => (m.media || []).length === 1 && !(m.body || "").trim() && !m.reply_preview;
  function msgNode(m) {
    const mine = m.sender_id === me, sent = !m.pending && !m.failed;
    const b = el("div", { className: "stx-b" });
    const q = quote(m.reply_preview);
    if (q) b.append(q);
    // what's still on its way shows the file from your own disk
    const media = !sent && m.pics?.length ? m.pics.map(p => p.url) : (m.media || []).filter(x => ID.test(x)).slice(0, 4).map(id => local.get(id) || pic(id));
    if (media.length) {
      const g = el("div", { className: "stx-media" });
      g.dataset.n = media.length;
      g.dataset.k = media.join();
      media.forEach((src, i) => {
        const own = src.startsWith("blob:");
        const img = el("img", { alt: T("картинка", "picture"), loading: own ? "eager" : "lazy", decoding: own ? "sync" : "async", src, tabIndex: 0 });
        img.setAttribute("role", "button");
        // the picture can move to a newer node of the same message, so look where it is now
        img.onclick = () => {
          const at = img.closest(".stx-m"), id = msgs.get(at?.dataset.id)?.media?.[i];
          if (!id || at.classList.contains("failed")) return;
          if (at.dataset.pack) sheet(at.dataset.pack); else if (!at.classList.contains("stx-stk")) st.view?.(pic(id), (msgs.get(at.dataset.id)?.media || []).map(pic));
        };
        img.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); img.click(); } };
        img.addEventListener("load", () => { sticker(img, m); if (!own) move(img, [{ opacity: 0 }, { opacity: 1 }], 160); }, { once: true });
        g.append(img);
      });
      b.append(g);
    }
    if ((m.body || "").length) b.append(el("span", { className: "stx-t" }, text(m.body)));
    const packLink = (m.body || "").match(/https?:\/\/[^\s/]+\/p\/([a-z0-9]{6,24})(?![\w/])/);
    if (packLink && st.stickers?.view) b.append(card(packLink[1]));
    if (m.edited_at) b.append(el("span", { className: "ed", textContent: T("(изм.)", "(edited)"), title: full(m.edited_at) }));
    if (m.failed) b.title = T("не отправилось — нажми, чтобы ещё раз", "didn't send — click to try again");
    b.onclick = e => { if (m.failed && !e.target.closest("a,button")) retry(m); };
    const act = el("div", { className: "stx-act" });
    if (sent) {
      const r = icon("smile", T("реакция", "react")), rp = icon("reply", T("ответить", "reply")), mo = icon("more", T("ещё", "more"));
      r.onclick = e => { e.stopPropagation(); reactions(n, m, r, !e.detail); };
      rp.onclick = () => startReply(m);
      mo.onclick = e => { e.stopPropagation(); menu(n, m, mo, !e.detail); };
      act.append(el("span", { className: "stx-at", textContent: clock(m.created_at), title: full(m.created_at) }), r, rp, mo);
    } else if (m.failed) {
      // the server never heard of it, so there's nothing to react to or pin. send it again or let it go
      const re = icon("again", T("отправить ещё раз", "send again")), no = icon("close", T("убрать", "remove"));
      re.onclick = () => retry(m);
      no.onclick = () => { m.pics?.forEach(p => URL.revokeObjectURL(p.url)); msgs.delete(m.id); draw(true); note(""); };
      act.append(re, no);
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
      const p = el("button", { type: "button", className: c.mine ? "mine" : "", ariaPressed: String(c.mine) }, emo, c.n > 1 ? el("small", { textContent: c.n }) : null);
      p.dataset.e = emo;
      p.onclick = () => react(m, c.mine ? null : emo);
      rx.append(p);
    }
    const time = el("div", { className: "stx-time", title: full(m.created_at) }, clock(m.created_at), mine && sent ? " · " + (m.read ? T("прочитано", "read") : T("отправлено", "sent")) : "", m.pending ? " · " + T("отправляю…", "sending…") : "", m.failed ? " · " + T("не отправилось", "didn't send") : "", m.pinned ? " · 📌" : "");
    const n = el("div", { className: "stx-m" + (mine ? " me" : "") + (m.pending ? " pending" : "") + (m.failed ? " failed" : "") },
      mine ? null : who(face(conv?.avatar_id, conv?.display_name || conv?.username, "face")),
      mine ? null : who(nameOf(m.sender_id), "who"),
      el("div", { className: "stx-row" }, b, act), rx.childElementCount ? rx : null, time);
    n.dataset.id = m.id;
    return n;
  }
  const enter = (n, mine) => move(n.querySelector(".stx-row"), [{ opacity: 0, transform: `translate(${mine ? 10 : -10}px,8px)` }, { opacity: 1, transform: "none" }], 200);
  // a message changed: the new node takes over everything that's still the same, so a reaction doesn't blink the picture or shut the menu
  function trade(old, n, m) {
    const pair = s => [old.querySelector(s), n.querySelector(s)];
    const run = old.querySelector(".stx-row").getAnimations?.()[0]?.currentTime;
    const f = old.contains(document.activeElement) ? document.activeElement : null, at = f ? [...old.querySelectorAll("a,button")].indexOf(f) : -1;
    let [a, b] = pair(".stx-media");
    if (a && a.dataset.k === b?.dataset.k) {
      b.replaceWith(a);
      if (old.classList.contains("stx-stk") && lone(m)) {
        n.classList.add("stx-stk");
        if (old.dataset.pack) n.dataset.pack = old.dataset.pack;
      }
    }
    [a, b] = pair(".stx-card");
    if (a && a.dataset.id === b?.dataset.id) b.replaceWith(a);
    const had = new Set([...old.querySelectorAll(".stx-rx button")].map(x => x.dataset.e));
    for (const x of n.querySelectorAll(".stx-rx button")) if (!had.has(x.dataset.e)) x.classList.add("new");
    if (pop && old.contains(pop)) { n.append(pop); n.classList.add("menu"); }
    if (old.classList.contains("flash")) n.classList.add("flash");
    old.replaceWith(n);
    if (f) (n.contains(f) ? f : n.querySelectorAll("a,button")[at])?.focus({ preventScroll: true });
    // still flying in? it goes on from the same spot
    if (run != null) { const e = enter(n, m.sender_id === me); if (e) e.currentTime = run; }
    if (old.classList.contains("pending") && !m.pending) move(n.querySelector(".stx-b"), [{ opacity: .55 }, { opacity: 1 }], 160);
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
      const ids = [...msgs.values()].filter(m => !m.pending && lone(m))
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
          if (k && lone(m)) { v.node.classList.add("stx-stk"); v.node.dataset.pack = k.pack; }
        }
      } catch {} finally { ids.forEach(id => asking.delete(id)); }
    }, 250);
  }
  function sticker(img, m) {
    const n = img.closest(".stx-m");
    if (!n || !lone(m)) return;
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
      const link = el("button", { type: "button", className: "stx-icon", title: T("скопировать ссылку", "copy the link"), ariaLabel: T("скопировать ссылку", "copy the link") });
      link.textContent = "🔗";
      link.onclick = () => copy(p.link, T("ссылка скопирована", "link copied"));
      box.replaceChildren(
        el("div", { className: "stx-sheet-top" }, el("div", {}, el("b", { textContent: p.name }), el("small", { textContent: p.count + " " + T("стикеров", "stickers") })), link, x),
        el("div", { className: "stx-sheet-grid" }, p.urls.map(u => el("img", { src: u, alt: "", loading: "lazy" }))),
        add);
    } catch (e) {
      if (ui.sheet === box) box.querySelector("b").textContent = T("набор не открылся: ", "couldn't open the pack: ") + e.message;
    }
  }
  // say it's copied only when it is
  const copy = (t, done) => navigator.clipboard.writeText(t).then(() => note(done), () => note(T("не скопировалось", "couldn't copy"), true));
  function closeSheet() {
    const s = ui.sheet;
    ui.sheet = null;
    if (!s) return;
    s.classList.remove("show");
    setTimeout(() => s.remove(), 250);
  }
  function card(id) {
    const c = el("button", { type: "button", className: "stx-card" }, el("span", { textContent: "🧩 " + T("набор стикеров", "sticker pack") }));
    c.dataset.id = id;
    c.onclick = e => { e.stopPropagation(); sheet(id); };
    st.stickers.view(id, 4).then(p => {
      c.replaceChildren(el("div", { className: "stx-card-pics" }, p.urls.slice(0, 4).map(u => el("img", { src: u, alt: "" }))),
        el("div", {}, el("b", { textContent: p.name }), el("small", { textContent: p.count + " " + T("стикеров · открыть", "stickers · open") })));
    }).catch(() => { c.remove(); });
    return c;
  }

  const sig = m => JSON.stringify([m.body, m.media, m.reactions, m.pinned, m.edited_at, m.read, m.reply_preview, m.pending, m.failed, me, conv?.avatar_id, conv?.username, conv?.display_name, m.reply_preview && my?.display_name]);

  function draw(animate) {
    lookup();
    const list = sorted(), want = new Set(), fresh = [], was = ui.scroll.scrollTop;
    let lastDay = "";
    list.forEach((m, i) => {
      const day = dayOf(m.created_at);
      if (day && day !== lastDay) {
        lastDay = day;
        const k = "day:" + day, name = dayName(m.created_at);
        if (!nodes.has(k)) nodes.set(k, { node: el("div", { className: "stx-day" }) });
        // "today" turns into "yesterday" at midnight
        const n = nodes.get(k).node;
        if (n.textContent !== name) n.textContent = name;
        want.add(k);
      }
      const s = sig(m);
      let have = nodes.get(m.id);
      if (!have || have.sig !== s) {
        const node = msgNode(m);
        if (have) trade(have.node, node, m);
        else if (animate) fresh.push([node, m.sender_id === me]);
        have = { node, sig: s };
        nodes.set(m.id, have);
      }
      // groups: one person in a row, no more than 7 minutes apart, same day
      const p = list[i - 1], nx = list[i + 1], t = Date.parse(m.created_at);
      const s1 = !p || p.sender_id !== m.sender_id || t - Date.parse(p.created_at) > 7 * 60e3 || dayOf(p.created_at) !== day;
      const e1 = !nx || nx.sender_id !== m.sender_id || Date.parse(nx.created_at) - t > 7 * 60e3 || dayOf(nx.created_at) !== day;
      const g = [s1 && "s", e1 && "e"].filter(Boolean).join(" ");
      if (have.node.dataset.g !== g) have.node.dataset.g = g;
      want.add(m.id);
      const k = !have.node.dataset.pack && lone(m) && known.get(m.media[0]);
      if (k) { have.node.classList.add("stx-stk"); have.node.dataset.pack = k.pack; }
    });
    // gone ones fold away, the rest fall into place in order
    for (const [k, v] of nodes) {
      if (want.has(k)) continue;
      nodes.delete(k);
      if (animate && !k.startsWith("day:")) fold(v.node); else v.node.remove();
    }
    place(ui.msgs, [...want].map(k => nodes.get(k).node));
    if (!fresh.length) return;
    // you're at the bottom: what was there slides up to make room, the new one comes in on its own
    if (stick) {
      rest();
      const d = ui.scroll.scrollTop - was;
      if (d > 0 && d < ui.scroll.clientHeight) move(ui.msgs, [{ transform: `translateY(${d}px)` }, { transform: "none" }], 200);
    }
    fresh.slice(-8).forEach(x => enter(...x));
  }
  function fold(n) {
    n.classList.add("out");
    n.style.pointerEvents = "none";
    const a = move(n, [{ height: n.offsetHeight + "px", opacity: 1, overflow: "clip" }, { height: 0, opacity: 0, marginBlock: 0, overflow: "clip" }], 200, { fill: "forwards" });
    a ? a.finished.then(() => n.remove(), () => n.remove()) : n.remove();
  }
  let pinSig = "";
  function drawPins() {
    const s = JSON.stringify([cid, pins.map(p => [p.id, p.body, p.position])]);
    if (s === pinSig) return;
    pinSig = s;
    ui.pinBtn.hidden = !pins.length;
    ui.pins.replaceChildren(...pins.slice(0, 20).map(p => {
      const b = el("button", { type: "button", textContent: (p.body || "").trim() || "🖼 " + T("картинка", "picture") });
      b.onclick = () => { ui.pins.classList.remove("open"); jump(p.position); };
      return b;
    }));
    if (!pins.length) ui.pins.classList.remove("open");
  }

  // ---- scrolling
  // counted from the box itself: while messages slide in, scrollHeight is bigger than it really is
  const floor = () => ui.msgs.offsetTop - ui.scroll.offsetTop + ui.msgs.offsetHeight + 6 - ui.scroll.clientHeight;
  const nearBottom = () => floor() - ui.scroll.scrollTop < 90;
  const rest = () => { ui.scroll.scrollTop = Math.max(0, floor()); };
  function bottom(smooth) {
    stick = true;
    ui.down.classList.remove("show");
    requestAnimationFrame(() => ui.scroll.scrollTo({ top: Math.max(0, floor()), behavior: smooth && !calm.matches ? "smooth" : "auto" }));
  }
  let stick = true, lastTop = 0;
  function scrolled() {
    // only going up lets go of the bottom. a picture that loaded or a window that changed moves the bottom away, not you
    const y = ui.scroll.scrollTop;
    if (nearBottom()) stick = true; else if (y < lastTop - 2) stick = false;
    lastTop = y;
    // a bit ahead, so they're there by the time you reach the top. after a failure only the button tries again
    if (ui.scroll.scrollTop < 300 && !ui.top.querySelector("button")) older();
    if (stick) ui.down.classList.remove("show");
    if (pop) closePop();
  }
  // far: something you searched for can be way back
  async function jump(position, far) {
    const home = msgs;
    for (let i = 0; i < (far ? 400 : 12); i++) {
      const m = [...msgs.values()].find(m => m.position === position);
      if (m) {
        const n = nodes.get(m.id)?.node;
        if (!n) return;
        stick = false;
        n.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "center" });
        n.classList.add("flash");
        setTimeout(() => { n.classList.remove("flash"); nodes.get(m.id)?.node.classList.remove("flash"); }, 1400);
        return;
      }
      if (!nextBefore || nextBefore < position) break;
      // older ones are on their way already? wait for those
      while (loadingOld === home) await new Promise(r => setTimeout(r, 80));
      if (home !== msgs || await older() === "failed" || home !== msgs) return;
    }
    note(T("это сообщение не нашлось", "couldn't find that message"));
  }

  // ---- popups on a message
  function closePop(back) {
    const p = pop;
    if (!p) return;
    pop = null;
    p.closest(".stx-m")?.classList.remove("menu");
    if (back) p.from?.focus({ preventScroll: true });
    p.style.pointerEvents = "none";
    const a = move(p, [{ opacity: 1 }, { opacity: 0 }], 90, { fill: "forwards" });
    a ? a.finished.then(() => p.remove(), () => p.remove()) : p.remove();
  }
  // from: the button it came out of. keys: it was pressed from the keyboard, so the focus goes in, and esc brings it back
  function popup(n, box, from, keys) {
    pop = box;
    pop.from = from;
    n.classList.add("menu");
    n.append(pop);
    // above the message, but never past the top of the list, there's no scrolling to it there
    const r = pop.getBoundingClientRect(), top = ui.scroll.getBoundingClientRect().top + 4;
    if (r.top < top) pop.style.bottom = n.getBoundingClientRect().bottom - top - r.height + "px";
    move(pop, POP, 140);
    if (keys) pop.querySelector("button")?.focus({ preventScroll: true });
  }
  function reactions(n, m, from, keys) {
    const same = pop?.from === from;
    closePop();
    if (same) return;
    const box = el("div", { className: "stx-pop rx" });
    for (const emo of ["❤️", "👍", "😂", "😮", "😢", "🔥", "👎", "💯"]) {
      const b = el("button", { type: "button", textContent: emo });
      b.onclick = () => { closePop(); react(m, (m.reactions || []).some(x => x.account_id === me && x.reaction === emo) ? null : emo); };
      box.append(b);
    }
    popup(n, box, from, keys);
  }
  function menu(n, m, from, keys) {
    const same = pop?.from === from;
    closePop();
    if (same) return;
    const mine = m.sender_id === me;
    const it = (t, f, bad) => { const b = el("button", { type: "button", className: "it" + (bad ? " bad" : ""), textContent: t }); b.onclick = e => { e.stopPropagation(); f(b); }; return b; };
    const box = el("div", { className: "stx-pop" },
      it(T("ответить", "reply"), () => { closePop(); startReply(m); }),
      (m.media || []).length && st.stickers?.save ? it(T("в стикеры", "to stickers"), async () => {
        closePop();
        try {
          const blob = await fetch(pic(m.media[0]), { credentials: "same-origin" }).then(r => { if (!r.ok) throw Error(r.status); return r.blob(); });
          await st.stickers.save(blob);
          note(T("добавлено в стикеры", "added to stickers"));
        } catch (e) { note(T("не вышло: ", "didn't work: ") + e.message, true); }
      }) : null,
      (m.body || "").trim() ? it(T("скопировать текст", "copy text"), () => { closePop(); copy(m.body, T("текст скопирован", "text copied")); }) : null,
      mine && (m.body || "").trim() ? it(T("изменить", "edit"), () => { closePop(); startEdit(m); }) : null,
      it(m.pinned ? T("открепить", "unpin") : T("закрепить", "pin"), () => { closePop(); act(m, { action: "pin", pinned: !m.pinned }); }),
      it(T("удалить у себя", "delete for me"), b => sure(b, () => act(m, { action: "hide" }, true)), true),
      mine ? it(T("удалить у всех", "delete for everyone"), b => sure(b, () => act(m, { action: "delete" }, true)), true) : null);
    popup(n, box, from, keys);
  }
  function sure(b, f) {
    // the second half of a double click isn't a yes
    if (b.dataset.sure) { if (Date.now() - b.dataset.sure < 350) return; closePop(); return f(); }
    b.dataset.sure = Date.now();
    b.textContent = T("точно? нажми ещё раз", "sure? click again");
  }
  // ---- the conversation itself: its menu, in the header and on a right click in the list
  function convMenu(c, x, y, from, keys) {
    const same = pop?.from === from;
    closePop();
    if (same || !c) return;
    const name = c.display_name || c.username || "?", to = toProfile(c);
    const it = (t, f, bad) => { const b = el("button", { type: "button", className: "it" + (bad ? " bad" : ""), textContent: t }); b.onclick = e => { e.stopPropagation(); f(b); }; return b; };
    const flip = (k, on, off) => it(c[k] ? off : on, () => { closePop(); prefer(c.id, { [k]: !c[k] }); });
    pop = el("div", { className: "stx-pop stx-menu" },
      to ? it(T("открыть профиль", "open the profile"), () => { closePop(); go(to); }) : null,
      c.id === cid ? it(T("поиск в беседе", "search in here"), () => { closePop(); seek(); }) : null,
      flip("pinned", T("закрепить в списке", "pin to the top"), T("открепить", "unpin")),
      flip("muted", T("выключить уведомления", "mute"), T("включить уведомления", "unmute")),
      it(T("очистить у себя", "clear for me"), b => sure(b, () => wipe(c)), true),
      it(T("удалить у обоих", "delete for both"), b => sure(b, () => drop(c)), true));
    pop.ariaLabel = name;
    pop.from = from;
    root.append(pop);
    const w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, from?.matches(".stx-icon") ? x - w : x)) + "px";
    pop.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + "px";
    move(pop, POP, 140);
    if (keys) pop.querySelector("button")?.focus({ preventScroll: true });
  }
  // shows at once, and goes back if the site says no
  async function prefer(id, what) {
    const put = x => { for (const c of [inList(id), cid === id ? conv : null]) if (c) Object.assign(c, x); drawList(); };
    const c = inList(id) ?? conv, was = Object.fromEntries(Object.keys(what).map(k => [k, !!c?.[k]]));
    put(what);
    try {
      await call("PATCH", "/chat/conversations/" + id + "/preferences", what);
      loadList();
      if ("muted" in what) note(what.muted ? T("уведомления этой беседы выключены", "this conversation is muted") : T("уведомления включены", "notifications are on"));
    } catch (e) { put(was); note(T("не вышло: ", "didn't work: ") + e.message, true); }
  }
  async function wipe(c) {
    try {
      await call("PATCH", "/chat/conversations/" + c.id + "/preferences", { clear: true });
      rooms.delete(c.id);
      if (cid === c.id) { msgs.clear(); pins = []; nextBefore = null; drawPins(); draw(true); start(); refresh(); }
      loadList();
      note(T("очищено только у тебя", "cleared, only for you"));
    } catch (e) { note(T("не вышло: ", "didn't work: ") + e.message, true); }
  }
  async function drop(c) {
    try { await call("DELETE", "/chat/conversations/" + c.id); }
    // it's gone already, that's what you wanted
    catch (e) { if (e.status !== 404) return note(T("не вышло: ", "didn't work: ") + e.message, true); }
    if (cid === c.id) { ui.input.value = ""; files = []; go("/messenger"); }
    rooms.delete(c.id);
    drafts.delete(c.id);
    convs = convs?.filter(x => x.id !== c.id) ?? null;
    drawList();
    loadList();
  }

  // ---- search in one conversation. the site does the looking
  let hunted = 0;
  function seek() {
    if (!cid) return;
    ui.find.hidden = false;
    ui.pins.classList.remove("open");
    ui.q.focus();
    ui.q.select();
    if (ui.q.value.trim()) hunt();
  }
  function unseek(quiet) {
    if (ui.find.hidden) return;
    hunted++;
    clearTimeout(hunt.t);
    ui.find.hidden = true;
    ui.q.value = "";
    ui.hits.replaceChildren();
    if (!quiet && can) ui.input.focus({ preventScroll: true });
  }
  async function hunt() {
    const q = ui.q.value.trim(), mine = ++hunted, id = cid;
    if (!q) return ui.hits.replaceChildren();
    const say = t => ui.hits.replaceChildren(el("p", { textContent: t }));
    const wait = setTimeout(() => mine === hunted && say(T("ищу…", "looking…")), 250);
    try {
      const d = await get("/chat/conversations/" + id + "/messages?" + new URLSearchParams({ q }));
      if (mine !== hunted || id !== cid) return;
      const hits = (d.messages || []).filter(m => !m.deleted_at && (m.body || "").trim()).sort((a, b) => b.position - a.position);
      if (!hits.length) return say(T("ничего не нашлось", "nothing found"));
      ui.hits.replaceChildren(...hits.map(m => {
        const t = m.body.replace(/\s+/g, " "), at = t.toLowerCase().indexOf(q.toLowerCase()), from = Math.max(0, at - 30);
        const b = el("button", { type: "button" }, el("b", { textContent: nameOf(m.sender_id) }), el("small", { textContent: dayName(m.created_at) + ", " + clock(m.created_at), title: full(m.created_at) }),
          el("span", {}, ...(at < 0 ? [t.slice(0, 160)] : [(from ? "…" : "") + t.slice(from, at), el("mark", { textContent: t.slice(at, at + q.length) }), t.slice(at + q.length, at + q.length + 120)])));
        b.onclick = () => { unseek(true); jump(m.position, true); };
        return b;
      }));
    } catch (e) { if (mine === hunted) say(T("не вышло: ", "didn't work: ") + e.message); } finally { clearTimeout(wait); }
  }
  async function act(m, body, gone) {
    const home = msgs;
    try {
      await call("PATCH", "/chat/conversations/" + cid + "/messages/" + m.id, body);
      if (gone) home.delete(m.id);
      if (home !== msgs) return;
      if (gone) { pins = pins.filter(p => p.id !== m.id); drawPins(); draw(true); }
      refresh();
    } catch (e) { note(T("не вышло: ", "didn't work: ") + e.message, true); }
  }
  async function react(m, emo) {
    // show it right away, the server agrees a moment later
    const was = m.reactions || [], home = msgs;
    m.reactions = was.filter(x => x.account_id !== me).concat(emo ? [{ account_id: me, reaction: emo }] : []);
    draw(true);
    try { await call("PATCH", "/chat/conversations/" + cid + "/messages/" + m.id, { action: "react", reaction: emo }); }
    catch (e) {
      m.reactions = was;
      if (home !== msgs) return;
      draw(true);
      note(T("реакция не встала: ", "reaction failed: ") + e.message, true);
    }
  }

  // ---- writing
  function grow() {
    ui.input.style.height = "34px";
    ui.input.style.height = Math.max(34, Math.min(200, ui.input.scrollHeight)) + "px";
    // measuring it moved the messages for a moment
    if (stick && cid) rest();
  }
  function note(t, bad) {
    ui.note.textContent = t || "";
    ui.note.classList.toggle("bad", !!bad);
    clearTimeout(note.t);
    if (t) note.t = setTimeout(() => { ui.note.textContent = ""; }, bad ? 9000 : 2500);
  }
  function drawBar() {
    const x = icon("close", T("отмена", "cancel"));
    x.onclick = () => { stopEdit(); reply = null; drawBar(); ui.input.focus(); };
    if (editing) {
      ui.bar.replaceChildren(el("span", {}, T("изменяешь сообщение · ", "editing a message · "), el("b", { textContent: "esc" }), T(" — отмена", " to cancel")), x);
    } else if (reply) {
      ui.bar.replaceChildren(el("span", {}, T("ответ для ", "replying to "), el("b", { textContent: nameOf(reply.sender_id) }), ": ", ((reply.body || "").trim() || "🖼").slice(0, 120)), x);
    }
    ui.bar.classList.toggle("open", !!(reply || editing));
  }
  // an edit borrows the box. whatever you were typing comes back after it
  function stopEdit() {
    if (!editing) return;
    editing = null;
    ui.input.value = held;
    held = "";
    grow();
  }
  function startReply(m) {
    stopEdit();
    reply = m;
    drawBar();
    ui.input.focus();
  }
  function startEdit(m) {
    stopEdit();
    reply = null;
    held = ui.input.value;
    editing = m;
    ui.input.value = m.body || "";
    grow();
    drawBar();
    ui.input.focus();
    ui.input.setSelectionRange(ui.input.value.length, ui.input.value.length);
  }
  function thumb(f) {
    const x = el("button", { type: "button", textContent: "×", title: T("убрать", "remove"), ariaLabel: T("убрать", "remove") });
    x.onclick = () => { URL.revokeObjectURL(f.url); files = files.filter(y => y !== f); f.node.remove(); ui.input.focus(); };
    return f.node = el("div", {}, el("img", { src: f.url, alt: "" }), x);
  }
  const drawFiles = () => ui.files.replaceChildren(...files.map(f => f.node || thumb(f)));
  function attach(list) {
    if (!cid || !can) return;
    let bad = 0;
    for (const f of list) {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type) || !f.size || f.size > 10 << 20) { bad++; continue; }
      if (files.length >= 4) { note(T("не больше 4 картинок", "4 pictures at most"), true); break; }
      const one = { file: f, url: URL.createObjectURL(f) };
      files.push(one);
      ui.files.append(thumb(one));
      move(one.node, POP);
    }
    if (bad) note(T("только jpeg, png, webp или gif до 10 МБ", "only jpeg, png, webp or gif up to 10 MB"), true);
    ui.input.focus();
  }
  function keys(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
    else if (e.key === "Escape" && (reply || editing)) { stopEdit(); reply = null; drawBar(); }
    else if (e.key === "ArrowUp" && !ui.input.value && !reply && !editing) {
      const last = sorted().reverse().find(m => m.sender_id === me && !m.pending && !m.failed && (m.body || "").trim());
      if (last) { e.preventDefault(); startEdit(last); }
    }
  }
  async function submit() {
    if (!cid || !can) return;
    const body = ui.input.value.replace(/\s+$/, "");
    if (editing) {
      const m = editing, home = msgs, was = [m.body, m.edited_at];
      if (!body.trim()) return note(T("пустым сообщение не сделать — удали его", "can't be empty, delete it instead"), true);
      stopEdit();
      drawBar();
      sendTyping(false);
      if (body === m.body) return;
      m.body = body;
      m.edited_at = new Date().toISOString();
      draw(true);
      try { await call("PATCH", "/chat/conversations/" + cid + "/messages/" + m.id, { action: "edit", body }); } catch (e) {
        [m.body, m.edited_at] = was;
        if (home !== msgs) return;
        draw(true);
        note(T("не изменилось: ", "didn't change: ") + e.message, true);
        // your new text isn't lost, it's back in the box
        if (!editing && msgs.has(m.id)) { startEdit(m); ui.input.value = body; grow(); }
        return;
      }
      if (home === msgs) refresh();
      return;
    }
    if (!body.trim() && !files.length) return;
    const pics = files;
    files = [];
    // it knows its own conversation: you may be in another one by the time the pictures are up
    const draft = { id: "tmp-" + crypto.randomUUID(), client_id: crypto.randomUUID(), cid, home: msgs, sender_id: me, body, media: [], reply_to: reply?.id ?? null,
      reply_preview: reply ? { sender_id: reply.sender_id, position: reply.position, body: reply.body, media_id: reply.media?.[0], deleted: false } : null,
      position: 1e12 + ++sentN, created_at: new Date().toISOString(), reactions: [], pending: true, pics };
    reply = null;
    drawBar();
    drawFiles();
    note("");
    ui.input.value = "";
    grow();
    keepDraft();
    clearTimeout(typingStop);
    sendTyping(false);
    msgs.set(draft.id, draft);
    draw(true);
    if (!stick) bottom(true);
    await deliver(draft);
  }
  // unsent ones always sit at the very end, in the order you wrote them
  let sentN = 0;
  // one at a time in a conversation, or a short one gets ahead of the one before it that still has its picture on the way
  const lines = new WeakMap();
  function deliver(d) {
    const p = (lines.get(d.home) ?? Promise.resolve()).then(() => send(d)).catch(() => {});
    lines.set(d.home, p);
    return p;
  }
  async function send(d) {
    const mine = () => d.home === msgs;
    try {
      if (d.pics.length > d.media.length) {
        if (mine()) note(T("загружаю картинки…", "uploading pictures…"));
        for (let i = d.media.length; i < d.pics.length; i++) {
          const id = await st.upload(d.pics[i].file);
          d.media.push(id);
          local.set(id, d.pics[i].url);
        }
        if (mine()) note("");
        for (const [id, url] of local) { if (local.size <= 24) break; local.delete(id); URL.revokeObjectURL(url); }
      }
      await call("POST", "/chat/conversations/" + d.cid + "/messages", { client_id: d.client_id, body: d.body, reply_to: d.reply_to, media: d.media });
      // the next in line doesn't wait for this
      if (mine()) refresh();
    } catch (e) {
      // the answer got lost but the message didn't: it's already back from the server
      if (!d.home.has(d.id)) return;
      d.pending = false;
      d.failed = true;
      const t = T("не отправилось: ", "didn't send: ") + e.message;
      if (mine()) draw(true);
      if (cid) note(t, true); else st.rf?.toast?.(t, true);
    }
  }
  function retry(m) {
    if (!m.failed) return;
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
    clearTimeout(typingOff);
    if (on) typingOff = setTimeout(() => typingNow(false), 6000);
    if (on === typing) return;
    typing = on;
    ui.status.classList.toggle("typing", on);
    if (on) ui.status.replaceChildren(T("печатает ", "typing "), el("span", { className: "stx-dots" }, el("i"), el("i"), el("i")));
    else if (conv || inList(cid)) head(conv || inList(cid));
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
    s.onmessage = e => {
      // a last word from the conversation you just left isn't about this one
      if (ws !== s) return;
      let p;
      try { p = JSON.parse(e.data); } catch { return; }
      wsTry = 0;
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
      const low = Math.min(...[...msgs.values()].map(m => m.position));
      pins = pins.filter(x => msgs.has(x.id) || x.position < low);
      drawPins();
      draw(true);
      if (again) refresh();
    };
    s.onclose = e => {
      clearInterval(wsPing);
      if (ws !== s || cid !== id) return;
      // we're not let in here anymore. the messages request says why
      if (e.code === 1008) return void refresh();
      const wait = Math.min(12000, 350 * 2 ** wsTry++) * (0.8 + Math.random() * 0.4);
      setTimeout(() => { if (cid === id && ws === s) { refresh(); socket(); } }, wait);
    };
    wsPing = setInterval(() => { if (s.readyState === 1) s.send('{"type":"ping"}'); }, 8000);
  }
  let sumRetry = null;
  function closeSummary() {
    clearTimeout(sumRetry);
    clearInterval(sumPing);
    sumTry = 0;
    const old = sum;
    sum = null;
    try { old?.close(); } catch {}
  }
  function summary() {
    if (sum || !root?.isConnected) return;
    clearTimeout(sumRetry);
    const s = sum = new WebSocket(wsUrl("/chat/ws?summary=true"));
    s.onmessage = e => {
      if (sum !== s) return;
      let p;
      try { p = JSON.parse(e.data); } catch { return; }
      sumTry = 0;
      if (p.type !== "inbox" || typeof p.revision !== "string") return;
      const r = p.revision.split(":", 2).join(":");
      if (r !== revision) { revision = r; loadList(); }
    };
    s.onclose = () => {
      if (sum !== s) return;
      clearInterval(sumPing);
      sum = null;
      sumRetry = setTimeout(summary, Math.min(60000, 3000 * 2 ** sumTry++));
    };
    sumPing = setInterval(() => { if (s.readyState === 1) s.send('{"type":"ping"}'); }, 18000);
  }

  // the network is back: no need to sit out the wait
  addEventListener("online", () => {
    if (!root?.isConnected) return;
    summary();
    if (!convs) loadList();
    if (cid && ws?.readyState !== 1) { refresh(); socket(); }
  });

  // ---- on and off with the address
  let was = null, writing = null;
  // a "message me" link: /messenger?user=<name or id> opens the conversation with them
  async function write(user) {
    try {
      const c = await call("POST", "/chat/conversations", { user_id: user });
      if (writing === user && root?.isConnected && ID.test(c?.id)) history.replaceState(history.state, "", "/messenger/" + c.id);
    } catch (e) {
      if (writing !== user || cid) return;
      ui.empty.firstChild.textContent = T("не получилось начать беседу", "couldn't start the conversation");
      ui.empty.lastChild.textContent = e.message;
    }
  }
  function sync() {
    const h = here();
    if (!document.body || !document.head) return;
    document.documentElement.classList.toggle("stx-on", !!h);
    if (!h) {
      writing = null;
      if (root?.isConnected) {
        leave();
        root.remove();
        closeSummary();
      }
      // the next one to come in may be somebody else
      if (me && /^\/(login|signup|banned)\b/.test(location.pathname)) forget();
      return;
    }
    if (!root) build();
    if (!css.isConnected) document.head.append(css);
    if (!root.isConnected) {
      document.body.append(root);
      paint(true);
      // the socket first: the app knows who you are once there is one
      summary();
      meReady = loadMe();
      loadList();
      was = undefined;
    }
    if (h.id !== was) { was = h.id; open(h.id); }
    const user = h.id ? null : new URLSearchParams(location.search).get("user");
    if (user !== writing) { writing = user; if (user && /^[\w.-]{1,64}$/.test(user)) write(user); }
  }
  // the site moves around without reloading, so we look at the address after every move
  for (const k of ["pushState", "replaceState"]) {
    const f = history[k];
    history[k] = function (...a) { const r = f.apply(this, a); queueMicrotask(sync); return r; };
  }
  addEventListener("popstate", () => queueMicrotask(sync));
  addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (pop) closePop(true); else if (ui.sheet) closeSheet(); else if (root?.isConnected && !ui.find.hidden) unseek();
  });
  // the engine's own search only sees what's on the page, ours sees the whole conversation
  addEventListener("keydown", e => {
    if (e.code !== "KeyF" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || !root?.isConnected || !cid || document.body.inert) return;
    e.preventDefault();
    seek();
  });
  // back to ours from the site's chat
  st.chatBack = () => { localStorage.removeItem(SITE); sync(); st.rf?.sync(); };
  st.chatSync = sync;
  const begin = () => {
    sync();
    setInterval(() => {
      if (!root?.isConnected || document.visibilityState !== "visible") return;
      loadList();
      // the site didn't know you at first? then everything looked like theirs
      if (!me) loadMe().then(() => { if (me && cid && loadedOnce) draw(false); });
    }, 45000);
    setInterval(() => { if (root?.isConnected && !document.hidden) paint(); }, 1000);
  };
  if (document.body) begin(); else addEventListener("DOMContentLoaded", begin, { once: true });
})();
