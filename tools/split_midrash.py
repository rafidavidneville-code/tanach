"""Every midrash on the pasuk it expounds, not only by its perek and halacha (the owner, 29 Dec 2026: "Ensure that all midrashim
are on the right possukim eg seperate them further than just their perakim and halachot"). Midrash Rabbah, Tehillim, Mishlei and
Shmuel (data/midrash*) and the Yalkut Shimoni on Nach (data/yalkut*): each piece is cut where it goes on to another dibbur
hamatchil and the rest put on that pasuk, Hebrew and English together (midsplit.py).
    python3 tools/split_midrash.py [--dry]
It always starts from the uncut pieces (git revision BASE), so it can be run again. Then: build_quotes.py, build_search.py,
build_manifest.py.

data/midrash keeps its numbering, since favourites, sheets and divrei Torah remember a comment by its place (c:v:i): the first
part stays where the piece was, the others are added after the comments already there, and data/midrash-sec/<slug>.json says
    "c:v:i"    its section ("ב, ג"), as before
    "~o:c:v"   the order to show that pasuk's comments in, when it isn't 0, 1, 2 …
    "~c:c:v:i" what was cut from that piece, in order: "c2:v2:i2,…" (a piece that opened with the words of another pasuk altogether
               is moved there whole: "" is left in its place, not shown)
    "~b"       the pieces that open their section — the page names it there ("פרשה ב · סימן ג": the owner, 29 Dec 2026,
               "include which one it is at the start of each comment that is at the beginning of one of these")
The number itself is no longer in the text, and the pasuk's words that open a section are bold, as in every other piece.
The Yalkut, a day old, is simply numbered again; data/yalkut-sec/<slug>.json has each piece's remez."""
import json, os, re, subprocess, sys
import midsplit as M
from midsplit import Book, split, NIK, D, ROOT
BASE = os.environ.get("BASE", "3af5abe"); DRY = "--dry" in sys.argv
def base(path):
    try: return json.loads(subprocess.run(["git", "-C", ROOT, "show", f"{BASE}:data/{path}"], capture_output=True, check=True).stdout)
    except subprocess.CalledProcessError: return None
def listing(d): return sorted(x.split("/")[-1][:-5] for x in subprocess.run(["git", "-C", ROOT, "ls-tree", "--name-only", BASE, f"data/{d}/"], capture_output=True, text=True).stdout.split())
def put(path, o):
    if DRY: return
    os.makedirs(os.path.dirname(D + path), exist_ok=True); json.dump(o, open(D + path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
LAB = re.compile(r"^\s*<b>([^<]{1,16})</b>\s*")
def bare(h, lab):
    """the text without the section's number at its head"""
    m = LAB.match(h); same = lambda x: re.sub("[^א-ת]", "", NIK.sub("", x)); return (h[m.end():], True) if m and same(m[1]) == same(lab) else (h, False)
def opening(h, bk, i):
    """the pasuk's words that open it, bold"""
    if h.startswith("<b>"): return h
    W = [w for w in M.toks(h)[:60] if w[0] == "w"]; z = 2 if [w[1] for w in W[:2]] == ["דבר", "אחר"] else 0; R = []; x = z
    T = [t for t in M.toks(h)[:60] if t[0] != "t"]
    for t in T[z:]:
        if t[0] != "w" or len(R) > 14: break
        R.append(t)
    while R and R[-1][1] in M.WG: R.pop()
    if not R: return h
    m = bk.hit([M.sk(w[1]) for w in R], i)[0]; heavy = [w for w in R[:m] if w[1] not in M.LIT]
    if not (m >= 2 and (heavy or m > 3) or m == 1 and len(R) == 1 and heavy and len(R[0][1]) > 3): return h
    a, b = T[0][2], R[m - 1][3]; inn = h[a:b]
    return h if "<" in inn else f"{h[:a]}<b>{inn}</b>{h[b:]}"
def opens(h, bk, cur, reach=60):
    """the pasuk whose words a piece opens with, when it is plainly not the one it is on"""
    T = [t for t in M.toks(h)[:44] if t[0] != "t"]; z = 2 if [t[1] for t in T[:2]] == ["דבר", "אחר"] else 0; R = []
    for t in T[z:]:
        if t[0] != "w" or len(R) > 14: break
        if t[1] not in M.WG: R.append(M.sk(t[1]))
    if len(R) < 3: return cur
    here = bk.hit(R, cur)[0]
    if here >= 2: return cur
    c = [(bk.hit(R, k)[0], -abs(k - cur), k) for k in {k for w in R[:3] for k in bk.by.get(w, []) if abs(k - cur) <= reach}]
    if not c: return cur
    m, _, k = max(c); lit = {M.sk(q) for q in M.LIT}
    return k if m >= 3 and m >= .75 * len(R) and sum(1 for x in c if x[0] == m) == 1 and any(w not in lit for w in R[:m]) else cur
# ── the pieces as they were cut before (one pasuk's section into its phrases): where that fell in the middle of a sentence —
# "אמר רבי שמעון בן לקיש, | הנה טוב מאד, זה העולם הזה" — they are one again, and a "דבר אחר," left at the end of a piece, or alone,
# goes with what follows it ──
PL = lambda h: re.sub(r"\s+", " ", NIK.sub("", re.sub("<[^>]+>", "", h or ""))).strip()
DA = r"ו?ד[\u0591-\u05c7]*ב[\u0591-\u05c7]*ר[\u0591-\u05c7]*\s+א[\u0591-\u05c7]*ח[\u0591-\u05c7]*ר[\u0591-\u05c7]*[\s,.:]*$"
DA_EN = re.compile(r"(?:\b(?:Another|Alternative|A different) [^.“”:!?,<>]{0,34}[,:]?|Alternatively[,:]?)\s*$")
SAYS = re.compile(r"(?:^|\s)(?:ו?אמר|ו?אומר|ו?אמרי|ו?אמרין|ו?אמרו|תני|תנא|פתר|פתרין|פתרי|דרש|דורש|ודורש|בשם|משם|משום|דאמר|רבנן|טעמיה|טעמיהו|פליגא|מדבר)(?:\s|$)")
LEADS = re.compile(r"(?:^|\s)(?:לומר|שנאמר|שכתוב|דכתיב|כתיב|וכתיב|הכתוב|אומר|אלא|טעם|מהו|למה|אימתי|לאו|לשעבר|כיצד|מנין|לו|לה|להם|ליה|לון|כך|הוי|זה|כתוב|אמר|הוא|היא|אם|על|מן|של|כי|שלשה|שהם|משלו|שנמשח|לשמי|היו|יהיו)$")
def midway(a, b):
    """was b cut off a in the middle of a sentence — what stands before it only leads up to it?"""
    a = PL(a); a = re.sub(r"^[א-ת]{1,4}, [א-ת]{1,4}(?:, [א-ת]{1,4})? ", "", a); a1 = re.sub(r"\([^)]*\)\s*[:,]?", "", a).strip(); a0 = re.sub(r"[\s\"״'׳)\]”“]+$", "", a)
    if not a0 or a0[-1] in ".:?!…": return False
    m = re.match(r"\s*<b>(.*?)</b>", b or ""); lem = PL(m[1]).split() if m else []
    if len(lem) <= 1 or not re.search(r"[,;.:]\s*$", a): return True
    seg = re.split(r"[.:?!]\s|[.:?!]$", re.sub(r"[\s,;]+$", "", a1))[-1]; last = re.split(r",\s*", seg)[-1]; n = len(last.split())
    if n <= 1 or (len(seg.split()) <= 4 and len(a1.split()) <= 7): return True
    return bool(SAYS.search(last) and n <= 11 and not re.search(r"(?:^|\s)(?:שנאמר|דכתיב|זה|זו|אלו)(?:\s|$)", last) or LEADS.search(last))
def mend(cs, es, labs):
    """→ {old index: the index its words are at now}; cs and es are changed in place"""
    to = {}; rep = None; carry = None
    for i, h in enumerate(cs):
        same = i and labs[i] == labs[i - 1]; e = es[i] if i < len(es) else ""; body = LAB.sub("", h, 1) if LAB.match(h) and re.sub("[^א-ת]", "", PL(LAB.match(h)[1])) == re.sub("[^א-ת]", "", labs[i]) else h
        if re.fullmatch(DA, re.sub("<[^>]+>", "", body).strip()) and i + 1 < len(cs) and labs[i + 1] == labs[i]: carry = (h.rstrip() + " ", e, i); continue
        if carry:
            hd, he, k = carry; to[k] = i; m = re.match(r"(<b>[^<]*</b>\s*)?(.*)$", hd, re.S) if LAB.match(hd) else None; lead, da = (m[1] or "", m[2]) if m else ("", hd)
            cs[i] = lead + ("<b>" + da + h[3:] if h.startswith("<b>") else da + h); cs[k] = ""; carry = None
            if i < len(es): es[i] = " ".join(x for x in (he, e) if x)
            if k < len(es): es[k] = ""
            rep = i; continue
        t = re.search(DA, cs[rep]) if rep is not None and same else None
        if t and t.start() > 0:                                                  # ("… דבר אחר," at the end of the one before)
            da = cs[rep][t.start():].rstrip() + " "; cs[rep] = cs[rep][:t.start()].rstrip(); cs[i] = "<b>" + da + h[3:] if h.startswith("<b>") else da + h
            if i < len(es) and rep < len(es):
                x = DA_EN.search(es[rep] or "")
                if x and x.start() > 0: es[i] = es[rep][x.start():].strip() + " " + (e or ""); es[rep] = es[rep][:x.start()].rstrip()
            rep = i; continue
        if same and rep is not None and midway(cs[rep], h):
            one = re.match(r"\s*<b>(.*?)</b>", h); cs[rep] = cs[rep].rstrip() + " " + (re.sub(r"^\s*<b>(.*?)</b>", r"\1", h) if one and len(PL(one[1]).split()) <= 1 else h).lstrip(); cs[i] = ""; to[i] = rep
            if i < len(es): es[rep] = " ".join(x.strip() for x in (es[rep] or "", e or "") if x and x.strip()); es[i] = ""
            continue
        rep = i
    return to
def secnum(l): return tuple(M.num(re.sub("[^א-ת]", "", x)) for x in l.split(",")) if l else (0,)
def midrash(slug):
    H, E, S = base(f"midrash/{slug}.json"), base(f"midrash-en/{slug}.json"), base(f"midrash-sec/{slug}.json"); bk = Book(slug); lm = slug in ("psalms", "proverbs", "i-samuel", "ii-samuel")
    nm = [len(ch) for ch in H]; had = bool(E); beg = []; gone = set(); wrong = 0; E = E or [[[] for _ in ch] for ch in H]; seq = {}; K = {}; kids = {}; cuts = moved = n0 = 0; new = []; N0 = {(a, b): len(cs or []) for a, ch in enumerate(H) for b, cs in enumerate(ch or [])}
    mended = 0
    for ci, ch in enumerate(H):
        for vi, cs in enumerate(ch or []):
            es = E[ci][vi] if ci < len(E) and vi < len(E[ci]) and E[ci][vi] else []
            for a, b in mend(cs or [], es, [S.get(f"{ci + 1}:{vi + 1}:{i}", "") for i in range(len(cs or []))]).items(): gone.add((ci, vi, a)); kids[(ci, vi, a)] = [f"{ci + 1}:{vi + 1}:{b}"]; mended += 1
            for i, h in enumerate(cs or []):
                n0 += 1; key = f"{ci + 1}:{vi + 1}:{i}"; lab = S.get(key, ""); q = seq[lab] = seq.get(lab, -1) + 1; K[(ci, vi, i)] = (secnum(lab), q, 0)
                es = E[ci][vi] if ci < len(E) and vi < len(E[ci]) and E[ci][vi] else []; e = es[i] if i < len(es) else ""; cur = bk.ix[(ci + 1, vi + 1)]
                if (ci, vi, i) in gone: continue
                h, op = bare(h, lab)
                to = opens(h, bk, cur); was, cur = cur, to
                if op: h = opening(h, bk, cur)
                if op and to == was: beg.append(key)
                H[ci][vi][i] = h
                r = split(h, e or "", bk, cur, max(0, cur - 6), min(len(bk.at) - 1, cur + 14), ("en" if e else True) if lm else False, 8 if lm else 5, 8 if lm else 4, not lm)
                if to != was:                                                   # (the whole of it to the pasuk it opens with)
                    H[ci][vi][i] = ""
                    if e: es[i] = ""
                    gone.add((ci, vi, i)); wrong += 1
                    for t, (he, en, p) in enumerate(r): new.append(((ci, vi, i), he, en, bk.at[p], lab, (secnum(lab), q, t), op and t == 0)); cuts += t > 0; moved += t > 0 and p != cur
                    continue
                if len(r) == 1: continue
                H[ci][vi][i] = r[0][0]
                if e: es[i] = r[0][1]
                for t, (he, en, p) in enumerate(r[1:], 1): new.append(((ci, vi, i), he, en, bk.at[p], lab, (secnum(lab), q, t), False)); cuts += 1; moved += p != cur
    touched = {(a, b) for a, b, _ in gone}
    for frm, he, en, (c, v), lab, k, op in new:
        L = H[c - 1][v - 1]
        if L is None: L = H[c - 1][v - 1] = []
        i = len(L); L.append(he); K[(c - 1, v - 1, i)] = k; S[f"{c}:{v}:{i}"] = lab; beg += [f"{c}:{v}:{i}"] if op else []; kids.setdefault(frm, []).append(f"{c}:{v}:{i}"); touched.add((c - 1, v - 1))
        while len(E) < len(H): E.append([[] for _ in H[len(E)]])
        while len(E[c - 1]) < len(H[c - 1]): E[c - 1].append([])
        el = E[c - 1][v - 1] or []; el += [""] * (i - len(el)); el.append(en or ""); E[c - 1][v - 1] = el
    S["~b"] = ",".join(beg)
    def now(k, seen=()):                                                        # (a piece put with another that was itself cut, or moved)
        a, b, i = (int(x) for x in k.split(":")); g = (a - 1, b - 1, i); l = kids.get(g, []) if k not in seen else []; return ([] if g in gone else [k]) + [y for x in l for y in now(x, seen + (k,))]
    for (a, b, i), l in list(kids.items()):
        l = list(dict.fromkeys(y for x in l for y in now(x))); S[f"~c:{a + 1}:{b + 1}:{i}"] = ",".join(l)
    for a, b in touched:
        n = len(H[a][b]); live = [i for i in range(n) if (a, b, i) not in gone]; ol = [i for i in live if i < N0[(a, b)]]; srt = all(K[(a, b, x)] <= K[(a, b, y)] for x, y in zip(ol, ol[1:]))
        if srt: o = sorted(live, key=lambda i: K[(a, b, i)])
        else:                                                                   # (the pieces already here in their own order; a new one after what it follows)
            o = list(ol)
            for i in sorted((i for i in live if i >= N0[(a, b)]), key=lambda i: K[(a, b, i)]):
                at = max((o.index(x) + 1 for x in o if K[(a, b, x)] < K[(a, b, i)]), default=0); o.insert(at, i)
        if o != list(range(n)): S[f"~o:{a + 1}:{b + 1}"] = ",".join(map(str, o))
    assert [len(ch) for ch in H] == nm
    put(f"midrash/{slug}.json", H); put(f"midrash-sec/{slug}.json", S)
    if had: put(f"midrash-en/{slug}.json", E)
    print(f"midrash {slug:15} {n0} pieces, {cuts} cut off, {moved} of them to another pasuk; {wrong} moved whole; {mended} put back together")
def yalkut(slug):
    H, E = base(f"yalkut/{slug}.json"), base(f"yalkut-en/{slug}.json"); bk = Book(slug); out = [[[] for _ in ch] for ch in H]; n0 = cuts = moved = 0; T = []; lab = ""; was = None
    for ci, ch in enumerate(H):
        for vi, cs in enumerate(ch or []):
            for i, h in enumerate(cs or []):
                if not h: continue
                n0 += 1; m = re.match(r"<b>(רמז [^<]+)</b>", h); lab = m[1].strip() if m else lab; e = ""
                try: e = E[ci][vi][i] or ""
                except (TypeError, IndexError): pass
                h = bare(h, lab)[0]; cur = opens(h, bk, bk.ix[(ci + 1, vi + 1)]); h = opening(h, bk, cur); r = split(h, e, bk, cur, max(0, cur - 4), min(len(bk.at) - 1, cur + 16), "en" if e else True, 8, 8, False)
                for t, (he, en, p) in enumerate(r): T.append((p, len(T), he, en, lab, t == 0 and lab != was)); cuts += t > 0; moved += t > 0 and p != cur
                was = lab
    # (in the order of the pesukim; on one pasuk, in the Yalkut's own order)
    EN2 = [[[] for _ in ch] for ch in H]; S = {}; beg = []
    for p, _, he, en, lb, op in sorted(T, key=lambda x: (x[0], x[1])):
        c, v = bk.at[p]; L = out[c - 1][v - 1]; S[f"{c}:{v}:{len(L)}"] = lb; beg += [f"{c}:{v}:{len(L)}"] if op else []; L.append(he); EN2[c - 1][v - 1].append(en or "")
    S["~b"] = ",".join(beg); put(f"yalkut/{slug}.json", out); put(f"yalkut-sec/{slug}.json", S)
    if E is not None: put(f"yalkut-en/{slug}.json", EN2)
    if cuts: print(f"yalkut {slug:16} {n0} pieces, {cuts} cut off, {moved} of them to another pasuk")
    return n0, cuts, moved
if __name__ == "__main__":
    for s in listing("midrash"): midrash(s)
    a = [yalkut(s) for s in listing("yalkut")]; print("yalkut", *map(sum, zip(*a)))
