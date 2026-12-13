"""The midrash's English on the right dibbur hamatchil (the owner, 13 Dec 2026: "make sure the translation of Midrash
Dibbur Hamatkil is on the right dibbur hamatkil and not the previous one").

A section of the midrash is split into pieces at its dibburei hamatchil (scripts/build_midrash.py, split_section); its
English was split at the translation's “…” – lemmas paired with them by where they stand in the section. Where the
pairing took the lemma before (a verse quoted just before the dibbur hamatchil — “the beginning of Your word is truth” –
“in the beginning, Elokim created.”) or after, a piece's English began with the end of the one before it, or the
dibbur hamatchil's English sat in the piece before.

Here each section's English is put back together and every split point is looked for again: among the quotation
marks between the split points on either side, the quotation that best matches the piece's dibbur hamatchil — its
words in the English of the pasuk it is placed on (JPS and Metsudah), around where the dibbur hamatchil stands in the
pasuk; a quotation of another verse ("as it is stated: “…” (Tehillim 86:10)") counts against. A split moves only when
the new place is clearly better. The Hebrew is not touched.

  python3 tools/fix_midrash_en.py            (writes data/midrash-en/*.json; prints what moved)
  python3 tools/fix_midrash_en.py --dry      (prints only)
Then: python3 tools/build_manifest.py"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = ROOT + "/data/"
DRY = "--dry" in sys.argv
SHOW = "--show" in sys.argv
EN = json.load(open(D + "search/en.json"))
MT = json.load(open(D + "search/en-metsudah.json"))
HE = json.load(open(D + "search/he.json"))

STOP = set("""a an the and or of to in on at by for with from as is was were be been are am it its this that these those
he she they them his her their him i you your we our us my me who whom which what when where why how not no nor but so
than then there here thus also all any each every unto upon into out up down over said say says saying shall will would
should may might can could let o oh lo behold yea ye thee thou thy thine hath hast doth did do does done one""".split())
SAME = {"elokim": "god", "elohim": "god", "eloki": "god", "hashem": "lord", "adonai": "lord", "yhvh": "lord",
        "heavens": "heaven", "skies": "heaven", "sky": "heaven", "land": "earth", "began": "beginning", "begin": "beginning",
        "yisrael": "israel", "israelites": "israel", "moshe": "moses", "avraham": "abraham", "yaakov": "jacob", "yitzchak": "isaac",
        "yitzḥak": "isaac", "yosef": "joseph", "noach": "noah", "noaḥ": "noah", "kayin": "cain", "hevel": "abel", "adam": "man",
        "mitzrayim": "egypt", "egyptians": "egypt", "pharaoh": "pharaoh", "paro": "pharaoh", "aharon": "aaron",
        "emptiness": "unformed", "disorder": "void", "formless": "unformed", "hovered": "hovering", "sweeping": "hovering",
        "spirit": "wind", "ruaḥ": "wind", "ruach": "wind", "deep": "depths", "abyss": "depths", "firmament": "expanse",
        "dome": "expanse", "beheld": "saw", "seeing": "saw", "see": "saw", "sees": "saw", "made": "make", "making": "make",
        "created": "create", "creating": "create", "creation": "create", "spoke": "speak", "spake": "speak", "spoken": "speak",
        "went": "go", "gone": "go", "goes": "go", "came": "come", "comes": "come", "coming": "come"}

def words(t, all_=False):
    t = re.sub(r"<[^>]+>", " ", t or "").lower()
    t = re.sub(r"[’'ʼ]s\b", "", t)
    out = []
    for w in re.findall(r"[a-zḥ]+", t):
        w = SAME.get(w, w)
        if not all_ and (w in STOP or len(w) < 2): continue
        for suf in ("ings", "ing", "edst", "eth", "est", "ed", "es", "s"):
            if len(w) > len(suf) + 2 and w.endswith(suf) and w not in SAME.values(): w = w[: -len(suf)]; break
        out.append(w)
    return out

def verse(tbl, s, c, v):
    try: return tbl[s][c - 1][v - 1]
    except (KeyError, IndexError): return ""

NIK = re.compile(r"[֑-ׇ]")
def he_words(t): return [re.sub(r"[^א-ת]", "", w) for w in NIK.sub("", re.sub(r"<[^>]+>", " ", t)).replace("־", " ").split() if re.sub(r"[^א-ת]", "", w)]
SK = lambda w: re.sub(r"[וי]", "", w)

def dh_window(s, c, v, dh):
    """the pasuk's English words (both translations), and those around where the dibbur hamatchil stands in it (the
    pasuk the piece is on, or the one before or after it if the words are there)"""
    dw = [SK(w) for w in he_words(dh)]
    found = None
    for cc, vv in ((c, v), (c, v + 1), (c, v - 1), (c + 1, 1)):
        hw = [SK(w) for w in he_words(verse(HE, s, cc, vv))]
        if not hw or not dw: continue
        best = (0, 0)
        for i in range(len(hw)):
            n = 0
            while i + n < len(hw) and n < len(dw) and hw[i + n] == dw[n]: n += 1
            if n > best[1]: best = (i, n)
        if best[1] and (found is None or best[1] > found[3]): found = (cc, vv, hw, best[1], best[0])
    if found: c, v, hw, n, i0 = found; a, b = i0, i0 + max(n, len(dw))
    else: hw = [SK(w) for w in he_words(verse(HE, s, c, v))]; a, b = 0, len(hw)
    out = []
    for all_ in (False, True):                       # (content words; and every word, for a dibbur hamatchil of little words — “Who am I?”)
        P, W = set(), set()
        for tbl in (EN, MT):
            ew = words(verse(tbl, s, c, v), all_)
            P |= set(ew)
            if hw and ew:
                m, n = len(ew), len(hw)
                lo = max(0, int(a / n * m) - 1 - m // 10); hi = min(m, int(b / n * m + 0.999) + 1 + m // 10)
                W |= set(ew[lo:hi])
        out.append((P, W))
    return out, max(1, len(dw))

CITED = re.compile(r"(?:stated|written|says?|said|began|verse|states|writes|it is|as in|like|teaches)\s*[:,]?\s*(?:<[^>]+>\s*)*$", re.I)
def qtext(e, q0):
    q1 = e.find("”", q0 + 1)
    if q1 < 0 or q1 - q0 > 400: return None
    t = e[q0 + 1:q1]
    t = re.sub(r"\[[^\]]*\]", " ", t); t = re.sub(r"<i>.*?</i>", " ", t)
    return t

def related(e, q0, PW):
    """the share of the quotation's words that are in the pasuk at all (either translation)"""
    t = qtext(e, q0)
    if t is None: return 0
    (P, W) = PW[0]; qw = words(t)
    if not qw: (P, W) = PW[1]; qw = words(t, True)
    return sum(1 for w in qw if w in P) / len(qw) if qw else 0

def score(e, q0, PW, nd):
    """how well the quotation opening at q0 in e stands for the dibbur hamatchil"""
    t = qtext(e, q0)
    if t is None: return -9
    q1 = e.find("”", q0 + 1)
    (P, W) = PW[0]; qw = words(t)
    if not qw: (P, W) = PW[1]; qw = words(t, True)
    if not qw: return -9
    hit = sum(1 for w in qw if w in W); near = sum(1 for w in qw if w in P and w not in W); miss = sum(1 for w in qw if w not in P)
    sc = (hit + 0.35 * near - 0.6 * miss) / len(qw)
    sc -= 0.08 * max(0, len(qw) - (nd + 2))                    # (much longer than the dibbur hamatchil)
    after = e[q1 + 1:q1 + 40]
    if re.match(r"\s*[–—-]\s", after): sc += 0.15                 # a lemma: “…” –
    if re.match(r"\s*\([A-Z][^)]*\d+:\d+", after): sc -= 0.35   # a verse quoted with its reference
    before = re.sub(r"\s+", " ", e[max(0, q0 - 40):q0])
    if CITED.search(before): sc -= 0.4                          # "as it is stated: “…”"
    if re.search(r"(^|[.;:!?>]\s*|[–—]\s*)$", before) or q0 == 0: sc += 0.05   # (where a clause starts)
    return sc

HEB_NUM = {**{c: i + 1 for i, c in enumerate("אבגדהוזחט")}, **{c: (i + 1) * 10 for i, c in enumerate("יכלמנסעפצ")}, **{c: (i + 1) * 100 for i, c in enumerate("קרשת")}, "ך": 20, "ם": 40, "ן": 50, "ף": 80, "ץ": 90}
def gem(t): return sum(HEB_NUM.get(ch, 0) for ch in t)
HE_CITE = re.compile(r"<small>\([^)<]*?([א-ת]{1,4})[\s,]+([א-ת\"'״׳]{1,5})\)</small>")
EN_CITE = re.compile(r"\((?:[^()]*?\s)?(\d{1,3}):(\d{1,3})(?:[–-]\d+)?\)")
def cites_he(h): return [(m.start(), (gem(re.sub(r"[^א-ת]", "", m.group(1))), gem(re.sub(r"[^א-ת]", "", m.group(2))))) for m in HE_CITE.finditer(h)]
def cites_en(e): return [(m.start(), (int(m.group(1)), int(m.group(2)))) for m in EN_CITE.finditer(e)]
def lcs_pairs(a, b):
    n, m = len(a), len(b)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            dp[i][j] = 1 + dp[i + 1][j + 1] if a[i] == b[j] else max(dp[i + 1][j], dp[i][j + 1])
    out, i, j = [], 0, 0
    while i < n and j < m:
        if a[i] == b[j]: out.append((i, j)); i += 1; j += 1
        elif dp[i + 1][j] >= dp[i][j + 1]: i += 1
        else: j += 1
    return out

# looked at and left as they are (the move found for them was wrong)
KEEP = {"genesis 36:6:1", "numbers 6:2:11", "numbers 6:2:5"}

def main():
    changed_total = 0
    for f in sorted(os.listdir(D + "midrash-en")):
        s = f[:-5]
        H = json.load(open(D + "midrash/" + f)); E = json.load(open(D + "midrash-en/" + f))
        try: SEC = json.load(open(D + "midrash-sec/" + f))
        except FileNotFoundError: continue
        seq = []
        for c, ch in enumerate(H, 1):
            for v, lst in enumerate(ch, 1):
                for i, h in enumerate(lst or []):
                    seq.append((c, v, i, SEC.get(f"{c}:{v}:{i}"), h))
        groups, cur = [], []
        for x in seq:
            if cur and (x[3] is None or x[3] != cur[-1][3]): groups.append(cur); cur = []
            cur.append(x)
        if cur: groups.append(cur)
        moved = 0
        for g in groups:
            if len(g) < 2: continue
            ens = [E[c - 1][v - 1][i] if i < len(E[c - 1][v - 1] or []) else "" for c, v, i, _, _ in g]
            if not all(x and x.strip() for x in ens): continue
            full, cuts = "", []
            for k, x in enumerate(ens):
                if k: full += " "; cuts.append(len(full))
                full += x.strip()
            new = list(cuts)
            # the verses quoted: each split point between the English of the same two as in the Hebrew
            hes = [g[k][4] for k in range(len(g))]
            hfull, hcuts = "", []
            for k, x in enumerate(hes):
                if k: hfull += " "; hcuts.append(len(hfull))
                hfull += x
            HC, EC = cites_he(hfull), cites_en(full)
            pairs = lcs_pairs([x[1] for x in HC], [x[1] for x in EC]) if HC and EC else []
            def span(j):
                lo, hi = 0, len(full)
                for a, b in pairs:
                    if HC[a][0] < hcuts[j]: lo = max(lo, EC[b][0])
                    elif hi == len(full): hi = EC[b][0]
                return lo, hi
            for j in range(len(cuts)):
                c, v, i, _, h = g[j + 1]
                m = re.match(r"\s*<b>(.*?)</b>", h)
                if not m or f"{s} {c}:{v}:{i}" in KEEP: continue
                PW, nd = dh_window(s, c, v, m.group(1))
                lo = (new[j - 1] if j else 0) + 1
                hi = cuts[j + 1] - 1 if j + 1 < len(cuts) else len(full) - 1
                clo, chi = span(j)
                outside = not (clo <= cuts[j] <= chi) and bool(pairs)
                lo, hi = max(lo, clo), min(hi, chi)
                if hi <= lo: continue
                cur_sc = score(full, cuts[j], PW, nd) if full[cuts[j]:cuts[j] + 1] == "“" else -1
                best = (cur_sc, cuts[j])
                for q in [mm.start() for mm in re.finditer("“", full[lo:hi])]:
                    q += lo
                    if q == cuts[j]: continue
                    sc = score(full, q, PW, nd)
                    if sc > best[0]: best = (sc, q)
                # (only where the quotation it starts with now isn't from the pasuk at all — another verse quoted, or the
                # pasuk before — and the new one clearly is the dibbur hamatchil)
                cur_rel = related(full, cuts[j], PW) if full[cuts[j]:cuts[j] + 1] == "“" else 0
                # a short “…” – lemma where a clause starts is taken to be the dibbur hamatchil's own English, however
                # differently it is worded from the pasuk's translations (“His labor” –, “Mehetavel” –) — unless it is
                # the one before's
                cq = qtext(full, cuts[j]) or ""
                lemma = bool(re.match(r"”\s*[–—-]\s", full[full.find("”", cuts[j] + 1):][:4])) if "”" in full[cuts[j]:] else False
                starts = bool(re.search(r"(^|[.;:!?]\s*|<br>\s*|</b>\s*)$", full[max(0, cuts[j] - 12):cuts[j]])) or cuts[j] == 0
                short = len(re.findall(r"[A-Za-zḥḤ’']+", cq)) <= 2 * nd + 3
                prev_dh = None
                if j:
                    pm = re.match(r"\s*<b>(.*?)</b>", g[j][4])
                    if pm and not re.search(r"[א-ת]{1,3}, [א-ת]{1,3}$", pm.group(1)): prev_dh = dh_window(s, g[j][0], g[j][1], pm.group(1))
                was_prev = prev_dh is not None and score(full, cuts[j], prev_dh[0], prev_dh[1]) >= 0.6
                guarded = lemma and starts and short and not was_prev
                if best[1] != cuts[j] and ((outside and best[0] >= 0.5 and cur_sc < 0.4) or (not guarded and best[0] >= 0.85 and cur_sc < 0.3 and cur_rel < 0.34 and related(full, best[1], PW) >= 0.6)):
                    # (the split goes to where the clause with that quotation starts: an opening "[" or a bold lemma)
                    q = best[1]
                    k0 = full.rfind("<b>", max(lo, q - 4), q)
                    new[j] = k0 if k0 >= 0 else q - 1 if full[q - 1:q] == "[" else q
                    if SHOW:
                        print(f"{s} {c}:{v}:{i} {m.group(1)[:30]!r}  {cur_sc:.2f} → {best[0]:.2f}{'  (outside its verses)' if outside else ''}")
                        print("    was:", full[cuts[j]:cuts[j] + 90].replace("\n", " "))
                        print("    now:", full[new[j]:new[j] + 90].replace("\n", " "))
            if new == cuts: continue
            if any(b <= a for a, b in zip([0] + new, new + [len(full)])): continue
            parts = [full[a:b].strip() for a, b in zip([0] + new, new + [len(full)])]
            if not all(parts): continue
            for (c, v, i, _, _), p in zip(g, parts):
                E[c - 1][v - 1][i] = p
            moved += sum(1 for a, b in zip(cuts, new) if a != b)
        if moved:
            changed_total += moved
            print(f"{s}: {moved} split point{'s' if moved != 1 else ''} moved")
            if not DRY: json.dump(E, open(D + "midrash-en/" + f, "w"), ensure_ascii=False, separators=(",", ":"))
    print("moved", changed_total)

main()
