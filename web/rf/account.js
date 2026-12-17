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
  const same = () => R.toast(T("ничего не поменялось", "nothing changed"));
  // enter in a one-line field presses the button under it
  const enter = (form, b) => {
    form.addEventListener("keydown", e => {
      if (e.key !== "Enter" || e.isComposing || !e.target.matches("input:not([type=checkbox],[type=file])")) return;
      e.preventDefault();
      e.stopPropagation();
      b.click();
    });
    return form;
  };

  // how many lines the site takes in a field of this size
  const LINES = { 3000: 120, 6000: 200, 24000: 800 };
  route(/^\/edit_profile\/?$/, async (m, q, ctx) => {
    ctx.head(T("профиль", "profile"));
    const p = await mine(), was = {}, boxes = {}, form = div("rf-card rf-form"), layout = R.ID.test(q.get("layout") ?? "") && q.get("layout");
    const area = (k, label, max, props = {}) => { was[k] = (p[k] || "").replace(/\r\n?/g, "\n"); return R.field(label, boxes[k] = R.area(was[k], { maxLength: max, ...props })); };
    const label = boxes.identity_label = R.input(p.identity_label);
    was.identity_label = label.value;
    const look = div("rf-trial");
    const now = () => Object.fromEntries(Object.entries(boxes).map(([k, b]) => [k, b.value]));
    const changed = () => Object.fromEntries(Object.entries(now()).filter(([k, v]) => v !== was[k]));
    const put = (k, v) => { boxes[k].value = v; boxes[k].dispatchEvent(new Event("input")); };
    // the real profile page, with what you've typed so far. nothing is saved until you say so
    const show = async () => {
      const friends = await R.get(`/people/${p.id}/friends?limit=8`).catch(() => []), old = look.firstElementChild;
      // where you were in the last preview is where the next one opens
      const y = old?.shadowRoot?.querySelector("[data-profile-layout-root]")?.scrollTop, { host, root } = R.profilePage({ ...p, ...now(), comment_count: 0, can_comment: false }, { id: p.id }, friends, [], []);
      look.replaceChildren(host);
      if (y) root.scrollTop = y;
      if (!old) R.move(host, [{ opacity: 0 }, { opacity: 1 }]);
      look.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    };

    const tender = R.check(p.sensitive_content, v => save({ sensitive_content: v }));
    const go = btn(T("сохранить", "save"), async () => {
      const d = changed();
      if (!Object.keys(d).length) return same();
      for (const k in d) {
        const b = boxes[k], n = d[k].split("\n").length, max = LINES[b.maxLength];
        if (!(n > max)) continue;
        const fold = b.closest("details");
        if (fold) fold.open = true;
        b.focus();
        throw Error(T(`слишком много строк: ${n}, сайт берёт до ${max}`, `too many lines: ${n}, the site takes up to ${max}`));
      }
      await save(d);
      Object.assign(was, d);
      keep();
      if (note) R.gone(note);
      note = null;
    }, "go");
    form.append(
      area("about", T("обо мне", "about me"), 6000, { rows: 4 }), area("meet", T("с кем хочу познакомиться", "who i'd like to meet"), 6000, { rows: 3 }), R.field(T("кто я", "identity"), label, T("строчка под твоим именем, можно не заполнять", "a line under your name, you can leave it empty")),
      el("details", {}, el("summary", { textContent: T("интересы", "interests") }), div("rf-two", area("interests_general", T("общее", "general"), 3000), area("interests_music", T("музыка", "music"), 3000), area("interests_movies", T("кино", "movies"), 3000), area("interests_television", T("сериалы и тв", "television"), 3000), area("interests_books", T("книги", "books"), 3000), area("interests_heroes", T("герои", "heroes"), 3000))),
      el("details", { open: !!layout || !!p.html_css_code }, el("summary", { textContent: T("код темы (html и css)", "theme code (html and css)") }), area("html_css_code", T("тот же код, что и на сайте: старые темы подходят как есть", "the same code as on the site, old themes fit as they are"), 24000, { className: "rf-in code", spellcheck: false, rows: 12 })),
      el("label", { className: "rf-line" }, tender, T("чувствительный профиль: перед показом людей предупредят", "sensitive profile: people get a warning before they see it")),
      div("rf-row", go, btn([icon("eye"), T("посмотреть", "preview")], show), btn([icon("brush"), T("открыть студию", "open the studio")], () => st.design?.(), "", "ctrl+e")));
    enter(form, go);

    // what you typed and didn't save waits for you, next to what it was typed over: if the profile changed since, it's of no use.
    // not while you try a layout on, or one would pile up on another
    const draftKey = `spaceten-rf-draft:${p.id}:profile`;
    let soon = 0, note = null;
    const keep = () => {
      if (layout) return;
      const d = Object.entries(changed()).map(([k, v]) => [k, [was[k], v]]);
      try { d.length ? localStorage.setItem(draftKey, JSON.stringify(Object.fromEntries(d))) : localStorage.removeItem(draftKey); } catch {}
    };
    form.addEventListener("input", () => { clearTimeout(soon); soon = setTimeout(keep, 400); });
    if (!layout) {
      let d = null;
      try { d = JSON.parse(localStorage.getItem(draftKey)); } catch {}
      const back = Object.keys(boxes).filter(k => Array.isArray(d?.[k]) && d[k][0] === was[k] && typeof d[k][1] === "string");
      back.forEach(k => put(k, d[k][1]));
      if (back.length) {
        note = div("rf-row", el("small", {}, T("тут то, что ты не сохранил в прошлый раз", "this is what you didn't save last time")), btn(T("вернуть как было", "put it back"), () => {
          back.forEach(k => put(k, was[k]));
          keep();
          R.gone(note);
          note = null;
        }, "soft"));
        form.prepend(note);
      }
    }
    if (layout) R.get(`/entries/${layout}?kind=layout`).then(async e => {
      const b = boxes.html_css_code, raw = String(e.body ?? "").replace(/\r\n?/g, "\n").trim(), code = /<[a-z]/i.test(raw) ? raw : `<style>\n${raw}\n</style>`;
      // you can come back to this address after saving, and then it's in there already
      if (!b.value.includes(code)) {
        const next = (b.value.trim() ? b.value.trimEnd() + "\n\n" : "") + code;
        if (next.length > 24000 || next.split("\n").length > LINES[24000]) throw Error(T("лейаут не влезает вместе с твоим кодом", "the layout doesn't fit next to your code"));
        put("html_css_code", next);
      }
      // it may be here sooner than the page itself
      await new Promise(r => setTimeout(r));
      if (ctx.alive()) await show();
    }).catch(e => ctx.alive() && R.toast(e.message, true));
    return [R.head(T("мой профиль", "my profile"), { back: R.to(p), tabs: tabs("/edit_profile") }), form, look];
  });

  route(/^\/edit_status\/?$/, async (m, q, ctx) => {
    ctx.head(T("статус", "status"));
    const p = await mine(), boxes = { status: R.input(p.status, { maxLength: 280 }), mood: R.input(p.mood, { maxLength: 60 }), intro: R.input(p.intro, { maxLength: 120 }) };
    const now = () => Object.fromEntries(Object.entries(boxes).map(([k, b]) => [k, b.value.trim()])), was = now();
    // only what you changed: the song in your mood may have changed by itself while you were here
    const go = btn(T("сохранить", "save"), async () => {
      const d = Object.fromEntries(Object.entries(now()).filter(([k, v]) => v !== was[k]));
      if (!Object.keys(d).length) return same();
      await save(d);
      Object.assign(was, d);
    }, "go");
    return [R.head(T("мой профиль", "my profile"), { back: R.to(p), tabs: tabs("/edit_status") }), enter(div("rf-card rf-form",
      R.field(T("чем занят", "status"), boxes.status, T("видно под ником в чатах", "shows under your name in chats")), R.field(T("настроение", "mood"), boxes.mood), R.field(T("пара слов о себе", "a few words about you"), boxes.intro), go), go)];
  });

  route(/^\/edit_photo\/?$/, async (m, q, ctx) => {
    ctx.head(T("фото", "photo"));
    const p = await mine(), box = div("rf-card rf-form rf-photo"), pick = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif", hidden: true });
    const row = div("rf-row", btn([icon("clip"), T("выбрать фото", "pick a photo")], () => pick.click(), "go"));
    let face = R.face(p, 200), away = null, busy = false;
    const wear = n => { face.replaceWith(n); R.move(n, [{ opacity: 0 }, { opacity: 1 }], 160); face = n; };
    const bare = () => row.append(away = R.sure([icon("trash"), T("убрать", "remove")], T("точно убрать?", "really remove?"), async b => {
      if (busy) throw Error(T("подожди, прошлое фото ещё не готово", "wait, the last photo isn't done yet"));
      busy = true;
      try { await save({ avatar_id: null }); } finally { busy = false; }
      p.avatar_id = away = null;
      wear(R.face(p, 200));
      R.gone(b);
    }));
    const put = async file => {
      if (busy) throw Error(T("подожди, прошлое фото ещё не готово", "wait, the last photo isn't done yet"));
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file?.type) || !file.size || file.size > 10 << 20) throw Error(T("только jpg, png, webp или gif до 10 мб", "only jpg, png, webp or gif up to 10 mb"));
      busy = true;
      R.toast(T("загружаю…", "uploading…"));
      // you see it at once, pale while it's on its way
      const url = URL.createObjectURL(file), old = face;
      wear(el("span", { className: "rf-face", style: "--s:200px" }, el("img", { src: url, alt: "", style: "opacity:.5" })));
      try {
        const id = await st.upload(file);
        await save({ avatar_id: id });
        p.avatar_id = id;
        // the site's own copy takes over once it's loaded: a gif stands still there
        const ready = new Image();
        ready.src = R.pic(id);
        await ready.decode().catch(() => {});
        wear(R.face(p, 200));
        if (!away) bare();
      } catch (e) { wear(old); throw e; } finally { busy = false; URL.revokeObjectURL(url); }
    };
    const take = file => put(file).catch(e => R.toast(e.message, true));
    // the same file again counts too, so the field forgets it
    pick.onchange = () => { const file = pick.files[0]; pick.value = ""; if (file) take(file); };
    box.addEventListener("dragover", e => e.preventDefault());
    box.addEventListener("drop", e => { e.preventDefault(); take(e.dataTransfer.files[0]); });
    if (p.avatar_id) bare();
    box.append(face, el("small", {}, T("выбери файл или просто перетащи его сюда", "pick a file or just drop it here")), row, pick);
    return [R.head(T("мой профиль", "my profile"), { back: R.to(p), tabs: tabs("/edit_photo") }), box];
  });

  route(/^\/edit_links\/?$/, async (m, q, ctx) => {
    ctx.head(T("ссылки", "links"));
    const p = await mine(), list = div("rf-links"), form = div("rf-card rf-form"), rows = new Set();
    const row = (l = {}) => {
      const name = R.input(l.label, { placeholder: T("название", "name"), ariaLabel: T("название", "name"), maxLength: 40 }), url = R.input(l.url, { placeholder: "https://…", ariaLabel: T("адрес", "address"), spellcheck: false }), one = { name, url };
      // out of the list at once, what you see folds away after
      const node = div("rf-row", name, url, btn(icon("close"), () => { rows.delete(one); R.gone(node); }, "icon", T("убрать", "remove")));
      rows.add(one);
      list.append(node);
      return { node, name };
    };
    (p.links?.length ? p.links : [{}]).forEach(l => row(l));
    const go = btn(T("сохранить", "save"), async () => {
      const links = [];
      for (const { name, url } of rows) {
        const a = name.value.trim();
        let b = url.value.trim();
        if (!a && !b) continue;
        // people type github.com/me, that's clear enough
        if (/^[\wа-яё-]+(\.[\wа-яё-]+)+([/?#:]|$)/i.test(b)) url.value = b = "https://" + b;
        const fine = /^https?:\/\/\S+\.\S+$/i.test(b);
        if (!a || !fine) { (a ? url : name).focus(); throw Error(T("нужны название и адрес с https://", "a name and an address with https:// are needed")); }
        links.push({ label: a, url: b });
      }
      await R.call("PUT", "/me/links", { links });
      R.toast(T("сохранено", "saved"));
    }, "go");
    form.append(list, div("rf-row", btn([icon("plus"), T("ещё ссылка", "one more")], () => { const { node, name } = row(); R.grow(node); name.focus(); }), go));
    enter(form, go);
    return [R.head(T("мой профиль", "my profile"), { back: R.to(p), tabs: tabs("/edit_links") }), form];
  });

  // ---- the account
  const agent = s => {
    const os = /Windows/.test(s) ? "windows" : /Android/.test(s) ? "android" : /iPhone|iPad/.test(s) ? "ios" : /Mac/.test(s) ? "mac" : /Linux/.test(s) ? "linux" : "", b = /Edg\//.test(s) ? "edge" : /Firefox/.test(s) ? "firefox" : /Chrome/.test(s) ? "chrome" : /Safari/.test(s) ? "safari" : "";
    return [b, os].filter(Boolean).join(" · ") || String(s || "?").slice(0, 60);
  };
  // a switch or a choice belongs to its words: a click on them counts, and a screen reader says them
  const line = (title, about, what) => el(what?.matches("input,select") ? "label" : "div", { className: "rf-set", style: what?.matches("input") ? "cursor:pointer" : "" }, div("", el("b", {}, title), about && el("small", {}, about)), what);
  // the app's settings show the same boxes (panel.js). site: how to get to the site's own page from there
  R.account = async (ctx, site = () => R.original()) => {
    const [a, sessions, n, me] = await Promise.all([R.get("/auth/account", 0), ...["/auth/sessions", "/notifications/settings"].map(x => R.get(x, 0).catch(() => null)), R.me().catch(() => null)]);
    const lost = () => [el("p", {}, T("это не загрузилось", "this didn't load")), btn(T("ещё раз", "try again"), () => ctx.again())];
    // one after another, so quick clicks end up on the site in the order you made them
    let last = Promise.resolve();
    const then = f => last = last.catch(() => {}).then(f);
    const set = k => v => R.call("PATCH", "/me/profile", { [k]: v });
    const who = k => {
      const s = R.select(a[k], [["everyone", T("все", "everyone")], ["friends", T("друзья", "friends")], ["none", T("никто", "nobody")]], v => then(() => set(k)(v)).then(() => { a[k] = v; }, e => { if (s.value === v) s.value = a[k]; R.toast(e.message, true); }));
      return s;
    };
    const box = (title, ...x) => el("section", { className: "rf-card rf-form" }, el("h2", {}, title), x);

    // a change of email, name or password. the site may send a code to your mail, then it asks for that too
    const pass = (p = {}) => el("input", { className: "rf-in", type: "password", autocomplete: "current-password", ...p });
    const name = R.input("", { placeholder: me?.display_name || T("новое имя", "a new name") }), nick = R.input(a.username, { spellcheck: false }), mail = R.input("", { type: "email", placeholder: a.email, spellcheck: false }), fresh = pass({ autocomplete: "new-password", minLength: 12, maxLength: 128, placeholder: T("от 12 символов", "12 characters or more") }), cur = pass(), factor = R.input("", { autocomplete: "one-time-code", spellcheck: false, maxLength: 32 });
    const hold = el("div", { className: "rf-stack", hidden: true });
    const change = btn(T("сохранить", "save"), async () => {
      const other = (v, old) => v && v !== old ? v : null;
      const d = { new_password: fresh.value || null, email: other(mail.value.trim(), a.email), username: other(nick.value.trim(), a.username), display_name: other(name.value.trim(), me?.display_name) };
      if (!Object.values(d).some(Boolean)) return same();
      if (fresh.value && fresh.value.length < 12) { fresh.focus(); throw Error(T("новый пароль короче 12 символов", "the new password is under 12 characters")); }
      if (!cur.value) { cur.focus(); throw Error(T("нужен текущий пароль", "your current password is needed")); }
      const r = await R.call("PATCH", "/auth/account", { current_password: cur.value, ...d, verify_email: false, factor: factor.value.trim() || null });
      const done = () => { cur.value = fresh.value = ""; R.forget(); st.hello?.().catch(() => {}); R.toast(T("сохранено", "saved")); ctx.again(); };
      if (!r?.ticket) return done();
      const code = R.input("", { autocomplete: "one-time-code", spellcheck: false }), sure = btn(T("подтвердить", "confirm"), async () => {
        if (!code.value.trim()) { code.focus(); throw Error(T("нужен код из письма", "the code from your mail is needed")); }
        await R.call("POST", "/auth/account/confirm", { ...r, code: code.value.trim() });
        done();
      }, "go"), first = hold.hidden;
      hold.replaceChildren(enter(div("rf-stack", R.field(T("код из письма", "the code from your mail"), code), div("rf-row", sure)), sure));
      hold.hidden = false;
      if (first) R.grow(hold);
      code.focus();
    }, "go");
    const kinds = { messages: T("сообщения", "messages"), friends: T("друзья", "friends"), relationships: T("отношения", "relationships"), activity: T("комментарии, лайки, упоминания", "comments, likes, mentions"), previews: T("показывать текст", "show the text") };
    return [
      box(T("кто что видит", "privacy"),
        line(T("закрытый профиль", "private profile"), T("видят только друзья", "only friends can see it"), R.check(a.private, set("private"))), line(T("показывать, что я в сети", "show when i'm online"), "", R.check(a.show_presence, set("show_presence"))),
        line(T("кто пишет в личку", "who can message me"), "", who("message_policy")), line(T("кто комментирует профиль", "who can comment on my profile"), "", who("comment_policy")), link("/blocks", "rf-btn", icon("block"), T("чёрный список", "blocked people"))),
      // the site wants all five at once, so each one goes with what the ones before it left
      box(T("уведомления сайта", "the site's notifications"), n ? Object.entries(kinds).map(([k, t]) => line(t, "", R.check(n[k], v => then(async () => {
        await R.call("PUT", "/notifications/settings", Object.fromEntries(Object.keys(kinds).map(x => [x, x === k ? v : !!n[x]])));
        n[k] = v;
      })))) : lost()),
      enter(box(T("имя, почта, пароль", "name, email, password"), div("rf-two", R.field(T("имя", "name"), name), R.field(T("ник", "username"), nick), R.field(T("почта", "email"), mail), R.field(T("новый пароль", "new password"), fresh)),
        div("rf-two", R.field(T("текущий пароль", "current password"), cur, T("без него сайт ничего не меняет", "the site changes nothing without it")), a.two_factor_enabled && R.field(T("код из приложения", "code from the app"), factor)), hold, change), change),
      box(T("где ты вошёл", "where you're logged in"), sessions ? sessions.map(s => {
        const row = line(agent(s.device), (s.current ? T("это устройство · ", "this device · ") : "") + T("вход ", "since ") + R.full(s.created_at), s.current ? null : R.sure(T("выйти", "log out"), T("точно?", "sure?"), async () => {
          await R.call("DELETE", "/auth/sessions/" + encodeURIComponent(s.id));
          // just this row: the rest of the page may have things you typed
          R.gone(row);
        }));
        return row;
      }) : lost()),
      box(T("ещё", "more"), el("p", {}, T("вход по коду, вход по qr и удаление аккаунта открываются на странице сайта", "two-factor login, qr login and deleting the account open on the site's page")), btn(T("открыть страницу сайта", "open the site's page"), () => site())),
    ];
  };
  route(/^\/settings\/?$/, async (m, q, ctx) => {
    ctx.head(T("аккаунт", "account"));
    return [R.head(T("аккаунт", "account"), { sub: T("это же есть в настройках программы, по шестерёнке в панели", "the same is in the app's settings, behind the gear in the panel") }), ...await R.account(ctx)];
  });
  route(/^\/settings\/notifications\/?$/, () => { R.go("/settings", true); return null; });

  // ---- reports
  const WHY = { rules: ["нарушает правила", "breaks the rules"], illegal: ["незаконное", "illegal"], copyright: ["чужая работа без спроса", "copyright"], child_safety: ["безопасность детей", "child safety"], privacy: ["личные данные", "private information"] };
  route(/^\/report\/(profile|user|avatar|comment|blog|bulletin|forum|layout)\/([\w-]+)\/?$/, async (m, q, ctx) => {
    ctx.head(T("жалоба", "report"));
    const [, type, id] = m, why = R.select("rules", Object.entries(WHY).map(([k, v]) => [k, T(...v)])), text = R.area("", { rows: 4, maxLength: 4000, placeholder: T("что не так", "what's wrong") }), honest = R.check(false), person = /^(profile|user|avatar)$/.test(type), form = div("rf-card rf-form");
    // a report without a login is fine too, but then the site wants a captcha
    const cap = await R.me() ? null : R.captcha();
    const full = R.input(), country = R.input(), law = div("rf-two", R.field(T("имя полностью", "full name"), full), R.field(T("страна", "country"), country));
    const show = () => { const was = law.hidden; law.hidden = !["illegal", "copyright"].includes(why.value); if (was && !law.hidden) R.grow(law); };
    law.hidden = true;
    why.onchange = show;
    form.append(R.field(T("причина", "reason"), why), R.field(T("подробнее", "details"), text), law,
      el("label", { className: "rf-line" }, honest, T("всё, что я написал, правда", "everything i wrote is true")),
      // not a label: a click on the words would press "another picture"
      cap ? div("rf-field", el("span", { textContent: T("сайт просит капчу", "the site wants a captcha") }), cap.node) : "",
      div("rf-row", btn(T("отправить", "send"), async () => {
        if (!text.value.trim()) { text.focus(); throw Error(T("напиши, что не так", "say what's wrong")); }
        if (!honest.checked) { honest.focus(); throw Error(T("поставь галочку", "tick the box")); }
        if (cap && !cap.ok()) { cap.focus(); throw Error(T("осталась капча", "the captcha is left")); }
        let r;
        try {
          r = await R.call("POST", "/reports", { [person ? "account_id" : type === "comment" ? "comment_id" : "entry_id"]: id, category: why.value, reason: text.value.trim(), profile_target: person ? (type === "avatar" ? "avatar" : "profile") : null, content_url: null, contact_email: null, full_name: !law.hidden && full.value.trim() || null, country: !law.hidden && country.value.trim() || null, good_faith: true, related_case: null, ...(cap?.value ?? {}) });
        } catch (e) { cap?.renew(); throw e; }
        const sent = T("отправлено, спасибо", "sent, thank you"), num = r?.case_code ? T("номер: ", "case: ") + r.case_code : "";
        // you may be on another page by now
        if (!ctx.alive()) return R.toast(sent + (num && " · " + num));
        const end = div("rf-stack", R.empty(sent, num), el("div", { className: "rf-row", style: "justify-content:center" }, btn(T("назад", "back"), () => R.back("/home"))));
        form.replaceChildren(end);
        R.move(end, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }]);
      }, "go"), btn(T("отмена", "cancel"), () => R.back("/home"))));
    return [R.head(T("пожаловаться", "report"), { sub: T("уйдёт модераторам spaceten", "goes to spaceten's moderators") }), form];
  });
})();
