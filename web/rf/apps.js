// games and apps. SpaceTen hosts the launch page and asks for access itself.
(() => {
  const st = window.__st, R = st?.rf;
  if (!R) return;
  const { T, el, div, btn, icon, link, route } = R;
  const title = () => T("игры и приложения", "games and apps");
  const groups = () => ({
    games: T("игры", "games"), social: T("общение", "social"), creative: T("творчество", "creative"),
    utilities: T("утилиты", "utilities"), other: T("другое", "other"),
  });
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const path = id => "/apps/" + id;
  const still = document.cookie.split(";").some(s => s.trim() === "spaceten-still-images=1");
  const image = (a, id) => "/api/v1" + path(a.id) + "/images/" + id + (still ? "?still=true" : "");
  const logo = a => uuid.test(a.icon_id) && el("img", { className: "rf-app-logo", src: image(a, a.icon_id), alt: "", loading: "lazy" });
  const support = () => T("нужен значок поддержки", "support badge required");
  const menu = me => btn(icon("more"), b => R.menu(b, [
    me?.is_developer && R.item("edit", T("консоль разработчика", "developer console"), () => R.go("/developer")),
    ["admin", "moderator"].includes(me?.role) && R.item("check", T("проверить приложения", "review apps"), () => R.go("/staff/" + me.role + "/mini-apps")),
    R.item("eye", T("как на сайте", "as on the site"), () => R.original()),
  ].filter(Boolean)), "icon", T("ещё", "more"));

  function card(a, featured, group) {
    const cover = featured && a.screenshot_ids?.[0];
    const main = uuid.test(cover);
    return link(path(a.id), "rf-card rf-app" + (main ? " rf-feature" : ""),
      main && el("img", { className: "rf-app-cover", src: image(a, cover), alt: "" }),
      div("rf-app-copy",
        div("rf-app-by", logo(a), div("", el("h2", { className: "rf-title" }, a.name),
          el("small", {}, [group, a.author_name].filter(Boolean).join(" · ")))),
        a.description && el("p", { className: "rf-cut" }, a.description),
        a.support_required && el("small", {}, icon("lock"), " ", support()),
        main && div("rf-app-more", T("подробнее", "view details"), icon("next"))));
  }

  route(/^\/apps\/?$/, async (_, q, ctx) => {
    ctx.head(title());
    const categories = groups(), category = Object.hasOwn(categories, q.get("category")) ? q.get("category") : "";
    const query = (q.get("q") || "").slice(0, 80);
    const page = Math.min(10000, Math.max(1, parseInt(q.get("page"), 10) || 1));
    const url = (term, group, n = 1) => {
      const p = new URLSearchParams();
      if (term) p.set("q", term);
      if (group) p.set("category", group);
      if (n > 1) p.set("page", n);
      return "/apps" + (p.size ? "?" + p : "");
    };
    const params = new URLSearchParams({ q: query, page });
    if (category) params.set("category", category);
    const [data, me] = await Promise.all([R.get("/apps?" + params), R.me()]);
    const hint = T("найти игру или приложение", "find a game or app");
    const input = R.input(query, { type: "search", placeholder: hint, ariaLabel: hint, maxLength: 80 });
    const form = el("form", { className: "rf-find", role: "search" }, input,
      el("button", { type: "submit", ariaLabel: T("найти", "search") }, icon("search")));
    form.onsubmit = e => { e.preventDefault(); R.go(url(input.value.trim(), category)); };
    input.onsearch = () => { if (!input.value && query) R.go(url("", category)); };
    const tabs = [["", T("все", "all")], ...Object.entries(categories)].map(([key, label]) => [label, url(query, key), category === key]);
    const head = R.head(title(), { tabs, button: div("rf-app-tools", form, menu(me)) });
    head.classList.add("rf-market");
    const items = data.items.filter(a => uuid.test(a.id));
    const next = data.has_more && page < 10000;
    return [
      head,
      items.length ? div("rf-app-grid", items.map((a, i) =>
        card(a, !i && !query && !category && page === 1, categories[a.category]))) :
        div("rf-empty", el("b", {}, query ? T("ничего не нашлось", "no matches") : T("тут пока пусто", "nothing here yet")),
          (query || category || page > 1) && link("/apps", "rf-btn", T("показать все", "show all"))),
      (page > 1 || next) && div("rf-row rf-app-pages",
        page > 1 && link(url(query, category, page - 1), "rf-btn", icon("back"), T("назад", "previous")),
        el("span", {}, String(page)),
        next && link(url(query, category, page + 1), "rf-btn", T("дальше", "next"), icon("next"))),
    ];
  }, { wide: true });

  function gallery(a) {
    const shots = (a.screenshot_ids || []).filter(id => uuid.test(id)).map(id => image(a, id));
    if (!shots.length) return null;
    const label = T("скриншот ", "screenshot ");
    let current = 0;
    const pic = el("img", { src: shots[0], alt: label + "1" });
    const big = el("button", { type: "button", onclick: () => st.view(shots[current], shots),
      ariaLabel: T("открыть на весь экран", "view full size") }, pic);
    const thumbs = shots.map((src, i) => el("button", { type: "button", ariaPressed: i === 0, onclick: () => select(i) },
      el("img", { src, alt: label + (i + 1), loading: "lazy" })));
    function select(i) {
      thumbs[current].ariaPressed = "false";
      current = (i + shots.length) % shots.length;
      pic.src = shots[current];
      pic.alt = label + (current + 1);
      thumbs[current].ariaPressed = "true";
    }
    const box = div("rf-app-shots", big, shots.length > 1 && div("rf-app-thumbs", thumbs));
    box.onkeydown = e => {
      if (e.altKey || e.ctrlKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      select(current + (e.key === "ArrowRight" ? 1 : -1));
      if (e.target !== big) thumbs[current].focus();
    };
    return box;
  }

  function access(a, ctx) {
    if (!a.grant) return null;
    const names = {
      profile: T("профиль spaceten", "spaceten profile"), friends: T("список друзей", "friends list"),
      settings: T("настройки приложения", "app settings"), "game-data": T("данные игры", "game data"),
      achievements: T("достижения", "achievements"),
    };
    return div("rf-app-access rf-box", el("h3", {}, T("доступ к аккаунту", "account access")),
      el("ul", {}, a.grant.scopes.map(k => el("li", {}, Object.hasOwn(names, k) ? names[k] : k))),
      R.sure(T("отключить приложение", "disconnect app"), T("точно отключить?", "disconnect?"), async () => {
        await R.call("DELETE", path(a.id) + "/access");
        ctx.again();
      }, "red"));
  }

  function launch(a, me, ctx) {
    if (!me) return btn(T("войти для запуска", "sign in to launch"), () => {
      // The site's login reads React Router state and returns to this listing.
      history.pushState({ usr: { appReturn: path(a.id) } }, "", "/login");
      R.wake();
    }, "go");
    const start = btn([icon("play"), T("запустить", "launch")], async () => {
      const result = await R.call("POST", path(a.id) + "/launch");
      if (!ctx.alive()) return;
      const play = new URL("/api/v1" + path(a.id) + "/play", location.origin);
      let url;
      try { url = new URL(result?.url, location.origin); } catch {}
      if (url?.origin !== play.origin || url.pathname !== play.pathname || url.username || url.password)
        throw Error(T("сайт вернул незнакомый адрес запуска", "unexpected launch address"));
      // The desktop opens this top-level page in a separate window for this account.
      location.assign(url.href);
    }, "go");
    if (a.support_required && !me.support_badge) start.disabled = true;
    return start;
  }

  route(/^\/apps\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\/?$/i, async ([, id], q, ctx) => {
    const [a, me] = await Promise.all([R.get(path(id), 0), R.me()]);
    if (a.id?.toLowerCase() !== id.toLowerCase()) throw Error(T("не получилось открыть приложение", "couldn't open the app"));
    ctx.head(a.name);
    const head = R.head(title(), { back: "/apps", button: menu(me) });
    const shots = gallery(a);
    const details = div("rf-card rf-app-info",
      div("rf-app-by", logo(a), div("", el("h2", {}, a.name), link("/profile/" + encodeURIComponent(a.author_username), "", a.author_name))),
      launch(a, me, ctx),
      a.support_required && !me?.support_badge && el("small", {}, icon("lock"), " ", support()),
      a.description && el("p", {}, a.description),
      div("rf-app-facts",
        div("", T("раздел", "category"), link("/apps?category=" + encodeURIComponent(a.category), "", groups()[a.category] || a.category)),
        div("", T("версия", "version"), el("span", {}, a.version)),
        a.reviewed_at && div("", T("обновлено", "updated"), el("time", { dateTime: a.reviewed_at, title: R.full(a.reviewed_at) },
          new Date(a.reviewed_at).toLocaleDateString(T("ru-RU", "en-GB")))),
        div("", T("доступ", "access"), el("span", {}, a.support_required ? "SpaceTen Support" : T("всем с аккаунтом", "spaceten members")))),
      access(a, ctx));
    return [head, shots ? div("rf-app-detail", shots, details) : details];
  }, { wide: true });
})();
