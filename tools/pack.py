"""packs extras/ into extras/index.json. run it after you touch a theme or a plugin, the app reads the index first"""
import hashlib, json, pathlib, re, sys, time

root = pathlib.Path(__file__).resolve().parent.parent / "extras"
themes, plugins = [], []
# same rules as the app (src/extras.rs). one bad entry and it throws the whole list away
good_id = re.compile(r"[A-Za-z0-9-]{1,64}")
colors = ["bg", "card", "raised", "line", "text", "muted", "accent", "link"]

for p in root.glob("themes/*.json"):
    t = json.loads(p.read_text("utf-8"))
    if not good_id.fullmatch(p.stem) or p.stem == "day" or p.stem.startswith("my-"):
        sys.exit(f"{p.name}: a theme name can only have letters, digits and dashes, and not be day or my-*")
    if any(not re.fullmatch(r"#[0-9a-fA-F]{6}", str(t.get(c, ""))) for c in colors) or not t.get("name"):
        sys.exit(f"{p.name} needs a name and all of {', '.join(colors)} as #rrggbb")
    themes.append((t.pop("order", 99), {"id": p.stem, **t}))

for p in root.glob("plugins/*.js"):
    if not good_id.fullmatch(p.stem):
        sys.exit(f"{p.name}: a plugin name can only have letters, digits and dashes")
    code = p.read_bytes()
    if b"\r" in code:
        sys.exit(f"{p.name} has windows line endings, the hash won't match on github")
    text = code.decode("utf-8")
    tags = {}
    for k, lang, v in re.findall(r"^// @(name|about|more|tags) (ru|en): (.+)$", text, re.M):
        v = v.strip()
        if k == "more":
            # a long description can take several lines, they just add up
            tags.setdefault(k, {})[lang] = (tags.get(k, {}).get(lang, "") + " " + v).strip()
        else:
            tags.setdefault(k, {})[lang] = [t.strip() for t in v.split(",") if t.strip()] if k == "tags" else v
    if {"ru", "en"} - tags.get("name", {}).keys() or {"ru", "en"} - tags.get("about", {}).keys():
        sys.exit(f"{p.name} needs @name and @about in both ru and en")
    one = dict(re.findall(r"^// @(author|version): (.+)$", text, re.M))
    if not re.fullmatch(r"\d+\.\d+(\.\d+)?", one.get("version", "").strip()) or not one.get("author", "").strip():
        sys.exit(f"{p.name} needs @author and a @version like 1.0")
    plugins.append({"id": p.stem, **tags, "author": one["author"].strip(), "version": one["version"].strip(), "size": len(code), "sha256": hashlib.sha256(code).hexdigest()})

new = {"format": 1, "themes": [t for _, t in sorted(themes, key=lambda x: (x[0], x[1]["id"]))], "plugins": sorted(plugins, key=lambda x: x["id"])}
out = root / "index.json"
old = json.loads(out.read_text("utf-8")) if out.exists() else {}
# same stuff, same number, so nobody downloads it twice
rev = old.pop("rev", 0)
if old != new:
    rev = int(time.time())
out.write_text(json.dumps({"rev": rev, **new}, ensure_ascii=False, indent=1) + "\n", "utf-8", newline="\n")
print(len(themes), "themes,", len(plugins), "plugins, rev", rev)
