#!/usr/bin/env python3
"""The English of Tosfos by Kollel Iyun Hadaf (dafyomi.co.il), "Point by point summary of Tosfos": put here with the permission of Rabbi Mordechai Kornfeld, given to the
owner of this site (31 Dec 2026: "I have his permission").

Their pages, one to a daf, in $KOLLEL_RAW (default /home/claude/kollel/raw) as <their folder>_tosfos_<their name>.htm (tools in that folder fetched them, one every thirty
seconds, as their robots.txt asks). Run after build_gemara.py and build_cen.py: it joins what those made, and can be run again at any time. Where a Tosfos has R. Piekarski's
English that stays; the Kollel's takes the place of the others'.

A page: each Tosfos has its heading ("TOSFOS DH …", and its dibbur hamatchil in Hebrew), a summary of a line, and pieces — some words of Tosfos, what they do (Question, Answer …),
and their English. Each Tosfos is known here by its words, not by its place there: now and then one stands at another daf or out of order.

Makes, in data/gemara/<slug>/cen/<k>.json (see build_cen.py): "t3": ["k", html, how much of the comment's words it has] — <aside><h5>Summary</h5>…</aside>, then for each piece
<q data-w="a-b"> its Hebrew, from the text of this site, with its letters in the comment </q><cite>Question:</cite> and the English; and in data/gemara/index.json, for the masechet,
kw: who wrote them."""
import collections, difflib, glob, html, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + "/data/gemara"; RAW = os.environ.get("KOLLEL_RAW", "/home/claude/kollel/raw")
heb = lambda t: re.sub("[^א-ת]", "", t)
am = lambda i: f"{i // 2 + 1}{'ab'[i % 2]}"
num = lambda d: (int(d[:-1]) - 1) * 2 + (d[-1] == "b")
# their folders → the masechtot here
DIRS = {"berachos": "berakhot", "shabbos": "shabbat", "eruvin": "eruvin", "pesachim": "pesachim", "yoma": "yoma", "sukah": "sukkah", "beitzah": "beitzah", "rhashanah": "rosh-hashanah", "taanis": "taanit", "megilah": "megillah",
        "mkatan": "moed-katan", "chagigah": "chagigah", "yevamos": "yevamot", "kesuvos": "ketubot", "nazir": "nazir", "sotah": "sotah", "gitin": "gittin", "kidushin": "kiddushin", "bkama": "bava-kamma", "bmetzia": "bava-metzia",
        "bbasra": "bava-batra", "sanhedrin": "sanhedrin", "makos": "makkot", "shevuos": "shevuot", "azarah": "avodah-zarah", "horayos": "horayot", "zevachim": "zevachim", "menachos": "menachot", "chulin": "chullin", "bechoros": "bekhorot",
        "erchin": "arakhin", "temurah": "temurah", "kerisus": "keritot", "meilah": "meilah", "nidah": "niddah"}


def wanted():
    """their folder → how many pages it has there, by the list they were fetched by (../queue.txt), where there is one: a masechet is put in when all of it has come"""
    f = os.path.join(os.path.dirname(RAW), "queue.txt"); n = collections.Counter()
    if os.path.exists(f): n.update(m[1] for m in re.finditer(r"dafyomi\.co\.il/(\w+)/tosfos/", open(f, encoding="utf-8").read()))
    return n


def text(h, keep=False):
    h = re.sub(r"\s+", " ", h); h = re.sub(r"<(/?)em\b[^>]*>", r"<\1i>", h, flags=re.I)
    h = re.sub(r"<(?!/?i>)[^>]*>", "", h) if keep else re.sub(r"<[^>]*>", "", h)
    h = html.unescape(h).replace("\xa0", " ").replace("\u200e", "").replace("\u200f", "")
    return re.sub(r"\s+", " ", h).strip()


def page(f):
    """→ (who wrote it, [{dh: transliterated, note, he: its dibbur hamatchil, sum, P: [[level, Hebrew, label, English]]}])"""
    s = open(f, "rb").read(); s = s.decode("utf-8") if b'charset="utf-8"' in s[:600].lower() else s.decode("cp1255", errors="replace")
    who = re.search(r"prepared by\s*(.*?)\s*(?:of\s+Kollel|</p>|<br)", s, re.S | re.I); who = text(who[1]) if who else ""; who = {"Pesach Feldman": "Rabbi Pesach Feldman", "Yaakov Montrose": "Rabbi Yaakov Montrose"}.get(who, who)      # (as they are called on their other pages)
    i = s.find('<div id="content">'); s = s[i:] if i >= 0 else s; s = re.split(r'<div class="navlinks"|<!--\s*end #content', s)[0]
    out, odd = [], collections.Counter()
    for m in re.finditer(r'<div class="([\w-]+)"[^>]*>(.*?)</div>', s, re.S):
        c, x = m[1].lower(), m[2]
        if c == "subject":
            t = text(re.sub(r'<span class="nm">.*?</span>', "", x, count=1, flags=re.S)); t = re.sub(r"^\d+\)\s*", "", t); out.append({"t": t, "he": "", "sum": "", "P": []}); continue
        if not out: odd[c] += 1; continue
        T = out[-1]
        if c == "subjectheb": T["he"] = (T["he"] + " " + text(x)).strip()
        elif c == "summary": T["sum"] = (T["sum"] + " " + text(x, True)).strip()
        elif re.fullmatch(r"indent\d+heb", c): T["P"].append([int(re.search(r"\d+", c)[0]), text(x), "", ""])
        elif re.fullmatch(r"indent\d+\w*", c):
            x = re.sub(r'<span class="nm">.*?</span>', "", x, count=1, flags=re.S); l = re.search(r'<span class="cl">(.*?)</span>', x, re.S); lab = text(l[1]) if l else ""; x = x.replace(l[0], "", 1) if l else x; t = text(x, True)
            if T["P"] and not T["P"][-1][3]: T["P"][-1][2:] = [lab, t]
            else: T["P"].append([int(re.search(r"\d+", c)[0]), "", lab, t])
        else: odd[c] += 1
    return who, out, odd


PRE = re.compile(r"^\s*(?:\[?\s*)?(?:תוס(?:פות|פ)?['׳’]?\s*)?(?:ד\s*[\"״”]\s*ה|בד\"ה|ד['׳]ה)\s*")
PIC = re.compile(r"<img\b[^>]*>")
CAPS = lambda t: re.sub(r"[^\W\d_][\w'’`]*", lambda m: (m[0][0].upper() + m[0][1:].lower()) if m[0].upper() == m[0] and len(m[0]) > 1 or m[0].isupper() else m[0], t)
bare = lambda t: re.sub(r"<[^>]*>", "", t)


def cut(h, a, b):
    """the words of a comment (its plain text) from its a-th letter to its b-th, with the marks that open and close them"""
    n, i, j = 0, None, len(h)
    for k, c in enumerate(h):
        if "א" <= c <= "ת":
            if n == a and i is None: i = k
            n += 1
            if n == b: j = k + 1; break
    if i is None: return ""
    while i and h[i - 1] in "\"'״׳([“‘": i -= 1
    while j < len(h) and not h[j].isspace() and not "א" <= h[j] <= "ת": j += 1
    return re.sub(r"\s+", " ", h[i:j]).strip()


def english(t):
    t = re.sub(r"^\s*(?:\((?:[a-z]|[ivx]+)\)|\d{1,2}\.)\s+(?=\S)", "", t)                                       # (the letters and numbers of their outline: each piece has its own place here)
    t = re.sub(r"^(?:\s*(?:\.\s?){2,}|\s*…)\s*", "", t); t = re.sub(r"\s*(?:(?:\.\s?){3,}|…)\s*$", "", t)       # (the dots that join piece to piece)
    t = re.sub(r"\s*(?:(?:\.\s?){2,}|…)?\s*[(\[]\s*cont(?:inued|\.)?\s+on\s[^()\[\]]*[)\]]\s*\.?\s*$", "", t, flags=re.I)       # (it goes on at the next amud, there: here it is one)
    t = re.sub(r"<i>\s*</i>", " ", t); t = re.sub(r"\s+([,;:.?!)])(?=\s|$)", r"\1", t); t = re.sub(r"\(\s+", "(", t); return re.sub(r"\s+", " ", t).strip()


def shingles(t, n=6): return {t[i:i + n] for i in range(max(0, len(t) - n + 1))}


def make(T, H, plain):
    """one of theirs, set at a comment of ours (H: its letters; plain: its text) → (html, which of its letters it has: [[from, to]])"""
    dh = PRE.sub("", T["he"]); Q = [heb(dh)] + [heb(p[1]) for p in T["P"]]; J = "".join(Q); pos = [None] * (len(J) + 1)
    for a, b, n in difflib.SequenceMatcher(None, J, H, autojunk=False).get_matching_blocks():
        if n > 2:
            for k in range(n): pos[a + k] = b + k
    at, W = 0, []
    for x in Q:
        on = [p for p in pos[at:at + len(x)] if p is not None]; at += len(x); W.append([min(on), max(on) + 1] if x and len(on) > len(x) * .45 else None)
    # (one piece ends where the next begins: a few letters that differ aren't left out)
    L = [w for w in W if w]
    for x, y in zip(L, L[1:]):
        if y[0] < x[1]: y[0] = min(x[1], y[1])
        elif y[0] - x[1] <= max(14, (x[1] - x[0]) * .3): x[1] = y[0]
    if L and L[0][0] <= 14: L[0][0] = 0
    if L and len(H) - L[-1][1] <= max(14, (L[-1][1] - L[-1][0]) * .3): L[-1][1] = len(H)
    esc = lambda t: html.escape(t, quote=False).replace("&lt;i&gt;", "<i>").replace("&lt;/i&gt;", "</i>")
    q = lambda k, own: (f'<q data-w="{W[k][0]}-{W[k][1]}">{esc(cut(plain, *W[k]))}</q>' if W[k] and W[k][1] > W[k][0] else f"<q>{esc(own)}</q>" if heb(own) else "")
    t = re.sub(r"^\s*TOS(?:A?FOS|FOT|\.)?\s*(?:DH|D[\"']H|DIBUR HA\W?MAT\w*)?\s*", "", T["t"], flags=re.I); t = re.sub(r"([)\]])\s*[.:]\s*$", r"\1", t); m = re.match(r"^(.*?)\s*(\((?=.*[a-z]).*\)|\[(?=.*[a-z]).*\])?\s*$", t); t, note = m[1], (m[2] or "")
    t = re.sub(r"\bEtc\b", "etc", CAPS(t)).strip(" .:"); o = q(0, dh) + (f"<dfn>{esc(t)}:</dfn>" if t else "") + (f" {esc(note)}" if note else "")
    sm = english(re.sub(r"^\(?\s*Summary\s*:?\s*", "", T["sum"], flags=re.I)); sm = re.sub(r"\)\s*(\.?)$", r"\1", sm) if re.search(r"\)\s*\.?$", sm) and sm.count(")") > sm.count("(") else sm
    if sm: o += f"<aside><h5>Summary</h5>{esc(sm)}</aside>"
    for k, (lv, he, lab, en) in enumerate(T["P"], 1):
        en = english(en); m = re.match(r"^\((cont|concl)\.?\)\s*:\s*", en)
        if m and lab: lab = f"{lab.rstrip(' :')} ({m[1]}.):"; en = en[m.end():]
        m = None if lab else re.match(r"^((?:Answer|Question|Explanation|Reason|Clarification|Implied Question|Source|Proof|Refutation|Conclusion|Support|Precedent|Halachah)\b[^:.]{0,24}:)\s*", en)
        if m: lab = m[1]; en = en[m.end():]
        if not en and not lab: continue
        o += q(k, he) + (f"<cite>{esc(lab)}</cite> " if lab else "") + esc(en) + ("" if k == len(T["P"]) or q(k + 1, T["P"][k][1]) else "<br>")
    B = [w for w in W[1:] if w] if re.search(r"cont|prev", note, re.I) else L
    return o.strip(), L, min((w[0] for w in B or L), default=0)


def share(h, S, H): return (h in H) if len(h) < 12 else len(shingles(h) & S) / max(1, len(h) - 5)


def parts(T, base, near, C, SH):
    """one of theirs → {the comment of ours: what of it is on that comment}: now and then one of theirs goes on with the Tosfos after it, or has it all in one"""
    Q = [heb(PRE.sub("", T["he"]))] + [heb(p[1]) for p in T["P"]]; at = []
    for h in Q:
        if len(h) < 8: at.append(None); continue
        if share(h, SH[base], C[base]) >= .5: at.append(base); continue
        b = max(((share(h, SH[k], C[k]), k) for k in near), default=(0, None)); at.append(b[1] if b[0] >= .6 and len(h) > 11 else None)
    if at[0] is None: at[0] = next((k for k in at if k is not None), base)
    for i in range(1, len(at)): at[i] = at[i - 1] if at[i] is None else at[i]
    out = {}
    for i, k in enumerate(at):
        G = out.setdefault(k, {"t": "", "he": "", "sum": "", "P": []})
        if i: G["P"].append(T["P"][i - 1])
        else: G.update(t=T["t"], he=T["he"], sum=T["sum"])
    return {k: G for k, G in out.items() if any(p[3] for p in G["P"])}


def only(T, S, H):
    """what of one of theirs is on this comment of ours, and nothing else (the same Tosfos stands twice on a daf here now and then: Sefaria's has it at two lines of the Gemara)"""
    dh = heb(PRE.sub("", T["he"])); P, on = [], share(dh, S, H) >= .5
    for p in T["P"]:
        h = heb(p[1]); on = share(h, S, H) >= .5 if len(h) > 7 else on
        if on: P.append(p)
    top = bool(P) and (share(dh, S, H) >= .5 or P[0] is T["P"][0])
    return {"t": T["t"] if top else "", "he": T["he"] if top else "", "sum": T["sum"] if top else "", "P": P} if any(p[3] for p in P) else None


def join(L, n):
    """what there is on one comment, from one or more of theirs (a long Tosfos goes on at the next amud, there) → (html, how much of its letters it has)"""
    got = [0] * n; use = []
    for x, W, at, *_ in sorted(L, key=lambda z: -sum(b - a for a, b in z[1])):
        on = [i for a, b in W for i in range(a, min(b, n))]
        if use and (not on or sum(got[i] for i in on) > len(on) * .4): continue
        for i in on: got[i] = 1
        use.append((at, x))
    use.sort(key=lambda z: z[0]); o = ""
    for i, (_, x) in enumerate(use):
        top = re.match(r"^<q[^>]*>[^<]*</q>(?:<dfn>[^<]*</dfn>)?(?: \([^)]*(?:cont|prev)[^)]*\))", x, re.I)
        if top: x = x[top.end():] if i else re.sub(r" \([^)]*(?:cont|prev)[^)]*\)", "", top[0], flags=re.I) + x[top.end():]
        o += ("<br>" if i and not x.startswith(("<q", "<aside")) else "") + x
    return o, round(sum(got) / max(1, n), 2)


def main():
    idx = json.load(open(f"{OUT}/index.json", encoding="utf-8")); tot = collections.Counter(); per = idx["per"]; odds = collections.Counter()
    pages = collections.defaultdict(list)
    for f in sorted(glob.glob(RAW + "/*_tosfos_*.htm*")):
        d = os.path.basename(f).split("_tosfos_")[0]; m = re.search(r"-(\d{3})([a-z]?)\.html?$", f)
        if d not in DIRS: tot["folder not known: " + d] += 1; continue
        if m: pages[DIRS[d]].append((int(m[1]), f))
    want = wanted()
    for d, s in DIRS.items():
        if s in pages and len(pages[s]) < want[d]: tot[f"{s}: only {len(pages[s])} of {want[d]} pages yet"] += 1; del pages[s]
    for s, P in pages.items():
        M = idx["m"][s]; a0 = num(M["from"]); C = {}, {}                                                # the Tosfos of the masechet: (amud, which) → its letters, its text
        for f in glob.glob(f"{OUT}/{s}/*.json"):
            if not re.search(r"/\d+\.json$", f): continue
            for d, x in json.load(open(f, encoding="utf-8")).items():
                for i, c in enumerate(x.get("t") or []): pl = re.sub(r"\s+", " ", html.unescape(bare(f"{c[1]} {c[2]}" if c[2] else c[1]))); C[0][num(d), i] = heb(pl); C[1][num(d), i] = pl
        SH = {k: shingles(h) for k, h in C[0].items()}; got = {}; who = collections.Counter(); left = []
        for n, f in P:
            w, L, odd = page(f); who[w] += 1; odds.update(odd)
            for T in L:
                h = heb(PRE.sub("", T["he"])) + "".join(heb(p[1]) for p in T["P"]); g = shingles(h); tot["theirs"] += 1
                if len(h) < 6 or not any(p[3] for p in T["P"]): tot["with nothing in it"] += 1; continue
                # (by the words they share: near by first; anywhere in the masechet, if there it isn't)
                like = lambda k: len(g & SH[k]) / max(1, min(len(g), len(SH[k]))) if SH[k] else 0
                near = sorted(((like(k), k) for k in C[0] if abs(k[0] - (n - 1) * 2 - .5) < 3), reverse=True); b = near[0] if near else (0, None)
                if b[0] < .3: far = max(((like(k), k) for k in C[0]), default=(0, None)); b = far if far[0] > .5 else b
                if b[0] < .3: left.append((n, T["t"][:60], round(b[0], 2))); tot["not found"] += 1; continue
                for k, G in parts(T, b[1], [k for k in C[0] if abs(k[0] - b[1][0]) < 3], C[0], SH).items(): got.setdefault(k, []).append((*make(G, C[0][k], C[1][k]), n, T["t"]))
                for k in C[0]:
                    if abs(k[0] - b[1][0]) > 1 or not SH[k] or any(z[3:] == (n, T["t"]) for z in got.get(k, [])): continue
                    z = len(g & SH[k])
                    if z >= .8 * len(g) or (z >= .8 * len(SH[k]) and len(C[0][k]) > 30):
                        G = only(T, SH[k], C[0][k])
                        if G: got.setdefault(k, []).append((*make(G, C[0][k], C[1][k]), n, T["t"])); tot["at a second place too"] += 1
        for k, L in got.items(): got[k] = join(L, len(C[0][k])); cov = got[k][1]; tot["set"] += 1; tot["of more than one"] += len(L) > 1; tot["whole" if cov > .9 else "most" if cov > .6 else "part"] += 1
        # joined to what is there
        files = collections.defaultdict(dict); d = f"{OUT}/{s}/cen"; os.makedirs(d, exist_ok=True)
        for f in glob.glob(d + "/*.json"): files[int(os.path.basename(f)[:-5])] = json.load(open(f, encoding="utf-8"))
        for (a, i), (x, cov) in got.items():
            A = files[(a - a0) // per].setdefault(am(a), {}); e = A.get(f"t{i}")
            if e and e[0] == "p": tot["R. Piekarski's kept"] += 1; continue
            A[f"t{i}"] = ["k", x, cov]
        for k, v in files.items(): json.dump({a: v[a] for a in sorted(v, key=num) if v[a]}, open(f"{d}/{k}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        M["cen"] = sorted(files); M["kw"] = " · ".join(w for w, _ in who.most_common(3) if w); al = len(C[0])
        print(f"{s}: {len(P)} dapim, {len(got)} of {al} Tosfos, {sum(c < .6 for _, c in got.values())} less than most of; by {dict(who)}; not found: {len(left)} {left[:6]}")
    json.dump(idx, open(f"{OUT}/index.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print(dict(tot), dict(odds))


if __name__ == "__main__" and len(sys.argv) < 2: main()
elif __name__ == "__main__":
    for f in sys.argv[1:]:
        w, L, odd = page(f); print(os.path.basename(f), "|", w, "|", len(L), "Tosfos |", dict(odd))
        for T in L[:40]: print("  ", T["t"][:90], "|", T["he"][:50], "|", len(T["P"]), "| no Hebrew:", sum(not p[1] for p in T["P"]), "no English:", sum(not p[3] for p in T["P"]), collections.Counter(p[2] for p in T["P"]).most_common(3))
