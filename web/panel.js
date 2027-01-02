// settings and the theme editor. they live in a closed shadow root, so the site's css can't mess them up and they can't mess up the site.
// the panel on the left is not here, the app draws it itself
(() => {
  const st = window.__st;
  if (!st) return;

  const T = {
    ru: {
      g_app: "программа", g_toast: "всплывающие уведомления", selfup: "обновляться самой", selfup2: "выключишь — новую версию ставишь сам: настройки → о программе", has: "есть новая версия", g_pages: "страницы", wideness: "вид", g_design: "оформление", g_version: "версия", show: "показать", write: "написать", site2: "помощь и поддержка самого spaceten", from2: "для плеера и для трека в профиле", profile: "профиль", onlysite: "в reforged не нужен: там это уже есть", onlychat: "нужен только в чате сайта, в нашем это уже есть", look: "вид", account: "аккаунт", photo: "фото", state_: "статус", words: "о себе", links: "ссылки", edit3: "что о тебе видно", edit2: "страницы, где это меняется", nologin: "ты не вошёл, настраивать пока нечего", login: "войти", title: "настройки", close: "закрыть", g_sound: "звук", g_carry: "перенос", g_player: "плеер", g_mood: "что ты слушаешь и во что играешь", general: "общее", music: "звук", themes: "темы", plugins: "плагины", alerts: "уведомления", friends: "друзья в сети", friends2: "строка с лицами над плеером. клик — профиль", follow: "слежу за записями", follow2: "«следить за записями» в меню «…» на профиле человека. его новые записи в блоге, бюллетени и темы на форуме придут уведомлением", nofollow: "пока ни за кем. открой профиль, и в «…» сверху нажми «следить за записями»", unfollow: "убрать", share: "в маркет", thmarket: "темы приходят из открытого репозитория на github. свою можно предложить кнопкой «в маркет» под ней", keys: "клавиши", keys2: "нажми на сочетание и задай своё. backspace — выключить", press: "нажми клавиши…", nokey: "—", reset: "как было", needmod: "нужен ctrl или alt", k_home: "главная", k_messages: "сообщения", k_activity: "активность", k_people: "люди", k_blog: "блог", k_bulletins: "бюллетени", k_forum: "форум", k_layouts: "лейауты", k_favs: "избранное", k_clubs: "клубы", k_apps: "игры и приложения", k_search: "поиск", k_newTab: "новая вкладка", k_closeTab: "закрыть вкладку", k_undoTab: "вернуть закрытую вкладку", k_nextTab: "следующая вкладка", k_prevTab: "предыдущая вкладка", k_history: "история", k_drafts: "черновики", k_settings: "настройки", k_design: "оформление профиля", k_back: "назад", k_forward: "вперёд", k_reload: "обновить страницу", ksite: "разделы", kdo: "действия",
      side: "панель слева", side2: "в узком окне сожмётся сама", wide: "широкая", slim: "только значки", news: "кто написал", news2: "строка сверху панели. нет новых, нет и строки",
      pages: "стиль окна", pages2: "цвета у каждого стиля свои. у чата свой переключатель, в шапке беседы", pinned: "над «ещё»", pinRow: "строка", sections: "найти раздел", noSection: "такого раздела нет", speak: "язык", speak2: "программы и сайта", system: "как в windows", zoom: "масштаб сайта", volume: "громкость", beeps: "звуки сайта", auto: "запускать вместе с windows", tray: "крестик прячет в трей", live: "новое появляется само", live2: "посты и комментарии на открытой странице подтягиваются без перезагрузки",
      site: "сайт", help: "помощь", support: "поддержать spaceten", logout: "выйти из аккаунта",
      player: "плеер в панели", player2: "показывает, что играет на компьютере, и управляет этим", mood: "трек в профиль", mood2: "меняется вместе с треком. на паузе и после выхода вернётся твой прежний текст", field: "куда писать", field2: "статус видно под ником в чатах и у аватарки в профиле", fstatus: "статус", fmood: "настроение (mood)", games: "игра в профиль", games2: "запущена игра из списка — пишет «🎮 играет в …». важнее трека", mygames: "свои игры", own2: "по одной в строке: файл.exe = название", game: "сейчас запущена", nogame: "игр не видно",
      how: "как писать", tint: "плеер в цвет обложки", from: "откуда брать", spotify: "spotify", yandex: "яндекс музыка", apple: "apple music и itunes", players: "другие плееры", players2: "aimp, foobar2000, winamp, musicbee, tidal, deezer и похожие",
      browsers: "браузеры", browsers2: "только вкладки, где есть артист и альбом. иногда проскочит и обычное видео", playingNow: "сейчас играет", artist: "{артист}", track: "{трек}", sample: ["северный порт", "ночной трамвай"],
      mine: "мои", ready: "готовые", create: "создать свою", file: "открыть файл", paste: "вставить код", edit: "изменить", drop: "удалить", sure: "точно удалить?", badcode: "это не похоже на тему", shared: "от друга",
      none: "пока пусто", update: "обновить", wait: "качаю…", bad: "не скачался, попробуй позже", on: "включено",
      banner: "баннеры в окне", banner2: "пока ты в приложении, уведомления появляются справа вверху. в фоне их показывает windows", tryBanner: "проверить", sample: "так выглядит уведомление в окне",
      notify: "показывать", text: "текст сообщений", text2: "если выключить, будет видно только имя", chime: "со звуком", blocked: "выключены в windows, включить", quiet: "не беспокоить", quiet2: "счётчики в панели останутся",
      off: "выключено", hour: "на час", morning: "до утра", hours: "по расписанию", until: "до", hours2: "с какого и до какого времени",
      github: "темы и плагины с github", inside: "github не ответил, список из программы", soon: "есть новая версия, поставлю, как отвлечёшься", stuck: "не могу обновиться в этой папке",
      updates: "обновления", check: "проверить обновления", checking: "проверяю…", latest: "у тебя последняя версия", fail: "не получилось проверить, попробуй позже", test: "тестовая сборка сама не обновляется", now: "обновить сейчас",
      carry: "всё в один файл", carry2: "настройки, свои темы, плагины, заметки, закладки и стикеры. вход в аккаунт туда не попадает. в файле твои заметки и ключи от твоих общих наборов, не кидай его никому", cout: "сохранить", cin: "загрузить", cwait: "собираю…", cbad: "это не тот файл", cask: "в файле: {x}. загрузить?", cyes: "да, загрузить", cno: "не надо", cdone: "загружаю…", c_set: "настройки", c_themes: "темы", c_plugins: "плагины", c_data: "данные плагинов", c_follow: "за кем следишь", c_packs: "наборы стикеров",
      own: "своя тема", name: "название", my: "моя тема", save: "сохранить", cancel: "отмена", copy: "скопировать код темы", copied: "скопировал, кидай друзьям", colors: ["фон", "карточки", "поля и выделение", "линии", "текст", "второй текст", "заголовки", "ссылки"],
      fine: "всё читается", badtext: "текст плохо видно на фоне", badmuted: "второй текст плохо видно", badlink: "ссылки плохо видно",
      accounts: "аккаунты", accounts2: "до 10 аккаунтов. у каждого свой вход и свои уведомления", add: "добавить аккаунт", nobody: "не вошёл", here: "открыт сейчас", fresh: "новых", open: "открыть", forget: "убрать", forget2: "точно убрать? выйти из него тут",
      design: "оформить профиль", design2: "темы, виджеты и тексты прямо на странице (ctrl+e)",
      phello: "щёлкай по чему угодно на странице: тексты правятся прямо тут, остальное откроется справа", psaved: "сохранено в профиль", pnothing: "на сайте и так всё это", pbacked: "вернул как было", pnoback: "возвращать нечего, программа ещё ничего не меняла",
      pleave: "закрыть без сохранения?", pclose: "закрыть", pstay: "остаться", pnobody: "не нашёл твой профиль. войди и попробуй ещё раз", pbroke: "сайт не дал подставить черновик, сохранить можно, но вида сразу не будет",
      aimw: "виджет", aiml: "надпись", aimint: "интересы", aimadd: "+ добавить сюда", aimwrite: "написать сюда", aimava: "имя и ава", aimbox: "блоки", aimbg: "фон", pkeys: "enter готово · esc отмена", pkeys2: "ctrl+enter готово · esc отмена",
      about: "о программе", about2: "неофициальный клиент spaceten. его делает один человек", gh: "код на github", tg: "канал в telegram", donate: "поддержать автора", bug: "нашёл баг?", whatsnew: "что нового в этой версии",
      hi: "привет! это spaceten web desktop", hi1: "неофициальный клиент spaceten. его делает один человек в свободное время.", hi2: "поэтому баги тут вполне могут быть. нашёл — напиши в", hi3: "и я починю.", hilang: "язык программы и сайта", go: "понятно, поехали", newin: "что нового в {v}", cool: "круто",
      market2: "плагины приходят из открытого репозитория на github. каждый проверен руками, свой можно предложить через pull request", repo: "открыть репозиторий", findp: "поиск плагинов", fall: "все", fmine: "установленные", fupd: "обновления", install: "установить", remove: "удалить", remove2: "точно удалить?", more: "подробнее", less: "свернуть", kb: "кб", none2: "ничего не нашлось",
      seek: "поиск по spaceten", chats: "в переписках", people: "искать людей", folk: "люди", typing: "ищу…", nothing: "в переписках не нашлось", deaf: "сайт не ответил, попробуй ещё раз", short: "напиши хотя бы две буквы", you: "ты", hint: "↑↓ выбрать · enter открыть · esc закрыть",
    },
    en: {
      g_app: "the app", g_toast: "pop-up notifications", selfup: "update by itself", selfup2: "turn it off and you install updates yourself: settings → about", has: "there's a new version", g_pages: "pages", wideness: "size", g_design: "looks", g_version: "version", show: "show", write: "write", site2: "help and support of spaceten itself", from2: "for the player and for the song in your profile", profile: "profile", onlysite: "not needed in reforged, it's built in there", onlychat: "only for the site's own chat, ours has it built in", look: "looks", account: "account", photo: "photo", state_: "status", words: "about you", links: "links", edit3: "what people see", edit2: "the pages where you change it", nologin: "you're not logged in, nothing to set up yet", login: "log in", title: "settings", close: "close", g_sound: "sound", g_carry: "moving", g_player: "player", g_mood: "what you listen to and play", general: "general", music: "sound", themes: "themes", plugins: "plugins", alerts: "notifications", friends: "friends online", friends2: "a row of faces above the player. click one for their profile", follow: "following posts", follow2: "\"follow posts\" in the … menu on someone's profile. their new blog entries, bulletins and forum topics come as notifications", nofollow: "nobody yet. open a profile and pick \"follow posts\" in the … menu on top", unfollow: "remove", share: "to the market", thmarket: "themes come from an open repo on github. suggest yours with the \"to the market\" button under it", keys: "hotkeys", keys2: "click a combo and press your own. backspace turns it off", press: "press keys…", nokey: "—", reset: "reset", needmod: "needs ctrl or alt", k_home: "home", k_messages: "messages", k_activity: "activity", k_people: "people", k_blog: "blog", k_bulletins: "bulletins", k_forum: "forum", k_layouts: "layouts", k_favs: "favorites", k_clubs: "clubs", k_apps: "games and apps", k_search: "search", k_newTab: "new tab", k_closeTab: "close tab", k_undoTab: "reopen closed tab", k_nextTab: "next tab", k_prevTab: "previous tab", k_history: "history", k_drafts: "drafts", k_settings: "settings", k_design: "profile designer", k_back: "back", k_forward: "forward", k_reload: "reload the page", ksite: "sections", kdo: "actions",
      side: "the panel", side2: "shrinks on its own in a narrow window", wide: "wide", slim: "icons only", news: "who wrote", news2: "a row on top of the panel. nothing new, no row",
      pages: "window style", pages2: "each style remembers its colors. chat has its own switch at the top of the conversation", pinned: 'above "more"', pinRow: "row", sections: "find a section", noSection: "no section found", speak: "language", speak2: "of the app and the site", system: "same as windows", zoom: "site zoom", volume: "volume", beeps: "site sounds", auto: "start with windows", tray: "x hides to tray", live: "new stuff shows up by itself", live2: "posts and comments on the open page load in without a reload",
      site: "site", help: "help", support: "support spaceten", logout: "log out",
      player: "player in the panel", player2: "shows what's playing on this computer and controls it", mood: "song in your profile", mood2: "changes with the song. when you pause or quit, your old text comes back", field: "where to put it", field2: "the status shows under your name in chats and next to your avatar on the profile", fstatus: "status", fmood: "mood", games: "game in your profile", games2: "a game from the list is running — writes \"🎮 playing …\". wins over the song", mygames: "your own games", own2: "one per line: file.exe = name", game: "running now", nogame: "no games seen",
      how: "how to write it", tint: "player takes the cover's color", from: "where to look", spotify: "spotify", yandex: "yandex music", apple: "apple music and itunes", players: "other players", players2: "aimp, foobar2000, winamp, musicbee, tidal, deezer and the like",
      browsers: "browsers", browsers2: "only tabs that have an artist and an album. a regular video can still slip through", playingNow: "playing now", artist: "{artist}", track: "{track}", sample: ["north harbor", "night tram"],
      mine: "mine", ready: "ready-made", create: "make your own", file: "open a file", paste: "paste a code", edit: "edit", drop: "delete", sure: "delete for real?", badcode: "that doesn't look like a theme", shared: "from a friend",
      none: "nothing here yet", update: "update", wait: "downloading…", bad: "didn't download, try later", on: "turned on",
      banner: "in-app banners", banner2: "they appear in the top right while you're here. windows takes over in the background", tryBanner: "try it", sample: "this is how a notification looks here",
      notify: "show them", text: "message text", text2: "turn it off and you'll only see the name", chime: "with sound", blocked: "off in windows, turn on", quiet: "do not disturb", quiet2: "counters in the panel stay",
      off: "off", hour: "for an hour", morning: "until morning", hours: "on schedule", until: "until", hours2: "from when to when",
      github: "themes and plugins from github", inside: "github didn't answer, using the built-in list", soon: "got a new version, i'll install it once you're idle", stuck: "can't update in this folder",
      updates: "updates", check: "check for updates", checking: "checking…", latest: "you're on the latest version", fail: "couldn't check, try later", test: "a test build doesn't update itself", now: "update now",
      carry: "everything in one file", carry2: "settings, your themes, plugins, notes, bookmarks and stickers. your login never goes in. it has your notes and the keys to your shared packs, so don't hand it to anyone", cout: "save", cin: "load", cwait: "packing…", cbad: "that's not the right file", cask: "in the file: {x}. load it?", cyes: "yes, load", cno: "never mind", cdone: "loading…", c_set: "settings", c_themes: "themes", c_plugins: "plugins", c_data: "plugin data", c_follow: "who you follow", c_packs: "sticker packs",
      own: "your theme", name: "name", my: "my theme", save: "save", cancel: "cancel", copy: "copy the theme code", copied: "copied, send it to friends", colors: ["background", "cards", "fields and selection", "lines", "text", "quiet text", "headings", "links"],
      fine: "everything is readable", badtext: "text is hard to see", badmuted: "quiet text is hard to see", badlink: "links are hard to see",
      accounts: "accounts", accounts2: "up to 10 accounts. each one has its own login and its own notifications", add: "add an account", nobody: "not logged in", here: "open now", fresh: "new", open: "open", forget: "remove", forget2: "remove for real? logs out of it here",
      design: "design your profile", design2: "themes, widgets and words right on the page (ctrl+e)",
      phello: "click anything on the page: words change right here, the rest opens on the right", psaved: "saved to your profile", pnothing: "the site already has all of it", pbacked: "put back the way it was", pnoback: "nothing to put back, the app hasn't changed anything yet",
      pleave: "close without saving?", pclose: "close", pstay: "stay", pnobody: "couldn't find your profile. log in and try again", pbroke: "the site didn't take the draft. saving works, you just won't see it right away",
      aimw: "widget", aiml: "label", aimint: "interests", aimadd: "+ add here", aimwrite: "write here", aimava: "name and pic", aimbox: "boxes", aimbg: "background", pkeys: "enter done · esc cancel", pkeys2: "ctrl+enter done · esc cancel",
      about: "about", about2: "an unofficial spaceten client. one person makes it", gh: "code on github", tg: "telegram channel", donate: "support the author", bug: "found a bug?", whatsnew: "what's new in this version",
      hi: "hi! this is spaceten web desktop", hi1: "an unofficial spaceten client. one person makes it in their free time.", hi2: "so bugs can totally show up here. found one? write to", hi3: "and i'll fix it.", hilang: "language of the app and the site", go: "got it, let's go", newin: "what's new in {v}", cool: "cool",
      market2: "plugins come from an open repo on github. each one is checked by hand, and you can suggest yours with a pull request", repo: "open the repo", findp: "search plugins", fall: "all", fmine: "installed", fupd: "updates", install: "install", remove: "remove", remove2: "remove for real?", more: "more", less: "less", kb: "kb", none2: "nothing found",
      seek: "search spaceten", chats: "in your chats", people: "find people", folk: "people", typing: "looking…", nothing: "nothing in your chats", deaf: "the site didn't answer, try again", short: "type at least two letters", you: "you", hint: "↑↓ pick · enter open · esc close",
    },
  };
  const KEYS = ["bg", "card", "raised", "line", "text", "muted", "accent", "link"];
  const SECTIONS = {
    general: "M3 6h4m4 0h6M3 14h8m4 0h2M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M15 14a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
    look: "M3 3h14v14H3zM3 7h14M8 7v10",
    colors: "M10 2a8 8 0 1 0 0 16c3 0-1-5 3-5h2c5 0 4-11-5-11ZM6 8h.1M10 5.7h.1M14 8h.1M6 12h.1",
    account: "M13 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM3 17c0-7 14-7 14 0",
    profile: "M3 4h14v12H3zM6 8h4M6 12h7",
    alerts: "M4 13h12l-1.5-2V8a4.5 4.5 0 1 0-9 0v3ZM8 16q2 3 4 0",
    music: "M3 8h3l4-4v12l-4-4H3ZM13 7q3 3 0 6M16 4q5 6 0 12",
    plugins: "M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 14.5h5m-2.5-2.5v5",
    keys: "M2 5h16v10H2zM5 8h.1M8 8h.1M11 8h.1M14 8h.1M7 12h6",
    info: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM10 9v5M10 6h.01"
  };
  // Match the native panel's 18px glyphs. Only static path data goes into these icons.
  const solidIcons = {
    general: "M7 1H11L12 4L15 3L17 7L15 9L17 11L15 15L12 14L11 17H7L6 14L3 15L1 11L3 9L1 7L3 3L6 4ZM9 6a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
    look: "M1 2H17V16H1ZM3 4V6H15V4ZM3 8V14H6V8ZM8 8V14H15V8Z",
    colors: "M9 1a8 8 0 1 0 0 16c3 0-1-5 3-5h2c5 0 4-11-5-11ZM4 8a1 1 0 1 1 2 0a1 1 0 1 1-2 0M8 5a1 1 0 1 1 2 0a1 1 0 1 1-2 0M12 7a1 1 0 1 1 2 0a1 1 0 1 1-2 0",
    account: "M6 2a3 3 0 1 1 0 6a3 3 0 1 1 0-6M1 16V12Q1 9 6 9Q11 9 11 12V16ZM11 3a3 3 0 1 1 0 5Q13 5 11 3M11 9Q17 8 17 12V15H13V12Z",
    profile: "M9 1a4 4 0 1 1 0 8a4 4 0 1 1 0-8M2 17v-2q0-5 7-5t7 5v2Z",
    alerts: "M2 13H16L14 10V7Q14 3 10 3V1H8V3Q4 3 4 7V10ZM7 14H11Q11 17 9 17Q7 17 7 14Z",
    music: "M6 4L16 1V12a3 3 0 1 1-2-2.8V5L8 7V14a3 3 0 1 1-2-2.8Z",
    plugins: "M2 2h6v6H2zM10 2h6v6h-6zM2 10h6v6H2zM12 10h2v2h2v2h-2v2h-2v-2h-2v-2h2z",
    keys: "M1 4H17V15H1ZM3 7h2v2H3ZM8 7h2v2H8ZM13 7h2v2H13ZM5 11h8v2H5Z",
    info: "M9 1a8 8 0 1 1 0 16a8 8 0 1 1 0-16M8 4h2v2H8ZM8 8h2v6H8Z",
  };
  const classicIcons = {
    general: [["M2 2H16V16H2Z","BLUE"],["M5 5V13M9 5V13M13 5V13","CLEAR"],["M3.5 6H6.5V9H3.5ZM7.5 10H10.5V13H7.5ZM11.5 5H14.5V8H11.5Z","YELLOW"]],
    look: [["M1 2H17V16H1Z","PAPER"],["M1 2H17V6H1Z","BLUE"],["M3 8H7V14H3Z","GREEN"],["M9 9H15M9 12H13","CLEAR"],["M3 4H9","SHINE"]],
    colors: [["M6.85 4.35A2.15 3.45 0 0 1 11.15 4.35A2.15 3.45 0 0 1 6.85 4.35Z","GREEN"],["M10.77 4.19A2.15 3.45 45 0 1 13.81 7.23A2.15 3.45 45 0 1 10.77 4.19Z","GREEN"],["M13.65 6.85A2.15 3.45 90 0 1 13.65 11.15A2.15 3.45 90 0 1 13.65 6.85Z","GREEN"],["M13.81 10.77A2.15 3.45 135 0 1 10.77 13.81A2.15 3.45 135 0 1 13.81 10.77Z","GREEN"],["M11.15 13.65A2.15 3.45 180 0 1 6.85 13.65A2.15 3.45 180 0 1 11.15 13.65Z","GREEN"],["M7.23 13.81A2.15 3.45 225 0 1 4.19 10.77A2.15 3.45 225 0 1 7.23 13.81Z","GREEN"],["M4.35 11.15A2.15 3.45 270 0 1 4.35 6.85A2.15 3.45 270 0 1 4.35 11.15Z","GREEN"],["M4.19 7.23A2.15 3.45 315 0 1 7.23 4.19A2.15 3.45 315 0 1 4.19 7.23Z","RED"],["M6 9a3 3 0 1 1 6 0a3 3 0 1 1-6 0Z","YELLOW"],["M8 8h1","SHINE"]],
    account: [["M8 14V11Q9 7 13 8Q17 8 17 14Z","BLUE"],["M10.3 5a2.7 2.7 0 1 1 5.4 0a2.7 2.7 0 1 1 -5.4 0Z","YELLOW"],["M1 16V13Q2 9 6 9Q11 9 12 16Z","GREEN"],["M2.7 6a3.3 3.3 0 1 1 6.6 0a3.3 3.3 0 1 1 -6.6 0Z","YELLOW"],["M4 12L6 11","SHINE"]],
    profile: [["M2 16V14Q2 10 9 10Q16 10 16 16Z","GREEN"],["M5 5a4 4 0 1 1 8 0a4 4 0 1 1-8 0","YELLOW"],["M7 4L8 3","SHINE"]],
    alerts: [["M7 14a2 2 0 1 0 4 0","RED"],["M2 13H16L14 10V7Q14 3 10 3V1H8V3Q4 3 4 7V10Z","YELLOW"],["M6 8V6L8 5","SHINE"]],
    music: [["M6 4L16 1V12a3 3 0 1 1-2-2.8V5L8 7V14a3 3 0 1 1-2-2.8Z","BLUE"]],
    plugins: [["M2 2h6v6H2z","RED"],["M10 2h6v6h-6z","GREEN"],["M2 10h6v6H2z","BLUE"],["M12 10h2v2h2v2h-2v2h-2v-2h-2v-2h2z","YELLOW"]],
    keys: [["M1 4H17V15H1Z","PAPER"],["M3 7h2M8 7h2M13 7h2M5 11h8","CLEAR"]],
    info: [["M9 1a8 8 0 1 1 0 16a8 8 0 1 1 0-16","BLUE"],["M9 5V6M9 8V13","SHINE"]],
  };
  const classicInk = { GREEN: "#9cde4a", BLUE: "#6eb0f0", YELLOW: "#ffd142", RED: "#f87552", PAPER: "#fffcf0", CLEAR: "none", SHINE: "none" };
  function sectionIcon(id) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    const skin = state.pages;
    svg.setAttribute("viewBox", skin === "reforged" ? "0 0 20 20" : "0 0 18 18");
    svg.setAttribute("aria-hidden", "true");
    const add = (d, fill, stroke) => {
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", fill);
      path.setAttribute("stroke", stroke);
      path.setAttribute("fill-rule", "evenodd");
      svg.append(path);
    };
    if (skin === "icq") {
      for (const [d, ink] of classicIcons[id]) add(d, classicInk[ink], ink === "SHINE" ? "#fff" : "#334638");
    } else if (skin === "original") add(solidIcons[id], "currentColor", "none");
    else add(SECTIONS[id], "none", "currentColor");
    return svg;
  }
  const TABS = Object.keys(SECTIONS);
  const sectionName = id => words()[id === "colors" ? "themes" : id === "info" ? "about" : id];
  function selectSection(id) {
    if (tab === id || !TABS.includes(id)) return;
    [tab, note, sure, grab] = [id, "", "", null];
    draw();
  }
  // hotkeys: id, what it does, the combo it comes with. yours live in state.keys and win over these
  const GO = { home: "/home", messages: "/messenger", activity: "/activity", people: "/browse", blog: "/blog", bulletins: "/bulletins", forum: "/forum", layouts: "/layouts", favs: "/favs", clubs: "/clubs", apps: "/apps" };
  const HOT = [...Object.keys(GO).map((k, i) => [k, k === "apps" ? "alt+KeyG" : "alt+Digit" + ((i + 1) % 10)]), ["search", "ctrl+KeyK"], ["settings", "ctrl+Comma"], ["design", "ctrl+KeyE"], ["back", "alt+ArrowLeft"], ["forward", "alt+ArrowRight"], ["reload", ""],
    ["newTab", "ctrl+KeyT"], ["closeTab", "ctrl+KeyW"], ["undoTab", "ctrl+shift+KeyT"],
    ["nextTab", "ctrl+Tab"], ["prevTab", "ctrl+shift+Tab"], ["history", "ctrl+KeyH"], ["drafts", "ctrl+shift+KeyD"],
    ...Array.from({ length:10 }, (_,i) => ["account"+i, "ctrl+alt+Digit"+((i+1)%10)])];
  const tabAction = { newTab:"add", closeTab:"close", undoTab:"undo", nextTab:"next", prevTab:"prev" };
  const combo = e => (e.ctrlKey ? "ctrl+" : "") + (e.altKey ? "alt+" : "") + (e.shiftKey ? "shift+" : "") + e.code;
  const pretty = c => c ? c.split("+").map(p => ({ ctrl: "Ctrl", alt: "Alt", shift: "Shift", Comma: ",", Period: ".", Slash: "/", ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Backquote: "`", Minus: "-", Equal: "=" })[p] ?? p.replace(/^(Key|Digit|Numpad)/, "")).join(" + ") : "";
  const bound = () => Object.fromEntries(HOT.map(([id, d]) => [id, state?.keys?.[id] ?? d]));
  // which one you're setting right now
  let grab = null;
  const FONT = `13px/1.5 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif`;
  const CSS = `
:host{all:initial}
:host([data-skin=original]) :is(#set,#edit,#find,#hi,#alerts){font-family:Arial,sans-serif}
:host([data-skin=original]) #set :is(.box,.txt,.th,.tabs button,.row,.pl){border-radius:0}


:host([data-skin=icq]) :is(#set,#edit,#find,#hi,#pbar,#ined,#alerts){font-family:Tahoma,Arial,sans-serif;font-size:13px}
:host([data-skin=icq]) #set :is(.box,.txt,.th,.tabs button,.row,.pl,.btn){border-radius:3px}
:host([data-skin=icq]) .top{padding-top:12px;gap:8px;border-bottom:1px solid var(--line);background:linear-gradient(var(--card),var(--bg))}
:host([data-skin=icq]) .name h1{font-size:18px}
:host([data-skin=icq]) .name h1:before{content:"";display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:8px;background:radial-gradient(circle at 35% 25%,#fff,#96e436 35%,#459312 75%);border:1px solid #477528}


:host([data-skin=icq]) .box{box-shadow:inset 0 1px #fff6,0 1px 2px #172e181c;border:1px solid var(--line)}
:host([data-skin=icq]) .row{min-height:38px}
:host([data-skin=icq]) .txt{box-shadow:inset 1px 1px 2px #0002}
*{box-sizing:border-box;min-width:0}
[hidden]{display:none!important}
@keyframes rise{from{opacity:0;transform:translateY(6px)}}
@keyframes side{from{opacity:0;transform:translateX(16px)}}
@keyframes drop{from{opacity:0;translate:0 -6px}}
@keyframes fade{from{opacity:0}}
@keyframes pop{from{opacity:0;transform:translateY(10px) scale(.98)}}
#set,#edit{position:fixed;top:0;right:0;bottom:0;z-index:2147483647;color:var(--text);font:${FONT};text-align:left;color-scheme:light}
#edit{background:var(--card)}
#set.dark,#edit.dark,#find.dark,#hi.dark{color-scheme:dark}
/* the same bones as our own pages (rf/style.js): a column in the middle, tabs on top, cards under them */
#set{left:0;background:var(--bg);font-size:14px;overflow:hidden auto;scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:var(--line) transparent;outline:0;animation:fade .16s ease}
.page{width:min(760px,100%);margin:0 auto;padding:0 20px 60px}
.top{position:sticky;top:0;z-index:2;display:grid;gap:12px;margin:0 -20px;padding:22px 20px 10px;background:var(--bg)}
.name{display:flex;align-items:center;gap:12px;min-height:36px}
.name>div{flex:1}
.name h1{font-size:24px;font-weight:750;line-height:1.2}
button,input,select{font:inherit;color:inherit}
button{background:none;border:0;padding:0;cursor:pointer;text-align:left;border-radius:6px;transition:background-color .16s,color .16s,opacity .16s,border-color .16s,transform .16s cubic-bezier(.2,.8,.2,1)}
:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
h1{font-size:18px;font-weight:700;line-height:1.3;margin:0}
h2{font-size:16px;font-weight:700;margin:0 0 2px}
h2.out{margin:10px 2px 0}
small{display:block;color:var(--muted);font-size:12px;overflow-wrap:anywhere}



.body{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;padding-top:4px}
.box{display:grid;grid-template-columns:minmax(0,1fr);gap:2px;padding:16px;border:1px solid var(--line);border-radius:16px;background:var(--card)}
.box>small{margin-bottom:4px}
.loose{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}.loose .rf-form{gap:12px;padding:16px}.loose p{margin:0}
.tools{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.tools>small{flex:1 1 260px}
.b,.btn,.kb,.pill,#pbar button,#edit footer button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:34px;padding:0 14px;border-radius:10px;background:var(--raised);color:var(--text);font-weight:600;font-size:13px;line-height:1.2;text-decoration:none;white-space:nowrap}
.b:hover,.pill:hover,.kb:hover,#pbar button:hover,#edit footer button:hover{background:var(--line)}
.b:disabled{opacity:.55;cursor:default}
.b:active:not(:disabled),.btn:active,.go:active,.kb:active,.pill:active{transform:scale(.96);transition-duration:.05s}
.b.soft,button.quiet,#edit footer button.quiet{display:inline-flex;align-items:center;min-height:30px;padding:0 10px;border-radius:10px;background:none;color:var(--muted);font-weight:600;font-size:13px}
.b.soft:hover,button.quiet:hover,#edit footer button.quiet:hover{background:var(--raised);color:var(--text)}
.b.icon{flex:none;width:34px;padding:0}
.b.icon svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round}
.btn,.go,#edit footer button:first-child{background:var(--accent);color:var(--on)}
.btn:hover,.go:hover,#edit footer button:first-child:hover{background:color-mix(in srgb,var(--accent) 86%,var(--text))}
.lnk{color:var(--link)}
.lnk:hover{text-decoration:underline;text-underline-offset:3px}
.quiet{color:var(--muted)}
.row{display:flex;align-items:center;gap:16px;min-height:46px;padding:6px 10px;margin:0 -10px;border-radius:10px;transition:background-color .15s,opacity .15s}
.row>div:first-child{flex:1}
.row>div:first-child:not(.hint){font-weight:600}
.row small{font-weight:400}
label.row{cursor:pointer}
label.row:hover{background:color-mix(in srgb,var(--raised) 55%,transparent)}
.dim{opacity:.45}
input[type=checkbox]{appearance:none;width:38px;height:22px;margin:0;border-radius:11px;background:var(--line);flex:none;cursor:inherit;position:relative;transition:background-color .18s}
input[type=checkbox]::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .18s cubic-bezier(.2,.8,.2,1)}
input[type=checkbox]:checked{background:var(--accent)}
input[type=checkbox]:checked::after{transform:translateX(16px)}
input[type=range]{appearance:none;background:none;height:18px;width:190px;margin:0;cursor:pointer}
input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(to right,var(--accent) var(--p),var(--line) var(--p))}
input[type=range]::-webkit-slider-thumb{appearance:none;width:16px;height:16px;margin-top:-6px;border-radius:50%;background:var(--card);border:2px solid var(--accent);transition:transform .15s}
input[type=range]:hover::-webkit-slider-thumb{transform:scale(1.15)}
output{width:34px;text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}
.txt{background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:7px 12px;width:240px;min-height:38px;transition:border-color .15s}
textarea.txt{height:auto;min-height:72px;width:280px;resize:vertical;font:inherit}
.txt:hover{border-color:color-mix(in srgb,var(--muted) 55%,var(--line))}
.txt:focus{border-color:var(--accent);outline:0}
select.txt{width:200px}
input[type=time].txt{width:auto}
.hint{display:flex;gap:8px;flex-wrap:wrap}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(164px,1fr));gap:12px}
.th{display:block;width:100%;padding:0;overflow:hidden;border:1px solid var(--line);border-radius:16px;background:var(--card);box-shadow:0 0 0 0 var(--accent);transition:border-color .15s,box-shadow .15s}
.th:hover{border-color:color-mix(in srgb,var(--muted) 55%,var(--line))}
.th[aria-checked=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.th .n small{font-size:11px;font-weight:400;overflow:hidden;text-overflow:ellipsis}
.pv{display:grid;grid-template-columns:30% 1fr;height:88px;border-bottom:1px solid var(--line)}
.pv i{padding:10px 9px}
.pv b{display:block;height:3px;margin-bottom:6px;border-radius:2px}
.pv i+i b:first-child{height:9px}
.th span.n{display:block;padding:9px 12px 11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.act{display:flex;flex-wrap:wrap;gap:2px;margin-top:4px}
#edit{width:290px;display:flex;flex-direction:column;border-left:1px solid var(--line);animation:side .18s cubic-bezier(.2,.8,.3,1)}
#edit .in{flex:1;padding:18px 18px;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
#edit h1{font-size:15px;margin-bottom:12px}
#edit .txt{width:100%;margin-bottom:8px}
.c{display:flex;align-items:center;gap:10px;height:38px;border-bottom:1px solid var(--line);cursor:pointer}
.c span{flex:1}
.c code{font:12px Consolas,monospace;color:var(--muted)}
.c input{width:28px;height:22px;padding:0;border:1px solid var(--muted);border-radius:6px;overflow:hidden;background:none;cursor:pointer}
.c input::-webkit-color-swatch-wrapper{padding:0}
.c input::-webkit-color-swatch{border:0;border-radius:0}
#edit p{color:var(--muted);margin:12px 0}
#edit footer{display:flex;gap:8px;padding:14px 18px;border-top:1px solid var(--line)}
#aim{position:fixed;z-index:2147483646;pointer-events:none;outline:2px solid #1751d5;outline-offset:2px;border-radius:4px;transition:left .12s ease,top .12s ease,width .12s ease,height .12s ease}
#aim b{position:absolute;left:-4px;bottom:100%;margin-bottom:4px;padding:2px 8px;border-radius:5px;background:#1751d5;color:#fff;font:11px/16px "Segoe UI",system-ui,sans-serif;white-space:nowrap}
#aim.under b{bottom:auto;top:100%;margin:4px 0 0}
#ined{position:fixed;z-index:2147483647;display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:14px;background:var(--card);color:var(--text);border:1px solid var(--line);box-shadow:0 10px 30px rgba(0,0,0,.22);font:${FONT};animation:pop .14s ease}
#ined textarea,#ined input{width:100%;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--text);padding:7px 11px;font:inherit;outline:0;resize:vertical}
#ined textarea:focus,#ined input:focus{border-color:var(--accent)}
#ined textarea{min-height:90px}
#ined small{color:var(--muted)}
#pbar{position:fixed;z-index:2147483647;left:50%;bottom:18px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;max-width:min(560px,90vw);padding:10px 14px 10px 18px;border-radius:14px;background:var(--card);color:var(--text);border:1px solid var(--line);box-shadow:0 10px 30px rgba(0,0,0,.22);font:${FONT};animation:fade .2s ease}
#find{position:fixed;left:50%;top:56px;transform:translateX(-50%);width:min(620px,calc(100vw - 32px));max-height:calc(100vh - 112px);display:flex;flex-direction:column;background:var(--card);color:var(--text);border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35);z-index:2147483647;font:${FONT};color-scheme:light;animation:drop .16s cubic-bezier(.2,.8,.3,1)}
#find>input{border:0;border-bottom:1px solid var(--line);background:none;padding:15px 18px;font-size:15px;outline:0}
#find .filters{display:flex;flex-wrap:wrap;gap:3px;padding:8px 10px 0}
#find .filter,#find .extra{color:var(--muted);background:none;border:0;border-radius:8px;padding:6px 8px;cursor:pointer;font:500 12px/1.3 "Segoe UI",sans-serif}
#find .filter[aria-pressed=true],#find .filter:hover{background:var(--raised);color:var(--text)}
#find .extra{color:var(--link);margin-left:5px}
#find .extra:hover{text-decoration:underline}
#find .res{overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent;padding:6px}
#find h2{margin:10px 12px 4px;font-size:12px;color:var(--muted)}
#find .it{display:block;width:100%;padding:8px 12px;border-radius:10px}
#find .it[aria-selected=true],#find .it:hover{background:var(--raised)}
#find .it b{display:flex;gap:10px;font-weight:600}
#find .it b span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#find .it b em{font-style:normal;font-weight:400;color:var(--muted);font-size:11px}
#find .it small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text);opacity:.8}
#find mark{background:none;color:var(--link);font-weight:700}
#find p{margin:10px 12px;color:var(--muted)}
#find footer{border-top:1px solid var(--line);padding:8px 18px;color:var(--muted);font-size:11px}
#hi{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.45);backdrop-filter:blur(3px);font:${FONT};color:var(--text);color-scheme:light;animation:fade .2s ease}
#hi .card{width:min(480px,100%);max-height:calc(100vh - 40px);overflow:auto;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:28px 30px 24px;box-shadow:0 24px 70px rgba(0,0,0,.4);animation:pop .22s ease}
#hi h1{font-size:21px;font-weight:750;margin-bottom:14px}
#hi p{margin:0 0 10px}
#hi ul{margin:0 0 6px;padding-left:18px}
#hi li{margin:0 0 7px}
#hi li::marker{color:var(--accent)}
#hi .row{margin:8px -10px 4px}
#hi .links{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 4px}
.go{display:block;width:100%;margin-top:18px;padding:11px;border-radius:10px;font-weight:600;text-align:center}
.bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.bar .txt{flex:1 1 220px;background:var(--card);border-radius:12px}
.seg{display:inline-flex;gap:2px;padding:3px;border-radius:11px;background:var(--raised)}
.seg button{min-height:30px;padding:0 12px;border-radius:8px;color:var(--muted);font-weight:600;font-size:12px}
.seg button:hover{color:var(--text)}
.seg button[aria-pressed=true]{background:var(--card);color:var(--text)}
.pl{display:flex;gap:16px;align-items:flex-start;padding:16px;border:1px solid var(--line);border-radius:16px;background:var(--card);transition:border-color .15s}
.pl:hover{border-color:color-mix(in srgb,var(--muted) 55%,var(--line))}
.pl.on{border-color:color-mix(in srgb,var(--accent) 55%,var(--line))}
.pl .meta{flex:1;display:flex;flex-direction:column;gap:4px}
.pl .n{font-size:15px;font-weight:700}
.pl .v{color:var(--muted);font-size:12px;margin-left:8px}
.pl p{margin:4px 0}
.pl .acts{flex:none;display:flex;align-items:center;min-height:30px}
.chips{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;align-items:center}
.chip{padding:3px 9px;border-radius:999px;background:var(--raised);color:var(--muted);font-size:12px}
.b.sm,button.quiet.sm{min-height:26px;font-size:12px;padding:0 9px}
.kb{min-width:104px}
.kb.on{box-shadow:inset 0 0 0 2px var(--accent);color:var(--accent)}
.go:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media(max-width:680px){.page{padding:0 12px 40px}.top{margin:0 -12px;padding:14px 12px 8px}.row{gap:8px 12px;flex-wrap:wrap}.row>div:first-child{flex-basis:180px}}
/* Settings navigation stays in place while the selected section scrolls. */
#set{--radius:12px;--gutter:24px;--rule:color-mix(in srgb,var(--text) 10%,transparent);font-size:14px}
:host([data-skin=icq]) #set{--radius:4px}
:host([data-skin=original]) #set{--radius:0px}
#set{display:grid;grid-template:100% / 100%;place-items:center;overflow:hidden;background:rgba(0,0,0,.62);scrollbar-gutter:auto;--gap:clamp(12px,3vw,48px)}
#set .page{display:grid;grid-template-columns:220px minmax(0,1fr);grid-template-rows:52px minmax(0,1fr);width:min(1360px,100% - 2 * var(--gap));height:min(880px,100% - 2 * var(--gap));margin:0;padding:0;overflow:hidden;isolation:isolate;border:1px solid var(--line);border-radius:var(--radius);background:var(--card);box-shadow:0 12px 48px #0004;transform:translateX(max(calc(-1 * var(--offset,0px)),min(0px,calc(680px + var(--gap) - 50vw))))}
#set .rail{grid-row:1/3;min-height:0;display:flex;flex-direction:column;gap:8px;padding:8px;background:linear-gradient(to bottom,color-mix(in srgb,var(--card) 35%,var(--bg)),var(--bg) 168px);border-right:1px solid var(--line);font:12px/1.4 Verdana,sans-serif;--corner:9px;--hover:color-mix(in srgb,var(--card),var(--raised))}
:host([data-skin=icq]) #set .rail{--corner:3px}
:host([data-skin=original]) #set .rail{--corner:0px}
#set .rail .identity,#set .rail .filter input{font:inherit;border-radius:var(--corner)}
#set .rail .identity strong{font-weight:700}
#set .rail .identity small,#set .rail footer{font:11px/1.4 Verdana,sans-serif}
#set .rail .filter input{height:32px;min-height:32px;padding-left:34px;background:color-mix(in srgb,var(--card) 70%,var(--bg))}
#set .rail .filter svg{top:7px;left:8px;width:18px;height:18px}
#set .rail .tabs{display:flex;flex-flow:column nowrap;gap:4px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:8px 0 2px;min-height:0;border:0;border-top:1px solid var(--line)}
#set .rail .tabs button{flex:none;display:flex;align-items:center;gap:12px;width:100%;height:32px;padding:0 8px;font:inherit;border:0;border-radius:var(--corner);color:var(--text);background:none;box-shadow:none;position:relative}
#set .rail .tabs button svg{flex:none;width:18px;height:18px;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;color:var(--muted);transition:transform .14s,color .14s}
#set .rail .tabs button:hover{background:var(--hover)}
#set .rail .tabs button:hover svg{color:var(--text);transform:translateX(2px)}
#set .rail .tabs button[aria-selected=true]{font-weight:bold;background:var(--raised)}
#set .rail .tabs button[aria-selected=true]:hover{background:color-mix(in srgb,var(--raised),var(--hover))}
#set .rail .tabs button[aria-selected=true] svg{color:var(--link)}
#set .rail .tabs button:focus-visible{outline-offset:-2px}
:host([data-skin=original]) #set .rail .tabs button:not([aria-selected=true]) svg{color:color-mix(in srgb,var(--link) 82%,var(--text))}
:host([data-skin=icq]) #set .rail .tabs button svg{stroke-width:1.05}
:host(:is([data-skin=original],[data-skin=icq])) #set .rail .tabs button[aria-selected=true]{box-shadow:inset 0 0 0 1px var(--line)}
:host(:is([data-skin=original],[data-skin=icq])) #set .rail .tabs button[aria-selected=true]::before{content:"";position:absolute;inset:2px auto 2px 0;width:3px;background:var(--accent)}
@media(max-width:780px){#set .rail{display:none}}
#set .identity{display:flex;align-items:center;text-align:left;gap:12px;padding:4px 8px;flex:none}
#set .identity:hover{background:var(--raised)}
#set .identity b{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:50%;font-size:16px;background:var(--raised);color:var(--text)}
#set .identity b img{width:100%;height:100%;border-radius:inherit;object-fit:cover}
#set .identity strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
#set .identity small{display:block;font-size:12px;color:var(--muted)}
#set .filter{position:relative;flex:none}
#set .filter svg{position:absolute;top:10px;left:12px;width:16px;height:16px;fill:none;stroke:var(--muted);stroke-width:1.6;pointer-events:none}
#set .filter input{width:100%;height:36px;min-height:36px;padding:0 8px 0 36px;background:var(--card);font-size:13px}
#set .filter input::placeholder{color:var(--muted)}
#set .top{position:static;display:flex;align-items:center;padding:0 12px 0 24px;margin:0;background:var(--card);border-bottom:1px solid var(--rule)}
#set .name{width:100%}
#set .name h1{font-size:15px;font-weight:600;letter-spacing:0}
#set .name>div{display:flex;align-items:baseline;gap:12px}
#set .name small{font-size:12px}
#set .name button{background:transparent;color:var(--muted)}
#set .name button:hover{background:var(--raised);color:var(--text)}

#set .empty-filter{padding:0 12px;color:var(--muted)}
#set .rail footer{margin-top:auto;flex:none;padding:12px 8px 0;border-top:1px solid var(--rule);font-size:12px;color:var(--muted)}






#set .body{min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-gutter:stable;align-content:start;gap:24px;padding:32px max(24px,calc((100% - 720px)/2)) 48px}
#set .body>.box{border:0;border-radius:0;padding:0;gap:0;box-shadow:none;background:none}
#set .box>h2,#set .body>h2.out{font-size:18px;font-weight:600;color:var(--text);margin:0;padding:0 0 8px;line-height:1.45}
#set .body>.box+.box{border-top:1px solid var(--line);padding-top:24px}
#set .box>.row{margin:0;padding:12px 0;border-radius:0;min-height:52px;gap:16px;flex-wrap:wrap}
#set .box>.row:hover{background:transparent}
#set .row+.row{border-top:1px solid var(--rule)}
#set .row>div:first-child:not(.hint){font-weight:500;flex:1 1 176px;line-height:1.4;overflow-wrap:anywhere}
#set .row small,#set .box>small{font-size:12px;line-height:1.48;display:block;margin-top:4px;color:var(--muted)}
#set .box>small:last-child{padding-bottom:10px}
#set .row :is(select.txt,input.txt,textarea.txt){width:min(216px,100%);font-size:13px;min-height:36px;background-color:var(--card)}
#set :is(.pl,.th,.txt,.kb,.b,.btn,.pill,.seg){border-radius:min(8px,var(--radius))}
#set .grid{grid-template-columns:repeat(auto-fill,minmax(min(152px,100%),1fr));gap:16px}
#set .th .pv{height:68px}
#set .th[aria-checked=true]{box-shadow:0 0 0 2px var(--accent)}
#set .th[aria-checked=true] .n{color:var(--link)}
#set .jump{display:none}
#set .skin-choice{display:grid;align-items:center;width:min(216px,100%);position:relative}
#set .skin-choice select.txt{width:100%;padding-left:36px}
#set .skin-choice svg{position:absolute;left:12px;width:16px;height:16px;pointer-events:none;color:var(--text)}
#set .box>.row:focus-within{color:var(--text)}
#set :is(.txt,button,input):focus-visible{outline:2px solid var(--link);outline-offset:2px}
#set .kb{font-variant-numeric:tabular-nums;box-shadow:inset 0 -2px var(--rule)}
#set .name small,#set output{font-variant-numeric:tabular-nums}
#set .tabs button,#set .box button,#set input[type=checkbox]::after{transition:color .14s,background-color .14s,transform .14s cubic-bezier(.22,1,.36,1)}
#set .bar{flex-wrap:wrap}
#set .pl{padding:16px}


@media(max-width:780px){
#set .page{grid-template-columns:minmax(0,1fr);grid-template-rows:56px minmax(0,1fr);--gap:8px;transform:none}
#set .rail,#set .name>div{display:none}
#set .top{padding:8px;gap:8px}
#set .name{width:auto;order:2}
#set .jump{display:block;flex:1;width:100%;min-height:36px;font-weight:600;background-color:var(--card)}
#set .body{padding:16px;gap:16px}
#set .box>h2{font-size:16px}
#set .box>.row{gap:8px;min-height:44px}
#set .row>div:first-child:not(.hint){flex-basis:152px}
#set .pl{flex-wrap:wrap}
#set .grid{grid-template-columns:repeat(auto-fill,minmax(min(128px,100%),1fr));gap:12px}
}
@media(max-width:450px){
#set .skin-choice,#set .row :is(select.txt,input.txt,textarea.txt){width:100%}
#set .body{padding:12px}
#set .row input[type=range]{width:calc(100% - 46px)}
#set .row .hint{flex-wrap:wrap}
#set .name small{display:none}
}
#set .preview-title{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px}
#alerts{position:fixed;z-index:2147483647;top:14px;right:14px;width:min(342px,100vw - 28px);pointer-events:none;display:grid;gap:8px;font:${FONT};color:var(--text);text-align:left}
#alerts>div{display:flex;align-items:flex-start;pointer-events:auto;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:0 6px 24px #0002,0 1px 3px #0001;animation:side .16s ease}
#alerts>div:hover{border-color:color-mix(in srgb,var(--accent) 60%,var(--line))}
#alerts .read{display:flex;align-items:center;gap:11px;flex:1;padding:12px 0 12px 12px;line-height:1.35}
#alerts :focus-visible{outline-offset:-2px}
#alerts img,#alerts svg{width:38px;height:38px;border-radius:11px;flex:none}
#alerts svg{background:var(--raised);color:var(--accent);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;padding:8px}
#alerts b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#alerts .body{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;white-space:pre-line;margin-top:3px}
#alerts .dismiss{flex:none;color:var(--muted);width:26px;margin:6px;line-height:26px;font-size:19px;text-align:center}
#alerts .dismiss:hover{color:var(--text);background:var(--raised)}
:host([data-skin=icq]) #alerts>div{background:linear-gradient(var(--card),var(--bg));box-shadow:inset 0 1px #fff6,0 3px 10px #0002}
:host([data-skin=icq]) #alerts :is(div,img,svg,button){border-radius:3px}
:host([data-skin=icq]) #alerts svg{stroke-width:1}
:host([data-skin=original]) #alerts :is(div,img,svg,button){border-radius:0}
:host([data-skin=original]) #alerts b{color:var(--link)}
@media(prefers-reduced-motion:reduce){*,::after{animation:none!important;transition:none!important}}`;

  let pf = "all", pq = "", opened = new Set();
  let root, host, set, edit, look, aim, ined, pbar, hello, state = null, tab = "general", open = false, looking = false, note = "", sure = "";
  // the theme you're making
  let draft = null;

  // tiny helper so we don't write createElement fifty times
  function el(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) k in e && k !== "list" ? (e[k] = v) : e.setAttribute(k, v);
    e.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false));
    return e;
  }
  const btn = (text, f, cls = "b") => {
    const b = el("button", { type: "button", className: cls }, text);
    b.onclick = f;
    return b;
  };
  // ---- motion. only the thing that changed moves, and not at all if windows says so
  const still = matchMedia("(prefers-reduced-motion: reduce)"), going = new WeakMap();
  const rise = n => { still.matches || n?.animate([{ offset: 0, opacity: 0, transform: "translateY(6px)" }], { duration: 180, easing: "cubic-bezier(.2,.8,.3,1)" }); };
  // a box shows up by its own css and leaves with a short fade. while it fades it's already dead to clicks and focus
  function put(box, on) {
    going.get(box)?.cancel();
    going.delete(box);
    box.inert = !on;
    if (on || box.hidden || still.matches) return void (box.hidden = !on);
    const a = box.animate([{ opacity: 0 }], { duration: 120, easing: "ease-in", fill: "forwards" });
    going.set(box, a);
    a.onfinish = () => {
      if (going.get(box) !== a) return;
      going.delete(box);
      box.hidden = true;
      a.cancel();
    };
  }
  // closing puts the cursor back where it was, so you can go on typing
  let before = null;
  const remember = () => {
    const a = document.activeElement;
    before = a && a !== document.body && a !== host ? a : null;
  };
  const recall = () => {
    const a = before;
    before = null;
    if (a?.isConnected) a.focus({ preventScroll: true });
  };

  // ---- redrawing in place. a page gets built anew, but only what really differs goes on screen: the rest keeps its focus,
  // its scroll and its half-done animation. rows with a data-k are found by it, the others by their number
  const SOFT = ["class", "tabindex", "hidden", "disabled", "aria-checked", "aria-pressed", "aria-selected"];
  // same bones? then the old one can stay. words of a button have to match too, they go with what it does
  function fits(a, b, loose) {
    if (a.nodeType !== b.nodeType) return false;
    if (a.nodeType === 3) return loose || a.data === b.data;
    if (a.localName !== b.localName || a.childNodes.length !== b.childNodes.length) return false;
    for (const n of new Set([...a.getAttributeNames(), ...b.getAttributeNames()])) {
      // you can drag a textarea bigger, that's not a difference
      if (SOFT.includes(n) || (n === "style" && a.localName === "textarea")) continue;
      if (a.getAttribute(n) !== b.getAttribute(n)) return false;
    }
    loose = loose && a.localName !== "button";
    return [...a.childNodes].every((k, i) => fits(k, b.childNodes[i], loose));
  }
  function pour(a, b) {
    if (a.nodeType === 3) {
      if (a.data !== b.data) a.data = b.data;
      return;
    }
    for (const n of SOFT) {
      const v = b.getAttribute(n);
      if (v !== a.getAttribute(n)) v === null ? a.removeAttribute(n) : a.setAttribute(n, v);
    }
    if (a.matches("input,textarea,select")) for (const k of ["checked", "value"]) if (k in b && a[k] !== b[k]) a[k] = b[k];
    a.childNodes.forEach((k, i) => pour(k, b.childNodes[i]));
  }
  const stops = n => [n, ...n.querySelectorAll("*")].filter(x => x.matches("button,a,input,select,textarea"));
  const numbered = list => {
    let i = 0;
    return [...list].map(n => [n.dataset.k ?? "#" + i++, n]);
  };
  // held is the field you're busy with, its row waits until you leave it
  function patch(box, next, held = null) {
    const old = new Map(numbered(box.children)), busy = root.activeElement, born = [];
    let to = null;
    const out = numbered(next).map(([k, n]) => {
      const o = old.get(k);
      if (!o) {
        if (n.dataset.k) born.push(n);
        return n;
      }
      // it looks after itself
      if (o.dataset.keep && o.dataset.keep === n.dataset.keep) return o;
      // a box of rows stays, and the rows in it are looked at one by one
      if (o.className === n.className && /^(grid|box)$/.test(n.className)) {
        o.ariaLabel = n.ariaLabel;
        patch(o, n.children, held);
        return o;
      }
      if (held && o.contains(held)) {
        stale = true;
        return o;
      }
      if (fits(o, n, !!n.dataset.k)) {
        pour(o, n);
        return o;
      }
      if (busy && o.contains(busy)) to = stops(n)[stops(o).indexOf(busy)];
      return n;
    });
    const stay = new Set(out);
    for (const o of [...box.children]) if (!stay.has(o)) o.remove();
    let at = box.firstElementChild;
    for (const n of out) n === at ? (at = at.nextElementSibling) : box.insertBefore(n, at);
    to?.focus({ preventScroll: true });
    born.forEach(rise);
  }

  const send = (key, value) => st.say({ t: "set", key, value });
  // Browser connectivity plus the client's own unavailable page. No polling.
  const connection = () => st.say({ t: "connection", ok: !navigator.onLine ? false : st.site ? true : location.search.includes("&down") ? false : null });
  addEventListener("online", connection);
  addEventListener("offline", connection);
  addEventListener("pageshow", connection);
  const words = () => T[state?.lang] ?? T.en;
  const name = x => typeof x === "string" ? x : x?.[state.lang] ?? x?.en ?? "";
  const find = id => state.themes.find(t => t.id === id);

  // the site's own top bar is gone, the panel does its job. profiles with a custom look keep theirs, and so do pages with the "hide theme" button
  // our own pages and the chat are pinned to the window, padding doesn't move them, so the theme editor moves their edge instead of covering them
  const bar = new CSSStyleSheet();
  bar.replaceSync(`.site-navigation:not(:has(.has-theme-view)),.legacy-messenger>.messenger-topbar{display:none!important}
html[data-spaceten-edit] body{padding-right:290px!important}
html[data-spaceten-edit] :is(#rf,#stx){right:290px!important}
html[data-spaceten-canvas] :is(.st-profile-page *,.rf-stage){cursor:pointer}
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
    host.dataset.skin = state.pages;
    st.activity?.paint();
    const c = draft?.colors ?? (find(state.theme) ?? state.themes[0]).colors;
    for (const box of [set, edit, look, ined, pbar, hello, alerts].filter(Boolean)) {
      KEYS.forEach((k, i) => box.style.setProperty("--" + k, c[i]));
      // text on the accent, whichever of the two reads better. the same rule as in rf/base.js
      box.style.setProperty("--on", [1, 3, 5].reduce((s, i, n) => s + parseInt(c[6].slice(i, i + 2), 16) * [.299, .587, .114][n], 0) > 150 ? "#111" : "#fff");
      box.classList.toggle("dark", dark(c[0]));
    }
  }

  // a burst gets one sound. frame.js already handles the main volume
  let alerts, lastPing = -Infinity;
  function ping() {
    if (!state.sound || !state.volume || !state.sounds || performance.now() - lastPing < 750) return;
    lastPing = performance.now();
    try {
      const ctx = new AudioContext(), tone = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime;
      tone.frequency.setValueAtTime(930, t);
      tone.frequency.exponentialRampToValueAtTime(690, t + .13);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(.16 * state.sounds, t + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, t + .29);
      tone.connect(gain).connect(ctx.destination);
      tone.onended = () => ctx.close();
      tone.start(t);
      tone.stop(t + .3);
    } catch {}
  }

  st.dismissAlerts = (group, tags) => {
    for (const item of [...(alerts?.children ?? [])]) {
      if (!group || (group === item.dataset.group && (!tags || item.dataset.tag === "many" || tags.includes(item.dataset.tag)))) item.dismiss();
    }
  };

  st.showAlert = ({ group, tag, image, title, body, path, sound }) => {
    if (!alerts?.isConnected || !state?.notify || !state.banner) return false;
    const item = el("div"), close = btn("×", () => item.dismiss(), "dismiss");
    item.dataset.group = group;
    item.dataset.tag = tag;
    close.ariaLabel = close.title = words().close;
    const face = image ? el("img", { alt: "", src: "data:image/png;base64," + image }) : sectionIcon("alerts");
    const text = el("span", {}, el("b", { dir:"auto" }, title), el("span", { className:"body", dir:"auto" }, body));
    item.append(btn([face, text], () => {
      item.dismiss();
      if (path) { st.close(); window.__go(path); }
    }, "read"), close);
    let timer;
    const pause = () => clearTimeout(timer);
    const start = () => {
      pause();
      if (item.isConnected && !item.matches(":hover,:focus-within")) timer = setTimeout(item.dismiss, 6000);
    };
    item.dismiss = () => { pause(); item.remove(); };
    item.onmouseenter = pause;
    item.onmouseleave = start;
    item.addEventListener("focusin", pause);
    item.addEventListener("focusout", () => queueMicrotask(start));
    item.onkeydown = e => {
      if (e.key === "Escape") { e.stopPropagation(); item.dismiss(); }
    };
    const previous = [...alerts.children].find(i => i.dataset.group === group && i.dataset.tag === tag);
    if (previous) { previous.before(item); previous.dismiss(); }
    else alerts.append(item);
    if (alerts.childElementCount > 3) alerts.firstElementChild.dismiss();
    start();
    if (sound) ping();
    return true;
  };

  // ---- rows
  const label = (title, about) => el("div", {}, title, about && el("small", {}, about));
  function check(key, title, about, on = state[key], off = false) {
    const c = el("input", { type: "checkbox", checked: !!on, disabled: off });
    c.onchange = () => send(key, c.checked);
    return el("label", { className: "row" + (off ? " dim" : ""), "data-k": key }, label(title, about), c);
  }
  // the list you just picked from is closed. any other focused one may be hanging open, and redrawing would shut it
  let settled = null;
  function pick(key, title, about, value, options, f) {
    const s = el("select", { className: "txt", ariaLabel: title }, options.map(([v, t]) => el("option", { value: v, selected: v === value }, t)));
    s.onpointerdown = s.onkeydown = () => { settled = null; };
    s.onchange = () => {
      settled = s;
      f(s.value);
    };
    return el("label", { className: "row", "data-k": key }, label(title, about), s);
  }
  function pinnedRows(w) {
    const options = Object.keys(GO).map((key,i) => [i.toString(36), w["k_" + key]]);
    const pins = [...new Set([...(state.pins || ""), ...options.map(([id]) => id)])];
    const rows = pins.slice(0, 4).map((id, i) => pick("pin" + i, w.pinRow + " " + (i + 1), "", id, options, value => {
      const other = pins.indexOf(value);
      if (other >= 0) pins[other] = pins[i];
      pins[i] = value;
      rows.forEach((row,j) => row.querySelector("select").value = pins[j]);
      send("pins", pins.join(""));
    }));
    const title = w.pinned;
    const reset = btn(w.reset, () => send("pins", "0123"), "b soft");
    return [el("div", { className:"row" }, label(title, ""), reset), ...rows];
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
    return el("label", { className: "row", "data-k": key }, label(title), r, out);
  }
  // a line on top of a page: what it's about, and the buttons for all of it
  const tools = (text, ...more) => el("div", { className: "tools" }, text && el("small", {}, text), ...more);
  // rows go into cards, every heading starts a new one. grids, plugins and the like are cards themselves
  function boxed(list) {
    const out = [];
    let box = null, n = 0;
    for (const x of list.flat(9).filter(Boolean)) {
      if (x.matches(".grid,.pl,.tools,.bar,.out,.loose,p")) { box = null; out.push(x); continue; }
      if (!box || x.localName === "h2") out.push(box = el("section", { className: "box", "data-k": "box" + n++ }));
      box.append(x);
    }
    return out;
  }
  const time = m => String(m / 60 | 0).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");

  // ---- pages. one tab, one question: what the app does, how it looks, what others see, what you hear, what it tells you
  const themes = w => {
    const card = t => {
      const c = t.colors, line = (n, width) => {
        const b = el("b");
        b.style.cssText = `background:${c[n]};width:${width}%`;
        return b;
      };
      const left = el("i", {}, line(4, 100), line(5, 100), line(5, 100), line(5, 100)), right = el("i", {}, line(6, 100), line(4, 100), line(4, 80), line(7, 45));
      left.style.background = c[0];
      right.style.background = c[1];
      const b = el("button", { type: "button", className: "th", role: "radio", ariaChecked: String(t.id === state.theme) }, el("span", { className: "pv" }, left, right), el("span", { className: "n" }, name(t.name), t.author && el("small", {}, (state.lang === "ru" ? "автор: " : "by ") + t.author)));
      b.onclick = () => {
        // the frame jumps over at once, repainting the site takes the app a moment
        state.theme = t.id;
        draw();
        send("theme", t.id);
      };
      if (!t.id.startsWith("my-")) {
        b.dataset.k = t.id;
        return b;
      }
      return el("div", { "data-k": t.id }, b, el("div", { className: "act" }, btn(w.edit, () => make({ id: t.id, name: name(t.name), colors: [...c] }), "b soft sm"), btn(w.share, () => share(t), "b soft sm"), btn(sure === t.id ? w.sure : w.drop, () => {
        if (sure !== t.id) {
          sure = t.id;
          return draw();
        }
        sure = "";
        st.say({ t: "theme", do: "drop", id: t.id });
      }, "b soft sm")));
    };
    const mine = state.themes.filter(t => t.id.startsWith("my-")), rest = state.themes.filter(t => !t.id.startsWith("my-"));
    const file = el("input", { type: "file", accept: ".json,.txt", hidden: true });
    file.onchange = async () => {
      const f = file.files[0];
      if (!f) return;
      const text = f.size < 100000 ? await f.text().catch(() => "") : "";
      // so the same file can be picked again after you fix it
      file.value = "";
      take(text);
    };
    const grid = (l, title, k) => el("div", { className: "grid", role: "radiogroup", ariaLabel: title, "data-k": k }, l.map(card));
    return [tools(w.thmarket, btn(w.create, () => make({ id: fresh(), name: w.my, colors: [...(find(state.theme) ?? rest[0]).colors] })),
      btn(w.paste, async () => take(await navigator.clipboard.readText().catch(() => ""))), btn(w.file, () => file.click()), file),
    note && el("p", { className: "quiet", role: "status" }, note), mine.length ? [el("h2", { className: "out" }, w.mine), grid(mine, w.mine, "mine"), el("h2", { className: "out" }, w.ready)] : null, grid(rest, w.ready, "ready")];
  };
  // Match the message icon in the native sidebar. Keep the actual select for keyboard access.
  function skinPicker(w) {
    const row = pick("pages", w.pages, w.pages2, state.pages,
      [["reforged", "reforged"], ["original", "spaceten original"], ["icq", "icq classic"]], v => send("pages", v));
    const select = row.querySelector("select");
    const box = el("span", { className: "skin-choice" });
    const symbol = state.pages === "original"
      ? '<path fill="currentColor" fill-rule="evenodd" d="M1 4H17V15H1ZM2 5L9 11L16 5H14L9 9L4 5Z"/>'
      : state.pages === "icq"
        ? '<path fill="#a5df55" stroke="#344638" d="M2 2H16V13H9L4 17V13H2Z"/><path stroke="#344638" d="M5 7H13M5 10H10"/>'
        : '<path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" d="M4.5 3h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8.7L5.2 15.6V13h-.7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>';
    box.innerHTML = '<svg aria-hidden="true" viewBox="0 0 18 18">' + symbol + '</svg>';
    select.replaceWith(box);
    box.append(select);
    return row;
  }

  const pages = {
    // the app itself: its language, how it starts, who you are in it
    general(w) {
      return [el("h2", {}, w.g_app), lang(w.speak, w.speak2), check("auto", w.auto), check("tray", w.tray),
        st.site && check("fresh", w.live, w.live2), carry(w)];
    },
    info(w) {
      return [news(w), about(w)];
    },
    // the account on screen: the same boxes as on our account page, they come from there
    account(w) {
      return [accounts(w), st.site && el("div", { className: "loose", "data-k": "me", "data-keep": (state.accounts?.find(a => a.on)?.id ?? "") + state.lang })];
    },
    // Window and sidebar. The palette has its own section.
    look(w) {
      const z = Math.round(state.zoom * 100), steps = [...new Set([75, 90, 100, 110, 125, 150, 175, 200, z])].sort((a, b) => a - b);
      return [el("h2", {}, w.g_pages),
        st.site && skinPicker(w),
        pick("zoom", w.zoom, "", String(z), steps.map(s => [String(s), s + "%"]), v => send("zoom", v / 100)),
        el("h2", {}, w.side),
        pick("slim", w.wideness, w.side2, state.slim ? "slim" : "wide", [["wide", w.wide], ["slim", w.slim]], v => send("slim", v === "slim")),
        ...pinnedRows(w),
        check("news", w.news, w.news2), check("friends", w.friends, w.friends2)];
    },
    colors(w) {
      return themes(w);
    },
    // what other people see on your page
    profile(w) {
      const show = el("small", {}), text = el("input", { className: "txt", value: state.template, maxLength: 60, ariaLabel: w.how, spellcheck: false });
      const fill = () => {
        // whatever plays by now, not what played when this got drawn
        const [artist, track] = state.song ? [state.song.artist, state.song.title] : w.sample;
        const s = (text.value.trim() || `♪ ${w.artist} — ${w.track}`).replace(/\{(артист|artist|трек|track)\}/g, (_, k) => /^(а|a)/.test(k) ? artist : track);
        const room = state.field === "mood" ? 60 : 280;
        show.textContent = [...s].length > room ? [...s].slice(0, room - 1).join("") + "…" : s;
      };
      fill();
      text.oninput = fill;
      text.onchange = () => send("template", state.template = text.value);
      const own = el("textarea", { className: "txt", value: state.own_games || "", maxLength: 4000, ariaLabel: w.mygames, spellcheck: false, placeholder: "mygame.exe = моя игра" });
      own.onchange = () => send("own_games", state.own_games = own.value);
      const playing = state.games ? (state.game ? w.game + ": " + state.game : w.nogame) : w.games2;
      return [st.site && [el("h2", {}, w.g_design), el("div", { className: "row" }, label(w.design, w.design2), btn(w.open, () => design())),
        el("div", { className: "row" }, label(w.edit3, w.edit2), el("div", { className: "hint" }, [[w.photo, "/edit_photo"], [w.state_, "/edit_status"], [w.words, "/edit_profile"], [w.links, "/edit_links"]].map(([t, p]) => btn(t, () => visit(p)))))],
        el("h2", {}, w.g_mood), pick("field", w.field, w.field2, state.field || "status", [["status", w.fstatus], ["mood", w.fmood]], v => send("field", v)),
        check("mood", w.mood, w.mood2),
        el("label", { className: "row" + (state.mood ? "" : " dim"), "data-k": "template" }, el("div", {}, w.how, show), text),
        check("games", w.games, playing),
        el("label", { className: "row" + (state.games ? "" : " dim"), "data-k": "own_games" }, label(w.mygames, w.own2), own)];
    },
    music(w) {
      const song = state.song;
      const src = (k, about) => check("source." + k, w[k], song?.source === k && song.playing ? w.playingNow : about, state.sources.includes(k), !state.player && !state.mood);
      return [el("h2", {}, w.g_sound), slider("volume", w.volume), slider("sounds", w.beeps),
        el("h2", {}, w.g_player), check("player", w.player, w.player2), check("tint", w.tint, "", state.tint, !state.player),
        el("h2", {}, w.from), el("small", {}, w.from2), src("spotify"), src("yandex"), src("apple"), src("players", w.players2), src("browsers", w.browsers2)];
    },
    plugins(w) {
      // one that only does something on the site's own pages isn't offered on ours. once it's installed it stays in sight, so you can remove it
      const idle = p => state.pages !== "original" && (p.only === "original" || p.only === "chat" && localStorage.getItem("spaceten-chat-site") !== "1");
      const all = state.plugins.filter(p => p.installed || !idle(p)), mine = all.filter(p => p.installed), fresh = all.filter(p => p.update);
      if (pf === "updates" && !fresh.length) pf = "all";
      const shown = pf === "mine" ? mine : pf === "updates" ? fresh : all;
      const seg = el("div", { className: "seg", role: "group" }, [["all", w.fall, all.length], ["mine", w.fmine, mine.length], ["updates", w.fupd, fresh.length]].filter(x => x[0] !== "updates" || x[2]).map(([k, t, n]) => {
        const b = btn(t + " · " + n, () => {
          pf = k;
          draw();
        }, "");
        b.setAttribute("aria-pressed", String(pf === k));
        return b;
      }));
      const none = el("p", { className: "quiet", "data-k": "none" }, w.none2);
      const cards = shown.map(p => {
        const n = name(p.name), more = name(p.more), tags = p.tags?.[state.lang] ?? p.tags?.en ?? [];
        const acts = el("div", { className: "acts" });
        if (p.state === "wait") acts.append(el("small", { role: "status" }, w.wait));
        else if (!p.installed) acts.append(btn(w.install, () => st.say({ t: "plugin", id: p.id, on: true }), "btn"));
        else {
          const c = el("input", { type: "checkbox", checked: p.on, ariaLabel: n });
          c.onchange = () => st.say({ t: "plugin", id: p.id, on: c.checked });
          acts.append(c);
        }
        // opens right here, the rest of the page has nothing to do with it
        const long = more ? el("p", { className: "quiet", hidden: !opened.has(p.id) }, more) : null;
        const fold = more ? btn(opened.has(p.id) ? w.less : w.more, () => {
          const on = long.hidden;
          opened[on ? "add" : "delete"](p.id);
          long.hidden = !on;
          fold.textContent = on ? w.less : w.more;
          fold.ariaExpanded = String(on);
          if (on) rise(long);
        }, "b soft sm") : null;
        if (fold) fold.ariaExpanded = String(opened.has(p.id));
        const card = el("div", { className: "pl" + (p.on ? " on" : ""), "data-k": "pl:" + p.id },
          el("div", { className: "meta" },
            el("div", {}, el("b", { className: "n" }, n), el("span", { className: "v" }, "v" + (p.version ?? "1.0") + (p.author ? " · " + p.author : "") + (p.size ? " · " + Math.max(1, Math.round(p.size / 1024)) + " " + w.kb : ""))),
            el("div", {}, name(p.about)),
            long,
            p.installed && idle(p) && el("small", {}, p.only === "chat" ? w.onlychat : w.onlysite),
            p.state === "bad" && el("small", { role: "status" }, w.bad),
            el("div", { className: "chips" }, tags.map(t => el("span", { className: "chip" }, t)),
              fold,
              p.update && btn(w.update, () => st.say({ t: "plugin", id: p.id, on: true }), "b soft sm"),
              p.installed && btn(sure === p.id ? w.remove2 : w.remove, () => {
                if (sure !== p.id) {
                  sure = p.id;
                  return draw();
                }
                sure = "";
                st.say({ t: "plugin", id: p.id, do: "remove" });
              }, "b soft sm"))),
          acts);
        card.dataset.find = (n + " " + name(p.about) + " " + more + " " + tags.join(" ")).toLowerCase();
        return card;
      });
      const q = el("input", { type: "search", className: "txt", placeholder: w.findp, value: pq, spellcheck: false, ariaLabel: w.findp });
      // filter in place. the cards on screen can be older than this field or newer, so look them up
      const filter = (cards, none) => {
        const t = pq.trim().toLowerCase();
        let any = false;
        for (const c of cards) any = !(c.hidden = !!t && !c.dataset.find.includes(t)) || any;
        none.hidden = any || !cards.length;
      };
      q.oninput = () => {
        pq = q.value;
        filter([...set.querySelectorAll(".pl")], set.querySelector("[data-k=none]"));
      };
      filter(cards, none);
      return [tools([w.market2, " · ", btn(w.repo, () => away(LINKS.gh + "/tree/main/extras/plugins"), "lnk")], btn(w.check, () => st.say({ t: "plugin", do: "look" }))),
        el("div", { className: "bar", "data-k": "bar" }, q, seg), cards.length ? cards : el("p", { className: "quiet" }, w.none), none];
    },
    alerts(w) {
      const off = !state.notify, clock = key => {
        const i = el("input", { type: "time", className: "txt", value: time(state[key]), required: true, ariaLabel: w.hours2 });
        i.onchange = () => i.value && send(key, state[key] = i.value.split(":").reduce((h, m) => h * 60 + +m, 0));
        return i;
      };
      const blocked = state.notify && !state.allowed && el("div", { className: "row" }, btn(w.blocked, () => send("windows", true)));
      // "until 14:30" is not something you pick, it's what you picked
      const modes = [["off", w.off], state.quiet === "until" && ["until", w.until + " " + time(state.until)], ["hour", w.hour], ["morning", w.morning], ["hours", w.hours]].filter(Boolean);
      const sample = btn(w.tryBanner, () => st.showAlert({ group:"sample", tag:"preview", title:"SpaceTen", body:w.sample, sound:!state.hushed }), "b soft");
      return [el("h2", { className:"preview-title" }, w.g_toast, !off && state.banner && sample), blocked || null, check("notify", w.notify),
        check("banner", w.banner, w.banner2, state.banner, off),
        check("text", w.text, w.text2, state.text, off), check("sound", w.chime, "", state.sound, off),
        pick("quiet", w.quiet, w.quiet2, state.quiet, modes, v => v !== "until" && send("quiet", v)),
        state.quiet === "hours" && el("div", { className: "row", "data-k": "hours" }, label(w.hours, w.hours2), clock("from"), "—", clock("to")),
        st.site && [el("h2", {}, w.follow), el("small", {}, w.follow2), (() => {
          const list = st.following?.() ?? [];
          return list.length ? list.map(f => el("div", { className: "row", "data-k": "follow:" + f.id }, label("@" + f.name), btn(w.unfollow, () => {
            st.unfollow(f.id);
            draw();
          }))) : el("div", { className: "row" }, el("small", {}, w.nofollow));
        })()]];
    },
  };

  pages.keys = w => {
    const now = bound();
    const row = ([id]) => {
      const text = grab === id ? w.press : pretty(now[id]) || w.nokey;
      const b = btn(text, () => {
        grab = id;
        draw();
      }, grab === id ? "kb on" : "kb");
      const name = id.startsWith("account") ? w.account + " " + (Number(id.slice(7))+1) : w["k_" + id];
      b.ariaLabel = name + ": " + text;
      return el("div", { className: "row", "data-k": id }, label(name), b);
    };
    return [tools(w.keys2, btn(w.reset, () => send("keys", null))),
      el("h2", {}, w.ksite), HOT.filter(([id]) => GO[id]).map(row), el("h2", {}, w.kdo), HOT.filter(([id]) => !GO[id] && (!id.startsWith("account") || state.accounts?.[id.slice(7)])).map(row)];
  };

  // your theme for everyone: a prefilled issue on github with its colors. you look at it there and press the button yourself
  function share(t) {
    const code = JSON.stringify({ name: { ru: name(t.name), en: name(t.name) }, dark: dark(t.colors[0]), ...Object.fromEntries(KEYS.map((k, i) => [k, t.colors[i]])) }, null, 2);
    const q = new URLSearchParams({ title: "тема / theme: " + name(t.name), body: "```json\n" + code + "\n```" });
    away(LINKS.gh + "/issues/new?" + q);
  }

  const LINKS = { gh: "https://github.com/fucksynth/spaceten-web-desktop", tg: "https://t.me/fucksynths", donate: "https://new.donatepay.ru/donate/fucksynth", bug: "https://t.me/fucksynth" };
  // these open in your browser, the app hands anything outside the site over to windows
  const away = url => window.open(url, "_blank", "noopener");
  const pill = (text, url) => {
    const a = el("a", { className: "pill", href: url, target: "_blank", rel: "noopener" }, text);
    a.onclick = e => {
      e.preventDefault();
      away(url);
    };
    return a;
  };
  const lang = (title, about) => pick("lang", title, about, state.speak, [["", words().system], ["ru", "русский"], ["en", "english"]], v => send("lang", v));

  // ---- everything in one file: save it here, load it on another computer.
  // loading goes through the very same switches you click in settings, so the app checks every value as usual
  const PLAIN = ["pins", "notify", "banner", "text", "sound", "tray", "news", "fresh", "updates", "player", "tint", "mood", "slim", "friends", "volume", "sounds", "zoom", "pages", "field", "games", "own_games", "template", "from", "to"];
  const PLUG = "spaceten-plugin:", KIND = "spaceten web desktop";
  let cargo = null, cnote = "";
  const followed = async () => "spaceten-desktop:follow:" + await st.account?.();
  const stored = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  async function packUp() {
    const data = {};
    for (const k of Object.keys(localStorage)) {
      // who you are is found out again by itself, and it's different in another account
      if (k.startsWith(PLUG) && k !== PLUG + "mentions:me") data[k.slice(PLUG.length)] = stored(k);
    }
    const own = state.themes.filter(t => String(t.id).startsWith("my-"));
    return {
      kind: KIND, v: 1, made: new Date().toISOString(), app: state.version,
      settings: { ...Object.fromEntries(PLAIN.map(k => [k, state[k]])), lang: state.speak, sources: state.sources, keys: state.keys, quiet: state.quiet === "hours" ? "hours" : "off" },
      theme: state.theme, themes: own.map(t => ({ id: t.id, name: name(t.name), ...palette(t.colors) })),
      plugins: { on: state.plugins.filter(p => p.on).map(p => p.id), off: state.plugins.filter(p => p.installed && !p.on).map(p => p.id) },
      data, follow: stored(await followed()) || [], packs: await st.stickers?.pack().catch(() => []) ?? [], recent: stored("spaceten-sticker-recent") || [],
    };
  }
  // lists grow together, anything else comes from the file
  const join = (a, b) => {
    if (!Array.isArray(a) || !Array.isArray(b)) return b;
    const id = x => x && typeof x === "object" ? x.id ?? x.url ?? x.name ?? JSON.stringify(x) : JSON.stringify(x);
    const have = new Set(a.map(id));
    return [...a, ...b.filter(x => !have.has(id(x)))];
  };
  async function unpack(c) {
    const s = c.settings || {};
    for (const k of PLAIN) if (["boolean", "number", "string"].includes(typeof s[k])) send(k, s[k]);
    if (typeof s.lang === "string") send("lang", s.lang);
    send("quiet", s.quiet === "hours" ? "hours" : "off");
    if (Array.isArray(s.sources)) for (const k of ["spotify", "yandex", "apple", "players", "browsers"]) send("source." + k, s.sources.includes(k));
    for (const [id, key] of Object.entries(s.keys || {})) send("keys", { id, key });
    for (const t of (Array.isArray(c.themes) ? c.themes : []).slice(0, 50)) st.say({ t: "theme", do: "save", theme: t });
    if (typeof c.theme === "string") send("theme", c.theme);
    // only plugins from the market, and the app downloads them itself. the file has no code in it
    const known = new Set(state.plugins.map(p => p.id)), on = (c.plugins?.on || []).filter(id => known.has(id)), off = (c.plugins?.off || []).filter(id => known.has(id));
    for (const id of on) if (!state.plugins.find(p => p.id === id).on) st.say({ t: "plugin", id, on: true });
    for (const id of off) if (state.plugins.find(p => p.id === id).on) st.say({ t: "plugin", id, on: false });
    for (const [k, v] of Object.entries(c.data && typeof c.data === "object" ? c.data : {})) {
      if (v == null || !/^[\w%.-]{1,64}:/.test(k) || k === "mentions:me") continue;
      try { localStorage.setItem(PLUG + k, JSON.stringify(join(stored(PLUG + k), v))); } catch {}
    }
    const f = await followed();
    if (Array.isArray(c.follow)) localStorage.setItem(f, JSON.stringify(join(stored(f) || [], c.follow).slice(0, 30)));
    if (Array.isArray(c.packs) && c.packs.length) await st.stickers?.unpack(c.packs);
    if (Array.isArray(c.recent)) localStorage.setItem("spaceten-sticker-recent", JSON.stringify(join(stored("spaceten-sticker-recent") || [], c.recent).filter(u => typeof u === "string").slice(0, 24)));
    // plugins read their stuff when they start, so start them over. the downloads above need a moment
    setTimeout(() => location.reload(), on.length ? 2500 : 600);
  }
  function carry(w) {
    const out = btn(w.cout, async () => {
      cnote = w.cwait;
      draw();
      try {
        const blob = new Blob([JSON.stringify(await packUp())], { type: "application/json" }), href = URL.createObjectURL(blob), a = el("a", { href });
        a.download = "spaceten-" + new Date().toISOString().slice(0, 10) + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(href), 60000);
        cnote = "";
      } catch (e) { cnote = e?.message || String(e); }
      draw();
    });
    const load = btn(w.cin, () => {
      const f = el("input", { type: "file", accept: ".json,application/json" });
      f.onchange = async () => {
        try {
          const c = JSON.parse(await f.files[0].text());
          if (c?.kind !== KIND || c.v !== 1) throw 0;
          [cargo, cnote] = [c, ""];
        } catch { [cargo, cnote] = [null, w.cbad]; }
        draw();
      };
      f.click();
    });
    const rows = [el("h2", {}, w.g_carry), el("div", { className: "row", "data-k": "carry" }, label(w.carry, cnote || w.carry2), el("div", { className: "hint" }, out, load))];
    if (cargo) {
      const n = (k, x) => x ? w[k] + (x === true ? "" : " (" + x + ")") : "";
      const what = [n("c_set", !!cargo.settings), n("c_themes", cargo.themes?.length), n("c_plugins", (cargo.plugins?.on?.length || 0) + (cargo.plugins?.off?.length || 0)), n("c_data", !!Object.keys(cargo.data || {}).length), n("c_follow", cargo.follow?.length), n("c_packs", cargo.packs?.length)].filter(Boolean).join(", ");
      rows.push(el("div", { className: "row", "data-k": "cargo" }, label(w.cask.replace("{x}", what)), el("div", { className: "hint" },
        btn(w.cyes, () => { const c = cargo; [cargo, cnote] = [null, w.cdone]; draw(); unpack(c).catch(e => { cnote = e.message; draw(); }); }), btn(w.cno, () => { cargo = null; draw(); }))));
    }
    return rows;
  }

  function news(w) {
    // one button: look for a new version, or put the found one in place right away
    const up = state.update === "soon" || state.update === "has" ? btn(w.now, () => send("update", "now")) : btn(w.check, () => send("update", "check"));
    if (state.update === "checking") up.disabled = true;
    return [el("h2", {}, w.g_version + " " + state.version), el("div", { className: "row", "data-k": "update" }, label(w.updates, state.update ? w[state.update] : ""), up),
      check("updates", w.selfup, w.selfup2),
      state.notes && el("div", { className: "row" }, label(w.whatsnew), btn(w.show, () => hi("notes")))];
  }
  const about = w => [el("h2", {}, w.about), el("small", {}, w.about2),
    el("div", { className: "row" }, label(w.bug, "t.me/fucksynth"), btn(w.write, () => away(LINKS.bug))),
    el("div", { className: "row" }, el("div", { className: "hint" }, pill(w.gh, LINKS.gh), pill(w.tg, LINKS.tg), pill(w.donate, LINKS.donate))),
    st.site && [el("h2", {}, w.site), el("small", {}, w.site2), el("div", { className: "row" }, el("div", { className: "hint" }, btn(w.help, () => visit("/help")), btn(w.support, () => visit("/support"))))]];

  // the boxes are made by our account page and live here on their own: a redraw of the settings doesn't touch them
  let dressed = false;
  async function fill(home) {
    const R = st.rf, w = words();
    if (!R?.account) return;
    if (!dressed) {
      dressed = true;
      const s = new CSSStyleSheet();
      s.replaceSync(R.sheets());
      // ours last, so the switches and the rest look like everywhere else in here
      root.adoptedStyleSheets = [s, ...root.adoptedStyleSheets];
    }
    const wait = setTimeout(() => home.childElementCount || home.append(R.wait()), 250);
    const again = () => { home.replaceChildren(); fill(home); };
    const site = () => { visit("/settings"); if (R.takes("/settings")) R.original(); };
    let parts;
    try { parts = await R.account({ alive: () => home.isConnected, again, head() {} }, site); } catch (e) {
      parts = [el("section", { className: "box" }, el("div", { className: "row" }, label(e.status === 401 ? w.nologin : e.message), e.status === 401 ? btn(w.login, () => visit("/login")) : btn("↻", again)))];
    }
    clearTimeout(wait);
    if (home.isConnected) home.replaceChildren(...parts);
  }

  // ---- the hello window on the very first start, and "what's new" after an update. once each
  let modal = "", told = { hello: false, notes: false };
  let drawn = "";
  function hi(kind = modal) {
    if (!kind || !state) return;
    const w = words();
    // state comes in often (songs and such), don't rebuild the card and lose focus when nothing in it changed
    const sig = [kind, state.lang, state.speak, state.version, (state.notes ?? []).join("\n")].join("|");
    const same = modal === kind;
    if (same && sig === drawn) return;
    drawn = sig;
    modal = kind;
    const spot = [...hello.querySelectorAll("button,a,select")].indexOf(root.activeElement);
    const card = kind === "hello" ? [el("h1", {}, w.hi), el("p", {}, w.hi1), el("p", {}, w.hi2, " ", btn("t.me/fucksynth", () => away(LINKS.bug), "lnk"), " ", w.hi3),
      lang(w.hilang), el("div", { className: "links" }, pill(w.gh, LINKS.gh), pill(w.tg, LINKS.tg), pill(w.donate, LINKS.donate)), btn(w.go, () => bye(), "go")]
      : [el("h1", {}, w.newin.replace("{v}", state.version)), el("ul", {}, (state.notes ?? []).map(n => el("li", {}, n))), check("updates", w.selfup, w.selfup2), btn(w.cool, () => bye(), "go")];
    // already up (you switched the language in it)? new words go into the same card, it doesn't pop up again
    if (!same) hello.replaceChildren(el("div", { className: "card", role: "dialog", ariaModal: "true" }));
    hello.firstChild.replaceChildren(...card.flat(9).filter(Boolean));
    hello.firstChild.ariaLabel = card[0].textContent;
    put(hello, true);
    // tab stays in the card, not in the site or the settings behind it
    document.body.inert = set.inert = true;
    colors();
    const again = same && spot >= 0 && hello.querySelectorAll("button,a,select")[spot];
    (again || hello.querySelector(".go")).focus({ preventScroll: true });
  }
  function bye() {
    if (!modal) return;
    const was = modal;
    modal = "";
    drawn = "";
    put(hello, false);
    document.body.inert = open;
    set.inert = !open;
    if (open) set.focus({ preventScroll: true });
    if (was === "hello") {
      told.hello = true;
      st.say({ t: "hello" });
      // after an update the hello comes first, then what's new. a fresh install has nothing unseen
      if (state.unseen && state.notes && !told.notes) hi("notes");
      return;
    }
    if (state.unseen) {
      told.notes = true;
      st.say({ t: "seen" });
    }
  }
  function greet() {
    if (!st.site || modal || !hello || pd) return;
    if (state.hello && !told.hello) hi("hello");
    else if (state.unseen && state.notes && !told.notes) hi("notes");
  }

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
      return el("div", { className: "row", "data-k": "acc:" + a.id }, el("div", {}, a.on ? el("b", {}, a.name || w.nobody) : a.name || w.nobody, about && el("small", {}, about)), acts);
    });
    return [el("h2", {}, w.accounts), el("small", {}, w.accounts2), rows,
      el("div", { className: "row" }, el("div", { className: "hint" }, state.canAddAccount && btn(w.add, () => st.say({ t: "account", do: "add" })), st.site && list.some(a => a.on && a.name) && btn(w.logout, logout, "b soft")))];
  }

  // ---- profile design. studio sits on the right (the app puts it there) and this page is the preview: the site
  // draws your profile itself, we only slip it the draft, so what you see is what everyone gets after saving.
  // the page is also the remote: click something and studio opens that setting, words change right where they are
  const FIELDS = ["html_css_code", "about", "meet"];
  const INTERESTS = ["general", "music", "movies", "television", "books", "heroes"].map(k => "interests_" + k);
  const ALL = [...FIELDS, ...INTERESTS];
  let pd = null; // { me, saved, draft, studio: studio has unsaved work, closing }
  let request = null;
  const realFetch = window.fetch;
  const fake = (body = {}) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  // the site asks for your profile, it gets the draft instead. a pretend save hands the draft straight to the
  // site's cache, so the page redraws without asking the server anything
  window.fetch = function (u, o) {
    if (pd?.draft) {
      const url = new URL(u instanceof Request ? u.url : String(u), location.href), method = (o?.method ?? "GET").toUpperCase();
      if (method === "PATCH" && url.pathname === "/api/v1/me/profile" && typeof o?.body === "string" && o.body.includes("__spaceten_preview")) return Promise.resolve(fake({ id: pd.me.id, ...shown() }));
      if (method === "GET" && url.pathname === "/api/v1/people/" + pd.me.id) {
        return realFetch.apply(this, arguments).then(async r => {
          if (!r.ok || !pd?.draft) return r;
          return fake({ ...await r.json(), ...shown() });
        });
      }
    }
    return realFetch.apply(this, arguments);
  };
  // empty "about me" has nothing to click on, so while you edit it gets a dotted spot. only on the screen, never saved
  const SPOT = "<style>.blurbs .section :is(.blurb-content,.st-layout-text):empty{display:block;min-height:34px;margin:4px 0;outline:1px dashed rgba(128,128,128,.6)}</style>";
  // a code with no tags at all is plain css to our own page. one tag in it and the whole thing would turn into text
  const spot = code => code.trim() && !/<[a-z!/]/i.test(code) && st.rf?.takes(location.pathname) ? "\n" + SPOT.replace(/<\/?style>/g, "") : SPOT;
  const shown = () => pd.closing ? pd.draft : { ...pd.draft, html_css_code: pd.draft.html_css_code + spot(pd.draft.html_css_code) };
  // the site's own request helper: it's the one thing that knows how to make the page redraw itself
  async function helper() {
    if (request) return request;
    const src = [...document.scripts].map(s => s.src).find(s => /\/assets\/index-[\w-]+\.js$/.test(s));
    if (!src) return null;
    const m = await import(src);
    request = Object.values(m).find(f => typeof f === "function" && String(f).includes("X-SpaceTen-Request")) ?? null;
    return request;
  }
  // our own profile page asks for the draft here, see R.get in rf/base.js
  st.draft = () => pd && { ...pd.me, now: shown() };
  let soon = 0;
  function redraw() {
    clearTimeout(soon);
    soon = setTimeout(async () => {
      // without a draft the fetch hook lets this through, and the server would get a junk save
      if (!pd || pd.closing) return;
      if (st.rf?.takes(location.pathname)) {
        st.rf.again();
        if (ined && !ined.hidden) setTimeout(stick, 60);
        return;
      }
      const rq = await helper().catch(() => null);
      if (!pd || pd.closing) return;
      if (!rq) return say(words().pbroke);
      await rq("/me/profile", "PATCH", { __spaceten_preview: 1 }).catch(() => {});
      if (ined && !ined.hidden) setTimeout(stick, 60);
    }, 90);
  }
  const key = () => "spaceten-desktop-profile:" + pd.me.id;
  const only = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k] ?? ""]));
  const dirty = () => pd.studio || INTERESTS.some(k => pd.draft[k] !== pd.saved[k]);

  let starting = false;
  async function design() {
    // ctrl+e twice while we wait for the site would open it twice
    if (!st.site || pd || starting || !set) return;
    toggle(false);
    starting = true;
    let id, p;
    try {
      id = await st.account?.().catch(() => null);
      p = id && await st.get("/people/" + id).catch(() => null);
    } finally {
      starting = false;
    }
    if (pd) return;
    if (!id || !p?.username) return say(words().pnobody, [], 5000);
    const saved = only(p, ALL);
    pd = { me: { id, username: p.username }, saved, draft: { ...saved }, studio: false };
    if (location.pathname.toLowerCase() !== "/profile/" + p.username.toLowerCase()) window.__go("/profile/" + encodeURIComponent(p.username));
    document.documentElement.toggleAttribute("data-spaceten-canvas", true);
    // labels get edited right on the page, so they have to be the real ones, not our translation
    window.__sttr_set?.("en");
    if (st.rf?.takes(location.pathname)) st.rf.again();
    st.say({ t: "design-open", id, nick: p.username, now: only(saved, FIELDS) });
    say(words().phello, [], 7000);
  }
  function shut(force) {
    if (!pd || pd.closing) return;
    const w = words();
    if (!force && dirty()) return say(w.pleave, [[w.pclose, () => shut(true)], [w.pstay, () => say("")]]);
    close_ined(false);
    clearTimeout(soon);
    aim.hidden = true;
    say("");
    // the pretend save only works while a draft is around, so the last redraw uses one that matches the real thing
    const last = pd;
    last.draft = { ...last.saved };
    last.closing = true;
    document.documentElement.removeAttribute("data-spaceten-canvas");
    window.__sttr_set?.(state?.lang ?? "en");
    st.say({ t: "design-close" });
    helper().then(rq => rq?.("/me/profile", "PATCH", { __spaceten_preview: 1 })).catch(() => {}).finally(() => {
      if (pd === last) pd = null;
      if (st.rf?.takes(location.pathname)) st.rf.forget(), st.rf.again();
    });
  }
  // both hold on to their own pd: the editor can get closed while the site is still answering
  async function keep(f) {
    const p = pd, k0 = key(), w = words(), want = { ...p.draft, ...f };
    const what = Object.fromEntries(ALL.filter(k => want[k] !== p.saved[k]).map(k => [k, want[k]]));
    let ok = true, text = w.psaved;
    if (Object.keys(what).length) {
      try {
        // the way it was before we ever touched it, so "put it back" always has somewhere to go
        if (!localStorage.getItem(k0)) localStorage.setItem(k0, JSON.stringify({ was: p.saved, at: Date.now() }));
        const rq = await helper();
        if (!rq) throw new Error(w.pbroke);
        const r = await rq("/me/profile", "PATCH", what);
        Object.assign(p.saved, what);
        for (const k of ALL) if (typeof r?.[k] === "string") p.saved[k] = r[k];
      } catch (e) {
        ok = false;
        text = e.message || String(e);
      }
    } else text = w.pnothing;
    if (ok) {
      for (const k of INTERESTS) p.draft[k] = p.saved[k];
      p.studio = false;
    }
    st.say({ t: "design-saved", ok, text, now: only(p.saved, FIELDS) });
    redraw();
  }
  async function back() {
    const p = pd, k0 = key(), w = words();
    let old = null;
    try {
      old = JSON.parse(localStorage.getItem(k0) ?? "null");
    } catch {}
    if (!old?.was) return st.say({ t: "design-back", ok: false, text: w.pnoback, now: only(p.saved, FIELDS) });
    const what = Object.fromEntries(ALL.filter(k => k in old.was && old.was[k] !== p.saved[k]).map(k => [k, old.was[k]]));
    try {
      if (Object.keys(what).length) {
        const rq = await helper();
        if (!rq) throw new Error(w.pbroke);
        await rq("/me/profile", "PATCH", what);
      }
      Object.assign(p.saved, what);
      localStorage.removeItem(k0);
      p.draft = { ...p.saved };
      p.studio = false;
      st.say({ t: "design-back", ok: true, text: w.pbacked, now: only(p.saved, FIELDS) });
      redraw();
    } catch (e) {
      st.say({ t: "design-back", ok: false, text: e.message || String(e), now: only(p.saved, FIELDS) });
    }
  }
  // studio talking, through the app
  st.studio = m => {
    if (!pd || pd.closing) return;
    if (m.do === "draft") {
      Object.assign(pd.draft, m.same ? only(pd.saved, FIELDS) : { html_css_code: m.code ?? "", about: m.about ?? "", meet: m.meet ?? "" });
      pd.studio = m.dirty !== false;
      redraw();
    } else if (m.do === "inline") open_ined(m.key, m.text ?? "", m.one);
    else if (m.do === "save") keep({ html_css_code: m.code ?? "", about: m.about ?? "", meet: m.meet ?? "" });
    else if (m.do === "back") back();
    else if (m.do === "close") shut();
    else if (m.do === "broken") say(m.text);
  };
  st.design = design;
  // the page is a draft right now, nobody refreshes it under you
  st.editing = () => !!pd;

  // a line at the bottom of the page, sometimes with buttons
  let hush = 0;
  function say(text, acts = [], gone = 0) {
    clearTimeout(hush);
    pbar.hidden = !text;
    pbar.replaceChildren(el("span", {}, text), ...acts.map(([name, f]) => btn(name, f, "")));
    if (gone) hush = setTimeout(() => pbar.hidden = true, gone);
  }

  // what's under the mouse, and what a click on it does. the site's own classes, see spaceten-docs/frontend.md
  const LABELS = [["lb_contact", ".contact .heading"], ["lb_interests", ".interests-section .heading"], ["lb_links", ".table-section:not(.interests-section) .heading"],
    ["lb_blurbs", ".blurbs .heading"], ["lb_friends", ".friends:not(.st-profile-comments) .heading"], ["lb_comments", ".st-profile-comments .heading"],
    ["lb_about", ".blurbs .section:nth-child(1) .blurb-header"], ["lb_meet", ".blurbs .section:nth-child(2) .blurb-header"],
    ...["general", "music", "movies", "tv", "books", "heroes"].map((k, i) => ["lb_" + k, `.interests-table tr:nth-child(${i + 1}) .label-col`])];
  const BOX = ".blurbs,.friends,.contact,.table-section,.st-profile-box,.user-details-box,.blog-preview,.profile-bulletins,.st-profile-comments,.profile-info";
  const BG = ".st-profile-theme,.st-theme-boundary,.st-layout-boundary,.main-content,.st-profile-page,[data-profile-layout-root],[data-profile-layout-root]>body";
  function target(e) {
    const path = e.composedPath().filter(n => n instanceof Element);
    if (path.includes(host) || !path.some(n => n.matches(".st-profile-page,[data-profile-layout-root]"))) return null;
    const w = words();
    for (const n of path) {
      const m = [...n.classList].join(" ").match(/\bstw-(\d+)\b/);
      if (m) return { el: n.firstElementChild ?? n, name: w.aimw, pick: { widget: +m[1] } };
      const lb = LABELS.find(([, sel]) => n.matches(sel));
      if (lb) return { el: n, name: w.aiml, pick: { label: lb[0], now: n.textContent.trim().replace(/:$/, "") } };
      if (n.matches(".interests-table td.data-col")) {
        const row = [...n.closest("tbody, table").querySelectorAll("tr")].indexOf(n.closest("tr"));
        if (INTERESTS[row]) return { el: n, name: w.aimint, local: INTERESTS[row] };
      }
      if (n.matches(".blurbs .section :is(.blurb-content,.st-layout-text)")) {
        const slot = n.closest(".section") === n.closest(".blurbs").querySelectorAll(".section")[1] ? "meet" : "about";
        const empty = !n.textContent.trim() && !n.querySelector("img,iframe,video");
        return { el: n, name: empty ? w.aimwrite : w.aimadd, pick: empty ? { write: slot } : { add: slot } };
      }
      if (n.matches(".profile-pic,.st-profile-name")) return { el: n, name: w.aimava, pick: { area: "avatar" } };
      if (n.matches(BOX)) return { el: n, name: w.aimbox, pick: { area: "blocks" } };
      if (n.matches(BG)) return { el: n, name: w.aimbg, pick: { area: "bg" }, wide: true };
    }
    return null;
  }
  let hit = null, place = null;
  function point(t) {
    if (!t || t.wide) {
      aim.hidden = !t;
      if (t) {
        Object.assign(aim.style, { left: "8px", top: "30px", width: innerWidth - 16 + "px", height: innerHeight - 38 + "px" });
        aim.firstChild.textContent = t.name;
        aim.classList.add("under");
      }
      return;
    }
    const r = t.el.getBoundingClientRect();
    Object.assign(aim.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    aim.firstChild.textContent = t.name;
    aim.classList.toggle("under", r.top < 30);
    aim.hidden = false;
  }
  addEventListener("pointermove", e => {
    if (!pd || pd.closing || !ined.hidden) return;
    hit = target(e);
    point(hit);
  }, true);
  addEventListener("scroll", () => { if (pd && !aim.hidden) aim.hidden = true; }, true);
  // a click on the profile is ours while the editor is open, links included
  for (const k of ["click", "auxclick", "pointerdown", "mousedown", "pointerup", "mouseup", "dblclick"]) addEventListener(k, e => {
    if (!pd || pd.closing) return;
    const path = e.composedPath();
    if (path.includes(host)) return;
    if (!ined.hidden) {
      if (k === "pointerdown") close_ined(true);
      return;
    }
    const t = target(e);
    if (!t) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (k !== "click") return;
    place = t.el;
    if (t.local) open_ined(t.local, pd.draft[t.local] ?? "", false);
    else st.say({ t: "design-pick", ...t.pick });
  }, true);

  // writing right on the page. it floats next to what you're changing, and the page changes as you type
  let editing = null;
  function stick() {
    if (!place?.isConnected) return;
    const r = place.getBoundingClientRect(), wd = Math.max(280, Math.min(r.width, 460));
    const x = Math.max(8, Math.min(r.left, innerWidth - wd - 8));
    const h = ined.offsetHeight || 140;
    const y = r.bottom + 8 + h < innerHeight ? r.bottom + 8 : Math.max(8, r.top - h - 8);
    Object.assign(ined.style, { left: x + "px", top: y + "px", width: wd + "px" });
  }
  function open_ined(k, text, one) {
    const w = words();
    close_ined(true);
    const box = el(one ? "input" : "textarea", { value: text, spellcheck: true });
    const ed = editing = { key: k, was: text, box, wait: 0 };
    box.oninput = () => {
      clearTimeout(ed.wait);
      ed.wait = setTimeout(() => editing === ed && typed(k, box.value), 120);
    };
    box.onkeydown = e => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close_ined(false);
      } else if (e.key === "Enter" && (one || e.ctrlKey)) {
        e.preventDefault();
        close_ined(true);
      }
    };
    ined.replaceChildren(box, el("small", {}, one ? w.pkeys : w.pkeys2));
    ined.hidden = false;
    aim.hidden = true;
    stick();
    box.focus();
    // a label you usually write anew, a text you usually carry on
    one ? box.select() : box.setSelectionRange(box.value.length, box.value.length);
  }
  function typed(k, text) {
    if (!pd || pd.closing) return;
    if (INTERESTS.includes(k)) {
      pd.draft[k] = text;
      redraw();
    } else st.say({ t: "design-type", key: k, text });
  }
  // keep says if what you typed stays. esc takes it back
  function close_ined(keep) {
    if (!editing) return;
    const { key: k, was, box, wait } = editing;
    // a late keystroke would otherwise undo esc
    clearTimeout(wait);
    editing = null;
    typed(k, keep ? box.value : was);
    ined.hidden = true;
  }

  // Ctrl+K. The site searches people, clubs, apps and messages. Posts are filtered here.
  // Entries are filtered here, one page of each kind at a time.
  let asked = 0, picked = 0, shownQ = "", scope = "all";
  const scopes = () => state?.lang === "ru"
    ? { all:"всё", chats:"чаты", people:"люди", clubs:"клубы", apps:"игры и приложения", posts:"записи", drafts:"черновики", history:"история", tabs:"вкладки" }
    : { all:"all", chats:"chats", people:"people", clubs:"clubs", apps:"games and apps", posts:"posts", drafts:"drafts", history:"history", tabs:"tabs" };
  const msg = (ru,en) => state?.lang === "ru" ? ru : en;
  function choose(key) {
    scope = key;
    picked = 0;
    const field = look.querySelector("input");
    for (const b of look.querySelectorAll(".filters button")) b.ariaPressed = String(b.dataset.scope === key);
    field.focus();
    hunt(field.value.trim());
  }
  function seek(open = true, key = "all") {
    if (!look) return;
    if (!open) {
      asked++;
      if (!looking) return;
      looking = false;
      put(look,false);
      return recall();
    }
    if (modal) return;
    toggle(false);
    if (!looking) remember();
    looking = true;
    const w = words(), field = look.querySelector("input");
    look.setAttribute("aria-label",w.seek);
    field.placeholder = field.ariaLabel = w.seek;
    if (key !== "all") field.value = "";
    look.querySelector("footer").textContent = w.hint;
    look.querySelector(".filters").replaceChildren(...Object.entries(scopes()).map(([k,label]) => {
      const b = btn(label,()=>choose(k),"filter");
      b.dataset.scope = k;
      return b;
    }));
    put(look,true);
    choose(key);
    field.select();
  }
  function bit(text,q) {
    const at = text.toLowerCase().indexOf(q.toLowerCase());
    if (at < 0 || !q) return [text.slice(0,120)];
    const from = Math.max(0,at-40);
    return [(from ? "…" : "")+text.slice(from,at),el("mark",{},text.slice(at,at+q.length)),text.slice(at+q.length,at+q.length+90)];
  }
  function mark(scroll = true) {
    const all = [...look.querySelectorAll(".it")];
    picked = Math.max(0,Math.min(picked,all.length-1));
    all.forEach((b,n) => b.setAttribute("aria-selected",String(n===picked)));
    if (scroll) all[picked]?.scrollIntoView({block:"nearest"});
  }
  async function hunt(q) {
    const turn = ++asked, current = () => looking && turn === asked;
    const w = words(), res = look.querySelector(".res"), labels = scopes();
    const groups = {}, busy = new Set(), errors = new Set(), term = q.toLowerCase();
    const filter = row => !term || [row.name,row.text].some(s => s?.toLowerCase().includes(term));
    const local = ["drafts","history","tabs"].includes(scope);
    let any = scope === "all";
    if (q !== shownQ) picked = 0;
    shownQ = q;
    const row = (o,k) => {
      const b = btn([el("b",{},el("span",{},bit(o.name || "SpaceTen",q)),o.tag && el("em",{},o.tag)),
        o.text && el("small",{},bit(o.text.replace(/\s+/g," "),q))],async e => {
        if (e.ctrlKey && o.path && st.pages?.open(o.path,true)) return;
        seek(false);
        try {
          if (o.key) await st.resumeDraft(o);
          else if (k === "tabs") st.pages?.command("use",o.index);
          else if (o.path) window.__go(o.path);
        } catch (x) { st.rf?.toast(x.message,true); }
      },"it");
      b.dataset.result = k+"-"+(o.key || o.index || o.path)+"-"+(o.tag || "");
      return b;
    };
    const more = {};
    function nextPage(k) {
      if (!current() || busy.has(k) || !more[k]) return;
      if (any) {
        scope = k;
        any = false;
        for (const b of look.querySelectorAll(".filters button")) b.ariaPressed = String(b.dataset.scope === k);
      }
      const load = more[k];
      delete more[k];
      errors.delete(k);
      job(k,load);
      draw();
    }
    function draw() {
      if (!current()) return;
      const selected = res.querySelector('.it[aria-selected="true"]')?.dataset.result;
      const kids = [], keys = any ? ["people","clubs","apps","posts","chats"] : [scope];
      for (const k of keys) {
        const list = groups[k] || [];
        if (any && !list.length && !more[k] && !busy.has(k) && !errors.has(k)) continue;
        const h = el("h2",{},labels[k]);
        if (any && list.length > 3) h.append(btn(msg("все","all")+" ("+list.length+")",()=>choose(k),"extra"));
        if (k === "history" && list.length) h.append(btn(msg("очистить","clear"),()=>{ st.pages.clear(); hunt(q); },"extra"));
        kids.push(h,...(any ? list.slice(0,3) : list).map(o=>row(o,k)));
        if (busy.has(k)) kids.push(el("p",{ role:"status" },w.typing));
        if (errors.has(k)) kids.push(el("p",{},w.deaf));
        if (k === "posts" && !busy.has(k)) {
          kids.push(el("p",{},msg("поиск по заголовкам и началу записей в блогах, бюллетенях и на форуме","searching titles and previews in blogs, bulletins and the forum")));
        }
        if (more[k] && !busy.has(k)) kids.push(btn(msg("искать дальше","search more"),()=>nextPage(k),"extra"));
      }
      if (!busy.size && !errors.size && !keys.some(k => groups[k]?.length))
        kids.unshift(el("p",{role:"status"},local && !q ? msg("тут пока пусто","nothing here yet") : msg("ничего не нашлось","nothing found")));
      res.replaceChildren(...kids);
      if (selected) {
        const i = [...res.querySelectorAll(".it")].findIndex(b => b.dataset.result===selected);
        if (i>=0 && picked) picked=i;
      }
      mark(false);
    }
    res.scrollTop = 0;
    if (local) {
      if (scope === "history") groups.history = (st.pages?.history() || []).filter(filter);
      else if (scope === "tabs") groups.tabs = (st.pages?.list() || []).filter(filter);
      else {
        try {
          const id = (await st.rf.me())?.id;
          if (!current()) return;
          groups.drafts = id ? [...st.postDrafts(id), ...st.chatDrafts(id)].filter(filter) : [];
        } catch { errors.add("drafts"); }
      }
      draw();
      return;
    }
    if (q.length < 2) {
      res.replaceChildren(el("p",{},q ? w.short : msg("введи имя, название или слова из сообщения","enter a name, title or part of a message")));
      return;
    }
    const job = async (k,work) => {
      if (!(any || scope===k)) return;
      busy.add(k);
      try { await work(); } catch { errors.add(k); }
      finally { busy.delete(k); draw(); }
    };
    function directory(k, params, size, row) {
      let page = 0;
      const seen = new Set(), found = groups[k] = [];
      const load = async () => {
        const data = await st.rf.get("/"+k+"?"+new URLSearchParams({ ...params, page:++page }));
        const list = Array.isArray(data) ? data : data.items;
        const before = seen.size;
        for (const item of list.slice(0,size)) {
          const result = row(item);
          if (!seen.has(result.path)) found.push(result);
          seen.add(result.path);
        }
        const next = data.has_more ?? (list.length >= (k === "clubs" ? size+1 : size));
        if (seen.size > before && next && page < 1000) more[k] = load;
      };
      job(k,load);
    }
    directory("people",{view:"all",q:q.slice(0,80),limit:24},24,p=>({name:st.rf.name(p),text:"@"+p.username,path:st.rf.to(p)}));
    directory("clubs",{mine:false,category:"",q:q.slice(0,30)},20,c=>({name:c.name,text:c.description,path:"/club/"+encodeURIComponent(c.username)}));
    directory("apps",{q:q.slice(0,80)},undefined,a=>({name:a.name,text:a.description,path:"/apps/"+encodeURIComponent(a.id)}));
    let page = 0, kinds = ["blog","bulletin","forum"];
    groups.posts=[];
    const posts = async () => {
      const at = ++page, next = [];
      await Promise.all(kinds.map(async kind=>{
        try {
          const list = await st.rf.entries(kind)(at);
          if (!current()) return;
          if (list.length >= 20 && at < 1000) next.push(kind);
          for (const e of list.slice(0,20)) {
            const k = st.rf.KIND[kind], path = (e.club_username ? "/entry/" : k.path)+e.id;
            const o = {path, name:e.title || k.name(),tag:k.name(), text:String(e.preview || "").replace(/<[^>]*>/g," "), time:Date.parse(e.created_at)};
            if (filter(o) && !groups.posts.some(x=>x.path===path)) groups.posts.push(o);
          }
        } catch { errors.add("posts"); }
      }));
      kinds = next;
      groups.posts.sort((a,b)=>b.time-a.time);
      if (next.length) more.posts = posts;
    };
    job("posts",posts);
    job("chats",async()=>{
      const list = await st.rf.get("/chat/conversations",60000);
      if (!current()) return;
      const me = (await st.rf.me())?.id, hits = groups.chats = [];
      let n = 0;
      let end;
      const one = async () => {
        while (n < end && current()) {
          const c = list[n++];
          try {
            const d = await st.get("/chat/conversations/"+c.id+"/messages?"+new URLSearchParams({q}));
            const messages = (d.messages || []).filter(m=>!m.deleted_at && m.body).slice(-3);
            for (const m of messages) hits.push({name:c.display_name || c.username,text:(m.sender_id===me?w.you+" · ":"")+m.body,
              time:Date.parse(m.created_at), tag:new Date(m.created_at).toLocaleDateString(state?.lang),path:"/messenger/"+c.id});
            if (messages.length) { hits.sort((a,b)=>b.time-a.time); draw(); }
          } catch { errors.add("chats"); }
        }
      };
      const batch = async () => {
        end = Math.min(list.length,n+80);
        await Promise.all([one(),one(),one(),one()]);
        if (n < list.length) more.chats = batch;
      };
      await batch();
    });
    draw();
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
      if (c.every(x => hex.test(x))) return { name: String(name(v.name)), colors: c };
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
    tab = "colors";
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
      // our own pages look at the colors once a second, with a color picker in hand that's slow
      st.rf?.look?.();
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
  function filterSections() {
    const field = set.querySelector(".filter input");
    const q = field.value.trim().toLowerCase();
    const options = [...set.querySelectorAll(".tabs button")];
    for (const b of options) b.hidden = !b.textContent.toLowerCase().includes(q);
    const shown = options.filter(b => !b.hidden);
    set.querySelector(".empty-filter").hidden = !!shown.length;
    const active = shown.find(b => b.dataset.k === tab) || shown[0];
    for (const b of options) b.tabIndex = b === active ? 0 : -1;
  }
  let avatar = "";
  function showAvatar() {
    const badge = set?.querySelector(".identity b");
    if (!badge) return;
    if (!avatar) {
      badge.textContent = Array.from(set.querySelector(".identity strong").textContent)[0]?.toUpperCase() || "S";
    } else if (badge.firstElementChild?.src !== avatar) {
      const img = el("img", { alt: "", src: avatar });
      img.onerror = () => { if (badge.contains(img)) st.settingsAvatar(""); };
      badge.replaceChildren(img);
    }
  }
  st.settingsAvatar = png => {
    avatar = png ? "data:image/png;base64," + png : "";
    if (open) showAvatar();
  };
  function navigation(tabs) {
    const user = btn([el("b", { "aria-hidden": "true" }), el("span", {}, el("strong"), el("small"))], () => {
      field.value = "";
      selectSection("account");
      filterSections();
    }, "identity");
    const field = el("input", { type: "search", className: "txt", spellcheck: false, autocomplete: "off" });
    field.oninput = filterSections;
    field.onkeydown = e => {
      if (e.key === "Escape" && field.value) {
        e.preventDefault();
        e.stopPropagation();
        field.value = "";
        filterSections();
      } else if (e.key === "ArrowDown" || e.key === "Enter") {
        const first = tabs.querySelector("button:not([hidden])");
        if (!first) return;
        e.preventDefault();
        first.focus();
        if (e.key === "Enter") first.click();
      }
    };
    const filter = el("div", { className: "filter" });
    filter.innerHTML = '<svg aria-hidden="true" viewBox="0 0 20 20"><circle cx="8" cy="8" r="6"/><path d="M12.5 12.5L18 18"/></svg>';
    filter.append(field);
    return el("div", { className: "rail" }, user, filter, tabs, el("small", { className: "empty-filter", role: "status" }), el("footer", { role: "status" }));
  }

  function draw() {
    if (!state || !set) return;
    stale = false;
    const w = words(), busy = root.activeElement, inside = open && set.contains(busy);
    const tabs = el("div", { className: "tabs", role: "tablist" }, TABS.map(t => {
      const b = btn(sectionName(t), () => selectSection(t), "");
      b.prepend(sectionIcon(t));
      b.dataset.k = t;
      b.tabIndex = t === tab ? 0 : -1;
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(t === tab));
      return b;
    }));
    const ver = ["colors", "plugins"].includes(tab) ? state.github ? w.github : w.inside : "spaceten web desktop · " + state.version + (state.update && state.update !== "latest" ? " · " + w[state.update] : "");
    const body = el("div", { className: "body", role: "tabpanel", tabIndex: 0 }, boxed([pages[tab](w)]));
    body.dataset.tab = tab;
    const was = set.querySelector(".body");
    if (!was) {
      tabs.onkeydown = e => {
        const all = [...tabs.querySelectorAll("button:not([hidden])")], i = all.indexOf(root.activeElement), d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!d || i < 0 || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        const b = all[(i + d + all.length) % all.length];
        b.focus();
        b.click();
      };
      const x = btn("", () => toggle(false), "b icon");
      x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      const jump = el("select", { className: "jump txt" }, TABS.map(value => el("option", { value })));
      jump.onchange = () => selectSection(jump.value);
      tabs.setAttribute("aria-orientation", "vertical");
      set.replaceChildren(el("div", { className: "page" },
        navigation(tabs), el("div", { className: "top" }, el("div", { className: "name" }, el("div", {}, el("h1")), x), jump), body));
    } else {
      patch(set.querySelector(".tabs"), tabs.children);
      // a new tab comes in whole, the same one only changes where something changed.
      // the field you're in is left alone till you leave it, and so is a list that may be hanging open
      const hold = inside && (busy.matches("input.txt,textarea,input[type=range]") || (busy.matches("select") && busy !== settled));
      if (was.dataset.tab === tab) patch(was, body.children, hold ? busy : null);
      else {
        was.replaceWith(body);
        body.scrollTop = 0;
        if (!still.matches) body.animate([{ opacity: 0.65 }, { opacity: 1 }], { duration: 140, easing: "cubic-bezier(.22,1,.36,1)" });
      }
    }
    for (const h of set.querySelectorAll("[data-keep]:empty")) if (!h.dataset.on) { h.dataset.on = "1"; fill(h); }
    const top = set.querySelector(".name"), put1 = (n, t) => { if (n.textContent !== t) n.textContent = t; };
    const jump = set.querySelector(".jump");
    jump.ariaLabel = w.title;
    for (const opt of jump.options) put1(opt, sectionName(opt.value));
    if (jump.value !== tab) jump.value = tab;
    set.querySelector(".body").ariaLabel = sectionName(tab);
    const user = state.accounts?.find(a => a.on)?.name || "SpaceTen";
    put1(set.querySelector(".identity strong"), user);
    showAvatar();
    put1(set.querySelector(".identity small"), w.accounts);
    const field = set.querySelector(".filter input");
    field.placeholder = field.ariaLabel = w.sections;
    put1(set.querySelector(".empty-filter"), w.noSection);
    filterSections();
    put1(top.querySelector("h1"), sectionName(tab));
    put1(set.querySelector(".rail footer"), ver);
    top.querySelector("button").title = top.querySelector("button").ariaLabel = w.close;
    // whatever had the focus is gone? keep it in here, or esc has nowhere to land
    if (inside && !set.contains(root.activeElement)) set.focus({ preventScroll: true });
    set.setAttribute("aria-label", w.title);
  }

  function toggle(on = !open) {
    if (!set || (draft && on)) return;
    if (on && looking) seek(false);
    const was = open;
    if (on && !was) remember();
    open = on;
    put(set, on);
    // tab shouldn't wander off into the site behind. the hello card keeps it locked too
    document.body.inert = on || !!modal;
    set.inert = !on || !!modal;
    document.documentElement.toggleAttribute("data-spaceten-set", on);
    if (on) {
      st.say({ t: "panel" });
      if (!was && set.querySelector(".filter input")) set.querySelector(".filter input").value = "";
      draw();
      set.focus({ preventScroll: true });
    } else {
      [note, sure, grab] = ["", "", null];
      if (was) recall();
    }
    st.say({ t: "view", open: on });
  }

  // the app sends this every time something changes
  let seen = "";
  st.state = s => {
    if (!s.notify || !s.banner || s.hushed || (state?.text && !s.text)) st.dismissAlerts();
    state = s;
    if (!set) return;
    // the page reloaded while you were making a theme
    if (s.draft && !draft && !edit.childElementCount) return make({ id: s.draft.id, name: s.draft.name, colors: KEYS.map(k => s.draft[k]) });
    // the very same state again: nothing to redraw
    const sig = JSON.stringify(s);
    if (sig === seen) return;
    seen = sig;
    colors();
    if (open) draw();
    if (modal) hi();
    else greet();
  };
  st.open = () => toggle(true);
  st.notificationSettings = () => { selectSection("alerts"); toggle(true); };
  st.close = () => {
    if (looking) seek(false);
    toggle(false);
    if (pd && !pd.closing) shut(true);
  };
  st.toggle = () => toggle();

  st.clearSearch = () => {
    seek(false);
    if (!look) return;
    look.querySelector("input").value = "";
    look.querySelector(".res").replaceChildren();
    shownQ = "";
  };
  st.selectAccount = i => {
    const a = state?.accounts?.[i];
    if (a && !a.on) st.say({ t:"account", do:"use", id:a.id });
  };
  st.library = key => { if (st.site && look) seek(true,key); };
  st.find = () => {
    if (!st.site || !look) return;
    looking ? seek(false) : seek();
  };

  // innermost first: settings on top of the profile editor close before the editor does
  const esc = () => modal ? bye() : looking ? seek(false) : !ined.hidden ? close_ined(false) : open ? toggle(false) : pd && !pd.closing ? shut() : draft && done();

  function build() {
    host = document.createElement("spaceten-settings");
    root = host.attachShadow({ mode: "closed" });
    const s = new CSSStyleSheet();
    s.replaceSync(CSS);
    root.adoptedStyleSheets = [s];
    set = el("div", { id: "set", role: "dialog", "aria-modal": "true", hidden: true, tabIndex: -1 });
    st.settingsInset = pixels => set.style.setProperty("--offset", pixels / (2 * devicePixelRatio) + "px");
    edit = el("div", { id: "edit", role: "dialog", hidden: true });
    aim = el("div", { id: "aim", hidden: true }, el("b"));
    ined = el("div", { id: "ined", role: "dialog", hidden: true });
    pbar = el("div", { id: "pbar", role: "status", hidden: true });
    hello = el("div", { id: "hi", hidden: true });
    look = el("div", { id: "find", role: "dialog", hidden: true }, el("input", { type: "search", spellcheck: false }), el("div", { className: "res" }), el("footer"));
    look.querySelector("input").after(el("div",{className:"filters"}));
    alerts = el("div", { id:"alerts", role:"status", "aria-atomic":"false" });
    root.append(set, edit, look, aim, ined, pbar, hello, alerts);
    st.cover = () => open ? set : null;
    let backdrop = false;
    set.addEventListener("pointerdown", e => { backdrop = e.target === set && e.button === 0; });
    set.addEventListener("click", e => {
      if (e.target === set && backdrop) return toggle(false);
      const a = e.target.closest?.("a[href^='/']");
      if (!a || e.defaultPrevented) return;
      e.preventDefault();
      visit(a.getAttribute("href"));
    });
    const box = look.querySelector("input");
    let wait = 0;
    box.oninput = () => {
      clearTimeout(wait);
      const turn = ++asked;
      wait = setTimeout(() => looking && turn === asked && hunt(box.value.trim()), 300);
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
    // the root is closed, so from out here the path stops at the host: anything of ours counts as inside
    addEventListener("pointerdown", e => { if (looking && !e.composedPath().includes(host)) seek(false); }, true);
    document.documentElement.append(host);
    // from one field to another in the same row isn't leaving yet
    set.addEventListener("focusout", e => setTimeout(() => { if (stale && open && !e.target.closest("[data-k]")?.contains(root.activeElement)) draw(); }));
    // typing in here is none of the site's business
    for (const t of ["keydown", "keyup", "keypress"]) host.addEventListener(t, e => {
      if (e.key !== "Escape") return e.stopPropagation();
      if (t !== "keydown") return;
      esc();
      // our esc, the site shouldn't close its own stuff on it too
      e.stopPropagation();
    });
    if (state) st.state(state);
    st.say({ t: "panel" });
  }
  // the hotkeys plugin from before steps aside, these do the same and more
  Object.defineProperty(window, "__stkeys", { value: true });
  addEventListener("keydown", e => {
    // setting a combo: the next real key is it
    if (grab && (!open || tab !== "keys")) grab = null;
    if (grab) {
      if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const id = grab, w = words();
      if (e.key === "Escape") {
        grab = null;
        return draw();
      }
      if (e.key === "Backspace" || e.key === "Delete") {
        grab = null;
        send("keys", { id, key: "" });
        return draw();
      }
      // a plain letter would fire every time you type it
      if (!e.ctrlKey && !e.altKey && !/^F\d{1,2}$/.test(e.code)) {
        const b = set.querySelector(".kb.on");
        if (b) b.textContent = b.ariaLabel = w.needmod;
        return;
      }
      const c = combo(e);
      grab = null;
      // one combo, one job
      for (const [other, k] of Object.entries(bound())) if (other !== id && k === c) send("keys", { id: other, key: "" });
      send("keys", { id, key: c });
      return draw();
    }
    // a click on an empty spot takes the focus out of our box, esc still closes it
    if (e.key === "Escape" && (modal || looking || open) && !e.composedPath().includes(host)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return esc();
    }
    if (e.key === "Escape" && pd && !pd.closing && ined?.hidden && !open && !modal && !e.composedPath().includes(host)) return shut();
    if (e.ctrlKey && !e.altKey && !e.shiftKey && e.code === "KeyS" && pd && !pd.closing) {
      // holding it down would save over and over
      if (!e.repeat) st.say({ t: "design-save" });
    } else {
      const c = combo(e), id = Object.entries(bound()).find(([, k]) => k && k === c)?.[0];
      if (!id) return;
      // a held key fires again and again: the toggles would flicker and the links reload. back and forward may repeat
      if (e.repeat && id !== "back" && id !== "forward") {
        e.preventDefault();
        return e.stopImmediatePropagation();
      }
      // typing somewhere: alt+digits and alt+arrows belong to the text, not to a page you'd lose it on.
      // our own fields sit in a closed root, from out here the path starts at the host
      const p0 = e.composedPath()[0], at = p0 === host ? root.activeElement : p0;
      if ((GO[id] || id === "back" || id === "forward") && at instanceof Element && at.matches("textarea,input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit]),[contenteditable],[contenteditable] *")) return;
      if (GO[id]) {
        if (!st.site) return;
        visit(GO[id]);
      } else if (id === "settings") toggle();
      else if (id === "search" && st.site) st.find();
      else if (tabAction[id] && st.pages && !e.isComposing && !pd) st.pages.command(tabAction[id]);
      else if ((id === "history" || id === "drafts") && st.site && !pd) st.library(id);
      else if (id.startsWith("account") && !pd && state?.accounts?.[id.slice(7)]) st.selectAccount(+id.slice(7));
      else if (id === "design" && st.site) pd && !pd.closing ? shut() : design();
      else if (id === "back" || id === "forward") window.__nav ? __nav(id === "back" ? -1 : 1) : history.go(id === "back" ? -1 : 1);
      else if (id === "reload") window.__nav ? __nav(0) : location.reload();
      else return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", build) : build();
})();
