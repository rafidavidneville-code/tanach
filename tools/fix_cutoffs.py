"""Tidy the meforshim's texts (the owner: "Rashi Bereishit 44:19 is cut off — ensure this hasn't happened anywhere else
and fix"; "the formatting for the next Rashi is awkward — fix all like this").

1. Cut-off comments.  Sefaria's texts sometimes end a comment mid-sentence because it runs on into the dibbur hamatchil
   of the next pasuk ("…וְאַף עַל פִּי כֵן" ⟶ 44:20 "ונאמר אל אדוני, לא כחדנו ממך דבר").  On the site the end of
   the sentence was then only under the next pasuk.  A comment counts as cut when its text stops without a full stop
   on a comma, a dash, an ellipsis or a joining word (כי, אך, ואם, לפיכך, ואף על פי כן …), and the next comment is
   the first one on the very next pasuk.  The cut comment gets the rest of its sentence: the next comment from its
   dibbur hamatchil up to its first full stop (plain, not bold — it's a quote of the pasuk, which the red quotes mark).
   The next comment stays where it is.  Run twice, nothing changes the second time (a completed comment ends in a stop).
2. Direction marks (U+202A–U+202E, and U+200E/U+200F beside Hebrew or at the ends) that came with the texts are taken
   out: they can turn a line of Hebrew around and they break searching ("פרש״‎י").
3. Rashi's dibbur hamatchil is "<b>DH.</b> text" in nearly every comment; the few written "<b>DH</b>, text",
   "<b>DH</b> – text", "<b>DH</b>. text" or "<b>DH</b> text" (one bold, at the start) are made the same.
4. English: a dibbur hamatchil printed in CAPITALS (the 1929 Rosenbaum–Silbermann Rashi that fills a few gaps, Chavel,
   Strickman, the Kli Yakar and Malbim translations …) becomes <b>Normal case.</b>; Silbermann's Hebrew words before it
   are dropped (the Hebrew is beside it), its "MY LORD" (= אדני, my master — names had turned LORD into Hashem) is "my
   master"; Metsudah's Hebrew dibbur hamatchil loses its stray spaces ("<b> מְתִם .</b>" → "<b>מְתִם</b> means …");
   a Rashi translation that starts with the Hebrew dibbur hamatchil unbolded has it bold.
The alignment of a changed comment (data/align/…) is dropped, so Line by line matches it afresh.
Then:  python3 tools/build_quotes.py <slugs>;  python3 tools/build_search.py;  python3 tools/build_manifest.py
Usage: python3 tools/fix_cutoffs.py [--dry] [--show]"""
import json, os, re, sys, glob, html as H

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = ROOT + "/data/"
I = json.load(open(D + "index.json"))
DRY = "--dry" in sys.argv
SHOW = "--show" in sys.argv

NIK = re.compile(r"[֑-ׇ]")
BIDI_ANY = re.compile(r"[‪-‮]")
BIDI_HE = re.compile(r"(?<=[֐-׿\"'״׳])[‎‏]+|[‎‏]+(?=[֐-׿\"'״׳])")
BIDI_ENDS = re.compile(r"^[‎‏\s]+|[‎‏]+(?=\s*(?:</[a-z]+>\s*)*$)")
FOOT = re.compile(r'<sup[^>]*>.*?</sup>|<i class="footnote">(?:[^<]|<(?!/?i\b)[^>]*>|<i\b[^>]*>.*?</i>)*?</i>', re.S)


def plain(h):
    return H.unescape(re.sub(r"<[^>]+>", "", FOOT.sub("", h or ""))).strip()


# ---------- 1. cut-off comments ----------
END = ':׃.?!)]"\'״׳;*'
TRAIL = re.compile(r"(חסלת|נשלם|סליק|שלימא|השלמת|פרשת \S+$|סדר \S+$|ספר \S+$)")
CONN = set("""כי אלא אך לכך לפיכך עתה עכשיו סופו שהוא שהיא אשר על אל את כמו והם והוא והיא ואם אם וכן וזהו וטעם ופירוש
ואמר ואמרו ואף אף שאף ותראה והנה ויאמרו באמרו שאתה או גם ולכן לכן אבל רק ומתוך ויש מה כאילו כלומר שנאמר דכתיב שכתוב
וזה זה ובזה בזה אמר כן לפי מפני שכן כדי בשביל וכי""".split())


def is_cut(p):
    p = re.sub(r"(?<=[:.׃])\s*,$", "", p).rstrip()             # "…:," is a finished sentence
    if not p or p[-1] in END or TRAIL.search(p[-30:]):
        return False
    last = p.split()[-1]
    if re.search(r'["״׳\']', last[:-1] if last[-1] in ",;" else last):
        return False                                            # ends on an abbreviation (סא״א): a sentence that ended
    if p[-1] in ",–—-…":
        return True
    return NIK.sub("", re.sub(r"[,;:.\-–—…]+$", "", last)) in CONN


def completion(h):
    """The next comment from its dibbur hamatchil to its first full stop after it, as plain text."""
    m = re.match(r"\s*<b>(.*?)</b>", h, re.S)
    dh = plain(m.group(1)) if m else ""
    p = re.sub(r"\s+", " ", plain(h))
    sim = re.match(r"[א-ת]{1,3}, [א-ת]{1,3} ", p)                  # a Midrash's siman number ("מב, ו"), not its words
    if sim and dh and dh.startswith(sim.group(0).strip()):
        p = p[sim.end():]; dh = ""
    depth, start = 0, len(dh) if dh and p.startswith(dh) else 0
    for k in range(start, len(p)):
        ch = p[k]
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        elif depth == 0 and ch in ".:׃?!" and k > start:
            return p[:k + 1]
    if len(p) <= 320:
        return p
    cut = p.rfind(" ", 0, 300)
    return p[:cut].rstrip(",;:–— ") + " וכו'"


def join_cut(h, comp):
    h = re.sub(r"\s*…\s*((?:</[a-z]+>\s*)*)$", r",\1", h.rstrip())   # "…" only said "it goes on"
    tail = re.search(r"((?:</[a-z]+>\s*)*)$", h).group(1)
    body = h[:len(h) - len(tail)].rstrip()
    return f"{body} {H.escape(comp, quote=False)}{tail}"


# ---------- 3. Rashi's dibbur hamatchil ----------
def rashi_dh(h):
    m = re.match(r"(\s*)<b>(.*?)</b>(.*)$", h, re.S)
    if not m:
        return h
    lead, dh, rest = m.groups()
    dhp = plain(dh)
    if not dhp or dhp[-1] in ".:׃?!" or not re.search(r"[\u05d0-\u05ea]", dhp):
        return h
    if re.match(r"\s*\.\s*(?=\S)", rest):                                   # "<b>DH</b>. text"
        return f"{lead}<b>{dh.rstrip()}.</b> {rest.lstrip()[1:].lstrip()}"
    if "<b>" in rest:                    # more bold later: Rashi weaves the pasuk's words into his own — leave it
        return h
    m2 = re.match(r"\s*[,–—]\s*(?=\S)|\s+-\s+(?=\S)", rest)                  # "<b>DH</b>, text" / "<b>DH</b> – text"
    if m2:
        return f"{lead}<b>{dh.rstrip()}.</b> {rest[m2.end():]}"
    if dhp[-1] in ",–—" and rest.strip():                                    # "<b>DH,</b> text"
        return f"{lead}<b>{re.sub(r'[\s,–—]+$', '', dh)}.</b> {rest.lstrip()}"
    return h


# ---------- 4. English dibbur hamatchil ----------
_fdc = None


def normal_case(s):
    global _fdc
    if _fdc is None:
        src = open("/home/claude/scripts/fix_dh_case.py").read().replace("/home/claude/tanach/data", D.rstrip("/"))
        src = src.split("\nif __name__")[0]
        _fdc = {}
        exec(compile(src, "fix_dh_case", "exec"), _fdc)
    return _fdc["normal_case"](s)


NAMES = json.load(open("/home/claude/raw/names_map_final.json"))
NAMES_UP = {k.upper(): v for k, v in NAMES.items() if len(k) > 2 and k[0].isupper()}
NAMES_UP.update({"GOD": "God", "PHARAOH": "Pharaoh"})
MASK0 = 0xF0000


def mask(h):
    """Tags (and whole footnotes) → one private character each, so only words are re-cased."""
    keep = []
    def put(m):
        keep.append(m.group(0)); return chr(MASK0 + len(keep) - 1)
    s = FOOT.sub(put, h)
    s = re.sub(r"<[^>]+>", put, s)
    return s, keep


def unmask(s, keep):
    return re.sub("[\U000f0000-\U000fffff]", lambda m: keep[ord(m.group(0)) - MASK0], s)


TOK = re.compile(r"(?P<sep>[\s,;:\"“”‘’\U000f0000-\U000fffff]+)|(?P<cap>[A-Z][A-Z’'\-]*(?![a-z])|Hashem|Elokim|G-d)|(?P<br>[\[(][^\]()]*[\])])"
                 r"|(?P<heb>[\u05d0-\u05ea][\u05d0-\u05ea\u0591-\u05c7\-]*)|(?P<dots>\.\.\.|…)")


def caps_run(s, i):
    """The run of capital-letter words starting at s[i]: (end, number of real capital words)."""
    end, n, j, first = i, 0, i, True
    while j < len(s):
        m = TOK.match(s, j)
        if not m:
            break
        k = m.lastgroup; t = m.group(0)
        if k == "cap":
            if len(t) >= 2 and t.isupper():
                n += 1
            end = m.end()
        elif k == "br":
            if re.search(r"[a-z]", re.sub(r"[\U000f0000-\U000fffff]", "", t)) or first:
                break
            end = m.end()
        elif k in ("heb", "dots", "sep"):
            if first:
                break
        first = False
        j = m.end()
    return end, n


def to_case(run, he, ctx):
    he0 = NIK.sub("", he)
    def w(m):
        x = m.group(0)
        if x == "Hashem" and re.search(r"\bMY\s+$", run[:m.start()]) and re.search(r"אדו?ני", he0):
            return "MASTER"
        return NAMES_UP.get(x, x)
    run = re.sub(r"[A-Za-z][A-Za-z’'\-]*", w, run)
    out = normal_case(run).replace("mASTER", "master").replace("Master", "master" if not run.startswith("MASTER") else "Master")
    def cap_like_ctx(m):                         # a word the comment itself writes with a capital keeps one
        x = m.group(0)
        if x.islower() and re.search(r"(?<=[a-z,;] )" + x[0].upper() + re.escape(x[1:]) + r"\b", ctx):
            return x[0].upper() + x[1:]
        return x
    return re.sub(r"[A-Za-z][A-Za-z’'\-]*", cap_like_ctx, out)


def en_dh(h, he, inner):
    s, keep = mask(h)
    ctx = plain(h)
    m = re.match(r"\s*", s); i = m.end()
    bopen = None
    if i < len(s) and ord(s[i]) >= MASK0 and keep[ord(s[i]) - MASK0] == "<b>":
        bopen = i; i += 1
    mid = re.match(r"\s*A Midrashic explanation is:\s*", s[i:])
    if mid:
        i += mid.end()
    hm = re.match(r"(?:[\u0590-\u05ff\"'״׳()\[\]\s.,־—–=-]|\((?:[^)a-z]*)\))*", s[i:])  # the Hebrew dibbur hamatchil
    j = i + hm.end()
    while j > i and s[j - 1] in " ([":
        j -= 1
    while j < len(s) and s[j] == " ":
        j += 1
    end, n = caps_run(s, j) if j < len(s) and re.match(r"[A-Z]", s[j]) else (j, 0)
    changed = False
    if end > j and (n >= 2 or (n == 1 and re.match(r"\s*(?:\([^)]*\)\s*)?[:—–]", s[end:]))):
        run = s[j:end].rstrip(" ,;:-")
        if run.count('"') % 2 and s[j + len(run):].startswith('"'):
            run += '"'
        if run.count("“") > run.count("”") and s[j + len(run):].startswith("”"):
            run += "”"
        tail = s[j + len(run):]
        closed = True
        if bopen is not None:
            mm = re.match(r"([\s,;:.—–-]*)([\U000f0000-\U000fffff])", tail)
            closed = bool(mm) and keep[ord(mm.group(2)) - MASK0] == "</b>"
            if closed:
                tail = tail[:mm.start(2)] + tail[mm.end(2):]
        sep = re.match(r"[\s,;:.—–-]*", tail).group(0)
        after = tail[len(sep):]
        if closed and after.strip() and not re.search(r"[a-z]", re.sub("[\U000f0000-\U000fffff]", "", s[i:j])):
            dh = to_case(run, he, ctx)
            dh = dh.rstrip(".") + ("" if dh[-1:] in "?!" else ".")
            if after[:1].islower() and not re.match(r"[a-z]\.\s|viz|etc|i\.e", after):
                after = after[0].upper() + after[1:]
            pre = "A Midrashic explanation: " if mid else ""
            s = s[:bopen if bopen is not None else i - (mid.end() if mid else 0)].rstrip() + "\ue0ff" + dh + "\ue0fe " + (pre + after[0].lower() + after[1:] if pre and after else after)
            s = s.replace("\ue0ff", "<b>").replace("\ue0fe", "</b>")
            changed = True
    if inner:                    # Silbermann's quotes of the pasuk later on, in capitals → “normal case”
        def scan(x):
            out, k = [], 0
            for m in re.finditer(r"(?<![A-Za-z<])[A-Z][A-Z’'\-]+(?![a-z])", x):
                if m.start() < k:
                    continue
                e, n2 = caps_run(x, m.start())
                if n2 >= 2:
                    out.append((m.start(), e)); k = e
            return out
        spans = scan(s)
        for a, e in reversed(spans):
            if s[a:a + 3] == "<b>" or "<b>" in s[max(0, a - 3):a]:
                continue
            seg = s[a:e]; run = seg.rstrip(" ,;:-")
            t = to_case(run, he, ctx)
            if not re.match(r"(Hashem|God\b|I\b)", t) and t.split()[0] not in set(NAMES_UP.values()):
                t = t[0].lower() + t[1:]
            s = s[:a] + "“" + t + "”" + seg[len(run):] + s[e:]
            changed = True
    return unmask(s, keep) if changed else h


def metsudah_heb_dh(h):
    m = re.match(r"<b>(\s*)([\u0590-\u05ff][^<]*?)(\s*)</b>(\s*)(.*)$", h, re.S)
    if not m:
        return h
    s1, dh, s2, sp, rest = m.groups()
    dh2 = re.sub(r"\s+([.,;:])", r"\1", dh).strip()
    tail = re.search(r"\s*[—–]$", dh2)
    if tail:
        dh2 = dh2[:tail.start()].rstrip(); rest = "— " + rest; sp = " "
    if dh2.endswith(".") and rest[:1].islower():
        dh2 = dh2[:-1]
    if (s1, dh2, s2) == ("", dh, "") and not tail:
        return h
    return f"<b>{dh2}</b>" + ((sp or " ") + rest if rest else "")


def bold_heb_lead(h, he):
    """A translation that opens with the Hebrew dibbur hamatchil, unbolded: make it bold."""
    if h.lstrip().startswith("<"):
        return h
    m = re.match(r"\s*([\u0590-\u05ff][\u0590-\u05ff\"'״׳ ־.]*[\u0590-\u05ff״׳'])", h)
    hm = re.match(r"\s*<b>(.*?)</b>", he or "", re.S)
    if not m or not hm:
        return h
    key = lambda s: re.sub(r"[^א-ת ]", " ", NIK.sub("", s.replace("־", " "))).split()
    a, b = key(m.group(1)), key(plain(hm.group(1)))
    if not a or not b or (a[:len(b)] != b and b[:len(a)] != a):
        return h
    return f"<b>{m.group(1)}</b>{h[m.end():]}"


SPACE_P = re.compile(r"(?<=[\u0590-\u05ff'׳]) +(?=[.,;:](?:\s|$|<))")


def space_before_punct(h):
    s, keep = mask(h)
    s2 = SPACE_P.sub("", s)
    return unmask(s2, keep) if s2 != s else h


# ---------- run ----------
def walk3(d):
    for ci, ch in enumerate(d):
        for vi, cs in enumerate(ch or []):
            for i, c in enumerate(cs or []):
                yield ci, vi, i, c


def nverses(slug, ci):
    b = I["books"].get(slug)
    return b["verses"][ci] if b and ci < len(b["verses"]) else None


stats, changed_slugs, shown = {}, set(), []


def bump(k, n=1):
    stats[k] = stats.get(k, 0) + n


for cid, slugs in sorted(I["comm"].items()):
    for slug in slugs:
        p = f"{D}{cid}/{slug}.json"
        if not os.path.exists(p):
            continue
        d = json.load(open(p)); ch_keys = set()
        # 2. direction marks
        for ci, vi, i, c in list(walk3(d)):
            if not c:
                continue
            c2 = BIDI_ENDS.sub("", BIDI_HE.sub("", BIDI_ANY.sub("", c)))
            if c2 != c:
                d[ci][vi][i] = c2; bump(f"{cid}: direction marks"); ch_keys.add((ci, vi, i))
        # 1. cut-offs
        flat = [(ci, vi, i, c) for ci, vi, i, c in walk3(d) if c and plain(c)]
        for k, (ci, vi, i, c) in enumerate(flat):
            if k + 1 >= len(flat) or not is_cut(re.sub(r"\s+", " ", plain(c))):
                continue
            n = flat[k + 1]
            if (n[0], n[1]) == (ci, vi):
                continue
            nv = nverses(slug, ci)
            nextp = (ci, vi + 1) if nv is None or vi + 1 < nv else (ci + 1, 0)
            if (n[0], n[1]) != nextp or n[2] != 0:
                continue
            if len(plain(c)) < 15 or re.fullmatch(r"\s*<b>.*?</b>[\s,]*", c, re.S):
                continue                                                # only a dibbur hamatchil: nothing was cut
            comp = completion(n[3])
            if not re.search(r"[א-ת]", comp) or comp.startswith("[") or comp.count("(") != comp.count(")") \
                    or comp.count("[") != comp.count("]") or comp[-1] not in END + "'":
                continue                                                # not a clean sentence: leave it
            new = join_cut(c, comp)
            d[ci][vi][i] = new; bump(f"{cid}: cut-off completed"); ch_keys.add((ci, vi, i))
            shown.append(f"[cut] {cid} {slug} {ci + 1}:{vi + 1}  …{plain(c)[-45:]}  +  {comp[:110]}")
        # 3. Rashi's dibbur hamatchil
        if cid == "rashi":
            for ci, vi, i, c in list(walk3(d)):
                if not c:
                    continue
                c2 = rashi_dh(c)
                if c2 != c:
                    d[ci][vi][i] = c2; bump("rashi: dibbur hamatchil"); ch_keys.add((ci, vi, i))
                    if SHOW: shown.append(f"[dh] {slug} {ci + 1}:{vi + 1}  {c[:70]}  →  {c2[:70]}")
        # 4. English
        pe = f"{D}{cid}-en/{slug}.json"
        de = json.load(open(pe)) if os.path.exists(pe) else None
        en_changed = False
        if de:
            for ci, vi, i, e in list(walk3(de)):
                if not e:
                    continue
                he = d[ci][vi][i] if ci < len(d) and d[ci] and vi < len(d[ci]) and d[ci][vi] and i < len(d[ci][vi]) else ""
                e2 = BIDI_ANY.sub("", BIDI_ENDS.sub("", e))
                e2 = en_dh(e2, he or "", cid == "rashi")
                if cid == "rashi":
                    e2 = metsudah_heb_dh(e2)
                    e2 = bold_heb_lead(e2, he or "")
                    e2 = space_before_punct(e2)
                if e2 != e:
                    de[ci][vi][i] = e2; en_changed = True; ch_keys.add((ci, vi, i)); bump(f"{cid}-en: changed")
                    shown.append(f"[en] {cid} {slug} {ci + 1}:{vi + 1}:{i}  {plain(e)[:90]}\n        →  {e2[:150]}")
        if ch_keys:
            changed_slugs.add(slug)
            if not DRY:
                json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
                if en_changed:
                    json.dump(de, open(pe, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
                pa = f"{D}align/{cid}/{slug}.json"
                if os.path.exists(pa):
                    al = json.load(open(pa)); n0 = len(al)
                    for ci, vi, i in ch_keys:
                        al.pop(f"{ci + 1}:{vi + 1}:{i}", None)
                    if len(al) != n0:
                        json.dump(al, open(pa, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

for x in shown:
    if SHOW or not x.startswith("[dh]"):
        print(x)
for k in sorted(stats):
    print(f"{k}: {stats[k]}")
print("sefarim:", " ".join(sorted(changed_slugs)))
