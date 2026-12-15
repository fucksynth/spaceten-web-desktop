// a profile with a theme. people wrote their themes over the site's own page: its tables, its order, its 810 pixels,
// so here every block, class and size is where the site has it. only what happens on a click is ours
(() => {
  const st = window.__st, R = st?.rf;
  if (!R) return;
  const { T, el, div, btn, link } = R;

  // the site's plain look, weaker than anything a theme says
  R.classicCss = `
:host{display:block;position:relative;height:100%;contain:strict;overflow:hidden}
html{display:block;position:absolute;inset:0;overflow:clip auto;scrollbar-width:thin;background:#edf2f7;color-scheme:light}
html,body{margin:0;padding:0;min-width:0}
body{display:block;min-height:100%;color:#192834;background-color:#edf2f7;font:100% Verdana,Arial,sans-serif;text-align:left}
*,*::before,*::after{box-sizing:border-box}
a{color:#175796}a,button{text-decoration:none}a:hover{text-decoration:underline}
img{max-width:100%;vertical-align:middle}button,input,textarea{font:inherit}
.container{width:810px;max-width:100%;margin:0 auto}
main{background:#fff;padding:6px 0;font-size:.8rem;overflow-wrap:anywhere}
.profile{width:100%;display:table;table-layout:fixed}
.profile .col{display:table-cell;vertical-align:top;padding:10px;min-width:0}
.profile .w-40{width:40%}
.profile h1{margin:0 0 10px;font-size:1.5rem}.profile h4{font-size:inherit}
.general-about{display:flow-root}
.profile .profile-pic{float:left;width:160px;max-width:55%;margin:0 15px 8px 0}.profile .profile-pic img{height:auto;cursor:zoom-in}
.st-avatar{object-fit:cover;max-width:100%}
.st-avatar-placeholder{display:inline-grid;place-items:center;width:160px;max-width:100%;aspect-ratio:1;background:#e5e5e5;color:#555;font:48px Arial,sans-serif}
.profile .details p,.profile .mood p,.profile .url-info p{margin:0 0 5px}
.profile .details{margin:0;font-size:inherit}.profile .mood{margin:12px 0}
.profile .icon{width:1.1em;height:1.1em;vertical-align:middle}
.first-100-profile-badge{display:flex;align-items:center;gap:4px;font-weight:700}
.early-app-user-award{clear:both;margin:6px 0}.early-app-user-award a{display:inline-flex;align-items:center;gap:4px;font-weight:700}
.award img{width:16px;height:16px}
.profile .contact,.profile .table-section{border:1px solid #66a6eb;margin:0 0 12px}
.profile .heading{padding:2px 7px;background:#66a6eb;color:#171e29}.profile .heading h4{display:inline;margin:0}
.profile .more{float:right}.profile .inner{padding:5px}.profile .url-info{margin:0 0 12px}
.st-profile-url{border:1px solid #ccc;padding:5px;font-size:9pt}
.contact-box .f-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:4px 7px}
.contact-box .f-col{min-width:0;overflow-wrap:anywhere;font-size:11px}.contact-box .f-col .icon{margin-inline-end:4px}
.st-profile-contact a{font-weight:700;text-align:left}
.st-profile-box{border:1px solid #60a5fa;padding:5px;margin-bottom:12px;font-size:8pt}
.st-profile-role{display:flex;gap:6px;align-items:center;margin-bottom:6px}.st-profile-role img,.st-profile-role .st-avatar-placeholder{width:32px;height:32px;border:1px solid #999;font-size:14px}.st-profile-role>div{min-width:0}
.details-table,.comments-table{width:100%;table-layout:fixed}
.details-table td{padding:3px 5px;vertical-align:top;background:#edf5fb}.details-table td:first-child{width:34%;font-weight:700;background:#dfeefa}
.details-table p{margin:0}.data-col{overflow-wrap:anywhere;white-space:pre-wrap}
:is(.blurb-content,.data-col) :is(img,table,pre){max-width:100%}
.blog-preview h4,.blog-preview p{margin:0 0 12px}.st-profile-blogs p{font-size:9pt;margin:0 0 10px}
.st-profile-blogs,.st-profile-blurbs{margin-bottom:20px}.blurbs,.friends{margin-bottom:14px}
.blurbs .heading,.friends .heading{background:#ffe0bd;color:#923625}
.blurbs .section{margin-bottom:12px;overflow-wrap:anywhere}.blurbs .section h4{color:#923625;margin:0}.blurbs .section img{height:auto}.blurbs .section p{margin:4px 0}
.st-layout-text{white-space:pre-wrap}
.friends-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.friends-grid .person{min-width:0;text-align:center;font-weight:700}.friends-grid .person p{margin:4px 0}.friends-grid .person img{height:auto}.friends-grid .st-avatar-placeholder{width:95px;font-size:30px}
.friends .count{color:#923625}
.bulletins-table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:9pt;margin-bottom:15px}
.bulletins-table :is(th,td){padding:5px;text-align:center;overflow-wrap:anywhere}.bulletins-table th{background:#f0f0f0;border:1px solid #ccc}.bulletins-table td{border:1px solid #ddd}
.bulletins-table .bulletin-subject{text-align:left}.bulletins-table th:first-child{width:32%}.bulletins-table :is(th:first-child,td:first-child a){font-weight:400}
.profile-bulletins>.section-header{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 8px;padding:3px 5px;margin:0 0 5px;background:#bfdbfe;color:#000;font-size:10pt;font-weight:700}
.st-profile-comments{margin-top:20px}.st-profile-comment-nav{font-size:8pt;font-weight:700}
.comments-table td{vertical-align:top;padding:5px;background:#fff2e4;overflow-wrap:anywhere}
.comments-table td:first-child{width:30%;text-align:center;background:#ffe0bd}.comments-table td:first-child :is(img,.st-avatar-placeholder){display:block;width:100px;margin:5px auto}.comments-table td:first-child .st-avatar-placeholder{display:grid}
.st-byline{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.st-body{white-space:pre-wrap;overflow-wrap:anywhere;margin:10px 0}
.st-comment-main{display:flex;flex-direction:column}.st-comment-interactions,.st-comment-footer{display:flex;flex-wrap:wrap;align-items:center;gap:4px 7px}
.st-comment-reaction-counts{display:flex;flex-wrap:wrap;gap:2px}
:is(.st-comment-reaction-pill,.st-comment-reaction-trigger,.st-classic-button){display:inline-flex;align-items:center;justify-content:center;gap:3px;min-height:24px;padding:0 6px;border:1px solid #9ca7b3;border-radius:2px;background:#efefef;color:#333;font:12px Arial,sans-serif;cursor:pointer}
.st-comment-reaction-pill[aria-pressed=true]{background:#e0ebf8;border-color:#7c9dc4}
.st-reply-branch{min-width:0;margin:6px 0 0 8px;padding:2px 0 0 8px;border-inline-start:2px solid #b6cadf}.st-reply-branch:not(:has(.st-comment-reply)){display:none}.st-reply-list{display:grid;gap:4px}
.st-comment-reply{display:grid;grid-template-columns:28px minmax(0,1fr);gap:7px;padding:7px 8px;border:1px solid #d8e3ed}.st-comment-reply .st-body{margin:4px 0}
.st-reply-avatar{display:grid;place-items:center;width:28px;height:28px;object-fit:cover;background:#dce8f5;color:#2b4b70;font:700 13px Arial,sans-serif}.st-reply-context{margin:3px 0 0;color:#455872;font-size:.91em}
.profile-player{display:block;max-width:100%;border:0;margin:8px 0}
.st-profile-blink{animation:st-profile-blink 1s steps(2,start) infinite}@keyframes st-profile-blink{to{visibility:hidden}}
#code:empty{display:none}
@media(max-width:480px){.profile,.profile .col{display:block;width:100%}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important}}`;

  // a picture that's gone turns into the letter people without one have
  const letter = (p, cls) => el("span", { className: cls.includes("reply") ? cls : "st-avatar-placeholder" }, ([...R.name(p)][0] || "?").toUpperCase());
  const photo = (p, size, cls = "st-avatar pfp-fallback") => p.avatar_id ? el("img", { className: cls, alt: R.name(p), width: size, height: size, decoding: "async", onerror() { this.replaceWith(letter(p, cls)); }, src: R.pic(p.avatar_id) }) : letter(p, cls);
  R.classicPhoto = photo;

  // friends with someone takes a click, a link to nowhere doesn't. the site has plain links in this box and themes count on it
  const deed = (icon, text, f, title = "") => {
    const word = document.createTextNode(text), a = el("a", { href: "#", title }, el("img", { className: "icon", alt: "", src: "/public/icons/" + icon + ".png" }), word);
    a.onclick = async e => {
      e.preventDefault();
      e.stopPropagation();
      if (a.dataset.busy) return;
      a.dataset.busy = "1";
      try { word.data = (await f(a)) || word.data; } catch (x) { R.toast(x.message, true); } finally { delete a.dataset.busy; }
    };
    return div("f-col", a);
  };

  const FIELDS = [["interests_general", "Общее", "General"], ["interests_music", "Музыка", "Music"], ["interests_movies", "Фильмы", "Movies"], ["interests_television", "Телевидение", "Television"], ["interests_books", "Книги", "Books"], ["interests_heroes", "Герои", "Heroes"]];

  // written(text) makes the author's html safe, extra is what goes below everything, tie is how the bar above and this box
  // hear about each other's clicks (profile.js)
  R.classic = (p, { me, friends, blogs, notes, written, extra, comments, tie }) => {
    const name = R.name(p), mine = p.id === me?.id, head = (text, ...more) => div("section-header heading heading-blue-dark", el("h4", {}, text), more);
    const orange = (text, ...more) => div("section-header heading heading-orange", el("h4", {}, text), more);
    const own = f => mine ? async () => { R.toast(T("это твой профиль, так его видят другие", "it's your own profile, the way others see it")); } : me ? f : async () => { R.go("/login"); };
    // a link whose words say how things stand now
    const state = (icon, label, f) => {
      const d = deed(icon, label(), async a => { try { await f(a); } finally { tie.say(); } }), word = d.firstChild.lastChild;
      tie.on(() => { if (word.data !== label()) word.data = label(); });
      return d;
    };
    // the way back into friends is a new request, so the first click only asks
    let sure = 0, at = 0;
    const friend = () => p.friendship === "accepted" ? sure ? T("Точно убрать?", "Really remove?") : T("Убрать из друзей", "Remove Friend") : p.friendship === "outgoing" ? T("Отменить заявку", "Cancel Request") : p.friendship === "incoming" ? T("Принять заявку", "Accept Request") : T("Добавить в друзья", "Add to Friends");
    const favorite = () => p.favorite ? T("Убрать из избранного", "Remove from Favorites") : T("В избранное", "Add to Favorites");
    const write = own(async a => {
      const at = location.href, c = await R.call("POST", "/chat/conversations", { user_id: p.id });
      // you may have left while it was asking
      if (a.isConnected && location.href === at) R.go("/messenger/" + c.id);
    });
    const row = (...x) => div("f-row", x);
    const contact = div("contact contact-box", head(T("Связаться с ", "Contacting ") + name), div("st-profile-contact inner",
      row(state("group_add", friend, own(async () => {
        if (p.friendship === "accepted") {
          if (!sure) { at = Date.now(); sure = setTimeout(() => { sure = 0; tie.say(); }, 3500); return; }
          // the second half of a double click isn't a yes
          if (Date.now() - at < 350) return;
        }
        clearTimeout(sure);
        sure = 0;
        const put = !p.friendship || p.friendship === "incoming";
        await R.call(put ? "PUT" : "DELETE", "/me/friends/" + p.id);
        p.friendship = !put ? null : p.friendship === "incoming" ? "accepted" : "outgoing";
      })), state("award_star_add", favorite, own(async () => { await R.call(p.favorite ? "DELETE" : "PUT", "/me/favorites/" + p.id); p.favorite = !p.favorite; }))),
      row(deed("email", T("Написать", "Send Message"), write), deed("arrow_right", T("Переслать другу", "Forward to Friend"), async () => { await navigator.clipboard.writeText(location.origin + R.to(p)); R.toast(T("ссылка на профиль скопирована", "the profile link is copied")); })),
      row(deed("email_add", T("Личное сообщение", "Instant Message"), write), deed("exclamation", T("Заблокировать", "Block User"), own(async () => { R.go("/block_user?id=" + p.id); }))),
      row(div("f-col"), deed("flag_red", T("Пожаловаться", "Report User"), own(async () => { R.go("/report/profile/" + p.id); })))));

    const links = [["/blog/user/", "Блог", "Blog"], ["/bulletins/user/", "Бюллетени", "Bulletins"], ["/forum?author=", "Темы форума", "Forum Topics"]].flatMap(([to, ru, en], i) => [i ? " | " : "", link(to + p.id, {}, T(ru, en))]);
    const left = div("col w-40 left profile-left-col",
      el("span", {}, el("h1", { className: "st-profile-name" }, name, R.badge(p))),
      div("general-about",
        div("profile-pic", p.avatar_id ? (() => { const a = el("a", { href: R.pic(p.avatar_id) }, photo(p, 160)); a.onclick = e => { e.preventDefault(); e.stopPropagation(); st.view(R.pic(p.avatar_id)); }; return a; })() : photo(p, 160)),
        // three lines in this very order: themes count them
        div("details st-profile-details", p.intro && el("p", {}, p.intro), p.identity_label && el("p", {}, p.identity_label), p.status && el("p", {}, el("b", {}, T("Статус:", "Status:")), " ", p.status))),
      (p.early_member || p.early_app_user) && div("awards",
        p.early_member && el("p", { className: "award first-100-profile-badge" }, "🏅 ", "First 100 Users"),
        p.early_app_user && el("p", { className: "award early-app-user-award" }, link("/app", {}, el("img", { className: "icon", alt: "", src: "/public/icons/iphone.png" }), " First 500 App Users"))),
      div("mood", el("p", {}, el("b", {}, T("Настроение:", "Mood:")), " ", p.mood || ""), el("p", {}, el("b", {}, T("Мои разделы:", "View my:")), " ", links)),
      contact,
      div("url-info st-profile-url", el("p", {}, el("b", {}, T("Адрес в SpaceTen:", "SpaceTen URL:"))), el("p", {}, link(R.to(p), {}, location.origin + R.to(p)))),
      div("table-section interests-section", head(name + T(": интересы", "'s Interests")), div("inner", el("table", { className: "details-table interests-table" }, el("tbody", {},
        FIELDS.map(([k, ru, en]) => el("tr", {}, el("td", { className: "label-col" }, el("p", {}, T(ru, en))), el("td", { className: "data-col" }, p[k] ? written(p[k]) : el("p", {})))))))),
      div("table-section", head(name + T(": ссылки", "'s Links")), div("inner", p.links?.length ? el("table", { className: "details-table" }, el("tbody", {}, p.links.map(l => el("tr", {}, el("td", {}, el("p", {}, R.away(l.url, l.label))), el("td", {}, el("p", {}, R.away(l.url, l.url))))))) : el("p", {}, T("Ссылок нет.", "No links added.")))),
      p.relationships?.length > 0 && [div("section-header heading heading-blue-dark", name + T(": связи", "'s Relationships")), div("st-profile-box", p.relationships.map(r => div("st-profile-role", photo(r, 32, "st-avatar"), el("div", {}, el("b", {}, r.label + ":"), " ", link(R.to(r), {}, R.name(r))))))]);

    const right = div("col right profile-right-col",
      div("blog-preview st-profile-blogs", el("h4", {}, T("Последние записи в блоге ", "") + name + T("", "'s Latest Blog Entries") + " [", link("/blog/user/" + p.id, {}, T("Открыть блог", "View Blog")), "]"),
        blogs.length ? blogs.slice(0, 5).map(e => el("p", {}, e.title, " (", link("/blog/" + e.id, {}, T("ещё", "view more")), ")")) : el("p", {}, T("Записи не найдены.", "There are no Blog Entries yet."))),
      notes.length > 0 && el("section", { className: "profile-bulletins" }, el("h4", { className: "section-header heading-blue" }, T("Бюллетени ", "") + name + T("", "'s Bulletins"), " ", link("/bulletins/user/" + p.id, {}, T("[все]", "[view all]"))),
        el("table", { className: "bulletins-table" }, el("thead", {}, el("tr", {}, el("th", { scope: "col" }, T("От", "From")), el("th", { scope: "col" }, T("Тема", "Subject")))), el("tbody", {}, notes.slice(0, 6).map(e => el("tr", {}, el("td", {}, link(R.to(p), {}, name)), el("td", { className: "bulletin-subject" }, link("/bulletin/" + e.id, {}, e.title))))))),
      div("blurbs st-profile-blurbs", orange(name + T(" о себе", "'s Blurbs")), div("inner",
        [[T("О себе:", "About me:"), p.about], [T("С кем хочу познакомиться:", "Who I'd like to meet:"), p.meet]].map(([t, s]) => div("section", el("h4", { className: "blurb-header" }, t), s ? written(s) : div("blurb-content"))))),
      div("friends", orange(T("Друзья ", "") + name + T("", "'s Friend Space"), link("/friends/" + encodeURIComponent(p.username), "more", T("[все]", "[view all]"))), div("inner",
        el("p", {}, el("b", {}, T("У ", "") + name + T(" ", " has "), el("span", { className: "count" }, R.many(p.friend_count || 0, ["друг", "друга", "друзей"], ["friend", "friends"])), ".")),
        div("friends-grid", friends.slice(0, 8).map(f => div("person friend-node", el("p", {}, link(R.to(f), {}, R.name(f)), R.badge(f)), link(R.to(f), {}, photo(f, 95))))))),
      el("div", { id: "comments", className: "friends st-profile-comments" }, orange(T("Комментарии к профилю ", "") + name + T("", "'s Friends Comments")), div("inner st-comments", comments)));

    return el("body", {}, div("container", el("main", { className: "st-profile-page st-profile-theme st-theme-active st-custom-theme" }, div("row profile st-profile-columns st-compatible-profile", left, right), extra && el("div", { id: "code" }, extra))));
  };
})();
