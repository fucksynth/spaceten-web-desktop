// the chats, dressed up a bit like discord: a calm list on the left, your messages on the right and theirs on the left,
// messages in a row from one person stick together, buttons show up when you point at a message, and things move smoothly.
// only looks change. nothing is added inside the site's own messages, just data attributes and css, so its updates never trip over us
(() => {
  if (window !== top || !/^https?:\/\/[^/]+$/.test(location.origin)) return;
  const css = document.createElement("style");
  css.textContent = `
main.stc{--stc-r:16px;--stc-ease:cubic-bezier(.2,.8,.2,1);
  --stc-side:color-mix(in srgb,var(--stc-t) 4%,var(--stc-b));--stc-hover:color-mix(in srgb,var(--stc-t) 8%,var(--stc-b));
  --stc-sel:color-mix(in srgb,var(--stc-t) 13%,var(--stc-b));--stc-line:color-mix(in srgb,var(--stc-t) 11%,var(--stc-b));
  --stc-muted:color-mix(in srgb,var(--stc-t) 58%,var(--stc-b));--stc-their:color-mix(in srgb,var(--stc-t) 9%,var(--stc-b));
  --stc-mine:color-mix(in srgb,var(--stc-a) 30%,var(--stc-b));--stc-input:color-mix(in srgb,var(--stc-t) 7%,var(--stc-b))}
main.stc .im-main{background:var(--stc-b)!important;border:1px solid var(--stc-line)!important;border-radius:12px!important;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.25)}
main.stc aside.left{background:var(--stc-side)!important;border:0!important;border-right:1px solid var(--stc-line)!important}
main.stc .own-details{border:0!important;background:none!important}
main.stc .own-status-text{border-radius:8px!important;border:1px solid var(--stc-line)!important;background:var(--stc-input)!important;transition:background .15s}
main.stc .own-status-text:hover{background:var(--stc-hover)!important}
main.stc .tabpanel menu{display:flex;gap:4px;padding:0 8px!important;border:0!important;background:none!important}
main.stc .tabpanel menu button{border:0!important;border-radius:8px!important;background:none!important;color:var(--stc-muted)!important;transition:background .15s,color .15s}
main.stc .tabpanel menu button:hover{background:var(--stc-hover)!important;color:var(--stc-t)!important}
main.stc .tabpanel menu button.active{background:var(--stc-sel)!important;color:var(--stc-t)!important}
main.stc .tabpanel .content{border:0!important;background:none!important;padding:6px 0!important}
main.stc .chat-item{position:relative;display:flex!important;align-items:center;gap:10px;margin:1px 8px!important;padding:6px 8px!important;border:0!important;border-radius:8px!important;background:transparent!important;transition:background .15s var(--stc-ease),transform .15s var(--stc-ease)}
main.stc .chat-item:hover{background:var(--stc-hover)!important}
main.stc .chat-item.active{background:var(--stc-sel)!important}
main.stc .chat-item:active{transform:scale(.985)}
main.stc .chat-item .profile-pic,main.stc .chat-header .profile-pic{flex:none;border:0!important;background:none!important;padding:0!important;box-shadow:none!important}
main.stc .chat-item .profile-pic img{width:36px!important;height:36px!important;border-radius:50%!important;object-fit:cover;border:0!important}
main.stc .chat-item .st-avatar-placeholder,main.stc .chat-header .st-avatar-placeholder{display:block!important;border:0!important;border-radius:50%!important;background:var(--stc-sel)!important;font-size:0!important;line-height:0!important}
main.stc .chat-item .st-avatar-placeholder{width:36px!important;height:36px!important}
main.stc .chat-header .st-avatar-placeholder{width:30px!important;height:30px!important}
main.stc .chat-item .chat-display-name{font-weight:600}
main.stc .chat-item .chat-status{margin:1px 0 0!important;color:var(--stc-muted)!important;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
main.stc .chat-item .from-count{display:none}
main.stc .chat-item .chat-arrow{display:none!important}
main.stc .chat-item .unread-badge{border-radius:99px!important;background:#f23f43!important;color:#fff!important;border:0!important;min-width:18px;text-align:center;font-weight:700}
main.stc section.right{background:var(--stc-b)!important;border:0!important}
main.stc .chat-header{display:flex!important;align-items:center;gap:10px;min-height:50px;padding:6px 14px!important;background:var(--stc-b)!important;border:0!important;border-bottom:1px solid var(--stc-line)!important;box-shadow:0 1px 3px rgba(0,0,0,.18)}
main.stc .chat-header .profile-pic img{width:30px!important;height:30px!important;border-radius:50%!important;object-fit:cover;border:0!important}
main.stc .chat-header .chat-display-name{font-weight:700;color:var(--stc-t)!important}
main.stc .chat-header-status{color:var(--stc-muted)!important;font-size:12px;margin:0!important}
main.stc .stc-back{flex:none;margin-left:6px;padding:5px 12px;border:0;border-radius:99px;background:var(--stc-a);color:#fff;font-weight:600;cursor:pointer;transition:transform .15s var(--stc-ease),filter .15s}
main.stc .stc-back:hover{filter:brightness(1.1)}
main.stc .stc-back:active{transform:scale(.96)}
main.stc .empty-view .stc-back{display:block;margin:12px auto 0}
main.stc .messenger-icon-button{border-radius:8px!important;transition:background .15s}
main.stc .messenger-icon-button:hover{background:var(--stc-hover)!important}
main.stc .chat-timeline,main.stc .msgs-area{background:var(--stc-b)!important;border:0!important}
main.stc .msgs-area{padding:10px 16px 6px!important;scrollbar-width:thin;scrollbar-color:var(--stc-sel) transparent}
main.stc .msgs-area[data-stc-fresh]{animation:stc-fade .2s var(--stc-ease)}
main.stc article.msg-box{position:relative;display:flex!important;width:100%!important;max-width:none!important;box-sizing:border-box;flex-direction:column;align-items:flex-start;margin:1px 0!important;padding:0 0 0 44px!important;background:none!important;border:0!important}
main.stc article.msg-box.self{align-items:flex-end;padding:0 0 0 0!important}
main.stc article.msg-box[data-stc~=start]{margin-top:14px!important}
main.stc article.msg-box[data-stc~=start]:not(.self)::before{content:"";position:absolute;left:0;top:20px;width:34px;height:34px;border-radius:50%;background:var(--stc-av,none) center/cover,var(--stc-sel)}
main.stc article.msg-box[data-stc~=start]:not(.self)::after{content:var(--stc-name);order:-1;margin:0 0 3px 4px;font-weight:700;font-size:13px;color:var(--stc-t)}
main.stc .message-wrap{display:flex!important;align-items:center;gap:6px;width:max-content!important;max-width:min(72%,620px)!important;margin:0!important;padding:0!important;background:none!important;border:0!important}
main.stc .msg-box.self .message-wrap{flex-direction:row-reverse}
main.stc .bubble{position:relative;margin:0!important;padding:7px 12px!important;max-width:100%;border:0!important;border-radius:var(--stc-r)!important;background:var(--stc-their)!important;color:var(--stc-t)!important;box-shadow:none!important;line-height:1.4;overflow-wrap:break-word!important;word-break:normal;min-width:2.4em;transition:background .2s,border-radius .2s}
main.stc .bubble::before,main.stc .bubble::after{display:none!important}
main.stc .msg-box.self .bubble{background:var(--stc-mine)!important}
main.stc .bubble-text{overflow-wrap:break-word!important;word-break:normal!important}
main.stc .msg-box:not(.self):not([data-stc~=start]) .bubble{border-top-left-radius:5px!important}
main.stc .msg-box:not(.self):not([data-stc~=end]) .bubble{border-bottom-left-radius:5px!important}
main.stc .msg-box.self:not([data-stc~=start]) .bubble{border-top-right-radius:5px!important}
main.stc .msg-box.self:not([data-stc~=end]) .bubble{border-bottom-right-radius:5px!important}
main.stc .bubble.has-chat-media{padding:4px!important}
main.stc .bubble .chat-media img{border-radius:12px!important;border:0!important}
main.stc .msg-box .bubble.st-sticker,main.stc .msg-box.self .bubble.st-sticker{background:none!important;padding:0!important;border-radius:0!important}
main.stc .bubble .chat-media,main.stc .bubble .chat-media a{max-width:100%}
main.stc .bubble .chat-media img{max-width:100%!important;height:auto}
main.stc .bubble a{color:var(--stc-a)!important}
main.stc .msg-action-btn{width:28px!important;height:28px!important;padding:5px!important;border:0!important;border-radius:50%!important;background:var(--stc-hover)!important;box-shadow:none!important;opacity:0;transition:opacity .15s var(--stc-ease),transform .15s var(--stc-ease),background .15s}
main.stc .msg-action-btn:hover{background:var(--stc-sel)!important}
main.stc .msg-action-btn:active{transform:scale(.9)}
main.stc .msg-box:hover .msg-action-btn,main.stc .msg-box:focus-within .msg-action-btn{opacity:1}
main.stc .msg-time{margin:3px 6px 0!important;color:var(--stc-muted)!important;font-size:11px!important;line-height:1.2}
main.stc .msg-box:not([data-stc~=end]) .msg-time{position:absolute;top:50%;right:0;max-width:24%;margin:0!important;text-align:right;transform:translateY(-50%);opacity:0}
main.stc .msg-box.self:not([data-stc~=end]) .msg-time{right:auto;left:0;text-align:left}
main.stc .msg-box:not([data-stc~=end]):is(:hover,:focus-within) .msg-time{opacity:1;transition:opacity .15s}
main.stc .msg-status{color:var(--stc-muted)!important}
main.stc .msg-reactions{margin-top:3px!important}
main.stc .reaction-pill{border-radius:99px!important;border:1px solid var(--stc-line)!important;background:var(--stc-input)!important;padding:1px 7px!important;transition:transform .12s,background .15s}
main.stc .reaction-pill:hover{background:var(--stc-hover)!important}
main.stc .reaction-pill:active{transform:scale(.94)}
main.stc .msg-box[data-stc-new] .message-wrap{animation:stc-in .22s var(--stc-ease)}
main.stc .msg-box.self[data-stc-new] .message-wrap{animation-name:stc-in-me}
main.stc form.new-message{display:flex!important;align-items:flex-end;gap:2px;margin:6px 16px 4px!important;padding:5px 6px!important;border:1px solid transparent!important;border-radius:12px!important;background:var(--stc-input)!important;box-shadow:none!important;transition:border-color .2s,box-shadow .2s}
main.stc form.new-message:focus-within{border-color:color-mix(in srgb,var(--stc-a) 45%,transparent)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--stc-a) 14%,transparent)!important}
main.stc form.new-message textarea{flex:1;min-width:0;height:auto;min-height:38px;max-height:180px;field-sizing:content;padding:7px 8px!important;border:0!important;outline:0!important;background:transparent!important;color:var(--stc-t)!important;box-shadow:none!important;resize:none}
main.stc form.new-message .attach-btn,main.stc form.new-message .send-btn{flex:none;width:34px!important;height:34px!important;padding:6px!important;border:0!important;border-radius:50%!important;background:transparent!important;box-shadow:none!important;color:var(--stc-muted)!important;transition:background .15s,color .15s,transform .15s var(--stc-ease)}
main.stc form.new-message .attach-btn:hover,main.stc form.new-message .send-btn:hover{background:var(--stc-hover)!important;color:var(--stc-t)!important}
main.stc form.new-message .send-btn{color:var(--stc-a)!important}
main.stc form.new-message .send-btn:active,main.stc form.new-message .attach-btn:active{transform:scale(.9)}
main.stc form.new-message svg{width:20px!important;height:20px!important}
main.stc .chat-draft-count{padding:0 18px 4px!important;opacity:.55;transition:opacity .2s}
main.stc .stk{margin:6px 16px 0!important;border:1px solid var(--stc-line)!important;border-radius:12px!important;background:var(--stc-side)!important;animation:stc-pop .2s var(--stc-ease);transform-origin:bottom left}
main.stc .reply-compose,main.stc .media-preview-strip,main.stc .chat-latest-button{animation:stc-show .16s ease-out}
main.stc .connection-status-container{border:0!important;background:none!important}
main.stc .messenger-dialog[open] .messenger-dialog-surface{animation:stc-pop .18s var(--stc-ease)}
@keyframes stc-in{from{opacity:0;transform:translate(-8px,6px)}}
@keyframes stc-in-me{from{opacity:0;transform:translate(8px,6px)}}
@keyframes stc-show{from{opacity:0}}
@keyframes stc-fade{from{opacity:0;transform:translateY(4px)}}
@keyframes stc-pop{from{opacity:0;transform:scale(.97) translateY(6px)}}
@media (prefers-reduced-motion:reduce){main.stc :not(.chat-history-spinner *){animation:none!important;transition:none!important}}
`;

  // colors come from the page itself, so a theme of the app (or the site's own look) carries over
  const rgb = c => /^rgba?\(/.test(c) && !/,\s*0\)$/.test(c) ? c : null;
  function paint(m) {
    let bg = null;
    for (let e = m; e && !bg; e = e.parentElement) bg = rgb(getComputedStyle(e).backgroundColor);
    bg ||= rgb(getComputedStyle(document.body).backgroundColor) || "rgb(30,31,34)";
    // only from parts our own rules don't color, so the look never has to come off to read it
    const t = getComputedStyle(m.querySelector(".chat-item .chat-display-name, .chat-header-name") || m).color || "rgb(220,221,222)";
    // the accent: the site's link color, unless it's just white or grey, then a calm blue like discord's
    let a = getComputedStyle(m.querySelector("a:not(.chat-header a)") || m).color || "";
    const n = (a.match(/\d+/g) || []).slice(0, 3).map(Number);
    if (n.length < 3 || Math.max(...n) - Math.min(...n) < 40) a = "rgb(88,101,242)";
    const want = [bg, t, a].join("|");
    if (m.dataset.stcColors === want) return;
    m.dataset.stcColors = want;
    m.style.setProperty("--stc-b", bg);
    m.style.setProperty("--stc-t", t);
    m.style.setProperty("--stc-a", a);
  }

  // a way back to our own chat: in the header, or on the empty page while no chat is open
  function back(m) {
    const at = window.__st?.chatBack && (m.querySelector(".chat-header") || m.querySelector("section.right .empty-view"));
    if (!at) return;
    let b = at.querySelector(".stc-back");
    if (!b) {
      b = document.createElement("button");
      b.type = "button";
      b.className = "stc-back";
      b.onclick = () => window.__st.chatBack();
      at.append(b);
    }
    const text = window.__sttr === "en" ? "new chat" : "новый чат";
    if (b.textContent !== text) b.textContent = text;
  }

  // the site's chat when it's really the one on screen. while ours is up, the site's keeps living under it
  const here = () => location.pathname.startsWith("/messenger") && !document.documentElement.classList.contains("stx-on") ? document.querySelector("main.legacy-messenger") : null;
  // the open chat's box (the site makes a new one for every chat), whether its messages are still to come, and the time of the newest one
  let area = null, first = true, newest = 0;
  function tick() {
    const m = here();
    if (!m) { area = null; return; }
    if (!css.isConnected) document.head.append(css);
    if (!m.dataset.stcColors) paint(m);
    if (!m.classList.contains("stc")) m.classList.add("stc");
    back(m);
    // whose chat: their face and name go next to their messages
    const head = m.querySelector(".chat-header");
    if (head) {
      // no picture is an answer too, or the last person's face would stay
      const av = head.querySelector(".profile-pic img")?.src || "", name = (head.querySelector(".chat-display-name")?.textContent || "").trim().replace(/\s+/g, " ");
      if (m.dataset.stcAv !== av) {
        m.dataset.stcAv = av;
        if (av) m.style.setProperty("--stc-av", `url("${av.replace(/["\\\n]/g, "")}")`); else m.style.removeProperty("--stc-av");
      }
      if (m.dataset.stcName !== name) {
        m.dataset.stcName = name;
        m.style.setProperty("--stc-name", JSON.stringify(name));
      }
    }
    const now = m.querySelector(".msgs-area");
    if (now !== area) {
      area = now;
      first = true;
      newest = 0;
    }
    if (!area) return;
    // groups: the same person, no more than 7 minutes between messages
    const list = [...area.querySelectorAll("article.msg-box")].map(box => ({
      box, me: box.classList.contains("self"), t: Date.parse(box.querySelector(".msg-time time")?.getAttribute("datetime") || "") || 0,
    }));
    const apart = (a, b) => !a || !b || a.me !== b.me || b.t - a.t > 7 * 60e3;
    let top = newest;
    list.forEach((a, i) => {
      const mark = [apart(list[i - 1], a) && "start", apart(a, list[i + 1]) && "end"].filter(Boolean).join(" ");
      if (a.box.getAttribute("data-stc") !== mark) a.box.setAttribute("data-stc", mark);
      // only what was just written slides in, not the older ones you scrolled up to or came back to from a search
      if (!first && a.t > newest) {
        a.box.setAttribute("data-stc-new", "");
        setTimeout(() => a.box.removeAttribute("data-stc-new"), 400);
      }
      top = Math.max(top, a.t);
    });
    newest = top;
    if (first && list.length) {
      const box = area;
      box.setAttribute("data-stc-fresh", "");
      setTimeout(() => box.removeAttribute("data-stc-fresh"), 400);
    }
    // an empty chat is loaded as well, the very first message may slide in
    if (list.length || area.querySelector(".empty-view")) first = false;
  }
  // quick enough that a new message gets its place before you notice
  const watch = new MutationObserver(() => { if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; tick(); }); } });
  let pending = false;
  const start = () => {
    tick();
    watch.observe(document.body, { childList: true, subtree: true });
    // a theme or the language can change with the chat open, and the page itself doesn't move then
    setInterval(() => {
      const m = document.visibilityState === "visible" && here();
      if (m?.classList?.contains("stc")) { paint(m); back(m); }
    }, 1000);
  };
  if (document.body) start(); else addEventListener("DOMContentLoaded", start, { once: true });
})();
