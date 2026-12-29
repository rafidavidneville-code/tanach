"""data/metzudatdavid, data/metzudatzion (and -en): both Metzudot on all of Nach (the owner, 29 Dec 2026: "Add both
Metzudot to all of Nach with english"), from Sefaria's export (storage.googleapis.com/sefaria-export,
json/Tanakh/Acharonim on Tanakh/Metzudat David | Metzudat Zion/…/{Hebrew,English}/merged.json).
Hebrew: On Your Way (public domain), complete. English: only what has been published — the Sefaria Community Translation
(CC0) and Rabbi Mike Feuer, Jerusalem Anthology (CC-BY), under 600 of the 46,800 comments; there is no whole translation.
    python3 tools/build_metzudot.py <folder of "<title>__Hebrew.json" / "<title>__English.json">
then tools/build_quotes.py, tools/build_search.py, tools/build_manifest.py."""
import html, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = ROOT + "/data/"; SRC = sys.argv[1]
I = json.load(open(D + "index.json", encoding="utf-8")); SLUG = {}
SEF = {"Joshua": "joshua", "Judges": "judges", "I Samuel": "i-samuel", "II Samuel": "ii-samuel", "I Kings": "i-kings", "II Kings": "ii-kings", "Isaiah": "isaiah", "Jeremiah": "jeremiah", "Ezekiel": "ezekiel", "Hosea": "hosea", "Joel": "joel", "Amos": "amos", "Obadiah": "obadiah", "Jonah": "jonah", "Micah": "micah", "Nahum": "nahum", "Habakkuk": "habakkuk", "Zephaniah": "zephaniah", "Haggai": "haggai", "Zechariah": "zechariah", "Malachi": "malachi", "Psalms": "psalms", "Proverbs": "proverbs", "Job": "job", "Song of Songs": "song-of-songs", "Ruth": "ruth", "Lamentations": "lamentations", "Ecclesiastes": "ecclesiastes", "Esther": "esther", "Daniel": "daniel", "Ezra": "ezra", "Nehemiah": "nehemiah", "I Chronicles": "i-chronicles", "II Chronicles": "ii-chronicles"}
NAMES = [("Moses", "Moshe"), ("Aaron", "Aharon"), ("Joshua", "Yehoshua"), ("Jerusalem", "Yerushalayim"), ("Judah", "Yehudah"), ("Joseph", "Yosef"), ("Jacob", "Yaakov"), ("Isaac", "Yitzchak"), ("Abraham", "Avraham"), ("Samuel", "Shmuel"), ("Solomon", "Shlomo"),
         ("Isaiah", "Yeshayahu"), ("Jeremiah", "Yirmeyahu"), ("Ezekiel", "Yechezkel"), ("Elijah", "Eliyahu"), ("Elisha", "Elisha"), ("Saul", "Shaul"), ("Jonathan", "Yonatan"), ("Benjamin", "Binyamin"), ("Ephraim", "Efrayim"), ("Manasseh", "Menasheh"), ("Israelites", "Bnei Yisrael"), ("Israel", "Yisrael"),
         ("Egypt", "Mitzrayim"), ("Pharaoh", "Paroh"), ("Canaan", "Kenaan"), ("the Lord", "Hashem"), ("The Lord", "Hashem"), ("pasig", "pasuk"), ("OMMIT", "OMIT"), ("Tehelim", "Tehillim"), ("Genesis", "Bereshit"), ("Exodus", "Shemot"), ("Leviticus", "Vayikra"), ("Numbers", "Bamidbar"), ("Deuteronomy", "Devarim"), ("Psalms", "Tehillim"), ("Proverbs", "Mishlei"), ("Job", "Iyov")]
def tidy(t):
    t = re.sub(r"<(/?)(strong|em)\b[^>]*>", lambda m: f"<{m[1]}{'b' if m[2] == 'strong' else 'i'}>", str(t or "")); t = re.sub(r"</?(?!/?(?:b|i|br|small)\b)[a-z][^>]*>", "", t); t = re.sub(r"<(b|i|small)\b[^>]*>", r"<\1>", t)
    t = re.sub(r"[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]", "", t); t = re.sub(r"\s+", " ", t).strip(); return re.sub(r"<b>\s+", "<b>", re.sub(r"\s+</b>(?=\S)", "</b> ", t))
def tidy_en(t):
    t = tidy(t)
    for a, b in NAMES: t = re.sub(rf"\b{a}\b", b, t)
    return re.sub(r"\bGD\b|\bG-d\b", "God", t)
tot = {}
for cid, title in (("metzudatdavid", "Metzudat David"), ("metzudatzion", "Metzudat Zion")):
    have, have_en = [], []; n = ne = 0; os.makedirs(D + cid, exist_ok=True); os.makedirs(D + cid + "-en", exist_ok=True)
    for name, slug in SEF.items():
        p = f"{SRC}/{title} on {name}__Hebrew.json"
        if not os.path.exists(p): continue
        T = json.load(open(p, encoding="utf-8"))["text"]; E = json.load(open(p.replace("Hebrew", "English"), encoding="utf-8"))["text"] if os.path.exists(p.replace("Hebrew", "English")) else []
        V = I["books"][slug]["verses"]; out, en = [], []
        for c, nv in enumerate(V):
            ch, ce = [], []
            for v in range(nv):
                src = (T[c][v] if c < len(T) and T[c] and v < len(T[c]) else None) or []; se = (E[c][v] if c < len(E) and E[c] and v < len(E[c]) else None) or []
                src = src if isinstance(src, list) else [src]; se = se if isinstance(se, list) else [se]
                x = [(tidy(t), tidy_en(se[i]) if i < len(se) else "") for i, t in enumerate(src)]; x = [y for y in x if y[0]]
                ch.append([y[0] for y in x]); ce.append([y[1] for y in x] if any(y[1] for y in x) else []); n += len(x); ne += sum(1 for y in x if y[1])
            out.append(ch); en.append(ce)
        lost = sum(len(v or []) for c, ch in enumerate(T) for v_, v in enumerate(ch or []) if c >= len(V) or v_ >= V[c])
        if lost: print("  not on a pasuk of ours:", title, name, lost)
        json.dump(out, open(f"{D}{cid}/{slug}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); have.append(slug)
        some = any(any(v for v in ch) for ch in en); json.dump(en if some else [], open(f"{D}{cid}-en/{slug}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); have_en += [slug] * some
    I["comm"][cid] = have; print(title, len(have), "sefarim,", n, "comments,", ne, "with English in", len(have_en))
json.dump(I, open(D + "index.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
