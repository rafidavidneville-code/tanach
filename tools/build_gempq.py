"""data/gemara/<masechet>/pq.json — the pesukim the Gemara quotes, so that they can be links (the owner, 29 Dec 2026:
"When the Gemara quotes a possuk it should be linked as with in meforshim"): {amud: {sefer: [[from, letters, perek, pasuk
(, to pasuk)], …]}} — from: the letter of the amud's Gemara the quoted words begin at.

The words in the Gemara's own quotation marks (״ … ״) are looked for in the pesukim that Sefaria's English names for that
piece — (Exodus 19:17) — then in those of the pieces around it, then, three words or more, in all of Tanach (if they are
in one place only). They must be the pasuk's words, one after another; ו / י, final letters and ה׳ don't count, and a
letter in front of the first may be missing.
Run after build_gemara.py:  python3 tools/build_gempq.py [masechet …] [--show amud]"""
import collections, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = ROOT + "/data/"
HE = json.load(open(D + "search/he.json", encoding="utf-8")); IX = json.load(open(D + "gemara/index.json", encoding="utf-8"))
NIK = re.compile(r"[\u0591-\u05bd\u05bf-\u05c7]"); FIN = str.maketrans("ךםןףץ", "כמנפצ")
BOOKS = {"Genesis": "genesis", "Exodus": "exodus", "Leviticus": "leviticus", "Numbers": "numbers", "Deuteronomy": "deuteronomy", "Joshua": "joshua", "Judges": "judges",
         "I Samuel": "i-samuel", "II Samuel": "ii-samuel", "I Kings": "i-kings", "II Kings": "ii-kings", "Isaiah": "isaiah", "Jeremiah": "jeremiah", "Ezekiel": "ezekiel", "Hosea": "hosea", "Joel": "joel",
         "Amos": "amos", "Obadiah": "obadiah", "Jonah": "jonah", "Micah": "micah", "Nahum": "nahum", "Habakkuk": "habakkuk", "Zephaniah": "zephaniah", "Haggai": "haggai", "Zechariah": "zechariah",
         "Malachi": "malachi", "Psalms": "psalms", "Psalm": "psalms", "Proverbs": "proverbs", "Job": "job", "Song of Songs": "song-of-songs", "Ruth": "ruth", "Lamentations": "lamentations",
         "Ecclesiastes": "ecclesiastes", "Esther": "esther", "Daniel": "daniel", "Ezra": "ezra", "Nehemiah": "nehemiah", "I Chronicles": "i-chronicles", "II Chronicles": "ii-chronicles"}
REF = re.compile(r"\b(" + "|".join(sorted(BOOKS, key=len, reverse=True)) + r") (\d+):(\d+)(?:\s*[–—-]\s*(?:(\d+):)?(\d+))?((?:, ?\d+(?!:)(?:[–-]\d+)?)*)")
isL = lambda c: "\u05d0" <= c <= "\u05ea"
def sk(w): x = w.translate(FIN); return x[0] + re.sub("[וי]", "", x[1:]) if x else x
def words(t):
    t = NIK.sub("", t.replace("\u05be", " ")); t = re.sub(r"(?<![א-ת])([ולבכמשהד]{0,2})ה['׳](?![א-ת])", r"\1יהוה", t); t = t.replace("אלקי", "אלהי").replace("אלקים", "אלהים")
    t = re.sub(r"(?<![א-ת])(?:וגו|וכו|וגומר|וכולי)['׳]?(?![א-ת])", " \u2026 ", t)
    return [w for w in re.findall(r"[א-ת]+|\u2026", re.sub(r"['׳\"״]", "", t))]
PAS, TRI, MISS = {}, collections.defaultdict(list), []
for s, chs in HE.items():
    for ci, vs in enumerate(chs):
        for vi, t in enumerate(vs):
            if not t: continue
            W = [sk(w) for w in t.split()]; PAS[(s, ci + 1, vi + 1)] = W
            for j in range(len(W) - 2): TRI[(W[j], W[j + 1], W[j + 2])].append((s, ci + 1, vi + 1))
def same(a, b, first, alone=False):
    if a == b: return True
    if alone: return len(a) > 1 and b[1:] == a and b[0] in "וכלבמשה"
    return (first and len(a) > 1 and len(b) > 2 and (b[1:] == a or a[1:] == b)) or (len(a) > 4 and len(b) > 4 and a[:-1] == b[:-1])
def score(W, key):
    """how much of the words is in the pasuk, one after another (… : a jump on)"""
    P = PAS.get(key[:3])
    if not P: return 0
    for x in range(key[2] + 1, (key[3] if len(key) > 3 else 0) + 1): P = P + PAS.get((key[0], key[1], x), [])
    segs, cur = [], []
    for w in W:
        if w == "\u2026":
            if cur: segs.append(cur); cur = []
        else: cur.append(sk(w))
    if cur: segs.append(cur)
    n = sum(map(len, segs)); got = 0; at = 0
    if not n: return 0
    for S in segs:
        best = (0, 0)
        for j in range(at, len(P)):
            for i0 in range(0, min(2, len(S))):
                k = miss = hit = skip = 0; i = i0
                while i < len(S) and j + k < len(P):
                    if same(S[i], P[j + k], i == 0, n == 1): hit += 1; i += 1; k += 1
                    elif hit and not skip and j + k + 1 < len(P) and same(S[i], P[j + k + 1], False): skip = 1; hit += 1; i += 1; k += 2      # (a word written one way and read another: both are in the text)
                    elif miss == 0 and hit and i + 1 < len(S) and j + k + 1 < len(P) and same(S[i + 1], P[j + k + 1], False): miss = 1; i += 1; k += 1
                    elif miss == 0 and hit > 1 and i + 1 < len(S) and same(S[i + 1], P[j + k], True): miss = 1; i += 1
                    else: break
                if hit > best[0]: best = (hit, j + k)
        got += best[0]
        if best[0]: at = best[1]
    return got / n
def quotes(t):
    """the words in quotation marks → [(first letter, letters, text)]"""
    out, on, n, buf = [], None, 0, ""
    L = len(t)
    def nxt(i):
        i += 1
        while i < L and NIK.match(t[i]): i += 1
        return t[i] if i < L else " "
    def prv(i):
        i -= 1
        while i >= 0 and NIK.match(t[i]): i -= 1
        return t[i] if i >= 0 else " "
    for i, c in enumerate(t):
        if c in "״“”":
            if on is None:
                if not isL(nxt(i)): continue
                if isL(prv(i)):
                    m = re.match(r"[\u0591-\u05c7]*(?:[א-ת][\u0591-\u05c7]*){1,2}(?![א-ת\u0591-\u05c7״])", t[i + 1:]); w0 = re.search(r"[א-ת\u0591-\u05c7]*$", t[:i]).group(0)
                    if m and len(NIK.sub("", w0)) > 2: continue               # (an abbreviation)
                on, buf = n, ""; continue
            if isL(nxt(i)) and isL(prv(i)): continue
            if n > on: out.append((on, n - on, buf))
            on = None; continue
        if on is not None: buf += c
        if isL(c): n += 1
    return out, n
def refs(e):
    out = []
    for m in REF.finditer(e or ""):
        s, c, v = BOOKS[m[1]], int(m[2]), int(m[3]); out.append((s, c, v))
        if m[5]:
            c2, v2 = int(m[4] or c), int(m[5])
            if c2 == c and v < v2 < v + 30: out += [(s, c, x) for x in range(v + 1, v2 + 1)]
            elif c2 == c + 1: out += [(s, c, x) for x in range(v + 1, v + 12)] + [(s, c2, x) for x in range(1, v2 + 1)]
        for x in re.findall(r"\d+", m[6] or ""): out.append((s, c, int(x)))
    return [r for r in out if r in PAS]
def amud(G, E, stat, show):
    base, Q, R = 0, [], [refs(e) for e in (E or [])] + [[]] * max(0, len(G) - len(E or []))
    for i, h in enumerate(G):
        t = re.sub(r"<[^>]*>", "", h or "").replace("&nbsp;", " ").replace("&quot;", '"'); q, n = quotes(t); Q += [[i, base + a, k, words(x), x, None] for a, k, x in q]; base += n
    used = collections.Counter()
    def good(W, sc):
        n = len([w for w in W if w != "\u2026"]); return sc >= (1 if n < 4 else .74)
    # 1. the pesukim named for the piece itself, each for its own quotation first
    for x in Q:
        W = x[3]; n = len([w for w in W if w != "\u2026"]); l = sum(len(w) for w in W if w != "\u2026")
        if not n: continue
        c = [(score(W, r), -used[r], -k, r) for k, r in enumerate(dict.fromkeys(R[x[0]]))]
        c = [y for y in c if good(W, y[0]) and (l > 2)]
        if c: b = max(c, key=lambda y: (y[0], y[1], y[2])); x[5] = b[3]; used[b[3]] += 1
    # (several pesukim one after another in one quotation)
    for x in Q:
        W = [w for w in x[3] if w != "\u2026"]
        if x[5] or len(W) < 6: continue
        best = None
        for r in dict.fromkeys(R[x[0]]):
            for z in (1, 2, 3, 4):
                k = r[:3] + (r[2] + z,)
                if k[:2] + (k[3],) not in PAS: break
                q = score(x[3], k)
                if q >= .8 and (best is None or q > best[0] + .05): best = (q, k)
        if best: x[5] = best[1]; stat["range"] += 1
    # 2. those of the pieces around it (and what's been quoted on this amud already)
    for x in Q:
        W = x[3]; n = len([w for w in W if w != "\u2026"]); l = sum(len(w) for w in W if w != "\u2026")
        if x[5] or not n: continue
        near = []
        for d in (1, 2, 3, 4):
            for j in (x[0] - d, x[0] + d):
                if 0 <= j < len(R): near += [(d, r) for r in R[j]]
        near += [(0, y[5]) for y in Q if y[5] and y[0] == x[0]]
        c = [(score(W, r), -d, r) for d, r in near]; c = [y for y in c if y[0] >= (1 if n < 5 else .8) and (n > 1 or (l > 3 and y[1] >= -1))]
        if c: x[5] = max(c)[2]; stat["near"] += 1
    # 3. anywhere in Tanach, if it's in one place
    for x in Q:
        W = [w for w in x[3] if w != "\u2026"]
        if x[5] or len(W) < 3 or sum(map(len, W)) < 10: continue
        K = [sk(w) for w in W]; cand = collections.Counter()
        for j in range(len(K) - 2):
            for p in set(TRI.get(tuple(K[j:j + 3]), ())): cand[p] += 1
        l = [p for p, k in cand.most_common(12) if score(x[3], p) >= (1 if len(W) < 5 else .8)]
        here = {(y[5][0], y[5][1]) for y in Q if y[5]}; l2 = l if len(l) == 1 else [p for p in l if (p[0], p[1]) in here]
        if len(l2) == 1: x[5] = l2[0]; stat["all"] += 1
    out = {}
    for x in Q:
        stat["q"] += 1; named = bool(R[x[0]])
        if x[5]: stat["ok"] += 1; out.setdefault(x[5][0], []).append([x[1], x[2]] + list(x[5][1:]))
        elif named: stat["miss"] += 1; MISS.append((NIK.sub("", x[4])[:60], R[x[0]][:3]))
        if show: print("  ", x[1], x[2], NIK.sub("", x[4])[:60], "→", x[5], "" if x[5] else ("named: " + str(R[x[0]][:4]) if named else ""))
    return out
def main():
    a = sys.argv[1:]; show = a[a.index("--show") + 1] if "--show" in a else None; ms = [x for x in a if x in IX["m"]] or list(IX["m"]); tot = collections.Counter(); size = 0
    for m in ms:
        p = D + f"gemara/{m}/"; out = {}; stat = collections.Counter()
        for f in sorted((x for x in os.listdir(p) if re.fullmatch(r"\d+\.json", x)), key=lambda x: int(x[:-5])):
            J = json.load(open(p + f, encoding="utf-8")); E = json.load(open(p + "en/" + f, encoding="utf-8")) if os.path.exists(p + "en/" + f) else {}
            for d, x in J.items():
                if show and d != show: continue
                r = amud(x["g"], E.get(d), stat, bool(show))
                if r: out[d] = r
        tot.update(stat)
        if not show: s = json.dumps(out, separators=(",", ":")); size += len(s); open(p + "pq.json", "w").write(s); print(f"{m}: {stat['ok']} of {stat['q']} quotations are pesukim; {stat['miss']} more where a pasuk is named")
    print(dict(tot), size)
if __name__ == "__main__": main()
