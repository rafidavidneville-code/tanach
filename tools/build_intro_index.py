"""Write data/index.json's "introParsha": {parsha id: [meforshim with an introduction to that parsha]}.
Run after adding or changing anything in data/<meforash>-intro/. (Sefer introductions are listed in "intros".)"""
import glob, json, os

ROOT = os.path.join(os.path.dirname(__file__), "..")
path = os.path.join(ROOT, "data", "index.json")
index = json.load(open(path, encoding="utf-8"))
out = {}
for f in sorted(glob.glob(os.path.join(ROOT, "data", "*-intro", "*.json"))):
    cid = os.path.basename(os.path.dirname(f))[: -len("-intro")]
    for sec in json.load(open(f, encoding="utf-8")):
        if sec.get("parsha") and cid not in out.setdefault(sec["parsha"], []):
            out[sec["parsha"]].append(cid)
index["introParsha"] = out
with open(path, "w", encoding="utf-8") as fh:
    json.dump(index, fh, ensure_ascii=False, separators=(",", ":"))
print(len(out), "parshiot with introductions")
