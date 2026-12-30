"""Cutting a piece of midrash where it goes on to another pasuk (the owner, 29 Dec 2026: "Ensure that all midrashim are on the
right possukim eg seperate them further than just their perakim and halachot"). Used by split_midrash.py (Midrash Rabbah,
Tehillim, Mishlei, Shmuel), build_yalkut.py and build_tanchuma.py.

In the Hebrew a new dibbur hamatchil is the words of a pasuk opening a sentence — after a full stop, or after "דבר אחר", or
after the pasuk's own reference — and closing a clause; not words a verse is quoted with (שנאמר …), nor a pasuk said again at
the end of the derasha. Where there is English, it is cut at the same dibbur hamatchil: the quotations that open its sentences
are matched to the Hebrew ones by the words of the pasuk in English, the headings the translators put (“…” (Shemot 1:7).), the
verses quoted on either side and where they stand; a cut whose English isn't found with certainty is not made."""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = ROOT + "/data/"
J = lambda p: json.load(open(D + p, encoding="utf-8"))
HE, EN, MT, IDX = J("search/he.json"), J("search/en.json"), J("search/en-metsudah.json"), J("index.json")
NIK = re.compile(r"[\u0591-\u05bd\u05bf-\u05c7]"); FIN = str.maketrans("ךםןףץ", "כמנפצ")
sk = lambda w: (lambda x: x[0] + re.sub("[וי]", "", x[1:]) if x else x)(w.translate(FIN))
LET = "א-ת\u05b0-\u05bd\u05bf-\u05c7\u0591-\u05af"
TOK = re.compile(rf"<small>.*?</small>|<[^>]+>|\([^()]{{0,80}}\)|\[[^\[\]]{{0,90}}\]|[א-ת][{LET}]*(?:['׳\"״][{LET}]*)*|[^\s]", re.S)
GEM = dict(zip("אבגדהוזחטיכלמנסעפצקרשת", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400]))
num = lambda w: sum(GEM.get(c, 0) for c in w.translate(FIN))
def norm(s):
    w = NIK.sub("", s)
    if re.fullmatch(r"[ולבכמש]{0,2}[הד]['׳]", w): w = w[:-2] + "יהוה"
    return re.sub(r"[\"״'׳]", "", w).replace("אלקי", "אלהי").replace("אלקים", "אלהים")
def toks(t):
    """[kind, text, from, to]: w a word, r a reference in brackets, x other brackets, t a tag, p punctuation"""
    out = []
    for m in TOK.finditer(t):
        s = m.group(0)
        if s.startswith("<small>"): out.append(("r" if re.search("[א-ת]", s) else "x", s, m.start(), m.end()))
        elif s[0] == "<": out.append(("t", s, m.start(), m.end()))
        elif s[0] in "([" and len(s) > 1: out.append(("r" if s[0] == "(" and re.fullmatch(r"\([א-ת\"'״׳, ־\-]{2,40}\)", NIK.sub("", s)) else "x", s, m.start(), m.end()))
        elif "א" <= s[0] <= "ת": out.append(("w", norm(s), m.start(), m.end()))
        elif s in "־\u200f\u200e|׀": continue
        else: out.append(("p", s, m.start(), m.end()))
    return out
WG = {"וגו", "וגומר", "וכו", "וכולי", "גו", "כו", "וגמר"}
STOPPERS = {"זה", "זו", "אלו", "אילו", "אמר", "א", "ר", "רבי", "מהו", "מה", "דבר", "כנגד", "לפי", "מלמד", "אימתי", "למה", "כיצד", "בשעה", "מי", "היא", "הוא", "על", "כשם", "מדבר", "רב", "אין", "שהיה", "שהיו", "כמה", "מאי", "אף", "בא", "תני", "תנא", "דרש", "ואין", "הם", "הן", "זהו", "כלומר", "אמרו", "וכי", "מכאן", "ללמדך", "שני", "שתי", "ד", "עתיד"}
CITE = {"שנאמר", "נאמר", "ונאמר", "דכתיב", "כתיב", "וכתיב", "כדכתיב", "כתוב", "הכתוב", "שכתוב", "ככתוב", "וכתוב", "ואומר", "אומר", "לומר", "קרא", "הוי", "הוה", "כמו", "דתימא", "שם", "מהו", "מאי", "וכן", "כגון", "פסוק", "פתח", "בתריה", "אחריו", "סיפיה", "לכך", "לפיכך", "נקרא", "קראו", "מקים", "לקים"}
LIT = {"את", "כל", "אל", "על", "כי", "לא", "אשר", "אם", "גם", "הוא", "היא", "עד", "מן", "לו", "לי", "לך", "אני", "אתה", "זה", "בו", "בה", "כן", "ולא", "מה", "מי", "יהוה", "אלהים", "אמר", "ויאמר", "בן", "איש", "היה", "יש", "אין"}
def eq(a, b, first): return a == b or (first and len(a) > 2 and len(b) > 2 and (a[1:] == b or b[1:] == a))
def pre(a, b): return (a[1:] == b and a[:1] in "והבלכמש" and b != "") or (b[1:] == a and b[:1] in "והבלכמש" and a != "")
class Book:
    """a sefer's pesukim as skeletons, in one row"""
    def __init__(s, slug):
        s.slug = slug; s.at = [(c + 1, v + 1) for c, ch in enumerate(HE[slug]) for v in range(len(ch))]; s.ix = {k: i for i, k in enumerate(s.at)}
        s.P = [[sk(norm(w)) for w in (HE[slug][c - 1][v - 1] or "").split() if w not in ("פ", "ס")] for c, v in s.at]
        s.by = {}
        for i, P in enumerate(s.P):
            for w in set(P): s.by.setdefault(w, []).append(i)
        s.en = IDX["books"][slug]["en"].replace("\u00a0", " "); s.he = IDX["books"][slug]["he"].replace("״", "").replace('"', "")
    def hit(s, R, i):
        """how many of the words R, from the first, stand together in pasuk i, and where"""
        best = (0, 0); P = s.P[i]
        for j in range(len(P)):
            k = 0
            while k < len(R) and j + k < len(P) and eq(R[k], P[j + k], k == 0): k += 1
            if not k and R and pre(R[0], P[j]):                                 # (כי תבאו for וכי תבאו: with words enough after it)
                k = 1
                while k < len(R) and j + k < len(P) and R[k] == P[j + k]: k += 1
                if k < 3: k = 0
            if k > best[0]: best = (k, j)
        return best
def refat(t, bk, cur):
    """(בראשית לז, כו) → (37, 26) if it is of this sefer ("שם" too), else None; another sefer's → 0"""
    x = NIK.sub("", re.sub("<[^>]+>|[()]", "", t)).replace("־", " ").strip(); m = re.fullmatch(r"(.*?)\s*([א-ת]{1,2}[\"״]?[א-ת]?)['׳]?\s*[, ]\s*([א-ת]{1,2}[\"״]?[א-ת]?)['׳]?(?:\s*[-–].*)?", x)
    if not m: return 0
    b = re.sub(r"[\"״'׳]", "", m[1]).strip()
    if b not in (bk.he, "שם") and b != bk.he.replace("י", ""): return 0
    return num(re.sub("[^א-ת]", "", m[2])), num(re.sub("[^א-ת]", "", m[3]))
def lemmas(h, bk, cur, lo, hi, loose=False, back=6):
    """the dibburei hamatchil that open a sentence inside h: [{p: where to cut, a, b: the words, i: its pasuk (index), n, da: after דבר אחר}]
    cur: the pasuk the piece is on; lo … hi: how far it may go"""
    T = toks(h); W = [k for k, t in enumerate(T) if t[0] == "w"]; out = []; at = cur
    if not W: return out
    head = 0                                            # (what opens the piece: its number and its own dibbur hamatchil)
    for q, k in enumerate(W):
        if q == 0: continue
        # what stands before it
        j = k - 1; da = None; ref = None
        while j >= 0 and T[j][0] == "t" and T[j][1] not in ("<br>",): j -= 1
        if j >= 1 and T[j][0] == "p" and T[j][1] in ":," and T[j - 1][0] == "r": ref = j - 1; j -= 2
        elif j >= 0 and T[j][0] == "r": ref = j; j -= 1
        jj = j
        if jj >= 0 and T[jj][0] == "p" and T[jj][1] in ",:": jj -= 1
        if jj >= 1 and T[jj][0] == "w" and T[jj][1] == "אחר" and T[jj - 1][0] == "w" and T[jj - 1][1] == "דבר": da = jj - 1; j = jj - 2
        elif jj >= 0 and T[jj][0] == "w" and T[jj][1] in ("דא",) : da = jj; j = jj - 1
        while j >= 0 and T[j][0] == "t" and T[j][1] != "<br>": j -= 1
        if j >= 0 and not (T[j][0] == "p" and T[j][1] in ".?!:" or T[j][0] == "t" or (T[j][0] in "rx" and j and T[j - 1][0] == "p" and T[j - 1][1] in ".")): continue
        if j >= 0 and T[j][1] == ":" and not da:         # a colon ends a paragraph in some of them; after words of quoting it doesn't
            b4 = [T[x][1] for x in range(max(0, j - 4), j) if T[x][0] == "w"]
            if not loose or not b4 or any(x in CITE for x in b4[-2:]): continue
        if ref is not None:
            r = refat(T[ref][1], bk, at)
            if not r: continue
        # the clause
        R = []; x = k
        while x < len(T) and T[x][0] == "w" and len(R) < 18: R.append(T[x][1]); x += 1
        full = x >= len(T) or T[x][0] != "w"; wg = False
        while R and R[-1] in WG: R.pop(); wg = True
        if not R: continue
        S = [sk(w) for w in R]; cand = {}
        key = S[1] if len(S) > 1 else S[0]
        for i in set(bk.by.get(key, [])) | set(bk.by.get(S[0], [])) | (set(bk.by.get(S[2], [])) if len(S) > 2 else set()):
            if lo <= i <= hi: cand[i] = bk.hit(S, i)
        cand = {i: v for i, v in cand.items() if v[0] >= (1 if len(S) == 1 else 2)}
        if not cand: continue
        m = max(v[0] for v in cand.values()); whole = m == len(S)
        if not whole and not (m >= 4 and m >= .7 * len(S) and full) and not (loose and m >= 2 and R[m] in STOPPERS): continue
        if whole and not full: continue
        words = R[:m]; heavy = [w for w in words if w not in LIT]
        if m == 1 and not (da is not None or ref is not None): continue
        if not heavy and m < 3: continue
        if sum(map(len, words)) < 6 and da is None and ref is None: continue
        ok = [i for i, v in cand.items() if v[0] == m]
        if ref is not None:
            if r not in bk.ix or bk.ix[r] not in ok: continue
            i = bk.ix[r]
        else:
            def cost(i):
                d = i - at
                return d if d >= 0 else 2 * -d + (4 if da is not None else 9)
            i = min(ok, key=cost)
            if i < at and not (da is not None or m >= 4) : continue
            if i < at - back: continue
            if len(ok) > 3 and i != at and m < 4: continue          # (words said again and again: וידבר ה׳ אל משה)
        c0 = da if da is not None else ref if ref is not None else k
        e = T[W[q + m - 1]][3]; out.append({"p": T[c0][2], "a": T[k][2], "b": e, "i": i, "n": m, "da": da is not None, "ref": ref is not None, "w": words, "q": q, "j": bk.hit([sk(w) for w in words], i)[1]}); at = max(at, i) if i >= at else i
    # words enough to each
    n = len(W); keep = []
    for x, l in enumerate(out):
        nx = out[x + 1]["q"] if x + 1 < len(out) else n
        l["len"] = nx - l["q"] - l["n"]
    return out
# ── English ──
STOP = set("""a an the and or of to in on at by for with from as is was were be been are am it its this that these those he she they them his her their him i you your we our us my me who whom which what when where why how not no nor but so than then there here thus also all any each every unto upon into out up down over said say says saying shall will would should may might can could let o oh lo behold yea ye thee thou thy thine hath hast doth did do does done one had has have""".split())
SAME = {"elokim": "god", "elohim": "god", "eloki": "god", "hashem": "lord", "adonai": "lord", "adonoy": "lord", "heavens": "heaven", "skies": "heaven", "sky": "heaven", "land": "earth", "ground": "earth", "began": "begin", "beginning": "begin", "yisrael": "israel", "israelites": "israel", "yisraelites": "israel", "moshe": "moses", "avraham": "abraham", "yaakov": "jacob", "yitzchak": "isaac", "yitzhak": "isaac", "yosef": "joseph", "yoseif": "joseph", "mitzrayim": "egypt", "mitzrim": "egypt", "mitzri": "egypt", "egyptians": "egypt", "egyptian": "egypt", "paroh": "pharaoh", "paro": "pharaoh", "aharon": "aaron", "beheld": "see", "saw": "see", "seen": "see", "seeing": "see", "made": "make", "making": "make", "spoke": "speak", "spake": "speak", "spoken": "speak", "went": "go", "gone": "go", "came": "come", "took": "take", "taken": "take", "gave": "give", "given": "give", "brought": "bring", "sent": "send", "bore": "bear", "born": "bear", "begot": "bear", "begotten": "bear", "died": "die", "dead": "die", "built": "build", "ate": "eat", "eaten": "eat", "knew": "know", "known": "know", "men": "man", "women": "woman", "children": "child", "sons": "child", "son": "child", "brothers": "brother", "brethren": "brother", "house": "house", "household": "house", "households": "house", "daughters": "daughter", "tent": "tent", "nations": "nation", "people": "nation", "peoples": "nation", "slew": "kill", "killed": "kill", "smote": "strike", "struck": "strike", "beat": "strike", "maiden": "girl", "handmaid": "maidservant", "bondwoman": "maidservant"}
def stem(w):
    for suf in ("ings", "ing", "eth", "ied", "ies", "ed", "es", "s"):
        if len(w) > len(suf) + 2 and w.endswith(suf): w = w[:-len(suf)] + ("y" if suf in ("ied", "ies") else ""); break
    return w[:-1] if len(w) > 3 and w[-1] == "e" else w
def ew(t, all_=False):
    t = re.sub(r"<[^>]+>", " ", t or "").lower().replace("ḥ", "ch").replace("ẖ", "ch").replace("ā", "a"); t = re.sub(r"[’'ʼ]s\b", "", t); out = []
    for w in re.findall(r"[a-z]+", t):
        w = SAME.get(w, w)
        if not all_ and (w in STOP or len(w) < 2): continue
        out.append(stem(w))
    return out
HEADQ = r"(?:Another (?:matter|interpretation|explanation|approach|version|view)|Alternatively|Another matter, regarding|Davar aḥer|An alternative (?:matter|interpretation|explanation))[^“”.]{0,28}?"
ENQ = re.compile(rf"((?:{HEADQ})?)((?:<b>|<i>|\s|\[)*)“([^”]{{1,900}})”?"); ENDA = re.compile(rf"({HEADQ})()([^“”]{{2,60}}?)(?=[,–—(“]|:\s)")
BRK = re.compile(r"(?:^|[.?!:;][”’)\]]*\s+|<br>\s*|</b>\s*|[”’]\s+|–\s+|\)\s+)(?=(?:<br>|\s)*(?:<b>|<i>|\[|\s)*(?:“|Another|Alternativ|Davar|An alternative))")
HEADL = re.compile(r"(?:Another (?:thing|matter|interpretation|explanation|approach|opinion|version|teaching)|Alternatively)[,:.]?\s*(?:is|that)?\s*", re.I)
BRL = re.compile(r"(?:^|[.?!][\"')\]]*\s+|<br>\s*|[.?!][\"']\s*)(?=[\"'“A-Z<(\[])")
HEADI = re.compile(r"(?:Another|A further|Still another) (?:comment|explanation|interpretation|matter|thought|example)(?: (?:up)?on| of| concerning)?(?: the (?:words?|verse|phrase|meaning of))?\s*[:,.]?\s*", re.I)
def encuts_it(e):
    """Berman's Tanchuma: a pasuk's words are in italics, a siman's opening in bold"""
    out = []; seen = set()
    for m in re.finditer(r"(?:^|[.?!:][\"”’')\]]*(?:</[bi]>)?\s+|<br>\s*|\)\.?\s+|[.?!]</[bi]>\s*)(?=(?:<b>|<i>|Another|A further|Still another|\[<i>|“<i>))", e):
        p = m.end()
        if p in seen: continue
        seen.add(p); a = HEADI.match(e, p); x = a.end() if a and a.end() > p + 8 else p; q = re.match(r"\s*\[?“?(?:<b>|<i>)+(.{2,500}?)(?:</b>|</i>)", e[x:])
        if not q and x == p: continue
        end = x + (q.end() if q else 0); b = re.match(r"[\s.,;:]*\(([A-Z][A-Za-z’' ]+?)\s+(\d+):(\d+)[^)]*\)", e[end:end + 60]) or (q and re.search(r"\(([A-Z][A-Za-z’' ]+?)\s+(\d+):(\d+)[^)]*\)", q[1])); cited = (b[1].strip(), int(b[2]), int(b[3])) if b else None
        out.append({"p": p, "q": re.sub(r"\([^()]*\d[^()]*\)|<[^>]+>|\[[^\]]*\]", " ", q[1]) if q else e[x:x + 60], "da": x > p, "head": None, "cited": cited, "dash": bool(q), "end": end, "br": p == 0 or bool(re.search(r"<br>\s*$", e[max(0, p - 12):p]))})
    return out
def encuts(e, bk, loose=False):
    """where the English can be cut: [{p, q: the quoted words, da, head: (c, v) of a heading}]
    loose: a translation that doesn't always put the pasuk's words in quotation marks — every sentence, by its first words"""
    if loose == "it": return encuts_it(e)
    if loose:
        out = []; seen = set()
        for m in BRL.finditer(e):
            p = m.end()
            t = re.match(r"(?:<br>|\s)+", e[p:]); p += t.end() if t else 0
            if p in seen or p >= len(e) - 12: continue
            seen.add(p); a = HEADL.match(e, p); x = a.end() if a else p; b = re.match(r"\s*\(([A-Z][A-Za-z’' ]+?)\s+(\d+):(\d+)[^)]*\)[,:]?\s*", e[x:x + 60]); cited = (b[1].strip(), int(b[2]), int(b[3])) if b else None
            if b: x += b.end()
            z = re.match(r"[\"'“](.{2,400}?)[\"'”](?=[\s,.:;–—-]|$)", e[x:x + 420]); q = z[1] if z else " ".join(re.sub(r"<[^>]+>", " ", e[x:x + 140]).split()[:14])
            out.append({"p": p, "q": q, "da": bool(a), "head": None, "cited": cited, "dash": bool(z), "end": x + (z.end() if z else 0), "br": p == 0 or bool(re.search(r"<br>\s*$", e[max(0, p - 12):p]))})
        return out
    out = []; seen = set()
    for m in BRK.finditer(e):
        p = m.end()
        while True:
            t = re.match(r"(?:<br>|\s)+", e[p:])
            if not t: break
            p += t.end()
        if p in seen: continue
        seen.add(p); q = ENQ.match(e, p) or ENDA.match(e, p)
        if not q: continue
        qt = q[3]; end = q.end(); hd = None; cited = None
        r = re.match(rf"[\s.,]*\(([A-Z][A-Za-z’' ]+?)\s+(\d+):(\d+)[^)]*\)", e[end:end + 60])
        if r: cited = (r[1].strip(), int(r[2]), int(r[3]))
        if cited and cited[0] == bk.en and "<b>" in q[2]: hd = cited[1:]
        aft = re.sub(r"<[^>]+>", "", e[end:end + 12]).lstrip(" .,”")
        out.append({"p": p, "q": re.sub(r"\[[^\]]*\]|<i>.*?</i>|<[^>]+>", " ", qt), "da": bool(q[1]), "head": hd, "cited": cited, "dash": aft[:1] in "–—-" and aft != "", "end": end, "br": p == 0 or bool(re.search(r"<br>\s*$", e[max(0, p - 12):p]))})
    return out
CH = re.compile(r"<small>\([^)<]*?([א-ת]{1,4})[\s,]+([א-ת\"'״׳]{1,5})\)</small>|\([^()<]*?\s([א-ת]{1,4})[\s,]+([א-ת\"'״׳]{1,5})\)"); CE = re.compile(r"\((?:[^()]*?\s)?(\d{1,3}):(\d{1,3})(?:[–-]\d+)?[^()]*\)")
def cites_he(h): t = NIK.sub(lambda m: "\u0001", h); return [(m.start(), (num(re.sub("[^א-ת]", "", m[1] or m[3])), num(re.sub("[^א-ת]", "", m[2] or m[4])))) for m in CH.finditer(t)]
def cites_en(e): return [(m.start(), (int(m[1]), int(m[2]))) for m in CE.finditer(e)]
def lcs(a, b):
    n, m = len(a), len(b); dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1): dp[i][j] = 1 + dp[i + 1][j + 1] if a[i] == b[j] else max(dp[i + 1][j], dp[i][j + 1])
    out, i, j = [], 0, 0
    while i < n and j < m:
        if a[i] == b[j]: out.append((i, j)); i += 1; j += 1
        elif dp[i + 1][j] >= dp[i][j + 1]: i += 1
        else: j += 1
    return out
TLH = {"א": "", "ע": "", "ב": "B", "ג": "G", "ד": "D", "ה": "", "ו": "", "ז": "Z", "ח": "H", "ט": "T", "י": "", "כ": "K", "ל": "L", "מ": "M", "נ": "N", "ס": "S", "פ": "P", "צ": "Z", "ק": "K", "ר": "R", "ש": "S", "ת": "T"}
def tlit(w, e):
    """a name (or a word given as it sounds): the same consonants"""
    x = "".join(TLH[c] for c in w.translate(FIN)); y = e
    for a, b in (("sh", "S"), ("ch", "H"), ("kh", "H"), ("tz", "Z"), ("ts", "Z"), ("ph", "P"), ("th", "T"), ("ck", "K")): y = y.replace(a, b)
    y = re.sub(r"[aeiouyhw]", "", y); y = "".join({"f": "P", "p": "P", "v": "B", "b": "B", "c": "K", "k": "K", "q": "K", "x": "K", "j": "G", "s": "S", "z": "Z", "t": "T", "d": "D", "g": "G", "l": "L", "m": "M", "n": "N", "r": "R"}.get(c, c) for c in y); y = re.sub(r"(.)\1", r"\1", y); x = re.sub(r"(.)\1", r"\1", x)
    return len(y) >= 2 and (x == y or x[1:] == y or x.replace("H", "K") == y.replace("H", "K") or x[1:].replace("H", "K") == y.replace("H", "K"))
def lex(bk, l, q):
    """how well a quotation in the English stands for a dibbur hamatchil: are its words the English of these Hebrew words, or of
    the rest of the pasuk, or of neither (midlex.py)"""
    from midlex import tr as tr0
    tr = lambda w, e: max(tr0(w, e), .8 if tlit(norm(w), e) else 0)
    c, v = bk.at[l["i"]]; H = [w for w in (HE[bk.slug][c - 1][v - 1] or "").split() if w not in ("פ", "ס")]; a, b = l["j"], l["j"] + l["n"]; D_, O = H[a:b], H[:a] + H[b:]
    qw = ew(q); full = len(qw)
    if not qw:
        A = set(ew(q, True)); vw = set()
        for T in (EN, MT):
            try: vw |= set(ew(T[bk.slug][c - 1][v - 1], True))
            except (KeyError, IndexError): pass
        return .55 * len(A & vw) / max(1, len(A)) if l["n"] <= 4 else 0
    short = qw[:int(1.7 * l["n"]) + 3]; g = 0
    for k, e in enumerate(short):
        d = max((tr(w, e) for w in D_), default=0); o = max((tr(w, e) for w in O), default=0)
        x = 1 if d >= .3 and d >= .5 * o else .25 if d >= .12 else -.45 if o >= .3 else -.2
        g += x * (1.5 if k == 0 else 1)
    g /= len(short) + .5; S = set(qw); hv = [w for w in D_ if norm(w) not in LIT] or D_
    cov = sum(1 for w in hv if any(tr(w, e) >= .3 for e in S)) / len(hv)
    return .5 * g + .5 * cov - (.02 * max(0, full - 2 * l["n"] - 6))
def first(bk, l, q):
    """the quotation begins with the dibbur hamatchil's own words"""
    from midlex import tr
    qw = ew(q); c, v = bk.at[l["i"]]; H = [w for w in (HE[bk.slug][c - 1][v - 1] or "").split() if w not in ("פ", "ס")][l["j"]:l["j"] + l["n"]]
    return bool(qw) and any(tr(w, qw[0]) >= .25 or tlit(norm(w), qw[0]) for w in H) and (l["n"] < 3 or len(qw) < 2 or any(tr(w, qw[1]) >= .2 or tlit(norm(w), qw[1]) for w in H))
def pair(h, e, L, bk, cur=None, mode=False):
    """each dibbur hamatchil with its place in the English → {index of L: index of the English cuts}, the cuts"""
    loose = mode is True; C = encuts(e, bk, mode)
    if not C or not L: return {}, C
    hc, ec = cites_he(h), cites_en(e); A = [(0, 0)] + [(hc[i][0], ec[j][0]) for i, j in lcs([x[1] for x in hc], [x[1] for x in ec])] + [(len(h), len(e))]
    def to_en(p):
        for (h0, e0), (h1, e1) in zip(A, A[1:]):
            if h0 <= p <= h1: return e0 + (e1 - e0) * (p - h0) / max(1, h1 - h0), min(p - h0, h1 - p) * (e1 - e0) / max(1, h1 - h0), (e0, e1)
        return len(e), 0, (0, len(e))
    SC = []; was = None
    for l in L:
        x, d, (e0, e1) = to_en(l["p"]); row = []; new = l["i"] != was; was = l["i"]
        for c in C:
            off = abs(c["p"] - x); tol = 70 + .22 * d; lx = lex(bk, l, c["q"]); s = lx - max(0, off - tol) / (160 + .25 * d)
            if off < tol: s += .33 * (1 - off / tol) + (.08 if c["br"] else 0)                  # (just where it should be)
            if not (e0 - 30 <= c["p"] <= e1 + 30): s -= 1.2                                  # (a verse quoted stands between them)
            if c["head"]: s = max(s, .55 - max(0, off - tol) / (160 + .25 * d)) + .5 if c["head"] == bk.at[l["i"]] and new and l["i"] != cur else s + .2 if c["head"] == bk.at[l["i"]] and lx >= .5 else s - 1.4
            elif c["cited"] and c["cited"][0] != bk.en: s -= .8
            elif c["cited"] and c["cited"][1:] != bk.at[l["i"]]: s -= .5
            if c["dash"]: s += .12
            s += .3 if c["da"] and l["da"] else -.25 if c["da"] != l["da"] else 0
            if loose and not ((lx >= .6 or lx >= .42 and off < .45 * tol) and first(bk, l, c["q"])): s = min(s, .3)
            if lx < .12 and not (c["da"] and l["da"]) and not (c["head"] and c["head"] == bk.at[l["i"]]): s = min(s, .4 if off > .5 * tol or not c["br"] else s)
            row.append(s)
        SC.append(row)
    n, m = len(L), len(C); TH = .55; B = [[0.0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1): B[i][j] = max(B[i + 1][j], B[i][j + 1], SC[i][j] + B[i + 1][j + 1] if SC[i][j] >= TH else -9)
    i = j = 0; got = {}
    while i < n and j < m:
        if SC[i][j] >= TH and abs(B[i][j] - SC[i][j] - B[i + 1][j + 1]) < 1e-9: got[i] = j; L[i]["s"] = SC[i][j]; i += 1; j += 1
        elif abs(B[i][j] - B[i + 1][j]) < 1e-9: i += 1
        else: j += 1
    return got, C
def clean_he(t): t = re.sub(r"^\s*(?:<br>|\s)+|(?:<br>|\s)+$", "", t); return re.sub(r"^(</(?:b|i|small)>)+", "", t).strip()
def dress(h, l, base):
    """the piece from a dibbur hamatchil on, its words in bold: דבר אחר and the words together; a reference before them after them"""
    s = h[l["p"]:]; a, b = l["a"] - l["p"], l["b"] - l["p"]; pre = s[:a]; dh = s[a:b]; rest = s[b:]
    if "<b>" in dh or "</b>" in dh or "</b>" in rest[:4]: dh = re.sub(r"</?b>", "", dh); rest = re.sub(r"^</b>", "", rest)
    m = re.search(r"<small>.*?</small>|\([^()]*\)", pre); ref = m.group(0) if m else ""; pre = re.sub(r"\s*[:]?\s*$", "", (pre[:m.start()] + pre[m.end():]) if m else pre).strip()
    pre = re.sub(r"</?b>", "", pre)
    return f"<b>{pre + ' ' if pre else ''}{dh.strip()}</b>{' ' + ref if ref else ''}{rest}".strip()
TAG = re.compile(r"<(/?)(b|i|small|u|em|strong|sup)\b[^>]*>")
def cutat(t, ps):
    """the text cut at the places ps, tags open at a cut closed before it and opened again after it"""
    out = []; openn = []; prev = 0
    for p in list(ps) + [len(t)]:
        s = t[prev:p]; head = "".join(f"<{x}>" for x in openn)
        for m in TAG.finditer(s):
            if not m[1]: openn.append(m[2])
            elif m[2] in openn: openn.reverse(); openn.remove(m[2]); openn.reverse()
        s = head + s + "".join(f"</{x}>" for x in reversed(openn)); s = re.sub(r"<(b|i|small|u)>\s*</\1>", "", s); out.append(s); prev = p
    return out
def split(h, e, bk, cur, lo, hi, loose=False, minw=5, tail=4, same=True):
    """a piece of midrash on the pasuk cur (its index) → [[Hebrew, English, pasuk index]] — itself, if it doesn't go on to another
    dibbur hamatchil. minw: words enough to make a piece of; same: another dibbur hamatchil of the same pasuk is cut too"""
    L = lemmas(h, bk, cur, lo, hi, loose and loose != "it")
    if not L: return [[h, e, cur]]
    if e:
        G, C = pair(h, e, L, bk, cur, "it" if loose == "it" else loose == "en"); X = [(L[k], C[G[k]]) for k in sorted(G)]
    else: X = [(l, None) for l in L if l["n"] >= 2 or l["da"] or l["ref"]]
    W = [t for t in toks(h) if t[0] == "w"]; n = len(W)
    # each piece long enough, and a pasuk's words said again without "another interpretation" aren't a new beginning
    keep = []; at = cur; last = [sk(w[1]) for w in W[:14]]; lab = re.match(r"\s*<b>\s*(?:רמז\s+|סימן\s+)?[א-ת\"״׳', ]{1,14}</b>", NIK.sub("", h)); lab = len([1 for t in toks(lab.group(0)) if t[0] == "w"]) if lab else 0
    for k, (l, c) in enumerate(X):
        nx = X[k + 1][0]["q"] if k + 1 < len(X) else n; ln = nx - l["q"] - l["n"]; w = [sk(x) for x in l["w"]]
        if l["q"] - (2 if l["da"] else 0) - lab < 7: continue               # (hardly begun: the opening itself)
        if loose and loose != "it" and l["len"] < minw: continue                              # (one word of explanation to each: one derasha running through them)
        if ln < (tail if k + 1 == len(X) else minw): continue
        if (l["q"] - (keep[-1][0]["q"] + keep[-1][0]["n"] if keep else 0)) < minw and keep: keep.pop(); at = keep[-1][0]["i"] if keep else cur
        if l["i"] == at and not l["da"]:
            if not same: continue
            pr = [sk(x) for x in keep[-1][0]["w"]] if keep else last
            if any(pr[j:j + len(w)] == w for j in range(len(pr))) or (len(w) >= len(pr) and w[:len(pr)] == pr): continue
        if l["i"] == at and l["da"] and not same and l["n"] < 2: continue
        keep.append((l, c)); at = l["i"]
    if e and keep:                                                          # (no verse quoted may end up on the other side)
        hc, ec = cites_he(h), cites_en(e); M = [(hc[i][0], ec[j][0]) for i, j in lcs([x[1] for x in hc], [x[1] for x in ec])]
        while True:
            worst = None
            for k, (l, c) in enumerate(keep):
                x = sum(1 for a, b in M if (a >= l["p"]) != (b >= c["p"] - 2))
                if x > max(1, .08 * len(M)) or (x and len(M) <= 3): worst = k if worst is None or x > worst[0] else worst[1]; worst = (x, worst if isinstance(worst, int) else worst); break
            if worst is None: break
            keep.pop(worst[1] if isinstance(worst, tuple) else worst)
    if not keep: return [[h, e, cur]]
    HS = cutat(h, [l["p"] for l, _ in keep]); ES = cutat(e, [c["p"] for _, c in keep]) if e else [""] * (len(keep) + 1); out = [[clean_he(HS[0]), clean_en(ES[0]), cur]]
    for (l, c), he, en in zip(keep, HS[1:], ES[1:]):
        d = dict(l); off = l["p"]; pre = len(he) - len(he.lstrip()); g = he
        # (tags opened again before it move the words along)
        dh = h[l["a"]:l["b"]]; k = he.find(dh, max(0, l["a"] - off - 8)); add = k - (l["a"] - off) if 0 <= k <= l["a"] - off + 24 else 0
        d["p"], d["a"], d["b"] = 0, l["a"] - off + add, l["b"] - off + add
        out.append([clean_he(dress(g, d, 0)), clean_en(en), l["i"]])
    return out
def clean_en(t):
    t = re.sub(r"^(?:\s|<br>)+|(?:\s|<br>)+$", "", t or ""); return t
