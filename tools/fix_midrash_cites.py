"""The heading of the next dibbur hamatchil back on its own piece (the owner, 14 Dec 2026, on Bereshit 37:26: "the
beginning of the next dibbur hamatchil for the next pasuk starts a pasuk early. Fix all instances").

Sefaria's Midrash Rabbah introduces each lemma with the pasuk's reference — Hebrew "… שֶׁל עַרְבִיִּים. (בראשית לז, כו):
וַיֹּאמֶר יְהוּדָה" — and its English with the whole pasuk in bold, "<br><b>“Yehudah said … ” (Bereshit 37:26).</b><br>".
When the midrash was cut into pieces at each lemma, the cut fell after the lemma's words but the reference (and the
English heading) stayed at the end of the piece before — on the pasuk before. This takes them off the end of a piece and
puts them on the next piece when the reference names the pasuk that piece is on:
  Hebrew  — a trailing <small>(…)</small>: goes right after the next piece's bold dibbur hamatchil;
  English — a trailing <br><b>“…” (Book c:v).</b><br> goes before the next piece's English.
Not onto a section's first piece (it has its own reference). Then: tools/build_quotes.py (red quotations are counted in
letters of the piece) and the search copy.   python3 tools/fix_midrash_cites.py [--dry] [--show] [slugs]"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = ROOT + "/data/"
IDX = json.load(open(D + "index.json"))
G = {ch: v for ch, v in zip("אבגדהוזחטיכלמנסעפצקרשת", [1,2,3,4,5,6,7,8,9,10,20,30,40,50,60,70,80,90,100,200,300,400])}
G.update({"ך": 20, "ם": 40, "ן": 50, "ף": 80, "ץ": 90})
NIK = re.compile(r"[֑-ׇ]")
def gem(t): return sum(G.get(ch, 0) for ch in NIK.sub("", t))
HE_TAIL = re.compile(r"\s*<small>\(([^()<>]*?)\)</small>\s*:?\s*$")
EN_TAIL = re.compile(r"\(([^()<>]*?)\s(\d+):(\d+)(?:[-–]\d+)?\)\.?\s*</b>\s*(?:<br>\s*)*$")
def he_ref(t, book_he):
    m = re.match(r"\s*(.+?)\s+([א-ת\"'״׳]{1,4})\s*,\s*([א-ת\"'״׳]{1,4})\s*$", NIK.sub("", t))
    if not m: return None
    return (m.group(1).replace("״", "").replace('"', ""), gem(m.group(2)), gem(m.group(3)))
def run(slug, dry, show):
    P = lambda k: f"{D}{k}/{slug}.json"
    H = json.load(open(P("midrash"))); E = json.load(open(P("midrash-en"))) if os.path.exists(P("midrash-en")) else None
    bk = IDX["books"][slug]; names_he = {bk["he"].replace("״", ""), bk["he"].replace(" ", "")}
    names_en = {bk["en"].replace(" ", " "), bk.get("enOld", bk["en"])}
    seq = [(c, v, i) for c, ch in enumerate(H) for v, cs in enumerate(ch or []) for i, _ in enumerate(cs or [])]
    nh = ne = 0
    for k in range(len(seq) - 1):
        c, v, i = seq[k]; c2, v2, i2 = seq[k + 1]
        nxt = H[c2][v2][i2] or ""
        bm = re.match(r"\s*<b>(.*?)</b>", nxt)
        if not bm or ("," in bm.group(1) and len(NIK.sub("", bm.group(1)).split()) <= 3): continue   # not onto a section's start
        # Hebrew
        x = H[c][v][i] or ""; m = HE_TAIL.search(x)
        if m:
            r = he_ref(m.group(1), bk["he"])
            if r and (r[0] in names_he or r[0].replace(" ", "") in names_he) and (r[1], r[2]) == (c2 + 1, v2 + 1) and len(x) - len(m.group(0)) > 0:
                H[c][v][i] = x[:m.start()].rstrip()
                H[c2][v2][i2] = nxt[:bm.end()] + f" <small>({m.group(1)})</small>" + nxt[bm.end():]
                nh += 1
                if show: print(f"  he {slug} {c+1}:{v+1}:{i} → {c2+1}:{v2+1}:{i2}  ({m.group(1)})")
        # English
        if E is None: continue
        try: e, e2 = E[c][v][i] or "", E[c2][v2][i2] or ""
        except IndexError: continue
        m = EN_TAIL.search(e)
        if m and m.group(1).strip() in names_en and (int(m.group(2)), int(m.group(3))) == (c2 + 1, v2 + 1):
            # back to the <br> that opens the bold heading
            head = None
            for bm2 in re.finditer(r"<br>\s*(?=<b>\s*[“\"])", e):
                if bm2.start() < m.start(): head = bm2.start()
            if head is None or head == 0: continue
            seg = e[head:]
            E[c][v][i] = e[:head].rstrip()
            E[c2][v2][i2] = re.sub(r"^(?:<br>\s*)+", "", seg).rstrip() + ("" if re.search(r"<br>\s*$", seg) else " ") + ("<br>" if not seg.rstrip().endswith("<br>") else "") + e2
            ne += 1
            if show: print(f"  en {slug} {c+1}:{v+1}:{i} → {c2+1}:{v2+1}:{i2}  ({m.group(1)} {m.group(2)}:{m.group(3)})")
    print(slug, "Hebrew references moved", nh, "· English headings moved", ne)
    if dry or not (nh or ne): return nh + ne
    dump = lambda path, o: open(path, "w", encoding="utf-8").write(json.dumps(o, ensure_ascii=False, separators=(",", ":")))
    dump(P("midrash"), H)
    if E is not None: dump(P("midrash-en"), E)
    TAAM = re.compile("[֑-ֽֿ-ׇ]")
    def he_norm(t):
        t = re.sub(r"<br\s*/?>", " ", t); t = re.sub(r"<[^>]+>", "", t); t = re.sub(r"&[a-z]+;", " ", t)
        t = t.replace("־", " "); t = TAAM.sub("", t); t = re.sub("[״\"׳'`]", "", t)
        return re.sub(r"\s+", " ", re.sub(r"[^א-ת\s]", " ", t)).strip()
    sp = f"{D}search/c/midrash/{slug}.json"
    if os.path.exists(sp): dump(sp, [[[he_norm(x) for x in (vv or [])] for vv in (ch or [])] for ch in H])
    return nh + ne
if __name__ == "__main__":
    dry, show = "--dry" in sys.argv, "--show" in sys.argv
    slugs = [a for a in sys.argv[1:] if not a.startswith("--")] or sorted(f[:-5] for f in os.listdir(D + "midrash"))
    print("total", sum(run(s, dry, show) for s in slugs))
