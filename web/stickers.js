// stickers in the chat. a button next to the paperclip opens a panel right above the message box: packs, recent ones, one click sends.
// the packs live in the app's folder, so every account has the same ones. to the site a sticker is just a message with one picture,
// so people without the app see a small picture. here a small lone picture loses its bubble and looks like a sticker
(() => {
  const st = window.__st;
  if (!st || !st.say) return;
  const T = (ru, en) => window.__sttr === "en" ? en : ru;
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  // stickers are made this small when you add them, and anything up to this size in a chat counts as one
  // the app keeps no more than this many in one pack
  const SIDE = 256, LOOKS = 320, ROOM = 200;
  const recents = () => { const r = read("spaceten-sticker-recent"); return Array.isArray(r) ? r : []; };

  // ---- talking to the app
  let n = 0;
  const waiting = new Map();
  st.stickers = {
    got(ok, data, k) {
      const w = waiting.get(k);
      waiting.delete(k);
      // the list comes back bare, or with an import inside; lookups and views carry something else
      const list = ok && (Array.isArray(data) ? data : Array.isArray(data?.list) ? data.list : null);
      if (list) packs = list;
      w?.[ok ? 0 : 1](ok ? data : Error(String(data)));
      // it may have stopped halfway, so look at what's really there
      if (!ok && w?.[2]) ask("list").catch(() => {});
      if (list) draw();
    },
  };
  const ask = (what, more = {}) => new Promise((yes, no) => {
    const k = ++n;
    waiting.set(k, [yes, no, !["list", "lookup", "view", "sent"].includes(what)]);
    st.say({ t: "stickers", do: what, n: k, ...more });
    // sharing and importing talk to a server and move pictures, give them time
    setTimeout(() => { if (waiting.delete(k)) no(Error(T("программа не ответила", "the app didn't answer"))); }, ["share", "unshare", "import", "view", "pack-up", "unpack"].includes(what) ? 120000 : 20000);
  });
  // everything in one file, see backup in panel.js
  st.stickers.pack = () => ask("pack-up").then(r => r.all);
  st.stickers.unpack = list => ask("unpack", { packs: list });
  // for the chat: which pictures are stickers, a whole shared pack, and taking one in
  st.stickers.lookup = ids => ask("lookup", { ids });
  st.stickers.view = (id, few) => ask("view", few ? { id, few } : { id });
  st.stickers.take = async code => {
    const r = await ask("import", { code });
    if (r?.pack) { look(r.pack); draw(); }
    return r;
  };
  let packs = null;

  // ---- pictures
  // a webp this good looks the same at this size and is several times smaller than a png. that's less to keep, send and load
  const GOOD = 0.92;
  const b64 = async blob => {
    const b = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const paint = (img, w, h) => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [w, h];
    const x = c.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, w, h);
    return new Promise((yes, no) => c.toBlob(b => b ? yes(b) : no(Error("canvas")), "image/webp", GOOD));
  };
  // any picture, no bigger than SIDE, keeping the see-through parts. a still webp that's small already stays as it is
  async function shrink(blob) {
    const img = await createImageBitmap(blob);
    const k = Math.min(1, SIDE / Math.max(img.width, img.height));
    const out = await paint(img, Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k)));
    img.close?.();
    if (k === 1 && blob.type === "image/webp" && blob.size <= out.size) {
      const t = new TextDecoder("latin1").decode(await blob.slice(0, 64).arrayBuffer());
      if (!/ANIM|EXIF|XMP |ICCP/.test(t)) return b64(blob);
    }
    return b64(out);
  }
  // one picture into the pack you looked at last, or the first one. a fresh "my stickers" only when there are none yet
  async function save(blob) {
    if (packs === null) await ask("list");
    const target = (packs || []).find(p => p.id === tab)?.id ?? packs?.[0]?.id ?? null;
    return (await add([new File([blob], "s.png", { type: blob.type || "image/png" })], target, T("мои стикеры", "my stickers")))[0];
  }
  st.stickers.save = save;

  // answers with the new list and how many pictures didn't make it. `step` hears how far it got
  async function add(files, pack, name, step) {
    const pics = files.filter(f => /^image\//.test(f.type));
    const room = ROOM - ((packs || []).find(p => p.id === pack)?.items.length ?? 0);
    if (room <= 0) throw Error(T("пак полный, в нём уже ", "the pack is full, it already has ") + ROOM);
    const list = [];
    for (const f of pics) {
      if (list.length >= room) break;
      if (f.size > 20 << 20) continue;
      try { list.push(await shrink(f)); } catch {}
      step?.(list.length, Math.min(pics.length, room));
    }
    if (!list.length) throw Error(T("тут нет картинок", "no pictures here"));
    // a few at a time, one huge message would be slow to pass along
    let last;
    for (let i = 0; i < list.length; i += 8) {
      last = await ask("add", { pack: pack ?? null, name, files: list.slice(i, i + 8) });
      // a new pack is made by the first few, the rest go into that same one
      pack ??= last.at(-1)?.id;
    }
    return [last, pics.length - list.length];
  }

  // ---- sending
  // the site lets a page show pictures from anywhere but fetch only from itself, so the file comes through a picture and a canvas.
  // our address allows the site to read it back
  const blobOf = url => new Promise((yes, no) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => paint(img, img.naturalWidth, img.naturalHeight).then(yes, no);
    img.onerror = () => no(Error(T("картинка стикера пропала", "the sticker picture is gone")));
    img.src = url;
  });

  // packs made before 1.0.7 are full of heavy pngs. the first time you open one, it gets lighter by itself
  const light = new Set();
  let tidying = null;
  function tidy(id) {
    return tidying ??= (async () => {
      const pack = (packs || []).find(p => p.id === id);
      const old = (pack?.items || []).filter(i => !/\.webp$/.test(i.file) && !light.has(i.url));
      for (let i = 0; i < old.length; i += 8) {
        const swap = [], moved = [];
        for (const it of old.slice(i, i + 8)) {
          light.add(it.url);
          try {
            swap.push([it.file, await b64(await blobOf(it.url))]);
            moved.push([it.url, it.url.replace(/\.\w+$/, ".webp")]);
          } catch {}
        }
        if (!swap.length) continue;
        await ask("swap", { pack: id, swap });
        // what we remember about a sticker goes by its address
        const to = new Map(moved);
        for (const k of Object.keys(localStorage)) {
          if (!k.startsWith("spaceten-sticker:")) continue;
          const url = k.slice(k.indexOf(":", 17) + 1), now = to.get(url);
          if (now) { localStorage.setItem(k.replace(url, now), localStorage.getItem(k)); localStorage.removeItem(k); }
        }
        localStorage.setItem("spaceten-sticker-recent", JSON.stringify(recents().map(u => to.get(u) ?? u)));
        draw();
      }
    })().catch(() => {}).finally(() => {
      tidying = null;
      // you went on to another pack meanwhile, that one's next
      if (open && tab !== "recent" && tab !== id) tidy(tab);
    });
  }
  const told = new Set();
  // pictures that are our own sent stickers. the chat asks about every picture, so the answer is kept
  let mine = null;
  const sent = () => mine ??= new Set(Object.keys(localStorage).filter(k => k.startsWith("spaceten-sticker:")).map(k => read(k)).filter(v => typeof v === "string"));
  st.stickers.sent = sent;
  const chat = () => location.pathname.match(/^\/messenger\/([\w-]{8,64})/)?.[1];
  async function send(item) {
    const id = chat(), me = await st.account?.();
    if (!id || !me) throw Error(T("сайт ещё не готов, попробуй через пару секунд", "the site isn't ready yet, try in a few seconds"));
    // the same picture goes up once per account, after that it's just its id
    const key = "spaceten-sticker:" + me + ":" + item.url;
    let media = read(key), fresh = false;
    const up = async () => {
      const blob = await blobOf(item.url);
      media = await st.upload(new File([blob], item.file.replace(/\.\w+$/, ".webp"), { type: "image/webp" }));
      localStorage.setItem(key, JSON.stringify(media));
      mine = null;
      fresh = true;
    };
    if (!media) await up();
    const post = m => fetch("/api/v1/chat/conversations/" + id + "/messages", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-SpaceTen-Request": "1" },
      body: JSON.stringify({ client_id: crypto.randomUUID(), body: "", reply_to: null, media: [m] }),
    });
    let r = await post(media);
    // the old picture is gone on the server? send it up again, once
    if (!r.ok && !fresh && r.status >= 400 && r.status < 500 && r.status !== 429) {
      localStorage.removeItem(key);
      await up();
      r = await post(media);
    }
    if (!r.ok) {
      const why = (await r.json().catch(() => null))?.detail;
      throw Error(r.status === 429 ? T("слишком часто, подожди немного", "too fast, wait a bit") : typeof why === "string" && why ? why : String(r.status));
    }
    // a shared pack: tell the server which picture this sticker became, so the other side can tell what it is
    const from = (packs || []).find(p => p.shared && p.items.some(i => i.url === item.url));
    // once is enough: the same sticker is the same picture every time you send it
    if (from && !told.has(from.shared + media)) {
      told.add(from.shared + media);
      st.say({ t: "stickers", do: "sent", pack: from.id, file: item.file, media });
    }
    const recent = recents().filter(u => u !== item.url);
    recent.unshift(item.url);
    localStorage.setItem("spaceten-sticker-recent", JSON.stringify(recent.slice(0, 24)));
  }

  // ---- the panel
  // our own chat's message box first, the site's when you switched back to it
  const compose = () => document.querySelector("#stx .stx-compose") || document.querySelector(".st-legacy-chat form.new-message");
  let open = false, tab = read("spaceten-sticker-tab") || "recent", edit = false, adding = false, note = "";
  const look = id => { tab = id; edit = false; localStorage.setItem("spaceten-sticker-tab", JSON.stringify(id)); };
  const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids.flat().filter(k => k != null));
    return e;
  };
  const css = el("style", { textContent: `
.stk-btn svg{width:22px;height:22px}
.stk-btn.on svg{color:var(--t,var(--stc-t,currentColor))}
/* as tall as its usual three rows, so going between packs or a word at the bottom doesn't push the chat around */
.stk{box-sizing:border-box;display:flex;flex-direction:column;min-height:168px;margin:0 0 6px;padding:5px 6px;border:1px solid rgba(128,128,128,.35);border-radius:10px;background:rgba(128,128,128,.08);font-size:12px}
.stk-tabs{flex:none;display:flex;gap:3px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}
.stk-tabs button{flex:none;border:1px solid transparent;border-radius:99px;padding:1px 8px;font-size:11px!important;background:none;color:inherit;cursor:pointer;font:inherit;opacity:.75;transition:opacity .14s,background .14s,border-color .14s}
.stk-tabs button:hover{opacity:1;background:rgba(128,128,128,.14)}
.stk-tabs button.on{opacity:1;background:rgba(128,128,128,.26);border-color:rgba(128,128,128,.45)}
.stk-grid{flex:1 1 110px;min-height:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(50px,1fr));align-content:start;gap:3px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
.stk-grid button{position:relative;aspect-ratio:1;border:0;border-radius:7px;background:none;padding:3px;cursor:pointer;transition:background .14s}
.stk-grid button:hover{background:rgba(128,128,128,.16)}
.stk-grid img{width:100%;height:100%;object-fit:contain;pointer-events:none;transition:transform .14s ease-out,opacity .14s}
.stk-grid button:active img{transform:scale(.9)}
.stk-grid button.busy{cursor:default}
.stk-grid button.busy img{animation:stk-wait .5s ease-in-out infinite alternate}
.stk-grid.edit button::after{content:"×";position:absolute;top:0;right:0;width:15px;height:15px;border-radius:50%;background:#c33;color:#fff;font:bold 11px/15px sans-serif;text-align:center;animation:stk-in .14s ease-out}
.stk-empty{grid-column:1/-1;padding:8px 6px;text-align:center;opacity:.7;line-height:1.5}
.stk-bar{flex:none;display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-top:4px}
.stk-bar[hidden],.stk-bar small:empty{display:none}
.stk-bar button{border:1px solid rgba(128,128,128,.4);border-radius:6px;padding:1px 7px;font-size:11px!important;background:rgba(128,128,128,.1);color:inherit;cursor:pointer;font:inherit;transition:background .14s}
.stk-bar button:hover{background:rgba(128,128,128,.22)}
.stk-bar input[type=text]{border:1px solid rgba(128,128,128,.4);border-radius:6px;padding:1px 6px;font-size:11px!important;background:transparent;color:inherit;font:inherit;width:150px}
.stk-bar small{opacity:.75;user-select:text;overflow-wrap:anywhere}
.stk-bar .stk-err{color:#e55;opacity:1}
.bubble.st-sticker{background:none!important;border-color:transparent!important;box-shadow:none!important;padding:0!important}
.bubble.st-sticker::before,.bubble.st-sticker::after{display:none!important}
.bubble.st-sticker .chat-media,.bubble.st-sticker .chat-media a{display:block!important;width:auto!important;height:auto!important;min-height:0!important;aspect-ratio:auto!important;background:none!important;border:0!important;box-shadow:none!important;padding:0!important}
.bubble.st-sticker img{max-width:160px!important;max-height:160px!important;width:auto!important;height:auto!important;background:none!important;border:0!important}
.stk-save{position:absolute;top:6px;left:6px;z-index:2;display:none;border:0;border-radius:99px;padding:2px 8px;background:rgba(0,0,0,.65);color:#fff;font:bold 11px/16px sans-serif;white-space:nowrap;cursor:pointer;animation:stk-in .14s ease-out}
.chat-media{position:relative}
.chat-media:hover .stk-save{display:block}
@keyframes stk-in{from{opacity:0}}
@keyframes stk-wait{from{opacity:.7}to{opacity:.25}}
@media (prefers-reduced-motion:reduce){.stk,.stk *,.stk *::after,.stk-save{animation:none!important;transition:none!important}.stk-grid button.busy img{opacity:.4}}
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

  // the panel stays, and only what's different in it changes. so a sent sticker doesn't reload a hundred pictures,
  // throw you back to the top, or take a button away from under the mouse
  const put = (box, kids) => {
    const keep = new Set(kids);
    for (const c of [...box.children]) if (!keep.has(c)) c.remove();
    kids.forEach((k, i) => { if (box.children[i] !== k) box.insertBefore(k, box.children[i] ?? null); });
  };
  const kept = (map, id, make) => { if (!map.has(id)) map.set(id, make(id)); return map.get(id); };

  function cell(it) {
    const b = el("button", { type: "button" }, el("img", { src: it.url, alt: "", loading: "lazy", decoding: "async" }));
    b.onclick = async () => {
      if (b.classList.contains("busy")) return;
      const out = edit && tab !== "recent";
      b.classList.add("busy");
      b.ariaBusy = "true";
      if (note) say("");
      try {
        if (out) await ask("remove", { pack: tab, file: it.file });
        else {
          await send(it);
          // back to typing, unless you're already busy somewhere else
          const at = document.activeElement;
          if (!at || at === document.body || box?.contains(at)) compose()?.querySelector("textarea")?.focus();
          draw();
        }
      } catch (e) { say((out ? "" : T("не отправилось: ", "didn't send: ")) + e.message, true); }
      b.classList.remove("busy");
      b.ariaBusy = null;
    };
    return b;
  }
  function grid(host) {
    let items;
    if (tab === "recent") {
      const have = new Map(all().map(i => [i.url, i]));
      items = [...new Set(recents())].map(u => have.get(u)).filter(Boolean);
    } else items = packs.find(p => p.id === tab)?.items || [];
    const out = edit && tab !== "recent", title = out ? T("убрать из пака", "remove from the pack") : T("отправить", "send");
    host.classList.toggle("edit", out);
    const had = box.cells;
    box.cells = new Map();
    const kids = items.map((it, i) => {
      const b = had.get(it.url) ?? cell(it);
      box.cells.set(it.url, b);
      b.title = title;
      b.ariaLabel = title + " " + (i + 1);
      return b;
    });
    if (!kids.length) kids.push(el("div", { className: "stk-empty", textContent: tab === "recent"
      ? (all().length ? T("тут будут стикеры, которые ты отправлял", "stickers you sent will show up here") : T("стикеров пока нет. создай пак кнопкой «+ пак» и добавь туда картинки, или нажми «в стикеры» у картинки в чате", "no stickers yet. make a pack with \"+ pack\" and add pictures, or hit \"to stickers\" on a picture in the chat"))
      : T("пак пустой. добавь картинки или целую папку — они станут стикерами 256×256", "the pack is empty. add pictures or a whole folder, they become 256×256 stickers") }));
    put(host, kids);
  }

  // whatever f said last stays, like "link copied"
  const busy = async f => {
    const was = note;
    try { await f(); if (note === was || note[0]?.endsWith("…")) note = ""; } catch (e) { note = [e.message, true]; }
    draw();
  };
  // uploads and downloads go one at a time: two clicks on "share" would put the pack up twice
  let working = false;
  const once = f => {
    if (working) return say(T("погоди, ещё делаю прошлое…", "wait, still on the last thing…"));
    working = true;
    busy(f).finally(() => { working = false; });
  };
  // the link is shown if it can't be copied, like when the window isn't in front anymore
  const copy = async link => {
    try { await navigator.clipboard.writeText(link); say(T("ссылка на набор скопирована — кидай в чат", "pack link copied, drop it in a chat")); }
    catch { say(T("не скопировалось, вот ссылка: ", "couldn't copy, here's the link: ") + link); }
  };
  const step = (n, of) => say(T("добавляю " + n + " из " + of + "…", "adding " + n + " of " + of + "…"));
  const lost = n => { if (n) say(T("не подошли или не влезли: " + n + ". в паке до " + ROOM + " стикеров", n + " didn't fit or couldn't be read. a pack holds up to " + ROOM)); };
  const btn = (t, f, title = "") => { const x = el("button", { type: "button", textContent: t, title }); x.onclick = f; return x; };
  // asks once more on the button itself, and calms down if you don't press again
  const sure = (t, again, f) => {
    let off = 0;
    const x = btn(t, () => {
      clearTimeout(off);
      if (x.textContent === again) { x.textContent = t; return f(); }
      x.textContent = again;
      off = setTimeout(() => { x.textContent = t; }, 4000);
    });
    return x;
  };

  function tools(pack) {
    const b = [];
    if (pack) {
      const more = dir => pick(dir, fs => once(async () => { say(T("добавляю…", "adding…")); lost((await add(fs, pack.id, "", step))[1]); }));
      b.push(
        btn(T("+ картинки", "+ pictures"), () => more(false)),
        btn(T("+ папка", "+ folder"), () => more(true)),
        btn(edit ? T("готово", "done") : T("править", "edit"), () => { edit = !edit; draw(); }),
      );
      // sharing: one button puts the pack up and copies the link, after that it just copies it
      const share = () => once(async () => {
        say(T("выгружаю набор…", "uploading the pack…"));
        while (tidying) await tidying;
        await tidy(pack.id);
        const p = (await ask("share", { pack: pack.id })).find(x => x.id === pack.id);
        if (p?.link) await copy(p.link);
      });
      if (pack.shared) b.push(btn(T("🔗 ссылка", "🔗 link"), () => copy(pack.link)));
      else b.push(btn(T("поделиться", "share"), share));
      // you added stickers after sharing: the same link gets them too
      if (pack.fresh) b.push(btn(T("выгрузить новые: ", "upload new: ") + pack.fresh, share));
      if (edit) {
        const name = el("input", { type: "text", value: pack.name, maxLength: 40, ariaLabel: T("название пака", "pack name") });
        name.onchange = () => busy(async () => {
          const now = (await ask("rename", { pack: pack.id, name: name.value })).find(p => p.id === pack.id);
          // an empty name turns into a plain one
          if (now) name.value = now.name;
        });
        const move = by => () => busy(() => ask("move", { pack: pack.id, by }));
        b.push(name, btn("←", move(-1), T("пак левее", "move the pack left")), btn("→", move(1), T("пак правее", "move the pack right")),
          sure(T("удалить пак", "delete pack"), T("точно удалить?", "really delete?"), () => busy(async () => { await ask("drop", { pack: pack.id }); edit = false; })));
        if (pack.shared && pack.mine) b.push(sure(T("закрыть доступ", "stop sharing"), T("ссылка перестанет работать. точно?", "the link will stop working. sure?"), () => once(() => ask("unshare", { pack: pack.id }))));
      }
    }
    // a pack from somebody's link
    if (adding) {
      const link = el("input", { type: "text", placeholder: T("ссылка на набор", "pack link"), ariaLabel: T("ссылка на набор", "pack link"), spellcheck: false });
      const take = () => { const c = link.value.trim(); if (c) once(async () => { say(T("скачиваю набор…", "downloading the pack…")); await st.stickers.take(c); adding = false; }); };
      link.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); take(); } };
      b.push(link, btn(T("добавить", "add"), take), btn(T("или из картинок", "or from pictures"), () => { adding = false; draw(); newPack(); }));
      setTimeout(() => link.focus());
    }
    return b;
  }
  // the buttons are made again only when they'd be different. what you typed and what you're pressing stays
  function bar(host) {
    const pack = packs.find(p => p.id === tab);
    const key = JSON.stringify([tab, edit, adding, pack && [pack.shared, pack.mine, pack.fresh]]);
    if (box.key !== key) {
      box.key = key;
      const at = [...host.children].indexOf(document.activeElement);
      box.word = el("small", { role: "status" });
      host.replaceChildren(...tools(pack), box.word);
      if (at >= 0) host.children[at]?.focus({ preventScroll: true });
    }
    const t = note ? note[0] : "";
    if (box.word.textContent !== t) box.word.textContent = t;
    box.word.className = note && note[1] ? "stk-err" : "";
    host.hidden = !t && host.childElementCount === 1;
  }

  const newPack = () => pick(false, fs => once(async () => {
    say(T("делаю пак…", "making the pack…"));
    const [list, left] = await add(fs, null, T("мой пак", "my pack"), step);
    if (list.length) look(list.at(-1).id);
    lost(left);
  }));

  function row(host) {
    const t = (id, name, on, press) => {
      const b = kept(box.tabs, id, () => el("button", { type: "button" }));
      b.onclick = press;
      if (b.textContent !== name) b.textContent = name;
      b.classList.toggle("on", on);
      b.ariaPressed = String(on);
      return b;
    };
    const pack = (id, name) => t(id, name, tab === id, () => { look(id); adding = false; note = ""; draw(); });
    const plus = t("+", T("+ пак", "+ pack"), adding, () => { adding = !adding; draw(); });
    plus.title = T("новый пак: по ссылке или из картинок", "a new pack: from a link or from pictures");
    put(host, [pack("recent", T("🕘 недавние", "🕘 recent")), ...packs.map(p => pack(p.id, (p.shared ? "🔗 " : "") + p.name)), plus]);
  }

  // the panel takes its room from the messages. the ones at the bottom stay where you see them
  const steady = f => {
    const s = document.querySelector("#stx .stx-scroll");
    const under = s ? s.scrollHeight - s.scrollTop - s.clientHeight : 0;
    f();
    if (s) s.scrollTop = s.scrollHeight - s.clientHeight - under;
  };
  const mark = () => { for (const b of document.querySelectorAll(".stk-btn")) { b.classList.toggle("on", open); b.ariaExpanded = String(open); } };
  // `at once` when the chat itself is gone
  function hide(now) {
    const old = box;
    open = adding = edit = false;
    note = "";
    box = null;
    mark();
    if (!old) return;
    if (now) return old.remove();
    if (old.contains(document.activeElement)) compose()?.querySelector("textarea")?.focus({ preventScroll: true });
    if (calm()) return steady(() => old.remove());
    old.inert = true;
    old.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(6px)" }], { duration: 120, easing: "ease-in", fill: "forwards" }).onfinish = () => { if (old.isConnected) steady(() => old.remove()); };
  }
  let box = null, shown = null;
  function draw() {
    const form = open && compose();
    if (!form) return;
    if (packs === null) { ask("list").catch(() => {}); return; }
    if (tab !== "recent" && !packs.some(p => p.id === tab)) tab = "recent";
    if (!box) {
      box = el("div", { className: "stk" }, ...["stk-tabs", "stk-grid", "stk-bar"].map(className => el("div", { className })));
      Object.assign(box, { tabs: new Map(), cells: new Map(), key: "" });
      shown = null;
      // no scrollbar there, so a plain wheel has to reach the packs that don't fit
      const tabs = box.children[0];
      tabs.addEventListener("wheel", e => {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || tabs.scrollWidth <= tabs.clientWidth) return;
        e.preventDefault();
        tabs.scrollLeft += e.deltaY;
      }, { passive: false });
    }
    const [tabs, pics, tail] = box.children;
    row(tabs);
    grid(pics);
    bar(tail);
    if (box.nextSibling !== form) steady(() => {
      for (const old of form.parentElement.querySelectorAll(":scope > .stk")) if (old !== box) old.remove();
      form.before(box);
    });
    if (shown !== tab) {
      pics.scrollTop = 0;
      const a = tabs.querySelector(".on").getBoundingClientRect(), b = tabs.getBoundingClientRect();
      const by = a.left < b.left ? a.left - b.left - 20 : a.right > b.right ? a.right - b.right + 20 : 0, soft = shown !== null && !calm();
      if (by) tabs.scrollBy({ left: by, behavior: soft ? "smooth" : "auto" });
      if (soft) pics.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: "ease-out" });
      shown = tab;
    }
    if (tab !== "recent") tidy(tab);
  }

  // ---- the button, and stickers in the chat
  // a photo is a photo, even a small one. a sticker has see-through parts, or it's one we sent from a pack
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
    const here = chat(), form = compose();
    // our chat keeps its message box when you leave, the panel mustn't wait in it
    if (!here && open) hide(true);
    // ours is there before a conversation is picked, so the button is never late
    if (!here && !form?.matches(".stx-compose")) return;
    if (!css.isConnected) document.head.append(css);
    if (form && !form.querySelector(".stk-btn")) {
      const b = el("button", { type: "button", className: "attach-btn stk-btn", title: T("стикеры", "stickers"), ariaLabel: T("стикеры", "stickers") }, face());
      b.onclick = () => {
        if (open) return hide();
        open = true;
        // another account's window may have changed the packs since
        if (packs) ask("list").catch(() => {});
        mark();
        draw();
      };
      const clip = form.querySelector(".attach-btn");
      if (clip) clip.after(b); else form.prepend(b);
      mark();
      if (open) draw();
    }
    for (const m of document.querySelectorAll(".st-legacy-chat .bubble.has-chat-media:not([data-stk])")) {
      const img = m.querySelector(".chat-media img");
      const alone = m.querySelectorAll(".chat-media img").length === 1 && !m.querySelector(".bubble-text")?.textContent.trim();
      if (!img) continue;
      if (!img.complete || !img.naturalWidth) { img.addEventListener("load", () => m.removeAttribute("data-stk"), { once: true }); m.dataset.stk = "wait"; continue; }
      m.dataset.stk = "1";
      if (alone && img.naturalWidth <= LOOKS && img.naturalHeight <= LOOKS && (sent().has(img.src.split("/").pop()) || clear(img))) m.classList.add("st-sticker");
    }
  }
  // any picture in the site's chat can become a sticker, ours has that in its menu. the button is made when you first point at one
  function offer(e) {
    const img = e.target;
    if (img?.tagName !== "IMG" || !img.naturalWidth) return;
    const media = img.closest(".st-legacy-chat .chat-media");
    if (!media) return;
    let s = media.querySelector(".stk-save");
    if (!s) {
      s = el("button", { type: "button", className: "stk-save" });
      s.onclick = async e => {
        e.preventDefault();
        e.stopPropagation();
        if (s.busy) return;
        s.busy = true;
        s.textContent = "…";
        try {
          const r = await fetch(s.pic.src, { credentials: "same-origin" });
          if (!r.ok) throw Error(r.status);
          await save(await r.blob());
          s.textContent = T("добавлено ✓", "added ✓");
        } catch (e) { s.textContent = T("не вышло", "failed"); s.title = e.message; }
        setTimeout(() => { s.busy = false; s.textContent = s.word; s.title = ""; }, 1600);
      };
      media.append(s);
    }
    if (s.busy) return;
    const a = media.getBoundingClientRect(), b = img.getBoundingClientRect();
    s.pic = img;
    s.textContent = s.word = T("+ в стикеры", "+ to stickers");
    s.style.left = b.left - a.left + 6 + "px";
    s.style.top = b.top - a.top + 6 + "px";
  }
  addEventListener("pointerover", offer, { passive: true });
  const start = () => {
    tick();
    // our chat lands right in the body: its button is there with the very first frame
    new MutationObserver(tick).observe(document.body, { childList: true });
    setInterval(tick, 700);
  };
  if (document.body) start(); else addEventListener("DOMContentLoaded", start, { once: true });
  // a picture or a pack opened over the chat closes first
  addEventListener("keydown", e => { if (e.key === "Escape" && open && !document.querySelector(".stx-view.show, .stx-sheet.show")) hide(); });
})();
