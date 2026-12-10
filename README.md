# spaceten web desktop

<img src="docs/icon.png" width="96" align="right" alt="spaceten web desktop icon">

[ english | [русский](README-RU.md) ]

[spaceten](https://144.31.192.138/) in its own window. close it and it keeps living in
the tray, sending notifications straight to windows. no more pinned tab.

![spaceten web desktop window with the panel on the left](docs/screen-en.png)

## how to get it

grab `spaceten-web-desktop.exe` from
[releases](https://github.com/fucksynth/spaceten-web-desktop/releases) and run it.
nothing to install.

needs windows 10 or newer. the window runs on webview2, almost everyone has it
already. if you don't, the app tells you where to get it.

sign in once, same as on the site, and it remembers you.

## what it does

- **notifications**: messages with the name, text and avatar, friend requests,
  relationships, likes, comments, replies, mentions. click one and it opens the
  right place
- **answer right in the notification**: type, hit send, done. no need to open anything
- muted chats stay quiet. read it on your phone and it's gone here too
- **tray**: the x hides the window, music and connection stay on. got something new?
  the taskbar button shows how many
- **search**: `ctrl` + `k` looks through all your chats at once, and people too
- **a few accounts**: up to four, each with its own login and its own notifications.
  hop between them with the button next to the settings
- **profile design**: `ctrl` + `e` turns your profile into a canvas with spaceten studio on the
  right: themes, widgets, players, colors, fonts, even the bulletins box. click a label or a text on the page and change it
  right there, click a widget and its settings open, click the background and you get the background.
  nothing goes up until you hit save, and "put it back" brings back what was there before
- **panel on the left** instead of the site's top bar: pages, counters, who wrote, your
  profile, back, forward and reload. in a narrow window it shrinks to icons, or keep it that way
- **pages that don't flicker**: the old page stays up while the new one loads, then they swap smoothly.
  back and forward also sit on `alt` + arrows and the side buttons of your mouse
- **new stuff comes in by itself**: new posts and comments show up on the open page without a reload,
  your scroll and whatever you're typing stay put. you can turn it off in the settings
- **player** at the bottom of the panel: shows what's playing on your pc, with back,
  pause, next and seek. panel's slim? point at the cover and it slides out. don't need
  it? turn it off
- **song in your mood**: the track shows up in your profile and changes when the song
  does. pause or quit and your old mood comes back. off until you turn it on
- **settings**: the button in the panel or `ctrl` + `,`. language of the app and the site, volume, zoom,
  autostart, do not disturb for an hour, until morning or on schedule
- **themes**: 12 ready-made, or make your own right in the app and send friends the
  code. profiles with their own style stay the way their owners made them
- **plugin market**: what each one does, who made it, version and size, search. install, turn off
  and remove in one click, updates come in by themselves. inside: full width, big pictures, hotkeys,
  drafts, clean links, dense chat, big text, no animations, no music autoplay, no letter counters, notes on people,
  hide people, videos and music from links, keep your scroll, back to top, fold long stuff, warm screen at night
- **the site in your language**: menus, buttons and labels follow the app's language. people's posts
  and messages stay as they wrote them
- **what's new**: after an update a small window tells you what changed
- **updates itself**. like, really itself: sees a new version, downloads it, checks it,
  restarts on the same page. it waits if you're typing or there's music on
- no internet or the site is down? it waits and opens by itself

## password and data

- you sign in on the site's own page. the app never sees or keeps your password
- your login token is encrypted on disk, and windows ties the key to your account.
  copying the folder to another pc won't log anyone in. it won't save you from a virus
  on your own pc though, same as any browser
- the app doesn't like or mark anything as read. it only writes when you tell it to: an
  answer you typed into a notification, and your mood if you turned that on
- search asks the site, nothing from your chats gets saved on disk
- what's playing comes from windows itself, no logging into spotify or anything
- everything lives in `%LOCALAPPDATA%\spaceten-web-desktop`. to wipe it, turn off
  autostart, quit, delete that folder and the exe

## make your own plugin or theme

it all lives in [extras](extras). the app takes stuff from there and nowhere else: a
plugin can see your account, so no third party lists. got something? send a pull
request.

a theme is eight colors in `extras/themes/name.json`, the app repaints the rest. a
plugin is plain js in `extras/plugins/name.js`:

```js
// @name ru: красные ссылки
// @name en: red links
// @about ru: ну просто красные
// @about en: they're just red
// @more ru: подробное описание для маркета, можно в несколько строк
// @more en: a longer story for the market, can take a few lines
// @tags ru: вид
// @tags en: look
// @author: your nick
// @version: 1.0
spaceten.css(`a { color: red !important; }`);
spaceten.each("a", a => { a.title = a.href; });
```

| what | why |
| --- | --- |
| `spaceten.css(text)` | add styles |
| `spaceten.each(selector, f)` | do something to every element, including ones that show up later |
| `spaceten.on(target, event, f)` | listen to an event |
| `spaceten.go(path)` | open a page without reloading |
| `spaceten.store.get / set` | remember something |
| `spaceten.undo(f)` | clean up when the plugin gets turned off |

everything you add through `spaceten` goes away by itself when it's turned off. run
`python tools/pack.py` at the end, it builds the list.

## build it yourself

```
cargo build --release
```

this is not an official spaceten app. one person makes it, so bugs happen: found one? write to
[t.me/fucksynth](https://t.me/fucksynth).

news about the app: [t.me/fucksynths](https://t.me/fucksynths). want to say thanks:
[donatepay](https://new.donatepay.ru/donate/fucksynth).

for profile themes there's [spaceten studio](https://github.com/fucksynth/spaceten-studio).

license: [mit](LICENSE)
