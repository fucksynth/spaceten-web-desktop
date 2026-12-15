// everything people post, as lists: home, blogs, bulletins, the forum, layouts
(() => {
  const R = window.__st?.rf;
  if (!R) return;
  const { T, el, div, btn, icon, link, route } = R;
  const KIND = R.KIND = {
    blog: { path: "/blog/", list: "/blog", name: () => T("блог", "blog"), edit: "/edit_blog/" },
    bulletin: { path: "/bulletin/", list: "/bulletins", name: () => T("бюллетень", "bulletin"), edit: "/edit_bulletin/" },
    forum: { path: "/forum/topic/", list: "/forum", name: () => T("форум", "forum"), edit: "/forum/edit_topic/" },
    layout: { path: "/layouts/", list: "/layouts", name: () => T("лейаут", "layout"), edit: "/layouts/edit/" },
  };
  const entries = R.entries = (kind, more = {}) => {
    const f = page => R.get("/entries?" + new URLSearchParams({ kind, compact: "true", page, ...more }));
    // the best ones don't change every minute, the new ones do
    if (more.view !== "popular") f.fresh = () => f(1);
    return f;
  };
  const VIS = { friends: () => T("для друзей", "friends"), favorites: () => T("для избранных", "favorites"), link_only: () => T("по ссылке", "link only"), private: () => T("только я", "only me") };

  // ---- one post in a list
  R.like = e => {
    const n = el("span");
    const b = btn([icon("heart"), n], async () => {
      const on = !e.my_marks?.includes("like");
      // shows at once, and goes back if the site says no
      const flip = v => {
        e.my_marks = v ? [...(e.my_marks || []), "like"] : (e.my_marks || []).filter(x => x !== "like");
        e.likes = Math.max(0, (e.likes || 0) + (v ? 1 : -1));
        show();
      };
      flip(on);
      try { await R.call(on ? "PUT" : "DELETE", `/entries/${e.id}/marks/like`); } catch (x) { flip(!on); throw x; }
    }, "soft", T("нравится", "like"));
    const show = () => { n.textContent = e.likes || ""; b.classList.toggle("on", !!e.my_marks?.includes("like")); };
    show();
    return b;
  };
  const tags = R.tags = e => [
    e.pinned && el("span", { className: "rf-tag hot" }, icon("pin"), T("закреплено", "pinned")),
    e.closed && el("span", { className: "rf-tag" }, icon("lock"), T("закрыта", "closed")),
    VIS[e.visibility] && el("span", { className: "rf-tag" }, icon("lock"), VIS[e.visibility]()),
    e.category_name && link(({ forum: "/forum", bulletin: "/bulletins" }[e.kind] ?? "/blog") + "/category/" + (e.category_slug || e.category_id), "rf-tag", e.category_name),
  ];
  const plain = s => (s ?? "").replace(/<style[\s\S]*?(<\/style>|$)/gi, "").replace(/<[^>]*>?/g, " ").replace(/\s+/g, " ").trim();
  R.post = (e, { kind = false } = {}) => {
    if (e.kind === "layout") return layout(e);
    const k = KIND[e.kind] || KIND.blog, to = k.path + e.id, text = plain(e.preview);
    const c = el("article", { className: "rf-card rf-post" },
      div("rf-by", link(R.to(e), {}, R.face(e, 36)), div("", R.user(e), el("small", {}, R.when(e.created_at), kind && " · " + k.name())), div("rf-tags", tags(e))),
      link(to, "rf-title", e.title || T("без названия", "untitled")),
      text && el("p", { className: "rf-cut" }, text),
      R.pics(e.media),
      div("rf-acts", R.like(e), link(to + "#comments", "rf-btn soft", icon("talk"), e.comment_count || T("обсудить", "discuss")),
        e.expires_at && el("small", { className: "rf-right" }, T("исчезнет ", "gone "), new Date(e.expires_at).toLocaleDateString(T("ru-RU", "en-GB"), { day: "numeric", month: "short" }))));
    c.onclick = x => { if (!x.target.closest("a,button,img") && !getSelection()?.toString()) R.go(to); };
    return c;
  };
  const layout = R.layout = e => link("/layouts/" + e.id, "rf-card rf-layout",
    e.media?.[0] ? el("img", { src: R.pic(e.media[0]), alt: "", loading: "lazy", decoding: "async" }) : div("rf-nopic", icon("brush")),
    div("", el("b", {}, e.title), el("small", {}, R.name(e) + " · ♥ " + (e.likes || 0))));

  // your status, edited right where it is
  R.status = p => {
    const ask = T("чем занят?", "what's up?"), s = el("button", { type: "button", className: "rf-status", title: T("изменить статус", "change the status") }, p.status || ask);
    s.onclick = () => {
      const i = R.input(p.status, { maxLength: 280 });
      const done = async save => {
        if (!i.isConnected) return;
        const v = i.value.trim();
        i.replaceWith(s);
        if (!save || v === (p.status || "")) return;
        try {
          await R.call("PATCH", "/me/profile", { status: v });
          p.status = v;
          s.textContent = v || ask;
          window.__st.hello?.().catch(() => {});
        } catch (e) { R.toast(e.message, true); }
      };
      i.onkeydown = e => {
        if (e.key === "Enter") done(true);
        if (e.key === "Escape") { e.stopPropagation(); done(false); }
      };
      i.onblur = () => done(true);
      s.replaceWith(i);
      i.focus();
    };
    return s;
  };

  // ---- home: what's new from everywhere, and the people next to it
  // three lists, one by one by date: whichever has the newest one left goes next
  const mixed = () => {
    const src = ["blog", "bulletin", "forum"].map(k => ({ load: entries(k, { view: "recent" }), page: 0, rest: [], done: false }));
    const load = async () => {
      await Promise.all(src.filter(s => !s.done && s.rest.length < 12).map(async s => {
        const got = await s.load(++s.page).catch(() => []);
        s.done = got.length < 20;
        s.rest.push(...got.filter(e => !e.pinned));
      }));
      const out = [];
      while (out.length < 20) {
        const s = src.filter(s => s.rest.length).sort((a, b) => Date.parse(b.rest[0].created_at) - Date.parse(a.rest[0].created_at))[0];
        // a list that ran dry but has more pages could hold something newer, so stop here and get them first
        if (!s || src.some(x => !x.done && !x.rest.length)) break;
        out.push(s.rest.shift());
      }
      return { items: out, more: src.some(s => s.rest.length || !s.done) };
    };
    load.fresh = async () => {
      const got = (await Promise.all(src.map(s => s.load(1).catch(() => [])))).flat().filter(e => !e.pinned && Date.now() - Date.parse(e.created_at) < 36e5);
      return got.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    };
    return load;
  };
  const write = b => R.menu(b, [
    ["edit", T("запись в блог", "blog post"), "/create_blog"],
    ["flag", T("бюллетень", "bulletin"), "/create_bulletin"],
    ["talk", T("тему на форуме", "forum topic"), "/forum/new_topic"],
    ["brush", T("лейаут", "layout"), "/layouts/share"],
  ].map(([i, t, p]) => R.item(i, t, () => R.go(p))));
  route(/^\/home\/?$/, async (m, q, ctx) => {
    ctx.head(T("главная", "home"));
    const me = await R.me(), tab = q.get("feed") || "";
    if (!me) return [R.empty(T("сначала войди", "log in first"), T("или посмотри, что пишут другие", "or look at what others write")), div("rf-row rf-mid", link("/login", "rf-btn go", T("войти", "log in")), link("/blog", "rf-btn", T("в блоги", "to the blogs")))];
    const load = tab === "subs" ? entries("blog", { subscribed_only: "true" }) : tab === "friends" ? entries("bulletin", { friends_only: "true" }) : mixed();
    const [my, online, inc] = await Promise.all([
      R.get("/people/" + me.id),
      R.get("/people?view=online&limit=12").catch(() => []),
      R.get("/me/requests?direction=incoming&page=1").catch(() => null),
    ]);
    const box = (title, more, body) => div("rf-card rf-box", el("h3", {}, title, more), body);
    const nums = [[my.friend_count, T("друзей", "friends"), "/friends"], [my.views_count, T("просмотров", "views"), R.to(my)], [my.comment_count, T("комментов", "comments"), R.to(my) + "#comments"]];
    const aside = el("aside", {},
      div("rf-card rf-mecard", link(R.to(my), {}, R.face(my, 56)), div("", R.user(my), R.status(my)), div("rf-nums", nums.map(([n, t, p]) => link(p, {}, el("b", { textContent: n ?? 0 }), t)))),
      inc?.total ? box(T("хотят дружить", "want to be friends"), link("/requests", "rf-more", inc.total), inc.items.slice(0, 3).map(p => R.ask(p))) : null,
      online.length ? box(T("сейчас в сети", "online now"), link("/browse?view=online", "rf-more", T("все", "all")), div("rf-faces", online.map(p => link(R.to(p), { title: R.name(p) }, R.face(p, 44))))) : null);
    const none = R.empty(T("тут тихо", "it's quiet here"), tab === "subs" ? T("подпишись на чей-нибудь блог, и новые записи будут тут", "subscribe to someone's blog and new posts show up here") : T("друзья пока ничего не написали", "your friends haven't posted anything yet"));
    return [
      R.head(T("главная", "home"), {
        tabs: [[T("всё новое", "everything"), "/home", !tab], [T("подписки", "subscriptions"), "/home?feed=subs", tab === "subs"], [T("друзья", "friends"), "/home?feed=friends", tab === "friends"]],
        button: btn([icon("plus"), T("написать", "write")], b => write(b), "go"),
      }),
      div("rf-cols", el("main", {}, R.feed(load, e => R.post(e, { kind: true }), { none })), aside),
    ];
  }, { wide: true });

  // ---- the lists
  const person = async who => who ? R.get("/people/" + encodeURIComponent(who)) : null;
  // the busy sections first, the rest behind a button: there are dozens of them and most are empty
  const chips = (cats, base, on) => {
    const n = c => c.topics_count || 0, is = c => !!on && [c.id, c.slug, c.name.toLowerCase()].includes(on);
    const list = [...cats].sort((a, b) => is(b) - is(a) || n(b) - n(a)), box = div("rf-chips", link(base, !on ? "on" : "", T("все", "all")), tags_(list.slice(0, 7), base, is));
    if (list.length > 7) box.append(btn(T("ещё ", "more ") + (list.length - 7), b => b.replaceWith(...tags_(list.slice(7), base, is)), "soft"));
    return box;
  };
  const tags_ = (cats, base, is) => cats.map(c => link(base + "/category/" + (c.slug || c.id), is(c) ? "on" : "", c.name, c.topics_count ? el("small", { textContent: c.topics_count }) : null));
  const section = async (kind, slug) => {
    const cats = await R.get("/categories/" + kind, 600000).catch(() => []), key = slug && decodeURIComponent(slug).toLowerCase();
    return { cats, key, c: key && cats.find(c => [c.id, c.slug, c.name.toLowerCase()].includes(key)) };
  };
  route(/^\/(?:blog(?:\/(?:category\/([^/]+)|user\/([^/]+)))?|manage_blog)\/?$/, async (m, q, ctx) => {
    ctx.head(T("блог", "blog"));
    const me = await R.me(), mine = location.pathname.startsWith("/manage_blog"), view = q.get("view");
    const p = await person(mine ? me?.id : m[2] && decodeURIComponent(m[2])), { cats, c, key } = await section("blog", m[1]);
    const more = { ...(p ? { author: p.id } : {}), ...(c ? { category: c.id } : {}), ...(view === "top" ? { view: "popular" } : {}), ...(view === "subscriptions" ? { subscribed_only: "true" } : {}) };
    return [
      R.head(p && !mine ? T("блог: ", "blog: ") + R.name(p) : T("блог", "blog"), {
        back: p && !mine ? R.to(p) : null,
        tabs: [[T("новое", "new"), "/blog", !view && !p], [T("лучшее", "top"), "/blog?view=top", view === "top"], me && [T("подписки", "subscriptions"), "/blog?view=subscriptions", view === "subscriptions"], me && [T("мои", "mine"), "/manage_blog", mine]],
        button: me && R.make(T("написать", "write"), "/create_blog"),
      }),
      cats.length > 1 && !p ? chips(cats, "/blog", key) : null,
      R.feed(entries("blog", more), e => R.post(e)),
    ];
  });
  route(/^\/(?:bulletins(?:\/(?:user\/([^/]+)|category\/([^/]+)))?|user_bulletins)\/?$/, async (m, q, ctx) => {
    ctx.head(T("бюллетени", "bulletins"));
    const me = await R.me(), mine = location.pathname.startsWith("/user_bulletins"), view = q.get("view"), p = await person(mine ? me?.id : m[1] && decodeURIComponent(m[1])), { cats, c, key } = await section("bulletin", m[2]);
    const more = { ...(p ? { author: p.id } : {}), ...(c ? { category: c.id } : {}), ...(view === "top" ? { view: "popular" } : {}), ...(view === "friends" ? { friends_only: "true" } : {}) };
    return [
      R.head(p && !mine ? T("бюллетени: ", "bulletins: ") + R.name(p) : T("бюллетени", "bulletins"), {
        sub: p ? "" : T("короткие объявления, живут несколько дней", "short notes that live for a few days"),
        tabs: [[T("новые", "new"), "/bulletins", !view && !p], [T("лучшие", "top"), "/bulletins?view=top", view === "top"], me && [T("друзья", "friends"), "/bulletins?view=friends", view === "friends"], me && [T("мои", "mine"), "/user_bulletins", mine]],
        button: me && R.make(T("написать", "write"), "/create_bulletin"),
      }),
      cats.length > 1 && !p ? chips(cats, "/bulletins", key) : null,
      R.feed(entries("bulletin", more), e => R.post(e)),
    ];
  });
  const topic = e => link("/forum/topic/" + e.id, "rf-card rf-topic", R.face(e, 40),
    div("", el("b", {}, e.title), el("small", {}, R.name(e), " · ", R.when(e.created_at), e.category_name && " · " + e.category_name)),
    div("rf-tags", tags({ ...e, category_name: null })), el("span", { className: "rf-count" }, icon("talk"), e.comment_count || 0));
  route(/^\/forum(?:\/(recent|top|my_topics|category\/([^/]+)))?\/?$/, async (m, q, ctx) => {
    ctx.head(T("форум", "forum"));
    const me = await R.me(), tab = m[1] || "", { cats, c, key } = await section("forum", m[2]);
    const author = tab === "my_topics" ? me?.id : q.get("author"), closed = q.get("closed") === "true";
    const more = { view: tab === "top" ? "popular" : "recent", ...(author ? { author } : {}), ...(c ? { category: c.id } : {}), ...(closed ? { closed: "true" } : {}) };
    return [
      R.head(T("форум", "forum"), {
        sub: c?.description,
        tabs: [[T("свежее", "recent"), "/forum", !closed && !author && tab !== "top"], [T("лучшее", "top"), "/forum/top", tab === "top"], me && [T("мои темы", "my topics"), "/forum/my_topics", tab === "my_topics"], [T("закрытые", "closed"), "/forum?closed=true", closed]],
        button: me && R.make(T("новая тема", "new topic"), "/forum/new_topic" + (c ? "?category=" + c.id : "")),
      }),
      chips(cats, "/forum", key),
      R.feed(entries("forum", more), topic),
    ];
  });
  route(/^\/layouts(?:\/(popular|recent|mine|favorites|tag\/([^/]+)))?\/?$/, async (m, q, ctx) => {
    ctx.head(T("лейауты", "layouts"));
    const me = await R.me(), tab = m[1] || "popular", tag = m[2] && decodeURIComponent(m[2]), all = await R.get("/layout-tags", 60000).catch(() => []);
    const more = { view: tab === "recent" ? "recent" : "popular", ...(tab === "mine" && me ? { author: me.id } : {}), ...(tab === "favorites" ? { mark: "favorite" } : {}), ...(tag ? { tag } : {}) };
    return [
      R.head(T("лейауты", "layouts"), {
        sub: T("готовые оформления профиля", "ready-made looks for your profile"),
        tabs: [[T("популярные", "popular"), "/layouts", tab === "popular"], [T("новые", "recent"), "/layouts/recent", tab === "recent"], me && [T("избранные", "favorites"), "/layouts/favorites", tab === "favorites"], me && [T("мои", "mine"), "/layouts/mine", tab === "mine"]],
        button: me && R.make(T("поделиться своим", "share yours"), "/layouts/share"),
      }),
      div("rf-chips", all.slice(0, 24).map(t => link("/layouts/tag/" + encodeURIComponent(t.label), t.label === tag ? "on" : "", t.label, el("small", { textContent: t.count })))),
      R.feed(entries("layout", more), layout, { cls: "rf-grid wide" }),
    ];
  }, { wide: true });
})();
