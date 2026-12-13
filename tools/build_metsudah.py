"""The Metsudah English of the pesukim (the owner, 13 Dec 2026: "switch to metsudah, but leave an option to use the jps").
Metsudah is the translation the site's Rashi English comes from, so a pasuk and Rashi's dibbur hamatchil read alike.
Sefaria has it (CC-BY) for:  the Torah — Metsudah Chumash, Metsudah Publications, 2009;  Shoftim, Shmuel, Melachim —
The Metsudah Tanach series, Lakewood, N.J. (Melachim II without a stated licence, like its Rashi already on the site);
the five Megillot — The Metsudah Five Megillot, Lakewood, N.J., 2001.  (Not Yehoshua: Sefaria has only its Rashi.)
Raw files: /home/claude/raw/metsudah/<Book>.json (from Sefaria's export, json/Tanakh/…/English/<version>.json).

Writes  data/en-metsudah/<slug>.json      [[English of each pasuk] per perek] (every pasuk; JPS where one is missing)
        data/search/en-metsudah.json      {slug: [[plain text]]} for the Find box, like data/search/en.json
        data/index.json  "enAlt": {"metsudah": [slugs]}
        data/search/names.json            Metsudah's own spellings added (Yoseif, Adonoy …) so a name typed either way
                                          finds both translations
The site's names are put in as in the Rashi translation (apply_names.comm_text: Pharaoh → Paroh, Egypt → Mitzrayim,
Elohim → Elokim, Yitzchok → Yitzchak); Metsudah's own forms (Adonoy, Yoseif) stay, as they do in Rashi's English.
Run:  python3 tools/build_metsudah.py   then  python3 tools/build_manifest.py"""
import json, os, re, collections, html as H

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = ROOT + "/data/"
RAW = "/home/claude/raw/metsudah/"
BOOKS = {"Genesis": "genesis", "Exodus": "exodus", "Leviticus": "leviticus", "Numbers": "numbers", "Deuteronomy": "deuteronomy",
         "Judges": "judges", "I Samuel": "i-samuel", "II Samuel": "ii-samuel", "I Kings": "i-kings", "II Kings": "ii-kings",
         "Ruth": "ruth", "Esther": "esther", "Song of Songs": "song-of-songs", "Lamentations": "lamentations",
         "Ecclesiastes": "ecclesiastes"}

# the site's names, as the Rashi translation has them (the functions of scripts/apply_names.py, without its run)
src = open("/home/claude/scripts/apply_names.py").read().split("\nimport hashlib, os")[0]
AN = {}
exec(compile(src, "apply_names", "exec"), AN)


def clean(h):
    h = re.sub(r"\s*<b>\s*Chazak[^<]*</b>\s*$", "", h or "")          # "Chazak" printed after a book's last pasuk
    h = re.sub(r"\s+", " ", h).strip()
    return h


FOOT = re.compile(r"<sup[^>]*>.*?</sup>|<i class=\"footnote\">.*?</i>", re.S)


def plain(h):
    t = FOOT.sub("", h or "")
    t = re.sub(r"<br\s*/?>", " ", t); t = re.sub(r"<[^>]+>", "", t)
    return re.sub(r"\s+", " ", H.unescape(t)).strip()


def dump(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(obj, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


search, slugs, pairs, missing = {}, [], collections.Counter(), collections.Counter()
WORD = re.compile(r"[A-Z][a-z’']+(?:[-’'][A-Za-z]+)*")
for book, slug in BOOKS.items():
    raw = json.load(open(RAW + book + ".json"))["text"]
    txt = json.load(open(f"{D}text/{slug}.json"))
    out = []
    for ci, ch in enumerate(txt["he"]):
        row = []
        for vi, he in enumerate(ch):
            m = clean(raw[ci][vi] if ci < len(raw) and vi < len(raw[ci]) else "")
            if m:
                m = AN["comm_text"](m, he)
            row.append(m)
            # which of the site's names Metsudah spells its own way: a name in the JPS pasuk but not in Metsudah's,
            # against a capitalised word in Metsudah's that the JPS doesn't have
            j = plain(txt["en"][ci][vi]) if ci < len(txt["en"]) and vi < len(txt["en"][ci]) else ""
            jw, mw = set(WORD.findall(j)), set(WORD.findall(plain(m)))
            only_j, only_m = jw - mw, mw - jw
            for x in only_j:
                missing[x] += 1
                for y in only_m:
                    if y[0] == x[0] or (x, y) == ("Hashem", "Adonoy"):
                        pairs[(x, y)] += 1
        out.append(row)
    dump(f"{D}en-metsudah/{slug}.json", out)
    search[slug] = [[plain(v) for v in ch] for ch in out]
    slugs.append(slug)
    print(slug, sum(1 for ch in out for v in ch if v), "/", sum(len(ch) for ch in out))

dump(D + "search/en-metsudah.json", search)
I = json.load(open(D + "index.json"))
I["enAlt"] = {"metsudah": slugs}
json.dump(I, open(D + "index.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

# names typed either way find both translations
SITE = set(json.load(open("/home/claude/raw/names_map_final.json")).values()) | {"Hashem", "Elokim"}
POS = lambda w: re.sub(r"[’']s$", "", w)
pairs2 = collections.Counter()
for (x, y), n in pairs.items():
    x0, y0 = POS(x), POS(y)
    if x0 in SITE and y0 not in SITE and x0 != y0 and len(y0) >= 4 and (y0 != "Adonoy" or x0 == "Hashem"):
        pairs2[(x0, y0)] += n
pairs = pairs2
best = {}
for (x, y), n in pairs.items():
    if n >= 3 and n >= 0.4 * missing[x] and (x not in best or n > best[x][1]):
        best[x] = (y, n)
N = json.load(open(D + "search/names.json"))
added = 0
for x, (y, n) in sorted(best.items()):
    xl, yl = x.lower(), y.lower()
    for k, vals in N.items():
        if xl in vals and yl not in vals:
            vals.append(yl); added += 1
    N.setdefault(xl, [])
    if yl not in N[xl]:
        N[xl].append(yl); added += 1
    N.setdefault(yl, [])
    if xl not in N[yl]:
        N[yl].append(xl); added += 1
json.dump(N, open(D + "search/names.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("Metsudah spellings:", ", ".join(f"{x}→{y} ({n})" for x, (y, n) in sorted(best.items(), key=lambda z: -z[1][1])[:60]))
print("names.json entries added:", added)
