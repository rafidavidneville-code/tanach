"""data/mishnah/ — all of the Mishnah as a page of Shas (the owner, 30 Dec 2026: "Ensure that all of Shas Mishnayot is included
with sefaria translation even ones that don't have Gemara like zeraim, exactly how it is shas Gemara sets, with Rambam on the
inside and Rav meshanetz on the outside. There should also be added a mishna mode which does this for mishnayot that even
have Gemara on").

Raw files, from Sefaria's export (storage.googleapis.com/sefaria-export/json/Mishnah), in $MISHNAH_RAW (default
/home/claude/raw/mishnah), one masechet to a file:
  <m>.he      the Mishnah (Torat Emet 357, with nikud)            <m>.rambam  the Rambam (Vilna edition)
  <m>.rash    the Rash MiShantz (from the Vilna Shas, 1880): Zeraim and Tahorot, but for Berakhot and Niddah — he wrote on
              those that have no Gemara. On the rest, the Bartenura is on the outside instead: <m>.bart (Torat Emet)
  English:    <m>.wd  the William Davidson (Koren–Steinsaltz; CC-BY-NC), where there is Gemara, and on Shekalim
              <m>.ss  Rabbi Shraga Silverstein, with the Bartenura in brackets (Eduyot and Avot)
              <m>.ku  Mishnah Yomit, Dr. Joshua Kulp (the others: there is no other whole one)
and data/gemara (build_gemara.py), for how the Mishnah is divided there and which daf each mishnah is on: run after it.

Out:  index.json        {per, sedarim: [{id, en, he, m: [slug]}], m: {slug: {en, he, from, to, per: [[n, he, en, "2a", "5b", 0]],
                         pg: [[perek, first mishnah, last], …], g: 1 if it has Gemara, out: "rash" | "bart", tr: "wd" | "ss" | "ku"}}}
                        a page is a few mishnayot of one perek, about as much as a page of the Vilna Shas has with what is round it;
                        pages are called 2a, 2b, 3a … as dapim are, and the site shows them by perek and mishnah
      <slug>/<k>.json   ten pages each, as in data/gemara: {"2a": {g: [piece], r: [[piece, dibbur hamatchil, words, "rambam"]],
                         t: [[…, "rash" | "bart"]], mn: [[piece, mishnah], …]}}
      <slug>/en/<k>.json  their English, piece by piece
      <slug>/pq.json    the pesukim it brings
      <slug>/daf.json   where there is Gemara: {"1:1": ["2a", 0], …} — the daf each mishnah is on, and the piece there
      img/              the drawings in the Rambam
Your stages are kept by the page and the letters in it: rebuilding must not divide the pages differently (LIMIT)."""
import base64, collections, difflib, glob, hashlib, json, os, re, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.environ.get("MISHNAH_RAW", "/home/claude/raw/mishnah"); OUT = ROOT + "/data/mishnah"; GEM = ROOT + "/data/gemara"
PER, LIMIT = 10, 6500
SEDARIM = [("zeraim", "Zeraim", "זרעים", "berakhot peah demai kilayim sheviit terumot maasrot maaser-sheni challah orlah bikkurim"),
           ("moed", "Moed", "מועד", "shabbat eruvin pesachim shekalim yoma sukkah beitzah rosh-hashanah taanit megillah moed-katan chagigah"),
           ("nashim", "Nashim", "נשים", "yevamot ketubot nedarim nazir sotah gittin kiddushin"),
           ("nezikin", "Nezikin", "נזיקין", "bava-kamma bava-metzia bava-batra sanhedrin makkot shevuot eduyot avodah-zarah avot horayot"),
           ("kodashim", "Kodashim", "קדשים", "zevachim menachot chullin bekhorot arakhin temurah keritot meilah tamid middot kinnim"),
           ("tahorot", "Tahorot", "טהרות", "kelim oholot negaim parah tahorot mikvaot niddah makhshirin zavim tevul-yom yadayim uktzin")]
HE = dict(x.split(":") for x in "peah:פאה|demai:דמאי|kilayim:כלאים|sheviit:שביעית|terumot:תרומות|maasrot:מעשרות|maaser-sheni:מעשר שני|challah:חלה|orlah:ערלה|bikkurim:ביכורים|shekalim:שקלים|eduyot:עדיות|avot:אבות|middot:מידות|kinnim:קינים|kelim:כלים|oholot:אהלות|negaim:נגעים|parah:פרה|tahorot:טהרות|mikvaot:מקוואות|makhshirin:מכשירין|zavim:זבים|tevul-yom:טבול יום|yadayim:ידים|uktzin:עוקצין".split("|"))
# the names of the perakim that have no Gemara: how many of its first words
NAMES = dict((x.split(":")[0], [int(n) for n in x.split(":")[1].split(",")]) for x in "peah:2,2,2,2,1,2,2,1|demai:2,2,1,1,3,2,1|kilayim:1,2,1,2,2,2,1,2,2|sheviit:2,2,1,1,2,2,2,2,1,1|terumot:3,2,1,1,2,3,3,1,1,1,2|maasrot:2,2,1,1,1|maaser-sheni:2,2,2,1,2|challah:2,1,2,2|orlah:1,1,1|bikkurim:2,1,2,1|shekalim:2,2,2,1,2,3,1,2|eduyot:2,2,2,2,2,4,3,5|avot:2,2,1,2,2,2|middot:2,2,1,3,2|kinnim:2,2,3|kelim:2,2,3,1,1,1,1,1,1,2,2,2,1,2,2,2,2,1,1,1,1,1,1,2,2,2,1,3,1,2|oholot:2,2,2,1,1,2,2,2,1,1,1,1,2,1,1,2,1,2|negaim:2,2,2,3,2,3,2,1,1,1,2,2,2,2|parah:3,3,2,2,1,1,2,2,1,2,1,1|tahorot:3,1,1,1,2,1,1,1,1,1|mikvaot:2,1,3,1,1,2,2,2,2,2|makhshirin:2,2,1,1,2,1|zavim:1,2,1,2,1|tevul-yom:1,1,2,2|yadayim:2,2,1,2|uktzin:2,2,2".split("|"))
ALSO = {("megillah", 4): "הקורא את המגילה עומד", ("sanhedrin", 10): "כל ישראל", ("menachot", 8): "כל קרבנות הצבור"}      # (in another order than in the Gemara)
NIK = re.compile("[\u0591-\u05c7]"); TAG = re.compile("<[^>]+>")
am = lambda i: f"{i // 2 + 1}{'ab'[i % 2]}"
num = lambda d: (int(d[:-1]) - 1) * 2 + (d[-1] == "b")
bare = lambda h: NIK.sub("", TAG.sub(" ", h or ""))
skel = lambda w: re.sub("[^א-ת]", "", w).translate(str.maketrans("ךםןףץ", "כמנפצ")).replace("ו", "").replace("י", "")
wordsof = lambda h: [w for w in re.findall(r"[א-ת\"'״׳]+", bare(h)) if re.search("[א-ת]", w)]
letters = lambda h: len(re.findall("[א-ת]", bare(h)))
imgs, CUR = {}, ""


def raw(m, t):
    f = f"{RAW}/{ {'avot': 'pirkei-avot', 'uktzin': 'oktzin'}.get(m, m)}.{t}.json"
    if not os.path.exists(f): return None
    x = json.load(open(f, encoding="utf-8"))["text"]
    return x[""] if isinstance(x, dict) else x


def size(b):      # (its size, so that the page is laid out right before it has come)
    from PIL import Image
    import io
    w, h = Image.open(io.BytesIO(b)).size; return f'width="{w}" height="{h}"'


def pic(x):
    kind, b = x.group(1), base64.b64decode(re.sub(r"\s", "", x.group(2))); n = CUR + "-" + hashlib.sha1(b).hexdigest()[:12] + "." + {"jpeg": "jpg"}.get(kind, kind); imgs[n] = b
    return f'<img src="data/mishnah/img/{n}" {size(b)} alt="ציור">'


def pic2(x):      # (the Rambam's drawings of the Mikdash, kept by Sefaria as files: $MISHNAH_RAW/img/rambam_middot-<n>.png)
    f = f"{RAW}/img/{x.group(1).replace('/', '-')}"
    if not os.path.exists(f): return x.group(0)
    n = x.group(1).replace("/", "-").replace("_", "-"); imgs[n] = open(f, "rb").read(); return f'<img src="data/mishnah/img/{n}" {size(imgs[n])} alt="ציור">'


def tidy(h, keep="b|small|img"):
    h = re.sub(r'<img src="data:image/(\w+);base64,([^"]+)"[^>]*>', pic, h)
    h = re.sub(r'<img src="https://textimages\.sefaria\.org/([\w/.-]+)"[^>]*>', pic2, h)
    h = re.sub(r"<sup[^>]*>.*?</sup>|<i class=\"footnote\">.*?</i>", "", h, flags=re.S)
    h = re.sub(rf"<(?!/?(?:{keep})\b)[^>]+>", " ", h); h = re.sub("[\u200d\u200e\u200f\t\n\xa0]+", " ", h)
    return re.sub(r" {2,}", " ", h).strip()


def comment(h, W):
    """a comment → its dibbur hamatchil and its words. The Rambam's isn't marked: it is what comes before the first full stop, when
    those are words of the mishnah (W: their letters)"""
    h = re.sub(r"\s*:\s*$", ":", tidy(h)); m = re.match(r"^\s*<b>(.*?)</b>\s*(.*)$", h, re.S)
    if m and letters(m.group(1)) and letters(m.group(2)):
        dh, x = m.group(1).strip(), m.group(2).strip(); k = re.match(r"^[.:]\s*", x)
        if k: dh, x = dh + ".", x[k.end():]                                       # (the full stop left out of the bold)
        if not re.search(r"[.:]\s*$", dh):                                       # ("<b>שדה </b>הלבן. לשדה …": it goes on to the full stop)
            k = re.match(r"^([^.:<]{1,60}[.:])\s+(.+)$", x, re.S)
            if k and all(skel(w) in W for w in wordsof(k.group(1))[:6]): dh, x = dh + " " + k.group(1), k.group(2)
        return re.sub(r"\s*[:.]\s*$", ".", dh.replace("  ", " ")).strip(), x
    m = re.match(r"^\s*((?:(?!<)[^.:]){2,110}?)\s*[.:]\s*(.+)$", h, re.S)
    if m and letters(m.group(2)):
        w = [skel(x) for x in wordsof(m.group(1)) if not re.match(r"^(?:ו?כו|וכו|וגו|ו?פי)['׳]?$", x)]; w = [x for x in w if x]
        if w and len(w) <= 16 and sum(1 for x in w if x in W or x[1:] in W) >= max(1, .75 * len(w)): return m.group(1).strip() + ".", m.group(2).strip()
    return "", h


# ── the Rambam's dibburei hamatchil (the owner, 30 Dec 2026: "Bold dibbur hamatkils in Rambam"): on the masechtot without Gemara
# they aren't marked in the text. They are known by being the mishnah's own words, one after the other: the words a comment opens
# with, and those that open a new explanation inside it ("גרעיניהן הם הגרעינין …") — with a stop after them, or a word that explains
PRE = set("והבלמכש")
COMMON = {skel(w) for w in """רבי ר רב רבן יהודה יוסי שמעון מאיר אליעזר אלעזר יהושע עקיבא גמליאל ישמעאל נחמיה טרפון עזריה יעקב עזאי זומא אבא שאול בתירא דוסא חנניה בן בר אומר אומרים אמר אמרו ואמר ואמרו
    חכמים וחכמים שמאי הלל ובית בית כל לא ולא אין ואין אם ואם את על של מן אף או זה זו אלו ואלו הרי היה היו גם כי יש בו בה לו לה להם מה מפני עד אבל שלא שהוא שהיא אחד אחת שני שנים שתי שתים שלשה שלש ארבעה
    הוא היא הם הן אותו אותה אותן זאת ואינו אינו אינה כדי יהיה יהא כן לכן הנה שם דבר דברי כדברי ת ק""".split()}
DEF = {skel(w) for w in """הוא היא הם הן זהו והוא והיא והם והן שם ידוע ידועה ידועים ידועין פירוש פירושו פירושן פירושה פי' ופירושו ענינו ענינם עניינו ענין ר"ל רוצה רצה ירצה כלומר כמו לשון נגזר תרגום תרגומו הנה כלי כלים מקום
    המקום מין מיני הנקרא הנקראים הנקראת יקרא נקרא ויקרא אמרו אמר אשר שהם שהוא שהן שהיא ג"כ זה כל מה""".split()}
LEAD = [[skel(w) for w in l.split()] for l in ("ואמרו בכאן|ומה שאמרו|ומה שאמר|מה שאמר|וזה שאמר|וזהו שאמר|ואמרו|ואמרם|אמרו|ואמר|אמר|ופירוש|פירוש|ופי'|פי'|וענין|ענין|ומלת|מלת|ומאמר|ומאמרו").split("|")]
ETC = re.compile(r"^ו?כ(?:ו|ול)['׳]?|^וגו['׳]?|^וגומר")


def toks(h): return [(m.start(), m.end(), m.group(0), skel(bare(m.group(0))) if re.search("[א-ת]", m.group(0)) else "") for m in re.finditer(r"<[^>]+>|[^\s<]+", h) if m.group(0)[0] != "<"]


def eq(a, b):                                                                     # (a letter or two before either, ם or ן at the end)
    a, b = re.sub("ם$", "ן", a), re.sub("ם$", "ן", b)
    if not a or not b: return False
    if a == b: return True
    for x, y in ((a, b), (b, a)):
        if any(len(x) - k >= 2 and all(c in PRE for c in x[:k]) and x[k:] == y for k in (1, 2)): return True
    return len(a) > 3 and len(b) > 3 and a[0] in PRE and b[0] in PRE and a[1:] == b[1:]


STOP = re.compile(r"[.:]$")


def run(T, i, M):                                                                 # how many of the words from i on stand in the mishnah one after the other
    best = 0
    for p in range(len(M)):
        if not eq(T[i][3], M[p]): continue
        a, b, n = i, p, 0
        while a < len(T) and b < len(M):
            if eq(T[a][3], M[b]):
                a += 1; b += 1; n = a - i
                if STOP.search(T[a - 1][2]): break
            elif a + 1 < len(T) and b + 1 < len(M) and n >= 2 and eq(T[a + 1][3], M[b + 1]): a += 1; b += 1
            else: break
        best = max(best, n)
    return best


def head(T, i, M, inside):                                                        # how many words from i on are a dibbur hamatchil, or 0
    n = run(T, i, M)
    if not n: return 0
    rare = [t for t in T[i:i + n] if t[3] not in COMMON and t[3][1:] not in COMMON and len(t[3]) >= 2]; big = [t for t in rare if letters(t[2]) >= 3]
    end = STOP.search(T[i + n - 1][2]); j = i + n; etc = j < len(T) and bool(ETC.match(bare(T[j][2])))
    if etc: j += 1
    d = j < len(T) and T[j][3] in DEF
    ok = (big and (end or etc or d)) or (n >= 2 and rare and (end or etc or d)) or (not inside and ((n >= 3 and rare) or n >= 5)) or (inside and n >= 6 and len(big) >= 2)
    return j - i if ok and n <= 26 else 0


def dibburim(h, M):                                                               # → [(from, to, whether the comment opens with it), …]
    T = toks(h); out = []; done = -1
    for s in [0] + [k + 1 for k in range(len(T) - 1) if STOP.search(T[k][2])]:
        if s and s <= done: continue
        while s < len(T) and not T[s][3]: s += 1
        if s >= len(T): break
        k, n = s, head(T, s, M, s > 0)
        if not n:
            for l in LEAD:                                                        # ("ואמרו … ר״ל …": the words after it)
                if [t[3] for t in T[s:s + len(l)]] == l and s + len(l) < len(T):
                    a = s + len(l); q = head(T, a, M, True) or run(T, a, M)
                    if q >= 3 or head(T, a, M, True): k, n = a, q
                    break
        if not n and s == 0:                                                      # (a short opening with a stop after it, most of it the mishnah's: a version a little different)
            e = next((q for q in range(min(9, len(T))) if STOP.search(T[q][2])), None)
            if e is not None and len(T) - e - 1 >= max(3, e + 1):
                ws = [t for t in T[:e + 1] if t[3]]; hit = [t for t in ws if any(eq(t[3], x) for x in M)]
                if len(hit) >= max(1, .5 * len(ws)) and any(t[3] not in COMMON and len(t[3]) >= 2 for t in hit): k, n = 0, e + 1
        if n: out.append((T[k][0], T[k + n - 1][1], k == 0)); done = k + n - 1
    return out


def rambam(dh, x, M):                                                             # his comment: the one it opens with, if it wasn't marked, and those inside it, bold
    S = dibburim(x, M)
    if not dh and S and S[0][2] and "<" not in x[:S[0][1]]: b = S[0][1]; dh, x = x[:b].strip(), x[b:].strip(); S = dibburim(x, M)
    for a, b, _ in reversed(S):
        if "<" not in x[a:b] and x[:a].count("<b>") == x[:a].count("</b>"): x = x[:a] + "<b>" + x[a:b] + "</b>" + x[b:]
    return dh, x


def norm(h): return re.sub("[^a-z0-9]", "", re.sub(r"<[^>]+>", "", h or "").lower())
BK = re.compile(r"\[([^\[\]]*(?:\[[^\[\]]*\][^\[\]]*)*)\]")
# brackets left open, or never opened, in Rabbi Silverstein's translation as Sefaria has it, so that what explains was marked as the
# mishnah's words (or the other way round): where each belongs. Nothing else of his is changed. (30 Dec 2026)
SS_FIX = [
    ("inherits Gehinnom.]", "inherits Gehinnom."), ("and your learning secondary. [I have found it written:", "and your learning secondary. I have found it written:"),
    ("peace shall you judge in your gates.\"]", "peace shall you judge in your gates.\""), ("so that He void His will for your will.\" [As stated", "so that He void His will for your will.\" As stated"),
    ("One who foresees what is to come, and, in consequence,", "One who foresees what is to come, [and, in consequence,"), ("(Some say that this is derived from the beginning of the verse", "[(Some say that this is derived from the beginning of the verse"),
    ("his wisdom does not endure. For since it (his wisdom)", "his wisdom does not endure. [For since it (his wisdom)"), ("sixty years old for old age, viz.", "sixty years old for old age, [viz."),
    ("unless it be greater in wisdom than that of the first]", "unless it be greater in wisdom [than that of the first]"), ("the needs of a second-tithe meal \u2014 Beth Shammai say:", "the needs of a second-tithe meal] \u2014 Beth Shammai say:"),
    ("and also not scraped, scraping being decreed", "and also not scraped, [scraping being decreed"), ("And, similarly, if all the sheaves were two kabin", "[And, similarly, if all the sheaves were two kabin"),
    ("the oleloth that they picked), and eat them", "the oleloth that they picked), [and eat them"), ("And [he testified about the morning", "And [he testified] about the morning"),
    ("in a clean place.\" [(For R. Eliezer", "in a clean place.\" (For R. Eliezer"), ("And R. Gamliel holds that even though", "[And R. Gamliel holds that even though"),
    ("on the strength of his testimony. R. Yehoshua testified", "on the strength of his testimony.] R. Yehoshua testified"),
    ("and he is not hasty to answer, so that his answer", "and he is not hasty to answer, [so that his answer"), ("when Aaron refuted him, saying [If you have heard", "when Aaron refuted him, saying If you have heard"),
    ("\"part of the day is like the whole day.\" And if he shaves", "\"part of the day is like the whole day.\"] And if he shaves")]
SS_USED = collections.Counter()
def english(h, how):
    """<b>what the words say</b> and what explains them between. Koren's is so already; the others put what they add in brackets"""
    h = re.sub(r"<sup[^>]*>.*?</sup>", "", h or "", flags=re.S)
    if how == "wd":
        h = re.sub(r"<(/?)strong>", r"<\1b>", h); h = re.sub(r"(?:<br\s*/?>\s*)+", " ", h); h = re.sub(r"<(?!/?(?:b|i)\b)[^>]+>", "", h)
        return re.sub(r"\s+", " ", h).strip()
    h = re.sub(r"<br\s*/?>", " ", h); h = re.sub(r"<[^>]+>", "", h); h = re.sub(r"\s+", " ", h).strip(); out, at = "", 0
    if not h: return ""
    if how == "ss":
        for a, b in SS_FIX:
            if a in h: h = h.replace(a, b); SS_USED[a] += 1
    def lit(x): return "" if not x.strip() else (" " if x[:1] == " " else "") + "<b>" + x.strip() + "</b>" + (" " if x[-1:] == " " else "")
    for m in BK.finditer(h): out += lit(h[at:m.start()]) + "[" + m.group(1).strip() + "]"; at = m.end()
    return re.sub(r"\s+", " ", out + lit(h[at:])).strip()


def gemara(m):
    """the Bavli's own pieces of a masechet, in order: (daf, piece, its words' letters, its English, itself, its English's letters)"""
    ix = json.load(open(GEM + "/index.json")); M = ix["m"].get(m)
    if not M: return None, None
    out = []; files = {}
    for n in range(num(M["from"]), num(M["to"]) + 1):
        k = (n - num(M["from"])) // ix["per"]
        if k not in files: files[k] = (json.load(open(f"{GEM}/{m}/{k}.json")), json.load(open(f"{GEM}/{m}/en/{k}.json")))
        d = am(n); g = files[k][0].get(d, {}).get("g", []); e = files[k][1].get(d, [])
        for i, h in enumerate(g): out.append((d, i, [skel(w) for w in wordsof(h)], e[i] if i < len(e) else "", h, re.sub(r"^(?:mishna|gemara)(?=[a-z])", "", norm(e[i] if i < len(e) else ""))))
    return M, out


def split(h, at):
    """English cut where its at-th letters are (as norm counts them), each part with its own <b> and <i>"""
    pos, k = [], 0
    for x in re.finditer(r"<[^>]+>|.", h, re.S):
        if x.group(0)[0] != "<" and re.match("[a-z0-9]", x.group(0).lower()): pos.append(x.start())
    out, on, frm = [], [], 0
    for z in at + [None]:
        to = len(h) if z is None else pos[z]
        if z is not None:                                                        # (a tag, a bracket or a quotation mark just before goes with it)
            while True:
                y = re.search(r"(?:<(?:b|i)>|[\[(“‘\"'])\s*$", h[frm:to])
                if not y: break
                to = frm + y.start()
        x = "".join(f"<{t}>" for t in on) + h[frm:to]; st = []
        for t in re.findall(r"</?(?:b|i)>", x):
            if t[1] != "/": st.append(t[1:-1])
            elif st: st.pop()
        out.append(re.sub(r"\s+", " ", x + "".join(f"</{t}>" for t in reversed(st))).strip()); on, frm = st, to
    return out


def divide(he, wd, G, at):
    """a mishnah divided as it is in the Bavli, each part with its own English → [(hebrew, english)], and where it is there: which
    pieces of the Gemara it is, is known by the English — the two are the same words (a piece there can run over from one
    mishnah into the next)"""
    full = norm(wd); lead = len(full) - len(re.sub(r"^(?:mishna|gemara)(?=[a-z])", "", full)); want = full[lead:]; best = None
    if len(want) < 12: return None, None
    for i in range(len(G)):
        a = G[i][5]; z = want.find(a[:22], 0, 70) if len(a) >= 10 else -1; begin = a.find(want[:26]) if z < 0 and len(want) >= 26 else -1
        if z < 0 and begin <= 0: continue
        j, to, zs = i, (z if z >= 0 else -begin) + len(a), []
        while to < len(want) * .97 and j + 1 < len(G):
            hit = None                                                           # (the Gemara may stop in the middle of a mishnah, and go on with it a few dapim later)
            for y in range(j + 1, min(len(G), j + 2 if to < 60 else j + 700)):
                n = G[y][5]; q = want.find(n[:18], max(0, to - 60), to + 90) if len(n) >= 12 or y == j + 1 and n else -1
                if q >= 0: hit = (y, q, len(n)); break
            if not hit: break
            j = hit[0]; to = hit[1] + hit[2]; zs.append((j, hit[1]))
        score = min(to, len(want)) / len(want) - (.05 if begin > 0 else 0)
        if score > .85 and (best is None or score > best[0] + .02 or (abs(score - best[0]) <= .02 and abs(i - at) < abs(best[1] - at))): best = (score, i, j, zs)
    if not best: return None, None
    _, i, j, zs = best
    if j == i: return [(he, wd)], best
    W = re.findall(r"\S+", he); S = [skel(bare(w)) for w in W]; T = [(w, k) for k in [i] + [k for k, _ in zs] for w in G[k][2]]; to = {}
    for a, b, n in difflib.SequenceMatcher(None, S, [w for w, _ in T], autojunk=False).get_matching_blocks():
        for q in range(n): to[a + q] = T[b + q][1]
    cuts, en = [], []; last = 0
    for k, z in zs:                                                              # (where each of the Gemara's pieces begins in the Hebrew — not found, it stays with the one before)
        q = next((q for q in range(last + 1, len(W)) if to.get(q) == k and sum(1 for y in range(q, min(q + 6, len(W))) if to.get(y) == k) >= min(2, len(W) - q)), None)
        if q is None or q <= last: continue
        while q - 1 > last and to.get(q - 1) is None and not re.search(r"[.,:;]$", W[q - 1]): q -= 1
        cuts.append(q); en.append(z + lead); last = q
    if not cuts: return [(he, wd)], best
    return list(zip([" ".join(W[a:b]) for a, b in zip([0] + cuts, cuts + [len(W)])], split(wd, en))), best


def build(m):
    global CUR
    CUR = m; he = raw(m, "he"); out = "rash" if raw(m, "rash") else "bart"; tr = "wd" if raw(m, "wd") else "ss" if raw(m, "ss") and m in ("eduyot", "avot") else "ku"
    en, amb, side = raw(m, tr), raw(m, "rambam"), raw(m, out); GM, G = gemara(m); at = 0; daf = {}; whole = cutup = 0
    if m == "bikkurim" and len(he) == 3: he = he + [json.load(open(RAW + "/bikkurim.4.json"))]
    pages, pg = [], []; cur = None; bad = []
    get = lambda x, c, v: (x[c][v] if x and c < len(x) and v < len(x[c]) else []) or []
    for c, P in enumerate(he):
        chapter = []
        for v, h in enumerate(P):
            h = tidy(h, "big")                                                    # (some have marks of where a page of the Vilna Shas begins)
            if not letters(h): continue
            if not v: h = re.sub(r"^(\S+)", r"<big>\1</big>", h)                       # (a perek's first word, large)
            e = english(get(en, c, v) if not isinstance(get(en, c, v), list) else "", tr); parts = None
            if G and tr == "wd" and e:
                parts, w = divide(h, e, G, at)
                if w: at = w[1]; daf[f"{c + 1}:{v + 1}"] = [G[at][0], G[at][1]]
                if parts and len(parts) > 1: cutup += 1
                else: parts = None
            if not parts: parts = [(h, e)]; whole += 1
            W = [(skel(w), i) for i, (x, _) in enumerate(parts) for w in wordsof(x)]; ws = {w for w, _ in W}
            def place(dh, frm):                                                    # which part a comment is on: where its dibbur hamatchil is
                d = [skel(w) for w in wordsof(dh)]; d = [x for x in d if x][:4]
                if not d: return frm
                for n in range(min(len(d), 3), 0, -1):
                    hits = [W[q][1] for q in range(len(W) - n + 1) if [x for x, _ in W[q:q + n]] == d[:n]]
                    if hits: return next((x for x in hits if x >= frm), hits[-1])
                return frm
            lanes = []
            for src, X in (("rambam", amb), (out, side)):
                l, f = [], 0; Z = get(X, c, v)
                for z in [Z] if isinstance(Z, str) else Z:
                    if not letters(z) and "<img" not in z: continue
                    dh, x = comment(z, ws)
                    if src == "rambam": dh, x = rambam(dh, x, [w for w, _ in W])
                    f = place(dh, f); l.append([f, dh, x, src])
                lanes.append(l)
            if not e: bad.append(f"{c + 1}:{v + 1}")
            chapter.append((v + 1, parts, lanes, sum(letters(x) for x, _ in parts) + sum(letters(a) + letters(b) for l in lanes for _, a, b, _ in l)))
        groups = []
        for x in chapter:
            if groups and sum(y[3] for y in groups[-1]) + x[3] <= LIMIT * 1.12: groups[-1].append(x)
            else: groups.append([x])
        if len(groups) > 1 and sum(y[3] for y in groups[-1]) < LIMIT * .28 and sum(y[3] for y in groups[-2] + groups[-1]) < LIMIT * 1.45: last = groups.pop(); groups[-1] += last
        for g in groups:
            p = {"g": [], "r": [], "t": [], "mn": []}; E = []
            for v, parts, lanes, _ in g:
                b = len(p["g"]); p["mn"].append([b, v]); p["g"] += [x for x, _ in parts]; E += [y or "" for _, y in parts]
                p["r"] += [[b + f, dh, x, s] for f, dh, x, s in lanes[0]]; p["t"] += [[b + f, dh, x, s] for f, dh, x, s in lanes[1]]
            pages.append((p, E)); pg.append([c + 1, g[0][0], g[-1][0]])
    os.makedirs(f"{OUT}/{m}/en", exist_ok=True)
    for k in range(0, len(pages), PER):
        json.dump({am(2 + k + i): p for i, (p, _) in enumerate(pages[k:k + PER])}, open(f"{OUT}/{m}/{k // PER}.json", "w"), ensure_ascii=False, separators=(",", ":"))
        json.dump({am(2 + k + i): e for i, (_, e) in enumerate(pages[k:k + PER])}, open(f"{OUT}/{m}/en/{k // PER}.json", "w"), ensure_ascii=False, separators=(",", ":"))
    if daf: json.dump(daf, open(f"{OUT}/{m}/daf.json", "w"), separators=(",", ":"))
    # the perakim, and their names
    per = []
    for c in range(len(he)):
        l = [i for i, x in enumerate(pg) if x[0] == c + 1]; W = wordsof(he[c][0]); S = [skel(w) for w in W]; nm = ["", ""]
        if (m, c + 1) in ALSO: nm = [ALSO[(m, c + 1)], ""]
        elif GM:
            q = [(len(y), p) for p in GM["per"] for y in [[skel(w) for w in wordsof(p[1])]] if y == S[:len(y)]] or [(0, p) for p in GM["per"] if p[0] == c + 1]
            if q: p = max(q, key=lambda x: (x[0], x[1][0] == c + 1))[1]; nm = [p[1], p[2]]
        else: nm = [re.sub(r"[\"'״׳.,:]+$", "", " ".join(W[:NAMES[m][c]])), ""]
        per.append([c + 1, nm[0], nm[1], am(2 + l[0]), am(2 + l[-1]), 0])
    e = " ".join(x.capitalize() for x in m.split("-")); r = {"en": GM["en"] if GM else e, "he": GM["he"] if GM else HE[m], "from": "2a", "to": am(1 + len(pages)), "per": per, "pg": pg, "out": out, "tr": tr}
    if GM: r["g"] = 1
    print(m, len(pages), "pages |", sum(len(x) for x in he), "mishnayot |", out, tr, f"| divided {cutup}, whole {whole}" + (f", on a daf {len(daf)}" if GM else ""), "| no English:", bad[:6], flush=True)
    return r


def pesukim(m):
    """<slug>/pq.json, as build_gempq.py's for the Gemara: the pesukim the Mishnah brings, to be links — {page: {sefer: [[from,
    letters, perek, pasuk], …]}}. Found as in the meforshim (build_quotes.py): by the place named with them, after שנאמר, or four
    words of a pasuk and more"""
    import build_quotes as Q
    C = collections.Counter; R = Q.LR((1,) + tuple(C() for _ in range(11))); NM = pesukim.NM = getattr(pesukim, "NM", None) or Q.names(); res, n = {}, 0
    for f in sorted(glob.glob(f"{OUT}/{m}/[0-9]*.json")):
        for d, p in json.load(open(f)).items():
            at = 0
            for h in p["g"]:
                why, who = [], []
                for (a, b), (y, _), w in zip(Q.quotes(h, None, 0, 0, R, NM, why, who), why, who):
                    k = int(re.sub(r"\D", "", y) or 0)
                    if w and (y.startswith("ref") or y.startswith("quoted") or (y.startswith("any") and k >= 4) or (y.startswith("clause") and k >= 3)): res.setdefault(d, {}).setdefault(w[0], []).append([at + a, b - a, w[1], w[2]]); n += 1
                at += letters(h)
    json.dump(res, open(f"{OUT}/{m}/pq.json", "w"), separators=(",", ":"))      # (also when it brings none: the page asks for it)
    return n


if __name__ == "__main__":
    shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT + "/img")
    idx = {"per": PER, "sedarim": [], "m": {}}
    for i, en, he, l in SEDARIM: idx["sedarim"].append({"id": i, "en": en, "he": he, "m": l.split()}); idx["m"].update({m: build(m) for m in l.split()})
    for n, b in imgs.items(): open(f"{OUT}/img/{n}", "wb").write(b)
    print(sum(pesukim(m) for m in idx["m"]), "pesukim brought")
    json.dump(idx, open(OUT + "/index.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(idx["m"]), "masechtot", sum(len(x["pg"]) for x in idx["m"].values()), "pages", len(imgs), "drawings")
