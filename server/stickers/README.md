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
| `DELETE /v1/packs/{id}` + `X-Key` | the uploader takes the pack down |
| `POST /v1/media` `{media, pack, n}` | this spaceten picture is sticker `n` of `pack` |
| `POST /v1/lookup` `{ids: [...]}` | which of these pictures are stickers |
| `GET /p/{id}` | a small page for a shared link |

## run it

```
STICKERS_ADDR=0.0.0.0:80 STICKERS_DATA=/data cargo run --release
```

plain http, the host in front (amvera, cloudflare) does https. everything lives in files under `STICKERS_DATA`, no database. new packs stop at ~4.5 gb, old ones keep working.

on amvera: a docker project, push this folder, `amvera.yml` is already here (port 80, `/data` kept between deploys).
