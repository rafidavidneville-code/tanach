#!/usr/bin/env python3
"""The English of Rashi and Tosfos on Shas, where Sefaria has one (the owner, 30 Dec 2026: "If you can find a Rashi and Tosfos
translation on safaria …"). There is none on all of it. What there is, and is brought here:
      p   Tosfos on Gittin, Bava Batra and Ketubot — Rabbi Ephraim Piekarski, tosfosinenglish.com (CC-BY-NC)
      b   Tosfos on Berakhot, Ketubot, Bava Kamma and Bava Metzia — Jan Buckler, tosfos.com (CC-BY)
      s   Rashi, Tosfos and Rashbam here and there — Sefaria's volunteers, "Sefaria Community Translation" (CC0)
Not brought: what has no licence said (halachaed, R. Kornfeld's and others' few lines, R. Chrysler's summaries), Artscroll's, a machine's, the French.
Where a comment has more than one, p before b before s.

Raw files, from Sefaria's export (storage.googleapis.com/sefaria-export/json/Talmud/Bavli/Rishonim on Talmud/…/English/<version>.json), in $CEN_RAW
(default /home/claude/raw/gemara/cen) as "<p|b|s> <Rashi|Tosafot|Rashbam> on <masechet>.json". Needs bs4. Run after build_gemara.py (which takes data/gemara
away and makes it again).

Makes data/gemara/<slug>/cen/<k>.json, ten amudim to a file as the daf's own, only where there is something:
      {"2a": {"t0": ["p", html, how much of the comment's words it has], "r3": ["s", html]}, …} — the comment by its lane, as in the daf's file
and in data/gemara/index.json, for each masechet that has any, cen: [the files there are].
The html: <b> what the words say, plain what explains them; <dfn> the dibbur hamatchil of an English that has no such division (all of it is what the
words say); <q data-w="a-b"> the Hebrew each bit of English is of, with its letters in the comment; <sup title="…">1</sup> a note; <aside><h5>Overview</h5>…
</aside> what R. Piekarski writes before and after the Tosfos itself; <cite> his "Tosfos asks:" between its parts."""
import collections, difflib, glob, html, json, os, re, shutil, sys, warnings
from bs4 import BeautifulSoup, NavigableString
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + "/data/gemara"
RAW = os.environ.get("CEN_RAW", "/home/claude/raw/gemara/cen"); HRAW = os.environ.get("GEMARA_RAW", "/home/claude/raw/gemara") + "/files/Rishonim on Talmud"
am = lambda i: f"{i // 2 + 1}{'ab'[i % 2]}"
heb = lambda t: re.sub("[^א-ת]", "", t)

# ── the volunteers' put right: what is not of the comment it stands at, read against the Hebrew (30 Dec 2026) ──
# (amud, line, comment) as in Sefaria's file, the amud counted from 0 = 1a
DROP = {
    ("Rashi", "Bava Kamma"): [(9, 1, 0)],                                          # "Testing"
    ("Rashi", "Makkot"): [(14, 12, 0)],                                            # (the Hebrew again)
    ("Rashi", "Shabbat"): [(9,), (10,), (11,), (12,), (89, 1, 1)],                 # rough notes, half sentences; and a wrong one
    ("Rashi", "Rosh Hashanah"): [(20, 1, 1), (20, 1, 2)],                          # (the Gemara's words)
    ("Rashi", "Sukkah"): [(42, 0, 0), (42, 0, 1)],                                 # (the mishnah's words)
    ("Rashi", "Gittin"): [(34,), (35,)],                                           # not what Rashi says
    ("Rashi", "Sotah"): [(54, 20, 0), (55,)],                                      # not what Rashi says
    ("Rashi", "Megillah"): [(50, 4, 0)],
    ("Tosafot", "Berakhot"): [(4, 11, 0)],
}
MOVE = {
    ("Rashi", "Gittin"): {(118, 7, 0): (118, 7, 1)},
    ("Rashi", "Pesachim"): {(6, 9, 0): (6, 9, 1)},
    ("Rashi", "Shabbat"): {(39, 1, 0): (39, 5, 0), (134, 7, 1): (134, 8, 0)},
    ("Rashi", "Makkot"): {(13, 3, 1): (13, 3, 2), (13, 5, 3): (13, 6, 0), (13, 6, 0): (13, 6, 1), (13, 6, 1): (13, 6, 2)},
    ("Tosafot", "Nazir"): {(7, 15, 1): (7, 15, 0)},
    ("Tosafot", "Bava Metzia"): {(44, 3, 1): (44, 3, 0)},                          # (joined to what is there)
}
SPLIT = {("Rashi", "Shabbat"): {(134, 7, 0): ["An infant who was captured", "But one who was familiar", "That it was forcibly forgotten"]}}      # one that holds the ones after it too


# ── a text as lines of runs: [(text, bold, italic, note, header)] ──
def lines(h):
    h = re.sub(r"<(/?)strong\b", r"<\1b", h, flags=re.I); s = BeautifulSoup(h, "html.parser"); out = [[]]
    def go(n, b, i, sm):
        for x in n.children:
            if isinstance(x, NavigableString):
                t = re.sub(r"\s+", " ", str(x).replace("\u200d", "").replace("\u200e", "").replace("\u200f", "").replace("\xa0", " "))
                if t: out[-1].append([t, b, i, None])
            elif x.name == "br": out.append([])
            elif x.name == "sup" and ("footnote-marker" in (x.get("class") or []) or "footnote" in ((x.next_sibling.get("class") or []) if getattr(x.next_sibling, "get", None) else [])): out[-1].append([x.get_text().strip(), b, i, ""])
            elif x.name == "i" and "footnote" in (x.get("class") or []):
                t = re.sub(r"\s+", " ", re.sub(r"[\u200d\u200e\u200f]", "", " ".join(y if isinstance(y, str) else y.get_text() if y.name != "br" else " " for y in x.children)).replace("\xa0", " ")).strip()
                m = next((r for r in reversed(out[-1]) if r[3] == ""), None)
                if m: m[3] = t
                elif t: out[-1].append([" (" + t + ")", b, i, None])
            elif x.name in ("img", "script", "style"): pass
            elif x.name == "p": go(x, b, i, sm); out.append([])
            else: go(x, b or x.name == "b", i or x.name in ("i", "em"), sm or x.name == "small")
    go(s, False, False, False)
    return [l for l in ([r for r in l if r[0].strip() or r[0] == " "] for l in out)]


raw_of = lambda l: "".join(r[0] for r in l if r[3] is None)
esc = lambda t: html.escape(t, quote=False)
ODD = re.compile(r"(?<![A-Za-z])s([א-ת][א-ת\"'״׳]*?)['’]?(?=[\s.,;:)–—-]|$)")           # ("sרש״י'": his ’s, on the wrong side of the word)


def put(l, bold=True):
    """a line's runs as html"""
    o, b, i = "", False, False
    for t, bb, ii, note in l:
        bb = bb and bold and (bool(re.search(r"\w", t)) or b)
        if note is None and not t.strip(): bb, ii = b, i
        if note is not None: bb, ii = b, i
        if i and (not ii or bb != b): o += "</i>"; i = False
        if b and not bb: o += "</b>"; b = False
        if bb and not b: o += "<b>"; b = True
        if ii and not i: o += "<i>"; i = True
        if note is None: o += esc(t)
        elif note: o += f'<sup title="{html.escape(note, quote=True)}">{esc(t)}</sup>'
    o += ("</i>" if i else "") + ("</b>" if b else "")
    return neat(o)


def neat(o):
    o = re.sub(r"\s*—\s*", " – ", o); o = re.sub(r"(?<=[^\W\d_])\s*–\s*(?=</b>)", " –", o)
    for _ in range(3):
        o = re.sub(r"<([bi])>(\s*)</\1>", r"\2", o); o = re.sub(r"</([bi])>(\s*)<\1>", r"\2", o)
        o = re.sub(r"<([bi])>(\s+)", r"\2<\1>", o); o = re.sub(r"(\s+)</([bi])>", r"</\2>\1", o)
    o = re.sub(r"(?<=[^\s–(\[])\s+((?:</?[bi]>)*)([,.;:!?])(?=\s|<|$)", r"\1\2", o)
    return re.sub(r" {2,}", " ", o).strip()


HEAD = [("Overview", r"o\s*verview\b.*"), ("Summary", r"s\s*ummary\b.*"), ("Thinking it over", r"t\s*hinking\s*it\s*over\b.*|t\s*hinking\s*over\s*it.*"), ("Appendix", r"a\s*ppendix\b.*")]


def piekarski(h, he):
    """→ (html, the letters of the comment its Hebrew has): the dibbur hamatchil; [overview]; each bit of the Hebrew and its English; [summary, …]"""
    if "<br" not in h:                                                                # (two whose layout is lost there: the lines again)
        h = re.sub(r"\s*\b(OVERVIEW|SUMMARY|THINKING IT OVER|THINKING OVER IT)\b\s*", r"<br>\1<br>", h.replace("—", " — ", 1))
        h = re.sub(r"(?<=[–:])\s*([^A-Za-z–<>]*[א-ת][^A-Za-z–<>]{11,}?)\s–\s", r"<br><b>\1</b><br>", h)
    h = re.sub(r"(<b>)?\s*-{8,}\s*–?\s*(</b>)?", "<br>--------<br>", h)
    L = [l for l in lines(h) if re.search(r"[\w-]", raw_of(l))]; o, at, q = "", None, []
    if L:
        t = raw_of(L[0]); m = re.match(r"^(.*[A-Za-z].*?)\s*[—–-]+\s*([^A-Za-z]*[א-ת][^A-Za-z]*)$", t) if re.match(r"\W*[A-Za-z]", t) else None
        if m and len(L) > 1 and heb(m[2]):                                                 # (the English first)
            n = len(m[1]); L[0] = [[r[0][:max(0, n - sum(len(x[0]) for x in L[0][:i]))], *r[1:]] for i, r in enumerate(L[0])]; q.append(m[2].strip()); o += "<q>0</q>"
        m = None if m else re.match(r"^([^A-Za-z]*[א-ת][^A-Za-z]*?)\s*[—–-]+\s*(?=\S*[A-Za-z(‘’“\"])", t)
        # (the Hebrew of the dibbur hamatchil, taken off the front of the first line)
        if m:
            n = m.end(); q.append(m[1].strip()); o += f"<q>{len(q) - 1}</q>"
            for r in L[0]:
                if n <= 0 or r[3] is not None: continue
                k = min(n, len(r[0])); r[0] = r[0][k:]; n -= k
        o += put([r for r in L[0] if r[0] or r[3]]) + "<br>"; L = L[1:]
    def close():
        nonlocal o, at
        if at: o = re.sub(r"(?:<br>|\s)+$", "", o) + "</aside>"; at = None
    hebl = lambda l: (lambda t: bool(re.search("[א-ת]", t)) and not re.search(r"[A-Za-z]", t) and (any(r[1] for r in l) or len(heb(t)) > 12))(raw_of(l).strip())
    ask = lambda l: bool(re.match(r"^\W*(?:תוספות|תוס)", raw_of(l))) and bool(re.search(r"[:–-]\s*$", raw_of(l).strip())) and len(raw_of(l)) < 160
    over = -1                                                                          # (where the overview ends when no line of dashes says so: at the first bit of the Tosfos)
    for n, l in enumerate(L):
        t = raw_of(l).strip(); hd = next((k for k, r in HEAD if re.fullmatch(r, t, re.I) and len(t) < 60), None)
        if hd == "Overview":
            nx = next((k for k in range(n + 1, len(L)) if re.fullmatch(r"-{8}", raw_of(L[k]).strip()) or any(re.fullmatch(r, raw_of(L[k]).strip(), re.I) for _, r in HEAD)), len(L))
            if nx == len(L) or not re.fullmatch(r"-{8}", raw_of(L[nx]).strip()): over = next((k - (k > n + 1 and ask(L[k - 1])) for k in range(n + 1, nx) if hebl(L[k])), -1)
        if hd: close(); o = re.sub(r"(?:<br>|\s)+$", "", o); at = hd; o += f"<aside><h5>{hd}</h5>"; continue
        if re.fullmatch(r"-{8}", t):
            if at == "Overview": close()
            continue
        if n == over: close()
        if at: o += put(l, False) + "<br>"; continue
        if hebl(l):
            q.append(re.sub(r"\s+", " ", t).strip()); o = re.sub(r"<br>$", "", o) + f"<q>{len(q) - 1}</q>"; continue
        x = put(l)
        if ask(l) and "<b>" not in x: o = re.sub(r"\s+$", "", o) + f" <cite>{x}</cite>"; continue
        o += x + ("<br>" if re.search(r":(?:</b>)?$", x) else " ")
    close(); o = ODD.sub(r"\1’s", o); o = re.sub(r"(?:<br>|\s)+(?=<aside>|<q>|$)", "", o); o = re.sub(r"</aside>(?:<br>|\s)+", "</aside>", o)
    # where each bit of his Hebrew is in the comment
    H = heb(re.sub(r"<[^>]+>", "", he)); Q = [heb(x) for x in q]; J = "".join(Q); pos = [None] * (len(J) + 1)
    for a, b, n in difflib.SequenceMatcher(None, J, H, autojunk=False).get_matching_blocks() if len(J) * len(H) < 6e7 else []:
        if n > 2:
            for k in range(n): pos[a + k] = b + k
    at, n, W = 0, 0, []
    for x in Q:
        on = [p for p in pos[at:at + len(x)] if p is not None]; at += len(x)
        W.append((min(on), max(on) + 1) if len(on) > len(x) * .5 else None); n += len(on)
    def qq(m):
        k = int(m[1]); w = W[k]; return f'<q{f""" data-w="{w[0]}-{w[1]}\"""" if w else ""}>{esc(re.sub(r"\s*[—–-]+$", "", q[k]))}</q>'
    return re.sub(r"<q>(\d+)</q>", qq, o), round(n / max(1, len(H)), 2)


ASTRAY = {"Gittin": {(94, 13, 0): (94, 12, 0)}}                                      # (one the words don't find: "דכולי עלמא", there "דכ״ע")


def astray(J, text, m):
    """his Tosfos that stand there at another one: each where its own Hebrew is (by the dibbur hamatchil, and what follows it)"""
    H = {p: heb(re.sub(r"<[^>]+>", "", h)) for p, h in text.items()}; out, go = collections.OrderedDict(), dict(ASTRAY.get(m, {}))
    for p, x in J.items():
        t = heb("".join(raw_of(l) for l in lines("<br>".join(x)) if not re.search("[A-Za-z]", raw_of(l)))); dh = heb(re.split(r"[—–]", raw_of(lines("<br>".join(x))[0]))[0]); t = dh + t if not t.startswith(dh) else t
        if len(t) < 9 or p in go: continue
        like = lambda h: sum(b.size for b in difflib.SequenceMatcher(None, t[:500], h[:500], autojunk=False).get_matching_blocks() if b.size > 3) / max(1, min(len(t), len(h), 500))
        if like(H[p]) >= .5 or H[p][:7] == t[:7]: continue
        b = sorted(((like(h), -abs(q[0] - p[0]), q) for q, h in H.items() if q != p and len(h) > 8 and (h[:6] in t[:40] or t[:6] in h[:40])), reverse=True)
        if b and b[0][0] > .7: go[p] = b[0][2]
        else: print("whose is it?", m, am(p[0]), p[1:], round(like(H[p]), 2), b[:1], t[:40], "|", H[p][:40])
    for p, x in J.items():
        q = go.get(p, p)
        if q in out and q != p: print("two at", m, am(q[0]), q[1:]); continue
        out[q] = x
    for p, q in go.items(): print("moved", m, am(p[0]), p[1:], "to", am(q[0]), q[1:])
    return out


CAPS = lambda t: re.sub(r"[A-Z][A-Z'’]+", lambda m: m[0].lower(), t)


def buckler(h, he):
    o = "<br>".join(x for x in (put(l) for l in lines(h)) if x)
    m = re.match(r"^<b>([^<]{3,400})</b>", o)
    if m and sum(c.isupper() for c in m[1]) > sum(c.islower() for c in m[1]):         # (the dibbur hamatchil, all in capitals: as a sentence)
        t = CAPS(m[1]); t = re.sub(r"[a-z]", lambda x: x[0].upper(), t, count=1) if not re.search("[A-Z]", t) else t
        t = re.sub(r"\b(torah|mishna|gemara|rashi|rabbi|rav|rava|abaye|shabbos|yom kippur|hashem|god|tosfos|rebbi|i)\b", lambda x: x[0][:1].upper() + x[0][1:], t)
        o = f"<b>{t}</b>" + o[m.end():]
    return o


def volunteer(h, he):
    L = [l for l in lines(h) if raw_of(l).strip()]; al = [r for l in L for r in l if r[3] is None]; n = sum(len(r[0]) for r in al); b = sum(len(r[0]) for r in al if r[1])
    first = next((r for r in al if r[0].strip()), None); head = first and first[1]
    lead = 0                                                                          # (bold at its head: the dibbur hamatchil)
    for r in al:
        if r[1] or not r[0].strip(): lead += len(r[0])
        else: break
    if head and lead < n * .9 and (b - lead) > (n - lead) * .3:                          # what is bold is what the words say, all through it
        return "<br>".join(x for x in (put(l) for l in L) if x)
    o = "<br>".join(x for x in (put(l, False) for l in L) if x); o = re.sub(r"^(?:\d{1,2}|\[\d{1,2}\])\s?[.)]?\s+(?=[A-Z\[“\"(])", "", o); o = re.sub(r"^(?:\.\.\.|…)\s*", "", o)
    if head and lead < n * .9: k = len(neat("".join(esc(r[0]) for r in al)[:lead + sum(4 for r in al[:1] if "&" in r[0])]))
    else:
        dh = re.match(r"^(.{1,260}?) [-–] ", re.sub("<[^>]+>", "", he)); w = len(dh[1].split()) if dh else 0; k = 0
        m = re.match(r"^((?:[^<]|<i>|</i>){2,220}?)(?:\s+[-–]{1,2}\s+|(?<=\w)[-–]{1,2}\s+|(?<=[\w)\]’”\"'>]):\s*)(?=\S)", o)
        m0 = re.match(r"^([“\"][^“”\"]{3,}[”\"])\s+(?=[A-Z])", o)                      # (in quotation marks, and nothing after it but a new sentence)
        if m0 and (not m or len(m0[1]) < len(m[1])): m = m0
        if m and w and len(m[1].split()) <= w * 4 + 5: k = len(m[1])
    if k and head and lead < n * .9 and not re.match(r"\s*[-–:.,;?!(\[]", o[k:]) and not re.search(r"[-–:.?!]\s*$", o[:k]):         # (the last word of it left out of the bold)
        m = re.match(r"^([^:–<]{1,60}?)(?=:\s|\s[-–]\s)", o[k:]); k += len(m[1]) if m else 0
    if k and o[:k].strip():
        d, r = o[:k].strip(), o[k:].strip(); r = re.sub(r"^\s*[-–:]+\s*", "", r); d = re.sub(r"[\s:–-]+$", "", d)
        if r and all(d.count(x) == d.count(y) for x, y in (("<i>", "</i>"), ("(", ")"), ("[", "]"))): o = f"<dfn>{d}{'' if re.search(r'[?!]$', d) else ':'}</dfn> {r}"
    return o


# ── the files ──
def flat(t): return {(i, j, k): x for i, A in enumerate(t) for j, L in enumerate(A or []) for k, x in enumerate((L if isinstance(L, list) else [L]) or []) if x and re.search(r"[A-Za-zא-ת]", re.sub("<[^>]+>", "", x))}


def fixed(kind, m, E):
    for p in DROP.get((kind, m), []):
        for q in [q for q in E if q[:len(p)] == p]: del E[q]
    for p, cuts in SPLIT.get((kind, m), {}).items():
        t = E.pop(p, ""); at = [0] + [t.index(c) for c in cuts] + [len(t)]
        for n in range(len(at) - 1): E[(p[0], p[1], p[2] + n)] = t[at[n]:at[n + 1]].strip()
    mv = MOVE.get((kind, m), {}); old = {p: E.pop(p) for p in mv if p in E}
    for p, x in old.items(): E[mv[p]] = (E[mv[p]] + "<br>" + x) if mv[p] in E else x
    return E


def main():
    import build_gemara as G
    idx = json.load(open(f"{OUT}/index.json", encoding="utf-8")); tot = collections.Counter(); size = 0
    for s, M in idx["m"].items():
        M.pop("cen", None); shutil.rmtree(f"{OUT}/{s}/cen", ignore_errors=True); m = M["en"]; got = collections.defaultdict(dict); a0 = (int(M["from"][:-1]) - 1) * 2 + (M["from"][-1] == "b"); first = collections.Counter()
        for kind, ln in (("Rashi", "r"), ("Rashbam", "r"), ("Tosafot", "t")):
            H = (G.load(f"{HRAW}/{kind}/*/{kind} on {m}/Hebrew/merged.json") or {}).get("text")
            if not H: continue
            # (the comment's place in its lane, counted as build_gemara.py's lane() does)
            ix, text = {}, {}
            for i, A in enumerate(H):
                n = first[(ln, i)]
                for j, cs in enumerate(A or []):
                    for k, h in enumerate(cs if isinstance(cs, list) else [cs]):
                        if not h or not re.search("[א-ת]", re.sub("<[^>]+>", "", h)) and "<img" not in h: continue
                        ix[(i, j, k)] = n; text[(i, j, k)] = h; n += 1
                first[(ln, i)] = n
            for w in "pbs":
                f = f"{RAW}/{w} {kind} on {m}.json"
                if not os.path.exists(f): continue
                E = flat(json.load(open(f, encoding="utf-8"))["text"]); E = fixed(kind, m, E) if w == "s" else E; J = collections.OrderedDict()
                for p in sorted(E):                                                       # (one Tosfos cut into several there: one)
                    q = p if p in ix else max((x for x in ix if x[:2] == p[:2] and x[2] < p[2]), default=None)
                    if not q: tot[w, "no place"] += 1; print("no comment there:", kind, m, am(p[0]), p[1:], re.sub("<[^>]+>", "", E[p])[:80]); continue
                    J.setdefault(q, []).append(E[p])
                if w == "p": J = astray(J, text, m)
                for p, x in J.items():
                    key = f"{ln}{ix[p]}"; d = got[p[0]]
                    if key in d: continue
                    x = "<br>".join(x); e = piekarski(x, text[p]) if w == "p" else (buckler(x, text[p]) if w == "b" else volunteer(x, text[p]),)
                    if not re.search("[A-Za-z]", re.sub("<[^>]+>", "", e[0])): continue
                    d[key] = [w, *e]; tot[w, kind] += 1; tot[kind] += 1
        files = collections.defaultdict(dict)
        for i in sorted(got): files[(i - a0) // idx["per"]][am(i)] = got[i]
        files = {k: v for k, v in files.items() if any(v.values())}
        if files: os.makedirs(f"{OUT}/{s}/cen"); M["cen"] = sorted(files)
        for k, v in files.items():
            p = f"{OUT}/{s}/cen/{k}.json"; json.dump({a: x for a, x in v.items() if x}, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); size += os.path.getsize(p)
    json.dump(idx, open(f"{OUT}/index.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(dict(tot)); print(sum("cen" in x for x in idx["m"].values()), "mesechtot,", round(size / 1e6, 1), "MB")


if __name__ == "__main__": main()
