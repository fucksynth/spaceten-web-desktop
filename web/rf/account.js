// your own stuff: the profile's texts and code, status, photo, links, the account's settings, and reports
(() => {
  const st = window.__st, R = st?.rf;
  if (!R) return;
  const { T, el, div, btn, icon, link, route } = R;
  const tabs = on => [[T("тексты и код", "texts and code"), "/edit_profile"], [T("статус", "status"), "/edit_status"], [T("фото", "photo"), "/edit_photo"], [T("ссылки", "links"), "/edit_links"]].map(([t, p]) => [t, p, p === on]);
  const mine = async () => {
    const me = await R.me();
    if (!me) throw Object.assign(Error(T("сначала войди", "log in first")), { status: 401 });
    return R.get("/people/" + me.id, 0);
  };
  const save = async d => {
    await R.call("PATCH", "/me/profile", d);
    st.hello?.().catch(() => {});
    R.toast(T("сохранено", "saved"));
  };

  route(/^\/edit_profile\/?$/, async (m, q, ctx) => {
    ctx.head(T("профиль", "profile"));
    const p = await mine(), was = {}, boxes = {}, form = div("rf-card rf-form");
    const area = (k, label, max, props = {}) => { was[k] = (p[k] || "").replace(/\r\n?/g, "\n"); return R.field(label, boxes[k] = R.area(was[k], { maxLength: max, ...props })); };
    const look = div("rf-trial");
    const now = () => Object.fromEntries(Object.entries(boxes).map(([k, b]) => [k, b.value]));
    // the real profile page, with what you've typed so far. nothing is saved until you say so
    const show = async () => {
      const friends = await R.get(`/people/${p.id}/friends?limit=8`).catch(() => []), { host } = R.profilePage({ ...p, ...now(), comment_count: 0, can_comment: false }, { id: p.id }, friends, [], []);
      look.replaceChildren(host);
      look.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const layout = q.get("layout"), tender = R.check(p.sensitive_content, v => save({ sensitive_content: v }));
    form.append(
      area("about", T("обо мне", "about me"), 6000, { rows: 4 }), area("meet", T("с кем хочу познакомиться", "who i'd like to meet"), 6000, { rows: 3 }),
      el("details", {}, el("summary", { textContent: T("интересы", "interests") }), div("rf-two", area("interests_general", T("общее", "general"), 3000), area("interests_music", T("музыка", "music"), 3000), area("interests_movies", T("кино", "movies"), 3000), area("interests_television", T("сериалы и тв", "television"), 3000), area("interests_books", T("книги", "books"), 3000), area("interests_heroes", T("герои", "heroes"), 3000))),
      el("details", { open: !!layout || !!p.html_css_code }, el("summary", { textContent: T("код темы (html и css)", "theme code (html and css)") }), area("html_css_code", T("тот же код, что и на сайте: старые темы подходят как есть", "the same code as on the site, old themes fit as they are"), 24000, { className: "rf-in code", spellcheck: false, rows: 12 })),
      el("label", { className: "rf-line" }, tender, T("чувствительный профиль: перед показом людей предупредят", "sensitive profile: people get a warning before they see it")),
      div("rf-row", btn(T("сохранить", "save"), async () => {
        const d = Object.fromEntries(Object.entries(now()).filter(([k, v]) => v !== was[k]));
        if (!Object.keys(d).length) return R.toast(T("ничего не поменялось", "nothing changed"));
        await save(d);
        Object.assign(was, d);
      }, "go"), btn([icon("eye"), T("посмотреть", "preview")], show), btn([icon("brush"), T("открыть студию", "open the studio")], () => st.design?.(), "", "ctrl+e")));
    if (layout) R.get(`/entries/${layout}?kind=layout`).then(e => {
      const b = boxes.html_css_code, code = /<[a-z]/i.test(e.body) ? e.body : `<style>\n${e.body}\n</style>`;
      const next = (b.value.trim() ? b.value.trimEnd() + "\n\n" : "") + code;
      if (next.length > 24000) return R.toast(T("лейаут не влезает вместе с твоим кодом", "the layout doesn't fit next to your code"), true);
      b.value = next;
      b.dispatchEvent(new Event("input"));
      show();
    }).catch(e => R.toast(e.message, true));
    return [R.head(T("мой профиль", "my profile"), { back: R.to(p), tabs: tabs("/edit_profile") }), form, look];
  });

  route(/^\/edit_status\/?$/, async (m, q, ctx) => {
    ctx.head(T("статус", "status"));
    const p = await mine(), s = R.input(p.status, { maxLength: 280 }), mood = R.input(p.mood, { maxLength: 60 }), intro = R.input(p.intro, { maxLength: 120 });
    return [R.head(T("мой профиль", "my profile"), { back: R.to(p), tabs: tabs("/edit_status") }), div("rf-card rf-form",
      R.field(T("чем занят", "status"), s, T("видно под ником в чатах", "shows under your name in chats")), R.field(T("настроение", "mood"), mood), R.field(T("пара слов о себе", "a few words about you"), intro),
      btn(T("сохранить", "save"), () => save({ status: s.value.trim(), mood: mood.value.trim(), intro: intro.value.trim() }), "go"))];
  });

  route(/^\/edit_photo\/?$/, async (m, q, ctx) => {
    ctx.head(T("фото", "photo"));
    const p = await mine(), box = div("rf-card rf-form rf-photo"), pick = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif", hidden: true });
    const put = async file => {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file?.type) || file.size > 10 << 20) throw Error(T("только jpg, png, webp или gif до 10 мб", "only jpg, png, webp or gif up to 10 mb"));
      R.toast(T("загружаю…", "uploading…"));
      await save({ avatar_id: await st.upload(file) });
      ctx.again();
    };
    pick.onchange = () => put(pick.files[0]).catch(e => R.toast(e.message, true));
    box.addEventListener("dragover", e => e.preventDefault());
    box.addEventListener("drop", e => { e.preventDefault(); put(e.dataTransfer.files[0]).catch(x => R.toast(x.message, true)); });
    box.append(R.face(p, 200), el("small", {}, T("выбери файл или просто перетащи его сюда", "pick a file or just drop it here")),
      div("rf-row", btn([icon("clip"), T("выбрать фото", "pick a photo")], () => pick.click(), "go"), p.avatar_id && R.sure([icon("trash"), T("убрать", "remove")], T("точно убрать?", "really remove?"), async () => { await save({ avatar_id: null }); ctx.again(); })), pick);
    return [R.head(T("мой профиль", "my profile"), { back: R.to(p), tabs: tabs("/edit_photo") }), box];
  });

  route(/^\/edit_links\/?$/, async (m, q, ctx) => {
    ctx.head(T("ссылки", "links"));
    const p = await mine(), list = div("rf-links"), form = div("rf-card rf-form");
    const row = (l = {}) => { const r = div("rf-row", R.input(l.label, { placeholder: T("название", "name"), maxLength: 40 }), R.input(l.url, { placeholder: "https://…", spellcheck: false }), btn(icon("close"), () => r.remove(), "icon", T("убрать", "remove"))); list.append(r); };
    (p.links?.length ? p.links : [{}]).forEach(row);
    form.append(list, div("rf-row", btn([icon("plus"), T("ещё ссылка", "one more")], () => row()), btn(T("сохранить", "save"), async () => {
      const links = [...list.children].map(r => { const [a, b] = r.querySelectorAll("input"); return { label: a.value.trim(), url: b.value.trim() }; }).filter(l => l.label || l.url);
      for (const l of links) if (!l.label || !/^https?:\/\/\S+\.\S+/.test(l.url)) throw Error(T("нужны название и адрес с https://", "a name and an address with https:// are needed"));
      await R.call("PUT", "/me/links", { links });
      R.toast(T("сохранено", "saved"));
    }, "go")));
    return [R.head(T("мой профиль", "my profile"), { back: R.to(p), tabs: tabs("/edit_links") }), form];
  });

  // ---- the account
  const agent = s => {
    const os = /Windows/.test(s) ? "windows" : /Android/.test(s) ? "android" : /iPhone|iPad/.test(s) ? "ios" : /Mac/.test(s) ? "mac" : /Linux/.test(s) ? "linux" : "", b = /Edg\//.test(s) ? "edge" : /Firefox/.test(s) ? "firefox" : /Chrome/.test(s) ? "chrome" : /Safari/.test(s) ? "safari" : "";
    return [b, os].filter(Boolean).join(" · ") || String(s || "?").slice(0, 60);
  };
  const line = (title, about, what) => div("rf-set", div("", el("b", {}, title), about && el("small", {}, about)), what);
  route(/^\/settings\/?$/, async (m, q, ctx) => {
    ctx.head(T("аккаунт", "account"));
    const [a, sessions, n] = await Promise.all([R.get("/auth/account", 0), R.get("/auth/sessions", 0), R.get("/notifications/settings", 0).catch(() => null)]);
    const set = k => v => R.call("PATCH", "/me/profile", { [k]: v });
    const who = k => { const s = R.select(a[k], [["everyone", T("все", "everyone")], ["friends", T("друзья", "friends")], ["none", T("никто", "nobody")]]); s.onchange = () => set(k)(s.value).then(() => { a[k] = s.value; }, e => { s.value = a[k]; R.toast(e.message, true); }); return s; };
    const box = (title, ...x) => el("section", { className: "rf-card rf-form" }, el("h2", {}, title), x);

    // a change of email, name or password. the site may send a code to your mail, then it asks for that too
    const pass = (p = {}) => el("input", { className: "rf-in", type: "password", autocomplete: "current-password", ...p });
    const name = R.input("", { placeholder: T("новое имя", "a new name") }), nick = R.input(a.username, { spellcheck: false }), mail = R.input("", { type: "email", placeholder: a.email, spellcheck: false }), fresh = pass({ autocomplete: "new-password", minLength: 12, maxLength: 128, placeholder: T("от 12 символов", "12 characters or more") }), cur = pass(), factor = R.input("", { inputMode: "numeric", maxLength: 12 });
    const hold = div("");
    const change = btn(T("сохранить", "save"), async () => {
      if (!cur.value) { cur.focus(); throw Error(T("нужен текущий пароль", "your current password is needed")); }
      if (fresh.value && fresh.value.length < 12) throw Error(T("новый пароль короче 12 символов", "the new password is under 12 characters"));
      const r = await R.call("PATCH", "/auth/account", { current_password: cur.value, new_password: fresh.value || null, email: mail.value.trim() || null, username: nick.value.trim() !== a.username ? nick.value.trim() : null, display_name: name.value.trim() || null, verify_email: false, factor: factor.value.trim() || null });
      const done = () => { cur.value = fresh.value = ""; R.forget(); st.hello?.().catch(() => {}); R.toast(T("сохранено", "saved")); ctx.again(); };
      if (!r?.ticket) return done();
      const code = R.input("", { autocomplete: "one-time-code" });
      hold.replaceChildren(R.field(T("код из письма", "the code from your mail"), code), btn(T("подтвердить", "confirm"), async () => { await R.call("POST", "/auth/account/confirm", { ...r, code: code.value.trim() }); done(); }, "go"));
      code.focus();
    }, "go");
    const kinds = { messages: T("сообщения", "messages"), friends: T("друзья", "friends"), relationships: T("отношения", "relationships"), activity: T("комментарии, лайки, упоминания", "comments, likes, mentions"), previews: T("показывать текст", "show the text") };
    return [
      R.head(T("аккаунт", "account"), { sub: T("это настройки самого spaceten. настройки программы — по шестерёнке в панели", "these are spaceten's own settings. the app's settings are behind the gear in the panel") }),
      box(T("кто что видит", "privacy"),
        line(T("закрытый профиль", "private profile"), T("видят только друзья", "only friends can see it"), R.check(a.private, set("private"))), line(T("показывать, что я в сети", "show when i'm online"), "", R.check(a.show_presence, set("show_presence"))),
        line(T("кто пишет в личку", "who can message me"), "", who("message_policy")), line(T("кто комментирует профиль", "who can comment on my profile"), "", who("comment_policy")), link("/blocks", "rf-btn", icon("block"), T("чёрный список", "blocked people"))),
      n && box(T("уведомления сайта", "the site's notifications"), Object.entries(kinds).map(([k, t]) => line(t, "", R.check(n[k], async v => { await R.call("PUT", "/notifications/settings", { ...n, [k]: v }); n[k] = v; })))),
      box(T("имя, почта, пароль", "name, email, password"), div("rf-two", R.field(T("имя", "name"), name), R.field(T("ник", "username"), nick), R.field(T("почта", "email"), mail), R.field(T("новый пароль", "new password"), fresh)),
        div("rf-two", R.field(T("текущий пароль", "current password"), cur, T("без него сайт ничего не меняет", "the site changes nothing without it")), a.two_factor_enabled && R.field(T("код из приложения", "code from the app"), factor)), hold, change),
      box(T("где ты вошёл", "where you're logged in"), sessions.map(s => line(agent(s.device), (s.current ? T("это устройство · ", "this device · ") : "") + T("вход ", "since ") + R.full(s.created_at), s.current ? null : R.sure(T("выйти", "log out"), T("точно?", "sure?"), async () => { await R.call("DELETE", "/auth/sessions/" + s.id); ctx.again(); })))),
      box(T("ещё", "more"), el("p", {}, T("вход по коду, вход по qr и удаление аккаунта открываются на странице сайта", "two-factor login, qr login and deleting the account open on the site's page")), btn(T("открыть страницу сайта", "open the site's page"), () => R.original())),
    ];
  });
  route(/^\/settings\/notifications\/?$/, () => { R.go("/settings"); return null; });

  // ---- reports
  const WHY = { rules: ["нарушает правила", "breaks the rules"], illegal: ["незаконное", "illegal"], copyright: ["чужая работа без спроса", "copyright"], child_safety: ["безопасность детей", "child safety"], privacy: ["личные данные", "private information"] };
  route(/^\/report\/(profile|user|avatar|comment|blog|bulletin|forum|layout)\/([\w-]+)\/?$/, async (m, q, ctx) => {
    ctx.head(T("жалоба", "report"));
    const [, type, id] = m, why = R.select("rules", Object.entries(WHY).map(([k, v]) => [k, T(...v)])), text = R.area("", { rows: 4, maxLength: 4000, placeholder: T("что не так", "what's wrong") }), honest = R.check(false), person = /^(profile|user|avatar)$/.test(type);
    const full = R.input(), country = R.input(), law = div("rf-two", R.field(T("имя полностью", "full name"), full), R.field(T("страна", "country"), country));
    const show = () => { law.hidden = !["illegal", "copyright"].includes(why.value); };
    why.onchange = show;
    show();
    return [R.head(T("пожаловаться", "report"), { sub: T("уйдёт модераторам spaceten", "goes to spaceten's moderators") }), div("rf-card rf-form", R.field(T("причина", "reason"), why), R.field(T("подробнее", "details"), text), law,
      el("label", { className: "rf-line" }, honest, T("всё, что я написал, правда", "everything i wrote is true")), div("rf-row", btn(T("отправить", "send"), async () => {
        if (!text.value.trim()) { text.focus(); throw Error(T("напиши, что не так", "say what's wrong")); }
        if (!honest.checked) throw Error(T("поставь галочку", "tick the box"));
        const r = await R.call("POST", "/reports", { [person ? "account_id" : type === "comment" ? "comment_id" : "entry_id"]: id, category: why.value, reason: text.value.trim(), profile_target: person ? (type === "avatar" ? "avatar" : "profile") : null, content_url: null, contact_email: null, full_name: full.value.trim() || null, country: country.value.trim() || null, good_faith: true, related_case: null });
        R.root.querySelector(".rf-form").replaceChildren(R.empty(T("отправлено, спасибо", "sent, thank you"), r?.case_code ? T("номер: ", "case: ") + r.case_code : ""));
      }, "go"), btn(T("отмена", "cancel"), () => history.back())))];
  });
})();
