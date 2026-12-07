"""The texts the Find box searches, made plain (the owner: "search words in pesukim … across all of Nach and include
Rashi and other Meforshim"):
  data/search/en.json         {slug: [[English of each pasuk] per perek]} — tags and footnotes out (the Hebrew: he.json)
  data/search/c/<cid>/<slug>.json     [[[Hebrew of each comment] per pasuk] per perek] — no vowels, letters and spaces
                                     only (as heNorm in app.js makes a query); one file a sefer, so a search of one
                                     sefer loads only that, and one of all of Tanach goes sefer by sefer
  data/search/c/index.json           {cid: [slugs]}
  (a meforash's English is searched in its own files, data/<cid>-en/, made plain on the page)
Run after the texts or the meforshim change:  python3 tools/build_search.py"""
import json, os, re, html as H, gzip

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = ROOT + "/data/"
I = json.load(open(D + "index.json"))
TAAM = re.compile(r"[֑-ֽֿ֯׀׃-ְׇ-ּׁׂ]")
def he_norm(t):
    t = TAAM.sub("", t).replace("־", " ")
    t = re.sub(r"[״\"׳'`]", "", t)
    return re.sub(r"\s+", " ", re.sub(r"[^א-ת\s]", " ", t)).strip()
FOOT = re.compile(r"<sup[^>]*>.*?</sup>|<i class=\"footnote\">.*?</i>|<[^>]+class=\"footnote[^\"]*\"[^>]*>.*?</[a-z]+>", re.S)
def plain(h):
    t = FOOT.sub("", h or "")
    t = re.sub(r"<br\s*/?>", " ", t); t = re.sub(r"<[^>]+>", "", t)
    return re.sub(r"\s+", " ", H.unescape(t)).strip()

def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    s = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    open(path, "w", encoding="utf-8").write(s)
    return len(s.encode()), len(gzip.compress(s.encode()))

books = list(I["books"].keys()) if isinstance(I["books"], dict) else [b["slug"] for b in I["books"]]
en = {}
for s in books:
    p = D + "text/" + s + ".json"
    if os.path.exists(p): en[s] = [[plain(v) for v in ch] for ch in json.load(open(p))["en"]]
print("en.json", dump(D + "search/en.json", en))
import shutil
if os.path.isdir(D + "search/c"): shutil.rmtree(D + "search/c")
IDX, tot = {}, [0, 0]
for cid, slugs in I["comm"].items():
    IDX[cid] = []
    for s in [b for b in books if b in slugs]:
        p = D + cid + "/" + s + ".json"
        if not os.path.exists(p): continue
        a, b = dump(D + "search/c/" + cid + "/" + s + ".json", [[[he_norm(plain(x)) for x in (v or [])] for v in (ch or [])] for ch in json.load(open(p))])
        IDX[cid].append(s); tot[0] += a; tot[1] += b
dump(D + "search/c/index.json", IDX)
print("meforshim (Hebrew):", tot[0], "bytes, gzipped", tot[1])
