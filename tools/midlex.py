"""which English words translate which Hebrew ones: IBM model 1 over every pasuk with its two translations (JPS, Metsudah), for
midsplit.py. The table is kept in the folder given by MIDLEX (default /tmp/midlex.pkl); built the first time, a minute or two."""
import os, pickle, re, collections
from midsplit import HE, EN, MT, sk, norm, ew
FILE = os.environ.get("MIDLEX", "/tmp/midlex.pkl")
def feats(w):
    """a word as itself and without what is joined to it"""
    x = sk(norm(w)); out = [x]; y = x
    if len(y) > 3 and y[0] == "ו": y = y[1:]; out.append(y)
    z = y
    for _ in range(2):
        if len(z) > 3 and z[0] in "הבלכמש": z = z[1:]; out.append("_" + z)
    for a in {y, z}:
        for suf in ("תהמ", "תכמ", "הם", "המ", "כמ", "נ", "הנ", "ת", "מ", "כ", "ה"):
            if len(a) > len(suf) + 2 and a.endswith(suf): out.append("~" + a[:-len(suf)]); break
        if len(a) > 3 and a[0] in "אתנ": out.append("~" + a[1:])
    return list(dict.fromkeys(out))
def build():
    data = []
    for s, chs in HE.items():
        for c, ch in enumerate(chs):
            for v, t in enumerate(ch):
                H = list({f for w in (t or "").split() if w not in ("פ", "ס") for f in feats(w)})
                for T in (EN, MT):
                    try: E = list(set(ew(T[s][c][v])))
                    except (KeyError, IndexError): continue
                    if H and E and len(E) < 70: data.append((H, E))
    p = {}; one = 1 / 3000
    for it in range(5):
        cnt = collections.defaultdict(float); tot = collections.defaultdict(float)
        for H, E in data:
            for e in E:
                ws = [(h, p.get((h, e), one if not it else 1e-7)) for h in H]; z = sum(x for _, x in ws) + 2e-4
                for h, x in ws:
                    x /= z
                    if x > 1e-3: cnt[(h, e)] += x; tot[h] += x
        p = {k: v / tot[k[0]] for k, v in cnt.items() if v / tot[k[0]] > 2e-3}
        print("  lexicon", it, len(p), flush=True)
    out = {}
    for (h, e), x in p.items():
        if x >= .012: out.setdefault(h, {})[e] = round(x, 4)
    pickle.dump(out, open(FILE, "wb")); return out
_L = None
def table():
    global _L
    if _L is None: _L = pickle.load(open(FILE, "rb")) if os.path.exists(FILE) else build()
    return _L
_F = {}
def tr(w, e):
    """0 … 1: how surely the English word e is said for the Hebrew word w"""
    k = _F.get(w)
    if k is None:
        L = table(); k = {}
        for f in feats(w):
            m = L.get(f, {}); top = max(m.values(), default=1)
            for x, p in m.items(): k[x] = max(k.get(x, 0), min(1, .35 * p / .1 + .65 * p / top) * (1 if f[0] not in "~" else .85))
        _F[w] = k
    return k.get(e, 0)
if __name__ == "__main__":
    build()
    for w in "שכרך האבנים וירב ויקצו ויעבדו וימררו שפרה ילדה וייטב למילדת נערתיה ותשלח ישועתה לססתי עלמות".split(): print(w, sorted(((e, round(tr(w, e), 2)) for e in {x for f in feats(w) for x in table().get(f, {})}), key=lambda x: -x[1])[:6])
