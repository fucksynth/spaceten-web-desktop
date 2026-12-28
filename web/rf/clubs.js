// clubs. the address uses the club's username, the feed and the editor use its id
(() => {
  const st = window.__st, R = st?.rf;
  if (!R) return;
  const { T, el, div, btn, icon, route, link } = R;
  const path = c => "/club/" + encodeURIComponent(c.username);
  const api = c => "/clubs/" + encodeURIComponent(c.username);
  const category = c => "/clubs/category/" + encodeURIComponent(c.slug);
  const picture = (c, size) => R.face({ display_name: c.name, avatar_id: c.avatar_id }, size);
  const count = c => R.many(c.members ?? 0, ["участник", "участника", "участников"], ["member", "members"]);
  const manages = c => c.state === "active" && (c.role === "owner" || c.role === "editor");
  const locked = c => c.private && !c.role;
  const visible = c => manages(c) || !locked(c) && !c.hide_members;
  const writes = c => c.state === "active" && !locked(c) && (manages(c) || c.posting === "everyone" || c.role && c.posting === "members");
  const role = p => p.role === "owner" ? T("владелец", "owner") : p.role === "editor" ? T("редактор", "editor") : T("участник", "member");
  const original = () => R.item("eye", T("как на сайте", "as on the site"), () => R.original());
  const menu = items => btn(icon("more"), b => R.menu(b, [...items(), original()]), "icon", T("ещё", "more"));
  const login = () => link("/login", "rf-btn go", T("войти", "log in"));
  const all = () => T("клубы", "clubs");
  // only the site's section names. a club's own name and description stay as written
  const sectionsRu = new Map([
    ["general", "общее"], ["personal", "личное"], ["creative-projects", "творческие проекты"],
    ["technology", "технологии"], ["arts-and-culture", "искусство и культура"], ["reviews", "обзоры"],
    ["tutorials", "инструкции"], ["travel", "путешествия"], ["life-and-relationships", "жизнь и отношения"],
    ["learning-and-careers", "учёба и карьера"], ["health-and-fitness", "здоровье и спорт"], ["food-and-recipes", "еда и рецепты"],
    ["music-and-entertainment", "музыка и развлечения"], ["hobbies-and-collections", "хобби и коллекции"],
    ["art-and-photography", "рисунки и фото"], ["automotive", "автомобили"], ["blogging", "блоги"],
    ["books-and-stories", "книги и рассказы"], ["dreams-and-the-supernatural", "сны и мистика"],
    ["fashion-style-shopping", "мода и стиль"], ["movies-tv-celebrities", "кино, тв и звёзды"],
    ["news-and-politics", "новости и политика"], ["pets-and-animals", "животные"], ["podcasts", "подкасты"],
    ["religion-and-philosophy", "религия и философия"], ["school-college-university", "школа и вуз"],
    ["writing-and-poetry", "проза и стихи"],
  ]);
  const sectionName = c => T(sectionsRu.get(c.slug) || c.category, c.category);
  const cats = async () => (await R.get("/categories/club", 600000)).map(c => ({ ...c, name: T(sectionsRu.get(c.slug) || c.name, c.name) }));
  const feed = (get, draw, none, cls) => R.feed(async page => {
    // the 21st row only tells us there's another page
    const rows = await get(page);
    return { items: rows.slice(0, 20), more: rows.length > 20 && page < 1000 };
  }, draw, { cls, none: R.empty(none) });

  function card(c) {
    const to = path(c);
    const row = div("rf-club-row",
      link(to, { tabIndex: -1, ariaHidden: "true" }, picture(c, 54)),
      div("rf-club-summary",
        div("rf-row", link(to, "rf-title", c.name, R.badge(c)), c.private && icon("lock"),
          c.state === "frozen" && el("small", {}, T("заморожен", "frozen"))),
        c.description && el("p", { className: "rf-cut" }, c.description),
        div("rf-row", c.category && link(category(c), "", sectionName(c)), c.role && el("small", {}, role(c)),
          manages(c) && link(to + "/home", "", T("управление", "manage")))),
      link(visible(c) ? to + "/members" : to, "rf-club-count", count(c)));
    row.onclick = e => { if (!e.target.closest("a,button") && !getSelection()?.toString()) R.go(to); };
    return row;
  }

  route(/^\/clubs(?:\/(mine)|\/category\/([\w-]+))?\/?$/, async (m, q, ctx) => {
    ctx.head(all());
    const mine = !!m[1], slug = m[2] || "";
    const [me, sections] = await Promise.all([R.me(), mine ? [] : cats().catch(() => [])]);
    const head = R.head(all(), {
      button: div("rf-row", R.make(T("создать", "create"), me ? "/clubs/create" : "/login"),
        menu(() => (st.pages?.pins() || []).map(({id, name}) =>
          R.item("pin", T("убрать с панели · ", "unpin · ") + name, () => st.pages.unpin(id))))),
      tabs: [[T("все клубы", "all clubs"), "/clubs", !mine], me && [T("мои клубы", "my clubs"), "/clubs/mine", mine]],
    });
    if (mine && !me) return [head, login()];
    const results = R.searchFeed(q, ctx, T("найти клуб", "find a club"), text => feed(
      page => R.get("/clubs?" + new URLSearchParams({ page, q: text.slice(0, 30), mine, category: slug }), 0),
      card, mine && !text ? T("ты пока не в клубах", "you haven't joined any clubs yet") : T("клубов не нашлось", "no clubs found"), "rf-card rf-club-list"));
    return [head, results[0], !mine && sections.length > 0 && R.chips(sections, "/clubs", slug), results[1]];
  });

  const membership = (c, me, ctx) => {
    if (c.state !== "active") return el("small", {}, T("клуб заморожен", "club frozen"));
    if (!me) return login();
    if (c.role === "owner") return null;
    const act = async () => {
      await R.call("POST", api(c) + "/members", { action: c.role ? "leave" : c.pending ? "cancel" : "join" });
      if (ctx.alive()) ctx.again();
    };
    if (c.role) return R.sure(T("выйти", "leave"), T("выйти из клуба?", "leave this club?"), act, "soft");
    if (c.pending) return btn(T("отменить заявку", "cancel request"), act);
    return btn(c.private ? T("подать заявку", "request to join") : T("вступить", "join"), act, "go");
  };

  function people(c, me, tab, q, ctx) {
    const blocked = tab === "blocked", requests = tab === "requests", manage = tab !== "members";
    const changes = {
      accept: T("принять", "accept"), decline: T("отклонить", "decline"),
      promote: T("сделать редактором", "make editor"), demote: T("снять редактора", "remove editor role"),
      block: T("заблокировать", "block"), unblock: T("разблокировать", "unblock"), remove: T("исключить", "remove"),
    };
    const person = p => {
      const act = async action => {
        await R.call("POST", api(c) + "/members", { action, target: p.id, request_id: requests ? p.request_id : undefined });
        if (ctx.alive()) ctx.again();
      };
      const row = div("rf-card rf-prow", link(R.to(p), "", R.face(p, 44)), div("", R.user(p),
        el("small", {}, "@" + p.username, !requests && !blocked && " · " + role(p))));
      if (requests) {
        row.append(btn(changes.accept, () => act("accept"), "go"), btn(changes.decline, () => act("decline")));
      } else if (manage && me && p.id !== me.id && p.role !== "owner" && (c.role === "owner" || p.role !== "editor")) {
        const actions = blocked ? ["unblock"] : [c.role === "owner" && (p.role === "editor" ? "demote" : "promote"), "remove", "block"].filter(Boolean);
        row.append(btn(icon("more"), b => R.menu(b, actions.map(action =>
          R.sure(changes[action], changes[action] + "?", async () => { R.shut(); await act(action); }, "item"))), "icon", T("ещё", "more")));
      }
      return row;
    };
    if (requests) return feed(page => R.get(api(c) + "/requests?page=" + page, 0), person, T("нет заявок", "no requests"));
    return R.searchFeed(q, ctx, T("имя или ник", "a name or a username"), text => feed(
      page => R.get(api(c) + "/members?" + new URLSearchParams({ page, q: text.slice(0, 30), blocked }), 0),
      person, T("никого не нашлось", "nobody found")));
  }

  route(/^\/club\/([\w-]+)(?:\/(entries\/new|entries|members|home|edit|manage_members|blocked|requests))?\/?$/, async (m, q, ctx) => {
    const [c, me] = await Promise.all([R.get("/clubs/" + m[1], 0), R.me()]);
    const to = path(c), tab = m[2] || "entries", admin = manages(c), requests = admin && c.private && c.role === "owner";
    ctx.head(c.name);
    const more = menu(() => [
      me && (!locked(c) || st.pages?.has(c.id)) && R.item("pin", st.pages?.has(c.id) ? T("убрать с панели","unpin from sidebar") : T("закрепить слева","pin to sidebar"), () => st.pages?.pin(c)),
      R.item("link", T("скопировать ссылку", "copy link"), async () => {
        await navigator.clipboard.writeText(location.origin + to);
        R.toast(T("ссылка скопирована", "link copied"));
      }),
      me && R.item("flag", T("пожаловаться", "report"), () => R.go("/report/club/" + c.id)),
    ]);
    const management = !["entries", "members", "entries/new"].includes(tab);
    const head = R.head(c.name, { back: "/clubs", button: more, tabs: !locked(c) && [
      [T("записи", "entries"), to, tab === "entries"],
      visible(c) && [T("участники", "members"), to + "/members", tab === "members"],
      admin && [T("управление", "manage"), to + "/home", management],
    ] });
    const identity = div("rf-card rf-club-info",
      div("rf-club-line", picture(c, 64), div("rf-club-meta",
        div("rf-row", c.private && icon("lock"), c.category && link(category(c), "", sectionName(c)), R.badge(c)),
        el("small", {}, count(c), c.role && " · " + role(c))),
        me && writes(c) && R.make(T("написать", "write"), to + "/entries/new"), membership(c, me, ctx)),
      !locked(c) && c.description && div("rf-club-about", R.text(c.description)));
    if (locked(c)) {
      if (c.pending) R.live(identity, async () => {
        const next = await R.get(api(c), 10000);
        if (ctx.alive() && (!next.pending || next.role)) ctx.again();
      });
      return [head, identity, R.empty(c.pending ? T("заявка отправлена", "request sent") : T("закрытый клуб", "private club"),
        T("записи видны участникам", "only members can read the posts"))];
    }
    if (tab === "entries/new") return me && writes(c) ? R.clubEditor(c, q, ctx) : [head, identity, me ? R.empty(T("сюда пока нельзя писать", "you can't post here")) : login()];
    if ((management && !admin) || (tab === "requests" && !requests) || (tab === "members" && !visible(c)))
      return [head, R.empty(T("этот раздел закрыт", "this section is private"))];
    if (tab === "edit") return edit(c, ctx);
    if (management) {
      const links = div("rf-chips", [
        [T("настройки", "settings"), "home"], [T("состав", "manage members"), "manage_members"],
        [T("чёрный список", "blocked"), "blocked"], requests && [T("заявки", "requests") + " · " + (c.requests || 0), "requests"],
      ].filter(Boolean).map(([label, name]) => link(to + "/" + name, tab === name ? "on" : "", label)));
      return [head, links, tab === "home" ? div("rf-card rf-stack",
        div("rf-by", picture(c, 56), div("", el("b", {}, c.name), el("small", {}, count(c) + " · " + role(c)))),
        div("rf-row", link(to + "/edit", "rf-btn", icon("edit"), T("изменить клуб", "edit club")),
          link(to + "/edit_photo", "rf-btn", T("фото клуба", "club photo")),
          link(to + "/entries", "rf-btn", T("записи", "entries")))) : people(c, me, tab, q, ctx)];
    }
    if (tab === "members") return [head, people(c, me, tab, q, ctx)];
    const entries = R.entries("blog", { club: c.id });
    const load = async page => {
      const rows = await entries(page);
      if (page === 1 && ctx.alive()) st.pages?.mark(c.id, rows);
      return rows;
    };
    load.fresh = () => load(1);
    const posts = R.feed(load, e => R.post(e, { club: true }), { none: R.empty(T("записей пока нет", "no posts yet")) });
    return [head, identity, posts];
  });

  route(/^\/clubs\/create\/?$/, async (m, q, ctx) => await R.me() ? edit(null, ctx) : login());

  // the site's editor is still there for changing privacy, renewing invite links and deleting a club
  async function edit(c, ctx) {
    const title = c ? T("изменить клуб", "edit club") : T("новый клуб", "new club");
    ctx.head(title);
    const categories = await cats(), back = c ? path(c) + "/home" : "/clubs";
    if (c && !categories.some(x => x.id === c.category_id)) categories.push({ id: c.category_id, name: c.category });
    const name = R.input(c?.name, { maxLength: 30 });
    const username = R.input(c?.private ? "" : c?.username, { maxLength: 15, spellcheck: false, readOnly: c?.role === "editor" });
    const address = R.field(T("адрес клуба", "club address"), username, T("от 2 до 15 латинских букв", "2 to 15 letters, a to z"));
    const section = R.select(c?.category_id || "", [["", T("выбери раздел", "pick a section")], ...categories.map(x => [x.id, x.name])]);
    const about = R.area(c?.description, { rows: 4, maxLength: 6000 });
    const privateClub = R.check(c?.private), hide = R.check(c?.hide_members);
    const posting = R.select(c?.posting ?? "members", [
      ["everyone", T("все", "everyone")], ["members", T("участники", "members")], ["editors", T("владелец и редакторы", "owner and editors")],
    ]);
    const privacy = () => {
      address.hidden = privateClub.checked;
      posting.options[0].disabled = privateClub.checked;
      if (privateClub.checked && posting.value === "everyone") posting.value = "members";
    };
    privateClub.disabled = !!c;
    hide.disabled = posting.disabled = c?.role === "editor";
    privateClub.onchange = privacy;
    privacy();
    const css = R.area(c?.css, { rows: 5, maxLength: 24000, spellcheck: false, className: "rf-in code" });
    const photo = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/gif" });
    const save = btn(c ? T("сохранить", "save") : T("создать клуб", "create club"), async () => {
      const d = { name: name.value.trim(), private: privateClub.checked, description: about.value.trim(),
        posting: posting.value, category_id: section.value, hide_members: hide.checked, css: css.value, regenerate: false };
      if (!d.name || d.name.includes("\t")) { name.focus(); throw Error(T("нужно название", "give the club a name")); }
      if (!d.private) {
        if (!/^[a-zA-Z]{2,15}$/.test(username.value)) { username.focus(); throw Error(T("от 2 до 15 латинских букв", "2 to 15 letters, a to z")); }
        d.username = username.value.toLowerCase();
      }
      if (!d.category_id) { section.focus(); throw Error(T("выбери раздел", "pick a section")); }
      if (d.description.split("\n").length > 200 || d.css.split("\n").length > 800)
        throw Error(T("до 200 строк в описании и 800 в оформлении", "up to 200 lines for the description and 800 for the theme"));
      if (photo.files.length) d.avatar_id = await st.upload(photo.files[0]);
      const updated = await R.call(c ? "PUT" : "POST", c ? api(c) : "/clubs", d);
      if (ctx.alive()) R.go(path(updated), true);
    }, "go");
    return [R.head(title, { back, button: menu(() => []) }), div("rf-card rf-form",
      R.field(T("название", "name"), name), R.field(T("раздел", "section"), section),
      el("label", { className: "rf-line" }, privateClub, T("закрытый клуб, вход по заявке", "private club, approval required")),
      address, R.field(T("описание", "about"), about), R.field(T("фото клуба", "club photo"), photo),
      R.field(T("кто может писать", "who can post"), posting),
      el("label", { className: "rf-line" }, hide, T("скрыть список участников", "hide the member list")),
      c && el("details", {}, el("summary", {}, T("оформление на сайте", "theme on the site")), css),
      div("rf-row", save, btn(T("отмена", "cancel"), () => R.back(back)),
        c && btn(T("все настройки на сайте", "all settings on the site"), () => R.original(), "soft")))];
  }
})();
