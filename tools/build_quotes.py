"""data/pq/<slug>.json — where the meforshim quote pesukim, to be shown red like a dibbur hamatchil:
{cid: {"c:v:i": [[from, to], …]}} in letters of the comment (Hebrew letters only, counted from its start), so the marks
hold whatever the nikkud setting or your own layout of the Hebrew.

(the owner, 30 Dec 2026: "Many words in Meforshim are not quoted when they should be so check these")
What is a quotation:
  · words in quotation marks that are in Tanach — in this pasuk or by it, or, two words or more, anywhere;
  · words with their place named after them or before them — "קנה וסוף קמלו" (ישעיהו י"ט) — that are there;
  · words of the pasuk the comment is on, or of one beside it, said again in the comment: a dibbur hamatchil in the middle of
    it, two words or more, and a single word too when it isn't one the meforshim use of themselves. That is measured: how often
    the word (or the two) is in the comments on pesukim that have it, against the comments on all the others;
  · after שנאמר, דכתיב, כמו, אומרו, מלת … or before וגו': two words or more of any pasuk, one word of this pasuk;
  · four words or more of any pasuk one after another (three, when they are seldom said).
ו and י don't count, so that plene and defective spellings match; the Name and אלקים are read however they are written; a
prefix before the first word (ש, ד, ב …) is left out of the marking. The names of people and places on their own aren't quotations.
Run after the meforshim's data changes:  python3 tools/build_quotes.py [slug …]"""
import json, os, re, sys, collections
ROOT = os.environ.get("TANACH") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = ROOT + "/data/"
I = json.load(open(D + "index.json")); HE = json.load(open(D + "search/he.json")); BOOKS = I["books"]
NIK = re.compile(r"[֑-ׇ]")
SK = lambda w: re.sub(r"[וי]", "", w)
def K1(w):                                    # one word by itself: its first and last letters as they are, the ו and י inside it left out
    return w if len(w) < 3 else w[0] + SK(w[1:-2]) + "יו" if len(w) > 3 and w.endswith("יו") else w[0] + SK(w[1:-1]) + w[-1]
LITTLE = set("את אשר על אל כי לא כל גם הוא היא הם הן הנה זה זו זאת עם מן לו לה להם בו בה בם כן אם או לי לך לנו לפי עד אך רק גם שם פה כה מה מי לפני אחר אחרי תחת בין עוד אין יש איש דבר כאשר הזה הזאת האלה אלה אני אתה אנכי ואת ועל ואל וכל ולא וכי וגם ואם והוא והיא".split()
             + "עליו אליו עליה אליה עליהם אליהם עליך אליך עלי אלי עלינו אלינו עליכם אליכם לפניו לפניה לפניהם אותו אותה אותם אותי אותך אותנו אתו אתה אתם ממנו ממנה ממנו מהם מהן מזה מזאת בהם בהן בזה בזאת לזה לכם להן איתו עמו עמה עמהם עמי עמך עצמו עצמה עצמם אשריו לכן ולכן אבל אלא ככה כמוהו כלו כלה כלם כולו כולם ודבר הדבר דברים הדברים".split()
             + "אמר ואמר שאמר אומר לאמר ויאמר רבי רב ר אחד תני תנא מאי הכי היה והיה ויהי היו יש אין יהיה כמו".split())
def name(w, raw):                             # the Name, and the others, however they are written
    if re.fullmatch(r"[ובלכמשה]{0,2}[הד]['׳]", raw): return w[:-1] + "יהוה"
    if w in ("יקוק", "ידוד", "יהוק", "ידוה", "יי", "ייי"): return "יהוה"
    if len(w) > 4 and w[1:] in ("יקוק", "ידוד"): return w[0] + "יהוה"
    w = re.sub(r"^([ובלכמשהד]{0,3})אלו?ק(?=[יה])", r"\1אלה", w)
    return w.replace("צבקות", "צבאות")

# ── the pesukim ──
PAS, pid_of, tri, big2, uni = [], {}, collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(set)
CH = collections.defaultdict(list)
for s, chs in HE.items():
    for ci, vs in enumerate(chs):
        for vi, t in enumerate(vs):
            if not t: continue
            F = t.split(); W = [SK(w) for w in F]; pid = len(PAS)
            PAS.append((s, ci + 1, vi + 1, W, F)); pid_of[(s, ci + 1, vi + 1)] = pid; CH[(s, ci + 1)].append(pid)
            for j in range(len(W) - 2): tri[(W[j], W[j + 1], W[j + 2])].append((pid, j))
            for j in range(len(W) - 1): big2[(W[j], W[j + 1])].append((pid, j))
            for w in F: uni[K1(w)].add(pid)

# ── the names of people and places: a word of a pasuk that its English has with a capital letter, said the same ──
HC = {"ב": "b", "ג": "g", "ד": "d", "ז": "z", "ח": "h", "ט": "t", "כ": "k", "ך": "k", "ל": "l", "מ": "m", "ם": "m", "נ": "n", "ן": "n", "ס": "s", "פ": "p", "ף": "p", "צ": "z", "ץ": "z", "ק": "k", "ר": "r", "ש": "s", "ת": "t"}
def hcon(w): return "".join(HC.get(c, "") for c in w)
def econ(w):
    w = w.lower(); w = re.sub(r"tch|tz|ts", "z", w); w = re.sub(r"ch|kh", "h", w); w = re.sub(r"sh", "s", w); w = w.replace("ph", "p").replace("th", "t").replace("f", "p").replace("v", "b").replace("c", "k").replace("q", "k").replace("x", "ks").replace("j", "")
    w = re.sub(r"[^bgdzhtklmnprs]", "", w); return re.sub(r"(.)\1", r"\1", w)
def names():
    votes, seen = collections.Counter(), collections.Counter()
    for s in HE:
        try: T = json.load(open(D + f"text/{s}.json"))
        except FileNotFoundError: continue
        for (s2, c, v), pid in list(pid_of.items()):
            if s2 != s: continue
            try: en = T["en"][c - 1][v - 1] or ""
            except IndexError: en = ""
            en = re.sub(r"<[^>]+>", " ", en)
            E = {econ(x) for x in re.findall(r"\b[A-Z][a-zA-Z’'-]{2,}", en)} - {""}; E |= {x.replace("h", "") for x in E if len(x.replace("h", "")) >= 2}
            for w in set(PAS[pid][4]):
                seen[w] += 1; h = hcon(w); ok = False
                for cut in range(0, 3):
                    if cut and not all(c in "ולבכמהשד" for c in w[:cut]): break
                    x = hcon(w[cut:]); x = re.sub(r"(.)\1", r"\1", x); y = x.replace("h", "")
                    if len(w) - cut >= 2 and (len(x) >= 2 and (x in E or y in E and len(y) >= 2)): ok = True; break
                if ok: votes[w] += 1
    N = {w for w, n in votes.items() if n >= .6 * seen[w]}
    return N | set("ישראל יעקב יצחק אברהם אברם שרה שרי משה אהרן פרעה מצרים ירושלם ירושלים יהודה לוי יוסף בנימין דוד שלמה שאול שמואל אליהו אלישע ציון כנען סיני אדם חוה נח עשו לבן רחל לאה בלק בלעם אסתר מרדכי המן אחשורוש יהוה אלהים אלהינו".split())

# ── references ──
AL = json.load(open(os.environ.get("ALIASES") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "sefer_names.json")))
AL = {re.sub(r"[\"״'׳]", "", k): v for k, v in AL.items()}
NUM = r"[א-ת]{1,4}(?:[\"״'׳][א-ת]?['׳]?)?"
RB = "|".join(sorted((re.escape(k).replace("\\ ", r"[\s-]+").replace("\\-", r"[\s-]+") for k in AL), key=len, reverse=True))
REF = re.compile(rf"(?:^|(?<=[\s(\[;,.]))[ובלמ]?({RB})(?:['׳]\s*,?\s*|\s*,\s*|\s+)(?:פרק\s+|קאפיטל\s+)?({NUM})(?:\s*[,:.\s]\s*(?:פסוק(?:ים)?\s+|פס['׳]\s*)?({NUM}))?(?![א-ת])")
HEREF = re.compile(rf"(?:^|(?<=[\s(\[;,.]))(?:לעיל|להלן|לקמן|ל?קמן)\s+(?:פרק\s+)?({NUM})(?:\s*[,:.\s]\s*(?:פסוק\s+)?({NUM}))?(?![א-ת])")
IBID = re.compile(rf"^\s*(?:ו?שם)(?:\s+(?:פסוק\s+)?({NUM}))?(?:\s*[,:.\s]\s*({NUM}))?\s*$")
PSK = re.compile(rf"^\s*(?:פסוק|פס['׳])\s+({NUM})\s*$")
GV = dict(zip("אבגדהוזחטיכלמנסעפצקרשתךםןףץ", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 20, 40, 50, 80, 90]))
def num(x): return sum(GV.get(c, 0) for c in re.sub(r"[^א-ת]", "", x or "")) if x else None
def fits(s, c, v):
    V = BOOKS.get(s, {}).get("verses"); return bool(V) and c and 1 <= c <= len(V) and (not v or v <= V[c - 1] + 2)
def refs(x, s, c, last):
    out = []
    for m in REF.finditer(x):
        k = AL.get(re.sub(r"[\"״'׳]", "", re.sub(r"[\s-]+", " ", m.group(1)))); a, b = num(m.group(2)), num(m.group(3))
        if k and fits(k, a, b): out.append((k, a, b))
        elif k and fits(k, a, None): out.append((k, a, None))
    if out: return out
    m = HEREF.search(x)
    if m and s:
        a, b = num(m.group(1)), num(m.group(2))
        if fits(s, a, b): return [(s, a, b)]
    m = IBID.match(x)
    if m:
        if not last: return [("?", 0, 0)]
        a, b = num(m.group(1)), num(m.group(2))
        if not a: return [last]
        if b and fits(last[0], a, b): return [(last[0], a, b)]
        if fits(last[0], last[1], a): return [(last[0], last[1], a)]
        return [("?", 0, 0)]
    m = PSK.match(x)
    if m and s and c and fits(s, c, num(m.group(1))): return [(s, c, num(m.group(1)))]
    return []

# ── a comment's words ──
OPENQ, CLOSEQ = "\"״“„«", "\"״”“»"
class W: __slots__ = ("a", "b", "w", "sk", "k1", "raw", "hard", "dh", "q", "inref", "ref0", "ref1", "gap", "soft")
def clean(html):
    t = re.sub(r"<sup[^>]*>.*?</sup>|<i class=\"footnote\">.*?</i>", "", html or "", flags=re.S)
    m0 = re.match(r"\s*<b>(.*?)</b>", t, flags=re.S)
    dh = len(re.sub(r"[^א-ת]", "", NIK.sub("", re.sub(r"<[^>]+>", "", m0.group(1))))) if m0 else 0
    t = re.sub(r"<br[^>]*>|</p>", " \n ", t); t = re.sub(r"<[^>]+>", " ", t).replace("&nbsp;", " ").replace("&quot;", '"').replace("&amp;", "&").replace("''", '"').replace("׳׳", "״")
    return NIK.sub(lambda m: "" if m.group(0) not in "־׀׃" else " ", t), dh
def words(html, s, c):
    t, dh = clean(html); n = 0; last = 0; T = []; spans = []; at = None
    # what is between quotation marks (a mark inside a word is an abbreviation's)
    for i, ch in enumerate(t):
        if ch not in "\"״“”„«»": continue
        L = i > 0 and "א" <= t[i - 1] <= "ת" or (i > 0 and t[i - 1] in "'׳.,?!"); R = i + 1 < len(t) and "א" <= t[i + 1] <= "ת"
        if L and R and "א" <= t[i - 1] <= "ת": continue
        if R and not L: at = i
        elif at is not None and not R: spans.append((at, i)); at = None
    for m in re.finditer(r"(?:(?<=^)|(?<=[\s(\[–—-]))'([א-ת][א-ת\"״ ]{1,60}[א-ת])'(?=$|[\s.,;:!?)\]–—-])", t):
        if not any(a <= m.start() and m.end() <= b + 1 or m.start() <= a < m.end() for a, b in spans): spans.append((m.start(), m.end() - 1))
    spans.sort()
    br = []; lastref = None
    for m in re.finditer(r"\(([^()]{1,90})\)|\[([^\[\]]{1,90})\]", t):
        r = refs(m.group(1) or m.group(2), s, c, lastref)
        if r: br.append((m.start(), m.end(), r)); lastref = r[-1] if r[-1][0] != "?" else lastref
    bi = si = 0; prev = ""
    for m in re.finditer(r"[א-ת\"'״׳]+", t):
        raw = m.group(0); L = re.sub(r"[^א-ת]", "", raw)
        if not L: continue
        x = W(); x.a, x.b = n, n + len(L); n += len(L); x.raw = raw; x.w = name(L, raw.strip("\"״")); x.sk = SK(x.w); x.k1 = K1(x.w); x.gap = t[last:m.start()]
        x.hard = bool(re.search(r"[.:;?!()\[\]\n]", x.gap)) or raw[:1] in OPENQ or prev[-1:] in CLOSEQ or bool(re.search(r"[“”«»„]", x.gap)); x.soft = bool(re.search(r"[,–—-]", x.gap)); x.dh = x.b <= dh; x.q = -1; x.inref = False; x.ref0 = x.ref1 = None
        while si < len(spans) and spans[si][1] <= m.start(): si += 1
        if si < len(spans) and spans[si][0] <= m.start() + (len(raw) - len(raw.lstrip("\"״'"))) and m.start() < spans[si][1]: x.q = si
        while bi < len(br) and br[bi][1] <= m.start(): bi += 1
        if bi < len(br) and br[bi][0] <= m.start() < br[bi][1]: x.inref = True
        T.append(x); last = m.end(); prev = raw
    # a place named right after a word, or right before one
    pos = 0
    for a, b, r in br:
        L0 = len(re.sub(r"[^א-ת]", "", t[:a])); L1 = len(re.sub(r"[^א-ת]", "", t[:b]))
        while pos < len(T) and T[pos].b <= L0: pos += 1
        if pos and T[pos - 1].b == L0: T[pos - 1].ref1 = r
        k = pos
        while k < len(T) and T[k].b <= L1: k += 1
        if k < len(T): T[k].ref0 = r
    return T

# ── how often each word, and each two, are in the comments on pesukim that have it and in the comments on all the others ──
def comments(slugs=None):
    for cid, sl in (I.get("comm") or {}).items():
        for s in sl:
            if slugs and s not in slugs: continue
            p = D + f"{cid}/{s}.json"
            if not os.path.exists(p): continue
            for ci, ch in enumerate(json.load(open(p)) or []):
                for vi, lst in enumerate(ch or []):
                    for k, html in enumerate(lst or []): yield cid, s, ci + 1, vi + 1, k, html
def body(T): return [x for x in T if not x.dh and not x.inref]
def stats():
    N = 0; df, on, non = collections.Counter(), collections.Counter(), collections.Counter(); df2, on2, non2 = collections.Counter(), collections.Counter(), collections.Counter(); df3 = collections.Counter(); dn, nn, dn2, nn2 = (collections.Counter() for _ in range(4)); NW = {}
    # (and in the comments on the pesukim round about, that don't have it: a well spoken of where there is a well isn't a quotation)
    def around(pid):
        if pid not in NW:
            s, c, v, w, f = PAS[pid]; A, B = set(), set()
            for d in range(-5, 6):
                q = pid_of.get((s, c, v + d)) if d else None
                if q is not None: A.update(K1(x) for x in PAS[q][4]); y = PAS[q][3]; B.update((y[i], y[i + 1]) for i in range(len(y) - 1))
            NW[pid] = (A - {K1(x) for x in f}, B - {(w[i], w[i + 1]) for i in range(len(w) - 1)})
        return NW[pid]
    for cid, s, c, v, k, html in comments():
        T = body(words(html, s, c)); N += 1; pid = pid_of.get((s, c, v)); P = PAS[pid] if pid is not None else None
        U = {x.k1 for x in T}; B = {(T[i].sk, T[i + 1].sk) for i in range(len(T) - 1) if not T[i + 1].hard}; B = {x for x in B if x in big2}
        C = {(T[i].sk, T[i + 1].sk, T[i + 2].sk) for i in range(len(T) - 2) if not T[i + 1].hard and not T[i + 2].hard}; df3.update(x for x in C if x in tri)
        df.update(x for x in U if x in uni); df2.update(B)
        if P:
            pu = {K1(w) for w in P[4]}; pb = {(P[3][i], P[3][i + 1]) for i in range(len(P[3]) - 1)}
            non.update(pu); non2.update(pb); on.update(U & pu); on2.update(B & pb)
            a, b = around(pid); nn.update(a); nn2.update(b); dn.update(U & a); dn2.update(B & b)
    return N, df, on, non, df2, on2, non2, df3, dn, nn, dn2, nn2
class LR:
    def __init__(self, S): self.N, self.df, self.on, self.non, self.df2, self.on2, self.non2, self.df3, self.dn, self.nn, self.dn2, self.nn2 = S
    def r(self, on, non, df): return ((on + .3) / (non + 1)) / ((df - on + .5) / (self.N - non + 1))
    def one(self, k): return self.r(self.on[k], self.non[k], self.df[k])
    def two(self, k): return self.r(self.on2[k], self.non2[k], self.df2[k])
    def by1(self, k): return ((self.on[k] + .3) / (self.non[k] + 1)) / ((self.dn[k] + .5) / (self.nn[k] + 1))
    def by2(self, k): return ((self.on2[k] + .3) / (self.non2[k] + 1)) / ((self.dn2[k] + .5) / (self.nn2[k] + 1))

STRONG = re.compile(r'''^(?:ו|ד|כד|ש|כ|ה|ב|וכ|מ)?(?:שנאמר|שנא['׳]|שנ['׳]|נאמר|נא['׳]|כתיב|כת['׳]|דכתיב|דכתי['׳]|כתוב|הכתוב|שכתוב|ככתוב|אומרו|אמרו|באמרו|באומרו|מאמרו|מאמר|אומרם|מלת|מילת|תיבת|תבת|מלות|תיבות|פסוק|מקרא|ת["״]ל|הה["״]ד|זש["״]ה|כמש["״]נ|כמש["״]ה|כמ["״]ש|מ["״]ש|מש["״]כ|כמד["״]א|ד["״]ה|תימא|דתימא|לומר)$''')
LIKE = re.compile(r'''^(?:ו|ש|ד)?(?:כמו|כמ['׳]|כן|ככה|כמוהו|כמוהם|כמוה|כמוהן|כמהו|מזה|ממנו|דומה|לו|להם|לזה|לה|יאמר|יאמרו|אמר|אומר|כתוב|כתיב|נמצא|מצאנו)$''')
WEAK = re.compile(r'''^(?:ו|ד|ש|ב|מ|כ|וכ)?(?:כמו|כמ['׳]|כן|ככה|כמוהו|לשון|פירוש|פי['׳]|פירושו|טעם|ענין|אמר|כתב|יאמר|אומר|פ['׳]|שם|תחת|במקום|בין|קורא|נקרא|נקראת|דרש|ל['׳])$''')
POST = re.compile(r'''^(?:הוא|היא|ש?הוא|ש?פירושו|פירוש|פי['׳]|כלומר|כמו|ר["״]ל|ר["״]ל|מלשון|לשון|מל['׳]|מגזרת|מגזירת|משקל|על|בנין|מבנין|ענינו|מענין|ענין|משמעו|משמע|כתרגומו|תרגומו|תרגם|תרגום|שרשו|משרש|שם|תאר|תואר|פועל|פעל|מלה|מלת|כתיב|חסר|מלא|נכתב|ולא|דגש|רפה|יו["״]ד|מלעיל|מלרע|מקור|סמוך|מוכרת|מוסב|מוסבת|חוזר|דבק)$''')
GO = re.compile(r'''^ו?(?:וגו|וגומר|וכו|וכולי|גומר|וגו['׳]|וכו['׳])['׳]*$''')
def isgo(x): return bool(GO.match(x.raw.strip("\"״“”")))
TITLE = set("מלך ארץ בן בני בית עיר הר איש אשת בת מלכי עבד אהל מחנה שבט שבטי נחל גן ים אבי אם אחי אדון נשיא שר שרי נביא כהן הכהן הנביא המלך ראש ראשי אבות זקני עם עמי גוי בנות ערי הרי עמק נהר אלהי".split())

def tol(cw, pw):                              # the comment's first word is the pasuk's with a letter or two before it → how many
    for n in (1, 2):
        if len(cw) - n >= 3 and cw[n:] and all(ch in "ושדבכלמה" for ch in cw[:n]) and SK(cw[n:]) == SK(pw): return n
    return None
def close(a, b):                              # (their ו and י aside they are the same: is it the same word too? באו isn't תבוא)
    if a == b: return True
    if len(a) > 2 and a[0] == "ו": a = a[1:]
    if len(b) > 2 and b[0] == "ו": b = b[1:]
    return a == b or (a[:1] == b[:1] and a[-1:] == b[-1:])
def run(T, i, P, j, inq=False, easy=False):   # how many words go on together, from the comment's i-th and the pasuk's j-th
    n = 0; W3 = P[3]
    while i + n < len(T) and j + n < len(W3) and T[i + n].sk == W3[j + n] and not T[i + n].inref and (n == 0 or not T[i + n].hard or (inq and T[i + n].q == T[i].q and T[i].q >= 0)): n += 1
    if n and not easy and sum(1 for k in range(n) if not close(T[i + k].w, P[4][j + k])) > n * .26: return 0
    return n
NUMS = set("שנה שנים שנות יום ימים אחת שני שתי שנים שתים שלש שלשה שלשת ארבע ארבעה חמש חמשה חמשת שש ששה ששת שבע שבעה שבעת שמנה שמונה תשע תשעה עשר עשרה עשרת עשרים שלשים שלושים ארבעים חמשים חמישים ששים שישים שבעים שמנים שמונים תשעים מאה מאת מאות מאתים אלף אלפים פעם פעמים חדש חדשים".split())
BOOKN = re.compile(r"^[ושבדכל]{0,2}(?:דברי הימים|שיר השירים|מלכי צדק|תורת כהנים)$")      # (a sefer named, not a pasuk)
def bigs(ws): return sum(1 for w in ws if len(w) >= 3 and w not in LITTLE)

def quotes(html, s, c, v, R, NM, why=None, whose=None):      # whose: a list, for the pasuk each is of — (sefer, perek, pasuk), or None
    T = words(html, s, c); L = len(T)
    if not L: return []
    M = [None] * L; G = [0] * L; H = [None] * L                 # why each word is marked, and which quotation it is part of
    gid = [0]
    pid0 = pid_of.get((s, c, v)); own = [pid0] if pid0 is not None else []; near = [p for d in (-1, 1) for p in [pid_of.get((s, c, v + d))] if p is not None]
    def put(i, n, y, p=None):
        if n == 2 and BOOKN.match(T[i].w + " " + T[i + 1].w): return
        gid[0] += 1
        for k in range(i, i + n):
            if not T[k].dh and not T[k].inref and M[k] is None: M[k] = y; G[k] = gid[0]; H[k] = p
    cutof = {}                                 # (a prefix left out: word → letters)
    spans = {}
    for i, x in enumerate(T):
        if x.q >= 0: spans.setdefault(x.q, [i, i])[1] = i
    def targets(r):
        out = []
        for (k, a, b) in r:
            if k == "?": continue
            if b: out += [pid_of[(k, a, y)] for y in (b, b + 1, b - 1, b + 2) if (k, a, y) in pid_of]
            out += [p for p in CH.get((k, a), ()) if p not in out]
        return out
    def best(i0, i1, pids, need_end=None, inq=False):   # the longest run between two words of the comment, in these pesukim
        B = (0, 0, None, 0)
        for rank, p in enumerate(pids):
            P = PAS[p]; W3 = P[3]; pos = collections.defaultdict(list)
            for j, w in enumerate(W3): pos[w].append(j)
            for i in range(i0, i1 + 1):
                for j in pos.get(T[i].sk, ()):
                    if i > i0 and j > 0 and T[i - 1].sk == W3[j - 1] and not T[i].hard and not T[i - 1].inref: continue
                    n = min(run(T, i, P, j, inq, True), i1 + 1 - i)
                    if need_end is not None and i + n - 1 < need_end: continue
                    if n > B[0]: B = (n, i, p, j)
        return B
    def grow(n, i, p, j):                      # one word before it that has a letter or two more
        if i > 0 and j > 0 and not T[i].hard and not T[i - 1].inref and not T[i - 1].dh:
            z = tol(T[i - 1].w, PAS[p][4][j - 1])
            if z is not None and len(T[i - 1].raw) == len(T[i - 1].w): return n + 1, i - 1, z
        return n, i, 0

    # 1 · a place named after the words, or before them
    for k in range(L):
        for r, before in ((T[k].ref1, True), (T[k].ref0, False)):
            if not r: continue
            tg = targets(r)
            if not tg: continue
            if before:
                e = k
                while e > 0 and isgo(T[e]): e -= 1
                q = T[e].q
                if q >= 0 and spans[q][1] in (e, k):
                    a, b = spans[q]; hit = 0; z = a                       # (each side of a וגו' by itself)
                    while z <= e:
                        y1 = z
                        while y1 < e and not isgo(T[y1 + 1]): y1 += 1
                        n, i, p, j = best(z, y1, tg, inq=True); size = y1 - z + 1; got = sum(1 for y in range(z, y1 + 1) if p is not None and T[y].sk in PAS[p][3])
                        if n and (n >= 2 or size == 1 or got >= 2) and got >= .5 * size: put(z, size, "ref-quoted", p); hit = 1
                        elif n >= 2: put(i, n, "ref-in-quotes", p); hit = 1
                        z = y1 + 2
                    if hit: continue
                a = e
                while a > 0 and e - a < 40 and not (T[a].hard and re.search(r"[.:;?()\[\]\n]", T[a].gap)) and not T[a - 1].inref: a -= 1
                n, i, p, j = best(a, e, tg, need_end=max(a, e - 2))
                if n:
                    n2, i2, z = grow(n, i, p, j); ws = [T[y].w for y in range(i, i + n)]; near_e = i + n - 1 >= e - (1 if n > 1 else 0)
                    pas_named = any(x[2] for x in r); intro = i2 > 0 and (STRONG.match(T[i2 - 1].raw) or WEAK.match(T[i2 - 1].raw))
                    if (n2 >= 2 and (bigs(ws) >= 1 or n >= 3 or intro)) or (n2 == 1 and near_e and len(ws[0]) >= 3 and ws[0] not in LITTLE and pas_named and p in tg[:4] and (intro or T[i].q >= 0) ):
                        if z: cutof[i2] = z
                        put(i2, n2, "ref", p)
            else:
                e = k
                while e + 1 < L and e - k < 40 and not T[e + 1].inref and not (T[e + 1].hard and T[e + 1].q < 0): e += 1
                if T[k].q >= 0 and spans[T[k].q][0] == k:
                    a, b = spans[T[k].q]; n, i, p, j = best(a, b, tg, inq=True); got = sum(1 for y in range(a, b + 1) if p is not None and T[y].sk in PAS[p][3])
                    if n >= 2 and got >= .5 * (b - a + 1): put(a, b - a + 1, "ref-quoted", p); continue
                n, i, p, j = best(k, min(e, k + 3), tg)
                if n: n = run(T, i, PAS[p], j)
                if n >= 3 or (n == 2 and i == k and bigs([T[i].w, T[i + 1].w]) >= 1): put(i, n, "ref-after", p)
    # 2 · in quotation marks
    for q, (a, b) in spans.items():
        while b > a and isgo(T[b]): b -= 1
        size = b - a + 1
        if size > 60 or any(M[y] for y in range(a, b + 1)) or T[a].inref: continue
        n, i, p, j = best(a, b, own + near, inq=True)
        if n == size and (n >= 2 or (T[a].k1 in {K1(w) for w in PAS[p][4]} and T[a].w not in LITTLE and len(T[a].w) >= 3)): put(a, size, "quoted-own", p); continue
        if size == 1: continue
        if n >= 2 and n >= .6 * size and size - n <= 2: put(a, size, "quoted-own", p); continue
        c0 = [(pid, j) for pid, j in big2.get((T[a].sk, T[a + 1].sk), ())]
        full = next(((pid, j) for pid, j in c0 if run(T, a, PAS[pid], j, True) >= size), None)
        if full and (size >= 3 or bigs([T[a].w, T[b].w]) >= 1): put(a, size, "quoted", full[0]); continue
    DHK = {x.k1 for x in T if x.dh}; said = {T[y].k1 for y in range(L) if M[y] and M[y].startswith("quoted-own") and (y == 0 or T[y - 1].q != T[y].q) and (y + 1 == L or T[y + 1].q != T[y].q)}
    # 3 · the pasuk's own words said again (and those beside it); any pasuk's, four words or more
    i = 0
    while i < L:
        x = T[i]
        if x.inref or M[i] is not None: i += 1; continue
        intro = T[i - 1].raw if i > 0 and not T[i - 1].inref else ""; S = bool(STRONG.match(intro)); K = bool(WEAK.match(intro)); done = 0; go = False
        # the pasuk's own
        B = (0, None, 0)
        for p in own + near:
            P = PAS[p]
            for j, w in enumerate(P[3]):
                if w == x.sk:
                    n = run(T, i, P, j)
                    if n > B[0]: B = (n, p, j)
        n, p, j = B
        if n and all(T[y].dh for y in range(i, i + n)): i += n; continue
        if n:
            ws = [T[y].w for y in range(i, i + n)]; go = i + n < L and isgo(T[i + n]); mine = p in own; big = bigs(ws); let = sum(map(len, ws)); nm = [w for w in ws if w in NM]
            plain = [w for w in ws if w not in NM and w not in TITLE and w not in LITTLE and w not in NUMS and len(w) >= 3]
            if n == 1:
                w = ws[0]; same = x.k1 in {K1(y) for y in PAS[p][4]}; lr = R.one(x.k1); by = R.by1(x.k1)
                nx = T[i + 1] if i + 1 < L else None; cl = nx is None or nx.hard or bool(re.search(r"[,–—-]", nx.gap)); st = i == 0 or x.hard or bool(re.search(r"[–—]", x.gap))
                if same and w not in LITTLE and w not in NM and len(w) >= 3 and mine:
                    if S or go: done = lr >= 3
                    elif st and (cl or POST.match(nx.raw)): done = lr >= 6                  # (a dibbur hamatchil of one word, in the middle of a comment)
                    elif K: done = lr >= 12 and by >= 2
                    elif K1(w) in said: done = lr >= 25 and by >= 4
                    elif nx is not None and not nx.hard and POST.match(nx.raw) and nx.raw not in ("על", "הוא", "היא", "ולא", "כמו", "שם"): done = lr >= 25 and by >= 2.5
                    else: done = lr >= (60 if len(w) >= 4 else 150) and by >= 14 if x.k1 in DHK else lr >= 400 and by >= 40
                elif same and S and mine and len(w) >= 2 and T[i - 1].w in ("מלת", "ומלת", "תיבת", "תבת", "במלת", "שמלת", "ותיבת"): done = 1
            else:
                l2 = max(R.two((T[y].sk, T[y + 1].sk)) for y in range(i, i + n - 1)); b2 = max(R.by2((T[y].sk, T[y + 1].sk)) for y in range(i, i + n - 1)); l1 = max(R.one(T[y].k1) for y in range(i, i + n))
                if S or go: done = big >= 1 and l2 >= 3
                elif n >= 3: done = (big >= 2 and l2 >= (6 if mine else 25) and (plain or l2 >= 40)) or (big >= 1 and let >= 8 and l2 >= (30 if mine else 150))
                else: done = bool(plain) and let >= 5 and (l2 >= 30 and b2 >= 5 if mine else l2 >= (30 if K else 200) and b2 >= 3)
            if done: put(i, n, f"own{n}" if mine else f"near{n}", p)
        # a clause that is a pasuk's words and nothing else (Ibn Ezra's way: "כמו לכה נא. ולנקבה הבי המטפחת.")
        like = bool(LIKE.match(intro)) or S
        if not done and (i == 0 or x.hard or like or x.soft) and not x.dh:
            e = i
            while e + 1 < L and not T[e + 1].hard and not T[e + 1].inref and not (T[e + 1].soft and like) and not isgo(T[e + 1]) and e - i < 14 and not (like and e > i and LIKE.match(T[e + 1].raw) and T[e + 1].w not in ("אמר", "לו", "להם", "לה", "ואמר", "ויאמר")): e += 1
            size = e - i + 1; ws = [T[y].w for y in range(i, e + 1)]; full = sum(1 for w in ws if w not in LITTLE and w not in NM and w not in TITLE and w not in NUMS and len(w) >= 3)
            if size == 1:
                if like and LIKE.match(intro) and len(x.w) >= 5 and x.w not in NM and 0 < len(uni.get(x.k1, ())) <= 6 and R.df[x.k1] <= 60: done = 1
            elif not x.soft or like:
                hit = next(((pid, jj) for pid, jj in big2.get((x.sk, T[i + 1].sk), ()) if run(T, i, PAS[pid], jj) >= size), None)
                at = hit[0] if hit else None
                if hit and full >= 1 and sum(map(len, ws)) >= (5 if like else 7) and (size >= 3 or like or R.df2[(x.sk, T[i + 1].sk)] <= 40): done = 1
            if done: put(i, size, f"clause{size}", at if size > 1 else None); n = size
        # any pasuk's
        if not done or n < 4:
            b3 = (0, None, 0)
            if i + 2 < L and not T[i + 1].hard and not T[i + 2].hard:
                for pid, jj in tri.get((x.sk, T[i + 1].sk, T[i + 2].sk), ())[:400]:
                    m = run(T, i, PAS[pid], jj)
                    if m > b3[0]: b3 = (m, pid, jj)
            m = b3[0]
            if m >= 3 and m > n:
                ws = [T[y].w for y in range(i, i + m)]; big = bigs(ws); let = sum(map(len, ws)); go = i + m < L and isgo(T[i + m]); d3 = min(R.df3[(T[y].sk, T[y + 1].sk, T[y + 2].sk)] for y in range(i, i + m - 2)); full = sum(1 for w in ws if w not in LITTLE and w not in NM and w not in TITLE and w not in NUMS and len(w) >= 3)
                if not all(T[y].dh for y in range(i, i + m)) and ((S and big >= 1 and let >= 8) or (go and big >= 1 and let >= 8) or (K and big >= 2 and full >= 1 and d3 <= 60) or (m >= 4 and let >= 13 and big >= 2 and full >= 1 and (big >= 3 or d3 <= 12)) or (m == 3 and big == 3 and full >= 2 and d3 <= 8 and let >= 12)):
                    put(i, m, f"any{m}", b3[1]); done = 1; n = m
            elif (S or go) and i + 1 < L and not T[i + 1].hard and (x.sk, T[i + 1].sk) in big2 and not done:
                ws = [x.w, T[i + 1].w]
                if (S and STRONG_REF.match(intro)) and bigs(ws) >= 1 and sum(map(len, ws)) >= 6 and R.df2[(x.sk, T[i + 1].sk)] <= 160: put(i, 2, "any2"); done = 1; n = 2
        i += n if done else 1
    # one letter-group in between, or a word spelt otherwise, inside a quotation: taken with it
    for i in range(1, L - 1):
        if M[i] is None and M[i - 1] and M[i + 1] and not T[i].hard and not T[i + 1].hard and not T[i].inref and not T[i].dh and not T[i].soft and not T[i + 1].soft and not isgo(T[i]):
            for p in own + near:
                W3 = PAS[p][3]
                if any(W3[j] == T[i - 1].sk and j + 2 < len(W3) and W3[j + 2] == T[i + 1].sk for j in range(len(W3))): M[i] = "gap"; G[i] = G[i - 1]; break
    out = []; i = 0
    while i < L:
        if M[i] is None: i += 1; continue
        j = i
        while j + 1 < L and M[j + 1] is not None and not (T[j + 1].hard and G[j + 1] != G[j]) and not T[j + 1].inref and T[j + 1].q == T[j].q: j += 1
        a = T[i].a + cutof.get(i, 0); out.append([a, T[j].b]); 
        if whose is not None: whose.append(None if H[i] is None else PAS[H[i]][:3])
        if why is not None: why.append((M[i], " ".join(T[y].raw for y in range(i, j + 1))))
        i = j + 1
    return out
STRONG_REF = re.compile(r'''^(?:ו|ד|כד|ש|כ|ה)?(?:שנאמר|שנא['׳]|כתיב|דכתיב|שכתוב|ככתוב|ת["״]ל|הה["״]ד|זש["״]ה|כמש["״]נ|כמש["״]ה)$''')

def build(slug, R, NM):
    res = {}
    for cid, s, c, v, k, html in comments([slug]):
        q = quotes(html, s, c, v, R, NM)
        if q: res.setdefault(cid, {})[f"{c}:{v}:{k}"] = q
    os.makedirs(D + "pq", exist_ok=True); p = D + f"pq/{slug}.json"
    if res: json.dump(res, open(p, "w"), separators=(",", ":"))
    elif os.path.exists(p): os.remove(p)
    return sum(len(x) for x in res.values())


R = NM = None
def _one(slug): return slug, build(slug, R, NM)
if __name__ == "__main__":
    from multiprocessing import Pool
    NM = names(); R = LR(stats())                                             # (over all the meforshim, whichever sefer is asked for)
    slugs = sys.argv[1:] or sorted({s for l in (I.get("comm") or {}).values() for s in l})
    with Pool(max(1, os.cpu_count() or 1)) as pool:
        for s, n in pool.imap_unordered(_one, slugs): print(s, n, flush=True)
