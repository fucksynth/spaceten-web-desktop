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
    // the first like brings its number in, and the place for it is already there
    const n = el("span", { style: "min-width:1ch;text-align:left" });
    const b = btn([icon("heart"), n], async () => {
      const on = !e.my_marks?.includes("like");
      // shows at once, and goes back if the site says no
      const flip = v => {
        e.my_marks = v ? [...(e.my_marks || []), "like"] : (e.my_marks || []).filter(x => x !== "like");
        e.likes = Math.max(0, (e.likes || 0) + (v ? 1 : -1));
        show();
        R.move(n, [{ opacity: 0, transform: `translateY(${v ? 6 : -6}px)` }, { opacity: 1, transform: "none" }], 160);
      };
      flip(on);
      if (on) R.move(b.querySelector("svg"), [{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], 260);
      try { await R.call(on ? "PUT" : "DELETE", `/entries/${e.id}/marks/like`); } catch (x) { flip(!on); throw x; }
    }, "soft", T("нравится", "like"));
    const show = () => { n.textContent = e.likes || ""; const on = !!e.my_marks?.includes("like"); b.classList.toggle("on", on); b.ariaPressed = String(on); };
    show();
    return b;
  };
  const tags = R.tags = e => [
    e.pinned && el("span", { className: "rf-tag hot" }, icon("pin"), T("закреплено", "pinned")),
    e.closed && el("span", { className: "rf-tag" }, icon("lock"), T("закрыта", "closed")),
    VIS[e.visibility] && el("span", { className: "rf-tag" }, icon("lock"), VIS[e.visibility]()),
    e.category_name && link(({ forum: "/forum", bulletin: "/bulletins" }[e.kind] ?? "/blog") + "/category/" + encodeURIComponent(e.category_slug || e.category_id), "rf-tag", e.category_name),
  ];
  // only real tags go (the last one may be cut in half), "i <3 you" is words. &amp; and the like mean something only where there are tags
  const plain = (s, marks) => {
    s = String(s ?? "");
    const safe = marks ? R.guard(s) : s;
    // no tags but the ones in code, and those are there to be read
    if (marks && !safe) return s.trim();
    let t = safe.replace(/<(style|script)\b[\s\S]*?(<\/\1>|$)/gi, "").replace(/<[a-z!/][^>]*(>|$)/gi, " ");
    if (t !== s && t.includes("&")) t = new DOMParser().parseFromString(t, "text/html").documentElement.textContent;
    // quotes and code start on a line of their own, so the marks need the lines. on the page they run together anyway
    return marks ? t.trim() : t.replace(/\s+/g, " ").trim();
  };
  // the face goes where the name next to it goes, so the keyboard stops there once
  const face = (e, size) => link(R.to(e), { tabIndex: -1, ariaHidden: "true" }, R.face(e, size));
  R.post = (e, { kind = false } = {}) => {
    if (e.kind === "layout") return layout(e);
    const k = KIND[e.kind] || KIND.blog, to = k.path + e.id, marks = e.kind !== "forum", text = plain(e.preview, marks), end = new Date(e.expires_at || NaN);
    const c = el("article", { className: "rf-card rf-post" },
      div("rf-by", face(e, 36), div("", R.user(e), el("small", {}, R.when(e.created_at), kind && " · " + k.name())), div("rf-tags", tags(e))),
      link(to, "rf-title", e.title || T("без названия", "untitled")),
      text && el("p", { className: "rf-cut" }, marks ? R.marks(text, { flat: true }) : text),
      R.pics(e.media),
      div("rf-acts", R.like(e), (e.comment_count || e.allow_comments !== false && !e.closed) && link(to + "#comments", "rf-btn soft", icon("talk"), e.comment_count || T("обсудить", "discuss")),
        !isNaN(end) && el("small", { className: "rf-right" }, T("исчезнет ", "gone "), end.toLocaleDateString(T("ru-RU", "en-GB"), { day: "numeric", month: "short" }))));
    c.onclick = x => { if (!x.target.closest("a,button,img") && !getSelection()?.toString()) R.go(to); };
    return c;
  };
  const shot = id => {
    const none = () => div("rf-nopic", icon("brush")), src = R.pic(id);
    if (!src) return none();
    const i = el("img", { alt: "", loading: "lazy", decoding: "async" });
    i.onerror = () => i.replaceWith(none());
    i.src = src;
    return i;
  };
  const layout = R.layout = e => link("/layouts/" + e.id, "rf-card rf-layout", shot(e.media?.[0]),
    div("", el("b", {}, e.title || T("без названия", "untitled")), el("small", {}, R.name(e) + " · ♥ " + (e.likes || 0))));

  // your status, edited right where it is
  R.status = p => {
    const ask = T("чем занят?", "what's up?"), s = el("button", { type: "button", className: "rf-status", title: T("изменить статус", "change the status") }, p.status || ask);
    // what you typed and the site didn't take: it's there when you try again
    let lost = null;
    s.onclick = () => {
      const i = R.input(lost ?? p.status, { maxLength: 280, placeholder: ask, ariaLabel: T("статус", "status") });
      let over = false;
      const done = async (save, back) => {
        // taking the field away blurs it, and that would save what you just cancelled
        if (over || !i.isConnected) return;
        over = true;
        const v = i.value.trim(), was = p.status || "";
        i.replaceWith(s);
        if (back) s.focus({ preventScroll: true });
        lost = null;
        if (!save || v === was) return;
        // shows at once, and goes back if the site says no
        const put = x => { p.status = x; s.textContent = x || ask; };
        put(v);
        try {
          await R.call("PATCH", "/me/profile", { status: v });
          window.__st.hello?.().catch(() => {});
        } catch (e) {
          if (p.status === v) { put(was); lost = v; }
          R.toast(e.message, true);
        }
      };
      i.onkeydown = e => {
        if (e.isComposing) return;
        // the same enter would press the button that comes back
        if (e.key === "Enter") { e.preventDefault(); done(true, true); }
        if (e.key === "Escape") { e.stopPropagation(); done(false, true); }
      };
      // another window in front isn't the end of it, you may have gone to copy something
      i.onblur = () => { if (document.activeElement !== i) done(true); };
      s.replaceWith(i);
      i.focus();
    };
    return s;
  };

  // ---- home: what's new from everywhere, and the people next to it
  // three lists, one by one by date: whichever has the newest one left goes next
  const mixed = () => {
    const src = ["blog", "bulletin", "forum"].map(k => ({ load: entries(k, { view: "recent" }), page: 0, rest: [], done: false, off: false }));
    const load = async () => {
      let why = null;
      await Promise.all(src.filter(s => !s.done && s.rest.length < 12).map(async s => {
        try {
          const got = await s.load(s.page + 1);
          s.page++;
          s.off = false;
          s.done = got.length < 20;
          s.rest.push(...got.filter(e => !e.pinned));
        } catch (e) { s.off = true; why = e; }
      }));
      // one that failed sits this turn out and gets asked again with the next. nothing left but failed ones: say so
      if (why && src.every(s => s.off || s.done) && !src.some(s => s.rest.length)) throw why;
      const out = [];
      while (out.length < 20) {
        const s = src.filter(s => s.rest.length).sort((a, b) => Date.parse(b.rest[0].created_at) - Date.parse(a.rest[0].created_at))[0];
        // a list that ran dry but has more pages could hold something newer, so stop here and get them first
        if (!s || src.some(x => !x.done && !x.off && !x.rest.length)) break;
        out.push(s.rest.shift());
      }
      return { items: out, more: src.some(s => s.rest.length || !s.done) };
    };
    load.fresh = async () => {
      const got = (await Promise.all(src.map(s => s.load(1).catch(() => [])))).flat().filter(e => !e.pinned);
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
  const door = text => [R.empty(T("сначала войди", "log in first"), text), div("rf-row rf-mid", link("/login", "rf-btn go", T("войти", "log in")), link("/blog", "rf-btn", T("в блоги", "to the blogs")))];
  const quiet = subs => R.empty(T("тут тихо", "it's quiet here"), subs ? T("подпишись на чей-нибудь блог, и новые записи будут тут", "subscribe to someone's blog and new posts show up here") : T("друзья пока ничего не написали", "your friends haven't posted anything yet"));
  // who wants to be friends: you answer one, the next one takes the place
  const asking = inc => {
    const left = link("/requests", "rf-more", inc.total), wait = inc.items.slice(3);
    let n = inc.total;
    const one = p => R.ask(p, () => {
      left.textContent = --n;
      if (n <= 0) return R.gone(box);
      const next = wait.shift();
      if (next) { const k = one(next); box.append(k); R.grow(k); }
    });
    const box = div("rf-card rf-box", el("h3", {}, T("хотят дружить", "want to be friends"), left), inc.items.slice(0, 3).map(one));
    return box;
  };
  route(/^\/home\/?$/, async (m, q, ctx) => {
    ctx.head(T("главная", "home"));
    const me = await R.me(), tab = q.get("feed") || "";
    if (!me) return door(T("или посмотри, что пишут другие", "or look at what others write"));
    const load = tab === "subs" ? entries("blog", { subscribed_only: "true" }) : tab === "friends" ? entries("bulletin", { friends_only: "true" }) : mixed();
    // the posts don't wait for the column on the side, they're on their way together
    const feed = R.feed(load, e => R.post(e, { kind: true }), { none: quiet(tab === "subs") });
    const [my, online, inc] = await Promise.all([
      R.get("/people/" + me.id),
      R.get("/people?view=online&limit=12").catch(() => []),
      R.get("/me/requests?direction=incoming&page=1").catch(() => null),
    ]);
    const box = (title, more, body) => div("rf-card rf-box", el("h3", {}, title, more), body);
    const nums = [[my.friend_count, T("друзей", "friends"), "/friends"], [my.views_count, T("просмотров", "views"), R.to(my)], [my.comment_count, T("комментов", "comments"), R.to(my) + "#comments"]];
    const aside = el("aside", {},
      div("rf-card rf-mecard", face(my, 56), div("", R.user(my), R.status(my)), div("rf-nums", nums.map(([n, t, p]) => link(p, {}, el("b", { textContent: n ?? 0 }), t)))),
      inc?.total ? asking(inc) : null,
      online.length ? box(T("сейчас в сети", "online now"), link("/browse?view=online", "rf-more", T("все", "all")), div("rf-faces", online.map(p => link(R.to(p), { title: R.name(p) }, R.face(p, 44))))) : null);
    return [
      R.head(T("главная", "home"), {
        tabs: [[T("всё новое", "everything"), "/home", !tab], [T("подписки", "subscriptions"), "/home?feed=subs", tab === "subs"], [T("друзья", "friends"), "/home?feed=friends", tab === "friends"]],
        button: btn([icon("plus"), T("написать", "write")], b => write(b), "go"),
      }),
      div("rf-cols", el("main", {}, feed), aside),
    ];
  }, { wide: true });

  // ---- the lists
  const person = async who => who ? R.get("/people/" + encodeURIComponent(who)) : null;
  // an address can come with a broken % in it
  const dec = s => { try { return s && decodeURIComponent(s); } catch { return s; } };
  const is_ = (c, key) => !!key && [c.id, c.slug, c.name].some(x => x?.toLowerCase() === key);
  // the busy sections first, the rest behind a button: there are dozens of them and most are empty.
  // the one you pick keeps its place, and what you've opened stays open while you go from one to another
  const opened = new Set();
  const chips = (cats, base, on) => {
    const n = c => c.topics_count || 0, is = c => is_(c, on), list = [...cats].sort((a, b) => n(b) - n(a)), at = list.findIndex(is);
    if (!on) opened.delete(base);
    const all = opened.has(base) || list.length < 8;
    if (!all && at > 6) list.splice(6, 0, ...list.splice(at, 1));
    const box = div("rf-chips", link(base, !on ? "on" : "", T("все", "all")), tags_(all ? list : list.slice(0, 7), base, is));
    if (!all) box.append(btn(T("ещё ", "more ") + (list.length - 7), b => {
      const walk = b.matches(":focus-visible"), was = box.offsetHeight, rest = tags_(list.slice(7), base, is);
      opened.add(base);
      b.replaceWith(...rest);
      // what's below slides down along with it
      R.move(box, [{ height: was + "px", overflow: "clip" }, { height: box.offsetHeight + "px", overflow: "clip" }], 200);
      rest.forEach(c => R.move(c, [{ opacity: 0 }, { opacity: 1 }], 160));
      if (walk) rest[0].focus({ preventScroll: true });
    }, "soft"));
    return box;
  };
  const tags_ = (cats, base, is) => cats.map(c => link(base + "/category/" + encodeURIComponent(c.slug || c.id), is(c) ? "on" : "", c.name, c.topics_count ? el("small", { textContent: c.topics_count }) : null));
  const section = async (kind, slug) => {
    const path = "/categories/" + kind, key = dec(slug)?.toLowerCase();
    if (!key) return { cats: await R.get(path, 600000).catch(() => []) };
    const cats = await R.get(path, 600000), c = cats.find(c => is_(c, key));
    if (c) return { cats, key, c };
    // an old section is only in the long list. one that isn't there either must not show everything instead
    const old = (await R.get(path + "?include_archived=true", 600000)).find(c => is_(c, key));
    if (!old) throw Object.assign(Error("no such section"), { status: 404 });
    return { cats: [...cats, old], key, c: old };
  };
  // writing from a section starts in that section. an archived one only gets read
  const make = (text, path, c) => R.make(text, path + (c && !c.archived ? "?category=" + c.id : ""));
  route(/^\/(?:blog(?:\/(?:category\/([^/]+)|user\/([^/]+)))?|manage_blog)\/?$/, async (m, q, ctx) => {
    ctx.head(T("блог", "blog"));
    const me = await R.me(), mine = location.pathname.startsWith("/manage_blog"), view = q.get("view");
    if (mine && !me) return door();
    // nothing to look up first? then the posts are on their way already, R.feed picks them up
    if (!mine && !m[1] && !m[2]) entries("blog", { ...(view === "top" ? { view: "popular" } : {}), ...(view === "subscriptions" ? { subscribed_only: "true" } : {}) })(1).catch(() => {});
    const [p, { cats, c, key }] = await Promise.all([mine ? me : person(dec(m[2])), section("blog", m[1])]);
    const more = { ...(p ? { author: p.id } : {}), ...(c ? { category: c.id } : {}), ...(view === "top" ? { view: "popular" } : {}), ...(view === "subscriptions" ? { subscribed_only: "true" } : {}) };
    return [
      R.head(p && !mine ? T("блог: ", "blog: ") + R.name(p) : T("блог", "blog"), {
        back: p && !mine ? R.to(p) : null,
        tabs: [[T("новое", "new"), "/blog", !view && !p], [T("лучшее", "top"), "/blog?view=top", view === "top"], me && [T("подписки", "subscriptions"), "/blog?view=subscriptions", view === "subscriptions"], me && [T("мои", "mine"), "/manage_blog", mine]],
        button: me && make(T("написать", "write"), "/create_blog", c),
      }),
      cats.length > 1 && !p ? chips(cats, "/blog", key) : null,
      R.feed(entries("blog", more), e => R.post(e), { none: view === "subscriptions" ? quiet(true) : null }),
    ];
  });
  route(/^\/(?:bulletins(?:\/(?:user\/([^/]+)|category\/([^/]+)))?|user_bulletins)\/?$/, async (m, q, ctx) => {
    ctx.head(T("бюллетени", "bulletins"));
    const me = await R.me(), mine = location.pathname.startsWith("/user_bulletins"), view = q.get("view");
    if (mine && !me) return door();
    // nothing to look up first? then the posts are on their way already, R.feed picks them up
    if (!mine && !m[1] && !m[2]) entries("bulletin", { ...(view === "top" ? { view: "popular" } : {}), ...(view === "friends" ? { friends_only: "true" } : {}) })(1).catch(() => {});
    const [p, { cats, c, key }] = await Promise.all([mine ? me : person(dec(m[1])), section("bulletin", m[2])]);
    const more = { ...(p ? { author: p.id } : {}), ...(c ? { category: c.id } : {}), ...(view === "top" ? { view: "popular" } : {}), ...(view === "friends" ? { friends_only: "true" } : {}) };
    return [
      R.head(p && !mine ? T("бюллетени: ", "bulletins: ") + R.name(p) : T("бюллетени", "bulletins"), {
        sub: p ? "" : T("короткие объявления, живут несколько дней", "short notes that live for a few days"),
        tabs: [[T("новые", "new"), "/bulletins", !view && !p], [T("лучшие", "top"), "/bulletins?view=top", view === "top"], me && [T("друзья", "friends"), "/bulletins?view=friends", view === "friends"], me && [T("мои", "mine"), "/user_bulletins", mine]],
        button: me && make(T("написать", "write"), "/create_bulletin", c),
      }),
      cats.length > 1 && !p ? chips(cats, "/bulletins", key) : null,
      R.feed(entries("bulletin", more), e => R.post(e), { none: view === "friends" ? quiet() : null }),
    ];
  });
  const topic = e => link("/forum/topic/" + e.id, "rf-card rf-topic", R.face(e, 40),
    div("", el("b", {}, e.title || T("без названия", "untitled")), el("small", {}, R.name(e), " · ", R.when(e.created_at), e.category_name && " · " + e.category_name)),
    div("rf-tags", tags({ ...e, category_name: null })), el("span", { className: "rf-count" }, icon("talk"), e.comment_count || 0));
  route(/^\/forum(?:\/(recent|top|my_topics|category\/([^/]+)))?\/?$/, async (m, q, ctx) => {
    ctx.head(T("форум", "forum"));
    const me = await R.me(), tab = m[1] || "", mine = tab === "my_topics", who = !mine && q.get("author");
    if (mine && !me) return door();
    if (!mine && !who && !m[2]) entries("forum", { view: tab === "top" ? "popular" : "recent", ...(q.get("closed") === "true" ? { closed: "true" } : {}) })(1).catch(() => {});
    const [p, { cats, c, key }] = await Promise.all([who ? person(who).catch(() => null) : null, section("forum", m[2])]);
    const author = mine ? me.id : p?.id ?? who, closed = q.get("closed") === "true";
    const more = { view: tab === "top" ? "popular" : "recent", ...(author ? { author } : {}), ...(c ? { category: c.id } : {}), ...(closed ? { closed: "true" } : {}) };
    return [
      R.head(p ? T("темы: ", "topics: ") + R.name(p) : T("форум", "forum"), {
        back: p ? R.to(p) : null,
        sub: c?.archived ? T("раздел в архиве, его можно только читать", "this section is archived, you can only read it") : c?.description,
        tabs: [[T("свежее", "recent"), "/forum", !closed && !author && tab !== "top"], [T("лучшее", "top"), "/forum/top", tab === "top"], me && [T("мои темы", "my topics"), "/forum/my_topics", tab === "my_topics"], [T("закрытые", "closed"), "/forum?closed=true", closed]],
        button: me && make(T("новая тема", "new topic"), "/forum/new_topic", c),
      }),
      who ? null : chips(cats, "/forum", key),
      R.feed(entries("forum", more), topic),
    ];
  });
  route(/^\/layouts(?:\/(popular|recent|mine|favorites|tag\/([^/]+)))?\/?$/, async (m, q, ctx) => {
    ctx.head(T("лейауты", "layouts"));
    const me = await R.me(), tab = m[1] || "popular", tag = dec(m[2]);
    if (!me && (tab === "mine" || tab === "favorites")) return door();
    const more = { view: tab === "recent" ? "recent" : "popular", ...(tab === "mine" ? { author: me.id } : {}), ...(tab === "favorites" ? { mark: "favorite" } : {}), ...(tag ? { tag } : {}) };
    const feed = R.feed(entries("layout", more), layout, { cls: "rf-grid wide" }), all = (await R.get("/layout-tags", 60000).catch(() => [])).slice(0, 24);
    // the tag you came for is there even when it's a rare one
    if (tag && !all.some(t => t.label === tag)) all.push({ label: tag });
    return [
      R.head(T("лейауты", "layouts"), {
        sub: T("готовые оформления профиля", "ready-made looks for your profile"),
        tabs: [[T("популярные", "popular"), "/layouts", tab === "popular"], [T("новые", "recent"), "/layouts/recent", tab === "recent"], me && [T("избранные", "favorites"), "/layouts/favorites", tab === "favorites"], me && [T("мои", "mine"), "/layouts/mine", tab === "mine"]],
        button: me && R.make(T("поделиться своим", "share yours"), "/layouts/share"),
      }),
      div("rf-chips", all.map(t => link("/layouts/tag/" + encodeURIComponent(t.label), t.label === tag ? "on" : "", t.label, t.count && el("small", { textContent: t.count })))),
      feed,
    ];
  }, { wide: true });
})();
