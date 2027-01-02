# spaceten web desktop

<img src="docs/icon.png" width="96" align="right" alt="spaceten web desktop icon">

[ english | [русский](README-RU.md) ]

[spaceten](https://144.31.192.138/) in its own window. close it and it keeps living in the tray,
sending notifications straight to windows. no more pinned tab. 1.0.0 is the first stable one.

![a blog feed with the panel on the left](docs/screen-en.png)

| | |
| --- | --- |
| ![a profile with its own theme](docs/profile-en.png) | ![app themes](docs/themes-en.png) |
| ![the plugin market](docs/market-en.png) | ![your own hotkeys](docs/keys-en.png) |

## how to get it

grab `spaceten-web-desktop.exe` from
[releases](https://github.com/fucksynth/spaceten-web-desktop/releases) and run it. nothing to install.

needs windows 10 or newer. the window runs on webview2, almost everyone has it already. if you
don't, the app tells you where to get it.

sign in once, same as on the site, and it remembers you. on the first start a small window says hi
and lets you pick the language.

### is it safe?

it's unofficial, and an exe without a paid signature that updates itself sometimes gets a guess like `Wacatac.B!ml` from
windows defender. don't take my word for it: all the code is here, github builds the exe itself, and from
1.1.6 on every one carries github's mark saying which commit it was made from. with the
[github cli](https://cli.github.com):

```
gh attestation verify spaceten-web-desktop.exe --repo fucksynth/spaceten-web-desktop
```

starting with windows is off until you turn it on.

## reforged ui

since 1.1.0 it's almost only the api that's left from spaceten, the pages are ours: home,
blogs, bulletins, the forum, layouts, posts with comments, people, friends and requests, activity,
profiles, clubs, games and apps, editors, the account and reports.

- **window style**: settings → looks. reforged gives you our pages, spaceten original gives you
  the site's, icq classic gives you ours with smaller panels and raised buttons. the icons on the
  left change too
- pick your colors in themes. each style remembers its own. chat has its own switch at the top
  of the conversation
- **profiles get old themes**: a themed profile is put together the way the site does it, the same
  blocks, tables, classes and sizes, so there's nothing to rewrite. every profile
  has `reforged` / `original` on top, so you can see how the site itself shows it
- **a theme stays in its profile**: it repaints everything inside and nothing outside. people's code
  is taken apart and put together again from a short list of safe things, scripts never get in
- **colors come from your app theme**, nothing extra to set up
- **only what changed moves**: tabs, menus and comments are smooth, the page as a whole doesn't blink.
  if animations are off in windows, they're off here too
- login, signup, two-factor, help and the moderators' pages still open the site's own

how it's built: `web/rf/`. `base.js` is addresses, requests and the small parts, `clean.js` cleans
people's html and css, `classic.js` is a themed profile the site's way, the other files are the pages.

## what it does

### notifications
- **activity**: click the bell next to search. drag the little window around, resize it or fold it
  up. it stays put when you go to another page
- messages with the name, text and avatar, friend requests, relationships, likes, comments,
  replies, mentions. click one and it opens the right place
- **banners in the top right** stay for six seconds. hover to keep reading.
  try them out or turn them off in settings → notifications
- reading one chat? you still hear from the others. minimize the window and windows takes over
- **reply from a windows notification** — type, hit send, done
- muted chats stay quiet. read it on your phone and it's gone here too
- **the activity badge goes out as soon as you open activity**, and only lights up again for
  stuff that came after. the ones you haven't opened yet stand out on the page
- do not disturb for an hour, until morning or on schedule
- **friends online**: a row of faces above the player, click one for their profile. off in settings
- **follow someone**: "follow posts" in the … menu on their profile, and their new blog entries, bulletins
  and forum topics come as notifications. the list is in settings → notifications

### the window
- **tray**: the x hides the window, music and connection stay on. the taskbar button shows how
  many new things you've got
- **panel on the left** instead of the site's top bar: pages, counters, who wrote and your profile.
  in a narrow window it shrinks to icons, or keep it that way. drag a section onto another
  to move it. open "more" to reach the rest
- settings → looks → **above "more"**: pick four sections and put them in any order. the rest
  are under "more"
- **mini profile**: hover over a name or picture that links to a profile. you can send a message
  or add them as a friend right there
- **up top**: back, forward, reload and search. the icon in the window, tray and taskbar changes
  color with your theme
- **tabs**. click the plus up top, middle-click a link or hold `ctrl` and click it.
  middle-click a tab to close it. open “…” for the ones that don't fit. each tab has its own
  back and forward buttons. up to 24 per account. reloading brings back the sections without their history
- **pages that don't flicker**: the old page stays up while the new one loads, then they swap
- **new stuff comes in by itself**: new posts and comments show up on the open page without a
  reload, your scroll and whatever you're typing stay put
- **pictures**. open a photo in a post or message. use the arrow keys to flip through photos,
  the wheel to zoom and the mouse to drag. `ctrl` + `c` copies the picture, `esc` closes it
- **quick reply**: "reply" and "add comment" on profiles, blogs, bulletins and layouts, and "post
  forum reply", open a box right there, no separate page. up to 4 pictures in a comment: button,
  paste or drop. `enter` sends, `shift` + `enter` is a new line
- **pictures in blog posts without code**: "insert picture" in the blog editor puts the photo right
  into the text, paste and drop work too
- **search**. `ctrl` + `k` finds people, clubs, games, apps, messages and posts. it checks titles and previews
  in blogs, bulletins and the forum, one page from each and up to 80 chats at a time.
  click “search more” to keep going
- **drafts**. `ctrl` + `shift` + `d` shows unfinished posts, comments and messages for this account.
  click a draft to pick up where you left off. you'll need to attach files again
- **history**. `ctrl` + `h` shows up to 80 recent pages. chats, search and settings stay out.
  “clear” removes the whole list
- **games and apps**. open “more” → “games and apps” or press `alt` + `g`.
  pick a game and click “launch”. it opens in its own window, so your tabs stay put and the music
  keeps playing. sign in with spaceten in a small window over the game. closing it leaves the game open.
  click “launch” again to return to the same game. you can disconnect an app from your account on its page
- **clubs**: more → clubs. find one by name or category, join and write a post.
  “my clubs” lists the ones you've joined. in your own club you can edit the description,
  approve requests and pick editors. to change privacy or renew the invite link,
  go to “edit club” → “all settings on the site”
- hover over a club link or open “…” in the club and click “pin to sidebar”. up to 6 clubs
  per account. while the window is active, it checks the last 20 posts every couple of minutes.
  open the club feed to clear the count. if the club closes, you can still unpin it from “…”
  in the club directory
- **up to 10 accounts**: each with its own login and its own notifications. hop between them with
  the button next to the settings
- **the site in your language**: menus, buttons and labels follow the app's language. people's
  posts and messages stay as they wrote them
- no internet or the site is down? it waits and opens by itself

### chats
- **our own chat** instead of the site's: conversations on the left, your messages on the right and
  theirs on the left, messages in a row stick together, buttons show up when you point at one.
  everything moves smoothly. a name or a face opens the profile, and half typed messages wait in their
  own chat even after a restart. the site's chat is one click away in the header
- reply from the menu or with a double click, reactions, edit (`↑` in an empty box edits your last
  one), delete for you or for both, pin, pictures by button, paste or drop, "typing…"
- search inside a conversation: the magnifier in the header or `ctrl` + `f`. the … menu next to it, or a
  right click in the list, mutes it, pins it, clears it for you or deletes it for both
- **stickers**: a button next to the paperclip opens your packs. make a pack from pictures or a whole
  folder, or hit "to stickers" on any picture in a chat. one click sends, the same sticker goes up only
  once. people without the app see a small picture
- **shared packs**: "share" gives you a link, anyone can add the pack with it. click a sticker in a chat and
  the whole pack opens. the pack server never learns what pictures are in your chats: we ask it with
  four letters of a hash and find the match at home

### hotkeys
all of them live in settings → hotkeys, click one and press your own. backspace turns it off.

| what | out of the box |
| --- | --- |
| home, messages, activity, people, blog, bulletins, forum, layouts, favorites | `alt` + `1` … `9` |
| clubs | `alt` + `0` |
| games and apps | `alt` + `g` |
| search | `ctrl` + `k` |
| open / close a tab | `ctrl` + `t` / `ctrl` + `w` |
| reopen a closed tab | `ctrl` + `shift` + `t` |
| next / previous tab | `ctrl` + `tab` / `ctrl` + `shift` + `tab` |
| history / drafts | `ctrl` + `h` / `ctrl` + `shift` + `d` |
| accounts 1 to 10 | `ctrl` + `alt` + `1` … `0` |
| settings | `ctrl` + `,` |
| profile design | `ctrl` + `e` |
| back / forward | `alt` + `←` / `→`, and the side buttons of your mouse |
| reload the page | off, set your own |

### your profile
- **the account is in settings too**: who sees what, the site's notifications, name, email, password
  and where you're logged in
- `ctrl` + `e` turns your profile into a canvas with spaceten studio on the right: themes,
  widgets, players, colors, fonts, even the bulletins box. click a label or a text on the page and
  change it right there, click a widget and its settings open. nothing goes up until you hit save
- **song and game in your status**: the track you're playing, or the game you're in, shows up
  under your name in chats and next to your avatar. games are spotted like discord does, from a list
  of popular ones, and you can add your own `.exe`. a game wins over a song. pick status or mood,
  pause or quit and your old text comes back. off until you turn it on

### music
- right-click the tray icon to pause, go back a track or skip to the next one
- **player** at the bottom of the panel: shows what's playing on your pc, with back, pause, next
  and seek. panel's slim? point at the cover and it slides out

### themes and plugins
- **themes**: 20 ready-made, with their authors, more come from this repo, or make your own right in the app and send friends the code.
  profiles with their own style stay the way their owners made them
- **plugin market**: what each one does, who made it, version and size, search. install, turn off
  and remove in one click, updates come in by themselves straight from this repo. 22 right now:
  full width, clean links, dense chat, big text, no animations, no music autoplay, notes on people,
  hide people, videos and music from links, back to top, fold long stuff, warm screen at night,
  bookmarks, mention highlight, quick phrases, blurred pictures and double tap to like. five more are
  for the site's own pages and chat, reforged has that built in and doesn't offer them: keep your
  scroll, exact time, lite pages, drafts and short times in chat

### everything in one file
- settings → general → "save": settings, your themes, plugins, notes, bookmarks and stickers in one
  file. "load" it on another computer and it's all there. your login never goes in

### updates
- **updates itself**. sees a new version, downloads it, checks it, restarts on the same page. it
  waits if you're typing or there's music on. don't want that? settings → about → "update by
  itself", or right in the "what's new" window
- **what's new**: after an update a small window tells you what changed. closed it? go to
  settings → about → "what's new in this version" → "show"

## password and data

- you sign in on the site's own page. the app never sees or keeps your password
- your login token is encrypted on disk, and windows ties the key to your account. copying the
  folder to another pc won't log anyone in. it won't save you from a virus on your own pc though,
  same as any browser
- the app doesn't like or mark anything as read. it only writes when you tell it to: an answer you
  typed into a notification or under a comment, and your mood if you turned that on
- the activity badge remembers when you last looked on your pc, the site isn't told anything
- message search asks the site and doesn't save results to disk. drafts and pinned clubs
  stay on your pc. page history lasts until you reload or log out
- what's playing comes from windows itself, no logging into spotify or anything
- everything lives in `%LOCALAPPDATA%\spaceten-web-desktop`. to wipe it, turn off autostart, quit,
  delete that folder and the exe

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

only for the site's own pages? add `// @for: original`, only for its chat: `// @for: chat`. then reforged
doesn't offer it.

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
