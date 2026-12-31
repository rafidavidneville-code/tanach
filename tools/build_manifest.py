"""data/manifest.json: every data file with its size and a short content hash.
The offline page uses it for sizes, and to notice when a downloaded file has changed."""
import hashlib, json, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_counts  # noqa: E402  (the per-pasuk comment counts, kept in step with the data)
build_counts.build()

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # the repo root
files = {}
for d, _, fs in os.walk(f"{ROOT}/data"):
    for f in sorted(fs):
        if f == "manifest.json" or f.startswith("."):          # (every file there is: whatever is in data/ can be downloaded)
            continue
        p = os.path.join(d, f)
        rel = os.path.relpath(p, ROOT)
        b = open(p, "rb").read()
        files[rel] = [len(b), hashlib.sha1(b).hexdigest()[:10]]
out = {"v": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "files": dict(sorted(files.items()))}
json.dump(out, open(f"{ROOT}/data/manifest.json", "w"), separators=(",", ":"))
print(f"manifest: {len(files)} files, {sum(s for s, _ in files.values()) / 1e6:.1f} MB")

# the site's version (the owner, 16 Dec 2026: "stop the 'a new version of the site is ready' when there is no new
# version"): one short hash of the page, its script and styles — written into app.js (SITE_V) and version.json; the open
# page compares its own with version.json, so only a real change is offered
# (31 Dec 2026: the site is opened from what is kept on the device, and a newer version is fetched behind it (sw.js) — so the version is of
# everything it is opened with, sw.js's SHELL_FILES, the data in them too; version.json gives each one's mark, by which sw.js knows it has the right
# ones; and index.html asks for its script and styles by the version)
import re as _re
_sw = open(f"{ROOT}/sw.js", encoding="utf-8").read()
SHELL = [f for f in json.loads(_re.search(r"const SHELL_FILES = (\[.*?\]);", _sw, _re.S).group(1)) if f != "./"]
def _plain(f):
    b = open(f"{ROOT}/{f}", "rb").read()
    if f == "app.js": b = _re.sub(rb'const SITE_V = "[^"]*";', b'const SITE_V = "";', b)
    if f == "index.html": b = _re.sub(rb'\?v=[0-9a-f]*"', b'?v="', b)
    if f == "data/manifest.json": b = json.dumps(out["files"], sort_keys=True).encode()          # (not when it was made)
    return b
def _site_v():
    h = hashlib.sha1()
    for f in SHELL + ["sw.js"]: h.update(_plain(f))
    return h.hexdigest()[:12]
_v = _site_v()
def _sub(f, pat, rep):
    p = f"{ROOT}/{f}"; s = open(p, encoding="utf-8").read(); s2 = _re.sub(pat, rep, s)
    if s2 != s: open(p, "w", encoding="utf-8").write(s2)
_sub("app.js", r'const SITE_V = "[^"]*";', f'const SITE_V = "{_v}";')
_sub("index.html", r'(app\.js|styles\.css)\?v=[0-9a-f]*"', rf'\1?v={_v}"')
json.dump({"v": _v, "f": {f: hashlib.sha1(open(f"{ROOT}/{f}", "rb").read()).hexdigest()[:12] for f in SHELL}}, open(f"{ROOT}/version.json", "w"))
print("site version", _v)
