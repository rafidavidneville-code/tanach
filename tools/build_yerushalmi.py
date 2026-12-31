"""data/yerushalmi/ — the Yerushalmi, all of it, daf by daf as in the Vilna edition, with its commentators on the inside and the outside and an English
translation (the owner, 30 Dec 2026: "then add Yerushalmi with ordinary commentators inside outside all with English if possible").

Raw files, from Sefaria's export (storage.googleapis.com/sefaria-export), in $YERUSHALMI_RAW (default /home/claude/raw/yerushalmi), <Masechet>.<what>.json:
  he      the text, with its vowels, as edited by Heinrich W. Guggenheimer (De Gruyter, 1999–2015; CC-BY), the amudim of the Vilna edition marked in it
  en      his translation, with his notes (CC-BY)
  kh sk   Korban HaEdah and Sheyarei Korban (R. David Fraenkel) — on Moed, Nashim, Sanhedrin, Makkot and Shevuot: 22 masechtot
  pm mh   Penei Moshe and Mareh HaPanim (R. Moshe Margolies) — on all 39.  All four: the Piotrków edition of 1898–1900; public domain
  schema  schemas/Jerusalem_Talmud_<Masechet>.json: the perakim, and the pages again

Makes, in the shape of data/gemara:
  index.json          {per, sedarim, m: {slug: {en, he, from, to, per: [[n, he, en, "1a", "6a", seg]], ha: [["1a", "2b" … the page each halacha of the perek begins on]], kh: 1}}}
  <slug>/<k>.json     ten amudim each: {"1a": {g: [piece], r: [[piece, dibbur hamatchil, words, source]], t: […], hl: [[piece, perek, halacha]], on: 1}}
                      r, the inside: Korban HaEdah and after it Sheyarei Korban; t, the outside: Penei Moshe and after it Mareh HaPanim.
                      Where there's no Korban HaEdah: Penei Moshe on the inside, Mareh HaPanim on the outside.  on: its last piece goes on on the next amud
  <slug>/en/<k>.json  the same in English, piece by piece; a note is <sup title="…">1</sup>
  <slug>/pq.json      the pesukim it quotes: {amud: {sefer: [[from, letters, perek, pasuk (, to pasuk)]]}}

The edition's paragraphs are long. The English of each is cut into the pieces that go with the Hebrew by tools/align_en.c: it learns from all of it which
words go with which, and gives the chance of a cut after every sentence; only those it is sure of (SURE) are made, the rest stays together.
A comment's number in its lane and the letters of a lane are what your stages are kept by: building it again must not change them (ALIGNED keeps the cuts).
`python3 tools/build_yerushalmi.py align` first (some ten minutes), then `python3 tools/build_yerushalmi.py`; then tools/build_manifest.py."""
import collections, glob, html, json, os, re, shutil, subprocess, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.environ.get("YERUSHALMI_RAW", "/home/claude/raw/yerushalmi"); DEST = ROOT + "/data/yerushalmi"; OUT = DEST + ".new"; PER = 10; SURE = .9
# (the order of the daf yomi in the Yerushalmi)
SEDARIM = [("zeraim", "Zeraim", "זרעים", ["Berakhot", "Peah", "Demai", "Kilayim", "Sheviit", "Terumot", "Maasrot", "Maaser Sheni", "Challah", "Orlah", "Bikkurim"]),
           ("moed", "Moed", "מועד", ["Shabbat", "Eruvin", "Pesachim", "Beitzah", "Rosh Hashanah", "Yoma", "Sukkah", "Taanit", "Shekalim", "Megillah", "Chagigah", "Moed Katan"]),
           ("nashim", "Nashim", "נשים", ["Yevamot", "Ketubot", "Sotah", "Nedarim", "Nazir", "Gittin", "Kiddushin"]),
           ("nezikin", "Nezikin", "נזיקין", ["Bava Kamma", "Bava Metzia", "Bava Batra", "Shevuot", "Makkot", "Sanhedrin", "Avodah Zarah", "Horayot"]),
           ("tahorot", "Tahorot", "טהרות", ["Niddah"])]
MS = [m for s in SEDARIM for m in s[3]]
slug = lambda t: t.lower().replace(" ", "-")
am = lambda i: f"{i // 2 + 1}{'ab'[i % 2]}"
num = lambda a: (int(a[:-1]) - 1) * 2 + (a[-1] == "b")
load = lambda m, k: (lambda p: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None)(f"{RAW}/{m.replace(' ', '_')}.{k}.json")
NIK = re.compile("[\u0591-\u05bd\u05bf-\u05c7]"); isL = lambda c: "\u05d0" <= c <= "\u05ea"
ltr = lambda t: sum(map(isL, t))
PAGE = re.compile(r'<i data-overlay="Vilna Pages" data-value="([^"]+)"></i>')


# ───────── the text and the English of a paragraph, cut into sentences ─────────
def heb(h):
    """→ its words, and where in it, by its letters, an amud begins: [(letters before it, "2b")]"""
    out, at, i = "", [], 0
    for q in PAGE.finditer(h):
        out += h[i:q.start()]; at.append((ltr(re.sub("<[^>]+>", "", out)), q.group(1))); i = q.end()
    t = re.sub(r"<[^>]+>", "", (out + h[i:]).replace("<br", " <br")); return re.sub(r"[\s\u200d\u200e]+", " ", t).strip(), at


def foot(h):
    """the notes out of the English → its words, a mark for each note, and the notes"""
    out, notes, i = "", [], 0
    while True:
        j = h.find('<i class="footnote">', i)
        if j < 0: out += h[i:]; break
        out += h[i:j]; d = 0
        for q in re.finditer(r"<(/?)i\b[^>]*>", h[j:]):
            d += -1 if q.group(1) else 1
            if d == 0: notes.append(h[j + 20:j + q.start()]); i = j + q.end(); break
        else: break
    out = re.sub(r'<sup class="footnote-marker">[^<]*</sup>', "\ue010", out)
    return out, notes


def english(h):
    t, notes = foot(h or ""); t = re.sub(r"<(?!/?i>)[^>]+>", "", t)                       # (nothing in it is bold: all of it says what the words say)
    t = re.sub(r"[\s\u200d\u200e\xa0]+", " ", t).strip(); t = re.sub(r"\s+\ue010", "\ue010", t)
    t = re.sub("(?<=[a-z)\\]”’>])([.?!;:][”’]?\ue010*)(?=[“‘]?[A-Z][a-zḥ ’])", r"\1 ", t)                 # (a space left out between two sentences)
    return t, notes


def note(h):
    t = html.unescape(re.sub(r"<[^>]+>", "", re.sub(r"<br\s*/?>|</p>", " ", h))); return re.sub(r"\s+", " ", t).strip()


HS = lambda t: [x for x in re.split(r"(?<=[.?!:])\s+", t) if re.search("[א-ת]", x)]
CUT = re.compile("(?:[.?!:][\"”’)\\]]*(?:</(?:i|b)>)*[\"”’)\\]]*\\s+(?=(?:<(?:i|b)>)*[\"“‘(\\[A-ZḤʿŠṬṢ])|;[\"”’)\\]]*\\s+)")


def ES(t):
    """(its notes' marks don't count: a mark goes with the word it follows)"""
    out, i, bare = [], 0, lambda x: re.search("[A-Za-z]", re.sub("<[^>]+>", "", x))
    u = t.replace("\ue010", ""); at = [k for k, c in enumerate(t) if c != "\ue010"] + [len(t)]
    for q in CUT.finditer(u):
        if bare(u[i:q.end()]): out.append(t[at[i]:at[q.end()]].strip()); i = q.end()
    x = u[i:].strip()
    if x or i < len(u) or not out and t.strip():
        y = t[at[i]:].strip()
        if y:
            if bare(x) or not out: out.append(y)
            else: out[-1] += " " + y
    return out


# ───────── which English goes with which Hebrew ─────────
def align():
    strip = lambda t: NIK.sub("", t)
    hw = lambda t: re.findall(r"[א-ת]+(?:[\"״'׳][א-ת]+)*[׳']?", strip(t))
    def ew(t):
        t = unicodedata.normalize("NFKD", re.sub(r"<[^>]+>", "", t)); t = "".join(c for c in t if not unicodedata.combining(c)); return [w.lower() for w in re.findall(r"[A-Za-z]+(?:['’ʾʿ][A-Za-z]+)*|\d+", t)]
    def stem(w):
        for _ in range(2):
            if len(w) > 3 and w[0] in "והבלמכשד": w = w[1:]
        return w
    H, E, idx = {}, {}, []; n = lambda D, w: D.setdefault(w, len(D) + 1)
    with open(RAW + "/corpus.txt", "w", encoding="utf-8") as f:
        for m in MS:
            T, Q = load(m, "he")["text"], load(m, "en")["text"]
            for c, ch in enumerate(T):
                for h, ha in enumerate(ch):
                    for s, x in enumerate(ha):
                        try: e = english(Q[c][h][s])[0].replace("\ue010", "")
                        except IndexError: e = ""
                        hs, es = HS(heb(x)[0]), ES(e); idx.append([m, c, h, s, len(hs), len(es)])
                        f.write("|".join(" ".join(str(n(H, stem(w))) for w in hw(q)) for q in hs) + "\t" + "|".join(" ".join(str(n(E, w)) for w in ew(q)) for q in es) + "\n")
    exe = RAW + "/align_en"; subprocess.run(["gcc", "-O2", "-o", exe, ROOT + "/tools/align_en.c", "-lm"], check=True); subprocess.run([exe, RAW + "/corpus.txt", RAW + "/cuts.txt"], check=True)
    out = {}
    for (m, c, h, s, a, b), l in zip(idx, open(RAW + "/cuts.txt", encoding="utf-8")):
        cut, pj = [], 0
        for q in l.split():
            i, j, p = q.split(":")
            if float(p) >= SURE and pj < int(j) < b and int(i) < a: cut.append([int(i), int(j)]); pj = int(j)
        if cut: out.setdefault(slug(m), {})[f"{c + 1}:{h + 1}:{s + 1}"] = cut
    json.dump(out, open(ROOT + "/tools/yerushalmi_cuts.json", "w"), separators=(",", ":")); print(sum(len(x) for v in out.values() for x in v.values()), "cuts")


# ───────── a comment's place in its paragraph: its dibbur hamatchil ─────────
FIN = str.maketrans("ךםןףץ", "כמנפצ")
def sk(w):
    w = w.translate(FIN); return w[0] + re.sub("[ויא]", "", w[1:]) if len(w) > 2 else w
def wordsAt(t):
    """the words of a text, each with the letters before it"""
    t = NIK.sub("", t); out, n = [], 0
    for q in re.finditer(r"[א-ת]+(?:[\"״'׳][א-ת]+)*[׳']?|[^א-ת]+", t):
        if isL(q.group()[0]): out.append((q.group(), n)); n += ltr(q.group())
    return out
LEAD = set("ומשני ופריך ומתמה וקאמר ומסיק ומהדר ומתרץ ופשיט ומיבעיא ופרכינן ומשנינן וקשה והדר ושואל ובעי וקאמרינן ומקשי ומפרש ומשיב מתני גמ הג הלכה וכו כו וגו כולי וכולי קתני דקתני".split())
def near(x, y):
    """how alike two words are, a letter more, less or another apart"""
    n, m = len(x), len(y)
    if abs(n - m) > 2: return 0
    d = list(range(m + 1))
    for i in range(1, n + 1):
        p, d[0] = d[0], i
        for j in range(1, m + 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x[i - 1] != y[j - 1]))
    return 1 - d[m] / max(n, m)
MEMO = {}
def alike(a, b):
    """a: a word of the dibbur hamatchil; b: a word of the text"""
    if (a, b) in MEMO: return MEMO[(a, b)]
    x, y = a.strip("'׳"), b.strip("'׳"); v = 0
    if x == y or sk(x) == sk(y): v = 1
    elif x == "ר" and y in ("רבי", "ריבי", "רב", "רבא"): v = 1
    elif a.endswith(("'", "׳")) and len(x) > 1 and y.startswith(x): v = .9                         # (cut short: יודע')
    elif '"' in x or "״" in x: v = .5 if y[:1] == x[:1] else 0
    elif len(x) > 2 and len(y) > 2:
        p, q = sk(x), sk(y); v = max(near(p, q), near(p[1:], q) - .1 if len(p) > 3 else 0, near(p, q[1:]) - .1 if len(q) > 3 else 0); v = v if v >= .66 else 0
    if len(MEMO) > 2000000: MEMO.clear()
    MEMO[(a, b)] = v; return v
def place(dh, W, frm):
    """→ the word of W the dibbur hamatchil begins at, or None. A word that is there once says more than one that is there ten times; what the commentator
    puts before the words he brings (ומשני, ופריך …) isn't counted"""
    D = [w for w in re.findall(r"[א-ת]+(?:[\"״'׳][א-ת]+)*[׳']?", NIK.sub("", dh)) if w.strip("'׳").replace('"', "") not in LEAD][:8]
    if not D or not W: return None
    M = [[alike(d, w) for w, _ in W] for d in D]; wt = [(.35 if len(d.strip("'׳")) < 3 else 1) / (1 + .25 * max(0, sum(v > .8 for v in r) - 1)) for d, r in zip(D, M)]; full = sum(wt); best = (0, None)
    for i in range(len(W)):
        for k0 in range(min(3, len(D))):
            if not M[k0][i]: continue
            k, j, got, end = k0, i, 0, i
            while k < len(D) and j < len(W) and j - i < len(D) + 5:
                if M[k][j]: got += wt[k] * M[k][j]; end = j; k += 1; j += 1
                elif j + 1 < len(W) and M[k][j + 1]: j += 1
                elif k + 1 < len(D) and M[k + 1][j]: k += 1
                elif k + 1 < len(D) and j + 1 < len(W) and M[k + 1][j + 1]: k += 1; j += 1
                else: break
            # (the comments come in the order of the text: one before where the last was is less likely, one far on a little)
            q = got / full - .05 * k0 - (.2 if i < frm else min(.12, (i - frm) * .0012))
            if q > best[0] + 1e-9: best = (q, i)
    return best[1] if best[0] >= .34 else None


def comment(h, src, first):
    h = re.sub(r"<(?!/?b>)[^>]+>", " ", h); h = re.sub(r"[\s\u200d\u200e]+", " ", h).strip(); h = re.sub(r"</b>(\s*)<b>", r"\1", h)
    q = re.match(r"^((?:מתני|גמ)['׳]?\s*)?<b>(.*?)</b>\s*(.*)$", h, re.S)
    if q: return ((q.group(1) or "").strip().replace("'", "׳") + " " if q.group(1) else "") + re.sub("</?b>", "", q.group(2)).strip(), re.sub("</?b>", "", q.group(3)).strip()
    return "", re.sub("</?b>", "", h).strip()


# ───────── the pesukim ─────────
BOOKS = {"Genesis": "genesis", "Exodus": "exodus", "Leviticus": "leviticus", "Numbers": "numbers", "Deuteronomy": "deuteronomy", "Joshua": "joshua", "Judges": "judges", "I Samuel": "i-samuel", "II Samuel": "ii-samuel", "I Kings": "i-kings", "II Kings": "ii-kings",
         "Isaiah": "isaiah", "Jeremiah": "jeremiah", "Ezekiel": "ezekiel", "Hosea": "hosea", "Joel": "joel", "Amos": "amos", "Obadiah": "obadiah", "Jonah": "jonah", "Micah": "micah", "Nahum": "nahum", "Habakkuk": "habakkuk", "Zephaniah": "zephaniah", "Haggai": "haggai",
         "Zechariah": "zechariah", "Malachi": "malachi", "Psalms": "psalms", "Proverbs": "proverbs", "Job": "job", "Song of Songs": "song-of-songs", "Ruth": "ruth", "Lamentations": "lamentations", "Ecclesiastes": "ecclesiastes", "Esther": "esther", "Daniel": "daniel",
         "Ezra": "ezra", "Nehemiah": "nehemiah", "I Chronicles": "i-chronicles", "II Chronicles": "ii-chronicles"}
REF = re.compile(r'data-ref="([^"]+?) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?"')
HE = None
def pesukim(raw, W, seen):
    """the pesukim its translator names on a paragraph, found in its words → [(first word, last word, sefer, perek, pasuk)]"""
    global HE
    if HE is None: HE = json.load(open(ROOT + "/data/search/he.json", encoding="utf-8"))
    out = []; S = [sk(w.strip("'׳")) if w.strip("'׳") not in ("יי", "ה", "ייי") else "יהה" for w, _ in W]
    for b, c, v, c2, v2 in dict.fromkeys(REF.findall(raw)):
        s = BOOKS.get(b)
        if not s or c2 and c2 != c: continue
        for x in range(int(v), min(int(v2 or v), int(v) + 12) + 1):
            try: P = [sk(w) if w not in ("יהוה",) else "יהה" for w in HE[s][int(c) - 1][x - 1].split()]
            except (IndexError, KeyError): continue
            at = collections.defaultdict(list)
            for k, w in enumerate(P): at[w].append(k)
            best = None
            for i, w in enumerate(S):
                for k in at.get(w, []) + (at.get(w[1:], []) if len(w) > 3 and w[0] in "ודשבלכמה" else []):
                    n = 1; miss = 0
                    while i + n < len(S) and k + n < len(P) and (S[i + n] == P[k + n] or (len(S[i + n]) > 3 and S[i + n][:-1] == P[k + n][:-1])): n += 1
                    q = sum(len(y) for y in S[i:i + n])
                    if (n >= 3 and q >= 7 or n == 2 and q >= 7) and (not best or q > best[0]): best = (q, i, i + n - 1)
            if best and not any(best[1] <= z and a <= best[2] for a, z, *_ in out): out.append((best[1], best[2], s, int(c), x))
    return out


# (15a is marked twice in the third perek of Peah, and 19a on the same word as 19b: by the list of pages it begins with the mishnah before)
SLIPS = {("Peah", "15a", 2, 0, 8), ("Peah", "19a", 2, 7, 1)}


def main():
    cuts = json.load(open(ROOT + "/tools/yerushalmi_cuts.json")); mish = json.load(open(ROOT + "/data/mishnah/index.json", encoding="utf-8"))["m"]
    shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT); idx = {"per": PER, "sedarim": [], "m": {}}; tot = collections.Counter()
    for sid, sen, she, ms in SEDARIM:
        idx["sedarim"].append({"id": sid, "en": sen, "he": she, "m": [slug(m) for m in ms]})
        for m in ms:
            s = slug(m); T, Q = load(m, "he")["text"], load(m, "en")["text"]; K = {k: (load(m, k) or {}).get("text") for k in ("kh", "sk", "pm", "mh")}; al = {}
            for nd in load(m, "schema")["alts"]["Vilna"]["nodes"]:
                for k, r in enumerate(nd["refs"]):
                    z = re.search(r" (\d+):(\d+):(\d+)", r or "")
                    if z: al.setdefault(am(num(nd["startingAddress"]) + k), tuple(map(int, z.groups())))
            pages, EN, PQ, NN, cur, late = {}, {}, {}, collections.Counter(), None, []; per, ha = [], []
            def open_(p):
                nonlocal cur
                while cur is not None and num(p) > num(cur) + 1: q = am(num(cur) + 1); pages[q] = {"g": [], "r": [], "t": []}; EN[q] = []; cur = q      # (an amud that is all commentary)
                cur = p; pages[p] = {"g": [], "r": [], "t": [], "hl": []}; EN[p] = []
            lanes = [("r", "kh"), ("r", "sk"), ("t", "pm"), ("t", "mh")] if K["kh"] else [("r", "pm"), ("t", "mh")]; C = collections.defaultdict(list)
            for c, ch in enumerate(T):
                if not any(x for ha_ in ch for x in ha_): continue
                ha.append([])
                for h, hal in enumerate(ch):
                    if not hal: ha[-1].append(None); continue
                    for si, x in enumerate(hal):
                        t, marks = heb(x); marks = [(0, p) for p in late] + [(n, p) for n, p in marks if p not in pages and (m, p, c, h, si) not in SLIPS]; late = []
                        if (m, c, h, si) == ("Peah", 2, 7, 0): marks.insert(0, (0, "19a"))
                        try: raw = Q[c][h][si]
                        except IndexError: raw = ""
                        e, notes = english(raw); hs, es = HS(t), ES(e); cut = [q for q in cuts.get(s, {}).get(f"{c + 1}:{h + 1}:{si + 1}", []) if q[0] > 1 or hs[0] not in ("משנה:", "הלכה:")]
                        # (what only brings in the words after it — "רבי חגיי שאל", "תני" — goes with them)
                        nl = [ltr(q) for q in hs]; keep = []; i0 = 0
                        for i, j in cut:
                            z = re.sub("[\ue010\\s]|</?i>", "", es[j - 1]); nx = next((q for q, _ in cut if q > i), len(hs))
                            if (z.endswith(":") or sum(nl[i0:i]) < 6) and sum(nl[i0:nx]) <= 190: continue
                            keep.append([i, j]); i0 = i
                        cut = keep
                        # the letters at which it is cut: into its pieces, and between amudim
                        off, n = [], 0
                        for q in hs: off.append(n); n += ltr(q)
                        total = n; late = [p for n, p in marks if n >= total]; marks = [(0 if n == 4 and hs[0] in ("משנה:", "הלכה:") else n, p) for n, p in marks if n < total]; B = [(off[i], j) for i, j in cut if i < len(off)]; bounds = [(0, 0)] + B; ends_ = B + [(total, len(es))]
                        seg = []                                   # (from, to, English, is it the first part of its piece, does it go on)
                        for (a, j0), (b, j1) in zip(bounds, ends_):
                            pts = [a] + sorted({n for n, _ in marks if a < n < b}) + [b]; E = " ".join(es[j0:j1])
                            if len(pts) == 2: seg.append((a, b, E, False)); continue
                            # over the foot of an amud: its English in two, as near as can be told — it's shown whole on both
                            w = E.split(" "); L = [len(z) + 1 for z in w]; S = sum(L); parts = []; k0 = 0
                            for z, (p, q) in enumerate(zip(pts, pts[1:])):
                                want = S * (q - a) / max(1, b - a); k1 = k0; acc = sum(L[:k0])
                                while k1 < len(w) and (acc < want or z == len(pts) - 2): acc += L[k1]; k1 += 1
                                k1 = max(k1, min(len(w), k0 + 1)); parts.append((p, q, " ".join(w[k0:k1]))); k0 = k1
                            for z, (p, q, y) in enumerate(parts): seg.append((p, q, y, z < len(parts) - 1))
                        # its letters, piece by piece
                        W = wordsAt(t); at = 0; where = []
                        pos = [i for i, q in enumerate(t) if isL(q)]
                        if not pos: continue
                        for z, (a, b, E, goes) in enumerate(seg):
                            for n, p in marks:
                                if n == a and not (z and where and where[-1][2] == p): open_(p); break
                            if cur is None: open_("1a")
                            i0 = pos[a] if a else 0; i1 = pos[b] if b < len(pos) else len(t)
                            while a and i0 > 0 and t[i0 - 1] in "\"“״([": i0 -= 1
                            if b < len(pos):
                                while i1 > 0 and t[i1 - 1] in "\"“״([": i1 -= 1
                            y = re.sub(r"^(משנה:|הלכה:)", r"<big>\1</big>", t[i0:i1].strip()); P = pages[cur]
                            if si == 0 and z == 0:
                                P["hl"].append([len(P["g"]), c + 1, h + 1]); ha[-1].append(cur)
                                if h == 0: per.append([c + 1, cur, len(P["g"])])
                            where.append((a, len(P["g"]), cur)); P["g"].append(y); EN[cur].append(E)
                            if goes: P["on"] = 1
                            elif "on" in P: del P["on"]
                        fnd = lambda n: next(q for q in reversed(where) if q[0] <= n)
                        # the notes: numbered on each amud, in their order there
                        k = 0
                        for a, i, p in where:
                            def put(_):
                                nonlocal k
                                y = note(notes[k]) if k < len(notes) else ""; k += 1; NN[p] += 1
                                return f'<sup title="{html.escape(y, quote=True)}">{NN[p]}</sup>' if y else ""
                            EN[p][i] = re.sub("\ue010", put, EN[p][i])
                        # the comments on it
                        for ln, src in lanes:
                            X = K[src]
                            try: l = X[c][h][si]
                            except (IndexError, TypeError): continue
                            frm = 0
                            for j, y in enumerate([l] if isinstance(l, str) else l):
                                if not re.search("[א-ת]", re.sub("<[^>]+>", "", y or "")): continue
                                dh, rest = comment(y, src, j == 0); w = place(dh, W, frm) if dh else None; tot[src] += 1
                                if w is None: tot[src + "?"] += 1; w = frm if W else 0
                                else: frm = w
                                _, i, p = fnd(W[w][1] if W else 0); C[(p, ln, src)].append([i, dh, rest, src])
                        for i, j, b, pc, pv in pesukim(raw, W, None):
                            a0 = W[i][1]; b0 = W[j][1] + ltr(W[j][0]); q = fnd(a0)
                            PQ.setdefault(q[2], []).append((q[1], a0 - q[0], min(b0, next((z[1] for z in seg if z[0] <= a0 < z[1]), b0)) - a0, b, pc, pv))
            for p in pages:
                for ln, src in lanes: pages[p][ln] += C.get((p, ln, src), [])
                if not pages[p].get("hl", 1): del pages[p]["hl"]
            ks = sorted(pages, key=num); assert [num(k) for k in ks] == list(range(num(ks[0]), num(ks[-1]) + 1)), (m, ks[:3], ks[-3:])
            nm = {q["numeric_equivalent"]: next((t["text"] for t in q["titles"] if t["lang"] == "he"), "") for q in load(m, "schema")["alts"]["Vilna"]["nodes"] if "numeric_equivalent" in q}; mp = {q[0]: q for q in mish.get(s, {}).get("per", [])}
            per = [[n, nm.get(n) or (mp.get(n) or ["", ""])[1], (mp.get(n) or ["", "", ""])[2], a, ks[-1] if i + 1 == len(per) else (per[i + 1][1] if per[i + 1][2] else am(num(per[i + 1][1]) - 1)), sg] for i, (n, a, sg) in enumerate(per)]
            idx["m"][s] = {"en": m, "he": re.sub(r"^תלמוד ירושלמי ", "", load(m, "he")["heTitle"]), "from": ks[0], "to": ks[-1], "per": per, "ha": ha, **({"kh": 1} if K["kh"] else {})}
            os.makedirs(f"{OUT}/{s}/en"); dump = lambda o, f: json.dump(o, open(f"{OUT}/{s}/{f}", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
            for k in range(0, len(ks), PER): dump({p: pages[p] for p in ks[k:k + PER]}, f"{k // PER}.json"); dump({p: EN[p] for p in ks[k:k + PER]}, f"en/{k // PER}.json")
            pq = {}
            for p, l in PQ.items():
                L = [ltr(re.sub("<[^>]+>", "", g)) for g in pages[p]["g"]]; o = {}
                for i, a, n, b, pc, pv in sorted(l):
                    if n > 0: o.setdefault(b, []).append([sum(L[:i]) + a, n, pc, pv]); tot["pq"] += 1
                pq[p] = o
            dump({p: pq[p] for p in sorted(pq, key=num)}, "pq.json"); tot["pages"] += len(ks); tot["pieces"] += sum(len(pages[p]["g"]) for p in ks); none = [p for p in ks if not pages[p]["g"]]; print(m, "nothing on", none) if none else None
    json.dump(idx, open(OUT + "/index.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    size = sum(os.path.getsize(f) for f in glob.glob(OUT + "/**/*.json", recursive=True)); shutil.rmtree(DEST, ignore_errors=True); os.rename(OUT, DEST)
    print(len(idx["m"]), "masechtot", dict(tot), round(size / 1e6, 1), "MB")


if __name__ == "__main__":
    align() if sys.argv[1:] == ["align"] else main()
