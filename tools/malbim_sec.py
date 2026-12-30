"""data/malbim-sec/leviticus.json: the siman of each comment of the Malbim on Vayikra (HaTorah VeHaMitzvah on the Sifra: parsha →
siman), named at its head as the midrashim's are (split_midrash.py). python3 tools/malbim_sec.py <Sefaria's Malbim on Leviticus, merged.json>"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = json.load(open(sys.argv[1], encoding="utf-8"))["text"]; I = json.load(open(ROOT + "/data/index.json", encoding="utf-8"))
let = lambda t: re.sub("[^א-ת]", "", re.sub("<[^>]+>", "", t or "")); hu = "אבגדהוזחט"
def heb(n): r = n % 100; return ["", "ק", "ר", "ש"][n // 100] + ("טו" if r == 15 else "טז" if r == 16 else ("" if r < 10 else "יכלמנסעפצ"[r // 10 - 1]) + ("" if r % 10 == 0 else hu[r % 10 - 1]))
D = json.load(open(ROOT + "/data/malbim/leviticus.json", encoding="utf-8")); at = {}
for c, ch in enumerate(D):
    for v, cs in enumerate(ch or []):
        for i, x in enumerate(cs or []): at.setdefault(let(x)[:46], []).append(f"{c + 1}:{v + 1}:{i}")
S = {}; B = []; key = lambda t: re.sub("[^a-z]", "", t.lower()); P = {key(p["en"]): p["he"] for p in I["parshiot"]}
for t, sims in T.items():
    for n, sg in enumerate(sims, 1):
        f = next((x for x in (sg if isinstance(sg, list) else [sg]) if let(x)), None); k = f and let(f)[:46]
        if k and at.get(k): x = at[k].pop(0); S[x] = f"{P[key(t)]} {heb(n)}"; B.append(x)
S["~b"] = ",".join(B); os.makedirs(ROOT + "/data/malbim-sec", exist_ok=True); json.dump(S, open(ROOT + "/data/malbim-sec/leviticus.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print(len(B), "simanim named", heb(115), heb(216), heb(392))
