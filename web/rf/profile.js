// profiles. the page is ours, but the class names are the ones people wrote their themes for, so an old theme lands on it
// the way it did on the site. it all sits in a box of its own: a theme can repaint everything inside and nothing outside.
// one click shows the same profile the way the site makes it
(() => {
  const st = window.__st, R = st?.rf;
  if (!R) return;
  const { T, el, div, btn, icon, link, route } = R;

  // the plain look of every part, weaker than anything a theme says. without a theme it takes the app's colors
  const BASE = `@layer rf-base,rf-parts;@layer rf-base{
:host{display:block;position:relative;height:100%;contain:strict;overflow:hidden}
html{display:block;position:absolute;inset:0;overflow:hidden auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent;background:var(--bg);color:var(--text);font:14px/1.5 "Segoe UI",system-ui,sans-serif;overflow-wrap:anywhere}
body{display:block;margin:0;min-height:100%;box-sizing:border-box}
*,*::before,*::after{box-sizing:border-box}
img{max-width:100%}
a{color:var(--link);text-decoration:none}a:hover{text-decoration:underline}
h1,h2,h3,h4,p{margin:0}
.container{width:min(1040px,100%);margin:0 auto;padding:18px 18px 60px}
.profile{display:grid;grid-template-columns:minmax(0,340px) minmax(0,1fr);gap:14px;align-items:start}
.profile>.col{display:grid;gap:14px;min-width:0}
.profile-left-col>.general-about,.mood,.contact,.url-info,.table-section,.blog-preview,.profile-bulletins,.blurbs,.friends,.awards{background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}
.st-profile-name{font-size:26px;line-height:1.2;font-weight:750;padding:2px 4px}
.general-about{padding:14px;display:grid;gap:12px}
.profile-pic img{display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px;cursor:zoom-in}
.st-avatar-placeholder{display:grid;place-items:center;width:100%;aspect-ratio:1;border-radius:12px;background:var(--raised);color:var(--muted);font-size:72px;font-weight:700}
.details p{color:var(--muted)}.details p:first-child{color:var(--text);font-size:15px}
.mood,.url-info,.awards,.blog-preview{padding:12px 16px}
.heading,.section-header{padding:12px 16px 0;font-size:15px;font-weight:700}.heading h4{font-size:inherit}
.heading a{float:right;font-weight:500;font-size:13px}
.inner{padding:10px 16px 14px}
.contact .inner{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.contact-item a,.contact-item button{display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border:0;border-radius:10px;background:var(--raised);color:var(--text);font:inherit;text-align:left;cursor:pointer;transition:background .15s}
.contact-item a:hover,.contact-item button:hover{background:var(--line);text-decoration:none}
table{border-collapse:separate;border-spacing:0 6px;width:100%}
td{vertical-align:top;padding:0}.label-col{width:34%;padding-right:12px;color:var(--muted)}
.blurb-header{font-size:14px;margin:0 0 4px;color:var(--muted)}.section+.section{margin-top:16px}
.friends-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:12px;margin-top:8px}
.person{text-align:center;min-width:0}.person p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}
.person img,.person .st-avatar-placeholder{display:grid;width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px;font-size:28px}
.count{font-weight:700}.blog-preview h4{margin-bottom:6px;font-size:15px}.blog-preview h4 a{float:right;font-weight:500;font-size:13px}.blog-preview p{padding:3px 0}
.st-profile-blink{animation:rf-blink 1s steps(2) infinite}@keyframes rf-blink{50%{opacity:0}}
.profile-player{display:block;max-width:100%;border-radius:12px}
@media(max-width:760px){.profile{grid-template-columns:minmax(0,1fr)}.container{padding:10px 10px 40px}}
}`;
  // themes were written over the site's white page with black text, and then they go any color they like.
  // so under a theme our parts have no colors of their own: they're made of whatever color the text has around them
  const ink = n => `color-mix(in srgb,currentColor ${n}%,transparent)`;
  const LIGHT = { bg: "transparent", card: "transparent", raised: ink(10), line: ink(22), text: "currentColor", muted: ink(68), accent: "#3b82f6", link: "#1751d5", on: "#ffffff" };
  const FANCY = /<(style|iframe)\b|\s(style|id|class)\s*=/i;
  const FIELDS = [["interests_general", () => T("общее", "general")], ["interests_music", () => T("музыка", "music")], ["interests_movies", () => T("кино", "movies")], ["interests_television", () => T("сериалы и тв", "television")], ["interests_books", () => T("книги", "books")], ["interests_heroes", () => T("герои", "heroes")]];

  const heading = (text, more) => div("section-header heading", el("h4", {}, more, text));
  function page(p, me, friends, blogs, notes) {
    const mine = p.id === me?.id, name = R.name(p), host = div("rf-stage"), sh = host.attachShadow({ mode: "open" });
    let css = "";
    // every field can bring its own styles along, they all work together like on the site
    const part = s => { const x = R.html(s, { ids: true, loose: true }); css += x.css; return x.node; };
    // a theme counts on the rows being where the site has them, empty or not. the designer needs them to click on
    const raw = p.html_css_code || "", themed = !!raw.trim() || ["about", "meet", ...FIELDS.map(f => f[0])].some(k => FANCY.test(p[k] || ""));
    const every = themed || !!st.draft?.();
    // a field with no tags at all is css and nothing else
    let extra = null;
    if (raw && !/<[a-z!/]/i.test(raw)) css += raw; else if (raw) extra = part(raw);
    const written = s => /<[a-z]/i.test(s) ? part(s) : el("span", { style: "white-space:pre-wrap" }, R.text(s));
    const contact = (i, text, f, to) => div("contact-item", to ? link(to, {}, icon(i), text) : Object.assign(btn([icon(i), text], f), { className: "contact-aero" }));

    const left = div("col w-40 left profile-left-col",
      el("span", {}, el("h1", { className: "st-profile-name" }, name, R.badge(p))),
      div("general-about",
        div("profile-pic", p.avatar_id ? (() => { const i = el("img", { className: "st-avatar", src: R.pic(p.avatar_id), alt: name }); i.onclick = () => st.view(R.pic(p.avatar_id)); return i; })() : el("span", { className: "st-avatar-placeholder" }, ([...name][0] || "?").toUpperCase())),
        div("details st-profile-details profile-info", p.status && el("p", {}, R.text(p.status)), p.intro && el("p", {}, p.intro), p.identity_label && el("p", {}, p.identity_label),
          el("p", {}, T("с нами с ", "here since ") + new Date(p.created_at).toLocaleDateString(T("ru-RU", "en-GB"), { day: "numeric", month: "long", year: "numeric" })), p.views_count != null && el("p", {}, R.many(p.views_count, ["просмотр", "просмотра", "просмотров"], ["view", "views"])))),
      (p.early_member || p.early_app_user) && div("awards", p.early_member && el("p", { className: "award first-100-profile-badge" }, "🏅 " + T("из первой сотни", "one of the first 100")), p.early_app_user && el("p", { className: "award early-app-user-award" }, "📱 " + T("один из первых в приложении", "early app user"))),
      (p.mood || mine) && div("mood", el("p", {}, el("b", {}, T("настроение: ", "mood: ")), p.mood || "—")),
      me && !mine && div("contact contact-box", heading(T("связаться", "contact")), div("inner st-profile-contact",
        contact("talk", T("написать", "message"), async () => { const c = await R.call("POST", "/chat/conversations", { user_id: p.id }); R.go("/messenger/" + c.id); }),
        contact("star", p.favorite ? T("в избранном", "a favorite") : T("в избранное", "favorite"), async b => { await R.call(p.favorite ? "DELETE" : "PUT", "/me/favorites/" + p.id); p.favorite = !p.favorite; b.lastChild.textContent = p.favorite ? T("в избранном", "a favorite") : T("в избранное", "favorite"); }),
        contact("heart", T("отношения", "relationship"), null, "/relationships/request/" + p.id), contact("block", T("заблокировать", "block"), null, "/block_user?id=" + p.id))),
      div("url-info st-profile-url", el("p", {}, el("b", {}, T("адрес профиля", "profile address"))), el("p", {}, link(R.to(p), {}, location.host + R.to(p)))),
      (every || FIELDS.some(([k]) => p[k])) && div("table-section interests-section", heading(T("интересы", "interests")), div("inner", el("table", { className: "details-table interests-table" }, el("tbody", {}, FIELDS.filter(([k]) => every || p[k]).map(([k, t]) => el("tr", {}, el("td", { className: "label-col" }, el("p", {}, t())), el("td", { className: "data-col" }, written(p[k] || "")))))))),
      p.links?.length > 0 && div("table-section links-section", heading(T("ссылки", "links")), div("inner", el("table", { className: "details-table" }, el("tbody", {}, p.links.map(l => el("tr", {}, el("td", { className: "label-col" }, el("p", {}, l.label)), el("td", { className: "data-col" }, R.away(l.url, l.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60))))))))),
      p.relationships?.length > 0 && div("table-section relationships-section", heading(T("отношения", "relationships")), div("inner", el("table", { className: "details-table" }, el("tbody", {}, p.relationships.map(r => el("tr", {}, el("td", { className: "label-col" }, el("p", {}, R.role(r.label))), el("td", { className: "data-col" }, link(R.to(r), {}, R.name(r))))))))));

    const blurb = (title, s) => s || every ? div("section", el("h4", { className: "blurb-header" }, title), div("blurb-content", s ? written(s) : null)) : null;
    const some = (cls, title, list, all, to) => list.length ? div(cls, el("h4", {}, link(all, {}, T("все", "all")), title), list.slice(0, 5).map(e => el("p", {}, link(to + e.id, {}, e.title), " ", el("small", {}, R.ago(e.created_at))))) : null;
    const talk = R.comments("/people/" + p.id, { can: p.can_comment, why: T("хозяин профиля закрыл комментарии", "comments are closed on this profile"), owner: mine, count: p.comment_count });
    const right = div("col right profile-right-col",
      some("blog-preview st-profile-blogs", T("последнее в блоге", "latest blog posts"), blogs, "/blog/user/" + encodeURIComponent(p.username), "/blog/"),
      some("blog-preview profile-bulletins", T("бюллетени", "bulletins"), notes, "/bulletins/user/" + encodeURIComponent(p.username), "/bulletin/"),
      (p.about || p.meet || mine || every) && div("blurbs st-profile-blurbs", heading(T("о себе", "blurbs"), mine && link("/edit_profile", {}, T("изменить", "edit"))), div("inner",
        blurb(T("обо мне:", "about me:"), p.about), blurb(T("с кем хочу познакомиться:", "who i'd like to meet:"), p.meet), !every && !p.about && !p.meet && el("p", {}, T("расскажи о себе, тут пока пусто", "say something about yourself, it's empty here")))),
      div("friends", heading(T("друзья", "friends"), link("/friends/" + encodeURIComponent(p.username), {}, T("все", "all"))), div("inner",
        el("p", { className: "st-friend-count" }, el("span", { className: "count" }, R.many(p.friend_count || 0, ["друг", "друга", "друзей"], ["friend", "friends"]))),
        div("friends-grid", friends.slice(0, 8).map(f => div("person friend-node", link(R.to(f), {}, f.avatar_id ? el("img", { src: R.pic(f.avatar_id), alt: "", loading: "lazy" }) : el("span", { className: "st-avatar-placeholder" }, ([...R.name(f)][0] || "?").toUpperCase()), el("p", {}, R.name(f)))))))),
      div("friends st-profile-comments", div("inner st-comments", talk)));

    const main = el("main", { className: "st-profile-page st-profile-theme" + (themed ? " st-theme-active st-custom-theme" : "") }, div("row profile st-profile-columns st-compatible-profile", left, right));
    const root = el("html", {}, el("body", {}, div("container", main, extra && el("div", { id: "code" }, extra))));
    root.setAttribute("data-profile-layout-root", "");
    const { css: theirs, fonts } = R.css_of(css);
    R.fonts(fonts);
    const light = themed ? `@layer rf-base{html{${Object.entries(LIGHT).map(([k, v]) => `--${k}:${v}`).join(";")};background:#fff;color:#111;color-scheme:light}.profile-left-col>.general-about,.mood,.contact,.url-info,.table-section,.blog-preview,.profile-bulletins,.blurbs,.friends,.awards{border-color:transparent;border-radius:0}}@layer rf-parts{.rf-comments,.rf-btn,.rf-in{font-family:inherit}}` : "";
    sh.append(el("style", { textContent: BASE }), el("style", { textContent: `@layer rf-parts{${R.sheet()}}` }), el("style", { textContent: light }), el("style", { textContent: theirs }), root);
    return { host, themed, root };
  }

  const okay = new Set();
  // the bar over the profile. it isn't part of the theme, so the buttons are always where you expect them
  const bar = (p, me, mine) => div("rf-pbar",
    btn(icon("back"), () => history.back(), "icon", T("назад", "back")), div("rf-pname", R.face(p, 30), el("b", {}, R.name(p)), el("small", {}, "@" + p.username)),
    mine ? [btn([icon("edit"), T("изменить", "edit")], () => R.go("/edit_profile")), btn([icon("brush"), T("оформить", "design")], () => st.design?.(), "go", "ctrl+e")]
      : me && [R.friend(p), R.write(p)],
    div("rf-seg", btn("reforged", () => {}, "on"), btn("original", () => R.original(), "", T("как этот профиль выглядит на сайте", "the way the site shows this profile"))),
    btn(icon("more"), b => R.menu(b, [
      R.item("link", T("скопировать ссылку", "copy the link"), () => navigator.clipboard.writeText(location.origin + R.to(p))),
      !mine && me && R.item("star", p.favorite ? T("убрать из избранного", "remove from favorites") : T("в избранное", "add to favorites"), async () => { await R.call(p.favorite ? "DELETE" : "PUT", "/me/favorites/" + p.id); p.favorite = !p.favorite; }),
      // the app's own thing: their new posts come as notifications
      !mine && me && st.follows && R.item("sub", st.follows(p.id) ? T("не следить за записями", "stop following posts") : T("следить за записями", "follow posts"), () => R.toast(st.follow(p) ? T("новые записи придут уведомлением", "new posts will come as notifications") : T("больше не слежу", "not following anymore"))),
      !mine && me && R.item("flag", T("пожаловаться", "report"), () => R.go("/report/profile/" + p.id)),
      !mine && me && R.item("block", T("заблокировать", "block"), () => R.go("/block_user?id=" + p.id), "red"),
    ]), "icon", T("ещё", "more")));

  route(/^\/profile(?:\/([^/]+))?(\/comments)?\/?$/, async (m, q, ctx) => {
    const me = await R.me().catch(() => null), who = m[1] ? decodeURIComponent(m[1]) : me?.id;
    if (!who) return R.empty(T("сначала войди", "log in first"));
    const mine = !!me && [me.id, me.username?.toLowerCase()].includes(who.toLowerCase());
    // looking at someone counts as a visit, the same as on the site. coming back in a minute doesn't count twice
    const p = await R.get("/people/" + encodeURIComponent(who) + (mine ? "" : "?count_view=true"), 60000);
    ctx.head(R.name(p));
    // the owner marked it as something not everyone wants to see. ask once, remember till the app closes
    if (p.sensitive_content && !mine && !okay.has(p.id)) return [bar(p, me, mine), div("rf-gate", R.empty(T("не всем такое по душе", "not for everyone"), T("хозяин отметил этот профиль как чувствительный", "the owner marked this profile as sensitive")), div("rf-row", btn(T("всё равно показать", "show it anyway"), () => { okay.add(p.id); ctx.again(); }, "go"), btn(T("назад", "back"), () => history.back())))];
    const [friends, blogs, notes] = await Promise.all([R.get(`/people/${p.id}/friends?limit=8`).catch(() => []), ...["blog", "bulletin"].map(k => R.get(`/entries?kind=${k}&compact=true&author=${p.id}`).catch(() => []))]);
    const { host, root } = page(p, me, friends, blogs, notes);
    if (m[2] || /^#comment/.test(location.hash)) setTimeout(() => root.querySelector("#comments")?.scrollIntoView({ block: "start" }), 400);
    return [bar(p, me, mine), host];
  }, { wide: true, full: true });

  // the same box shows how a theme will look before you save it
  R.profilePage = page;
})();
