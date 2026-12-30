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
import re as _re
def _site_v():
    h = hashlib.sha1()
    for f in ("index.html", "styles.css", "app.js", "gemara.js", "sw.js"):
        b = open(f"{ROOT}/{f}", "rb").read()
        if f == "app.js": b = _re.sub(rb'const SITE_V = "[^"]*";', b'const SITE_V = "";', b)
        h.update(b)
    return h.hexdigest()[:12]
_v = _site_v()
_p = f"{ROOT}/app.js"; _s = open(_p, encoding="utf-8").read()
_s2 = _re.sub(r'const SITE_V = "[^"]*";', f'const SITE_V = "{_v}";', _s, count=1)
if _s2 != _s: open(_p, "w", encoding="utf-8").write(_s2)
json.dump({"v": _v}, open(f"{ROOT}/version.json", "w"))
print("site version", _v)
