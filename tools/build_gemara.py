"""data/gemara/ — the Bavli with Rashi and Tosfos (Dec 2026).

Raw files: Sefaria's export (storage.googleapis.com/sefaria-export), in $GEMARA_RAW (default /home/claude/raw/gemara):
  files/Seder */<Masechet>/Hebrew/William Davidson Edition - Vocalized Aramaic.json   (Koren–Steinsaltz, nikud by Dicta; CC-BY-NC)
  files/Rishonim on Talmud/{Rashi,Tosafot,Rashbam,Mefaresh on Tamid}/…/Hebrew/merged.json   (Vilna edition; public domain)
  files/Seder */<Masechet>/English/William Davidson Edition - English.json             (Koren–Steinsaltz; CC-BY-NC)
  schemas/<Masechet>.json                                                               (the perakim)

Out:  index.json              {sedarim: [{id, en, he, m: [slug]}], m: {slug: {en, he, from, to, per: [[n, he, en, "2a", "13a", seg]]}}}
      <slug>/<k>.json         ten amudim each: {"2a": {g: [segment], r: [[segment, dibbur hamatchil, words, source?]], t: [[…]]}}
      <slug>/en/<k>.json      the same ten in English, segment by segment: {"2a": ["<b>literal</b> explanation", …]}
      img/<slug>-<hash>.<ext> the drawings in Rashi
A comment's number in its lane (r / t) and the letters of a lane are what your stages are kept by: rebuilding must not
reorder the comments.
`python3 tools/build_gemara.py en` builds the English alone."""
import base64, glob, hashlib, json, os, re, shutil, sys

RAW = os.environ.get("GEMARA_RAW", "/home/claude/raw/gemara")
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data/gemara")
PER = 10                                   # amudim in a file
SEDARIM = [("zeraim", "Zeraim", "זרעים", ["Berakhot"]),
           ("moed", "Moed", "מועד", ["Shabbat", "Eruvin", "Pesachim", "Yoma", "Sukkah", "Beitzah", "Rosh Hashanah", "Taanit", "Megillah", "Moed Katan", "Chagigah"]),
           ("nashim", "Nashim", "נשים", ["Yevamot", "Ketubot", "Nedarim", "Nazir", "Sotah", "Gittin", "Kiddushin"]),
           ("nezikin", "Nezikin", "נזיקין", ["Bava Kamma", "Bava Metzia", "Bava Batra", "Sanhedrin", "Makkot", "Shevuot", "Avodah Zarah", "Horayot"]),
           ("kodashim", "Kodashim", "קדשים", ["Zevachim", "Menachot", "Chullin", "Bekhorot", "Arakhin", "Temurah", "Keritot", "Meilah", "Tamid"]),
           ("tahorot", "Tahorot", "טהרות", ["Niddah"])]
am = lambda i: f"{i // 2 + 1}{'ab'[i % 2]}"
slug = lambda t: t.lower().replace(" ", "-")
imgs, CUR = {}, ""


def load(p):
    f = glob.glob(p)
    return json.load(open(f[0], encoding="utf-8")) if f else None


def seg(h):
    h = re.sub(r"<big><strong>|<strong><big>", "<big>", h).replace("</strong></big>", "</big>").replace("</big></strong>", "</big>")
    h = re.sub(r"[\u200d\u200e\t\n\xa0]+", " ", h)
    if "<br>" in h and re.search("ה.{0,2}ד.{0,2}ר.{0,2}ן.{0,3} ע", h):              # "הדרן עלך …": a line of its own
        h = "<i>" + re.sub(r"</?big>|<br>", " ", h).strip() + "</i>"
    h = re.sub(r"(<br>\s*)+", " ", h)
    h = re.sub(r"<(?!/?(?:big|b|i)>)[^>]+>", "", h)
    return re.sub(r" {2,}", " ", h).strip()


def pic(m):
    kind, b = m.group(1), base64.b64decode(re.sub(r"\s", "", m.group(2)))
    n = CUR + "-" + hashlib.sha1(b).hexdigest()[:12] + "." + {"jpeg": "jpg"}.get(kind, kind)
    imgs[n] = b
    return f'<img src="data/gemara/img/{n}" alt="ציור">'


def comm(h):
    h = re.sub(r'<img src="data:image/(\w+);base64,([^"]+)"[^>]*>', pic, h)
    h = re.sub(r"<(?!/?(?:b|small|img)\b)[^>]+>", " ", h)
    h = re.sub(r"[\u200d\u200e\t\n\xa0]+", " ", h)
    h = re.sub(r" {2,}", " ", h).strip()
    m = re.match(r"^((?:(?!<img)[^–—]){1,260}?) [-–—] (.*)$", h, re.S)
    if m:
        dh, rest = m.group(1), m.group(2)
    else:
        m = re.match(r"^([^.:<]{3,130}[.:]) (\S.*)$", h, re.S)
        dh, rest = (m.group(1), m.group(2)) if m and len(re.sub("[^א-ת]", "", m.group(2))) > 3 and not re.match(r"^(\(?ה[\"״]ג|ה[\"״]ג|הדרן)", h) else ("", h)
    return re.sub(r"</?b>", "", dh).strip(), rest.strip()


def lane(t, i, src=None):
    out = []
    for j, cs in enumerate(t[i] if t and i < len(t) else []):
        for h in cs if isinstance(cs, list) else [cs]:
            if not h or not re.search("[א-ת]", re.sub("<[^>]+>", "", h)) and "<img" not in h:
                continue
            dh, rest = comm(h)
            out.append([j, dh, rest] + ([src] if src else []))
    return out


def eng(h):
    """<b> what the words say, plain what explains them, <i> a Hebrew word in English letters"""
    h = re.sub(r"<(/?)strong>", r"<\1b>", h or "")
    h = re.sub(r"[\u200d\u200e\t\n\xa0]+", " ", h)
    h = re.sub(r"<(?!/?(?:b|i|br)\s*/?>)[^>]+>", "", h)
    h = re.sub(r"(?:\s*<br\s*/?>\s*)+", "<br>", h)
    h = re.sub(r"</b>(\s*)<b>", r"\1", h); h = re.sub(r"</i>(\s*)<i>", r"\1", h); h = re.sub(r"<([bi])>(\s*)</\1>", r"\2", h)
    return re.sub(r"^(?:<br>)+|(?:<br>)+$", "", re.sub(r" {2,}", " ", h).strip()).strip()


def english():
    n = size = 0
    for _, _, _, ms in SEDARIM:
        for t in ms:
            s = slug(t); E = load(f"{RAW}/files/Seder */{t}/English/William Davidson Edition - English.json")["text"]
            shutil.rmtree(f"{OUT}/{s}/en", ignore_errors=True); os.makedirs(f"{OUT}/{s}/en")
            for f in sorted(glob.glob(f"{OUT}/{s}/*.json")):
                H = json.load(open(f, encoding="utf-8")); d = {}
                for a, v in H.items():
                    i = (int(a[:-1]) - 1) * 2 + (a[-1] == "b"); e = E[i] if i < len(E) else []
                    d[a] = [eng(e[j]) if j < len(e) else "" for j in range(len(v["g"]))]
                p = f"{OUT}/{s}/en/{os.path.basename(f)}"; json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); n += 1; size += os.path.getsize(p)
    print(n, "files of English,", round(size / 1e6, 1), "MB")


def main():
    global CUR
    shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT + "/img")
    idx = {"per": PER, "sedarim": [], "m": {}}
    for sid, en, he, ms in SEDARIM:
        idx["sedarim"].append({"id": sid, "en": en, "he": he, "m": [slug(t) for t in ms]})
        for t in ms:
            G = load(f"{RAW}/files/Seder */{t}/Hebrew/William Davidson Edition - Vocalized Aramaic.json"); g = G["text"]
            get = lambda k: (load(f"{RAW}/files/Rishonim on Talmud/{k}/*/{k} on {t}/Hebrew/merged.json") or {}).get("text")
            r, ts, rb = get("Rashi"), get("Tosafot"), get("Rashbam") if t == "Bava Batra" else None
            mf = (load(f"{RAW}/files/Rishonim on Talmud/Mefaresh on Tamid/Hebrew/merged.json") or load(f"{RAW}/files/Rishonim on Talmud/Mefaresh on Tamid/*/Hebrew/merged.json") or {}).get("text") if t == "Tamid" else None
            a0 = next(i for i, x in enumerate(g) if x); a1 = len(g) - 1; s = CUR = slug(t); os.makedirs(f"{OUT}/{s}")
            per = []
            for n, nd in enumerate(json.load(open(f"{RAW}/schemas/{t}.json", encoding="utf-8"))["alts"]["Chapters"]["nodes"]):
                m = re.match(r".*? (\d+[ab]):(\d+)-(?:(\d+[ab]):)?(\d+)$", nd["wholeRef"])
                tt = {x["lang"]: x["text"] for x in nd["titles"] if x.get("primary", True)}
                per.append([n + 1, tt.get("he", "").strip(), re.sub(r"^Chapter \d+;\s*", "", tt.get("en", "")).strip(), m.group(1), m.group(3) or m.group(1), int(m.group(2)) - 1])
            idx["m"][s] = {"en": t, "he": G["heTitle"], "from": am(a0), "to": am(a1), "per": per}
            for k in range(0, a1 - a0 + 1, PER):
                d = {}
                for i in range(a0 + k, min(a1, a0 + k + PER - 1) + 1):
                    R = lane(r, i) + (lane(rb, i, "rashbam") if rb else []) + (lane(mf, i, "mefaresh") if mf else [])
                    d[am(i)] = {"g": [seg(h) for h in g[i]], "r": R, "t": lane(ts, i)}
                json.dump(d, open(f"{OUT}/{s}/{k // PER}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(idx, open(f"{OUT}/index.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for n, b in imgs.items():
        open(f"{OUT}/img/{n}", "wb").write(b)
    print(len(idx["m"]), "mesechtot", sum(len(glob.glob(f"{OUT}/{s}/*.json")) for s in idx["m"]), "files", len(imgs), "drawings")


if __name__ == "__main__":
    if sys.argv[1:] != ["en"]:
        main()
    english()
