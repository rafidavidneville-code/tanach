"""The Midrash on the right pasuk (the owner, 13 Dec 2026: "ensure that the Midrash is split up correctly with the dibbur
hamatchil in the right pasuk").

A Midrash section opens with its number in bold (<b>ג, ו</b>) and then, very often, the words of the pasuk it expounds
("וַיִּקְרָא אֱלֹהִים לָאוֹר יוֹם, …"). Placed by Sefaria's links and their order, some sections stood a pasuk or a perek
away from the pasuk those opening words come from (Bereshit Rabbah 3:6 on 1:3 — its words are 1:5; 53:10 and 53:11
swapped; 88 on perek 39 instead of 40; Bamidbar Rabbah 13:16–20 each one nasi early). This moves such a section's
piece (Hebrew, English, section label) to that pasuk:
  - the words before the first , : . ; or reference — 2 to 10 words, ≥ 8 letters, not "… פתח" / "אמר" / "רבי" — are
    found word for word (ו/י, final letters and ה׳ = יהוה ignored; a prefix letter allowed) in a pasuk within two
    perakim, but not wholly in the pasuk it is on;
  - and in at most two pesukim there (formulas like "וידבר ה׳ אל משה לאמר" or "מזרק אחד כסף" are left alone);
  - to the nearest such pasuk, among its pieces in the order of the sections' numbers.
The later pieces of a section (each opening with its own dibbur hamatchil in bold) were already checked to stand on
their own pasuk (work/midrash_audit.py: all of them do).
Afterwards: python3 tools/build_quotes.py <slugs>  (the red quotations are kept by piece) and tools/build_manifest.py.
    python3 tools/fix_midrash_place.py [--dry] [--show] [slugs]"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = ROOT + "/data/"
he = json.load(open(D + "search/he.json"))
NIK = re.compile(r"[֑-ׇ]")
def plain(t):
    t = re.sub(r"<small>.*?</small>", " ", t); t = re.sub(r"<[^>]+>", " ", t); t = NIK.sub("", t).replace("־", " ")
    t = re.sub(r"(?<![א-ת])[הד]['׳’](?![א-ת])", " יהוה ", t)
    t = t.replace("אלקי", "אלהי")
    return re.sub(r"[^א-ת ]", " ", t).split()
FIN = str.maketrans("ךםןףץ", "כמנפצ")
def skw(w): return re.sub("[וי]", "", w.translate(FIN))
def eq(a, b): return a == b or (len(a) > 2 and len(b) > 2 and (a[1:] == b or b[1:] == a))
def cover(words, s, c, v):
    try: t = he[s][c - 1][v - 1]
    except Exception: return 0
    if not t: return 0
    P = [skw(w) for w in t.split()]
    W = [x for x in (skw(w) for w in words if w not in ("וגו", "וגומר", "וכו")) if x]
    if not W: return 1
    best = 0
    for i in range(len(W)):
        for j in range(len(P)):
            n = 0
            while i + n < len(W) and j + n < len(P) and eq(W[i + n], P[j + n]): n += 1
            best = max(best, n)
    return best / len(W)
GEM = {ch: v for ch, v in zip("אבגדהוזחטיכלמנסעפצקרשת", [1,2,3,4,5,6,7,8,9,10,20,30,40,50,60,70,80,90,100,200,300,400])}
GEM.update({"ך": 20, "ם": 40, "ן": 50, "ף": 80, "ץ": 90})
def secnum(lbl): return tuple(sum(GEM.get(ch, 0) for ch in part) for part in (lbl or "").split(","))
def run(slug, dry, show):
    P = lambda k: f"{D}{k}/{slug}.json"
    H = json.load(open(P("midrash"))); E = json.load(open(P("midrash-en"))) if os.path.exists(P("midrash-en")) else None
    S = json.load(open(P("midrash-sec"))) if os.path.exists(P("midrash-sec")) else {}
    nch = len(he[slug])
    # pieces as a list of [c, v, he, en, sec] in order
    pieces = []
    for ci, ch in enumerate(H):
        for vi, cs in enumerate(ch or []):
            for i, x in enumerate(cs or []):
                en = E[ci][vi][i] if E and ci < len(E) and vi < len(E[ci]) and E[ci][vi] and i < len(E[ci][vi]) else ""
                pieces.append([ci + 1, vi + 1, x, en, S.get(f"{ci+1}:{vi+1}:{i}")])
    moves = []
    special = set()
    if slug == "numbers":
        # the nesi'im (Bamidbar 7): every nasi's six pesukim have the same words, so Bamidbar Rabbah 13:15–20 had been
        # laid a nasi late (Zevulun's on Reuven's day …). Each of those sections goes into its nasi's six pesukim — the
        # day (ביום …), the korban (קערה, מזרק, שניהם מלאים), the כף, the עולה, the שעיר, the שלמים — piece by piece
        # by its opening words, never going back.
        DAY = {15: 2, 16: 2, 17: 3, 18: 4, 19: 5, 20: 6}
        prev = None
        for p in pieces:
            n = secnum(p[4])
            if p[0] != 7 or len(n) != 2 or n[0] != 13 or n[1] not in DAY: continue
            start = 12 + 6 * (DAY[n[1]] - 1)
            body = re.sub(r"^\s*<b>[^<]*,[^<]*</b>", "", p[2] or "")
            lead = plain(re.split(r"[,:.;]|<small>", body, maxsplit=1)[0])
            lo = max(start, prev[1] if prev and prev[0] == n else start)
            to = next((v2 for v2 in range(lo, start + 6) if lead and cover(lead, slug, 7, v2) >= .99), None)
            if to is None: to = lo if prev and prev[0] == n else start
            prev = (n, to); special.add(id(p))
            if to != p[1]: moves.append((p, (7, to), " ".join(lead)))
    for p in pieces:
        if id(p) in special: continue
        c, v, x = p[0], p[1], p[2]
        m = re.match(r"\s*<b>(.*?)</b>(.*)", x or "", re.S)
        if not m: continue
        bold, rest = m.group(1), m.group(2)
        if not ("," in bold and len(plain(bold)) <= 3): continue          # only a section's first piece
        lead = re.split(r"[,:.;]|<small>", rest, maxsplit=1)[0]
        w = plain(lead)
        if not (2 <= len(w) <= 10) or sum(len(t) for t in w) < 8 or re.search("פתח|אמר|רבי|רב ", " ".join(w) + " "): continue
        if cover(w, slug, c, v) >= .99: continue
        hits = []
        for c2 in range(max(1, c - 2), min(nch, c + 2) + 1):
            for v2 in range(1, len(he[slug][c2 - 1]) + 1):
                if (c2, v2) != (c, v) and cover(w, slug, c2, v2) >= .99: hits.append((c2, v2))
        if not hits or len(hits) > 2: continue
        to = min(hits, key=lambda h: abs((h[0] - c) * 1000 + h[1] - v))
        moves.append((p, to, " ".join(w)))
    # …and only where its chapter of sections fits among the sections around that pasuk (the others left where they are): a quotation
    # of another pasuk's words in a section that belongs where it is (Vayikra Rabbah 3:5 on the bird offering, Shemot
    # Rabbah 12:3 "נטה ידך" of the hail) stays
    def isfirst(q):
        mm = re.match(r"\s*<b>(.*?)</b>", q[2] or "")
        return bool(q[4] and mm and "," in mm.group(1) and len(plain(mm.group(1))) <= 3)
    nes = [m for m in moves if id(m[0]) in special]; moves = [m for m in moves if id(m[0]) not in special]
    movers = {id(p) for p, _, _ in moves} | special
    fixed = [(q[0], q[1], secnum(q[4])) for q in pieces if isfirst(q) and id(q) not in movers]
    def fits(p, to):
        n = secnum(p[4])[:1]                       # (by the chapter of sections: within one, the order is what's put right)
        before = [x[2][:1] for x in fixed if (x[0], x[1]) < to]; after = [x[2][:1] for x in fixed if (x[0], x[1]) > to]
        return (not before or before[-1] <= n) and (not after or n <= after[0])
    if show:
        for p, to, w in moves:
            if not fits(p, to): print(f"  ({slug} {p[0]}:{p[1]} -/-> {to[0]}:{to[1]}  [{p[4]}]  {w[:60]} — out of order there, left)")
    moves = [m for m in moves if fits(m[0], m[1])] + nes
    for p, to, w in moves:
        if show: print(f"  {slug} {p[0]}:{p[1]} → {to[0]}:{to[1]}  [{p[4]}]  {w[:60]}")
        p[0], p[1] = to
    print(slug, "moved", len(moves))
    if dry or not moves: return len(moves)
    # put back, each pasuk's pieces in their order — a moved piece among the others by its section's number
    by = {}
    for k, p in enumerate(pieces): by.setdefault((p[0], p[1]), []).append((k, p))
    moved = {id(p) for p, _, _ in moves}
    H2 = [[[] for _ in ch] for ch in H]; E2 = [[[] for _ in ch] for ch in H] if E is not None else None; S2 = {}
    for (c, v), lst in by.items():
        stay = [p for _, p in lst if id(p) not in moved]; mv = [p for _, p in lst if id(p) in moved]
        for p in sorted(mv, key=lambda q: secnum(q[4])):
            at = next((i for i, q in enumerate(stay) if q[4] and secnum(q[4]) > secnum(p[4])), len(stay))
            stay.insert(at, p)
        for i, p in enumerate(stay):
            H2[c - 1][v - 1].append(p[2])
            if E2 is not None: E2[c - 1][v - 1].append(p[3])
            if p[4] is not None: S2[f"{c}:{v}:{i}"] = p[4]
    dump = lambda path, o: open(path, "w", encoding="utf-8").write(json.dumps(o, ensure_ascii=False, separators=(",", ":")))
    dump(P("midrash"), H2)
    if E2 is not None: dump(P("midrash-en"), E2)
    if S: dump(P("midrash-sec"), S2)
    # the Find box's plain copy of the midrash
    sp = f"{D}search/c/midrash/{slug}.json"
    if os.path.exists(sp):
        import importlib.util
        TAAM = re.compile("[\u0591-\u05bd\u05bf-\u05c7]")
        def he_norm(t):
            t = re.sub(r"<br\s*/?>", " ", t); t = re.sub(r"<[^>]+>", "", t); t = re.sub(r"&[a-z]+;", " ", t)
            t = t.replace("\u05be", " "); t = TAAM.sub("", t); t = re.sub("[\u05f4\"\u05f3'`]", "", t)
            return re.sub(r"\s+", " ", re.sub(r"[^א-ת\s]", " ", t)).strip()
        dump(sp, [[[he_norm(x) for x in v] for v in ch] for ch in H2])
    return len(moves)
if __name__ == "__main__":
    dry, show = "--dry" in sys.argv, "--show" in sys.argv
    slugs = [a for a in sys.argv[1:] if not a.startswith("--")] or sorted(f[:-5] for f in os.listdir(D + "midrash"))
    print("total", sum(run(s, dry, show) for s in slugs))
