// settings and the theme editor. they live in a closed shadow root, so the site's css can't mess them up and they can't mess up the site.
// the panel on the left is not here, the app draws it itself
(() => {
  const st = window.__st;
  if (!st) return;

  const T = {
    ru: {
      title: "настройки", close: "закрыть", general: "общее", music: "музыка", themes: "темы", plugins: "плагины", alerts: "уведомления",
      side: "панель слева", side2: "в узком окне сожмётся сама", wide: "широкая", slim: "только значки", news: "кто написал", news2: "строка сверху панели. нет новых, нет и строки",
      speak: "язык", system: "как в windows", zoom: "масштаб сайта", volume: "громкость", beeps: "звуки сайта", auto: "запускать вместе с windows", tray: "крестик прячет в трей",
      site: "сайт", help: "помощь", support: "поддержать spaceten", logout: "выйти из аккаунта",
      player: "плеер в панели", player2: "показывает, что играет на компьютере, и управляет этим", mood: "трек в mood профиля", mood2: "меняется вместе с треком. на паузе и после выхода вернётся твой прежний mood",
      how: "как писать", tint: "плеер в цвет обложки", from: "откуда брать", spotify: "spotify", yandex: "яндекс музыка", apple: "apple music и itunes", players: "другие плееры", players2: "aimp, foobar2000, winamp, musicbee, tidal, deezer и похожие",
      browsers: "браузеры", browsers2: "только вкладки, где есть артист и альбом. иногда проскочит и обычное видео", now: "сейчас играет", artist: "{артист}", track: "{трек}", sample: ["северный порт", "ночной трамвай"],
      mine: "мои", ready: "готовые", create: "создать свою", file: "открыть файл", paste: "вставить код", edit: "изменить", drop: "удалить", sure: "точно удалить?", badcode: "это не похоже на тему", shared: "от друга",
      none: "пока пусто", update: "обновить", wait: "качаю…", bad: "не скачался, попробуй позже", on: "включено",
      notify: "показывать", text: "текст сообщений", text2: "если выключить, будет видно только имя", chime: "со звуком", blocked: "выключены в windows, включить", quiet: "не беспокоить", quiet2: "счётчики в панели останутся",
      off: "выключено", hour: "на час", morning: "до утра", hours: "по расписанию", until: "до", hours2: "с какого и до какого времени",
      github: "темы и плагины с github", inside: "github не ответил, список из программы", soon: "есть новая версия, поставлю, как отвлечёшься", stuck: "не могу обновиться в этой папке",
      own: "своя тема", name: "название", my: "моя тема", save: "сохранить", cancel: "отмена", copy: "скопировать код темы", copied: "скопировал, кидай друзьям", colors: ["фон", "карточки", "поля и выделение", "линии", "текст", "второй текст", "заголовки", "ссылки"],
      fine: "всё читается", badtext: "текст плохо видно на фоне", badmuted: "второй текст плохо видно", badlink: "ссылки плохо видно",
      accounts: "аккаунты", accounts2: "у каждого свой вход и свои уведомления", add: "добавить аккаунт", nobody: "не вошёл", here: "открыт сейчас", fresh: "новых", open: "открыть", forget: "убрать", forget2: "точно убрать? выйти из него тут",
      design: "оформить профиль", design2: "код, «обо мне» и знакомства, сразу видно на странице", pcode: "код", pabout: "обо мне", pmeet: "знакомства",
      pdraft: "это черновик, на сайте пока старое", psaved: "сохранено в профиль", psaving: "сохраняю…", pback: "вернуть как было", pbacked: "вернул как было", pleave: "закрыть без сохранения?", pover: "не влезает",
      pnolog: "сначала войди в аккаунт", pbroke: "сайт не дал подставить черновик, сохранить можно, но вида сразу не будет", psave: "сохранить в профиль", phint: "ctrl+s сохранить · esc закрыть",
      look: "поиск по перепискам и людям", chats: "в переписках", people: "искать людей", folk: "люди", typing: "ищу…", nothing: "в переписках не нашлось", short: "напиши хотя бы две буквы", you: "ты", hint: "↑↓ выбрать · enter открыть · esc закрыть",
    },
    en: {
      title: "settings", close: "close", general: "general", music: "music", themes: "themes", plugins: "plugins", alerts: "notifications",
      side: "the panel", side2: "shrinks on its own in a narrow window", wide: "wide", slim: "icons only", news: "who wrote", news2: "a row on top of the panel. nothing new, no row",
      speak: "language", system: "same as windows", zoom: "site zoom", volume: "volume", beeps: "site sounds", auto: "start with windows", tray: "x hides to tray",
      site: "site", help: "help", support: "support spaceten", logout: "log out",
      player: "player in the panel", player2: "shows what's playing on this computer and controls it", mood: "song in your mood", mood2: "changes with the song. when you pause or quit, your old mood comes back",
      how: "how to write it", tint: "player takes the cover's color", from: "where to look", spotify: "spotify", yandex: "yandex music", apple: "apple music and itunes", players: "other players", players2: "aimp, foobar2000, winamp, musicbee, tidal, deezer and the like",
      browsers: "browsers", browsers2: "only tabs that have an artist and an album. a regular video can still slip through", now: "playing now", artist: "{artist}", track: "{track}", sample: ["north harbor", "night tram"],
      mine: "mine", ready: "ready-made", create: "make your own", file: "open a file", paste: "paste a code", edit: "edit", drop: "delete", sure: "delete for real?", badcode: "that doesn't look like a theme", shared: "from a friend",
      none: "nothing here yet", update: "update", wait: "downloading…", bad: "didn't download, try later", on: "turned on",
      notify: "show them", text: "message text", text2: "turn it off and you'll only see the name", chime: "with sound", blocked: "off in windows, turn on", quiet: "do not disturb", quiet2: "counters in the panel stay",
      off: "off", hour: "for an hour", morning: "until morning", hours: "on schedule", until: "until", hours2: "from when to when",
      github: "themes and plugins from github", inside: "github didn't answer, using the built-in list", soon: "got a new version, i'll install it once you're idle", stuck: "can't update in this folder",
      own: "your theme", name: "name", my: "my theme", save: "save", cancel: "cancel", copy: "copy the theme code", copied: "copied, send it to friends", colors: ["background", "cards", "fields and selection", "lines", "text", "quiet text", "headings", "links"],
      fine: "everything is readable", badtext: "text is hard to see", badmuted: "quiet text is hard to see", badlink: "links are hard to see",
      accounts: "accounts", accounts2: "each one has its own login and its own notifications", add: "add an account", nobody: "not logged in", here: "open now", fresh: "new", open: "open", forget: "remove", forget2: "remove for real? logs out of it here",
      design: "design your profile", design2: "code, about me and who you'd meet, right on the page", pcode: "code", pabout: "about me", pmeet: "meet",
      pdraft: "this is a draft, the site still has the old one", psaved: "saved to your profile", psaving: "saving…", pback: "put it back", pbacked: "put back the way it was", pleave: "close without saving?", pover: "doesn't fit",
      pnolog: "log in first", pbroke: "the site didn't take the draft. saving works, you just won't see it right away", psave: "save to profile", phint: "ctrl+s save · esc close",
      look: "search your chats and people", chats: "in your chats", people: "find people", folk: "people", typing: "looking…", nothing: "nothing in your chats", short: "type at least two letters", you: "you", hint: "↑↓ pick · enter open · esc close",
    },
  };
  const KEYS = ["bg", "card", "raised", "line", "text", "muted", "accent", "link"];
  const TABS = ["general", "music", "themes", "plugins", "alerts"];
  const CSS = `
:host{all:initial}
*{box-sizing:border-box;min-width:0}
[hidden]{display:none!important}
#set,#edit{position:fixed;top:0;right:0;bottom:0;z-index:2147483647;background:var(--card);color:var(--text);font:12px/1.45 Verdana,Tahoma,sans-serif;text-align:left;color-scheme:light}
#set.dark,#edit.dark{color-scheme:dark}
#set{left:0;display:grid;grid-template-columns:170px 1fr;outline:0}
button,input,select{font:inherit;color:inherit;border-radius:0}
button{background:none;border:0;padding:0;cursor:pointer;text-align:left}
:focus-visible{outline:1px solid var(--text);outline-offset:2px}
h1{font:700 16px/1.3 Verdana,Tahoma,sans-serif;margin:0;flex:1}
h2{font:700 12px/1.4 Verdana,Tahoma,sans-serif;margin:24px 0 4px}
small{display:block;color:var(--muted);font-size:11px;overflow-wrap:anywhere}
.tabs{border-right:1px solid var(--line);padding:14px 0;display:flex;flex-direction:column}
.tabs button{height:34px;padding:0 20px;color:var(--muted)}
.tabs button:hover{color:var(--text)}
.tabs button[aria-selected=true]{color:var(--text);font-weight:700}
.ver{margin-top:auto;padding:0 20px;color:var(--muted);font-size:11px}
.body{padding:18px 28px 28px;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.top{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 18px;margin-bottom:12px}
.lnk{color:var(--link)}
.lnk:hover,.quiet:hover{text-decoration:underline;text-underline-offset:3px}
.quiet{color:var(--muted)}
.row{display:flex;align-items:center;gap:20px;min-height:46px;padding:7px 0;border-bottom:1px solid var(--line);max-width:640px}
.row>div:first-child{flex:1}
label.row{cursor:pointer}
label.row:hover{border-bottom-color:var(--muted)}
.dim{opacity:.45}
input[type=checkbox]{appearance:none;width:16px;height:16px;margin:0;border:1px solid var(--muted);flex:none;cursor:inherit;display:grid;place-items:center}
input[type=checkbox]:checked{background:var(--text);border-color:var(--text)}
input[type=checkbox]:checked::after{content:"";width:8px;height:4px;border:solid var(--card);border-width:0 0 2px 2px;transform:translateY(-1px) rotate(-45deg)}
input[type=range]{appearance:none;background:none;height:16px;width:170px;margin:0;cursor:pointer}
input[type=range]::-webkit-slider-runnable-track{height:3px;background:linear-gradient(to right,var(--text) var(--p),var(--line) var(--p))}
input[type=range]::-webkit-slider-thumb{appearance:none;width:5px;height:13px;margin-top:-5px;background:var(--text)}
output{width:34px;text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}
.txt{background:var(--bg);border:1px solid var(--line);padding:6px 9px;width:220px;height:32px}
.txt:hover{border-color:var(--muted)}
select.txt{width:180px}
input[type=time].txt{width:auto}
.hint{display:flex;gap:10px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:16px 14px;margin-top:8px}
.th{display:block;width:100%}
.pv{display:grid;grid-template-columns:30% 1fr;height:84px;border:1px solid var(--line);outline:2px solid transparent;outline-offset:2px}
.th:hover .pv{border-color:var(--muted)}
.th[aria-checked=true] .pv{outline-color:var(--text)}
.pv i{padding:9px 8px}
.pv b{display:block;height:3px;margin-bottom:6px}
.pv i+i b:first-child{height:9px}
.th span.n{display:block;margin-top:7px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.act{display:flex;gap:12px;font-size:11px;margin-top:2px}
#edit{width:290px;display:flex;flex-direction:column;border-left:1px solid var(--line)}
#edit .in{flex:1;padding:16px 18px;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
#edit h1{font-size:14px;margin-bottom:12px}
#edit .txt{width:100%;margin-bottom:8px}
.c{display:flex;align-items:center;gap:10px;height:37px;border-bottom:1px solid var(--line);cursor:pointer}
.c span{flex:1}
.c code{font:12px Consolas,monospace;color:var(--muted)}
.c input{width:26px;height:20px;padding:0;border:1px solid var(--muted);background:none;cursor:pointer}
.c input::-webkit-color-swatch-wrapper{padding:0}
.c input::-webkit-color-swatch{border:0;border-radius:0}
#edit p{color:var(--muted);margin:12px 0}
#edit footer{display:flex;gap:18px;padding:13px 18px;border-top:1px solid var(--line)}
#edit footer button:first-child{font-weight:700}
#prof{position:fixed;top:0;right:0;bottom:0;width:440px;max-width:100vw;z-index:2147483647;display:flex;flex-direction:column;background:var(--card);color:var(--text);border-left:1px solid var(--line);font:12px/1.45 Verdana,Tahoma,sans-serif;color-scheme:light}
#prof.dark{color-scheme:dark}
#prof header{display:flex;align-items:baseline;gap:16px;padding:14px 18px 0}
#prof h1{font-size:14px}
#prof nav{display:flex;gap:18px;padding:10px 18px 0;border-bottom:1px solid var(--line)}
#prof nav button{padding:0 0 8px;color:var(--muted);border-bottom:2px solid transparent}
#prof nav button[aria-selected=true]{color:var(--text);border-bottom-color:var(--text);font-weight:700}
#prof textarea{flex:1;resize:none;border:0;background:var(--bg);color:var(--text);padding:12px 14px;font:12px/1.5 Consolas,monospace;outline:0;white-space:pre;overflow:auto;tab-size:2;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
#prof textarea.prose{white-space:pre-wrap;font:12px/1.55 Verdana,Tahoma,sans-serif}
#prof .say{padding:8px 18px;color:var(--muted);min-height:34px;border-top:1px solid var(--line)}
#prof .say.bad{color:#d9534f}
#prof footer{display:flex;align-items:center;gap:18px;padding:12px 18px;border-top:1px solid var(--line)}
#prof footer button:first-child{font-weight:700}
#prof footer>*{white-space:nowrap}
#prof footer .n{margin-left:auto;color:var(--muted);font-variant-numeric:tabular-nums}
#prof footer .n.bad{color:#d9534f}
#find{position:fixed;left:50%;top:56px;transform:translateX(-50%);width:min(620px,calc(100vw - 32px));max-height:calc(100vh - 112px);display:flex;flex-direction:column;background:var(--card);color:var(--text);border:1px solid var(--line);box-shadow:0 12px 40px rgba(0,0,0,.35);z-index:2147483647;font:12px/1.45 Verdana,Tahoma,sans-serif;color-scheme:light}
#find.dark{color-scheme:dark}
#find>input{border:0;border-bottom:1px solid var(--line);background:none;padding:14px 16px;font-size:14px;outline:0}
#find .res{overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent;padding:4px 0}
#find h2{margin:10px 16px 4px;color:var(--muted);font-weight:400;font-size:11px}
#find .it{display:block;width:100%;padding:7px 16px}
#find .it[aria-selected=true],#find .it:hover{background:var(--raised)}
#find .it b{display:flex;gap:10px}
#find .it b span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#find .it b em{font-style:normal;font-weight:400;color:var(--muted);font-size:11px}
#find .it small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text);opacity:.8}
#find mark{background:none;color:var(--link);font-weight:700}
#find p{margin:10px 16px;color:var(--muted)}
#find footer{border-top:1px solid var(--line);padding:7px 16px;color:var(--muted);font-size:11px}
@media(max-width:640px){#set{grid-template:auto 1fr/1fr}.tabs{flex-direction:row;flex-wrap:wrap;padding:6px 8px;border:0;border-bottom:1px solid var(--line)}.tabs button{padding:0 8px;height:28px}.ver{display:none}.body{padding:14px 16px}.row{gap:12px;flex-wrap:wrap}}`;

  let root, set, edit, look, prof, state = null, tab = "general", open = false, note = "", sure = "";
  // the theme you're making
  let draft = null;

  // tiny helper so we don't write createElement fifty times
  function el(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k in e && k !== "list" ? (e[k] = v) : e.setAttribute(k, v);
    e.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false));
    return e;
  }
  const btn = (text, f, cls = "lnk") => {
    const b = el("button", { type: "button", className: cls }, text);
    b.onclick = f;
    return b;
  };
  const send = (key, value) => st.say({ t: "set", key, value });
  const words = () => T[state?.lang] ?? T.en;
  const name = x => typeof x === "string" ? x : x?.[state.lang] ?? x?.en ?? "";
  const find = id => state.themes.find(t => t.id === id);

  // the site's own top bar is gone, the panel does its job. profiles with a custom look keep theirs, and so do pages with the "hide theme" button
  const bar = new CSSStyleSheet();
  bar.replaceSync(`.site-navigation:not(:has(.has-theme-view)),.legacy-messenger>.messenger-topbar{display:none!important}
html[data-spaceten-edit] body{padding-right:290px!important}
html[data-spaceten-prof] body{padding-right:440px!important}
html[data-spaceten-set]{overflow:hidden!important;scrollbar-gutter:auto!important}`);
  if (st.site) document.adoptedStyleSheets.push(bar);

  const lum = h => {
    const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    return v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;
  };
  const contrast = (a, b) => {
    [a, b] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  };
  const dark = c => [1, 3, 5].reduce((s, i, n) => s + parseInt(c.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][n], 0) < 127.5;
  const palette = c => ({ ...Object.fromEntries(KEYS.map((k, i) => [k, c[i]])), dark: dark(c[0]) });

  function colors() {
    const c = draft?.colors ?? (find(state.theme) ?? state.themes[0]).colors;
    for (const box of [set, edit, look, prof].filter(Boolean)) {
      KEYS.forEach((k, i) => box.style.setProperty("--" + k, c[i]));
      box.classList.toggle("dark", dark(c[0]));
    }
  }

  // ---- rows
  const label = (title, about) => el("div", {}, title, about && el("small", {}, about));
  function check(key, title, about, on = state[key], off = false) {
    const c = el("input", { type: "checkbox", checked: !!on, disabled: off });
    c.onchange = () => send(key, c.checked);
    return el("label", { className: "row" + (off ? " dim" : "") }, label(title, about), c);
  }
  function pick(title, about, value, options, f) {
    const s = el("select", { className: "txt", ariaLabel: title }, options.map(([v, t]) => el("option", { value: v, selected: v === value }, t)));
    s.onchange = () => f(s.value);
    return el("label", { className: "row" }, label(title, about), s);
  }
  function slider(key, title) {
    const out = el("output", {}), r = el("input", { type: "range", min: 0, max: 100, value: Math.round(state[key] * 100), ariaLabel: title });
    const show = () => {
      out.value = r.value;
      r.style.setProperty("--p", r.value + "%");
    };
    show();
    r.oninput = () => {
      show();
      state[key] = r.value / 100;
      // you hear it right away, the app saves it once you let go
      window.__stv?.(state.volume, state.sounds);
    };
    r.onchange = () => send(key, state[key]);
    return el("label", { className: "row" }, label(title), r, out);
  }
  const head = (title, ...more) => el("div", { className: "top" }, el("h1", {}, title), ...more, btn(words().close, () => toggle(false), "quiet"));
  const time = m => String(m / 60 | 0).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");

  // ---- pages
  const pages = {
    general(w) {
      const z = Math.round(state.zoom * 100), steps = [...new Set([75, 90, 100, 110, 125, 150, 175, 200, z])].sort((a, b) => a - b);
      const site = st.site && [el("h2", {}, w.site), el("div", { className: "row" }, label(w.design, w.design2), btn(w.design, () => design())), el("div", { className: "row" }, el("div", { className: "hint" },
        btn(w.help, () => visit("/help")), btn(w.support, () => visit("/support")), btn(w.logout, logout)))];
      return [head(w.general),
        pick(w.side, w.side2, state.slim ? "slim" : "wide", [["wide", w.wide], ["slim", w.slim]], v => send("slim", v === "slim")),
        check("news", w.news, w.news2),
        pick(w.speak, "", state.speak, [["", w.system], ["ru", "русский"], ["en", "english"]], v => send("lang", v)),
        pick(w.zoom, "", String(z), steps.map(s => [String(s), s + "%"]), v => send("zoom", v / 100)),
        slider("volume", w.volume), slider("sounds", w.beeps), check("auto", w.auto), check("tray", w.tray), accounts(w), site || null];
    },
    music(w) {
      const song = state.song, [artist, track] = song ? [song.artist, song.title] : w.sample;
      const show = el("small", {}), text = el("input", { className: "txt", value: state.template, maxLength: 60, ariaLabel: w.how, spellcheck: false });
      const fill = () => {
        const s = (text.value.trim() || `♪ ${w.artist} — ${w.track}`).replace(/\{(артист|artist|трек|track)\}/g, (_, k) => /^(а|a)/.test(k) ? artist : track);
        show.textContent = [...s].length > 60 ? [...s].slice(0, 59).join("") + "…" : s;
      };
      fill();
      text.oninput = fill;
      text.onchange = () => send("template", text.value);
      const src = (k, about) => check("source." + k, w[k], song?.source === k && song.playing ? w.now : about, state.sources.includes(k), !state.player && !state.mood);
      return [head(w.music), check("player", w.player, w.player2), check("tint", w.tint, "", state.tint, !state.player), check("mood", w.mood, w.mood2),
        el("label", { className: "row" + (state.mood ? "" : " dim") }, el("div", {}, w.how, show), text),
        el("h2", {}, w.from), src("spotify"), src("yandex"), src("apple"), src("players", w.players2), src("browsers", w.browsers2)];
    },
    themes(w) {
      const card = t => {
        const c = t.colors, line = (n, width) => {
          const b = el("b");
          b.style.cssText = `background:${c[n]};width:${width}%`;
          return b;
        };
        const left = el("i", {}, line(4, 100), line(5, 100), line(5, 100), line(5, 100)), right = el("i", {}, line(6, 100), line(4, 100), line(4, 80), line(7, 45));
        left.style.background = c[0];
        right.style.background = c[1];
        const b = el("button", { type: "button", className: "th", role: "radio", ariaChecked: String(t.id === state.theme) }, el("span", { className: "pv" }, left, right), el("span", { className: "n" }, name(t.name)));
        b.onclick = () => send("theme", t.id);
        if (!t.id.startsWith("my-")) return b;
        return el("div", {}, b, el("div", { className: "act" }, btn(w.edit, () => make({ id: t.id, name: name(t.name), colors: [...c] })), btn(sure === t.id ? w.sure : w.drop, () => {
          if (sure !== t.id) {
            sure = t.id;
            return draw();
          }
          sure = "";
          st.say({ t: "theme", do: "drop", id: t.id });
        }, "quiet")));
      };
      const mine = state.themes.filter(t => t.id.startsWith("my-")), rest = state.themes.filter(t => !t.id.startsWith("my-"));
      const file = el("input", { type: "file", accept: ".json,.txt", hidden: true });
      file.onchange = async () => file.files[0] && file.files[0].size < 100000 && take(await file.files[0].text());
      const grid = (l, title) => el("div", { className: "grid", role: "radiogroup", ariaLabel: title }, l.map(card));
      return [head(w.themes, btn(w.create, () => make({ id: fresh(), name: w.my, colors: [...(find(state.theme) ?? rest[0]).colors] })),
        btn(w.paste, async () => take(await navigator.clipboard.readText().catch(() => ""))), btn(w.file, () => file.click()), file),
      note && el("small", { role: "status" }, note), mine.length ? [el("h2", {}, w.mine), grid(mine, w.mine), el("h2", {}, w.ready)] : null, grid(rest, w.ready)];
    },
    plugins(w) {
      const rows = state.plugins.map(p => {
        const c = el("input", { type: "checkbox", checked: p.on, disabled: p.state === "wait" });
        c.onchange = () => st.say({ t: "plugin", id: p.id, on: c.checked });
        const row = el("label", { className: "row" }, label(name(p.name), name(p.about)), c);
        if (p.state) row.firstChild.append(el("small", { role: "status" }, w[p.state]));
        else if (p.update) row.insertBefore(btn(w.update, e => {
          e.preventDefault();
          st.say({ t: "plugin", id: p.id, on: true });
        }), c);
        return row;
      });
      return [head(w.plugins, el("span", { className: "quiet" }, w.on + " " + state.plugins.filter(p => p.on).length)), rows.length ? rows : w.none];
    },
    alerts(w) {
      const off = !state.notify, clock = key => {
        const i = el("input", { type: "time", className: "txt", value: time(state[key]), required: true, ariaLabel: w.hours2 });
        i.onchange = () => i.value && send(key, i.value.split(":").reduce((h, m) => h * 60 + +m, 0));
        return i;
      };
      const blocked = state.notify && !state.allowed && el("div", { className: "row" }, btn(w.blocked, () => send("windows", true)));
      // "until 14:30" is not something you pick, it's what you picked
      const modes = [["off", w.off], state.quiet === "until" && ["until", w.until + " " + time(state.until)], ["hour", w.hour], ["morning", w.morning], ["hours", w.hours]].filter(Boolean);
      return [head(w.alerts), blocked || null, check("notify", w.notify), check("text", w.text, w.text2, state.text, off), check("sound", w.chime, "", state.sound, off),
        pick(w.quiet, w.quiet2, state.quiet, modes, v => v !== "until" && send("quiet", v)),
        state.quiet === "hours" && el("div", { className: "row" }, label(w.hours, w.hours2), clock("from"), "—", clock("to"))];
    },
  };

  function accounts(w) {
    const list = state.accounts ?? [];
    const rows = list.map(a => {
      const about = a.on ? w.here : a.new ? w.fresh + ": " + a.new : "";
      const acts = el("div", { className: "hint" },
        !a.on && btn(w.open, () => st.say({ t: "account", do: "use", id: a.id })),
        a.id !== "a0" && btn(sure === a.id ? w.forget2 : w.forget, () => {
          if (sure !== a.id) {
            sure = a.id;
            return draw();
          }
          sure = "";
          st.say({ t: "account", do: "drop", id: a.id });
        }, "quiet"));
      return el("div", { className: "row" }, el("div", {}, a.on ? el("b", {}, a.name || w.nobody) : a.name || w.nobody, about && el("small", {}, about)), acts);
    });
    return [el("h2", {}, w.accounts), el("small", {}, w.accounts2), rows,
      list.length < 4 && el("div", { className: "row" }, btn(w.add, () => st.say({ t: "account", do: "add" })))];
  }

  // ---- profile design. the page you see is the site drawing your profile itself, we only slip it the draft.
  // so what you see is exactly what everyone gets after saving
  const FIELDS = [["html_css_code", "pcode", 24000, 800], ["about", "pabout", 6000, 200], ["meet", "pmeet", 6000, 200]];
  let pd = null; // { me, saved: {...}, draft: {...}, field, sure, note, bad }
  let request = null;
  const realFetch = window.fetch;
  const fake = (body = {}) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  // the site asks for your profile, it gets the draft instead. a pretend save hands the draft straight to the
  // site's cache, so the page redraws without asking the server anything
  window.fetch = function (u, o) {
    if (pd?.draft) {
      const url = new URL(typeof u === "string" ? u : u.url, location.href), method = (o?.method ?? "GET").toUpperCase();
      if (method === "PATCH" && url.pathname === "/api/v1/me/profile" && typeof o?.body === "string" && o.body.includes("__spaceten_preview")) return Promise.resolve(fake({ id: pd.me.id, ...pd.draft }));
      if (method === "GET" && url.pathname === "/api/v1/people/" + pd.me.id) {
        return realFetch.apply(this, arguments).then(async r => {
          if (!r.ok || !pd?.draft) return r;
          return fake({ ...await r.json(), ...pd.draft });
        });
      }
    }
    return realFetch.apply(this, arguments);
  };
  // the site's own request helper: it's the one thing that knows how to make the page redraw itself
  async function helper() {
    if (request) return request;
    const src = [...document.scripts].map(s => s.src).find(s => /\/assets\/index-[\w-]+\.js$/.test(s));
    if (!src) return null;
    const m = await import(src);
    request = Object.values(m).find(f => typeof f === "function" && String(f).includes("X-SpaceTen-Request")) ?? null;
    return request;
  }
  async function redraw() {
    const rq = await helper().catch(() => null);
    if (!rq) return (pd.note = words().pbroke, pd.bad = true, paint());
    await rq("/me/profile", "PATCH", { __spaceten_preview: 1 }).catch(() => {});
  }
  const key = () => "spaceten-desktop-profile:" + pd.me.id;
  const changed = () => FIELDS.some(([k]) => pd.draft[k] !== pd.saved[k]);
  async function design() {
    if (!st.site || (pd && !pd.closing)) return;
    toggle(false);
    const w = words();
    const id = await st.account?.().catch(() => null);
    if (!id) return;
    const p = await st.get("/people/" + id);
    const saved = Object.fromEntries(FIELDS.map(([k]) => [k, p[k] ?? ""]));
    pd = { me: { id, username: p.username }, saved, draft: { ...saved }, field: "html_css_code", sure: false, note: w.pdraft, bad: false };
    document.documentElement.toggleAttribute("data-spaceten-prof", true);
    if (location.pathname.toLowerCase() !== "/profile/" + p.username.toLowerCase()) window.__go("/profile/" + encodeURIComponent(p.username));
    prof.hidden = false;
    paint(true);
    prof.querySelector("textarea").focus();
  }
  function shut(force) {
    if (!pd) return;
    if (!force && changed() && !pd.sure) {
      pd.sure = true;
      pd.note = words().pleave;
      return paint();
    }
    // the pretend save only works while a draft is around, so the last redraw uses one that matches the real thing
    const last = pd;
    last.draft = { ...last.saved };
    prof.hidden = true;
    document.documentElement.removeAttribute("data-spaceten-prof");
    helper().then(rq => rq?.("/me/profile", "PATCH", { __spaceten_preview: 1 })).catch(() => {}).finally(() => pd === last && (pd = null));
    pd.closing = true;
  }
  let soon = 0;
  function typed(v) {
    pd.draft[pd.field] = v;
    pd.sure = false;
    pd.note = words().pdraft;
    pd.bad = false;
    count();
    clearTimeout(soon);
    soon = setTimeout(redraw, 300);
  }
  function count() {
    const n = prof.querySelector("footer .n"), f = FIELDS.find(([k]) => k === pd.field), v = pd.draft[pd.field];
    const lines = v.split("\n").length, over = v.length > f[2] || lines > f[3];
    n.textContent = (over ? words().pover + " · " : "") + v.length + " / " + f[2];
    n.classList.toggle("bad", over);
    prof.querySelector("footer button").disabled = FIELDS.some(([k, , max, ln]) => pd.draft[k].length > max || pd.draft[k].split("\n").length > ln);
  }
  async function keep() {
    const w = words(), rq = await helper().catch(() => null);
    const what = Object.fromEntries(FIELDS.filter(([k]) => pd.draft[k] !== pd.saved[k]).map(([k]) => [k, pd.draft[k]]));
    if (!Object.keys(what).length) return;
    pd.note = w.psaving;
    paint();
    try {
      // the way it was before we ever touched it, so "put it back" always has somewhere to go
      const old = JSON.parse(localStorage.getItem(key()) ?? "null");
      if (!old) localStorage.setItem(key(), JSON.stringify({ was: pd.saved, at: Date.now() }));
      const body = JSON.stringify(what);
      const r = rq ? await rq("/me/profile", "PATCH", what) : await realFetch("/api/v1/me/profile", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-SpaceTen-Request": "1" }, body }).then(r => r.ok ? r.json() : Promise.reject(Error(r.status)));
      for (const [k] of FIELDS) if (typeof r?.[k] === "string") pd.saved[k] = pd.draft[k] = r[k];
      Object.assign(pd.saved, what);
      pd.note = w.psaved;
      pd.bad = false;
    } catch (e) {
      pd.note = e.message || String(e);
      pd.bad = true;
    }
    paint();
  }
  async function back() {
    const old = JSON.parse(localStorage.getItem(key()) ?? "null");
    if (!old) return;
    pd.draft = { ...pd.draft, ...old.was };
    await keep();
    if (!pd.bad) {
      localStorage.removeItem(key());
      pd.note = words().pbacked;
    }
    paint(true);
    redraw();
  }
  function paint(fresh) {
    if (!pd) return;
    const w = words();
    const area = el("textarea", { spellcheck: false, value: pd.draft[pd.field], ariaLabel: w[FIELDS.find(([k]) => k === pd.field)[1]] });
    if (pd.field !== "html_css_code") area.className = "prose";
    area.oninput = () => typed(area.value);
    area.onkeydown = e => {
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        area.setRangeText("  ", area.selectionStart, area.selectionEnd, "end");
        typed(area.value);
      } else if (e.key === "s" && e.ctrlKey) {
        e.preventDefault();
        keep();
      }
    };
    const tabs = FIELDS.map(([k, name]) => {
      const b = btn(w[name], () => {
        pd.field = k;
        paint(true);
        prof.querySelector("textarea").focus();
      }, "");
      b.setAttribute("aria-selected", String(k === pd.field));
      return b;
    });
    const had = !!localStorage.getItem(key());
    const old = prof.querySelector("textarea");
    const foot = () => el("footer", {}, btn(w.psave, keep, ""), had && btn(w.pback, back), btn(pd.sure ? w.pleave : w.close, () => shut(), "quiet"), el("span", { className: "n" }));
    // keep the cursor where it was if we're just updating the words around it
    if (!fresh && old) {
      prof.querySelector(".say").textContent = pd.note;
      prof.querySelector(".say").classList.toggle("bad", pd.bad);
      prof.querySelector("footer").replaceWith(foot());
      return count();
    }
    prof.replaceChildren(
      el("header", {}, el("h1", {}, w.design), el("span", { className: "quiet" }, w.phint)),
      el("nav", { role: "tablist" }, tabs), area,
      el("div", { className: "say" + (pd.bad ? " bad" : ""), role: "status" }, pd.note),
      foot());
    prof.setAttribute("aria-label", w.design);
    count();
  }
  st.design = design;

  // ---- search. chats go through the site's own search in each chat, people through its people page
  let asked = 0, picked = 0;
  function seek(open = true) {
    if (!look) return;
    if (!open) {
      look.hidden = true;
      return;
    }
    toggle(false);
    const w = words();
    look.setAttribute("aria-label", w.look);
    look.querySelector("input").placeholder = w.look;
    look.querySelector("footer").textContent = w.hint;
    look.hidden = false;
    const i = look.querySelector("input");
    i.focus();
    i.select();
    if (!i.value) show([], "");
  }
  // what matched, a bit before and after
  function bit(text, q) {
    const at = text.toLowerCase().indexOf(q.toLowerCase());
    if (at < 0) return [text.slice(0, 120)];
    const from = Math.max(0, at - 40);
    return [(from ? "…" : "") + text.slice(from, at), el("mark", {}, text.slice(at, at + q.length)), text.slice(at + q.length, at + q.length + 90)];
  }
  function show(found, q, busy = false) {
    const w = words(), res = look.querySelector(".res");
    const people = el("button", { type: "button", className: "it" }, el("b", {}, el("span", {}, w.people + (q ? ": «" + q + "»" : ""))));
    people.onclick = () => folks(q);
    const items = found.flatMap(c => c.hits.map(m => {
      const b = el("button", { type: "button", className: "it" },
        el("b", {}, el("span", {}, c.name), el("em", {}, new Date(m.created_at).toLocaleDateString(state?.lang))),
        el("small", {}, m.mine ? w.you + ": " : "", bit((m.body ?? "").replace(/\s+/g, " "), q)));
      b.onclick = () => {
        seek(false);
        window.__go("/messenger/" + c.id);
      };
      return b;
    }));
    const status = !q ? "" : q.length < 2 ? w.short : busy ? w.typing : items.length ? "" : w.nothing;
    res.replaceChildren(...[el("h2", {}, w.chats), status && el("p", { role: "status" }, status), items, el("h2", {}, w.folk), people].flat().filter(Boolean));
    picked = 0;
    mark();
  }
  function mark() {
    const all = [...look.querySelectorAll(".it")];
    picked = Math.max(0, Math.min(picked, all.length - 1));
    all.forEach((b, n) => b.setAttribute("aria-selected", String(n === picked)));
    all[picked]?.scrollIntoView({ block: "nearest" });
  }
  async function folks(q) {
    seek(false);
    window.__go("/search" + (q ? "?q=" + encodeURIComponent(q) : ""));
    for (let i = 0; i < 40; i++) {
      const box = document.querySelector("main input[name=q]");
      if (box && /^\/search/.test(location.pathname)) {
        // the page might not read the address, then we type it in for it
        if (q && box.value !== q) {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(box, q);
          box.dispatchEvent(new Event("input", { bubbles: true }));
          box.form?.requestSubmit();
        }
        return box.focus();
      }
      await new Promise(r => setTimeout(r, 50));
    }
  }
  async function hunt(q) {
    const turn = ++asked;
    if (q.length < 2) return show([], q);
    show([], q, true);
    let list = [];
    try {
      list = (await st.get("/chat/conversations")).slice(0, 80);
    } catch {}
    const me = await st.account?.().catch(() => null);
    const found = [];
    // a few at a time, the site doesn't need fifty requests at once
    let next = 0;
    const one = async () => {
      while (next < list.length && turn === asked) {
        const c = list[next++];
        try {
          const d = await st.get("/chat/conversations/" + c.id + "/messages?" + new URLSearchParams({ q }));
          const hits = (d.messages ?? []).filter(m => !m.deleted_at && m.body).slice(-3).reverse().map(m => ({ ...m, mine: m.sender_id === me }));
          if (hits.length && turn === asked) {
            found.push({ id: c.id, name: c.display_name || c.username || "?", hits, at: Date.parse(hits[0].created_at) || 0 });
            found.sort((a, b) => b.at - a.at);
            show(found, q, true);
          }
        } catch {}
      }
    };
    await Promise.all([one(), one(), one(), one()]);
    if (turn === asked) show(found, q);
  }

  const visit = p => {
    toggle(false);
    window.__go(p);
  };
  async function logout() {
    // your profile shouldn't keep playing a song after you left
    await st.calm?.();
    await fetch("/api/v1/auth/logout", { method: "POST", credentials: "same-origin", headers: { "X-SpaceTen-Request": "1" } }).catch(() => {});
    location.assign("/login");
  }

  // ---- themes people send each other: a name and eight colors, or our json file
  const fresh = () => "my-" + Date.now().toString(36);
  function parse(s) {
    const hex = /^#[0-9a-f]{6}$/i;
    try {
      const v = JSON.parse(s), c = KEYS.map(k => v[k]);
      if (c.every(x => hex.test(x))) return { name: name(v.name), colors: c };
    } catch {}
    const c = s.match(/#[0-9a-f]{6}\b/gi) ?? [];
    return c.length === 8 ? { name: s.slice(0, s.indexOf("#")), colors: c } : null;
  }
  function take(s) {
    const t = parse(s);
    note = t ? "" : words().badcode;
    if (!t) return draw();
    make({ id: fresh(), name: t.name.trim().slice(0, 40) || words().shared, colors: t.colors.map(c => c.toLowerCase()) });
  }

  // ---- editor. sits on the side, the rest of the window shows what you're doing
  function make(t) {
    draft = t;
    toggle(false);
    document.documentElement.toggleAttribute("data-spaceten-edit", true);
    sketch();
    edit.hidden = false;
    attempt();
    edit.querySelector("input").focus();
  }
  function done(what) {
    if (what === "save") {
      draft.name = draft.name.trim() || words().my;
      st.say({ t: "theme", do: "save", theme: { id: draft.id, name: draft.name, ...palette(draft.colors) } });
    } else st.say({ t: "theme", do: "cancel" });
    draft = null;
    edit.hidden = true;
    document.documentElement.removeAttribute("data-spaceten-edit");
    tab = "themes";
    toggle(true);
  }
  let later = 0;
  function attempt() {
    clearTimeout(later);
    // repainting the whole site on every pixel of the color picker is a bit much
    later = setTimeout(() => {
      if (!draft) return;
      const p = palette(draft.colors);
      st.theme(p);
      st.say({ t: "theme", do: "try", theme: { id: draft.id, name: draft.name.trim() || "?", ...p } });
    }, 70);
  }
  function sketch() {
    const w = words(), c = draft.colors;
    const verdict = el("p", { role: "status" }), judge = () => {
      const on = i => Math.min(contrast(c[i], c[0]), contrast(c[i], c[1]));
      verdict.textContent = on(4) < 4.5 ? w.badtext : on(5) < 3 ? w.badmuted : on(7) < 3 ? w.badlink : w.fine;
    };
    const title = el("input", { className: "txt", value: draft.name, maxLength: 40, ariaLabel: w.name, spellcheck: false });
    title.oninput = () => { draft.name = title.value; };
    const rows = w.colors.map((n, i) => {
      const code = el("code", {}, c[i]), pick = el("input", { type: "color", value: c[i], ariaLabel: n });
      pick.oninput = () => {
        c[i] = code.textContent = pick.value;
        colors();
        judge();
        attempt();
      };
      return el("label", { className: "c" }, el("span", {}, n), code, pick);
    });
    const copy = btn(w.copy, async () => {
      await navigator.clipboard.writeText([draft.name.trim() || w.my, ...c].join(" "));
      copy.textContent = w.copied;
    });
    judge();
    colors();
    edit.replaceChildren(el("div", { className: "in" }, el("h1", {}, w.own), title, rows, verdict, copy), el("footer", {}, btn(w.save, () => done("save"), ""), btn(w.cancel, () => done(), "quiet")));
    edit.setAttribute("aria-label", w.own);
  }

  // ---- drawing
  let stale = false;
  function draw() {
    if (!state || !set) return;
    const w = words(), busy = root.activeElement;
    // don't pull the field from under your fingers
    if (open && set.contains(busy) && busy.matches("select,input.txt")) {
      stale = true;
      return;
    }
    stale = false;
    const at = set.querySelector(".body"), scroll = at?.dataset.tab === tab ? at.scrollTop : 0;
    const spot = [...set.querySelectorAll("button,input,select")].indexOf(busy);
    const tabs = el("div", { className: "tabs", role: "tablist" }, TABS.map(t => {
      const b = btn(w[t], () => {
        [tab, note, sure] = [t, "", ""];
        draw();
      }, "");
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(t === tab));
      return b;
    }), el("div", { className: "ver" }, state.update ? w[state.update] : ["themes", "plugins"].includes(tab) ? state.github ? w.github : w.inside : "", el("div", {}, state.version)));
    const body = el("div", { className: "body", role: "tabpanel" }, pages[tab](w));
    body.dataset.tab = tab;
    set.replaceChildren(tabs, body);
    body.scrollTop = scroll;
    // redrawing throws away focus, so put it back
    if (spot >= 0) set.querySelectorAll("button,input,select")[spot]?.focus({ preventScroll: true });
    set.setAttribute("aria-label", w.title);
  }

  function toggle(on = !open) {
    if (!set || (draft && on)) return;
    open = on;
    set.hidden = !on;
    // tab shouldn't wander off into the site behind
    document.body.inert = on;
    document.documentElement.toggleAttribute("data-spaceten-set", on);
    if (on) {
      st.say({ t: "panel" });
      draw();
      set.focus({ preventScroll: true });
    } else [note, sure] = ["", ""];
    st.say({ t: "view", open: on });
  }

  // the app sends this every time something changes
  st.state = s => {
    state = s;
    if (!set) return;
    // the page reloaded while you were making a theme
    if (s.draft && !draft && !edit.childElementCount) return make({ id: s.draft.id, name: s.draft.name, colors: KEYS.map(k => s.draft[k]) });
    colors();
    if (open) draw();
  };
  st.open = () => toggle(true);
  st.close = () => toggle(false);
  st.toggle = () => toggle();

  // one box for everything: your chats and people
  st.find = () => {
    if (!st.site) return;
    look.hidden ? seek() : seek(false);
  };

  function build() {
    const host = document.createElement("spaceten-settings");
    root = host.attachShadow({ mode: "closed" });
    const s = new CSSStyleSheet();
    s.replaceSync(CSS);
    root.adoptedStyleSheets = [s];
    set = el("div", { id: "set", role: "dialog", hidden: true, tabIndex: -1 });
    edit = el("div", { id: "edit", role: "dialog", hidden: true });
    prof = el("div", { id: "prof", role: "dialog", hidden: true });
    look = el("div", { id: "find", role: "dialog", hidden: true }, el("input", { type: "search", spellcheck: false }), el("div", { className: "res" }), el("footer"));
    root.append(set, edit, look, prof);
    const box = look.querySelector("input");
    let wait = 0;
    box.oninput = () => {
      clearTimeout(wait);
      wait = setTimeout(() => hunt(box.value.trim()), 350);
    };
    box.onkeydown = e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        picked += e.key === "ArrowDown" ? 1 : -1;
        mark();
      } else if (e.key === "Enter") look.querySelectorAll(".it")[picked]?.click();
      else return;
      e.preventDefault();
    };
    // click anywhere else and it goes away
    addEventListener("pointerdown", e => { if (!look.hidden && !e.composedPath().includes(look)) seek(false); }, true);
    document.documentElement.append(host);
    set.addEventListener("focusout", () => setTimeout(() => { if (stale && open) draw(); }));
    // typing in here is none of the site's business
    for (const t of ["keydown", "keyup", "keypress"]) host.addEventListener(t, e => {
      if (e.key !== "Escape") return e.stopPropagation();
      if (t === "keydown") !look.hidden ? seek(false) : pd && !pd.closing ? shut() : draft ? done() : toggle(false);
    });
    if (state) st.state(state);
    st.say({ t: "panel" });
  }
  addEventListener("keydown", e => {
    if (!e.ctrlKey || e.altKey || e.shiftKey) return;
    if (e.code === "Comma") toggle();
    else if (e.code === "KeyK" && st.site) st.find();
    else if (e.code === "KeyE" && st.site) pd && !pd.closing ? shut() : design();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", build) : build();
})();
