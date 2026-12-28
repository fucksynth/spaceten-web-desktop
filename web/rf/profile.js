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
.contact-item a,.contact-item button{display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;border:0;border-radius:10px;background:var(--raised);color:var(--text);font:inherit;text-align:left;cursor:pointer;transition:background .15s,opacity .15s,transform .15s cubic-bezier(.2,.8,.2,1)}
.contact-item a:hover,.contact-item button:hover{background:var(--line);text-decoration:none}.contact-item :is(a,button):active{transform:scale(.97);transition-duration:.05s}.contact-item button:disabled{opacity:.55;cursor:default}
:is(a,button,img):focus-visible{outline:2px solid var(--accent);outline-offset:1px}
table{border-collapse:separate;border-spacing:0 6px;width:100%}
td{vertical-align:top;padding:0}.label-col{width:34%;padding-right:12px;color:var(--muted)}
.blurb-header{font-size:14px;margin:0 0 4px;color:var(--muted)}.section+.section{margin-top:16px}
.blurb-content p{margin:0 0 .6em}.blurb-content p:last-child{margin-bottom:0}.interests-table .data-col{white-space:pre-wrap}:is(.blurb-content,.data-col) img{height:auto}:is(.blurb-content,.data-col) pre{max-width:100%;margin:0;overflow:auto}
.friends-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:12px;margin-top:8px}
.person{text-align:center;min-width:0}.person a{display:block}.person p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}
.person img,.person .st-avatar-placeholder{display:grid;width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px;font-size:28px}
.count{font-weight:700}.blog-preview h4{margin-bottom:6px;font-size:15px}.blog-preview h4 a{float:right;font-weight:500;font-size:13px}.blog-preview p{padding:3px 0}
.st-profile-blink{animation:rf-blink 1s steps(2) infinite}@keyframes rf-blink{50%{opacity:0}}
.profile-player{display:block;max-width:100%;border-radius:12px}
@media(max-width:760px){.profile{grid-template-columns:minmax(0,1fr)}.container{padding:10px 10px 40px}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.contact-item :is(a,button):active{transform:none}}
}`;
  // themes were written over the site's white page with black text, and then they go any color they like.
  // so under a theme our parts have no colors of their own: they're made of whatever color the text has around them
  const ink = n => `color-mix(in srgb,currentColor ${n}%,transparent)`;
  const INK = { bg: "transparent", card: "transparent", raised: ink(10), line: ink(22), text: "currentColor", muted: ink(68), accent: "#3b82f6", link: "#1751d5", on: "#ffffff" };
  const FANCY = /<(style|iframe)\b|\s(style|id|class)\s*=/i;
  const FIELDS = [["interests_general", () => T("общее", "general")], ["interests_music", () => T("музыка", "music")], ["interests_movies", () => T("кино", "movies")], ["interests_television", () => T("сериалы и тв", "television")], ["interests_books", () => T("книги", "books")], ["interests_heroes", () => T("герои", "heroes")]];

  const heading = (text, more) => div("section-header heading", el("h4", {}, more, text));
  const starred = p => p.favorite ? T("в избранном", "a favorite") : T("в избранное", "favorite");
  const letter = p => el("span", { className: "st-avatar-placeholder" }, ([...R.name(p)][0] || "?").toUpperCase());
  // a picture that's gone leaves the letter, not a broken square
  const photo = (p, props) => p.avatar_id ? el("img", { alt: "", onerror() { this.replaceWith(letter(p)); }, ...props, src: R.pic(p.avatar_id) }) : letter(p);
  const favor = async p => { await R.call(p.favorite ? "DELETE" : "PUT", "/me/favorites/" + p.id); p.favorite = !p.favorite; };
  // the same thing can be pressed in the bar and on the page itself. whoever changed it tells the other one,
  // or a button that still says "add" would take the request back
  const knot = () => { const all = new Set(); return { on: f => all.add(f), say: () => all.forEach(f => f()) }; };
  // pictures fade in here too, a box of its own doesn't tell the page about them. each one only once
  const seen = new Set();
  const soft = e => {
    const i = e.target;
    if (i.tagName !== "IMG" || /^(data|blob):/.test(i.src) || seen.has(i.src)) return;
    if (seen.size > 1000) seen.clear();
    seen.add(i.src);
    R.move(i, [{ opacity: 0 }, {}], 160);
  };
  // while you design, the page is made again on every letter. the comments are the same all along, so they just move over
  let spare = null;
  const talks = (p, mine, classic) => {
    const make = () => R.comments("/people/" + p.id, { can: p.can_comment, why: T("хозяин профиля закрыл комментарии", "comments are closed on this profile"), owner: mine, count: p.comment_count, classic });
    if (!st.draft?.()) { spare = null; return make(); }
    const key = [p.id, p.can_comment, classic, T("ru", "en")].join();
    if (spare?.key !== key) spare = { key, node: make() };
    return spare.node;
  };
  function page(p, me, friends, blogs, notes, tie = knot()) {
    const mine = p.id === me?.id, name = R.name(p), host = div("rf-stage"), sh = host.attachShadow({ mode: "open" });
    let css = "";
    // every field can bring its own styles along, they all work together like on the site
    const part = (s, theme) => { const x = R.html(s, { ids: true, loose: true, theme }); css += x.css; return x.node; };
    // a theme counts on the rows being where the site has them, empty or not. the designer needs them to click on
    const raw = p.html_css_code || "", themed = !!raw.trim() || ["about", "meet", ...FIELDS.map(f => f[0])].some(k => FANCY.test(p[k] || ""));
    const classic = themed || !!st.draft?.();
    // a field with no tags at all is css and nothing else
    let extra = null;
    if (raw && !/<[a-z!/]/i.test(raw)) css += raw; else if (raw) extra = part(raw, true);
    const written = s => /<[a-z]/i.test(s) ? part(s) : el("span", { style: "white-space:pre-wrap" }, R.text(s));
    if (classic) {
      const plain = s => /<[a-z]/i.test(s) ? part(s) : el("p", { className: "st-layout-text" }, R.text(s));
      const root = el("html", {}, R.classic(p, { me, friends, blogs, notes, written: plain, extra, comments: talks(p, mine, true), tie }));
      root.setAttribute("data-profile-layout-root", "");
      const { css: theirs, fonts } = R.css_of(css);
      R.fonts(fonts);
      const ours = `html{${Object.entries(INK).map(([k, v]) => `--${k}:${v}`).join(";")}}.rf-comments{font:inherit;color:inherit}.rf-comments .rf-btn,.rf-comments .rf-in{font-family:inherit}.rf-comments .st-body{display:block}`;
      sh.append(el("style", { textContent: `@layer rf-base,rf-parts;@layer rf-base{${R.classicCss}}@layer rf-parts{${R.sheet()}${ours}}` }), el("style", { textContent: theirs }), root);
      return { host, themed, root };
    }
    const contact = (i, text, f, to) => div("contact-item", to ? link(to, {}, icon(i), text) : Object.assign(btn([icon(i), text], f), { className: "contact-aero" }));
    const star = contact("star", starred(p), async () => { await favor(p); tie.say(); });
    tie.on(() => { star.firstChild.lastChild.data = starred(p); });
    const look = () => st.view(R.pic(p.avatar_id));

    const left = div("col w-40 left profile-left-col",
      el("span", {}, el("h1", { className: "st-profile-name" }, name, R.badge(p))),
      div("general-about",
        div("profile-pic", photo(p, { className: "st-avatar", alt: name, tabIndex: 0, role: "button", ariaLabel: T("открыть картинку", "open the picture"), onclick: look, onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); look(); } } })),
        div("details st-profile-details profile-info", p.status && el("p", {}, R.text(p.status)), p.intro && el("p", {}, p.intro), p.identity_label && el("p", {}, p.identity_label),
          el("p", {}, T("с нами с ", "here since ") + new Date(p.created_at).toLocaleDateString(T("ru-RU", "en-GB"), { day: "numeric", month: "long", year: "numeric" })), p.views_count != null && el("p", {}, R.many(p.views_count, ["просмотр", "просмотра", "просмотров"], ["view", "views"])))),
      (p.early_member || p.early_app_user) && div("awards", p.early_member && el("p", { className: "award first-100-profile-badge" }, "🏅 " + T("из первой сотни", "one of the first 100")), p.early_app_user && el("p", { className: "award early-app-user-award" }, "📱 " + T("один из первых в приложении", "early app user"))),
      (p.mood || mine) && div("mood", el("p", {}, el("b", {}, T("настроение: ", "mood: ")), p.mood || "—")),
      me && !mine && div("contact contact-box", heading(T("связаться", "contact")), div("inner st-profile-contact",
        contact("talk", T("написать", "message"), async b => {
          const at = location.href, c = await R.call("POST", "/chat/conversations", { user_id: p.id });
          // you may have left while it was asking
          if (b.isConnected && location.href === at) R.go("/messenger/" + c.id);
        }),
        star,
        contact("heart", T("отношения", "relationship"), null, "/relationships/request/" + p.id), contact("block", T("заблокировать", "block"), null, "/block_user?id=" + p.id))),
      div("url-info st-profile-url", el("p", {}, el("b", {}, T("адрес профиля", "profile address"))), el("p", {}, link(R.to(p), {}, location.host + R.to(p)))),
      FIELDS.some(([k]) => p[k]) && div("table-section interests-section", heading(T("интересы", "interests")), div("inner", el("table", { className: "details-table interests-table" }, el("tbody", {}, FIELDS.filter(([k]) => p[k]).map(([k, t]) => el("tr", {}, el("td", { className: "label-col" }, el("p", {}, t())), el("td", { className: "data-col" }, written(p[k])))))))),
      p.links?.length > 0 && div("table-section links-section", heading(T("ссылки", "links")), div("inner", el("table", { className: "details-table" }, el("tbody", {}, p.links.map(l => el("tr", {}, el("td", { className: "label-col" }, el("p", {}, l.label)), el("td", { className: "data-col" }, R.away(l.url, l.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60))))))))),
      p.relationships?.length > 0 && div("table-section relationships-section", heading(T("отношения", "relationships")), div("inner", el("table", { className: "details-table" }, el("tbody", {}, p.relationships.map(r => el("tr", {}, el("td", { className: "label-col" }, el("p", {}, R.role(r.label))), el("td", { className: "data-col" }, link(R.to(r), {}, R.name(r))))))))));

    const blurb = (title, s) => s ? div("section", el("h4", { className: "blurb-header" }, title), div("blurb-content", written(s))) : null;
    const some = (cls, title, list, all, to) => list.length ? div(cls, el("h4", {}, link(all, {}, T("все", "all")), title), list.slice(0, 5).map(e => el("p", {}, link(to + e.id, {}, e.title), " ", el("small", {}, R.ago(e.created_at))))) : null;
    const right = div("col right profile-right-col",
      some("blog-preview st-profile-blogs", T("последнее в блоге", "latest blog posts"), blogs, "/blog/user/" + encodeURIComponent(p.username), "/blog/"),
      some("blog-preview profile-bulletins", T("бюллетени", "bulletins"), notes, "/bulletins/user/" + encodeURIComponent(p.username), "/bulletin/"),
      (p.about || p.meet || mine) && div("blurbs st-profile-blurbs", heading(T("о себе", "blurbs"), mine && link("/edit_profile", {}, T("изменить", "edit"))), div("inner",
        blurb(T("обо мне:", "about me:"), p.about), blurb(T("с кем хочу познакомиться:", "who i'd like to meet:"), p.meet), !p.about && !p.meet && el("p", {}, T("расскажи о себе, тут пока пусто", "say something about yourself, it's empty here")))),
      div("friends", heading(T("друзья", "friends"), link("/friends/" + encodeURIComponent(p.username), {}, T("все", "all"))), div("inner",
        el("p", { className: "st-friend-count" }, el("span", { className: "count" }, R.many(p.friend_count || 0, ["друг", "друга", "друзей"], ["friend", "friends"]))),
        div("friends-grid", friends.slice(0, 8).map(f => div("person friend-node", link(R.to(f), {}, photo(f, { loading: "lazy", decoding: "async" }), el("p", {}, R.name(f)))))))),
      div("friends st-profile-comments", div("inner st-comments", talks(p, mine, false))));

    const main = el("main", { className: "st-profile-page st-profile-theme" }, div("row profile st-profile-columns st-compatible-profile", left, right));
    const root = el("html", {}, el("body", {}, div("container", main, extra && el("div", { id: "code" }, extra))));
    root.setAttribute("data-profile-layout-root", "");
    sh.addEventListener("load", soft, true);
    sh.append(el("style", { textContent: BASE + `@layer rf-parts{${R.sheet()}}` }), root);
    return { host, themed, root };
  }

  // the friend button of the bar, in step with the one a themed page has
  const friend = (p, tie) => {
    let h = R.friend(p), was = p.friendship;
    const eye = new MutationObserver(() => { if (was !== p.friendship) { was = p.friendship; tie.say(); } }), watch = () => eye.observe(h, { childList: true });
    watch();
    tie.on(() => {
      if (was === p.friendship) return;
      was = p.friendship;
      eye.disconnect();
      const n = R.friend(p);
      h.replaceWith(n);
      h = n;
      watch();
      R.move(h.firstElementChild, [{ opacity: 0 }, {}], 140);
    });
    return h;
  };
  const okay = new Set();
  // the bar over the profile. it isn't part of the theme, so the buttons are always where you expect them
  const bar = (p, me, mine, tie) => div("rf-pbar",
    btn(icon("back"), () => R.back(), "icon", T("назад", "back")), div("rf-pname", R.face(p, 30), el("b", {}, R.name(p)), el("small", { title: T("с нами с ", "here since ") + new Date(p.created_at).toLocaleDateString(T("ru-RU", "en-GB")) }, "@" + p.username, p.views_count != null && " · " + R.many(p.views_count, ["просмотр", "просмотра", "просмотров"], ["view", "views"]))),
    p.featured_club && btn(T("клуб", "club"), () => {
      const slug = p.featured_club.username ?? p.featured_club.slug;
      if (typeof slug === "string" && /^[\w-]+$/.test(slug)) R.go("/club/" + slug);
      else R.original();
    }),
    mine ? [btn([icon("edit"), T("изменить", "edit")], () => R.go("/edit_profile")), btn([icon("brush"), T("оформить", "design")], () => st.design?.(), "go", "ctrl+e")]
      : me && [friend(p, tie), R.write(p)],
    div("rf-seg", btn("reforged", () => {}, "on"), btn("original", () => R.original(), "", T("как этот профиль выглядит на сайте", "the way the site shows this profile"))),
    btn(icon("more"), b => R.menu(b, [
      R.item("link", T("скопировать ссылку", "copy the link"), async () => { await navigator.clipboard.writeText(location.origin + R.to(p)); R.toast(T("ссылка на профиль скопирована", "the profile link is copied")); }),
      !mine && me && R.item("star", p.favorite ? T("убрать из избранного", "remove from favorites") : T("в избранное", "add to favorites"), async () => { await favor(p); tie.say(); R.toast(p.favorite ? T("теперь в избранном", "added to favorites") : T("больше не в избранном", "not in favorites anymore")); }),
      // a themed page has no place for it, the site's own box doesn't have it there
      !mine && me && R.item("heart", T("предложить отношения", "ask for a relationship"), () => R.go("/relationships/request/" + p.id)),
      // the app's own thing: their new posts come as notifications
      !mine && me && st.follows && R.item("sub", st.follows(p.id) ? T("не следить за записями", "stop following posts") : T("следить за записями", "follow posts"), () => R.toast(st.follow(p) ? T("новые записи придут уведомлением", "new posts will come as notifications") : T("больше не слежу", "not following anymore"))),
      !mine && me && R.item("flag", T("пожаловаться", "report"), () => R.go("/report/profile/" + p.id)),
      !mine && me && R.item("block", T("заблокировать", "block"), () => R.go("/block_user?id=" + p.id), "red"),
    ]), "icon", T("ещё", "more")));

  route(/^\/profile(?:\/([^/]+))?(\/comments)?\/?$/, async (m, q, ctx) => {
    // someone's page opens even if we couldn't find out who you are. your own one can't
    const me = await R.me().catch(e => { if (!m[1]) throw e; return null; });
    let who = m[1] || me?.id;
    try { who &&= decodeURIComponent(who); } catch {}
    if (!who) return div("rf-gate", R.empty(T("сначала войди", "log in first")), link("/login", "rf-btn go", T("войти", "log in")));
    const mine = !!me && [me.id, me.username?.toLowerCase()].includes(who.toLowerCase());
    const rest = id => Promise.all([R.get(`/people/${id}/friends`).catch(() => []), ...["blog", "bulletin"].map(k => R.get(`/entries?kind=${k}&compact=true&author=${id}`).catch(() => []))]);
    // whose id we know already, all of it can come at once
    const early = mine && rest(me.id);
    // looking at someone counts as a visit, the same as on the site. coming back in a minute doesn't count twice
    const p = await R.get("/people/" + encodeURIComponent(mine ? me.id : who) + (mine ? "" : "?count_view=true"), 60000);
    ctx.head(R.name(p));
    const tie = knot();
    // the owner marked it as something not everyone wants to see. ask once, remember till the app closes
    if (p.sensitive_content && !mine && !okay.has(p.id)) return [bar(p, me, mine, tie), div("rf-gate", R.empty(T("не всем такое по душе", "not for everyone"), T("хозяин отметил этот профиль как чувствительный", "the owner marked this profile as sensitive")), div("rf-row", btn(T("всё равно показать", "show it anyway"), () => { okay.add(p.id); ctx.again(); }, "go"), btn(T("назад", "back"), () => R.back())))];
    const [friends, blogs, notes] = await (early || rest(p.id));
    // you're somewhere else already: don't make a page nobody sees, its comments would go and load
    if (!ctx.alive()) return [];
    const { host, root } = page(p, me, friends, blogs, notes, tie);
    // right away, and once more when the things above took their size. not if you came back to your place or moved already
    if (m[2] || /^#comment/.test(location.hash)) for (const ms of [0, 400]) setTimeout(() => { if (!root.scrollTop) root.querySelector("#comments")?.scrollIntoView({ block: "start" }); }, ms);
    return [bar(p, me, mine, tie), host];
  }, { wide: true, full: true });

  // the same box shows how a theme will look before you save it
  R.profilePage = page;
})();
