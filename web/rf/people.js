// people: browsing and search, friends, requests, favorites, blocks, relationships, and what happened while you were away
(() => {
  const st = window.__st, R = st?.rf;
  if (!R) return;
  const { T, el, div, btn, icon, link, route } = R;
  const fail = (status, text) => { throw Object.assign(new Error(text), { status }); };
  // a lone % in the address isn't a reason to fall over
  const plain = s => { try { return decodeURIComponent(s); } catch { return s; } };
  const come = n => R.move(n, [{ opacity: 0 }, { opacity: 1 }], 160);

  // ---- what you can do with someone
  // one button that knows where things stand: nothing, asked, asked you, friends
  R.friend = (p, cls = "") => {
    const hold = el("span", { className: "rf-hold" });
    // whoever pressed it from the keyboard stays on it, though it's another button now
    const act = (method, to) => async b => {
      const here = document.activeElement === b;
      await R.call(method, "/me/friends/" + p.id);
      p.friendship = to;
      show();
      [...hold.children].forEach(come);
      if (here && document.activeElement === document.body) hold.firstElementChild.focus({ preventScroll: true });
    };
    const drop = act("DELETE", null);
    const show = () => hold.replaceChildren(...[
      p.friendship === "accepted" ? R.sure([icon("check"), T("в друзьях", "friends")], T("убрать из друзей?", "unfriend?"), drop, cls)
        : p.friendship === "outgoing" ? btn(T("заявка отправлена", "request sent"), drop, cls, T("отменить заявку", "take it back"))
          : p.friendship === "incoming" ? [btn([icon("check"), T("принять", "accept")], act("PUT", "accepted"), "go " + cls), btn(icon("close"), drop, "icon " + cls, T("отклонить заявку", "decline the request"))]
            : btn([icon("plus"), T("в друзья", "add friend")], act("PUT", "outgoing"), "go " + cls),
    ].flat());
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
    // it keeps its place but waits to hear how things stand, or a quick click would be for the wrong thing
    b.style.visibility = "hidden";
    R.get(`/people/${id}/blog-subscription`).then(d => { draw(!!d.subscribed); b.removeAttribute("style"); come(b); }).catch(() => b.remove());
    return b;
  };
  R.write = p => btn([icon("talk"), T("написать", "message")], async b => {
    const at = location.href, c = await R.call("POST", "/chat/conversations", { user_id: p.id });
    // you may have gone somewhere else by now
    if (b.isConnected && location.href === at) R.go("/messenger/" + c.id);
  });

  // ---- cards
  // the name next to it is the same link, so the keyboard and a reader skip the face
  const pic = (p, size) => link(R.to(p), { tabIndex: -1, ariaHidden: "true" }, R.face(p, size));
  const about = p => p.status || (p.username ? "@" + p.username : "");
  const card = (p, extra) => div("rf-card rf-person", pic(p, 76), R.user(p), el("small", { className: "rf-cut one" }, about(p)), extra);
  const row = (p, extra, more) => div("rf-card rf-prow", pic(p, 44), div("", R.user(p), el("small", {}, more ?? about(p))), extra);
  // the last one of a list that came whole: instead of a hole the page says it's empty
  const leave = async (n, none) => {
    const box = n.parentElement;
    await R.gone(n);
    if (!box?.isConnected || box.childElementCount) return;
    box.replaceWith(none);
    come(none);
  };
  R.ask = (p, f) => {
    const n = div("rf-ask", pic(p, 36), R.user(p),
      btn(icon("check"), async () => { await R.call("PUT", "/me/friends/" + p.id); R.gone(n); f?.(); R.toast(T("теперь вы друзья", "you're friends now")); }, "icon go", T("принять", "accept")),
      btn(icon("close"), async () => { await R.call("DELETE", "/me/friends/" + p.id); R.gone(n); f?.(); }, "icon", T("отклонить", "decline")));
    return n;
  };
  // what you typed stays with this place in the history, so coming back from someone's profile finds the same people
  const place = () => location.pathname + location.search;
  const typed = () => { const s = history.state?.rfq; return s?.at === place() ? String(s.text) : null; };
  // pressing the tab you're on starts over, with nothing typed
  const over = head => {
    head.addEventListener("click", e => { if (e.target.closest("a")?.href === location.href) history.replaceState({ ...history.state, rfq: null }, ""); });
    return head;
  };
  const finder = (value, f, hint, ctx, wait = 300) => {
    const i = R.input(value, { type: "search", placeholder: hint, ariaLabel: hint, spellcheck: false });
    let t = 0, last = value.trim();
    const run = () => {
      clearTimeout(t);
      const v = i.value.trim();
      // the page could be on its way out already
      if (v === last || !ctx.alive()) return;
      last = v;
      history.replaceState({ ...history.state, rfq: { at: place(), text: v } }, "");
      f(v);
    };
    i.oninput = () => { clearTimeout(t); t = setTimeout(run, wait); };
    i.onkeydown = e => { if (e.key === "Enter" && !e.isComposing) run(); };
    return div("rf-find", icon("search"), i);
  };

  R.searchFeed = (q, ctx, hint, feed) => {
    const hold = div("rf-stack"), text = typed() ?? q.get("q") ?? "";
    const draw = v => R.swap(hold, feed(v));
    draw(text);
    return [finder(text, draw, hint, ctx), hold];
  };

  route(/^\/(browse|search(?:\/([^/]*))?)\/?$/, (m, q, ctx) => {
    ctx.head(T("люди", "people"));
    const view = ["new", "online"].includes(q.get("view")) ? q.get("view") : "all", hold = div("rf-stack");
    let text = typed() ?? q.get("q") ?? plain(m[2] || "");
    const draw = () => R.swap(hold, R.feed(page => R.get("/people?" + new URLSearchParams({ view: text ? "all" : view, page, limit: 24, ...(text ? { q: text.slice(0, 80) } : {}) })), p => card(p), { size: 24, cls: "rf-grid", none: R.empty(T("никого не нашлось", "nobody found")) }));
    draw();
    return [
      over(R.head(T("люди", "people"), { tabs: [[T("все", "everyone"), "/browse", view === "all"], [T("новые", "new"), "/browse?view=new", view === "new"], [T("в сети", "online"), "/browse?view=online", view === "online"]] })),
      finder(text, v => { text = v; draw(); }, T("имя или ник", "a name or a username"), ctx), hold,
    ];
  }, { wide: true });

  route(/^\/friends(?:\/([^/]+)(?:\/search\/([^/]*))?)?\/?$/, async (m, q, ctx) => {
    ctx.head(T("друзья", "friends"));
    const text = typed() ?? plain(m[2] || ""), me = await R.me(), who = m[1] ? plain(m[1]) : me?.id ?? fail(401, T("сначала войди", "log in first")), path = "/people/" + encodeURIComponent(who);
    const [p, all] = await Promise.all([R.get(path), R.get(path + "/friends")]), mine = p.id === me?.id;
    // everyone is here already, so a search only hides the ones who don't fit
    const none = R.empty(all.length ? T("никого не нашлось", "nobody found") : T("друзей пока нет", "no friends yet"));
    const cards = all.map(x => ({ n: card(x), words: (R.name(x) + "\n" + (x.username || "")).toLowerCase() }));
    const draw = v => {
      const s = v.toLowerCase(), back = [];
      let some = false;
      for (const { n, words } of cards) {
        const fits = words.includes(s);
        if (fits && n.hidden) back.push(n);
        n.hidden = !fits;
        some ||= fits;
      }
      none.hidden = some;
      back.slice(0, 24).forEach(come);
    };
    draw(text.trim());
    return [
      over(R.head(mine ? T("друзья", "friends") : T("друзья: ", "friends: ") + R.name(p), { back: mine ? null : R.to(p), sub: R.many(all.length, ["человек", "человека", "человек"], ["person", "people"]), tabs: mine ? mineTabs("/friends") : null })),
      all.length > 12 || text ? finder(text, draw, T("найти среди друзей", "find a friend"), ctx, 60) : null, div("rf-grid", cards.map(c => c.n), none),
    ];
  }, { wide: true });
  const mineTabs = on => [[T("друзья", "friends"), "/friends"], [T("заявки", "requests"), "/requests"], [T("избранное", "favorites"), "/favs"], [T("отношения", "relationships"), "/relationships"], [T("чёрный список", "blocked"), "/blocks"]].map(([t, p]) => [t, p, p === on]);

  route(/^\/requests(\/add\/([^/]+))?\/?$/, async (m, q, ctx) => {
    ctx.head(T("заявки", "requests"));
    if (m[2]) return [R.head(T("заявка в друзья", "friend request"), { back: "/requests" }), await R.get("/people/" + m[2]).then(p => row(p, R.friend(p)))];
    const out = q.get("direction") === "outgoing";
    const get = page => R.get(`/me/requests?direction=${out ? "outgoing" : "incoming"}&page=${page}`);
    // everyone you've answered moves the rest up a place, so the next page has to start that much earlier or it skips people
    let left = 0, size = 0;
    const load = async page => {
      const was = left, got = [];
      let d;
      for (let i = size ? Math.max(1, page - Math.ceil(was / size)) : page; i <= page; i++) got.push(...(d = await get(i)).items);
      size ||= got.length;
      left -= was;
      return { items: got, more: d.has_more };
    };
    if (!out) load.fresh = async () => (await get(1)).items;
    const answer = (n, p, yes) => async () => {
      await R.call(yes ? "PUT" : "DELETE", "/me/friends/" + p.id);
      left++;
      R.gone(n);
      if (yes) R.toast(T("теперь вы друзья", "you're friends now"));
    };
    return [
      R.head(T("заявки", "requests"), { tabs: mineTabs("/requests") }),
      div("rf-chips", link("/requests", out ? "" : "on", T("ко мне", "to me")), link("/requests?direction=outgoing", out ? "on" : "", T("от меня", "from me"))),
      R.feed(load, p => {
        const n = row(p, null, R.when(p.created_at));
        n.append(out ? btn(T("отменить", "take back"), answer(n, p)) : div("rf-row", btn([icon("check"), T("принять", "accept")], answer(n, p, true), "go"), btn(T("отклонить", "decline"), answer(n, p))));
        return n;
      }, { none: R.empty(out ? T("ты никого не звал", "you haven't asked anyone") : T("новых заявок нет", "no new requests")) }),
    ];
  });

  route(/^\/favs\/?$/, async (m, q, ctx) => {
    ctx.head(T("избранное", "favorites"));
    const layouts = page => R.get("/entries?kind=layout&compact=true&mark=favorite&page=" + page);
    const [people, looks] = await Promise.all([R.get("/me/favorites"), layouts(1).catch(() => [])]);
    const none = R.empty(T("пока никого", "nobody yet"), T("добавь человека звёздочкой в его профиле", "add someone with the star on their profile"));
    return [
      R.head(T("избранное", "favorites"), { tabs: mineTabs("/favs") }),
      people.length ? div("rf-grid", people.map(p => { const c = card(p, btn(icon("close"), async () => { await R.call("DELETE", "/me/favorites/" + p.id); leave(c, none); }, "icon corner", T("убрать", "remove"))); return c; })) : none,
      looks.length ? [el("h2", {}, T("лейауты", "layouts")), R.feed(layouts, R.layout, { cls: "rf-grid wide" })] : null,
    ].flat();
  }, { wide: true });

  route(/^\/blocks\/?$/, async (m, q, ctx) => {
    ctx.head(T("чёрный список", "blocked"));
    const list = await R.get("/me/blocks"), none = R.empty(T("тут никого", "nobody here"));
    return [
      R.head(T("чёрный список", "blocked"), { tabs: mineTabs("/blocks"), sub: T("они не могут писать тебе и звать в друзья", "they can't message you or send requests") }),
      list.length ? div("rf-list", list.map(p => {
        const n = row(p, btn(T("разблокировать", "unblock"), async () => { await R.call("DELETE", "/me/blocks/" + p.id); leave(n, none); }));
        // their own picture is hidden from you now, the site has a special address for it
        n.querySelector("img")?.setAttribute("src", "/api/v1/media/blocked-avatar/" + encodeURIComponent(p.id));
        return n;
      })) : none,
    ];
  });
  route(/^\/block_user\/?$/, async (m, q, ctx) => {
    const p = await R.get("/people/" + encodeURIComponent(q.get("id") || fail(404)));
    ctx.head(T("блокировка", "block"));
    return [R.head(T("заблокировать?", "block?"), { back: R.to(p) }), div("rf-card rf-form", row(p), el("p", {}, T("человек не сможет писать тебе, комментировать и звать в друзья. передумаешь — он будет в чёрном списке", "they won't be able to message you, comment or send requests. changed your mind? they'll be in the blocked list")),
      div("rf-row", btn([icon("block"), T("заблокировать", "block")], async () => { await R.call("PUT", "/me/blocks/" + p.id); if (ctx.alive()) R.go("/blocks", true); }, "bad"), btn(T("отмена", "cancel"), () => R.back(R.to(p)))))];
  });

  // people can write their own role too, so nothing but ours may be found in here
  const ROLES = { __proto__: null, Partner: "пара", "Close bond": "близкая связь", Rival: "соперник", Mentor: "наставник", "Creator/Supporter": "автор и поклонник", Collaborator: "соавтор" };
  R.role = l => T(ROLES[l] ?? l, l);
  route(/^\/relationships\/?$/, async (m, q, ctx) => {
    ctx.head(T("отношения", "relationships"));
    const [me, list] = await Promise.all([R.me(), R.get("/me/relationships")]);
    const head = R.head(T("отношения", "relationships"), { tabs: mineTabs("/relationships") }), none = R.empty(T("пока пусто", "nothing yet"), T("предложить можно из профиля человека", "you can ask from someone's profile"));
    let all = list.length;
    const part = (title, some, acts) => {
      if (!some.length) return [];
      const h = el("h2", {}, title);
      let left = some.length;
      // the last one takes its title along
      const gone = async n => {
        all--;
        await Promise.all([R.gone(n), --left ? null : R.gone(h)]);
        if (!all) { head.after(none); come(none); }
      };
      return [h, some.map(r => { const n = row(r, div("rf-row", acts(r, () => gone(n))), R.role(r.label)); return n; })];
    };
    const drop = (text, ask) => (r, gone) => R.sure(text, ask, async () => { await R.call("DELETE", "/me/relationships/" + r.id); gone(); });
    const parts = [
      part(T("предлагают тебе", "waiting for you"), list.filter(r => !r.accepted && r.recipient_id === me.id), (r, gone) => [btn([icon("check"), T("принять", "accept")], async () => { await R.call("PUT", "/me/relationships/" + r.id); ctx.again(); }, "go"), btn(T("отклонить", "decline"), async () => { await R.call("DELETE", "/me/relationships/" + r.id); gone(); })]),
      part(T("сейчас", "now"), list.filter(r => r.accepted), drop(T("закончить", "end it"), T("точно закончить?", "really end it?"))),
      part(T("ждут ответа", "waiting for an answer"), list.filter(r => !r.accepted && r.recipient_id !== me.id), drop(T("отменить", "take back"), T("точно?", "sure?"))),
    ].flat(3);
    return [head, ...(parts.length ? parts : [none])];
  });
  route(/^\/relationships\/request\/([^/]+)\/?$/, async (m, q, ctx) => {
    const p = await R.get("/people/" + m[1]), own = R.input("", { maxLength: 35, placeholder: T("или своими словами", "or in your own words") });
    ctx.head(T("отношения", "relationships"));
    const pick = R.select("Partner", Object.keys(ROLES).map(k => [k, R.role(k)]));
    const send = btn(T("предложить", "ask"), async () => { await R.call("POST", "/me/relationships", { user_id: p.id, label: own.value.trim() || pick.value }); R.toast(T("отправлено", "sent")); if (ctx.alive()) R.go("/relationships", true); }, "go");
    own.onkeydown = e => { if (e.key === "Enter" && !e.isComposing) send.click(); };
    return [R.head(T("кто вы друг другу?", "what are you to each other?"), { back: R.to(p) }), div("rf-card rf-form", row(p), R.field(T("роль", "role"), pick), own,
      el("small", {}, T("будет видно в обоих профилях, когда человек согласится", "shows on both profiles once they say yes")), send)];
  });

  // ---- activity
  const WHAT = { blog: ["запись", "post"], bulletin: ["бюллетень", "bulletin"], forum: ["тему", "topic"], layout: ["лейаут", "layout"], profile: ["профиль", "profile"], feed: ["запись", "post"] };
  const deed = R.notificationText = n => {
    const [w, a] = String(n.kind).split("."), x = T(...(WHAT[w] || WHAT.feed));
    return {
      "friend.request": T("зовёт в друзья", "wants to be friends"), "friend.accepted": T("теперь у тебя в друзьях", "accepted your request"),
      "relationship.request": T("предлагает отношения", "sent you a relationship request"), "relationship.accepted": T("теперь с тобой в отношениях", "accepted your relationship request"), "relationship.declined": T("отклоняет запрос на отношения", "declined your relationship request"),
      mention: T("упоминает тебя", "mentioned you"), "blog.subscribed": T("подписан на твой блог", "subscribed to your blog"),
    }[n.kind] ?? (a === "reply" ? T("отвечает на твой комментарий", "replied to your comment") : a === "liked" ? T("лайк: ", "liked your ") + x : a === "comment" ? T("комментирует ", "commented on your ") + x : T("что-то новое", "something new"));
  };
  const SIGN = { reply: "reply", liked: "heart", comment: "talk", subscribed: "sub", request: "user", accepted: "check", mention: "talk" };
  route(/^\/activity\/?$/, async (m, q, ctx) => {
    ctx.head(T("активность", "activity"));
    const cat = ["friends", "relationships"].includes(q.get("category")) ? q.get("category") : "activity";
    const list = before => R.get(`/notifications?category=${cat}` + (before ? "&before=" + encodeURIComponent(before) : ""), 0), sum = () => R.get("/notifications/summary", 0).catch(() => null);
    const ack = (ids, state) => R.call("POST", "/notifications/ack", { ids, state });
    let before = null;
    const unread = new Map(), badge = {};
    const read = id => { unread.get(id)?.classList.remove("new"); unread.delete(id); };
    const see = items => {
      const ids = items.filter(n => !n.seen_at).map(n => n.id), tell = () => ack(ids, "seen").catch(() => {});
      if (!ids.length) return items;
      // it can load while the window is still hidden: then you see them when it comes up
      if (document.visibilityState === "visible") tell(); else document.addEventListener("visibilitychange", () => { if (ctx.alive()) tell(); }, { once: true });
      return items;
    };
    const load = async () => {
      const d = await list(before);
      before = d.next_before;
      return { items: see(d.items), more: !!before };
    };
    load.fresh = async () => see((await list()).items);
    const tab = (t, k) => [[t, badge[k] = el("i")], k === "activity" ? "/activity" : "/activity?category=" + k, cat === k];
    const draw = c => { if (c) for (const k in badge) { badge[k].textContent = c[k] || ""; badge[k].hidden = !c[k]; } };
    const asked = sum();
    const feed = R.feed(load, n => {
      const who = { ...n, id: n.actor_id }, to = /^\/(?![/\\])/.test(n.path || "") ? n.path : n.username || n.actor_id ? R.to(who) : "/activity";
      const a = link(to, "rf-card rf-note-row" + (n.read_at ? "" : " new"),
        R.face(who, 42), el("span", { className: "rf-sign" }, icon(SIGN[String(n.kind).split(".")[1]] || "talk")),
        div("", el("p", {}, n.service_message ? n.service_message : [el("b", {}, R.name(n)), " ", deed(n)]), el("small", {}, R.when(n.created_at))));
      if (!n.read_at) unread.set(n.id, a);
      // the list doesn't bring faces, the profile does
      if (!n.avatar_id && n.actor_id) R.get("/people/" + n.actor_id, 600000).then(p => p.avatar_id && a.querySelector(".rf-face")?.replaceWith(R.face(p, 42))).catch(() => {});
      a.addEventListener("click", () => { if (unread.has(n.id)) { read(n.id); ack([n.id], "read").catch(() => {}); } });
      return a;
    }, { none: R.empty(T("тут пока тихо", "quiet so far")) });
    const head = R.head(T("активность", "activity"), {
      tabs: [tab(T("всё", "everything"), "activity"), tab(T("друзья", "friends"), "friends"), tab(T("отношения", "relationships"), "relationships")],
      button: btn([icon("check"), T("прочитать всё", "mark all read")], async () => {
        const ids = [...unread.keys()];
        // all means the ones further down too: go on till a page has nothing unread
        for (let at = before, i = 0; at && i < 10; i++) {
          const d = await list(at), more = d.items.filter(n => !n.read_at).map(n => n.id);
          if (!more.length) break;
          ids.push(...more);
          at = d.next_before;
        }
        if (!ids.length) return R.toast(T("всё уже прочитано", "everything's read already"));
        for (let i = 0; i < ids.length; i += 100) {
          const some = ids.slice(i, i + 100);
          await ack(some, "read");
          some.forEach(read);
        }
        draw(await sum());
      }),
    });
    draw({});
    draw(await asked);
    return [head, feed];
  });

  // ---- a new chat
  route(/^\/messenger\/new\/?$/, (m, q, ctx) => {
    ctx.head(T("новая беседа", "new chat"));
    const hold = div("rf-stack");
    let me = null;
    const people = async (v, page) => {
      me ??= await R.me().catch(() => null);
      if (v) return R.get("/people?" + new URLSearchParams({ q: v.slice(0, 80), page, limit: 24 }));
      const on = await R.get("/chat/candidates?view=online");
      return on.length ? on : R.get("/chat/candidates?view=all");
    };
    const draw = v => R.swap(hold, R.feed(page => people(v, page), p => p.id === me?.id ? null : row(p, R.write(p)), { size: 24, none: R.empty(T("никого не нашлось", "nobody found")) }));
    const text = typed() ?? "";
    draw(text);
    return [R.head(T("кому пишем?", "who are we writing to?"), { back: "/messenger" }), finder(text, draw, T("имя или ник", "a name or a username"), ctx), hold];
  });
})();
