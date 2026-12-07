"""packs extras/ into extras/index.json. run it after you touch a theme or a plugin, the app reads the index first"""
import hashlib, json, pathlib, re, sys, time

root = pathlib.Path(__file__).resolve().parent.parent / "extras"
themes, plugins = [], []

for p in root.glob("themes/*.json"):
    t = json.loads(p.read_text("utf-8"))
    themes.append((t.pop("order", 99), {"id": p.stem, **t}))

for p in root.glob("plugins/*.js"):
    code = p.read_bytes()
    if b"\r" in code:
        sys.exit(f"{p.name} has windows line endings, the hash won't match on github")
    tags = {}
    for k, lang, v in re.findall(r"^// @(name|about) (ru|en): (.+)$", code.decode("utf-8"), re.M):
        tags.setdefault(k, {})[lang] = v.strip()
    if {"ru", "en"} - tags.get("name", {}).keys() or {"ru", "en"} - tags.get("about", {}).keys():
        sys.exit(f"{p.name} needs @name and @about in both ru and en")
    plugins.append({"id": p.stem, **tags, "sha256": hashlib.sha256(code).hexdigest()})

new = {"format": 1, "themes": [t for _, t in sorted(themes, key=lambda x: (x[0], x[1]["id"]))], "plugins": sorted(plugins, key=lambda x: x["id"])}
out = root / "index.json"
old = json.loads(out.read_text("utf-8")) if out.exists() else {}
# same stuff, same number, so nobody downloads it twice
rev = old.pop("rev", 0)
if old != new:
    rev = int(time.time())
out.write_text(json.dumps({"rev": rev, **new}, ensure_ascii=False, indent=1) + "\n", "utf-8", newline="\n")
print(len(themes), "themes,", len(plugins), "plugins, rev", rev)
