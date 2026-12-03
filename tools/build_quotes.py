"""data/pq/<slug>.json — where the meforshim quote pesukim, to be shown red like a dibbur hamatchil:
{cid: {"c:v:i": [[from, to], …]}} in letters of the comment (Hebrew letters only, counted from its start), so the marks
hold whatever the nikkud setting or your own layout of the Hebrew.

A quotation is a run of the comment's words found, word for word, in one pasuk (data/search/he.json; ו/י don't count,
so plene and defective spellings match): three words or more (at least eight letters, not only little words), or two
words right after שנאמר / כמו / דכתיב … or of the pasuk the comment is on (or one beside it).
Run after the meforshim's data changes:  python3 tools/build_quotes.py [slug …]"""
import json, os, re, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = ROOT + "/data/"
I = json.load(open(D + "index.json"))
HE = json.load(open(D + "search/he.json"))
NIK = re.compile(r"[֑-ׇ]")
SK = lambda w: re.sub(r"[וי]", "", w)
LITTLE = set("את אשר על אל כי לא כל גם הוא היא הם הן זה זו זאת עם מן לו לה להם בו בה בם כן אם או לי לך לנו".split())
INTRO = re.compile(r'''(?:שנאמר|שנא'|כמו|כמה ד?תימא|ד?כתיב|כדכתיב|שכתוב|ככתוב|הכתוב|ואומר|וכתיב|כענין שנאמר|לשון|כמ"ש|כמש"נ)$''')

# every pasuk's words (ו/י left out), and where each run of three is
PAS = []                                       # [(s, c, v, [skel words])]
tri = collections.defaultdict(list)
for s, chs in HE.items():
    for ci, vs in enumerate(chs):
        for vi, t in enumerate(vs):
            if not t: continue
            W = [SK(w) for w in t.split()]
            pid = len(PAS); PAS.append((s, ci + 1, vi + 1, W))
            for j in range(len(W) - 2): tri[(W[j], W[j + 1], W[j + 2])].append((pid, j))
bi = set()
for _, _, _, W in PAS:
    for j in range(len(W) - 1): bi.add((W[j], W[j + 1]))
pid_of = {(s, c, v): k for k, (s, c, v, _) in enumerate(PAS)}


def words(html):
    """the comment's words: (letters-from, letters-to, the word's letters) — letters counted over the whole comment"""
    t = re.sub(r"<sup[^>]*>.*?</sup>|<i class=\"footnote\">.*?</i>", "", html or "", flags=re.S)
    t = re.sub(r"<[^>]+>", " ", t)
    t = NIK.sub(lambda m: "" if m.group(0) not in "־׀׃" else " ", t)
    out = []; n = 0; last = 0; prevRaw = ""
    for m in re.finditer(r"[א-ת\"'״׳]+", t):
        raw = m.group(0); letters = re.sub(r"[^א-ת]", "", raw)
        if not letters: continue
        w = letters
        if re.fullmatch(r"[הד]['׳]", raw) or w in ("יקוק", "יהוה"): w = "יהוה"
        # a quotation doesn't run over a full stop, colon, bracket or quotation mark
        gap = t[last:m.start()]
        hard = bool(re.search(r"[.:;?!()\[\]]", gap)) or raw[:1] in "\"״" or prevRaw[-1:] in "\"״"
        out.append((n, n + len(letters), w, raw, hard))
        n += len(letters); last = m.end(); prevRaw = raw
    return out


def quotes(html, s, c, v):
    T = words(html)
    if len(T) < 2: return []
    S = [SK(w) for _, _, w, _, _ in T]
    here = {pid_of.get((s, c, v + d)) for d in (-1, 0, 1)} - {None}
    out = []; i = 0
    while i < len(T) - 1:
        best = (0, None)
        if i + 2 < len(T):
            for pid, j in tri.get((S[i], S[i + 1], S[i + 2]), ())[:300]:
                W = PAS[pid][3]; n = 3
                while i + n < len(T) and j + n < len(W) and S[i + n] == W[j + n] and not T[i + n][4]: n += 1
                if any(T[i + k][4] for k in (1, 2)): n = 0
                if n > best[0] or (n == best[0] and pid in here): best = (n, pid)
        n = best[0]
        letters = sum(len(T[k][2]) for k in range(i, i + n)) if n else 0
        big = sum(1 for k in range(i, i + n) if T[k][2] not in LITTLE and len(T[k][2]) >= 3)
        ok = n >= 3 and letters >= 8 and (big >= 2 or letters >= 12)
        if not ok and not T[i + 1][4] and (S[i], S[i + 1]) in bi:
            # two words: after "שנאמר …", or from the pasuk the comment is on
            prev = T[i - 1][3].replace("״", '"') if i > 0 else ""
            two = len(T[i][2]) + len(T[i + 1][2])
            inHere = any(" ".join(PAS[p][3]).find(S[i] + " " + S[i + 1]) >= 0 for p in here)
            if two >= 5 and not (T[i][2] in LITTLE and T[i + 1][2] in LITTLE) and (INTRO.search(prev) or inHere):
                n, ok = 2, True
        if ok:
            out.append([T[i][0], T[i + n - 1][1]]); i += n
        else: i += 1
    return out


def build(slug):
    res = {}
    for cid, slugs in (I.get("comm") or {}).items():
        if slug not in slugs: continue
        p = D + f"{cid}/{slug}.json"
        if not os.path.exists(p): continue
        data = json.load(open(p)); m = {}
        for ci, ch in enumerate(data or []):
            for vi, lst in enumerate(ch or []):
                for k, html in enumerate(lst or []):
                    q = quotes(html, slug, ci + 1, vi + 1)
                    if q: m[f"{ci + 1}:{vi + 1}:{k}"] = q
        if m: res[cid] = m
    os.makedirs(D + "pq", exist_ok=True)
    if res: json.dump(res, open(D + f"pq/{slug}.json", "w"), separators=(",", ":"))
    elif os.path.exists(D + f"pq/{slug}.json"): os.remove(D + f"pq/{slug}.json")
    return sum(len(x) for x in res.values())


if __name__ == "__main__":
    slugs = sys.argv[1:] or sorted({s for l in (I.get("comm") or {}).values() for s in l})
    for s in slugs: print(s, build(s), flush=True)
