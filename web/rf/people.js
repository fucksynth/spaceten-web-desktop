// people: browsing and search, friends, requests, favorites, blocks, relationships, and what happened while you were away
(() => {
  const st = window.__st, R = st?.rf;
  if (!R) return;
  const { T, el, div, btn, icon, link, route } = R;

  // ---- what you can do with someone
  // one button that knows where things stand: nothing, asked, asked you, friends
  R.friend = (p, cls = "") => {
    const hold = el("span", { className: "rf-hold" });
    const put = async () => { await R.call("PUT", "/me/friends/" + p.id); p.friendship = p.friendship === "incoming" ? "accepted" : "outgoing"; show(); };
    const drop = async () => { await R.call("DELETE", "/me/friends/" + p.id); p.friendship = null; show(); };
    const show = () => hold.replaceChildren(
      p.friendship === "accepted" ? R.sure([icon("check"), T("в друзьях", "friends")], T("убрать из друзей?", "unfriend?"), drop, cls)
        : p.friendship === "outgoing" ? btn(T("заявка отправлена", "request sent"), drop, cls, T("отменить заявку", "take it back"))
          : p.friendship === "incoming" ? btn([icon("check"), T("принять", "accept")], put, "go " + cls)
            : btn([icon("plus"), T("в друзья", "add friend")], put, "go " + cls));
    show();
    return hold;
  };
  R.follow = id => {
    const b = btn([icon("sub"), T("подписаться на блог", "subscribe to the blog")], async () => {
      const on = !b.classList.contains("on");
      await R.call(on ? "PUT" : "DELETE", `/people/${id}/blog-subscription`);
      draw(on);
    }, "soft");
    const draw = on => { b.classList.toggle("on", on); b.lastChild.textContent = on ? T("подписан на блог", "subscribed to the blog") : T("подписаться на блог", "subscribe to the blog"); };
    R.get(`/people/${id}/blog-subscription`).then(d => draw(!!d.subscribed)).catch(() => b.remove());
    return b;
  };
  R.write = p => btn([icon("talk"), T("написать", "message")], async () => {
    const c = await R.call("POST", "/chat/conversations", { user_id: p.id });
    R.go("/messenger/" + c.id);
  });

  // ---- cards
  const card = (p, extra) => div("rf-card rf-person", link(R.to(p), {}, R.face(p, 76)), R.user(p), el("small", { className: "rf-cut one" }, p.status || "@" + (p.username || "")), extra);
  const row = (p, extra, about) => div("rf-card rf-prow", link(R.to(p), {}, R.face(p, 44)), div("", R.user(p), el("small", {}, about ?? (p.status || "@" + (p.username || "")))), extra);
  R.ask = (p, f) => {
    const n = div("rf-ask", link(R.to(p), {}, R.face(p, 36)), R.user(p),
      btn(icon("check"), async () => { await R.call("PUT", "/me/friends/" + p.id); n.remove(); f?.(); R.toast(T("теперь вы друзья", "you're friends now")); }, "icon go", T("принять", "accept")),
      btn(icon("close"), async () => { await R.call("DELETE", "/me/friends/" + p.id); n.remove(); f?.(); }, "icon", T("отклонить", "decline")));
    return n;
  };
  const finder = (value, f, hint) => {
    const i = R.input(value, { type: "search", placeholder: hint, spellcheck: false });
    let t = 0;
    i.oninput = () => { clearTimeout(t); t = setTimeout(() => f(i.value.trim()), 300); };
    return div("rf-find", icon("search"), i);
  };

  route(/^\/(browse|search(?:\/([^/]*))?)\/?$/, (m, q, ctx) => {
    ctx.head(T("люди", "people"));
    const view = q.get("view") || "all", hold = div("rf-stack");
    let text = q.get("q") ?? (m[2] ? decodeURIComponent(m[2]) : "");
    const draw = () => hold.replaceChildren(...R.feed(page => R.get("/people?" + new URLSearchParams({ view: text ? "all" : view, page, limit: 24, ...(text ? { q: text.slice(0, 80) } : {}) })), p => card(p), { size: 24, cls: "rf-grid", none: R.empty(T("никого не нашлось", "nobody found")) }));
    draw();
    return [
      R.head(T("люди", "people"), { tabs: [[T("все", "everyone"), "/browse", view === "all"], [T("новые", "new"), "/browse?view=new", view === "new"], [T("в сети", "online"), "/browse?view=online", view === "online"]] }),
      finder(text, v => { text = v; draw(); }, T("имя или ник", "a name or a username")), hold,
    ];
  }, { wide: true });

  route(/^\/friends(?:\/([^/]+)(?:\/search\/([^/]*))?)?\/?$/, async (m, q, ctx) => {
    const me = await R.me(), p = await R.get("/people/" + encodeURIComponent(m[1] ? decodeURIComponent(m[1]) : me.id)), mine = p.id === me?.id, all = await R.get(`/people/${p.id}/friends`), box = div("rf-grid");
    ctx.head(T("друзья", "friends"));
    const draw = v => {
      const s = v.toLowerCase(), got = all.filter(x => !s || R.name(x).toLowerCase().includes(s) || (x.username || "").toLowerCase().includes(s));
      box.replaceChildren(...(got.length ? got.map(x => card(x)) : [R.empty(s ? T("никого не нашлось", "nobody found") : T("друзей пока нет", "no friends yet"))]));
    };
    draw(m[2] ? decodeURIComponent(m[2]) : "");
    return [
      R.head(mine ? T("друзья", "friends") : T("друзья: ", "friends: ") + R.name(p), { back: mine ? null : R.to(p), sub: R.many(all.length, ["человек", "человека", "человек"], ["person", "people"]), tabs: mine ? mineTabs("/friends") : null }),
      all.length > 12 ? finder("", draw, T("найти среди друзей", "find a friend")) : null, box,
    ];
  }, { wide: true });
  const mineTabs = on => [[T("друзья", "friends"), "/friends"], [T("заявки", "requests"), "/requests"], [T("избранное", "favorites"), "/favs"], [T("отношения", "relationships"), "/relationships"], [T("чёрный список", "blocked"), "/blocks"]].map(([t, p]) => [t, p, p === on]);

  route(/^\/requests(\/add\/([^/]+))?\/?$/, async (m, q, ctx) => {
    ctx.head(T("заявки", "requests"));
    if (m[2]) return [R.head(T("заявка в друзья", "friend request"), { back: "/requests" }), await R.get("/people/" + m[2]).then(p => row(p, R.friend(p)))];
    const out = q.get("direction") === "outgoing";
    const load = async page => { const d = await R.get(`/me/requests?direction=${out ? "outgoing" : "incoming"}&page=${page}`); return { items: d.items, more: d.has_more }; };
    return [
      R.head(T("заявки", "requests"), { tabs: mineTabs("/requests") }),
      div("rf-chips", link("/requests", out ? "" : "on", T("ко мне", "to me")), link("/requests?direction=outgoing", out ? "on" : "", T("от меня", "from me"))),
      R.feed(load, p => {
        const n = row(p, out ? btn(T("отменить", "take back"), async () => { await R.call("DELETE", "/me/friends/" + p.id); n.remove(); })
          : div("rf-row", btn([icon("check"), T("принять", "accept")], async () => { await R.call("PUT", "/me/friends/" + p.id); n.remove(); R.toast(T("теперь вы друзья", "you're friends now")); }, "go"), btn(T("отклонить", "decline"), async () => { await R.call("DELETE", "/me/friends/" + p.id); n.remove(); })), R.when(p.created_at));
        return n;
      }, { none: R.empty(out ? T("ты никого не звал", "you haven't asked anyone") : T("новых заявок нет", "no new requests")) }),
    ];
  });

  route(/^\/favs\/?$/, async (m, q, ctx) => {
    ctx.head(T("избранное", "favorites"));
    const [people, looks] = await Promise.all([R.get("/me/favorites"), R.get("/entries?kind=layout&compact=true&mark=favorite").catch(() => [])]);
    return [
      R.head(T("избранное", "favorites"), { tabs: mineTabs("/favs") }),
      people.length ? div("rf-grid", people.map(p => { const c = card(p, btn(icon("close"), async () => { await R.call("DELETE", "/me/favorites/" + p.id); c.remove(); }, "icon corner", T("убрать", "remove"))); return c; })) : R.empty(T("пока никого", "nobody yet"), T("добавь человека звёздочкой в его профиле", "add someone with the star on their profile")),
      looks.length ? [el("h2", {}, T("лейауты", "layouts")), div("rf-grid wide", looks.map(R.layout))] : null,
    ].flat();
  }, { wide: true });

  route(/^\/blocks\/?$/, async (m, q, ctx) => {
    ctx.head(T("чёрный список", "blocked"));
    const list = await R.get("/me/blocks");
    return [
      R.head(T("чёрный список", "blocked"), { tabs: mineTabs("/blocks"), sub: T("они не могут писать тебе и звать в друзья", "they can't message you or send requests") }),
      list.length ? list.map(p => {
        const n = row(p, btn(T("разблокировать", "unblock"), async () => { await R.call("DELETE", "/me/blocks/" + p.id); n.remove(); }));
        // their own picture is hidden from you now, the site has a special address for it
        n.querySelector("img")?.setAttribute("src", "/api/v1/media/blocked-avatar/" + encodeURIComponent(p.id));
        return n;
      }) : R.empty(T("тут никого", "nobody here")),
    ].flat();
  });
  route(/^\/block_user\/?$/, async (m, q, ctx) => {
    const p = await R.get("/people/" + encodeURIComponent(q.get("id") || ""));
    ctx.head(T("блокировка", "block"));
    return [R.head(T("заблокировать?", "block?"), { back: R.to(p) }), div("rf-card rf-form", row(p), el("p", {}, T("человек не сможет писать тебе, комментировать и звать в друзья. передумаешь — он будет в чёрном списке", "they won't be able to message you, comment or send requests. changed your mind? they'll be in the blocked list")),
      div("rf-row", btn([icon("block"), T("заблокировать", "block")], async () => { await R.call("PUT", "/me/blocks/" + p.id); R.go("/blocks"); }, "bad"), btn(T("отмена", "cancel"), () => history.back())))];
  });

  const ROLES = { Partner: "пара", "Close bond": "близкая связь", Rival: "соперник", Mentor: "наставник", "Creator/Supporter": "автор и поклонник", Collaborator: "соавтор" };
  R.role = l => T(ROLES[l] ?? l, l);
  route(/^\/relationships\/?$/, async (m, q, ctx) => {
    ctx.head(T("отношения", "relationships"));
    const [me, list] = await Promise.all([R.me(), R.get("/me/relationships")]);
    const part = (title, some, acts) => some.length ? [el("h2", {}, title), some.map(r => { const n = row(r, div("rf-row", acts(r, () => n.remove())), R.role(r.label)); return n; })] : [];
    const drop = (text, ask) => (r, gone) => R.sure(text, ask, async () => { await R.call("DELETE", "/me/relationships/" + r.id); gone(); });
    const parts = [
      part(T("предлагают тебе", "waiting for you"), list.filter(r => !r.accepted && r.recipient_id === me.id), (r, gone) => [btn([icon("check"), T("принять", "accept")], async () => { await R.call("PUT", "/me/relationships/" + r.id); ctx.again(); }, "go"), btn(T("отклонить", "decline"), async () => { await R.call("DELETE", "/me/relationships/" + r.id); gone(); })]),
      part(T("сейчас", "now"), list.filter(r => r.accepted), drop(T("закончить", "end it"), T("точно закончить?", "really end it?"))),
      part(T("ждут ответа", "waiting for an answer"), list.filter(r => !r.accepted && r.recipient_id !== me.id), drop(T("отменить", "take back"), T("точно?", "sure?"))),
    ].flat(3);
    return [R.head(T("отношения", "relationships"), { tabs: mineTabs("/relationships") }), ...(parts.length ? parts : [R.empty(T("пока пусто", "nothing yet"), T("предложить можно из профиля человека", "you can ask from someone's profile"))])];
  });
  route(/^\/relationships\/request\/([^/]+)\/?$/, async (m, q, ctx) => {
    const p = await R.get("/people/" + m[1]), own = R.input("", { maxLength: 35, placeholder: T("или своими словами", "or in your own words") });
    ctx.head(T("отношения", "relationships"));
    const pick = R.select("Partner", Object.keys(ROLES).map(k => [k, R.role(k)]));
    return [R.head(T("кто вы друг другу?", "what are you to each other?"), { back: R.to(p) }), div("rf-card rf-form", row(p), R.field(T("роль", "role"), pick), own,
      el("small", {}, T("будет видно в обоих профилях, когда человек согласится", "shows on both profiles once they say yes")), btn(T("предложить", "ask"), async () => { await R.call("POST", "/me/relationships", { user_id: p.id, label: own.value.trim() || pick.value }); R.toast(T("отправлено", "sent")); R.go("/relationships"); }, "go"))];
  });

  // ---- activity
  const WHAT = { blog: ["запись", "post"], bulletin: ["бюллетень", "bulletin"], forum: ["тему", "topic"], layout: ["лейаут", "layout"], profile: ["профиль", "profile"], feed: ["запись", "post"] };
  const deed = n => {
    const [w, a] = n.kind.split("."), x = T(...(WHAT[w] || WHAT.feed));
    return {
      "friend.request": T("зовёт в друзья", "wants to be friends"), "friend.accepted": T("теперь у тебя в друзьях", "accepted your request"),
      "relationship.request": T("предлагает отношения", "sent you a relationship request"), "relationship.accepted": T("теперь с тобой в отношениях", "accepted your relationship request"), "relationship.declined": T("отклоняет запрос на отношения", "declined your relationship request"),
      mention: T("упоминает тебя", "mentioned you"), "blog.subscribed": T("подписан на твой блог", "subscribed to your blog"),
    }[n.kind] ?? (a === "reply" ? T("отвечает на твой комментарий", "replied to your comment") : a === "liked" ? T("лайк: ", "liked your ") + x : a === "comment" ? T("комментирует ", "commented on your ") + x : T("что-то новое", "something new"));
  };
  const SIGN = { reply: "reply", liked: "heart", comment: "talk", subscribed: "sub", request: "user", accepted: "check", mention: "talk" };
  route(/^\/activity\/?$/, async (m, q, ctx) => {
    ctx.head(T("активность", "activity"));
    const cat = ["friends", "relationships"].includes(q.get("category")) ? q.get("category") : "activity", counts = await R.get("/notifications/summary", 0).catch(() => ({}));
    let before = null;
    const unread = [];
    const load = async () => {
      const d = await R.get(`/notifications?category=${cat}` + (before ? "&before=" + encodeURIComponent(before) : ""), 0);
      before = d.next_before;
      const unseen = d.items.filter(n => !n.seen_at).map(n => n.id);
      if (unseen.length && document.visibilityState === "visible") R.call("POST", "/notifications/ack", { ids: unseen, state: "seen" }).catch(() => {});
      return { items: d.items, more: !!before };
    };
    const tab = (t, k) => [[t, counts[k] ? el("i", { textContent: counts[k] }) : ""], k === "activity" ? "/activity" : "/activity?category=" + k, cat === k];
    return [
      R.head(T("активность", "activity"), {
        tabs: [tab(T("всё", "everything"), "activity"), tab(T("друзья", "friends"), "friends"), tab(T("отношения", "relationships"), "relationships")],
        button: btn([icon("check"), T("прочитать всё", "mark all read")], async () => {
          for (let i = 0; i < unread.length; i += 100) await R.call("POST", "/notifications/ack", { ids: unread.slice(i, i + 100), state: "read" });
          ctx.again();
        }),
      }),
      R.feed(load, n => {
        if (!n.read_at) unread.push(n.id);
        const a = link(n.path || "/activity", "rf-card rf-note-row" + (n.read_at ? "" : " new"),
          R.face({ ...n, id: n.actor_id }, 42), el("span", { className: "rf-sign" }, icon(SIGN[n.kind.split(".")[1]] || "talk")),
          div("", el("p", {}, n.service_message ? n.service_message : [el("b", {}, R.name(n)), " ", deed(n)]), el("small", {}, R.when(n.created_at))));
        // the list doesn't bring faces, the profile does
        if (!n.avatar_id && n.actor_id) R.get("/people/" + n.actor_id, 600000).then(p => p.avatar_id && a.querySelector(".rf-face")?.replaceWith(R.face(p, 42))).catch(() => {});
        a.addEventListener("click", () => { if (!n.read_at) R.call("POST", "/notifications/ack", { ids: [n.id], state: "read" }).catch(() => {}); });
        return a;
      }, { none: R.empty(T("тут пока тихо", "quiet so far")) }),
    ];
  });

  // ---- a new chat
  route(/^\/messenger\/new\/?$/, (m, q, ctx) => {
    ctx.head(T("новая беседа", "new chat"));
    const hold = div("rf-stack");
    const draw = async v => {
      const list = await (v ? R.get("/people?" + new URLSearchParams({ q: v.slice(0, 80), limit: 24 })) : R.get("/chat/candidates?view=online").then(l => l.length ? l : R.get("/chat/candidates?view=all")));
      hold.replaceChildren(...(list.length ? list.map(p => row(p, R.write(p))) : [R.empty(T("никого не нашлось", "nobody found"))]));
    };
    draw("").catch(e => hold.replaceChildren(R.empty(e.message)));
    return [R.head(T("кому пишем?", "who are we writing to?"), { back: "/messenger" }), finder("", v => draw(v).catch(e => R.toast(e.message, true)), T("имя или ник", "a name or a username")), hold];
  });
})();
