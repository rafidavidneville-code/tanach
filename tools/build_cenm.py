#!/usr/bin/env python3
"""The English of the Mishnah's commentators, where there is one (the owner, 30 Dec 2026: "After this is completed find English for Rambam, Rav
Meshanetz and bartenura on the Mishnah"; and of all the site's English: "find established translations online from orthodox sources"):
      v   the Bartenura — Rabbi Shraga Silverstein, "The Mishna with Obadiah Bartenura" (CC-BY): on 29 masechtot. His is the mishnah in English with the
          Bartenura in brackets where he explains it, so each bracket is matched here to the comment it is of (below); it is used only where that is
          sure, and all of the comment is there
      a   the Bartenura — Rabbi Robert Alpert, 2020–22 (CC-BY), comment by comment, on all of the Mishnah: where there is no v. (A Conservative rabbi:
          it is said wherever it is shown, and in the list of sources)
      s   Sefaria's volunteers (CC0): the Rambam on Avot, on the thirteen principles (Sanhedrin 10), and on much of Bava Kamma and Bava Metzia, and
          here and there; two of the Rash
Not brought: Rabbi Alpert's Rambam on seven masechtot of Moed (2023), which has no licence said. The Rash MiShantz has no English anywhere.

Raw files, from Sefaria's export (storage.googleapis.com/sefaria-export/json/Mishnah), beside the Hebrew ones of build_mishnah.py in $MISHNAH_RAW:
<m>.ss.json, <m>.bart-a.json, <m>.bart-s.json, <m>.rambam-s.json, <m>.rash-s.json. Run after build_mishnah.py (which makes data/mishnah again).

Makes data/mishnah/<m>/cen/<k>.json, ten pages to a file as the Mishnah's own: {"2a": {"t0": ["v", html], "r3": ["s", html]}, …} — the comment by its
lane, as in the page's file — and in data/mishnah/index.json cen: [the files there are], as tools/build_cen.py does for the Gemara. In the html <dfn> is
the mishnah's words that are explained.

How a bracket of his is known to be of a comment: in each mishnah both go in the mishnah's order, so they are matched one after the other (dp) by how
alike his English is to Rabbi Alpert's of the same comment; and then checked by where in the mishnah each stands (the dibbur hamatchil among its Hebrew
words, the bracket among his English ones), and by their lengths."""
import collections, difflib, html, json, math, os, re, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_cen import lines, put, raw_of
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + "/data/mishnah"; RAW = os.environ.get("MISHNAH_RAW", "/home/claude/raw/mishnah")
ALSO = {"avot": "pirkei-avot", "uktzin": "oktzin"}
NIK = re.compile("[\u0591-\u05c7]"); TAG = re.compile("<[^>]+>")
plain = lambda t: re.sub(r"\s+", " ", TAG.sub("", t or "")).strip()
heb = lambda t: re.sub("[^א-ת]", "", TAG.sub("", t or ""))
esc = lambda t: html.escape(t, quote=False)
am = lambda i: f"{i // 2 + 1}{'ab'[i % 2]}"


def raw(m, ext):
    f = f"{RAW}/{ALSO.get(m, m)}.{ext}.json"
    if not os.path.exists(f): return None
    x = json.load(open(f, encoding="utf-8"))["text"]; return x.get("", []) if isinstance(x, dict) else x


def at(X, *k):
    for i in k:
        if not isinstance(X, list) or i >= len(X): return None
        X = X[i]
    return X


seg = lambda X, c, v: (lambda Z: [Z] if isinstance(Z, str) else [z if isinstance(z, str) else "" for z in Z or []])(at(X, c, v))

# ── how alike two pieces of English are: their words (as they are said in Hebrew or in English, the same), and the pesukim they bring ──
STOP = set("""a an the and or of to in on is are was were be been it its that this these those for from by with as at not no if he she they his her their them him we
    our i you your one who which what when where than then so but all any there here has have had do does did will would shall should may can could into out up also
    only even though because until after before upon since such other another being same more most each every some said says say teaches taught lit literally etc about
    over under thus while whom whose just very were own within without between both mishnah mishna""".split())
VAR = {w: k for k, l in {"shabat": "sabbath shabbath shabbat shabbos", "sage": "rabbis sages sage", "tum": "impurity impure uncleanness uncleanliness unclean defiled defilement tumah tamei",
    "tah": "clean pure purity", "teruma": "terumah teruma heave", "kohen": "priest priests cohein cohen kohein cohanim kohanim", "halacha": "law halachah halakhah halakha", "hashem": "lord god almighty",
    "forbid": "forbidden interdicted prohibited prohibition", "permit": "permitted permissible", "offer": "offering offerings sacrifice sacrifices", "temple": "temple sanctuary", "woman": "woman women",
    "gentil": "gentile gentiles idolater idolaters heathen worker workers", "": "ritual ritually"}.items() for w in l.split()}
BOOK = re.compile(r"\b(Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Samuel|Kings|Isaiah|Jeremiah|Ezekiel|Psalms?|Proverbs|Job|Ruth|Lamentations|Ecclesiastes|Esther|Daniel|Ezra|Nehemiah|Chronicles|Hosea|Joel|Amos|Jonah|Micah|Nahum|Zephaniah|Haggai|Zechariah|Malachi)\s+(\d+):(\d+)", re.I)


def stem(w):
    if w in VAR: return VAR[w]
    for s in ("ations", "ation", "ings", "ing", "ied", "ies", "edly", "ed", "es", "s", "ly"):
        if w.endswith(s) and len(w) - len(s) >= 3: w = w[:-len(s)]; break
    return w[:7]


def toks(t):
    t = TAG.sub(" ", t); o = []
    for b, c, v in BOOK.findall(t): o += [b.lower()[:5] + c + ":" + v] * 3
    for w in re.findall(r"[a-z']+|\d+", BOOK.sub(" ", t).lower().replace("’", "'")):
        w = re.sub("'s$", "", w.strip("'"))
        if w in STOP or (len(w) < 3 and not w.isdigit()): continue
        if stem(w): o.append(stem(w))
    return o


class Alike:
    def __init__(s, docs): s.df = collections.Counter(w for d in docs for w in set(d)); s.n = max(1, len(docs))
    def vec(s, d): return {w: (1 + math.log(k)) * math.log(1 + s.n / (s.df.get(w, 0) + .5)) for w, k in collections.Counter(d).items()}
    def of(s, a, b):
        a, b = s.vec(a), s.vec(b)
        return sum(v * b.get(w, 0) for w, v in a.items()) / math.sqrt(sum(v * v for v in a.values()) * sum(v * v for v in b.values())) if a and b else 0


def dp(n, k, sure):
    """the comments, the brackets → [(comment, bracket)], both in order, so that they are together as sure as can be (sure(i, j)); either may be left out"""
    best = [[0] * (k + 1) for _ in range(n + 1)]; W = {(i, j): sure(i, j) for i in range(n) for j in range(k)}
    for i in range(n - 1, -1, -1):
        for j in range(k - 1, -1, -1): best[i][j] = max(best[i + 1][j], best[i][j + 1], best[i + 1][j + 1] + W[i, j] - .1)
    out = []; i = j = 0
    while i < n and j < k:
        if best[i][j] == best[i + 1][j]: i += 1
        elif best[i][j] == best[i][j + 1]: j += 1
        else: out.append((i, j)); i += 1; j += 1
    return out


# ── Rabbi Silverstein's: the mishnah's words, and the brackets ──
def pieces(t):
    """→ [(the mishnah's words before it, the bracket)], and the words after the last; None where one is left open, or was never opened"""
    t = plain(re.sub(r"<br\s*/?>", " ", t or "")); out, d, last, st = [], 0, 0, 0
    for i, ch in enumerate(t):
        if ch == "[":
            if not d: st = i
            d += 1
        elif ch == "]":
            if not d: return None, None
            d -= 1
            if not d: out.append((t[last:st].strip(), t[st + 1:i].strip())); last = i + 1
    return (None, None) if d else (out, t[last:].strip())


words = lambda h: re.findall(r"[א-ת]+", NIK.sub("", re.sub("[\"״׳']", "", TAG.sub(" ", h or ""))))


def place(H, dh, frm):
    """where in the mishnah the dibbur hamatchil ends (as a part of its letters), and at which word it begins"""
    W = words(H); D = [w for w in words(dh) if w not in ("וכו", "כו", "וגו")]; best = None
    for i in range(len(W)):
        n, j = 0, i
        for d in D:
            if j < len(W) and (W[j] == d or (len(d) > 3 and len(W[j]) > 3 and difflib.SequenceMatcher(None, W[j], d).ratio() >= .8)): n += 1; j += 1
            elif j + 1 < len(W) and W[j + 1] == d: n += 1; j += 2
            else: break
        if n and (best is None or n > best[0] or (n == best[0] and best[1] < frm <= i)): best = (n, i, j)
    if not best or best[0] < min(2, len(D)): return None
    return sum(len(w) for w in W[:best[2]]) / max(1, sum(len(w) for w in W)), best[1]


def his(lit, b, n):
    """a bracket of his as the comment's English: the mishnah's words it explains (n: how many the dibbur hamatchil has in Hebrew), and what it says"""
    for x, y in ((r"\bL rd\b", "L-rd"), (r"\bG d\b", "G-d"), (r"\s+([,.;:!?])", r"\1")): lit, b = re.sub(x, y, lit), re.sub(x, y, b)
    m = re.match(r"^\(\s*[\"“]([^\"”]{2,120})[\"”]\s*:?\s*\)\s*:?\s*", b)                             # (the words, said again: ("writs of selection":) …)
    if m and len(b) > m.end(): lit, b = m[1], b[m.end():]
    if re.match(r"^\([^()]*(?:\([^()]*\)[^()]*)*\)$", b): b = b[1:-1].strip()
    b = b.strip(); lit = re.sub(r"^[\s,.;:!?)\]”—–-]+", "", lit); lit = re.sub(r"[\s,;:—–-]+$", "", lit); most = max(6, round(n * 1.9) + 4); w = lit.split()
    if len(w) > most:
        cut = [x.end() for x in re.finditer(r"[.;:!?,]\s+|\s[—–]\s+", lit)]; lit = next((lit[k:] for k in cut if 2 <= len(lit[k:].split()) <= most), "")        # (from where a clause of it begins; if none does, it isn't said)
    lit = lit.strip()
    for a, z in (("(", ")"), ("“", "”")):                                                          # (a bracket or a quotation mark that has lost its other)
        if lit.count(a) != lit.count(z): lit = lit.replace(a, "").replace(z, "")
    if lit.count('"') % 2: lit = lit.replace('"', "")
    big = lambda t: re.sub(r"^([\"“‘(']*)([a-z])", lambda x: x[1] + x[2].upper(), t)
    if not re.search("[A-Za-z]", lit): return esc(big(b))
    end = re.search(r"[.?!][\"”')]*$", lit); return f"<dfn>{esc(big(lit))}{'' if end else ':'}</dfn> " + esc(big(b) if end else b)


# ── Rabbi Alpert's ──
def alpert(e):
    """without the Hebrew at its head, which the comment has"""
    L = [l for l in lines(e) if re.search(r"\w", raw_of(l))]; t = raw_of(L[0]) if L else ""; m = re.match(r"^[^A-Za-z]*[א-ת][^A-Za-z]*?(?=[\[(“\"'‘]*[A-Za-z])", t)
    if m:
        n = len(re.sub(r"[\[(“\"'‘]+$", "", m[0]))
        for r in L[0]:
            if r[3] is None and n > 0: k = min(n, len(r[0])); r[0] = r[0][k:]; n -= k
    o = "<br>".join(x for x in (put([r for r in l if r[0] or r[3]], False) for l in L) if x); o = re.sub(r"^(?:\s|[–—:.,;-])+", "", o)
    return re.sub(r"^((?:<i>|[\[(“\"'‘])*)([a-z])", lambda x: x[1] + x[2].upper(), o)


dhof = lambda z: (lambda m: m[1] if m and heb(m[1]) else re.split(r"[.:]", TAG.sub("", z))[0])(re.match(r"^\s*<b>(.*?)</b>", re.sub(r"\s+", " ", z)))
head = lambda e: heb(re.split(r"[–—-]{1,2}\s*(?=[^א-ת]*[A-Za-z])", TAG.sub("", e or ""))[0])                           # (the Hebrew his begins with)


def right(Z, E, who):
    """his at the comments they are of: some stand there one off (known by the Hebrew they begin with)"""
    H = [heb(z) for z in Z]; like = lambda h, z: sum(b.size for b in difflib.SequenceMatcher(None, h, z[:len(h) + 12], autojunk=False).get_matching_blocks()) / max(1, len(h)); go = {}
    for j, e in enumerate(E):
        h = head(e)
        if not e.strip() or len(h) < 4 or (j < len(H) and like(h, H[j]) >= .62): continue
        b = max(((like(h, z), -abs(i - j), i) for i, z in enumerate(H) if z), default=(0, 0, 0))
        if b[0] >= .78 and b[2] != j: go[j] = b[2]
    out = [""] * max(len(Z), len(E))
    for j, e in enumerate(E):
        if j not in go and e.strip(): out[j] = e
    for j, i in go.items():
        if not out[i].strip() or i in go: out[i] = E[j]; MOVED.append((who, j, i))
    return out
MOVED = []


def main():
    idx = json.load(open(OUT + "/index.json", encoding="utf-8")); M = idx["m"]; tot = collections.Counter(); size = 0; LOW = []
    for m, K in M.items():
        K.pop("cen", None); shutil.rmtree(f"{OUT}/{m}/cen", ignore_errors=True); E = collections.defaultdict(dict)                       # (perek, mishnah, comment) → [who, html], for each lane
        if K["out"] == "bart":
            H, A, V, C, he = raw(m, "bart"), raw(m, "bart-a"), raw(m, "ss"), raw(m, "bart-s"), raw(m, "he"); rows, docs = [], []
            for c, P in enumerate(H):
                for v in range(len(P or [])):
                    Z = seg(H, c, v); a = right(Z, seg(A, c, v), f"{m} {c + 1}:{v + 1}"); s = seg(C, c, v) if C else []; on = [j for j, z in enumerate(Z) if heb(z)]; en = [plain(re.sub("[א-ת][^A-Za-z]*", " ", a[j])) if j < len(a) else "" for j in on]
                    p, rest = pieces(at(V, c, v)) if V else (None, None); ta, tb = [toks(x) for x in en], [toks(b) for _, b in p or []]; docs += ta + tb; rows.append((c, v, Z, a, s, on, en, p, rest, ta, tb))
            S = Alike(docs)
            for c, v, Z, a, s, on, en, p, rest, ta, tb in rows:
                got = {}
                if p:
                    lit = [len(re.sub("[^a-z]", "", x.lower())) for x, _ in p]; T = max(1, sum(lit) + len(re.sub("[^a-z]", "", (rest or "").lower()))); frm, stand = 0, []
                    for j in on: q = place(at(he, c, v) or "", dhof(Z[j]), frm); frm = q[1] if q else frm; stand.append(q and q[0])                # (where each comment is, in the mishnah)
                    W = {(i, j): S.of(ta[i], tb[j]) for i in range(len(on)) for j in range(len(p))}; off = lambda i, j: None if stand[i] is None else abs(stand[i] - sum(lit[:j + 1]) / T); long = lambda i, j: len(p[j][1]) / max(1, len(en[i]))
                    def sure(i, j):
                        o, r = off(i, j), long(i, j)
                        return W[i, j] + (0 if o is None else .28 if o <= .03 else .22 if o <= .07 else .12 if o <= .12 else 0 if o <= .2 else -.25) + (.12 if .35 <= r <= 1.6 else 0 if .22 <= r <= 2.3 else -.3)
                    for i, j in dp(len(on), len(p), sure):
                        w, r, few = W[i, j], long(i, j), len(en[i].split()) <= 9
                        if not en[i] or sure(i, j) < .36 or not (r >= .5 or (few and r >= .3)) or (w < .12 and len(ta[i]) >= 8): continue
                        if any(W[x, j] > w + .1 for x in range(len(on)) if x != i) or any(W[i, y] > w + .1 for y in range(len(p)) if y != j): tot["(not sure whose)"] += 1; continue
                        got[on[i]] = ["v", his(p[j][0], p[j][1], len(words(dhof(Z[on[i]]))))]; LOW.append((sure(i, j), w, r, off(i, j), m, c + 1, v + 1, on[i]))
                for j in on:
                    if j in got: E["t"][c, v, j] = got[j]
                    elif j < len(a) and re.search("[A-Za-z]", TAG.sub("", a[j])): E["t"][c, v, j] = ["a", alpert(a[j])]
                    elif j < len(s) and re.search("[A-Za-z]{3}", TAG.sub("", s[j])): E["t"][c, v, j] = ["s", alpert(s[j])]
                    else: tot["the Bartenura, none"] += 1; continue
                    tot["the Bartenura " + E["t"][c, v, j][0]] += 1
        for ext, ln, own in (("rambam", "r", "rambam"), ("rash", "t", "rash")):
            X = raw(m, ext + "-s")
            if not X or (ln == "t" and K["out"] != "rash"): continue
            H = raw(m, own)
            for c, P in enumerate(X):
                for v in range(len(P or [])):
                    L = [x for x in seg(X, c, v)]; Z = seg(H, c, v); on = [j for j, z in enumerate(Z) if heb(z)]
                    if not any(x.strip() for x in L) or not on: continue
                    cut = next((k for k, x in enumerate(L) if "appears in other versions of Rambam" in x), len(L)); L = L[:cut]          # (what is only in other editions of him)
                    if len(on) == 1: L = {on[0]: L}
                    else: L = {j: [L[j]] for j in on if j < len(L) and L[j].strip()} if len([x for x in L if x.strip()]) <= len(on) else {}
                    for j, x in L.items():
                        x = [re.sub(r"^\s*(?:Mishanah|Mishnah|Commentary)\s*:\s*", "", y).replace("\" Commentary: ", "\"<br>") for y in x if re.search("[A-Za-z]{2}", TAG.sub("", y))]
                        if not x: continue
                        t = [alpert(y) for y in x]
                        if len(t) > 1 and len(plain(t[0])) < 170: t = [f"<dfn>{re.sub(r'[ .:…]+$', '', t[0]).strip()}…</dfn> {t[1]}"] + t[2:]
                        E[ln][c, v, j] = ["s", "<br>".join(t)]; tot[f"{ext} s"] += 1
        # by the page, and the comment's place in its lane, as build_mishnah.py counts them
        files = collections.defaultdict(dict)
        for ln, own in (("r", "rambam"), ("t", K["out"])):
            if not E[ln]: continue
            H = raw(m, own)
            for i, (c, a, b) in enumerate(K["pg"]):
                n = 0
                for v in range(a, b + 1):
                    for j, z in enumerate(seg(H, c - 1, v - 1)):
                        if not heb(z) and "<img" not in z: continue
                        x = E[ln].get((c - 1, v - 1, j))
                        if x and re.search("[A-Za-z]", TAG.sub("", x[1])): files[i // idx["per"]].setdefault(am(2 + i), {})[f"{ln}{n}"] = x
                        n += 1
        if files: os.makedirs(f"{OUT}/{m}/cen"); K["cen"] = sorted(files)
        for k, x in files.items():
            f = f"{OUT}/{m}/cen/{k}.json"; json.dump(x, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); size += os.path.getsize(f)
    json.dump(idx, open(OUT + "/index.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(dict(tot)); print("put at the comment they are of:", len(MOVED), MOVED[:30]); print(sum("cen" in x for x in M.values()), "mesechtot,", round(size / 1e6, 1), "MB")
    if os.environ.get("CEN_LOW"): json.dump(sorted(LOW), open(os.environ["CEN_LOW"], "w"))


if __name__ == "__main__": main()
