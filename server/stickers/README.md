# spaceten stickers

shared sticker packs for spaceten web desktop. a tiny server: packs go up once and get a short id, whoever has the id can see them, there's no public list. when a sticker is sent in a chat, the app tells the server which spaceten picture it became, so the other side can see it's a sticker and open the whole pack.

общие наборы стикеров для spaceten web desktop. маленький сервер: набор загружается один раз и получает короткий id, видит его тот, у кого есть ссылка, общего каталога нет.

## api

| | |
| --- | --- |
| `POST /v1/packs` `{name, stickers: [base64]}` | new pack, up to 120 stickers, gives `{id, key}` |
| `POST /v1/packs/{id}/add` + `X-Key` `{stickers: [base64]}` | more stickers for your pack. big packs go up in parts, amvera cuts requests past ~10 mb |
| `GET /v1/packs/{id}` | `{id, name, count}` |
| `GET /v1/packs/{id}/{n}.webp` | one sticker, 256 px at most |
| `DELETE /v1/packs/{id}` + `X-Key` | the uploader takes the pack down, the owner of the server can too |
| `GET /v2/packs/{id}/all?from=n` | the whole pack in one answer: 4 bytes of length (little end first), webp, again. `X-Count` is how many there are |
| `POST /v2/media` `{h, pack, n}` | the picture with this hash is sticker `n` of `pack`. `h` is the first 32 hex letters of sha256 of the picture's id |
| `POST /v2/lookup` `{p: ["a1b2", ...]}` | first 4 letters of hashes, gives back every sticker that starts like that: `{hash: {pack, n, name}}` |
| `GET /v2/admin/packs` + `X-Key` | what's on the server, for its owner |
| `GET /p/{id}` | a small page for a shared link |

the old `/v1/media` and `/v1/lookup` with real ids still work for apps before 1.0.7.

## what it knows

nothing about your chats. it never gets a picture, and the app doesn't send ids either: a question is 4 letters of a hash, the answer is every sticker that starts like that, and the app finds its own at home. an ordinary photo can't be told from any other. ids from the old version are turned into hashes on the first start.

## run it

```
STICKERS_ADDR=0.0.0.0:80 STICKERS_DATA=/data cargo run --release
```

plain http, the host in front (amvera, cloudflare) does https. everything lives in files under `STICKERS_DATA`, no database, the index of sent stickers is in memory and in `seen.log`. `STICKERS_ADMIN` (16+ letters) is the owner's key: with it you can see the list of packs and take any of them down. new packs stop at ~4.5 gb, old ones keep working.

on amvera: a docker project, push this folder, `amvera.yml` is already here (port 80, `/data` kept between deploys).
