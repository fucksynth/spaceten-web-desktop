// one post with its comments, and writing a new one. the comments are the same everywhere, profiles use them too
(() => {
  const st = window.__st, R = st?.rf;
  if (!R) return;
  const { T, el, div, btn, icon, link, route, KIND } = R;
  const EMO = ["❤️", "👍", "😂", "😮", "😢", "🔥", "👎", "💯"];

  // ---- comments. `home` is "/people/id" or "/entries/id"
  R.comments = (home, { can = true, why = "", owner = false, captcha = false, pin = false, count = 0 } = {}) => {
    const title = el("h2", { id: "comments" }), list = div("rf-threads"), foot = div("rf-foot"), box = div("rf-comments");
    let total = count || 0, page = 0, meId = null;
    const show = () => { title.textContent = T("комментарии", "comments") + (total ? " · " + total : ""); };

    const one = (c, root) => {
      const mine = c.author_id === meId, open = Date.now() < Date.parse(c.editable_until || 0);
      const body = div("rf-ctext", c.reply_to_name && el("span", { className: "rf-re" }, "↪ " + c.reply_to_name + " "), R.text(c.body)), rx = div("rf-rx"), slot = div("");
      const react = async emo => {
        const r = await R.call("PATCH", `/comments/${c.id}/reaction`, { reaction: c.my_reaction === emo ? null : emo });
        if (r) { c.reactions = r.reactions; c.my_reaction = r.my_reaction; }
        faces();
      };
      const faces = () => rx.replaceChildren(...Object.entries(c.reactions || {}).filter(x => x[1] > 0).map(([e, n]) => btn([e, el("small", { textContent: n })], () => react(e), c.my_reaction === e ? "on" : "")));
      faces();
      const edit = () => {
        const t = R.area(c.body, { maxLength: 10000 });
        const f = div("rf-edit", t, div("rf-row",
          btn(T("сохранить", "save"), async () => {
            await R.call("PATCH", "/comments/" + c.id, { body: t.value.trim() });
            c.body = t.value.trim();
            body.replaceChildren(R.text(c.body));
            f.replaceWith(body);
          }, "go"),
          btn(T("отмена", "cancel"), () => f.replaceWith(body))));
        body.replaceWith(f);
        t.focus();
      };
      const gone = async () => {
        await R.call("DELETE", "/comments/" + c.id);
        R.shut();
        node.classList.add("out");
        setTimeout(() => node.remove(), 220);
        total = Math.max(0, total - 1);
        show();
      };
      const menu = btn(icon("more"), b => R.menu(b, [
        R.item("copy", T("скопировать текст", "copy the text"), () => navigator.clipboard.writeText(c.body || "")),
        pin && !c.parent_id && R.item("pin", c.pinned ? T("открепить", "unpin") : T("закрепить", "pin"), async () => { await R.call(c.pinned ? "DELETE" : "PUT", `${home}/comments/${c.id}/pin`); again(); }),
        mine && open && R.item("edit", T("изменить", "edit"), edit),
        !mine && meId && R.item("flag", T("пожаловаться", "report"), () => R.go("/report/comment/" + c.id)),
        (mine || owner) && R.sure([icon("trash"), T("удалить", "delete")], T("точно удалить?", "really delete?"), gone, "item red"),
      ]), "icon soft", T("ещё", "more"));
      const answer = () => {
        if (slot.firstChild) return slot.replaceChildren();
        const w = writer({ to: R.name(c), parent: c.id, done: n => { slot.replaceChildren(); root.append(one({ ...n, reply_to_name: n.reply_to_name ?? R.name(c) }, root)); } });
        slot.append(w.node);
        w.focus();
      };
      const node = el("div", { className: "rf-c", id: "comment-" + c.id, data: { c: c.id } },
        link(R.to(c), {}, R.face(c, c.parent_id ? 30 : 38)),
        div("rf-cmain",
          div("rf-cby", R.user(c), el("small", {}, R.when(c.created_at), c.edited_at && T(" · изменён", " · edited")), c.pinned && el("span", { className: "rf-tag hot" }, icon("pin"), T("закреплён", "pinned"))),
          body, R.pics(c.media),
          div("rf-cacts", rx,
            meId && btn(icon("smile"), b => R.menu(b, [div("rf-emo", EMO.map(e => btn(e, () => { R.shut(); return react(e); })))]), "icon soft", T("реакция", "react")),
            meId && can && btn([icon("reply"), T("ответить", "reply")], answer, "soft"), menu),
          slot));
      return node;
    };
    const thread = t => {
      const kids = div("rf-replies"), node = div("rf-thread", one(t.root, kids), kids), left = t.reply_count - (t.replies?.length || 0);
      kids.append(...(t.replies || []).map(c => one(c, kids)));
      let p = 0;
      if (left > 0) node.append(btn(T("показать ответы: ", "show replies: ") + left, async b => {
        const d = await R.get(`${home}/comments?threaded=true&thread_id=${t.root.id}&page=${++p}`), got = d.threads?.[0]?.replies || [];
        if (p === 1) kids.replaceChildren();
        const have = new Set([...kids.children].map(x => x.dataset.c));
        kids.append(...got.filter(c => !have.has(c.id)).map(c => one(c, kids)));
        if (kids.childElementCount >= t.reply_count || !got.length) b.remove();
      }, "soft"));
      return node;
    };
    const writer = ({ to, parent = null, done }) => {
      const t = R.area("", { maxLength: 10000, rows: 1, placeholder: to ? T("ответ для ", "reply to ") + to : T("написать комментарий", "write a comment") });
      const node = div("rf-writer"), pics = R.attach(node, t), cap = captcha ? R.captcha() : null;
      const go = btn(icon("send"), async () => {
        const body = t.value.trim();
        if (!body && !pics.files.length) return t.focus();
        if (cap && !cap.ok()) { cap.focus(); throw Error(T("сначала капча", "the captcha first")); }
        let c;
        try { c = await R.call("POST", home + "/comments", { body, media: await pics.upload(), parent_id: parent, ...(cap?.value ?? {}) }); }
        // a captcha works once, right or wrong
        finally { cap?.renew(); }
        t.value = "";
        t.style.height = "";
        pics.clear();
        total++;
        show();
        dispatchEvent(new Event("spaceten:comment-posted"));
        const me = await R.get("/people/" + meId);
        done({ created_at: new Date().toISOString(), editable_until: new Date(Date.now() + 18e5).toISOString(), reactions: {}, body, parent_id: parent, author_id: meId, username: me.username, display_name: me.display_name, avatar_id: me.avatar_id, verified: me.verified, ...c });
      }, "send", T("отправить (ctrl+enter)", "send (ctrl+enter)"));
      t.addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go.click(); } });
      node.append(div("rf-wbox", pics.button, t, go), pics.row, cap?.node ?? "", pics.pick);
      return { node, focus: () => t.focus() };
    };
    const load = async () => {
      foot.replaceChildren(R.wait());
      try {
        const d = await R.get(`${home}/comments?threaded=true&page=${++page}`, page === 1 ? 0 : 15000);
        total = d.total ?? total;
        show();
        list.append(...d.threads.map(thread));
        foot.replaceChildren(...(d.has_more ? [btn(T("ещё комментарии", "more comments"), load, "wide")] : list.childElementCount ? [] : [R.empty(T("комментариев пока нет", "no comments yet"), can && meId ? T("напиши первый", "write the first one") : "")]));
      } catch (e) {
        page--;
        foot.replaceChildren(btn(e.message + " · " + T("ещё раз", "try again"), load, "wide"));
      }
    };
    const again = () => { page = 0; list.replaceChildren(); return load(); };
    (async () => {
      meId = (await R.me().catch(() => null))?.id ?? null;
      const first = meId && can ? writer({ done: c => { foot.querySelector(".rf-empty")?.remove(); list.prepend(thread({ root: c, replies: [], reply_count: 0 })); } }).node
        : div("rf-note", meId ? why || T("тут писать нельзя", "you can't write here") : link("/login", {}, T("войди, чтобы писать", "log in to write")));
      box.append(title, first, list, foot);
      show();
      await load();
      const id = location.hash.slice(1);
      if (/^comment/.test(id)) (box.querySelector("#" + CSS.escape(id)) ?? title).scrollIntoView({ block: "center" });
    })();
    return box;
  };

  // ---- one post
  route(/^\/(blog|bulletin|forum\/topic|forum\/reply|layouts)\/([\w-]{20,64})(\/comments)?\/?$/, async (m, q, ctx) => {
    const kind = m[1] === "layouts" ? "layout" : m[1].startsWith("forum") ? "forum" : m[1], k = KIND[kind];
    const [e, me] = await Promise.all([R.get(`/entries/${m[2]}?kind=${kind}`), R.me()]), mine = me?.id === e.author_id;
    ctx.head(e.title || k.name());
    const can = mine && (!e.editable_until || Date.now() < Date.parse(e.editable_until));
    const menu = btn(icon("more"), b => R.menu(b, [
      R.item("link", T("скопировать ссылку", "copy the link"), () => navigator.clipboard.writeText(location.origin + k.path + e.id)),
      can && R.item("edit", T("изменить", "edit"), () => R.go(k.edit + e.id)),
      R.item("eye", T("как на сайте", "as on the site"), () => R.original()),
      !mine && me && R.item("flag", T("пожаловаться", "report"), () => R.go(`/report/${kind}/${e.id}`)),
      mine && R.sure([icon("trash"), T("удалить", "delete")], T("точно удалить?", "really delete?"), async () => { await R.call("DELETE", "/entries/" + e.id); R.shut(); R.go(k.list); }, "item red"),
    ]), "icon", T("ещё", "more"));
    const fav = () => {
      const b = btn([icon("star"), T("в избранное", "favorite")], async () => {
        const on = !e.my_marks?.includes("favorite");
        await R.call(on ? "PUT" : "DELETE", `/entries/${e.id}/marks/favorite`);
        e.my_marks = on ? [...(e.my_marks || []), "favorite"] : e.my_marks.filter(x => x !== "favorite");
        b.classList.toggle("on", on);
      }, "soft" + (e.my_marks?.includes("favorite") ? " on" : ""));
      return b;
    };
    let body;
    if (kind === "layout") body = div("rf-code",
      div("rf-row",
        me && btn([icon("brush"), T("примерить на свой профиль", "try on my profile")], () => R.go("/edit_profile?layout=" + e.id), "go"),
        btn([icon("copy"), T("скопировать код", "copy the code")], async () => { await navigator.clipboard.writeText(e.body); R.toast(T("код скопирован", "code copied")); })),
      el("details", {}, el("summary", { textContent: T("показать код", "show the code") }), el("pre", { textContent: e.body })));
    else if (e.theme_css) {
      // the look of a blog post lives in its own box, so it can't repaint anything else
      const host = div("rf-themed"), sh = host.attachShadow({ mode: "open" }), { css, fonts } = R.css_of(e.theme_css);
      sh.append(
        el("style", { textContent: ":host{display:block;contain:content;border-radius:14px;overflow:hidden}.st-body{padding:16px 18px;overflow-wrap:anywhere}.lines{white-space:pre-wrap}img{max-width:100%;height:auto;border-radius:10px}a{color:inherit}" }),
        el("style", { textContent: css }), div("blog-content blog-entry st-blog-theme", R.body(e.body, "st-body")));
      R.fonts(fonts);
      body = host;
    } else body = R.body(e.body);
    // a picture that's already in the text doesn't need to show twice
    const rest = (e.media || []).filter(id => kind === "layout" || !e.body?.includes(id));
    return [
      R.head(k.name(), { back: k.list, button: menu }),
      el("article", { className: "rf-card rf-full" },
        el("h1", {}, e.title || T("без названия", "untitled")),
        div("rf-by", link(R.to(e), {}, R.face(e, 44)), div("", R.user(e), el("small", {}, R.when(e.created_at), e.updated_at !== e.created_at && T(" · изменено", " · edited"))), div("rf-tags", R.tags(e))),
        body, R.pics(rest),
        e.tags?.length ? div("rf-chips", e.tags.map(t => link("/layouts/tag/" + encodeURIComponent(t), "", t))) : null,
        div("rf-acts", R.like(e), kind === "layout" && me ? fav() : null, kind === "blog" && !mine && me ? R.follow(e.author_id) : null)),
      R.comments("/entries/" + e.id, {
        can: e.allow_comments !== false && !e.closed, why: e.closed ? T("тема закрыта", "this topic is closed") : T("комментарии выключены", "comments are off"),
        owner: mine, pin: mine && kind !== "forum", captcha: kind === "forum", count: e.comment_count,
      }),
    ];
  });

  // ---- writing
  const LIMIT = { blog: [150, 24000], bulletin: [150, 10000], forum: [150, 10000], layout: [160, 24000] };
  async function editor(kind, id, q, ctx) {
    const me = await R.me(), k = KIND[kind], code = kind === "layout", forum = kind === "forum", blog = kind === "blog";
    if (!me) return R.empty(T("сначала войди", "log in first"));
    ctx.head(id ? T("правка", "editing") : T("новая запись", "new post"));
    const e = id ? await R.get(`/entries/${id}?kind=${kind}`, 0) : { visibility: "public", allow_comments: true, media: [], tags: [] };
    const cats = !code ? await R.get("/categories/" + kind, 600000).catch(() => []) : [];
    const draftKey = `spaceten-rf-draft:${me.id}:${kind}`;
    let draft = null;
    if (!id) try { draft = JSON.parse(localStorage.getItem(draftKey)); } catch {}

    const form = div("rf-card rf-form");
    const title = R.input(draft?.title ?? e.title, { maxLength: LIMIT[kind][0], placeholder: T("о чём это", "what's it about") });
    const text = R.area(draft?.body ?? e.body, { maxLength: LIMIT[kind][1], rows: code ? 14 : 8, spellcheck: !code, className: "rf-in" + (code ? " code" : ""), placeholder: code ? "<style>\n…\n</style>" : T("текст", "text") });
    const vis = R.select(e.visibility, [["public", T("всем", "everyone")], ["friends", T("друзьям", "friends")], ...(blog ? [["favorites", T("избранным", "favorites")], ["link_only", T("по ссылке", "link only")]] : []), ["private", T("только мне", "only me")]]);
    const cat = R.select(e.category_id ?? q.get("category") ?? "", [["", T("без раздела", "no section")], ...cats.map(c => [c.id, c.name])]);
    const life = R.select(10, [[1, T("1 день", "1 day")], [5, T("5 дней", "5 days")], [10, T("10 дней", "10 days")]]);
    const talk = R.check(e.allow_comments !== false), css = R.area(e.theme_css, { maxLength: 16000, className: "rf-in code", spellcheck: false, rows: 4, placeholder: ".st-body { … }" });
    const words = R.input("", { placeholder: "dark, aero, gif" }), left = el("small", { className: "rf-right" }), look = div("rf-preview");
    const pics = forum ? null : R.attach(form, text), cap = !id && !code ? R.captcha() : null;

    let kept = [...(e.media || [])], changed = false;
    const old = div("rf-thumbs");
    const drawOld = () => old.replaceChildren(...kept.map(x => div("", el("img", { src: R.pic(x), alt: "" }), btn("×", () => { kept = kept.filter(y => y !== x); changed = true; drawOld(); }, "", T("убрать", "remove")))));
    drawOld();
    let soon = 0;
    const typed = () => {
      left.textContent = text.value.length + " / " + LIMIT[kind][1];
      clearTimeout(soon);
      soon = setTimeout(() => {
        // what you wrote survives a closed page, until it's published
        if (!id) title.value || text.value ? localStorage.setItem(draftKey, JSON.stringify({ title: title.value, body: text.value })) : localStorage.removeItem(draftKey);
        if (!code) look.replaceChildren(...(/<[a-z]/i.test(text.value) ? [el("small", { textContent: T("как это будет выглядеть", "how it will look") }), R.body(text.value)] : []));
      }, 400);
    };
    title.addEventListener("input", typed);
    text.addEventListener("input", typed);
    typed();
    // a picture right in the text, where the cursor is
    const inline = () => {
      const f = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif", hidden: true });
      f.onchange = async () => {
        const file = f.files[0];
        f.value = "";
        if (!file) return;
        R.toast(T("загружаю…", "uploading…"));
        try {
          const x = await st.upload(file);
          kept.push(x);
          changed = true;
          drawOld();
          text.setRangeText(`<img src="/api/v1/media/${x}" alt="">\n`, text.selectionStart, text.selectionEnd, "end");
          text.dispatchEvent(new Event("input"));
        } catch (x) { R.toast(x.message, true); }
      };
      return [btn([icon("clip"), T("картинка в текст", "picture into the text")], () => f.click(), "soft"), f];
    };
    const go = btn(id ? T("сохранить", "save") : T("опубликовать", "publish"), async () => {
      if (!title.value.trim()) { title.focus(); throw Error(T("нужно название", "it needs a title")); }
      if (!text.value.trim()) { text.focus(); throw Error(T("нужен текст", "it needs some text")); }
      if (cap && !cap.ok()) { cap.focus(); throw Error(T("осталась капча", "the captcha is left")); }
      if (pics && kept.length + pics.files.length > 4) throw Error(T("картинок можно до 4", "4 pictures at most"));
      const up = pics ? await pics.upload() : [];
      const d = { title: title.value.trim(), body: text.value, visibility: forum ? "public" : vis.value };
      if (!forum) d.allow_comments = talk.checked;
      if (cats.length) d.category_id = cat.value || null;
      if (blog) d.theme_css = css.value;
      if (!id && kind === "bulletin") d.lifespan = +life.value;
      // the site doesn't change a layout's pictures and tags after it's out
      if (!forum && (id ? !code && (changed || up.length) : true)) d.media = [...kept, ...up];
      if (!id && code) d.tags = [...new Set(words.value.toLowerCase().split(",").map(x => x.trim()).filter(Boolean))].slice(0, 12);
      let r;
      try { r = await R.call(id ? "PATCH" : "POST", "/entries" + (id ? "/" + id : ""), id ? d : { kind, ...d, ...(cap?.value ?? {}) }); }
      catch (x) { cap?.renew(); throw x; }
      clearTimeout(soon);
      localStorage.removeItem(draftKey);
      R.go(k.path + (id || r.id));
    }, "go");
    form.append(
      R.field(T("название", "title"), title), R.field(code ? T("код", "code") : T("текст", "text"), text),
      div("rf-row", blog ? inline() : pics?.button, left), old, pics?.row ?? "", pics?.pick ?? "", look,
      div("rf-two",
        !forum && R.field(T("кому видно", "who sees it"), vis), cats.length > 0 && R.field(T("раздел", "section"), cat),
        !id && kind === "bulletin" && R.field(T("сколько живёт", "how long it lives"), life), !id && code && R.field(T("теги через запятую", "tags, comma between"), words)),
      ...[!forum && el("label", { className: "rf-line" }, talk, T("можно комментировать", "people can comment")),
        blog && el("details", { open: !!e.theme_css }, el("summary", { textContent: T("своё оформление записи (css)", "your own look for this post (css)") }), css),
        cap && R.field(T("сайт просит капчу", "the site wants a captcha"), cap.node)].filter(Boolean),
      div("rf-row", go, btn(T("отмена", "cancel"), () => history.length > 1 ? history.back() : R.go(k.list))));
    const names = { blog: T("запись в блог", "blog post"), bulletin: T("новый бюллетень", "new bulletin"), forum: T("новая тема", "new topic"), layout: T("поделиться лейаутом", "share a layout") };
    const until = id && e.editable_until ? T("править можно до ", "editable until ") + new Date(e.editable_until).toLocaleTimeString(T("ru-RU", "en-GB"), { hour: "2-digit", minute: "2-digit" }) : "";
    return [R.head(id ? T("правка", "editing") : names[kind], { back: k.list, sub: until }), form];
  }
  for (const [re, kind] of [
    [/^\/create_blog\/?$/, "blog"], [/^\/edit_blog\/([\w-]+)\/?$/, "blog"],
    [/^\/create_bulletin\/?$/, "bulletin"], [/^\/edit_bulletin\/([\w-]+)\/?$/, "bulletin"],
    [/^\/forum\/new_topic\/?$/, "forum"], [/^\/forum\/edit_topic\/([\w-]+)\/?$/, "forum"],
    [/^\/layouts\/share\/?$/, "layout"], [/^\/layouts\/edit\/([\w-]+)\/?$/, "layout"],
  ]) route(re, (m, q, ctx) => editor(kind, m[1], q, ctx));
})();
