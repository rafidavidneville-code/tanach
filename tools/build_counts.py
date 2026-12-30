"""data/counts/<slug>.json: how many comments (dibburei hamatchil) each meforash has on each pasuk of a sefer —
{cid: [[n per pasuk] per perek]}. Scroll's strip under each pasuk (Settings › Scroll mode › "Meforshim on each
pasuk") reads it, so it needn't load every meforash's whole text. build_manifest.py runs this first, so it is
always in step with data/<cid>/."""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # the repo root


def build():
    index = json.load(open(f"{ROOT}/data/index.json", encoding="utf-8"))
    by_slug = {}
    for cid, slugs in (index.get("comm") or {}).items():
        for s in slugs:
            p = f"{ROOT}/data/{cid}/{s}.json"
            if not os.path.exists(p):
                continue
            data = json.load(open(p, encoding="utf-8"))
            counts = [[sum(1 for y in x if y) if isinstance(x, list) else 0 for x in (ch or [])] for ch in (data or [])]     # ("": a midrash moved to its own pasuk, split_midrash.py)
            if any(any(ch) for ch in counts):
                by_slug.setdefault(s, {})[cid] = counts
    out = f"{ROOT}/data/counts"
    os.makedirs(out, exist_ok=True)
    keep = set()
    for s, m in by_slug.items():
        keep.add(f"{s}.json")
        json.dump(m, open(f"{out}/{s}.json", "w", encoding="utf-8"), separators=(",", ":"))
    for f in os.listdir(out):
        if f not in keep:
            os.remove(f"{out}/{f}")
    print(f"counts: {len(by_slug)} sefarim")


if __name__ == "__main__":
    build()
