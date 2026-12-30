"""Midrash Tanchuma on the Torah → data/tanchuma/<slug>.json, data/tanchuma-en/, data/tanchuma-sec/ (the owner, 29 Dec 2026:
"Is Tanchuma added", "Add Samuel's and include that he was a reform rabbi in the footnote", "Ensure that all midrashim are on the
right possukim eg seperate them further than just their perakim and halachot").
    python3 tools/build_tanchuma.py <raw folder> [--show Parsha]      then build_quotes, build_search, build_manifest
The raw folder: he.json (Sefaria's merged Hebrew: parsha → siman → paragraphs), berman.json (Samuel A. Berman, Midrash
Tanhuma-Yelammedenu, Ktav 1996, CC-BY: Bereshit to Pekudei, paragraph by paragraph), links.csv (Sefaria's links).

A siman is put on the pasuk it opens with — else on the pasuk of its parsha it quotes and is linked to most —, the simanim of a
parsha in the parsha's order; its paragraphs are one comment, cut where it goes on to another pasuk or another dibbur hamatchil
(midsplit.py), with its English. data/tanchuma-sec/<slug>.json: each piece's parsha and siman ("לך לך ג"), and in "~b" the
pieces that open a siman."""
import csv, json, os, re, sys, collections
import midsplit as M
from midsplit import Book, split, toks, sk, norm, NIK, D, IDX, WG, LIT, CITE
RAW = sys.argv[1]; SHOW = sys.argv[sys.argv.index("--show") + 1] if "--show" in sys.argv else None
HE = json.load(open(RAW + "/he.json", encoding="utf-8"))["text"]; BE = json.load(open(RAW + "/berman.json", encoding="utf-8"))["text"]
heb = lambda n: ("טו" if n == 15 else "טז" if n == 16 else ("ק" if n >= 100 else "") + ("" if n % 100 < 10 else "יכלמנסעפצ"[n % 100 // 10 - 1]) + ("" if n % 10 == 0 else "אבגדהוזחט"[n % 10 - 1]))
def tidy(t):
    t = re.sub(r"[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]", "", t or ""); t = re.sub(r"<(/?)strong\b[^>]*>", r"<\1b>", t); t = re.sub(r"</?(?!/?(?:b|i|br|small)\b)[a-z][^>]*>", "", t); return re.sub(r"\s+", " ", t).strip()
# ── the English: footnotes out, names as on the site ──
FN = re.compile(r'<sup class="footnote-marker">.*?</sup>|<i class="footnote">(?:[^<]|<i>[^<]*</i>|<(?!/?i>)[^>]*>)*</i>')
NM = json.load(open(D + "search/names.json", encoding="utf-8")); cap = lambda s: " ".join(w[:1].upper() + w[1:] for w in s.split())
SKIP = set("Hashem Elokim Lord God Gods Mount Hebrew Hebrews Jew Jews Almighty Tammuz Haran Sabeans Arabia Arab Shammai Nile Beer Children Media Salem Hur Ham Shem Rachel Levi Amalek Aram Balak Paran Eli Tamar Ner Dinah Ramah Asahel Bashan Kadesh Anah Gera Lakish Meshach Sukkot Baal The".split())
FIX = {"Ruth": "Rut", "Naaman": "Na'aman", "Ephraim": "Efrayim", "Naphtali": "Naftali", "Ham": "Cham", "Hur": "Chur", "Israelite": "Yisraeli", "Hiyya": "Chiya", "Hanina": "Chanina", "Nahman": "Nachman", "Nahmani": "Nachmani", "Hama": "Chama", "Yohai": "Yochai", "Halafta": "Chalafta", "Yohanan": "Yochanan", "Johanan": "Yochanan", "Hoshaiah": "Hoshaya", "Judah": "Yehudah", "Isaac": "Yitzchak", "Assi": "Assi", "Aha": "Acha", "Huna": "Huna", "Simlai": "Simlai", "Ishmael": "Yishmael", "Zion": "Tziyon", "Nehemiah": "Nechemyah", "Berechiah": "Berechyah", "Helbo": "Chelbo", "Phinehas": "Pinchas", "Tanhuma": "Tanchuma", "Jose": "Yosei", "Joshua": "Yehoshua", "Shekhinah": "Shechinah"}
FULL = {o.get("enOld", o["en"]): o["en"].replace("\u00a0", " ") for o in IDX["books"].values()}
AB = {"Gen": "Genesis", "Exod": "Exodus", "Ex": "Exodus", "Lev": "Leviticus", "Num": "Numbers", "Deut": "Deuteronomy", "Ps": "Psalms", "Pss": "Psalms", "Prov": "Proverbs", "Isa": "Isaiah", "Jer": "Jeremiah", "Ezek": "Ezekiel", "Dan": "Daniel", "I Kings": "I Kings", "II Kings": "II Kings", "I Sam": "I Samuel", "II Sam": "II Samuel", "Eccles": "Ecclesiastes", "Eccl": "Ecclesiastes", "Song": "Song of Songs", "Josh": "Joshua", "Judg": "Judges", "I Chron": "I Chronicles", "II Chron": "II Chronicles", "Zech": "Zechariah", "Hos": "Hosea", "Mal": "Malachi", "Hab": "Habakkuk", "Lam": "Lamentations", "Neh": "Nehemiah", "Est": "Esther", "Hag": "Haggai", "Mic": "Micah", "Nah": "Nahum", "Zeph": "Zephaniah", "Obad": "Obadiah", "Job": "Job", "Amos": "Amos", "Joel": "Joel", "Ezra": "Ezra", "Jonah": "Jonah", "Ruth": "Ruth", "Micah": "Micah", "Nahum": "Nahum"}
bookof = lambda a: FULL.get(AB.get(a, a)) or FULL.get(a) or a
def tidy_en(t):
    t = tidy(FN.sub("", t or "")); keep = []
    def hold(m): keep.append(f"{bookof(m[1])} {m[2]}"); return f"\u0001{len(keep) - 1}\u0002"
    t = re.sub(r"\b((?:I{1,2} )?[A-Z][a-z]+)\.?\s+(\d+:\d+)", lambda m: hold(m) if m[1] in AB or m[1] in FULL else m[0], t)
    t = re.sub(r"\bLord of (?:the )?(?:Universe|universe|World|world)\b", "Master of the Universe", t); t = re.sub(r"\b[Tt]he L(?:ord|ORD)\b", "Hashem", t); t = re.sub(r"\bL(?:ord|ORD)\b", "Hashem", t); t = re.sub(r"\bG(?:od|OD)\b", "Elokim", t)
    t = re.sub(r"\bR\. (?=[A-Z])", "Rabbi ", t); t = re.sub(r"\bBeer-?[Ss]heba\b", "Be'er Sheva", t); t = re.sub(r"\bBeth-?[Ee]l\b", "Beit El", t); t = re.sub(r"\b(?:[Tt]he )?(?:children|Children) of Israel\b", "Bnei Yisrael", t); t = re.sub(r"\b[Tt]he Israelites\b", "Bnei Yisrael", t)
    def nm(m):
        w = m[0]
        if w in FIX: return FIX[w]
        if w in SKIP or w.lower() not in NM: return w
        return cap(NM[w.lower()][0])
    t = re.sub(r"\b[A-Z][a-z]+\b", nm, t); t = re.sub(r"\u0001(\d+)\u0002", lambda m: keep[int(m[1])], t)
    return re.sub(r"<(b|i)>\s*</\1>", "", re.sub(r"</b>\s*<b>", " ", t)).strip()
def tidy_he(t): return re.sub(r"</?b>", "", tidy(t)).replace("״‎", "״")
# ── where each siman stands ──
LK = collections.defaultdict(list)
for r in csv.reader(open(RAW + "/links.csv", encoding="utf-8")):
    a, b = (r[0], r[1]) if r[0].startswith("Midrash Tanchuma, ") else (r[1], r[0]) if len(r) > 1 and r[1].startswith("Midrash Tanchuma, ") else (None, None)
    m = a and re.fullmatch(r"Midrash Tanchuma, (.+) (\d+):(\d+)(?:-\d+)?", a); q = b and re.fullmatch(r"(Genesis|Exodus|Leviticus|Numbers|Deuteronomy) (\d+):(\d+)(?:-.*)?", b)
    if m and q: LK[(m[1], int(m[2]) - 1)].append((q[1], int(q[2]), int(q[3])))
OLD = {o.get("enOld", o["en"]): s for s, o in IDX["books"].items()}; BK = {s: Book(s) for s in ("genesis", "exodus", "leviticus", "numbers", "deuteronomy")}
def where(p, sims):
    """the pasuk (index) of each siman: the simanim in the parsha's order, each on the pasuk that has most of it"""
    s, c1, v1, c2, v2 = p["range"]; bk = BK[s]; lo, hi = bk.ix[(c1, v1)], bk.ix[(c2, v2)]; n = hi - lo + 1; SC = []; OP = []
    for k, t in enumerate(sims):
        T = toks(t); W = [x for x in T if x[0] == "w"]; sc = [0.0] * n; op = None
        # its opening words
        R = []
        for x in T:
            if x[0] == "w" and len(R) < 16: R.append(sk(x[1]))
            elif R and not (x[0] == "p" and x[1] in ","): break
        best = [(bk.hit(R, i)[0], i) for i in range(lo, hi + 1)] if R else []; m = max((b[0] for b in best), default=0); heavy = [w for w in W[:m] if w[1] not in LIT]
        if m >= 2 and (heavy or m >= 4) or (m == 1 and len(R) == 1 and heavy):
            c = [i for b, i in best if b == m]
            for i in c: sc[i - lo] += (9 + 2.5 * m) / (1 if len(c) < 3 else 2)
            if len(c) == 1 and (m >= 3 or m == len(R)): op = c[0]
        # pesukim of the parsha quoted in it: words together that are in few pesukim
        S = [sk(w[1]) for w in W]; q = 0; seen = collections.Counter()
        while q < len(S) - 2:
            c = [(bk.hit(S[q:q + 14], i)[0], i) for i in set(bk.by.get(S[q], [])) & set(bk.by.get(S[q + 1], [])) if lo <= i <= hi]; m = max((x[0] for x in c), default=0)
            if m >= 3 and any(w not in LIT for w in [x[1] for x in W[q:q + m]]):
                g = [i for a, i in c if a == m]
                if len(g) < 3:
                    for i in g: seen[i] += (1.2 if q > 60 else 1.8) + .35 * m
                q += m
            else: q += 1
        for i, x in seen.items(): sc[i - lo] += min(8, x)
        for b, c, v in LK.get((p["_t"], k), []):
            if OLD[b] == s and (c, v) in bk.ix and lo <= bk.ix[(c, v)] <= hi: sc[bk.ix[(c, v)] - lo] += 1.6
        SC.append(sc); OP.append(op)
    # the best way through that never goes back (a siman that opens with a pasuk of its own holds its place)
    INF = -1e9; B = [[0.0] * n for _ in range(len(sims) + 1)]; ch = [[0] * n for _ in sims]
    for k in range(len(sims) - 1, -1, -1):
        run, at = INF, n - 1
        for i in range(n - 1, -1, -1):
            x = SC[k][i] + B[k + 1][i]
            if x > run: run, at = x, i
            B[k][i], ch[k][i] = run, at
    i = 0; out = []
    for k in range(len(sims)): i = ch[k][i]; out.append(i + lo)
    prev = lo
    for k in range(len(sims)):                                                  # (nothing of its own: with the one before)
        if SC[k][out[k] - lo] <= 0: out[k] = prev
        if OP[k] is not None and OP[k] != out[k]: out[k] = OP[k]                # (its opening pasuk, plainly, though out of order)
        prev = max(prev, out[k])
    return out, OP, lo, hi
def main():
    name = {re.sub("[^a-z]", "", p["en"].lower()): p for p in IDX["parshiot"]}; OUT = {s: [[[] for _ in ch] for ch in M.HE[s]] for s in BK}; EN = {s: [[[] for _ in ch] for ch in M.HE[s]] for s in BK}; SEC = {s: {} for s in BK}; BEG = {s: [] for s in BK}; tot = cuts = ne = 0
    for t, sims in HE.items():
        p = name[re.sub("[^a-z]", "", t.lower())]; p["_t"] = t; bk = BK[p["range"][0]]; ht = [" <br>".join(filter(None, map(tidy_he, s))) for s in sims]; W, OP, lo, hi = where(p, ht); T = []
        for k, h in enumerate(ht):
            if not h: continue
            e = ""
            if BE.get(t) and k < len(BE[t]): e = " <br>".join(filter(None, map(tidy_en, BE[t][k])))
            cur = W[k]; go = lambda cur: split(h, e, bk, cur, max(lo, cur - 4), min(hi, cur + 25), "it" if e else False, 6, 5, True); r = go(cur)
            if OP[k] is None and len(r) > 1 and min(x[2] for x in r[1:]) < cur: r = go(max(W[k - 1] if k and W[k - 1] <= cur else lo, min(x[2] for x in r[1:])))     # (it opens before what its later parts are on)
            tot += 1; cuts += len(r) - 1
            for x, (he, en, i) in enumerate(r): T.append((i, k, x, he, en)); ne += bool(en)
        for i, k, x, he, en in sorted(T, key=lambda y: (y[0], y[1], y[2])):
            c, v = bk.at[i]; s = bk.slug
            if x == 0:                                                          # (the number of the siman, and the pasuk's words it opens with)
                W2 = [w for w in toks(he) if w[0] == "w"]; z = 2 if [w[1] for w in W2[:2]] == ["דבר", "אחר"] else 0; R = [sk(w[1]) for w in W2[z:z + 14]]; m = bk.hit(R, i)[0]
                if m >= 2 or (m == 1 and len(W2) > z and W2[z][1] not in LIT and len(W2[z][1]) > 3): a = W2[0][2]; b = W2[z + m - 1][3]; he = f"{he[:a]}<b>{he[a:b]}</b>{he[b:]}"
                BEG[s].append(f"{c}:{v}:{len(OUT[s][c - 1][v - 1])}")
            SEC[s][f"{c}:{v}:{len(OUT[s][c - 1][v - 1])}"] = f"{p['he']} {heb(k + 1)}"; OUT[s][c - 1][v - 1].append(he); EN[s][c - 1][v - 1].append(en or "")
            if SHOW == t: print(f"{c}:{v}", heb(k + 1), x, NIK.sub("", re.sub(r"<(?!/?b>)[^>]+>", "", he))[:120], "|EN|", re.sub("<[^>]+>", "", en or "")[:120])
    if SHOW: return
    for s in BK:
        SEC[s]["~b"] = ",".join(BEG[s])
        for d, o in (("tanchuma", OUT[s]), ("tanchuma-sec", SEC[s])) + ((("tanchuma-en", EN[s]),) if s in ("genesis", "exodus") else ()):
            os.makedirs(D + d, exist_ok=True); json.dump(o, open(f"{D}{d}/{s}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("simanim", tot, "cut further", cuts, "with English", ne)
main()
