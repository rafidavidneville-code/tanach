"""data/text/<sefer>.json — the translation of the pesukim without its footnotes (the owner, 30 Dec 2026: "Remove all the
footnotes in the translation of possukim"): the letters over the words and the notes they open. Nothing else is touched: words the
translation itself has in brackets are part of it. Run it again if a sefer's text is brought in anew; it does nothing twice.
  python3 tools/strip_notes.py          (then build_manifest.py)"""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OPEN = re.compile(r'<i class="footnote">|<sup\b[^>]*>', re.I)


def strip(h):
    out, at = [], 0
    while True:
        m = OPEN.search(h, at)
        if not m: out.append(h[at:]); break
        out.append(h[at:m.start()]); tag = "i" if m.group(0).startswith("<i") else "sup"; i, deep = m.end(), 1
        for t in re.compile(rf"<(/?){tag}\b[^>]*>", re.I).finditer(h, m.end()):      # (a note may have words in italics of its own)
            deep += -1 if t.group(1) else 1; i = t.end()
            if not deep: break
        else: i = len(h)
        # (words on either side that only the note kept apart)
        a, b = "".join(out)[-1:], h[i:i + 1]
        if re.match(r"[\w.,;:!?”’)\]]", a or " ") and re.match(r"[A-Za-z“‘(\[]", b or " "): out.append(" ")
        at = i
    t = "".join(out); t = re.sub(r"[ \u00a0]{2,}", " ", t); return re.sub(r" +([,.;:!?])", r"\1", t) if t != h else h


def walk(x):
    if isinstance(x, str): return strip(x)
    return [walk(y) for y in x] if isinstance(x, list) else x


if __name__ == "__main__":
    n = 0
    for f in sorted(glob.glob(ROOT + "/data/text/*.json")):
        raw = open(f, encoding="utf-8").read(); d = json.loads(raw); en = walk(d["en"])
        if en != d["en"]:
            k = sum(a != b for p, q in zip(d["en"], en) for a, b in zip(p, q)); n += k; d["en"] = en
            open(f, "w", encoding="utf-8").write(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + ("\n" if raw.endswith("\n") else ""))
    print("pesukim cleared of footnotes:", n)
