"""data/yalkut (and -en): Yalkut Shimoni on all of Nach; data/lekachtov: Midrash Lekach Tov on the five Megillot (the owner,
29 Dec 2026: "Add all midrashim with English to Nach" — Midrash Rabbah on the Megillot, Midrash Tehillim, Mishlei and
Shmuel were there already). From Sefaria's export (storage.googleapis.com/sefaria-export, json/Midrash/Aggadah/… and
schemas/Yalkut_Shimoni_on_Nach.json).
English of the Yalkut: only what has been published — the Sefaria Community Translation (CC0) and Rabbi Mike Feuer,
Jerusalem Anthology (CC-BY), 55 of its 5,291 paragraphs; and what Midrash Mishlei has gained since.

A paragraph of the Yalkut is on a remez, not on a pasuk. Sefaria's schema says which remazim are on each perek; in the perek
it is put on the pasuk it names — "(יהושע א, א)" of the perek itself near its beginning — or whose words it opens with, the
paragraphs keeping their order; one that says neither stays with the one before it.
    python3 tools/build_yalkut.py <yalkut folder> <midrash folder> [--show slug perek]
then tools/build_quotes.py, tools/build_search.py, tools/build_manifest.py."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = ROOT + "/data/"; Y, M = sys.argv[1], sys.argv[2]
sys.argv = sys.argv[:1] + sys.argv[3:]
from importlib import util as _u
I = json.load(open(D + "index.json", encoding="utf-8")); HE = json.load(open(D + "search/he.json", encoding="utf-8"))
SEF = {"Joshua": "joshua", "Judges": "judges", "I Samuel": "i-samuel", "II Samuel": "ii-samuel", "I Kings": "i-kings", "II Kings": "ii-kings", "Isaiah": "isaiah", "Jeremiah": "jeremiah", "Ezekiel": "ezekiel", "Hosea": "hosea", "Joel": "joel", "Amos": "amos", "Obadiah": "obadiah", "Jonah": "jonah", "Micah": "micah", "Nahum": "nahum", "Habakkuk": "habakkuk", "Zephaniah": "zephaniah", "Haggai": "haggai", "Zechariah": "zechariah", "Malachi": "malachi", "Psalms": "psalms", "Proverbs": "proverbs", "Job": "job", "Song of Songs": "song-of-songs", "Ruth": "ruth", "Lamentations": "lamentations", "Ecclesiastes": "ecclesiastes", "Esther": "esther", "Daniel": "daniel", "Ezra": "ezra", "Nehemiah": "nehemiah", "I Chronicles": "i-chronicles", "II Chronicles": "ii-chronicles"}
NIK = re.compile(r"[\u0591-\u05bd\u05bf-\u05c7]"); FIN = str.maketrans("ךםןףץ", "כמנפצ")
GEM = dict(zip("אבגדהוזחטיכלמנסעפצקרשת", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400]))
num = lambda w: sum(GEM.get(c, 0) for c in w.translate(FIN))
def heb(n):
    out = "ת" * (n // 400); n %= 400
    if n >= 1000: raise ValueError
    for v, c in ((300, "ש"), (200, "ר"), (100, "ק")):
        if n >= v: out += c; n -= v
    if n in (15, 16): return out + ("טו" if n == 15 else "טז")
    for v, c in zip((90, 80, 70, 60, 50, 40, 30, 20, 10), "צפעסנמלכי"):
        if n >= v: out += c; n -= v
    return out + ("אבגדהוזחט"[n - 1] if n else "")
def remez(n): return (heb(n // 1000) + "׳" if n >= 1000 else "") + heb(n % 1000)
sk = lambda w: (lambda x: x[0] + re.sub("[וי]", "", x[1:]) if x else x)(w.translate(FIN))
def words(t):
    t = NIK.sub("", re.sub(r"<[^>]+>", " ", t).replace("־", " ")); t = re.sub(r"(?<![א-ת])([ולבכמש]?)ה['׳](?![א-ת])", r"\1יהוה", t).replace("אלקי", "אלהי"); return re.findall(r"[א-ת]+", re.sub(r"[\"״'׳]", "", t))
def tidy(t):
    t = re.sub(r"<i\b[^>]*data-commentator[^>]*>\s*</i>", "", str(t or "")); t = re.sub(r"<(/?)strong\b[^>]*>", r"<\1b>", t); t = re.sub(r"</?(?!/?(?:b|i|br|small)\b)[a-z][^>]*>", "", t); t = re.sub(r"<(b|i|small)\b[^>]*>", r"<\1>", t)
    t = re.sub(r"[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]", "", t); t = re.sub(r"\s+", " ", t).strip(); return re.sub(r"<b>\s+", "<b>", re.sub(r"\s+</b>(?=\S)", "</b> ", t))
sys.path.insert(0, ROOT + "/tools")
NAMES = re.search(r"^NAMES = (\[.*?^\s.*?\])$|^NAMES = (\[.*?\n.*?\n.*?\])\n", open(ROOT + "/tools/build_metzudot.py", encoding="utf-8").read(), re.S | re.M); NAMES = eval(NAMES[1] or NAMES[2])
def tidy_en(t):
    t = tidy(t)
    for a, b in NAMES: t = re.sub(rf"\b{a}\b", b, t)
    return re.sub(r"\bGD\b|\bG-d\b", "God", t)
def same(a, b, first): return a == b or (first and len(a) > 2 and len(b) > 2 and (a[1:] == b or b[1:] == a))
def run(W, P, i0):                       # the longest run of the words from i0 in the pasuk → letters
    best = 0
    for j in range(len(P)):
        k = 0
        while i0 + k < len(W) and j + k < len(P) and same(W[i0 + k], P[j + k], k == 0): k += 1
        if k > 1 or (k == 1 and len(P) == 1): best = max(best, sum(map(len, W[i0:i0 + k])) + k)
    return best
def place(par, slug, c, to):
    """the pasuk each paragraph is on, in perakim c … to (a perek Sefaria gives nothing of its own is in the one before)"""
    AT = [(x, y) for x in range(c, to + 1) for y in range(1, len(HE[slug][x - 1]) + 1)]; IN = {k: i for i, k in enumerate(AT)}
    P = [[sk(w) for w in (HE[slug][x - 1][y - 1] or "").split()] for x, y in AT]; n = len(P); he = I["books"][slug]["he"].replace("״", "").replace('"', "")
    first = re.escape(he.split()[0]); S = []
    for t in par:
        s = [0.0] * n; plain = NIK.sub("", re.sub(r"<[^>]+>", " ", t)); W = [sk(w) for w in words(t)[:40]]
        for m in re.finditer(r"[\(\[]\s*(?:" + first + r"[^\d()\[\]]{0,12}?|שם)?\s*([א-ת]{1,3}['׳\"״]?[א-ת]?)(?:\s*[,:]\s*|\s+)([א-ת]{1,3}['׳\"״]?[א-ת]?)['׳]?\s*[\)\]]", plain[:420]):
            if m.group(0).lstrip("([ ").startswith(he.split()[0]) or "שם" in m.group(0):
                a, b = num(re.sub(r"[^א-ת]", "", m[1])), num(re.sub(r"[^א-ת]", "", m[2]))
                if (a, b) in IN: s[IN[(a, b)]] += 12 if m.start() < 160 else 5
        for v in range(n):
            o = max((run(W, P[v], i) - (0 if i == 0 else 2) for i in range(0, 3)), default=0)
            if o >= 7: s[v] += min(14, o * .8)
            else:
                far = max((run(W, P[v], i) for i in range(3, len(W))), default=0)
                if far >= 11: s[v] += min(4, far * .22)
        S.append(s)
    # in order: each at the pasuk of the one before, or further on; back only for good reason
    best = [S[0][v] - .02 * v for v in range(n)] if S else []; back = []
    for s in S[1:]:
        nb, bk = [], []
        for v in range(n):
            u = max(range(n), key=lambda u: (best[u] - (.02 * (v - u) if u <= v else 7), -abs(v - u))); nb.append(best[u] - (.02 * (v - u) if u <= v else 7) + s[v]); bk.append(u)
        best = nb; back.append(bk)
    if not S: return []
    v = max(range(n), key=lambda x: (best[x], -x)); out = [v]
    for bk in reversed(back): v = bk[v]; out.append(v)
    out.reverse(); return [(AT[x], S[i][x]) for i, x in enumerate(out)]
def main():
    sch = json.load(open(Y + "/Yalkut_Shimoni_on_Nach.json", encoding="utf-8")); T = json.load(open(Y + "/Hebrew__merged.json", encoding="utf-8"))["text"]; E = json.load(open(Y + "/English__merged.json", encoding="utf-8"))["text"]
    show = sys.argv[sys.argv.index("--show") + 1:] if "--show" in sys.argv else None
    for d in ("yalkut", "yalkut-en", "lekachtov"): os.makedirs(D + d, exist_ok=True)
    have, tot, sure, ne = [], 0, 0, 0; used = set()
    for node in sch["alts"]["Book"]["nodes"]:
        name = [t["text"] for t in node["titles"] if t["lang"] == "en" and t.get("primary")][0]; slug = SEF[name]; V = I["books"][slug]["verses"]
        out = [[[] for _ in range(n)] for n in V]; en = [[[] for _ in range(n)] for n in V]
        def span(r): m = re.fullmatch(r"Yalkut Shimoni on Nach (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?", r); a, b = int(m[1]), int(m[2]); return ((a, b), (int(m[3] or a), int(m[4])) if m[4] else (a, b))
        lo, hi = span(node["wholeRef"]); allp = [(R, k + 1) for R in range(lo[0], hi[0] + 1) for k in range(len(T[R - 1])) if lo <= (R, k + 1) <= hi and tidy(T[R - 1][k])]
        G = {ci: span(r) for ci, r in enumerate(node["refs"]) if r}; mine = {}
        for x in allp:                                  # (a paragraph between two perakim's: with the first)
            g = [ci for ci, (p, q) in G.items() if p <= x <= q] or [max((ci for ci, (p, q) in G.items() if p <= x), key=lambda ci: G[ci][0], default=min(G))]; mine.setdefault(g[0], []).append(x)
        for ci, r in enumerate(node["refs"]):
            par = mine.get(ci)
            if not par: continue
            nx = ci + 1
            while nx < len(node["refs"]) and not node["refs"][nx]: nx += 1
            pl = place([tidy(T[R - 1][k - 1]) for R, k in par], slug, ci + 1, nx)
            for (R, k), ((c1, v1), s) in zip(par, pl):
                used.add((R, k)); t = tidy(T[R - 1][k - 1]); e = E[R - 1][k - 1] if R - 1 < len(E) and E[R - 1] and k - 1 < len(E[R - 1]) else ""
                out[c1 - 1][v1 - 1].append(f"<b>רמז {remez(R)}</b> {t}"); en[c1 - 1][v1 - 1].append(tidy_en(e) if e else ""); tot += 1; sure += s > 0; ne += bool(e)
                if show and show[0] == slug and int(show[1]) == c1: print(f"{c1}:{v1}", round(s, 1), remez(R), NIK.sub("", re.sub("<[^>]+>", "", t))[:95])
        en = [[v if any(v) else [] for v in ch] for ch in en]
        json.dump(out, open(f"{D}yalkut/{slug}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); json.dump(en if any(any(v) for ch in en for v in ch) else [], open(f"{D}yalkut-en/{slug}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); have.append(slug)
    left = [(i + 1, k + 1) for i, r in enumerate(T) for k, x in enumerate(r) if tidy(x) and (i + 1, k + 1) not in used]
    print("  English on nothing of ours:", [(i + 1, k + 1) for i, r in enumerate(E) for k, x in enumerate(r or []) if x and (i + 1, k + 1) not in used])
    print("Yalkut:", len(have), "sefarim,", tot, "paragraphs,", sure, "placed by their words,", ne, "with English; not in a perek:", len(left), left[:12])
    lt, n = [], 0
    for name in ("Song of Songs", "Ruth", "Lamentations", "Ecclesiastes", "Esther"):
        t = json.load(open(f"{M}/Midrash Lekach Tov on {name}__Hebrew__merged.json", encoding="utf-8"))["text"][""]; slug = SEF[name]; V = I["books"][slug]["verses"]; out = []
        for c, nv in enumerate(V): out.append([[y for y in (tidy(x) for x in ((t[c][v] if c < len(t) and v < len(t[c]) else []) or [])) if y] for v in range(nv)])
        n += sum(len(v) for ch in out for v in ch); json.dump(out, open(f"{D}lekachtov/{slug}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); lt.append(slug)
    print("Lekach Tov:", lt, n)
    # Midrash Mishlei: English that wasn't there before
    H = json.load(open(D + "midrash/proverbs.json", encoding="utf-8")); ME = json.load(open(D + "midrash-en/proverbs.json", encoding="utf-8")); SC = json.load(open(D + "midrash-sec/proverbs.json", encoding="utf-8")); e = json.load(open(M + "/Midrash Mishlei__English__merged.json", encoding="utf-8"))["text"]; new = 0; seen = set()
    for key in SC:
        c, v, i = map(int, key.split(":")); lab = [num(re.sub("[^א-ת]", "", x)) for x in SC[key].split(",")]
        if len(lab) != 2 or tuple(lab) in seen: continue
        seen.add(tuple(lab)); x = e[lab[0] - 1][lab[1] - 1] if lab[0] - 1 < len(e) and lab[1] - 1 < len(e[lab[0] - 1] or []) else ""
        if not x: continue
        row = ME[c - 1][v - 1] or [""] * len(H[c - 1][v - 1])
        if not any(row): new += 1; row = [""] * len(H[c - 1][v - 1]); row[i] = tidy_en(x); ME[c - 1][v - 1] = row
    json.dump(ME, open(D + "midrash-en/proverbs.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print("Mishlei: English added to", new)
    I["comm"]["yalkut"] = [s for sec in I["sections"] for g in sec["groups"] for s in g["books"] if s in have]; I["comm"]["lekachtov"] = lt
    json.dump(I, open(D + "index.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
if __name__ == "__main__": main()
