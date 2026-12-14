// stickers in the chat. a button next to the paperclip opens a panel right above the message box: packs, recent ones, one click sends.
// the packs live in the app's folder, so every account has the same ones. to the site a sticker is just a message with one picture,
// so people without the app see a small picture. here a small lone picture loses its bubble and looks like a sticker
(() => {
  const st = window.__st;
  if (!st || !st.say) return;
  const T = (ru, en) => window.__sttr === "en" ? en : ru;
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  // stickers are made this small when you add them, and anything up to this size in a chat counts as one
  const SIDE = 256, LOOKS = 320;

  // ---- talking to the app
  let n = 0;
  const waiting = new Map();
  st.stickers = {
    got(ok, data, k) {
      const w = waiting.get(k);
      waiting.delete(k);
      // the list comes back bare, or with an import inside; lookups and views carry something else
      if (ok && Array.isArray(data)) packs = data;
      else if (ok && Array.isArray(data?.list)) packs = data.list;
      w?.[ok ? 0 : 1](ok ? data : Error(String(data)));
      draw();
    },
  };
  const ask = (what, more = {}) => new Promise((yes, no) => {
    const k = ++n;
    waiting.set(k, [yes, no]);
    st.say({ t: "stickers", do: what, n: k, ...more });
    // sharing and importing talk to a server and move pictures, give them time
    setTimeout(() => { if (waiting.delete(k)) no(Error("timeout")); }, ["share", "import"].includes(what) ? 120000 : 20000);
  });
  // for the chat: which pictures are stickers, a whole shared pack, and taking one in
  st.stickers.lookup = ids => ask("lookup", { ids });
  st.stickers.view = (id, few) => ask("view", few ? { id, few } : { id });
  st.stickers.take = async code => {
    const r = await ask("import", { code });
    if (r?.pack) { tab = r.pack; localStorage.setItem("spaceten-sticker-tab", JSON.stringify(tab)); draw(); }
    return r;
  };
  let packs = null;

  // ---- pictures
  // any picture, made into a png no bigger than SIDE, keeping the transparent parts
  async function shrink(blob) {
    const img = await createImageBitmap(blob);
    const k = Math.min(1, SIDE / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    [c.width, c.height] = [Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k))];
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    img.close?.();
    const png = await new Promise(r => c.toBlob(r, "image/png"));
    const b = new Uint8Array(await png.arrayBuffer());
    let s = "";
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  // one picture into the pack you looked at last, or the first one. a fresh "my stickers" only when there are none yet
  async function save(blob) {
    if (packs === null) await ask("list");
    const target = (packs || []).find(p => p.id === tab)?.id ?? packs?.[0]?.id ?? null;
    return add([new File([blob], "s.png", { type: blob.type || "image/png" })], target, T("мои стикеры", "my stickers"));
  }
  st.stickers.save = save;

  async function add(files, pack, name) {
    const list = [];
    for (const f of files) {
      if (!/^image\//.test(f.type) || f.size > 20 << 20) continue;
      try { list.push(await shrink(f)); } catch {}
    }
    if (!list.length) throw Error(T("тут нет картинок", "no pictures here"));
    // a few at a time, one huge message would be slow to pass along
    let last;
    for (let i = 0; i < list.length; i += 8) last = await ask("add", { pack: pack ?? null, name, files: list.slice(i, i + 8) });
    return last;
  }

  // ---- sending
  // the site lets a page show pictures from anywhere but fetch only from itself, so the file comes through a picture and a canvas.
  // our address allows the site to read it back, and the png goes through without a change
  const blobOf = url => new Promise((yes, no) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const c = document.createElement("canvas");
      [c.width, c.height] = [img.naturalWidth, img.naturalHeight];
      c.getContext("2d").drawImage(img, 0, 0);
      c.toBlob(b => b ? yes(b) : no(Error("canvas")), "image/png");
    };
    img.onerror = () => no(Error(T("картинка стикера пропала", "the sticker picture is gone")));
    img.src = url;
  });
  const chat = () => location.pathname.match(/^\/messenger\/([\w-]{8,64})/)?.[1];
  async function send(item) {
    const id = chat(), me = await st.account?.();
    if (!id || !me) return;
    // the same picture goes up once per account, after that it's just its id
    const key = "spaceten-sticker:" + me + ":" + item.url;
    let media = read(key), fresh = false;
    if (!media) {
      const blob = await blobOf(item.url);
      media = await st.upload(new File([blob], item.file.replace(/\.\w+$/, ".png"), { type: "image/png" }));
      localStorage.setItem(key, JSON.stringify(media));
      fresh = true;
    }
    const post = m => fetch("/api/v1/chat/conversations/" + id + "/messages", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-SpaceTen-Request": "1" },
      body: JSON.stringify({ client_id: crypto.randomUUID(), body: "", reply_to: null, media: [m] }),
    });
    let r = await post(media);
    // the old picture is gone on the server? send it up again, once
    if (!r.ok && !fresh && r.status >= 400 && r.status < 500 && r.status !== 429) {
      localStorage.removeItem(key);
      const blob = await blobOf(item.url);
      media = await st.upload(new File([blob], item.file.replace(/\.\w+$/, ".png"), { type: "image/png" }));
      localStorage.setItem(key, JSON.stringify(media));
      r = await post(media);
    }
    if (!r.ok) throw Error(r.status === 429 ? T("слишком часто, подожди немного", "too fast, wait a bit") : String(r.status));
    // a shared pack: tell the server which picture this sticker became, so the other side can tell what it is
    const from = (packs || []).find(p => p.shared && p.items.some(i => i.url === item.url));
    if (from) st.say({ t: "stickers", do: "sent", pack: from.id, file: item.file, media });
    const recent = (read("spaceten-sticker-recent") || []).filter(u => u !== item.url);
    recent.unshift(item.url);
    localStorage.setItem("spaceten-sticker-recent", JSON.stringify(recent.slice(0, 24)));
  }

  // ---- the panel
  // our own chat's message box first, the site's when you switched back to it
  const compose = () => document.querySelector("#stx .stx-compose") || document.querySelector(".st-legacy-chat form.new-message");
  let open = false, tab = read("spaceten-sticker-tab") || "recent", edit = false, note = "";
  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids.flat().filter(k => k != null));
    return e;
  };
  const css = el("style", { textContent: `
.stk-btn svg{width:22px;height:22px}
.stk{margin:0 0 6px;padding:5px 6px;border:1px solid rgba(128,128,128,.35);border-radius:10px;background:rgba(128,128,128,.08);font-size:12px}
.stk-tabs{display:flex;gap:3px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}
.stk-tabs button{flex:none;border:1px solid transparent;border-radius:99px;padding:1px 8px;font-size:11px!important;background:none;color:inherit;cursor:pointer;font:inherit;opacity:.75}
.stk-tabs button:hover{opacity:1;background:rgba(128,128,128,.14)}
.stk-tabs button.on{opacity:1;background:rgba(128,128,128,.22);border-color:rgba(128,128,128,.4);font-weight:bold}
.stk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(50px,1fr));gap:3px;max-height:110px;overflow-y:auto;scrollbar-width:thin}
.stk-grid button{position:relative;aspect-ratio:1;border:0;border-radius:7px;background:none;padding:3px;cursor:pointer;transition:transform .12s,background .12s}
.stk-grid button:hover{background:rgba(128,128,128,.16);transform:scale(1.06)}
.stk-grid img{width:100%;height:100%;object-fit:contain;pointer-events:none}
.stk-grid i{position:absolute;top:0;right:0;width:15px;height:15px;border-radius:50%;background:#c33;color:#fff;font:bold 11px/15px sans-serif;font-style:normal;text-align:center}
.stk-empty{grid-column:1/-1;padding:8px 6px;text-align:center;opacity:.7;line-height:1.5}
.stk-bar{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-top:4px}
.stk-bar:empty{display:none}
.stk-bar button{border:1px solid rgba(128,128,128,.4);border-radius:6px;padding:1px 7px;font-size:11px!important;background:rgba(128,128,128,.1);color:inherit;cursor:pointer;font:inherit}
.stk-bar button:hover{background:rgba(128,128,128,.22)}
.stk-bar input[type=text]{border:1px solid rgba(128,128,128,.4);border-radius:6px;padding:1px 6px;font-size:11px!important;background:transparent;color:inherit;font:inherit;width:150px}
.stk-bar small{opacity:.75}
.stk-bar .stk-err{color:#e55}
.bubble.st-sticker{background:none!important;border-color:transparent!important;box-shadow:none!important;padding:0!important}
.bubble.st-sticker::before,.bubble.st-sticker::after{display:none!important}
.bubble.st-sticker .chat-media,.bubble.st-sticker .chat-media a{display:block!important;width:auto!important;height:auto!important;min-height:0!important;aspect-ratio:auto!important;background:none!important;border:0!important;box-shadow:none!important;padding:0!important}
.bubble.st-sticker img{max-width:160px!important;max-height:160px!important;width:auto!important;height:auto!important;background:none!important;border:0!important}
.stk-save{position:absolute;top:6px;left:6px;z-index:2;display:none;border:0;border-radius:99px;padding:2px 8px;background:rgba(0,0,0,.65);color:#fff;font:bold 11px sans-serif;cursor:pointer}
.chat-media{position:relative}
.chat-media:hover .stk-save{display:block}
` });

  const face = () => {
    const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.innerHTML = '<path d="M14 3H8a5 5 0 0 0-5 5v8a5 5 0 0 0 5 5h5l8-8V8a5 5 0 0 0-5-5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M13 21v-4a4 4 0 0 1 4-4h4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="9" cy="10" r="1.2" fill="currentColor"/><circle cx="14" cy="10" r="1.2" fill="currentColor"/><path d="M8.5 14.2c1.4 1.2 3.4 1.2 4.6.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>';
    return s;
  };

  const say = (t, bad) => { note = t ? [t, bad] : ""; draw(); };
  const pick = (dir, then) => {
    const f = el("input", { type: "file", multiple: true, accept: "image/png,image/webp,image/jpeg,image/gif" });
    if (dir) f.webkitdirectory = true;
    f.onchange = () => then([...f.files]);
    f.click();
  };
  const all = () => (packs || []).flatMap(p => p.items);

  function grid(box) {
    const g = el("div", { className: "stk-grid" });
    let items;
    if (tab === "recent") {
      const have = new Map(all().map(i => [i.url, i]));
      items = (read("spaceten-sticker-recent") || []).map(u => have.get(u)).filter(Boolean);
    } else items = (packs || []).find(p => p.id === tab)?.items || [];
    for (const it of items) {
      const b = el("button", { type: "button", title: edit ? T("убрать из пака", "remove from the pack") : T("отправить", "send") }, el("img", { src: it.url, alt: "", loading: "lazy" }), edit && tab !== "recent" ? el("i", { textContent: "×" }) : null);
      b.onclick = async () => {
        if (edit && tab !== "recent") {
          await ask("remove", { pack: tab, file: it.file }).catch(e => say(e.message, true));
          return;
        }
        b.disabled = true;
        say(T("отправляю…", "sending…"));
        try {
          await send(it);
          say("");
          box.closest("form")?.parentElement?.querySelector("textarea")?.focus();
        } catch (e) { say(T("не отправилось: ", "didn't send: ") + e.message, true); }
        b.disabled = false;
      };
      g.append(b);
    }
    if (!items.length) g.append(el("div", { className: "stk-empty", textContent: tab === "recent"
      ? (all().length ? T("тут будут стикеры, которые ты отправлял", "stickers you sent will show up here") : T("стикеров пока нет. создай пак кнопкой «+ пак» и добавь туда картинки, или наведи на картинку в чате и нажми «в стикеры»", "no stickers yet. make a pack with \"+ pack\" and add pictures, or hover a picture in the chat and hit \"to stickers\""))
      : T("пак пустой. добавь картинки или целую папку — они станут стикерами 256×256", "the pack is empty. add pictures or a whole folder, they become 256×256 stickers") }));
    return g;
  }

  function bar() {
    const b = el("div", { className: "stk-bar" });
    const pack = (packs || []).find(p => p.id === tab);
    const busy = async (f) => { try { await f(); say(""); } catch (e) { say(e.message, true); } };
    if (pack) {
      const btn = (t, f) => { const x = el("button", { type: "button", textContent: t }); x.onclick = f; return x; };
      b.append(
        btn(T("+ картинки", "+ pictures"), () => pick(false, fs => { say(T("добавляю…", "adding…")); busy(() => add(fs, pack.id)); })),
        btn(T("+ папка", "+ folder"), () => pick(true, fs => { say(T("добавляю…", "adding…")); busy(() => add(fs, pack.id)); })),
        btn(edit ? T("готово", "done") : T("править", "edit"), () => { edit = !edit; draw(); }),
      );
      // sharing: one button puts the pack up and copies the link, after that it just copies it
      const copy = link => { navigator.clipboard?.writeText(link).catch(() => {}); say(T("ссылка на набор скопирована — кидай в чат", "pack link copied, drop it in a chat")); };
      if (pack.shared) b.append(btn(T("🔗 ссылка", "🔗 link"), () => copy(pack.link)));
      else b.append(btn(T("поделиться", "share"), () => { say(T("выгружаю набор…", "uploading the pack…")); busy(async () => { const l = await ask("share", { pack: pack.id }); const p = l.find(x => x.id === pack.id); if (p?.link) copy(p.link); }); }));
      if (edit) {
        const name = el("input", { type: "text", value: pack.name, maxLength: 40, ariaLabel: T("название пака", "pack name") });
        name.onchange = () => busy(() => ask("rename", { pack: pack.id, name: name.value }));
        const del = btn(T("удалить пак", "delete pack"), () => {
          if (del.dataset.sure) return busy(async () => { await ask("drop", { pack: pack.id }); tab = "recent"; edit = false; });
          del.dataset.sure = "1";
          del.textContent = T("точно удалить?", "really delete?");
        });
        b.append(name, btn("←", () => busy(() => ask("move", { pack: pack.id, by: -1 }))), btn("→", () => busy(() => ask("move", { pack: pack.id, by: 1 }))), del);
        if (pack.shared && pack.mine) {
          const off = btn(T("закрыть доступ", "stop sharing"), () => {
            if (off.dataset.sure) return busy(() => ask("unshare", { pack: pack.id }));
            off.dataset.sure = "1";
            off.textContent = T("ссылка перестанет работать. точно?", "the link will stop working. sure?");
          });
          b.append(off);
        }
      }
    }
    // a pack from somebody's link
    if (adding) {
      const link = el("input", { type: "text", placeholder: T("ссылка на набор", "pack link"), spellcheck: false });
      const go = el("button", { type: "button", textContent: T("добавить", "add") });
      const take = () => { const c = link.value.trim(); if (!c) return; say(T("скачиваю набор…", "downloading the pack…")); busy(async () => { await st.stickers.take(c); adding = false; }); };
      go.onclick = take;
      link.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); take(); } };
      const pics = el("button", { type: "button", textContent: T("или из картинок", "or from pictures") });
      pics.onclick = () => { adding = false; newPack(); };
      b.append(link, go, pics);
      setTimeout(() => link.focus());
    }
    if (note) b.append(el("small", { className: note[1] ? "stk-err" : "", textContent: note[0] }));
    return b;
  }

  let adding = false;
  const newPack = () => pick(false, async fs => {
    say(T("делаю пак…", "making the pack…"));
    try {
      const name = (fs[0]?.webkitRelativePath?.split("/")[0]) || T("мой пак", "my pack");
      const list = await add(fs, null, name);
      tab = list.at(-1)?.id ?? tab;
      localStorage.setItem("spaceten-sticker-tab", JSON.stringify(tab));
      say("");
    } catch (e) { say(e.message, true); }
  });

  function panel(form) {
    const box = el("div", { className: "stk" });
    const tabs = el("div", { className: "stk-tabs" });
    const t = (id, name) => {
      const b = el("button", { type: "button", className: tab === id ? "on" : "", textContent: name });
      b.onclick = () => { tab = id; edit = false; note = ""; localStorage.setItem("spaceten-sticker-tab", JSON.stringify(id)); draw(); };
      return b;
    };
    tabs.append(t("recent", T("🕘 недавние", "🕘 recent")), ...(packs || []).map(p => t(p.id, (p.shared ? "🔗 " : "") + p.name)));
    const plus = el("button", { type: "button", textContent: T("+ пак", "+ pack"), title: T("новый пак: по ссылке или из картинок", "a new pack: from a link or from pictures") });
    plus.onclick = () => { adding = !adding; draw(); };
    tabs.append(plus);
    box.append(tabs, grid(box), bar());
    return box;
  }

  function draw() {
    const form = compose();
    if (!form) return;
    form.parentElement.querySelector(":scope > .stk")?.remove();
    if (!open) return;
    if (packs === null) { ask("list").catch(() => {}); return; }
    if (tab !== "recent" && !packs.some(p => p.id === tab)) tab = "recent";
    form.before(panel(form));
  }

  // ---- the button, and stickers in the chat
  // a photo is a photo, even a small one. a sticker has see-through parts, or it's one we sent from a pack
  const sent = () => new Set(Object.keys(localStorage).filter(k => k.startsWith("spaceten-sticker:")).map(k => read(k)).filter(v => typeof v === "string"));
  function clear(img) {
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 24;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(img, 0, 0, 24, 24);
      const d = x.getImageData(0, 0, 24, 24).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 200) return true;
    } catch {}
    return false;
  }
  function tick() {
    if (!chat()) { open = false; return; }
    if (!css.isConnected) document.head.append(css);
    const form = compose();
    if (form && !form.querySelector(".stk-btn")) {
      const b = el("button", { type: "button", className: "attach-btn stk-btn", title: T("стикеры", "stickers"), ariaLabel: T("стикеры", "stickers") }, face());
      b.onclick = () => { open = !open; note = ""; edit = false; draw(); };
      const clip = form.querySelector(".attach-btn");
      if (clip) clip.after(b); else form.prepend(b);
      if (open) draw();
    }
    for (const m of document.querySelectorAll(".st-legacy-chat .bubble.has-chat-media:not([data-stk])")) {
      const img = m.querySelector(".chat-media img");
      const alone = m.querySelectorAll(".chat-media img").length === 1 && !m.querySelector(".bubble-text")?.textContent.trim();
      if (!img) continue;
      if (!img.complete || !img.naturalWidth) { img.addEventListener("load", () => m.removeAttribute("data-stk"), { once: true }); m.dataset.stk = "wait"; continue; }
      m.dataset.stk = "1";
      if (alone && img.naturalWidth <= LOOKS && img.naturalHeight <= LOOKS && (sent().has(img.src.split("/").pop()) || clear(img))) m.classList.add("st-sticker");
      // any picture in the chat can become a sticker
      const media = img.closest(".chat-media");
      if (media && !media.querySelector(".stk-save")) {
        const s = el("button", { type: "button", className: "stk-save", textContent: T("+ в стикеры", "+ to stickers") });
        s.onclick = async e => {
          e.preventDefault();
          e.stopPropagation();
          s.textContent = "…";
          try {
            const blob = await fetch(img.src, { credentials: "same-origin" }).then(r => r.blob());
            await save(blob);
            s.textContent = T("добавлено ✓", "added ✓");
          } catch { s.textContent = T("не вышло", "failed"); }
          setTimeout(() => { s.textContent = T("+ в стикеры", "+ to stickers"); }, 1600);
        };
        media.append(s);
      }
    }
  }
  setInterval(tick, 700);
  addEventListener("keydown", e => { if (e.key === "Escape" && open) { open = false; draw(); } });
})();
