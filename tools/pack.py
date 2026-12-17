"""packs extras/ into extras/index.json. run it after you touch a theme or a plugin, the app reads the index first"""
import hashlib, json, pathlib, re, sys, time

root = pathlib.Path(__file__).resolve().parent.parent / "extras"
themes, plugins = [], []
# same rules as the app (good() in src/extras.rs). one bad entry and it throws the whole list away
good_id = re.compile(r"[A-Za-z0-9-]{1,64}")
colors = ["bg", "card", "raised", "line", "text", "muted", "accent", "link"]
# windows turns these into devices even with .js on the end, the app refuses such a plugin (file_ok)
devices = re.compile(r"con|prn|aux|nul|com[0-9]|lpt[0-9]", re.I)


def named(v):
    # a plain string or {"ru": .., "en": ..} with strings inside, and not empty. en is the fallback, without it
    # the theme has no name at all in english
    if isinstance(v, dict):
        return "en" in v and all(isinstance(x, str) and x.strip() for x in v.values())
    return isinstance(v, str) and bool(v.strip())


for p in root.glob("themes/*.json"):
    try:
        t = json.loads(p.read_text("utf-8"))
    except ValueError as e:
        sys.exit(f"{p.name}: broken json, {e}")
    if not isinstance(t, dict):
        sys.exit(f"{p.name} should be an object, {{...}}")
    if not good_id.fullmatch(p.stem) or p.stem == "day" or p.stem.startswith("my-"):
        sys.exit(f"{p.name}: a theme name can only have letters, digits and dashes, and not be day or my-*")
    if any(not isinstance(t.get(c), str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", t[c]) for c in colors) or not named(t.get("name")):
        sys.exit(f"{p.name} needs a name (one text, or ru and en) and all of {', '.join(colors)} as #rrggbb")
    if not isinstance(t.get("dark", False), bool) or not isinstance(t.get("author", ""), str):
        sys.exit(f"{p.name}: dark is true or false, author is plain text")
    order = t.pop("order", 99)
    if isinstance(order, bool) or not isinstance(order, (int, float)):
        sys.exit(f"{p.name}: order is a number")
    # the file name is the id. an "id" inside would win over it and could sneak in day or my-*
    t.pop("id", None)
    themes.append((order, {"id": p.stem, **t}))

for p in root.glob("plugins/*.js"):
    if not good_id.fullmatch(p.stem) or devices.fullmatch(p.stem):
        sys.exit(f"{p.name}: a plugin name can only have letters, digits and dashes, and not be con, nul, com1 and friends")
    code = p.read_bytes()
    if b"\r" in code:
        sys.exit(f"{p.name} has windows line endings, the hash won't match on github")
    try:
        text = code.decode("utf-8")
    except UnicodeDecodeError:
        sys.exit(f"{p.name} isn't utf-8")
    tags = {}
    for k, lang, v in re.findall(r"^// @(name|about|more|tags) (ru|en): (.+)$", text, re.M):
        v = v.strip()
        if not v and k != "more":
            sys.exit(f"{p.name}: @{k} {lang} is empty")
        if k == "more":
            # a long description can take several lines, they just add up
            tags.setdefault(k, {})[lang] = (tags.get(k, {}).get(lang, "") + " " + v).strip()
        else:
            tags.setdefault(k, {})[lang] = [t.strip() for t in v.split(",") if t.strip()] if k == "tags" else v
    if {"ru", "en"} - tags.get("name", {}).keys() or {"ru", "en"} - tags.get("about", {}).keys():
        sys.exit(f"{p.name} needs @name and @about in both ru and en")
    one = dict(re.findall(r"^// @(author|version|for): (.+)$", text, re.M))
    if not re.fullmatch(r"[0-9]+\.[0-9]+(\.[0-9]+)?", one.get("version", "").strip()) or not one.get("author", "").strip():
        sys.exit(f"{p.name} needs @author and a @version like 1.0")
    # only the site's own pages or its own chat have a use for it, so the new pages don't offer it
    only = one.get("for", "").strip()
    if only not in ("", "original", "chat"):
        sys.exit(f"{p.name}: @for is original or chat")
    plugins.append({"id": p.stem, **tags, **({"for": only} if only else {}), "author": one["author"].strip(), "version": one["version"].strip(), "size": len(code), "sha256": hashlib.sha256(code).hexdigest()})

new = {"format": 1, "themes": [t for _, t in sorted(themes, key=lambda x: (x[0], x[1]["id"]))], "plugins": sorted(plugins, key=lambda x: x["id"])}
out = root / "index.json"
try:
    old = json.loads(out.read_text("utf-8")) if out.exists() else {}
except ValueError:
    old = {}
if not isinstance(old, dict):
    old = {}
# same stuff, same number, so nobody downloads it twice
rev = old.pop("rev", 0)
rev = rev if isinstance(rev, int) and not isinstance(rev, bool) and rev >= 0 else 0
if old != new:
    # only ever up, even with the clock behind the last run. the app takes a list only if its rev is bigger
    rev = max(int(time.time()), rev + 1)
body = (json.dumps({"rev": rev, **new}, ensure_ascii=False, indent=1) + "\n").encode()
# a fresh date on the same file would make cargo rebuild the whole app for nothing
if not out.exists() or out.read_bytes() != body:
    out.write_bytes(body)
print(len(themes), "themes,", len(plugins), "plugins, rev", rev)
