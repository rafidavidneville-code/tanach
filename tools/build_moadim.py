"""index.json "moadim": the haftarot of the yamim tovim, Chol HaMoed and the fasts, Ashkenazi and Sephardi (the owner, 29 Dec
2026: "Add all sefardi Haftarot clearly labelling them" — the parshiot and the special Shabbatot have theirs in
"parshiot"[].haft / haftSpec). From Hebcal's @hebcal/leyning (holiday-readings.json, BSD-2); Mincha of Tisha B'Av for Sephardim
(Hoshea 14:2-10 + Michah 7:18-20, Ashkenazim Yeshayahu 55:6-56:8) and that Sephardim read none at Mincha of the other fasts:
ou.org ("Halacha According to the Sephardic Practice: Tefillot of Tishah B'Av"; "Haftarah Helper: Fast Days").
    python3 tools/build_moadim.py    (again after index.json is rebuilt)
Each: id, en, he, g (its group: yt, ch, f), a (Ashkenazi ranges), s (Sephardi, null: the same, []: none), note."""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = ROOT + "/data/index.json"
I = json.load(open(P, encoding="utf-8")); HE = json.load(open(ROOT + "/data/search/he.json", encoding="utf-8"))
R = lambda b, c1, v1, c2, v2: [b, c1, v1, c2, v2]
M = [
 ("rosh-hashana-a", "Rosh Hashanah, day 1", "ראש השנה, יום א׳", "yt", [R("i-samuel", 1, 1, 2, 10)], None),
 ("rosh-hashana-b", "Rosh Hashanah, day 2", "ראש השנה, יום ב׳", "yt", [R("jeremiah", 31, 2, 31, 20)], None),
 ("yom-kippur", "Yom Kippur, Shacharit", "יום כיפור, שחרית", "yt", [R("isaiah", 57, 14, 58, 14)], None),
 ("yom-kippur-mincha", "Yom Kippur, Mincha", "יום כיפור, מנחה", "yt", [R("jonah", 1, 1, 4, 11), R("micah", 7, 18, 7, 20)], None),
 ("sukkot-a", "Sukkot, day 1", "סוכות, יום א׳", "yt", [R("zechariah", 14, 1, 14, 21)], None),
 ("sukkot-b", "Sukkot, day 2 (outside Israel)", "סוכות, יום ב׳ (חו״ל)", "yt", [R("i-kings", 8, 2, 8, 21)], None),
 ("sukkot-shabbat", "Shabbat Chol HaMoed Sukkot", "שבת חול המועד סוכות", "yt", [R("ezekiel", 38, 18, 39, 16)], None),
 ("shmini-atzeret", "Shemini Atzeret (outside Israel)", "שמיני עצרת (חו״ל)", "yt", [R("i-kings", 8, 54, 8, 66)], None),
 ("simchat-torah", "Simchat Torah", "שמחת תורה", "yt", [R("joshua", 1, 1, 1, 18)], [R("joshua", 1, 1, 1, 9)]),
 ("pesach-a", "Pesach, day 1", "פסח, יום א׳", "yt", [R("joshua", 3, 5, 3, 7), R("joshua", 5, 2, 6, 1), R("joshua", 6, 27, 6, 27)], [R("joshua", 5, 2, 6, 1), R("joshua", 6, 27, 6, 27)]),
 ("pesach-b", "Pesach, day 2 (outside Israel)", "פסח, יום ב׳ (חו״ל)", "yt", [R("ii-kings", 23, 1, 23, 9), R("ii-kings", 23, 21, 23, 25)], None),
 ("pesach-shabbat", "Shabbat Chol HaMoed Pesach", "שבת חול המועד פסח", "yt", [R("ezekiel", 37, 1, 37, 14)], None),
 ("pesach-g", "Pesach, day 7", "שביעי של פסח", "yt", [R("ii-samuel", 22, 1, 22, 51)], None),
 ("pesach-h", "Pesach, day 8 (outside Israel)", "אחרון של פסח (חו״ל)", "yt", [R("isaiah", 10, 32, 12, 6)], None),
 ("shavuot-a", "Shavuot, day 1", "שבועות, יום א׳", "yt", [R("ezekiel", 1, 1, 1, 28), R("ezekiel", 3, 12, 3, 12)], None),
 ("shavuot-b", "Shavuot, day 2 (outside Israel)", "שבועות, יום ב׳ (חו״ל)", "yt", [R("habakkuk", 3, 1, 3, 19)], [R("habakkuk", 2, 20, 3, 19)]),
 ("tisha-beav", "Tisha B’Av, Shacharit", "תשעה באב, שחרית", "f", [R("jeremiah", 8, 13, 9, 23)], None),
 ("tisha-beav-mincha", "Tisha B’Av, Mincha", "תשעה באב, מנחה", "f", [R("isaiah", 55, 6, 56, 8)], [R("hosea", 14, 2, 14, 10), R("micah", 7, 18, 7, 20)]),
 ("taanit", "The other public fasts, Mincha", "שאר תעניות ציבור, מנחה", "f", [R("isaiah", 55, 6, 56, 8)], []),
]
out = []
for id, en, he, g, a, s in M:
    for b, c1, v1, c2, v2 in a + (s or []):
        V = I["books"][b]["verses"]; assert v1 <= V[c1 - 1] and v2 <= V[c2 - 1], (id, b, c1, v1, c2, v2)
        w = lambda c, v: (HE[b][c - 1][v - 1] or "").split()
        print(f"{he:26} {b} {c1}:{v1}–{c2}:{v2}  {' '.join(w(c1, v1)[:4])} … {' '.join(w(c2, v2)[-4:])}")
    out.append({"id": "moed-" + id, "en": en, "he": he, "g": g, "haft": {"a": a, "s": s}})
I["moadim"] = out
json.dump(I, open(P, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print(len(out), "haftarot")
