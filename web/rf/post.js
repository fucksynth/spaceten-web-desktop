// one post with its comments, and writing a new one. the comments are the same everywhere, profiles use them too
(() => {
  const st = window.__st, R = st?.rf;
  if (!R) return;
  const { T, el, div, btn, icon, link, route, KIND } = R;
  const EMO = ["❤️", "👍", "😂", "😮", "😢", "🔥", "👎", "💯"];
  const copy = async (text, said) => { await navigator.clipboard.writeText(text); R.toast(said); };
  // comments you began and didn't send. they outlive the page: a reload, an update, a closed app
  const DRAFTS = "spaceten-rf-draft:comments";
  const drafts = new Map((() => { try { const l = JSON.parse(localStorage.getItem(DRAFTS)); return Array.isArray(l) ? l.filter(x => Array.isArray(x) && x.length === 2) : []; } catch { return []; } })());
  const targets = (() => { try { return new Map(JSON.parse(localStorage.getItem(DRAFTS + ":paths")) || []); } catch { return new Map(); } })();
  let later = 0, pending = null;
  const store = () => {
    clearTimeout(later);
    later = 0;
    for (const k of targets.keys()) if (!drafts.has(k)) targets.delete(k);
    try { localStorage.setItem(DRAFTS + ":paths", JSON.stringify([...targets])); } catch {}
    try { drafts.size ? localStorage.setItem(DRAFTS, JSON.stringify([...drafts])) : localStorage.removeItem(DRAFTS); } catch {}
  };
  const keep = (key, text) => {
    drafts.delete(key);
    if (text.trim()) {
      drafts.set(key, text);
      targets.set(key, { path: location.pathname, name: document.title.split(" | ")[0], time: Date.now() });
    }
    // the oldest one makes room
    if (drafts.size > 30) drafts.delete(drafts.keys().next().value);
    later ||= setTimeout(store, 400);
  };
  st.flushDrafts = () => { if (later) store(); pending?.(); };
  addEventListener("pagehide", st.flushDrafts);
  const draftPaths = { blog:"/create_blog", bulletin:"/create_bulletin", forum:"/forum/new_topic", layout:"/layouts/share" };
  st.postDrafts = id => {
    st.flushDrafts();
    const out = [], prefix = "spaceten-rf-draft:" + id + ":";
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      try {
        const d = JSON.parse(localStorage.getItem(key)), kind = key.slice(prefix.length).split(":")[0];
        const club = key.includes(":club:"), path = club ? d.path : draftPaths[kind];
        if (!KIND[kind]) continue;
        out.push({ path, name:d.title || KIND[kind].name(), text:d.body || T("без текста","no text"), time:d.time, key });
      } catch {}
    }
    for (const [key,text] of [...drafts].reverse()) {
      const [author, home, parent] = key.split(",");
      if (author !== id) continue;
      const meta = targets.get(key), [,type,target] = home.split("/");
      const path = meta?.path || (type === "people" ? "/profile/"+target : null);
      out.push({ name:meta?.name || T("комментарий","comment"), text, time:meta?.time, key, path,
        target:type === "entries" ? target : null, parent, comment:true });
    }
    return out.sort((a,b) => (b.time || 0)-(a.time || 0));
  };
  st.resumeDraft = async d => {
    let path = d.path;
    if (!path && d.target && R.ID.test(d.target)) {
      const e = await R.get("/entries/" + d.target);
      path = (e.club_username ? "/entry/" : KIND[e.kind]?.path) + e.id;
    }
    if (!path || !/^\/(?:profile|entry|blog|forum|layouts|bulletin|create_blog|create_bulletin|club)(?:\/|$)/.test(path))
      throw Error(T("открой эту запись из клуба","open this post from its club"));
    if (d.comment) {
      const hash = d.parent ? "#comment-" + d.parent : "#comments";
      if (location.pathname === path) {
        history.replaceState(history.state,"",path + hash);
        return R.again();
      }
      path += hash;
    }
    R.go(path);
  };

  // the same as in the chat: enter sends, shift+enter is a new line
  const sends = e => e.key === "Enter" && !e.shiftKey && !e.isComposing;

  // "@" and a few letters: who could that be. the ones already talking here come first, then the site's own search
  const NICK = /^[\w.]{0,31}\w$/;
  const nicks = (t, near = () => []) => {
    let box = null, turn = 0, wait = 0, list = [], on = 0;
    const word = () => t.selectionStart !== t.selectionEnd ? null : /(?:^|[\s(])@([\w.]{0,32})$/.exec(t.value.slice(0, t.selectionStart))?.[1] ?? null;
    const shut = () => { turn++; clearTimeout(wait); box?.remove(); box = null; list = []; };
    const take = p => {
      const q = word(), end = t.selectionStart;
      shut();
      if (q == null) return;
      t.setRangeText("@" + p.username + " ", end - q.length - 1, end, "end");
      t.dispatchEvent(new Event("input", { bubbles: true }));
      t.focus({ preventScroll: true });
    };
    const mark = () => [...box.children].forEach((b, i) => { b.classList.toggle("on", i === on); b.ariaSelected = String(i === on); });
    // where the "@" is: the same text in a box of the same shape tells
    const spot = back => {
      const s = getComputedStyle(t), m = div(""), dot = el("span", {}, "@"), r = t.getBoundingClientRect();
      for (const k of ["font", "letterSpacing", "padding", "border", "boxSizing", "lineHeight"]) m.style[k] = s[k];
      Object.assign(m.style, { position: "fixed", visibility: "hidden", left: 0, top: 0, width: r.width + "px", whiteSpace: "pre-wrap", overflowWrap: "break-word" });
      m.append(t.value.slice(0, back), dot);
      R.root.append(m);
      const a = { x: r.left + dot.offsetLeft, y: r.top + dot.offsetTop - t.scrollTop, h: dot.offsetHeight };
      m.remove();
      return a;
    };
    const draw = (people, q) => {
      list = people;
      on = 0;
      box?.remove();
      box = null;
      if (!list.length || !R.root?.isConnected) return;
      box = el("div", { className: "rf-menu rf-names", role: "listbox" }, list.map(p => {
        const b = el("button", { type: "button", className: "rf-btn item", role: "option", tabIndex: -1 }, R.face(p, 24), el("b", {}, R.name(p)), el("small", {}, "@" + p.username));
        b.onclick = () => take(p);
        return b;
      }));
      // a press in here doesn't take the cursor out of the text
      box.addEventListener("pointerdown", e => e.preventDefault());
      box.addEventListener("mousedown", e => e.preventDefault());
      R.root.append(box);
      const a = spot(t.selectionStart - q.length - 1), w = box.offsetWidth, h = box.offsetHeight;
      box.style.left = Math.max(8, Math.min(innerWidth - w - 8, a.x - 8)) + "px";
      box.style.top = (a.y + a.h + h + 10 > innerHeight ? Math.max(8, a.y - h - 6) : a.y + a.h + 4) + "px";
      mark();
    };
    const look = () => {
      const q = word();
      if (q == null) return shut();
      const mine = ++turn, low = q.toLowerCase(), fits = p => NICK.test(p.username ?? "") && (!low || p.username.toLowerCase().includes(low) || R.name(p).toLowerCase().includes(low));
      // the whole nickname, then those that start with it, then a name that does, then the rest
      const rank = p => { const u = p.username.toLowerCase(); return u === low ? 0 : u.startsWith(low) ? 1 : R.name(p).toLowerCase().startsWith(low) ? 2 : 3; };
      const uniq = l => [...new Map(l.filter(fits).map(p => [p.username, p])).values()].sort((a, b) => rank(a) - rank(b)).slice(0, 6), here = uniq(near());
      draw(here, q);
      clearTimeout(wait);
      if (q) wait = setTimeout(async () => {
        const got = await R.get("/people?" + new URLSearchParams({ q, limit: 48 }), 60000).catch(() => []);
        if (mine !== turn || word() !== q) return;
        const all = uniq([...here, ...got]), was = list[on]?.username;
        if (all.map(p => p.username).join() === list.map(p => p.username).join()) return;
        draw(all, q);
        on = Math.max(0, all.findIndex(p => p.username === was));
        if (box) mark();
      }, 180);
    };
    t.addEventListener("input", look);
    t.addEventListener("click", () => box && look());
    t.addEventListener("blur", shut);
    addEventListener("scroll", function gone(e) { if (!t.isConnected) return removeEventListener("scroll", gone, true); if (box && e.target !== t && !box.contains(e.target)) shut(); }, { capture: true, passive: true });
    t.addEventListener("keydown", e => {
      if (!box || e.isComposing) return;
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (d) { on = (on + d + list.length) % list.length; mark(); }
      else if (e.key === "Enter" && !e.shiftKey || e.key === "Tab") take(list[on]);
      else if (e.key === "Escape") shut();
      else return void (/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key) && shut());
      e.preventDefault();
      // the same enter would send it
      e.stopImmediatePropagation();
    });
  };

  // ---- comments. `home` is "/people/id" or "/entries/id". to: "comments" or "write" when the address asks for that place
  function commentOrder(change) {
    const key = "st.commentOrder", choices = new Map([
      ["site", T("как на сайте", "site order")],
      ["new", T("сначала новые", "newest first")],
      ["answers", T("больше ответов", "most replies")],
      ["likes", T("больше реакций", "most reactions")]
    ]);
    const caption = el("span"), menu = btn([icon("sort"), caption], b => {
      R.menu(b, [...choices].map(([value, label]) => {
        const selected = value === b.value;
        const item = R.item(selected ? "check" : "", label, () => {
          if (selected) return;
          pick(value);
          try { localStorage.setItem(key, value); } catch {}
          change();
        }, selected ? "on" : "");
        item.ariaPressed = String(selected);
        return item;
      }));
    }, "soft rf-order");
    function pick(value) {
      menu.value = choices.has(value) ? value : "site";
      caption.textContent = menu.value === "site" ? T("сортировка", "sort") : choices.get(menu.value);
      menu.title = menu.ariaLabel = T("сортировка комментариев", "sort comments") + " · " + choices.get(menu.value);
    }
    let saved;
    try { saved = localStorage.getItem(key); } catch {}
    pick(saved);
    return menu;
  }

  function ordered(rows, mode) {
    if (mode === "site") return rows;
    const score = t => mode === "answers" ? t.reply_count || 0 :
      mode === "likes" ? Object.values(t.root.reactions || {}).reduce((a, n) => a + Number(n), 0) : 0;
    return rows.slice().sort((a, b) => Number(!!b.root.pinned) - Number(!!a.root.pinned)
      || score(b) - score(a) || Date.parse(b.root.created_at) - Date.parse(a.root.created_at));
  }

  R.comments = (home, { can = true, why = "", owner = false, captcha = false, pin = false, count = 0, classic = false, to = "" } = {}) => {
    // classic: the same rows, in the table the site's themes expect
    const rows = classic ? el("tbody") : null, title = classic ? el("p", { className: "st-profile-comment-nav" }) : el("h2", { id: "comments" }), list = rows ? el("table", { className: "comments-table" }, rows) : div("rf-threads"), into = rows ?? list, foot = div("rf-foot"), box = div("rf-comments");
    // seen: threads that are here or were here. slip: a thread got deleted, so the next page starts one earlier than it did
    // views: every comment on the page, by id. the site puts new threads at the end under a post, and on top on a profile
    const seen = new Set(), threads = new Map(), views = new Map(), below = home.startsWith("/entries/");
    const menu = commentOrder(() => sort(true));
    function sort(reset = false) {
      if (!reset && menu.value === "site") return;
      const rows = [...threads.values()].filter(s => s.node.parentNode === into);
      if (menu.value === "site") rows.sort((a, b) => Number(!!b.root.pinned) - Number(!!a.root.pinned)
        || (below ? 1 : -1) * (Date.parse(a.root.created_at) - Date.parse(b.root.created_at)));
      let next = into.firstElementChild;
      for (const { node } of ordered(rows, menu.value)) {
        if (node !== next) into.insertBefore(node, next);
        next = node.nextElementSibling;
      }
    }
    const folks = () => [...views.values()].map(v => v.c).reverse();
    // newest: when the latest thread the site gave us was started. edits: you sent or changed something, so an answer that was on its way is old news
    let total = count || 0, page = 0, turn = 0, slip = 0, rest = false, meId = null, self = null, free = true, newest = 0, edits = 0, asking = false;
    const show = () => {
      menu.hidden = into.childElementCount < 2;
      sort();
      if (!classic) return title.textContent = T("комментарии", "comments") + (total ? " · " + total : "");
      title.replaceChildren(T("Показано ", "Displaying "), el("span", { className: "count", textContent: Math.min(into.childElementCount, total) }), T(" из ", " of "), el("span", { className: "count", textContent: total }), T(" комментариев", " comments"));
    };
    // only what's new comes in. a table row can't move, it just fades
    const come = news => news.slice(0, 12).forEach(n => R.move(n, n.tagName === "TR" ? [{ opacity: 0 }, {}] : [{ opacity: 0, transform: "translateY(6px)" }, {}], 180));

    // s is its thread: how many answers it has in all, and the last page of them we've seen
    const one = (c, root, s) => {
      let node = null, form = null, last = 0;
      const mine = c.author_id === meId;
      const body = div(classic ? "st-body" : "rf-ctext"), rx = div(classic ? "st-comment-reaction-counts" : "rf-rx"), slot = div(""), pills = new Map();
      const said = document.createTextNode("");
      const draw = () => {
        body.replaceChildren(...[c.reply_to_name && el("span", { className: "rf-re" }, "↪ " + c.reply_to_name + " "), R.text(c.body)].filter(Boolean));
        said.data = !c.edited_at ? "" : classic ? T("изменён", "edited") : T(" · изменён", " · edited");
      };
      draw();
      // the ones that stay are the same buttons, so only what changed moves
      const faces = live => {
        const all = Object.entries(c.reactions || {}).filter(x => x[1] > 0), has = new Set(all.map(x => x[0]));
        for (const [e, b] of pills) if (!has.has(e)) { pills.delete(e); R.gone(b); }
        for (const [e, n] of all) {
          let b = pills.get(e);
          if (!b) {
            b = btn([e, el(classic ? "span" : "small")], () => react(e));
            if (classic) b.className = "st-comment-reaction-pill";
            pills.set(e, b);
            rx.append(b);
            if (live) R.move(b, [{ opacity: 0, transform: "scale(.7)" }, {}], 160);
          }
          b.lastChild.textContent = n;
          if (!classic) b.classList.toggle("on", c.my_reaction === e);
          b.ariaPressed = String(c.my_reaction === e);
        }
      };
      // shows at once, and goes back if the site says no. of two quick ones the last one counts
      const react = async emo => {
        if (!meId) throw Error(T("сначала войди", "log in first"));
        const was = { reactions: c.reactions, my_reaction: c.my_reaction }, now = { ...c.reactions }, my = c.my_reaction === emo ? null : emo, mine = ++last;
        if (c.my_reaction) now[c.my_reaction] = (now[c.my_reaction] || 1) - 1;
        if (my) now[my] = (now[my] || 0) + 1;
        const set = x => { c.reactions = x.reactions || {}; c.my_reaction = x.my_reaction ?? null; faces(true); sort(); };
        set({ reactions: now, my_reaction: my });
        edits++;
        try {
          const r = await R.call("PATCH", `/comments/${c.id}/reaction`, { reaction: my });
          if (r && mine === last) set(r);
        } catch (e) { if (mine === last) set(was); throw e; } finally { edits++; }
      };
      // the site's newer idea of this comment. only what's different is drawn again
      const flat = x => JSON.stringify(Object.entries(x || {}).filter(y => y[1] > 0).sort());
      views.set(c.id, {
        c, get node() { return node; },
        // you're writing under it or changing it: it stays till you're done
        held: () => !!form || [...slot.querySelectorAll("textarea")].some(t => t.value.trim()),
        set(n) {
          if (n.body !== c.body || n.edited_at !== c.edited_at) { c.body = n.body; c.edited_at = n.edited_at; draw(); }
          if (flat(n.reactions) !== flat(c.reactions) || (n.my_reaction ?? null) !== (c.my_reaction ?? null)) { c.reactions = n.reactions || {}; c.my_reaction = n.my_reaction ?? null; faces(true); }
          c.pinned = n.pinned;
        },
      });
      faces();
      const edit = () => {
        if (form) return form.querySelector("textarea").focus();
        const t = R.area(c.body, { maxLength: 10000, ariaLabel: T("текст комментария", "the comment's text") });
        nicks(t, folks);
        const close = () => { if (!form) return; form.replaceWith(body); form = null; R.move(body, [{ opacity: 0 }, {}], 140); };
        const save = btn(T("сохранить", "save"), async () => {
          const v = t.value.trim();
          if (v !== (c.body || "").trim()) {
            if (!v && !c.media?.length) { t.focus(); throw Error(T("пустой не сохранить, его можно удалить", "an empty one can't be saved, but you can delete it")); }
            edits++;
            try { await R.call("PATCH", "/comments/" + c.id, { body: v }); } finally { edits++; }
            c.body = v;
            c.edited_at = new Date().toISOString();
            draw();
          }
          close();
        }, "go", T("сохранить: enter, новая строка: shift+enter", "save: enter, new line: shift+enter"));
        form = div("rf-edit", t, div("rf-row", save, btn(T("отмена", "cancel"), close)));
        form.addEventListener("keydown", e => {
          if (e.target === t && sends(e)) { e.preventDefault(); save.click(); }
          // esc doesn't throw away what you changed
          if (e.key === "Escape" && t.value === (c.body ?? "")) { e.stopPropagation(); close(); }
        });
        body.replaceWith(form);
        R.move(form, [{ opacity: 0 }, {}], 140);
        t.focus();
      };
      const gone = async () => {
        edits++;
        try { await R.call("DELETE", "/comments/" + c.id); } finally { edits++; }
        R.shut();
        views.delete(c.id);
        // its answers go with it
        const top = !c.parent_id;
        total = Math.max(0, total - 1 - (top ? s.n : 0));
        if (top) slip = 1; else { s.n = Math.max(0, s.n - 1); s.page = Math.max(0, s.page - 1); }
        show();
        await R.gone(top && node.parentElement?.matches(".rf-thread") ? node.parentElement : node);
        show();
        if (!into.childElementCount) ends();
      };
      const menu = btn(icon("more"), b => R.menu(b, [
        c.body && R.item("copy", T("скопировать текст", "copy the text"), () => copy(c.body, T("текст скопирован", "the text is copied"))),
        pin && !c.parent_id && R.item("pin", c.pinned ? T("открепить", "unpin") : T("закрепить", "pin"), async () => {
          await R.call(c.pinned ? "DELETE" : "PUT", `${home}/comments/${c.id}/pin`);
          R.toast(c.pinned ? T("больше не закреплён", "not pinned anymore") : T("закреплён, теперь он сверху", "pinned, it's on top now"));
          await load(true);
        }),
        // the time to edit runs out while you look at it
        mine && Date.now() < Date.parse(c.editable_until || 0) && R.item("edit", T("изменить", "edit"), edit),
        !mine && meId && R.item("flag", T("пожаловаться", "report"), () => R.go("/report/comment/" + c.id)),
        (mine || owner) && R.sure([icon("trash"), T("удалить", "delete")], T("точно удалить?", "really delete?"), gone, "item red"),
      ]), "icon soft", T("ещё", "more"));
      const answer = b => {
        if (slot.firstChild) return R.gone(slot.firstChild);
        const w = writer({ to: R.name(c), parent: c.id, done: (n, here) => {
          if (!here) {
            s.n++;
            sort();
            const x = one({ ...n, reply_to_name: n.reply_to_name ?? R.name(c) }, root, s);
            root.append(x);
            R.grow(x);
          }
          R.gone(w.node);
          b.focus({ preventScroll: true });
        } });
        w.node.addEventListener("keydown", e => { if (e.key === "Escape" && w.blank()) { e.stopPropagation(); R.gone(w.node); b.focus({ preventScroll: true }); } });
        slot.append(w.node);
        R.grow(w.node);
        w.focus();
      };
      const deeds = [meId && btn(icon("smile"), b => R.menu(b, [div("rf-emo", EMO.map(e => {
        const x = btn(e, () => { R.shut(); return react(e); });
        // the one you've chosen: another click takes it back
        if (c.my_reaction === e) { x.style.background = "var(--raised)"; x.ariaPressed = "true"; }
        return x;
      }))]), "icon soft", T("реакция", "react")),
        meId && can && btn([icon("reply"), T("ответить", "reply")], answer, "soft rf-reply"), menu];
      if (classic) {
        const when = el("p", { className: "st-byline" }, R.when(c.created_at), said, c.pinned && el("b", {}, T("закреплён", "pinned")));
        const foot = div("st-comment-footer", div("st-comment-interactions", rx, div("st-actions st-comment-actions", deeds)));
        node = c.parent_id
          ? el("article", { className: "st-comment-reply" }, R.classicPhoto(c, 28, "st-reply-avatar"), div("st-comment-main", el("p", { className: "st-byline" }, el("b", {}, R.user(c)), [...when.childNodes]), body, R.pics(c.media), foot, slot))
          : el("tr", {}, el("td", {}, el("p", {}, link(R.to(c), {}, R.name(c)), R.badge(c)), link(R.to(c), {}, R.classicPhoto(c, 100, "pfp-fallback"))), el("td", {}, div("st-comment-main", when, body, R.pics(c.media), foot, slot), root.parentElement ?? root));
        node.id = "comment-" + c.id;
        node.dataset.c = c.id;
        return node;
      }
      return node = el("div", { className: "rf-c", id: "comment-" + c.id, data: { c: c.id } },
        link(R.to(c), {}, R.face(c, c.parent_id ? 30 : 38)),
        div("rf-cmain",
          div("rf-cby", R.user(c), el("small", {}, R.when(c.created_at), said), c.pinned && el("span", { className: "rf-tag hot" }, icon("pin"), T("закреплён", "pinned"))),
          body, R.pics(c.media),
          div("rf-cacts", rx, deeds),
          slot));
    };
    // the ones the site doesn't have anymore go. all: what it gave us, a run in time without holes. open ends: first, last: nothing before it, nothing after it.
    // anything outside of that run could simply be on another page
    const sweep = (all, mine, first, last) => {
      const ids = new Set(all.map(c => c.id)), at = all.filter(c => !c.pinned).map(c => Date.parse(c.created_at)), lo = first ? -Infinity : Math.min(...at), hi = last ? Infinity : Math.max(...at);
      for (const v of mine) {
        const t = Date.parse(v.c.created_at);
        if (ids.has(v.c.id) || v.c.pinned || v.held() || !(t > lo && t < hi)) continue;
        views.delete(v.c.id);
        threads.delete(v.c.id);
        const n = v.node;
        R.gone(!v.c.parent_id && n.parentElement?.matches(".rf-thread") ? n.parentElement : n).then(() => { if (!into.childElementCount) ends(); });
      }
    };
    const thread = (t, at = 0) => {
      const s = { root: t.root, get reply_count() { return this.n; }, n: t.reply_count || 0, page: 0, at }, placed = new Set();
      const kids = div(classic ? "st-reply-list" : "rf-replies"), branch = classic ? div("st-reply-branch", kids) : null, first = one(t.root, kids, s), node = classic ? first : div("rf-thread", first, kids);
      seen.add(t.root.id);
      threads.set(t.root.id, s);
      s.node = node;
      kids.append(...(t.replies || []).map(c => one(c, kids, s)));
      const left = () => s.n - kids.childElementCount, label = () => T("показать ответы: ", "show replies: ") + left();
      // the next page of answers. the ones that are here already only take their place, yours and the preview's go after
      s.more = async () => {
        const d = await R.get(`${home}/comments?threaded=true&thread_id=${t.root.id}&page=${s.page + 1}`), got = d.threads?.[0]?.replies || [];
        s.page++;
        const have = new Map([...kids.children].map(x => [x.dataset.c, x])), news = [];
        const next = got.filter(c => !placed.has(c.id)).map(c => {
          placed.add(c.id);
          if (have.has(c.id)) return have.get(c.id);
          const n = one(c, kids, s);
          news.push(n);
          return n;
        });
        kids.append(...next, ...[...have].filter(x => !placed.has(x[0])).map(x => x[1]));
        come(news);
        if (left() <= 0 || !got.length) b.remove(); else b.textContent = label();
        return got.length > 0;
      };
      const b = btn(label(), s.more, "soft");
      if (left() > 0) (branch ?? node).append(b);
      // somebody answered while you look. what's here stays where it is, or it'd take the focus out of what you're typing
      // now: the thread as the site gives it, with its first few answers. deep: it's on screen, so the rest of them gets a look too. says if it asked
      s.fresh = async (now, deep) => {
        const n = now.reply_count || 0, few = now.replies || [], all = left() <= 0, whole = few.length >= n, at = Math.max(1, s.page), mine = edits;
        const own = () => [...kids.children].map(x => views.get(x.dataset.c)).filter(Boolean);
        let got = few, asked = false;
        if (!whole && (n > s.n && all || n < s.n || deep && kids.childElementCount > few.length)) {
          asked = true;
          got = (await R.get(`${home}/comments?threaded=true&thread_id=${t.root.id}&page=${at}`, 0)).threads?.[0]?.replies || [];
          if (mine !== edits) return asked;
        }
        for (const c of got) views.get(c.id)?.set(c);
        const full = whole || at === 1 && got.length >= n;
        if (whole || asked) sweep(got, own(), whole || at === 1, full);
        // some were folded away anyway: only the number on the button grows
        if (all && (whole || asked)) {
          const have = new Set([...kids.children].map(x => x.dataset.c)), news = got.filter(c => !have.has(c.id)).map(c => one(c, kids, s));
          if (asked) { got.forEach(c => placed.add(c.id)); s.page = at; }
          kids.append(...news);
          come(news);
        }
        s.n = n;
        sort();
        b.textContent = label();
        if (left() > 0) (branch ?? node).append(b); else b.remove();
        return asked;
      };
      return node;
    };
    const writer = ({ to, parent = null, done }) => {
      const key = [meId, home, parent].join(), hint = to ? T("ответ для ", "reply to ") + to : T("написать комментарий", "write a comment");
      const t = R.area(drafts.get(key) ?? "", { maxLength: 10000, rows: 1, placeholder: hint, ariaLabel: hint });
      const node = div("rf-writer"), pics = R.attach(node, t);
      nicks(t, folks);
      // the captcha only comes once you're about to write
      let cap = null;
      const ask = still => {
        if (!captcha || cap) return;
        cap = R.captcha();
        pics.pick.before(cap.node);
        if (!still) R.grow(cap.node);
      };
      t.addEventListener("input", () => keep(key, t.value));
      const go = btn(icon("send"), async () => {
        const body = t.value.trim();
        if (!body && !pics.files.length) return t.focus();
        ask();
        if (cap && !cap.ok()) { cap.focus(); throw Error(T("сначала капча", "the captcha first")); }
        const media = await pics.upload();
        // /auth/me has no picture of you. it's asked for along the way, so your comment shows up right after it's sent
        const me = self ??= R.get("/people/" + meId, 600000).catch(() => { self = null; return R.me().catch(() => null); });
        let c;
        // a captcha works once, right or wrong. an answer goes away with its captcha, it needs no new one
        try { c = await R.call("POST", home + "/comments", { body, media, parent_id: parent, ...(cap?.value ?? {}) }); }
        catch (e) { cap?.renew(); throw e; }
        edits++;
        if (!parent) cap?.renew();
        // you may have typed on while it was going
        if (t.value.trim() === body) { t.value = ""; t.dispatchEvent(new Event("input")); }
        pics.clear();
        dispatchEvent(new Event("spaceten:comment-posted"));
        const p = await me, here = !!c?.id && !!find("comment-" + c.id);
        if (!here) total++;
        done({ created_at: new Date().toISOString(), editable_until: new Date(Date.now() + 18e5).toISOString(), reactions: {}, body, media, parent_id: parent, author_id: meId, username: p?.username, display_name: p?.display_name, avatar_id: p?.avatar_id, verified: p?.verified, ...c }, here);
        show();
      }, "send", T("отправить: enter, новая строка: shift+enter", "send: enter, new line: shift+enter"));
      // from the captcha box too, it comes later
      node.addEventListener("keydown", e => { if (e.target.matches("textarea,input:not([type=file])") && sends(e)) { e.preventDefault(); go.click(); } });
      node.append(div("rf-wbox", pics.button, t, go), pics.row, pics.pick);
      if (parent) ask(true); else node.addEventListener("focusin", () => ask());
      return { node, focus: () => t.focus(), blank: () => !t.value.trim() && !pics.files.length };
    };
    // what stands under the last one. the button is always the same, so the keyboard doesn't lose it
    const next = btn("", () => load(), "wide");
    const ends = () => {
      next.textContent = T("ещё комментарии", "more comments");
      if (rest) { if (foot.firstChild !== next) foot.replaceChildren(next); }
      else foot.replaceChildren(...(into.childElementCount ? [] : [R.empty(T("комментариев пока нет", "no comments yet"), can && meId ? T("напиши первый", "write the first one") : "")]));
    };
    // fresh: from the first page again. the old ones stay till the new ones are here
    const load = async fresh => {
      const mine = ++turn, back = slip, first = !into.childElementCount;
      let n = fresh ? 0 : Math.max(0, page - back), added = 0, tries = 0, d;
      slip = 0;
      if (!page) foot.replaceChildren(R.wait());
      try {
        // a page can turn out to hold only what's here already: new comments push the old ones down
        do {
          d = await R.get(`${home}/comments?threaded=true&page=${n + 1}`, n ? 15000 : 0);
          if (mine !== turn) return;
          if (fresh && !n) { seen.clear(); threads.clear(); views.clear(); into.replaceChildren(); }
          page = ++n;
          // you scrolled already, or came back to where you were: then nobody takes you away from there
          const s = R.root;
          if (first && n === 1 && s && !box.closest("[data-profile-layout-root]")) free = !s.scrollTop || s.scrollTop + s.clientHeight >= s.scrollHeight - 2;
          const news = (d.threads || []).filter(t => !seen.has(t.root.id)).map(t => thread(t, n));
          for (const t of d.threads || []) newest = Math.max(newest, Date.parse(t.root.created_at) || 0);
          into.append(...news);
          if (!fresh) come(news);
          added += news.length;
        } while (d.has_more && added < 5 && ++tries < 3);
        total = d.total ?? total;
        rest = !!d.has_more;
        show();
        ends();
      } catch (e) {
        if (mine !== turn) return;
        slip = slip || back;
        if (fresh && page) return R.toast(e.message, true);
        next.textContent = e.message + " · " + T("ещё раз", "try again");
        foot.replaceChildren(next);
      }
    };
    // what happened while you look: new threads and answers, reactions, edits, and what's gone.
    // it asks for the page where new ones come, and for the one you're looking at
    const visible = n => { const r = n.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    const fresh = async () => {
      if (!page || asking) return;
      const mine = turn, was = edits, old = () => mine !== turn || was !== edits || !box.isConnected;
      asking = true;
      try {
        const door = below ? page : 1, here = [...threads.values()].find(s => s.at && s.node.isConnected && visible(s.node))?.at ?? door;
        let deep = 2;
        for (const n of new Set([door, here])) {
          const d = await R.get(`${home}/comments?threaded=true&page=${n}`, 0);
          if (old()) return;
          const all = d.threads || [], more = !!d.has_more;
          total = d.total ?? total;
          const known = all.filter(t => threads.has(t.root.id) && views.has(t.root.id));
          if (n === door && !(below && rest)) {
            // on a profile an older one can move up because something got deleted, and that's not news. under a post the last page has nothing but news
            const news = all.filter(t => !seen.has(t.root.id) && (below || Date.parse(t.root.created_at) > newest)).map(t => thread(t, n));
            for (const t of all) newest = Math.max(newest, Date.parse(t.root.created_at) || 0);
            if (below) rest = more;
            if (news.length) {
              const near = below || title.getBoundingClientRect().bottom > 0;
              below ? into.append(...news) : into.prepend(...news);
              if (classic || !near) come(news); else news.forEach(R.grow);
            }
            if (news.length || below) ends();
          }
          for (const t of known) views.get(t.root.id)?.set(t.root);
          sweep(all.map(t => t.root), [...threads.keys()].map(id => views.get(id)).filter(Boolean), below ? n === 1 : !more, below ? !more : n === 1);
          show();
          for (const t of known) {
            const s = threads.get(t.root.id);
            if (old()) return;
            if (s && await s.fresh(t, deep > 0 && visible(s.node))) deep--;
          }
        }
      } catch {} finally { asking = false; }
    };
    R.live(box, fresh);
    // a notification can lead to a comment that's far down or folded away: its thread comes on top, opened up to it
    const find = id => box.querySelector("#" + CSS.escape(id));
    const bring = async id => {
      let c = await R.get("/comments/" + id);
      if (![c.entry_id, c.profile_id].includes(home.split("/")[2])) return;
      for (let i = 0; c.parent_id && i < 8; i++) c = await R.get("/comments/" + c.parent_id);
      if (c.parent_id) return;
      if (!threads.has(c.id)) {
        const t = (await R.get(`${home}/comments?threaded=true&thread_id=${c.id}&page=1`)).threads?.[0];
        // it could have come in the usual way while we asked
        if (!threads.has(c.id)) into.prepend(thread({ root: t?.root ?? c, replies: [], reply_count: t?.reply_count }));
        sort();
        show();
      }
      for (let i = 0; i < 30 && !find("comment-" + id) && await threads.get(c.id).more(); i++);
    };
    (async () => {
      meId = (await R.me().catch(() => null))?.id ?? null;
      const w = meId && can ? writer({ done: (c, here) => {
        if (here) return;
        const x = thread({ root: c, replies: [], reply_count: 0 });
        into.prepend(x);
        sort();
        if (!rest) ends();
        classic ? come([x]) : R.grow(x);
      } }) : null;
      box.append(div("rf-comments-head", title, menu), w?.node ?? div("rf-note", meId ? why || T("тут писать нельзя", "you can't write here") : link("/login", {}, T("войди, чтобы писать", "log in to write"))), list, foot);
      show();
      const hash = location.hash.slice(1), id = /^comment/.test(hash) ? hash : to ? "comments" : "";
      await load();
      if (!id || !free || !box.isConnected) return;
      const far = id.startsWith("comment-") && R.ID.test(id.slice(8));
      if (far && meId && !find(id)) await bring(id.slice(8)).catch(() => {});
      const n = far ? find(id) : null;
      (n ?? title).scrollIntoView({ block: "center" });
      if (n && drafts.has([meId, home, id.slice(8)].join())) n.querySelector(".rf-reply")?.click();
      // which one of them it was
      if (n) R.move(n, [{ outline: "2px solid var(--accent)", outlineOffset: "4px" }, { outline: "2px solid var(--accent)", outlineOffset: "4px", offset: .6 }, { outline: "2px solid transparent", outlineOffset: "4px" }], 1600);
      else if (to === "write") w?.focus();
    })();
    return box;
  };

  // the look of a blog post lives in its own box, so it can't repaint anything else
  const dressed = (text, theme, cls = "") => {
    // the text first: a player the css hides is music, and css_of looks for those among what was just made
    const host = div(cls), sh = host.attachShadow({ mode: "open" }), inner = div("blog-content blog-entry st-blog-theme", R.body(text, "st-body", true)), { css, fonts } = R.css_of(theme);
    sh.append(
      el("style", { textContent: ":host{display:block;contain:content;border-radius:14px;overflow:hidden}.st-body{padding:16px 18px;overflow-wrap:anywhere}.lines{white-space:pre-wrap}img{max-width:100%;height:auto;border-radius:10px}a{color:inherit}" + R.marksCss }),
      el("style", { textContent: css }), inner);
    return { host, fonts };
  };

  // ---- one post
  route(/^\/(entry|blog|bulletin|forum\/topic|forum\/reply|layouts)\/([\w-]{20,64})(\/comments)?\/?$/, async (m, q, ctx) => {
    const kind = m[1] === "entry" ? "blog" : m[1] === "layouts" ? "layout" : m[1].startsWith("forum") ? "forum" : m[1];
    const [e, me] = await Promise.all([R.get(`/entries/${m[2]}?kind=${kind}`), R.me()]), mine = me?.id === e.author_id;
    const club = e.club_username, frozen = e.club_state === "frozen";
    const moderator = club && !frozen && ["owner", "editor"].includes(e.club_role);
    const k = club ? { ...KIND.blog, list: "/club/" + encodeURIComponent(club), path: "/entry/" } : KIND[kind];
    ctx.head(e.title || k.name());
    const menu = btn(icon("more"), b => R.menu(b, [
      R.item("link", T("скопировать ссылку", "copy the link"), () => copy(location.origin + k.path + e.id, T("ссылка скопирована", "the link is copied"))),
      mine && !frozen && (!e.editable_until || Date.now() < Date.parse(e.editable_until)) && R.item("edit", T("изменить", "edit"), () => R.go(k.edit + e.id)),
      R.item("eye", T("как на сайте", "as on the site"), () => R.original()),
      !mine && me && R.item("flag", T("пожаловаться", "report"), () => R.go(`/report/${kind}/${e.id}`)),
      (mine || moderator) && R.sure([icon("trash"), T("удалить", "delete")], T("точно удалить?", "really delete?"), async () => {
        await R.call("DELETE", "/entries/" + e.id, mine ? undefined : { reason: "Removed by club moderation." });
        // you may be somewhere else by now. and "back" shouldn't lead to what's gone
        if (ctx.alive()) { R.shut(); R.go(k.list, true); } else R.toast(T("удалено", "deleted"));
      }, "item red"),
    ]), "icon", T("ещё", "more"));
    const fav = () => {
      const is = () => !!e.my_marks?.includes("favorite"), show = () => { b.classList.toggle("on", is()); b.ariaPressed = String(is()); };
      const flip = on => { e.my_marks = on ? [...(e.my_marks || []), "favorite"] : (e.my_marks || []).filter(x => x !== "favorite"); show(); };
      const b = btn([icon("star"), T("в избранное", "favorite")], async () => {
        const on = !is();
        // shows at once, and goes back if the site says no
        flip(on);
        if (on) R.move(b.querySelector("svg"), [{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }], 240);
        try { await R.call(on ? "PUT" : "DELETE", `/entries/${e.id}/marks/favorite`); } catch (x) { flip(!on); throw x; }
      }, "soft");
      show();
      return b;
    };
    let body = null;
    if (kind === "layout") body = div("rf-code",
      div("rf-row",
        me && btn([icon("brush"), T("примерить на свой профиль", "try on my profile")], () => R.go("/edit_profile?layout=" + e.id), "go"),
        btn([icon("copy"), T("скопировать код", "copy the code")], () => copy(e.body || "", T("код скопирован", "code copied")))),
      el("details", {}, el("summary", { textContent: T("показать код", "show the code") }), el("pre", { textContent: e.body })));
    // a post can be just pictures
    else if (e.body?.trim()) {
      if (e.theme_css) {
        const { host, fonts } = dressed(e.body, e.theme_css, "rf-themed");
        R.fonts(fonts);
        body = host;
      } else body = R.body(e.body, undefined, kind !== "forum");
    }
    // a picture that's already in the text doesn't need to show twice
    const rest = (e.media || []).filter(id => kind === "layout" || !e.body?.includes(id));
    return [
      R.head(club ? link(k.list, "", T("клуб", "club") + (club.length <= 15 ? " · " + club : "")) : k.name(), { back: k.list, button: menu }),
      el("article", { className: "rf-card rf-full" },
        el("h1", {}, e.title || T("без названия", "untitled")),
        div("rf-by", link(R.to(e), {}, R.face(e, 44)), div("", R.user(e), el("small", {}, R.when(e.created_at), e.updated_at !== e.created_at && T(" · изменено", " · edited"))), div("rf-tags", R.tags(e))),
        body, R.pics(rest),
        e.tags?.length ? div("rf-chips", e.tags.map(t => link("/layouts/tag/" + encodeURIComponent(t), "", t))) : null,
        div("rf-acts", R.like(e), kind === "layout" && me ? fav() : null, kind === "blog" && !club && !mine && me ? R.follow(e.author_id) : null)),
      R.comments("/entries/" + e.id, {
        can: !frozen && e.allow_comments !== false && !e.closed, why: frozen ? T("клуб заморожен", "this club is frozen") : e.closed ? T("тема закрыта", "this topic is closed") : T("комментарии выключены", "comments are off"),
        owner: mine, pin: mine && kind !== "forum", captcha: kind === "forum", count: e.comment_count, to: m[1] === "forum/reply" ? "write" : m[3] ? "comments" : "",
      }),
    ];
  });

  // ---- writing
  const LIMIT = { blog: [150, 24000], bulletin: [150, 10000], forum: [150, 10000], layout: [160, 24000] };
  R.clubEditor = (club, q, ctx) => editor("blog", null, q, ctx, club);
  async function editor(kind, id, q, ctx, club) {
    const me = await R.me(), code = kind === "layout", forum = kind === "forum", blog = kind === "blog";
    if (!me) return R.empty(T("сначала войди", "log in first"));
    ctx.head(id ? T("правка", "editing") : T("новая запись", "new post"));
    const e = id ? await R.get(`/entries/${id}?kind=${kind}`, 0) : { visibility: "public", allow_comments: true, media: [], tags: [] };
    if (id && e.author_id !== me.id) return R.empty(T("это не твоя запись", "this one isn't yours"), T("менять её может только автор", "only its author can change it"));
    const clubName = club?.username || e.club_username;
    const k = clubName ? { ...KIND.blog, list: "/club/" + encodeURIComponent(clubName), path: "/entry/" } : KIND[kind];
    const cats = !code && !clubName ? await R.get("/categories/" + kind, 600000).catch(() => []) : [];
    const draftKey = `spaceten-rf-draft:${me.id}:${kind}` + (club ? ":club:" + club.id : "");
    if (!id) try { Object.assign(e, JSON.parse(localStorage.getItem(draftKey))); } catch {}
    // a section that's closed for new posts isn't in the list, but the post is still in it
    const sections = id && e.category_id && cats.length && !cats.some(c => c.id === e.category_id) ? [{ id: e.category_id, name: e.category_name || T("как сейчас", "the current one") }, ...cats] : cats;

    const form = div("rf-card rf-form");
    if (!id) form.dataset.autosave = "";
    const title = R.input(e.title, { maxLength: LIMIT[kind][0], placeholder: T("о чём это", "what's it about") });
    const text = R.area(e.body, { maxLength: LIMIT[kind][1], rows: code ? 14 : 8, spellcheck: !code, className: "rf-in" + (code ? " code" : ""), placeholder: code ? "<style>\n…\n</style>" : T("текст", "text") });
    if (!code) nicks(text);
    const vis = R.select(e.visibility, [["public", T("всем", "everyone")], ["friends", T("друзьям", "friends")], ...(blog ? [["favorites", T("избранным", "favorites")], ["link_only", T("по ссылке", "link only")]] : []), ["private", T("только мне", "only me")]]);
    const cat = R.select((id ? null : q.get("category")) ?? e.category_id ?? "", [["", forum ? T("выбери раздел", "pick a section") : T("без раздела", "no section")], ...sections.map(c => [c.id, c.name])]);
    const life = R.select(e.lifespan ?? 10, [[1, T("1 день", "1 day")], [5, T("5 дней", "5 days")], [10, T("10 дней", "10 days")]]);
    const talk = R.check(e.allow_comments !== false), css = R.area(e.theme_css, { maxLength: 16000, className: "rf-in code", spellcheck: false, rows: 4, placeholder: ".st-body { … }" });
    const words = R.input(e.words, { placeholder: "dark, aero, gif" }), left = el("small", { className: "rf-right" }), look = div("rf-preview");
    // the site doesn't change a layout's pictures and tags after it's out
    const pics = forum || code && id ? null : R.attach(form, text), cap = !id && !code ? R.captcha() : null;

    let kept = (Array.isArray(e.media) ? e.media : []).filter(x => R.ID.test(x)), changed = false, soon = 0, sent = false, loading = 0, drawn = "";
    const thumb = x => {
      const n = div("", el("img", { src: R.pic(x), alt: "" }), pics && btn("×", () => { kept = kept.filter(y => y !== x); changed = true; typed(); return R.gone(n); }, "", T("убрать", "remove")));
      return n;
    };
    const old = div("rf-thumbs", kept.map(thumb));
    // only when something in it changed: players would start over
    const draw = () => {
      const sig = !code && text.value.trim() && (css.value.trim() || /<[a-z]/i.test(text.value) || !forum && R.marked(text.value)) ? css.value + "\0" + text.value : "", first = !drawn;
      if (sig === drawn) return;
      drawn = sig;
      look.replaceChildren(...(sig ? [el("small", { textContent: T("как это будет выглядеть", "how it will look") }), css.value.trim() ? dressed(text.value, css.value).host : R.body(text.value, undefined, !forum)] : []));
      if (first && look.isConnected) R.grow(look);
    };
    const tell = () => { left.textContent = text.value.length + " / " + LIMIT[kind][1]; };
    const typed = () => {
      tell();
      clearTimeout(soon);
      pending = () => {
        pending = null;
        clearTimeout(soon);
        // what you wrote survives a closed page, until it's published
        if (!id && !sent) try {
          if (title.value || text.value || css.value || kept.length) localStorage.setItem(draftKey, JSON.stringify({ time:Date.now(), path:club ? k.list + "/entries/new" : draftPaths[kind], title: title.value, body: text.value, media: kept, visibility: vis.value, category_id: cat.value, lifespan: +life.value, allow_comments: talk.checked, theme_css: css.value, words: words.value }));
          else localStorage.removeItem(draftKey);
        } catch {}
        if (form.isConnected) draw();
      };
      soon = setTimeout(pending, 400);
    };
    form.addEventListener("input", typed);
    tell();
    draw();
    // a picture right in the text, where the cursor is
    const inline = () => {
      const f = el("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/gif", hidden: true });
      f.onchange = async () => {
        const file = f.files[0];
        f.value = "";
        if (!file) return;
        if (kept.length + pics.files.length + loading >= 4) return R.toast(T("картинок можно до 4", "4 pictures at most"), true);
        R.toast(T("загружаю…", "uploading…"));
        loading++;
        try {
          const x = await st.upload(file), n = thumb(x);
          kept.push(x);
          changed = true;
          old.append(n);
          R.move(n, [{ opacity: 0, transform: "scale(.9)" }, {}], 160);
          text.setRangeText(`<img src="/api/v1/media/${x}" alt="">\n`, text.selectionStart, text.selectionEnd, "end");
          // the box grows to fit it
          text.dispatchEvent(new Event("input"));
          typed();
        } catch (x) { R.toast(x.message, true); } finally { loading--; }
      };
      return [btn([icon("clip"), T("картинка в текст", "picture into the text")], () => f.click(), "soft"), f];
    };
    const go = btn(id ? T("сохранить", "save") : T("опубликовать", "publish"), async () => {
      if (!title.value.trim()) { title.focus(); throw Error(T("нужно название", "it needs a title")); }
      if (loading) throw Error(T("картинка ещё загружается", "a picture is still uploading"));
      // with a picture the words aren't a must
      if (!text.value.trim() && (code || !pics || !kept.length && !pics.files.length)) { text.focus(); throw Error(T("нужен текст", "it needs some text")); }
      if (forum && !id && cats.length && !cat.value) { cat.focus(); throw Error(T("выбери раздел", "pick a section")); }
      if (cap && !cap.ok()) { cap.focus(); throw Error(T("осталась капча", "the captcha is left")); }
      if (pics && kept.length + pics.files.length > 4) throw Error(T("картинок можно до 4", "4 pictures at most"));
      const up = pics ? await pics.upload() : [];
      const d = { title: title.value.trim(), body: text.value, visibility: clubName ? (e.visibility || "public") : forum ? "public" : vis.value };
      if (!forum) d.allow_comments = talk.checked;
      if (cats.length) d.category_id = cat.value || null;
      if (blog) d.theme_css = css.value;
      if (!id && kind === "bulletin") d.lifespan = +life.value;
      if (pics && (!id || changed || up.length)) d.media = [...kept, ...up];
      if (!id && code) d.tags = [...new Set(words.value.toLowerCase().split(",").map(x => x.trim()).filter(Boolean))].slice(0, 12);
      let r;
      try { r = await R.call(id ? "PATCH" : "POST", "/entries" + (id ? "/" + id : ""), id ? d : { kind, club_id: club?.id, ...d, ...(cap?.value ?? {}) }); }
      catch (x) { cap?.renew(); throw x; }
      sent = true;
      pending = null;
      clearTimeout(soon);
      if (!id) localStorage.removeItem(draftKey);
      // you may have left while the pictures were going up: then it only says so. and "back" doesn't lead to a sent form
      const at = id || r?.id;
      if (ctx.alive()) R.go(at ? k.path + at : k.list, true); else R.toast(id ? T("сохранено", "saved") : T("опубликовано", "published"));
    }, "go");
    form.append(
      R.field(T("название", "title"), title), R.field(code ? T("код", "code") : T("текст", "text"), text, code || forum ? "" : T("**жирный**  *курсив*  __подчёркнутый__  ~~зачёркнутый~~  ||спойлер||  `код`  [текст](ссылка)  > цитата", "**bold**  *italic*  __underlined__  ~~struck~~  ||spoiler||  `code`  [words](link)  > quote")),
      div("rf-row", blog ? inline() : pics?.button, left), old, pics?.row ?? "", pics?.pick ?? "", look,
      div("rf-two",
        !forum && !clubName && R.field(T("кому видно", "who sees it"), vis), cats.length > 0 && R.field(T("раздел", "section"), cat),
        !id && kind === "bulletin" && R.field(T("сколько живёт", "how long it lives"), life), !id && code && R.field(T("теги через запятую", "tags, comma between"), words)),
      ...[!forum && el("label", { className: "rf-line" }, talk, T("можно комментировать", "people can comment")),
        blog && el("details", { open: !!e.theme_css }, el("summary", { textContent: T("своё оформление записи (css)", "your own look for this post (css)") }), css),
        // not a label: a click on the words would press "another picture" and wipe what you typed
        cap && div("rf-field", el("span", { textContent: T("сайт просит капчу", "the site wants a captcha") }), cap.node)].filter(Boolean),
      div("rf-row", go, btn(T("отмена", "cancel"), () => R.back(k.list))));
    const names = { blog: T("запись в блог", "blog post"), bulletin: T("новый бюллетень", "new bulletin"), forum: T("новая тема", "new topic"), layout: T("поделиться лейаутом", "share a layout") };
    const until = !id || !e.editable_until ? "" : Date.parse(e.editable_until) < Date.now() ? T("время на правку вышло, сайт её не примет", "the time to edit is over, the site won't take it")
      : T("править можно до ", "editable until ") + new Date(e.editable_until).toLocaleTimeString(T("ru-RU", "en-GB"), { hour: "2-digit", minute: "2-digit" });
    return [R.head(id ? T("правка", "editing") : club ? T("запись в клуб", "post to club") + " · " + club.name : names[kind], { back: k.list, sub: until }), form];
  }
  for (const [re, kind] of [
    [/^\/create_blog\/?$/, "blog"], [/^\/edit_blog\/([\w-]+)\/?$/, "blog"],
    [/^\/create_bulletin\/?$/, "bulletin"], [/^\/edit_bulletin\/([\w-]+)\/?$/, "bulletin"],
    [/^\/forum\/new_topic\/?$/, "forum"], [/^\/forum\/edit_topic\/([\w-]+)\/?$/, "forum"],
    [/^\/layouts\/share\/?$/, "layout"], [/^\/layouts\/edit\/([\w-]+)\/?$/, "layout"],
  ]) route(re, (m, q, ctx) => editor(kind, m[1], q, ctx));
})();
