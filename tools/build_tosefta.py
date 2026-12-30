#!/usr/bin/env python3
"""The Tosefta, all of it, in the shape of the Mishnah's data (the owner, 30 Dec 2026: "Do you have all of the Toseftas added as well?").

Raw files, from Sefaria's export (storage.googleapis.com/sefaria-export/json/Tosefta/Vilna Edition/<seder>/Tosefta <name>/Hebrew/merged.json),
in $TOSEFTA_RAW (default /home/claude/raw/tosefta) as <slug>.he.json: the Vilna edition, the one printed at the back of the Shas, divided as it
is there; and its English as <slug>.en.json (…/English/Sefaria Community Translation.json: Sefaria's volunteers, CC0 — for Berakhot
…/English/Tosefta Online.json: Eliyahu Gurevich's, all of it, with no licence said). Run after build_mishnah.py (it takes the masechtot's names from the Mishnah, and its way of finding pesukim).

Makes data/tosefta/:
      index.json        {per: pages in a file, sedarim, m: {slug: {en, he, from, to, per: [[perek, its first words, "", first page, last page, 0]],
                         pg: [[perek, first halacha, last], …], tos: 1, tr: "" | "vo" the volunteers' | "gu" Gurevich's, mp: [for each perek, the perek of the Mishnah it goes with]}},
                         of: {masechet of Mishnah: [for each perek of it, [slug, perek] of the Tosefta]}}
      <slug>/<k>.json   {"2a": {g: [each halacha], r: [], t: [], mn: [[piece, halacha], …]}, …} — ten pages to a file; a page is a perek
      <slug>/en/<k>.json  the English, halacha by halacha ("" where there is none), for every file of a masechet that has any
      <slug>/pq.json    the pesukim it brings, to be links
There is no Tosefta on Avot, Tamid, Middot and Kinnim, and on Kelim there are three. The English there is on a bit over half of it (the owner, told
so on 30 Dec 2026: "add tosefta translation").
Your stages are kept by the page and the letters in it: rebuilding must not divide the pages differently."""
import collections, json, math, os, re, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_mishnah as B
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.environ.get("TOSEFTA_RAW", "/home/claude/raw/tosefta"); OUT = ROOT + "/data/tosefta"; PER = 10
ENG = [0]
NONE = {"avot", "tamid", "middot", "kinnim"}
KELIM = [("kelim-kamma", "Kelim Kamma", "כלים בבא קמא"), ("kelim-metzia", "Kelim Metzia", "כלים בבא מציעא"), ("kelim-batra", "Kelim Batra", "כלים בבא בתרא")]


def tidy(h):
    h = re.sub(r"<[^>]+>", " ", h or "").replace("&nbsp;", " ")
    h = re.sub(r"&lt;\s*(.*?)\s*&gt;", r"‹\1›", h)                                   # (words the edition marks as not belonging)
    h = re.sub(r"\(([^()]*:[^()]*)\)", lambda m: "(" + re.sub("[׳״]", "", m[1]).replace("-", "–") + ")", h)   # ("(שמואל ב ג׳:ל״ה)": as places are written all over the site)
    h = re.sub(r"\s+([.,:;?!)\]›])", r"\1", re.sub(r"([(\[‹])\s+", r"\1", re.sub(r"\s+", " ", h))).strip()
    return h if not h or re.search(r"[.:?!]$", h) else h + "."


# which perek goes with which perek of the Mishnah (the Tosefta's perakim are its own: its fourth of Berakhot is the Mishnah's sixth): by the words
# they share, the rarer the more, and in order. For the buttons גמרא · משנה · תוספתא on a page
STOP = set("את על של לא אם או כל זה הוא היא אין יש רבי אומר אומרים דברי וחכמים הרי זו כן אף מן עד שלא ואין אינו הן היו היה לו בו בה לה אבל אלא כדי מפני בין ולא ואם והרי אחר אחד שני".split())


def stems(t):
    C = collections.Counter()
    for w in re.findall(r"[א-ת]+", t):
        if w in STOP or len(w) < 3: continue
        if len(w) > 4: w = re.sub(r"(ים|ין|ות|יו|ה)$", "", w)
        if len(w) > 4: w = re.sub(r"^ו?ש?[בלמהכ]?", "", w)
        if len(w) > 1: C[w] += 1
    return C


def alike(A, B_):                                                                 # [[how alike] for each of B] for each of A
    G, H = [stems(x) for x in A], [stems(x) for x in B_]; n = len(G) + len(H); df = collections.Counter(k for x in G + H for k in x)
    v = lambda C: {k: (1 + math.log(c)) * math.log(1 + n / df[k]) for k, c in C.items()}
    G, H = [v(x) for x in G], [v(x) for x in H]; norm = lambda x: math.sqrt(sum(y * y for y in x.values())) or 1
    return [[sum(a[k] * b[k] for k in a if k in b) / norm(a) / norm(b) for b in H] for a in G]


def inorder(S):                                                                   # for each of A its B, never going back
    n, m = len(S), len(S[0]); T = [[0] * m for _ in S]; P = [[0] * m for _ in S]
    for i in range(n):
        best, at = (-1, 0) if i else (0, 0)
        for j in range(m):
            if i and T[i - 1][j] > best: best, at = T[i - 1][j], j
            T[i][j] = S[i][j] + best; P[i][j] = at
    j = max(range(m), key=lambda j: T[-1][j]); out = [j]
    for i in range(n - 1, 0, -1): j = P[i][j]; out.append(j)
    return out[::-1]


def perakim(folder, m, pg):
    pages, out = {}, {}
    for f in os.listdir(f"{folder}/{m}"):
        if re.fullmatch(r"\d+\.json", f): pages.update(json.load(open(f"{folder}/{m}/{f}", encoding="utf-8")))
    for i, x in enumerate(pg): out.setdefault(x[0], []).extend(pages[B.am(2 + i)]["g"])
    return [B.bare(" ".join(v)) for _, v in sorted(out.items())]


def matched(idx, MI):
    idx["of"] = {}
    for b in MI["m"]:
        l = [m for m in idx["m"] if m == b or (b == "kelim" and m.startswith("kelim-"))]
        if not l: continue
        L = perakim(ROOT + "/data/mishnah", b, MI["m"][b]["pg"]); T = {m: perakim(OUT, m, idx["m"][m]["pg"]) for m in l}
        for m in l: idx["m"][m]["mp"] = [j + 1 for j in inorder(alike(T[m], L))]
        at = [[m, i + 1] for m in l for i in range(len(T[m]))]; idx["of"][b] = [at[j] for j in inorder(alike(L, [t for m in l for t in T[m]]))]


# ── the English ──
ENDROP = {("bava-kamma", 7, 1), ("bava-kamma", 7, 2), ("bava-kamma", 7, 3)}                                                 # (a first sentence, of a long halacha)
ENMOVE = {("shabbat", 18, 16): 15}


def english(m, pages):
    import build_cen as C
    f = f"{RAW}/{m}.en.json"; n = 0
    if not os.path.exists(f): return "", 0
    E = json.load(open(f, encoding="utf-8"))["text"]; T = {}
    for c, P in enumerate(E):
        for v, x in enumerate(P):
            x = x if isinstance(x, str) else " ".join(y for y in x if isinstance(y, str)); k = (m, c + 1, v + 1)
            x = "<br>".join(y for y in (C.put(l, False) for l in C.lines(x)) if y)
            if not re.search("[A-Za-z]", re.sub("<[^>]+>", "", x)) or k in ENDROP: continue
            T[(c + 1, ENMOVE.get(k, v + 1))] = re.sub(r"^\d+\.\s+(?=[A-Z])|^\.\.\.\s*(?=\S)", "", x)
    os.makedirs(f"{OUT}/{m}/en", exist_ok=True); out = []
    for c, p in enumerate(pages):
        row = [""] * len(p["g"])
        for i, v in p["mn"]:
            x = T.get((c + 1, v), "")
            # (much shorter than the Hebrew: it stops before the end)
            if x and len(re.sub("<[^>]+>", "", x).split()) < .56 * len(p["g"][i].split()) and not x.endswith("…"): x = re.sub(r"\.*$", "", x) + " …"
            row[i] = x; n += bool(x)
        out.append(row)
    for k in range(0, len(pages), PER):
        json.dump({B.am(2 + k + i): e for i, e in enumerate(out[k:k + PER])}, open(f"{OUT}/{m}/en/{k // PER}.json", "w"), ensure_ascii=False, separators=(",", ":"))
    return "gu" if m == "berakhot" else "vo", n


def build(m, en, he):
    X = json.load(open(f"{RAW}/{m}.he.json", encoding="utf-8"))["text"]; pages, pg, per, n = [], [], [], 0
    while not X[-1]: X.pop()                                                      # (Berakhot has an empty seventh there)
    for c, P in enumerate(X):
        p = {"g": [], "r": [], "t": [], "mn": []}
        for v, h in enumerate(P):
            h = tidy(h if isinstance(h, str) else " ".join(h))
            if not B.letters(h): continue
            if not p["g"]: h = re.sub(r"^(\S+)", r"<big>\1</big>", h)                   # (a perek's first word, large)
            p["mn"].append([len(p["g"]), v + 1]); p["g"].append(h); n += 1
        assert p["g"], (m, c + 1)
        d = B.am(2 + len(pages)); w = [x for x in re.findall(r"[א-ת\"'״׳]+", B.bare(p["g"][0]))][:3]
        while len(w) > 2 and (len(w[-1]) < 3 or w[-1] in ("את", "של", "על", "כל", "אף", "לא")): w.pop()
        per.append([c + 1, re.sub(r"[\"'״׳]+$", "", " ".join(w)), "", d, d, 0]); pages.append(p); pg.append([c + 1, p["mn"][0][1], p["mn"][-1][1]])
    os.makedirs(f"{OUT}/{m}", exist_ok=True)
    for k in range(0, len(pages), PER):
        json.dump({B.am(2 + k + i): p for i, p in enumerate(pages[k:k + PER])}, open(f"{OUT}/{m}/{k // PER}.json", "w"), ensure_ascii=False, separators=(",", ":"))
    tr, e = english(m, pages); ENG[0] += e
    print(m, len(pages), "perakim |", n, "halachos |", e, "in English |", " · ".join(x[1] for x in per[:3]), flush=True)
    return {"en": en, "he": he, "from": "2a", "to": B.am(1 + len(pages)), "per": per, "pg": pg, "tos": 1, "tr": tr}, n


if __name__ == "__main__":
    MI = json.load(open(ROOT + "/data/mishnah/index.json")); shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
    idx = {"per": PER, "sedarim": [], "m": {}}; total = 0
    for s in MI["sedarim"]:
        l = [y for m in s["m"] if m not in NONE for y in (KELIM if m == "kelim" else [(m, MI["m"][m]["en"], MI["m"][m]["he"])])]
        for m, en, he in l: idx["m"][m], n = build(m, en, he); total += n
        idx["sedarim"].append({"id": s["id"], "en": s["en"], "he": s["he"], "m": [m for m, _, _ in l]})
    matched(idx, MI); print("berakhot", idx["m"]["berakhot"]["mp"], idx["of"]["berakhot"])
    json.dump(idx, open(OUT + "/index.json", "w"), ensure_ascii=False, separators=(",", ":"))
    B.OUT = OUT; print(sum(B.pesukim(m) or 0 for m in idx["m"]), "pesukim brought")
    print(len(idx["m"]), "masechtot", sum(len(x["pg"]) for x in idx["m"].values()), "perakim", total, "halachos,", ENG[0], "of them in English")
