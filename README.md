# דברי תורה (Divrei Torah)

The whole Tanach with Hebrew (vowels and cantillation), English, Rashi, Ibn Ezra, Ramban, Rashbam and more meforshim; aliyot, haftarot, parsha and seder breaks; a scroll layout and a Mikraot Gedolot–style Pages layout.

A static site: open `index.html` through any web server. All data is in `data/`; `data/manifest.json` lists every file with its size and fingerprint for offline downloads (`sw.js`).

**Before every push run `python3 tools/build_manifest.py`.** The site is opened from the copy kept on the device, not from the server: `sw.js` looks at `version.json` each time it is opened, fetches a newer version behind the page, checks each file by its mark there, and then offers it ("Reload"). The tool writes the version into `app.js`, `index.html` and `version.json`; a change pushed without it isn't seen by anyone who already has the site. A new file the site is opened with goes into `SHELL_FILES` in `sw.js`.

The fonts are the site's own (`fonts/`, all under the SIL Open Font License: `fonts/OFL.txt`).

## Sources
- Hebrew: Miqra according to the Masorah (CC-BY-SA), via Sefaria
- English: JPS Tanakh 1985 (CC-BY-NC), via Sefaria
- Rashi: Hebrew via Sefaria; English — Metsudah, and Judaica Press (A. J. Rosenberg), via Sefaria
- Ramban: Hebrew via Sefaria; English — C. B. Chavel, via Sefaria
- Rashbam (Torah): Hebrew — Wikisource Mikraot Gedolot and Daat, via Sefaria; English — Eliyahu Munk, HaChut Hameshulash (CC-BY), via Sefaria
- Rabbeinu Bachya: Hebrew via Sefaria; English — Eliyahu Munk, 1998 (CC-BY), via Sefaria; Bereshit — translated by Claude (AI) from the Hebrew
- Sforno: Hebrew via Sefaria (Torah; Shir Hashirim — Warsaw 1875); English — Eliyahu Munk, HaChut Hameshulash (CC-BY), via Sefaria (Bereshit 1:1–2:3 translated by Claude)
- Kli Yakar: Hebrew — On Your Way (public domain), via Sefaria; English, in part — Sefaria Community Translation (CC0), Metsudah Yalkut / Sifsei Chachomim Chumash (CC-BY), Rabbi Mike Feuer, Jerusalem Anthology (CC-BY)
- Malbim on the Torah: Hebrew — Wikisource and Vilna Romm 1892 (Bereshit), Mikraei Kodesh Vilna 1891 (Shemot, Bamidbar, Devarim), Wikisource (Vayikra — HaTorah VeHaMitzvah, placed on the pesukim by Sefaria's links); English, in part — Sefaria Community Translation (CC0), Metsudah Yalkut / Sifsei Chachomim Chumash (CC-BY)
- Malbim on Nach (all of Nevi'im and Ketuvim except Eichah and Kohelet, which Sefaria doesn't have): Biur HaMilot (where Sefaria has it) then Biur HaInyan at each pasuk; Hebrew — Wikisource and On Your Way, via Sefaria; introductions to Yehoshua, Yeshayahu, Yechezkel, Tehillim, Iyov and Shir HaShirim; English where Sefaria has it (about a third: Yehoshua–Melachim, Trei Asar, Mishlei, Shir HaShirim, Ruth, Daniel, Ezra–Nechemyah and more) — Jeremy I. Pfeffer, Malbim's Job (Ktav, 2003), Rabbi Mike Feuer, Jerusalem Anthology (CC-BY), Betzalel Avraham Feinstein (2026), Matan, Sefaria Community Translation (CC0)
- Gur Aryeh (the Maharal on Rashi): Hebrew — Machon Yerushalayim 1989–1995 (public domain per Sefaria); English, in part — Sefaria Community Translation (CC0), Metsudah (CC-BY)
- Midrash (shown in Pages under its own name in each sefer), via Sefaria — each section placed on the pasuk it expounds by Sefaria's links:
  - Midrash Rabbah — Bereshit, Shemot, Vayikra, Bamidbar, Devarim, Shir HaShirim, Rut, Eichah, Kohelet and Esther Rabbah (the petichtot of Rut, Eichah and Esther Rabbah as introductions): Hebrew — Torat Emet; English — The Sefaria Midrash Rabbah, 2022 (CC-BY), with the Sefaria Community Translation (CC0)
  - Every piece is on the pasuk it expounds: a section is cut where it goes on to another dibbur hamatchil, Hebrew and English together, and the rest put on that pasuk (`tools/split_midrash.py`, with `midsplit.py` and `midlex.py`)
  - Midrash Tehillim: Hebrew — On Your Way; English — Sefaria Community Translation (CC0), Rabbi Mike Feuer, Jerusalem Anthology (CC-BY)
  - Midrash Mishlei: Hebrew — ed. Shlomo Buber; English, in part — Sefaria Community Translation, Mike Feuer
  - Midrash Shmuel: Hebrew — Krakow 1893 (no English)
- Midrash Tanchuma on the Torah: Hebrew — Torat Emet and Tsel (tsel.org), via Sefaria, each siman on the pasuk it opens with and cut at its dibburei hamatchil (`tools/build_tanchuma.py`); English of Bereishit and Shemot — Samuel A. Berman (a Reform rabbi), Midrash Tanhuma-Yelammedenu, Ktav, 1996 (CC-BY)
- Yalkut Shimoni on all of Nach: Hebrew — via Sefaria, each paragraph placed on the pasuk it names or opens with (`tools/build_yalkut.py`); English of the few paragraphs that have been translated — Sefaria Community Translation (CC0), Rabbi Mike Feuer, Jerusalem Anthology (CC-BY)
- Midrash Lekach Tov on the five Megillot: Hebrew — Mainz 1887 (Rut), Vilna 1886 (Esther), Berlin 1904 (Kohelet), London 1908 (Shir HaShirim, Eichah), via Sefaria (no English)
- Metzudat David and Metzudat Zion (Rabbi David and Rabbi Hillel Altschuler) on all of Nach but Rut, Eichah and Esther, which they didn't write on: Hebrew — On Your Way (public domain), via Sefaria (`tools/build_metzudot.py`); English, where some has been published (under 600 of 46,800 comments) — Sefaria Community Translation (CC0), Rabbi Mike Feuer, Jerusalem Anthology (CC-BY)
- Beit HaLevi al HaTorah: Hebrew — Warsaw 1884, via Sefaria; placed on pesukim with Sefaria's links
- Ibn Ezra: Hebrew — Torah: On Your Way (public domain); Nach: Daat, Wikisource, Kol Sason (Krotoschin 1840), M. Friedländer (London 1877) — via Sefaria. English — Torah: H. Norman Strickman and Arthur M. Silver, Menorah 1988–2004 (CC-BY-NC), with Jay F. Shachter (CC-BY); Yeshayahu: M. Friedländer, 1873 (public domain); elsewhere in part — Sefaria Community Translation (CC0), Metsudah (CC-BY), Rabbi Mike Feuer, Jerusalem Anthology (CC-BY), Wikisource (CC-BY-SA). Footnotes of the translations are not included.
- Or HaChaim: Hebrew — Bereshit: Vocalized Edition; Shemot–Devarim: On Your Way (public domain), via Sefaria; English — Eliyahu Munk (CC-BY), with Sefaria Community Translation (CC0) and Metsudah (CC-BY) where Munk has no comment
- Aliyot and haftarot, Ashkenazi and Sephardi, the festivals' too (tools/build_moadim.py): @hebcal/leyning (BSD-2); the Sephardi custom at Mincha of the fasts: ou.org
- Sedarim: MAM-parsed (CC-BY-SA)

## Gemara
`gemara.js` (loaded when it's first wanted) and `data/gemara` (made by `tools/build_gemara.py` from Sefaria's export): the 37 masechtot by sedarim and perakim, ten amudim to a file, laid out as the daf or as plain text. The stages and translations are the reader's own: kept in the browser (IndexedDB) and, signed in, in the account. What the reader hasn't divided is divided as Sefaria does, with its English — what the words say in bold, the explanation in grey — from `data/gemara/<masechet>/en`; Settings › Gemara takes off every stage of the reader's own at once, for Sefaria's. Its Hebrew can be given other punctuation, and words in bold, italics or underlined; the letters stay. `data/gemara/find` (made by `tools/build_gemfind.js`, to be run again after the Gemara's data or how its words are compared changes) finds words of Gemara, Rashi and Tosfos anywhere in Shas, for the links in divrei Torah and source sheets. The pesukim the Gemara quotes are links: `data/gemara/<masechet>/pq.json`, made by `tools/build_gempq.py` (run after `build_gemara.py`). And where the meforshim quote the Gemara, its place is a link after the words — [סנהדרין צא:] — that opens the daf at them: `data/gq/<sefer>.json`, made by `tools/build_commgem.js` with Sefaria's links beside it (run again whenever the meforshim's data changes, after `build_gemara.py`, `build_gempq.py` and `build_quotes.py`). A daf the meforash names himself — "בזבחים (דף צו:)", "(שם ע״ב)", "התוספות בחולין (כז: ד״ה …)" — is the link itself, and isn't named again. A daf opened from what quotes it is only looked at: "Continue" and גמרא stay with the daf you were on, and a button on the page goes back to it. In the top bar, תנ״ך | גמרא goes to where you were reading in each (beside a dvar Torah or a sheet, in the split screen). The split screen opens on whichever of the two was read last; a haftarah read as one is a place of its own (`#parsha-<parsha>-haftarah-<sefer>-<perek>-<pasuk>`).
- Gemara: William Davidson Edition — vocalized and punctuated Aramaic, and the English with the commentary of Rabbi Adin Even-Israel Steinsaltz, Koren Noé Talmud (CC-BY-NC), via Sefaria
- The English of Rashi and Tosfos, where there is one (`tools/build_cen.py` → `data/gemara/<masechet>/cen`; run after `build_gemara.py`), via Sefaria: Tosfos on Gittin, Bava Batra and Ketubot — Rabbi Ephraim Piekarski, [tosfosinenglish.com](https://www.tosfosinenglish.com) (CC-BY-NC); on Berakhot, Bava Kamma and Bava Metzia — Jan Buckler, [tosfos.com](https://www.tosfos.com) (CC-BY); 3,224 comments of Rashi, 48 of the Rashbam and 450 of Tosfos — Sefaria's volunteers (CC0). A few of the volunteers' that stood at the wrong comment were moved, and those that weren't what the comment says left out: the lists are in the tool
- The English of Tosfos by Kollel Iyun Hadaf, headed by Rabbi Mordechai Kornfeld, [dafyomi.co.il](https://www.dafyomi.co.il), put here with his permission (`tools/build_kollel.py`, after `build_cen.py`): each piece of it set at its own words of Tosfos, with what it does (Question, Answer …) and a summary. Where there is Rabbi Piekarski's, that stays; it takes the place of the others'. Who of them wrote a masechet's is in `index.json` (`kw`). It is not under a free licence: it may not be taken from here for elsewhere without asking them
- Rashi (Rashbam on Bava Batra from 29a, the Mefaresh on Tamid) and Tosfos: Vilna Edition, via Sefaria (public domain)

## Mishnah
All 63 masechtot, as pages like the Gemara's, with the Rambam on the inside and the Rash MiShantz on the outside, or the Bartenura where there is no Rash (he wrote on Zeraim and Tahorot, but for Berakhot and Niddah). `data/mishnah` is made by `tools/build_mishnah.py` (run after `build_gemara.py`; it uses `build_quotes.py` for the pesukim the Mishnah brings). The page is the same `gemara.js`: a masechet of Mishnah has the id `mishnah-<masechet>` there, and `#mishnah-peah-2-3` opens it at a mishnah. Where a masechet has Gemara, its Mishnah is a tap away from the daf and back. The pages must not be divided differently once stages were made on them: stages are kept by the page and the letters in it.
- Hebrew: Torat Emet 357 (CC-BY-NC), via Sefaria
- English: with Gemara, and Shekalim — William Davidson Edition (CC-BY-NC); Eduyot and Avot — The Mishna with Obadiah Bartenura, Rabbi Shraga Silverstein (CC-BY); the rest — Mishnah Yomit, Dr. Joshua Kulp (CC-BY), a rosh yeshiva of the Conservative Yeshiva in Jerusalem; all via Sefaria
- Rambam: Vilna edition; Rash MiShantz: Talmud Bavli, Vilna 1880 (public domain); Bartenura: Torat Emet (CC-BY-NC); via Sefaria
- English of the commentators, where there is one (`tools/build_cenm.py`), via Sefaria: the Bartenura — Rabbi Shraga Silverstein on 29 masechtot (CC-BY), Rabbi Robert Alpert (CC-BY), a Conservative rabbi, on the others; the Rambam on Avot, the thirteen principles, Bava Kamma and here and there — Sefaria's volunteers (CC0)

## Tosefta
All of it, 61 masechtot (there is none on Avot, Tamid, Middot and Kinnim, and three on Kelim), as pages like the Mishnah's with nothing beside them: a page is a perek. `data/tosefta` is made by `tools/build_tosefta.py` (run after `build_mishnah.py`), which also works out which perek goes with which perek of the Mishnah, for the buttons גמרא · משנה · תוספתא. In `gemara.js` a masechet of it is `tosefta-<masechet>`, and `#tosefta-berakhot-4-1` opens it at a halacha. The halachos are numbered as in the Vilna edition; one named in a dvar Torah by another edition's number is found by the words quoted.
- Hebrew: Vilna edition, from Mechon Mamre, via Sefaria (public domain). English, on 2,318 of its 4,062 halachos: Berakhot by Eliyahu Gurevich (Tosefta Online; no licence is stated), the rest by Sefaria's volunteers (CC0)

## Yerushalmi
All of it, 39 masechtot, daf by daf as in the Vilna edition (3,093 amudim), in the shape of the Gemara's data: `data/yerushalmi`, made by `tools/build_yerushalmi.py`. On the inside Korban HaEdah and after it Sheyarei Korban, on the outside Penei Moshe and after it Mareh HaPanim; where there is no Korban HaEdah (Zeraim, and some others) Penei Moshe is on the inside and Mareh HaPanim on the outside. In `gemara.js` a masechet of it is `yerushalmi-<masechet>`; `#yerushalmi-peah-2a` opens a daf and `#yerushalmi-peah-1-2` a halacha. A source from it is `b-yerushalmi-<masechet>`, known by its daf as the Bavli's are, with its perek and halacha (`hl`).
- Hebrew with nikud, and English with its notes: Heinrich W. Guggenheimer (De Gruyter, 1999-2015; CC-BY). The English is by the paragraph; `tools/align_en.c` learns from all of it which words go with which and cuts each paragraph into the pieces that go with the Hebrew, only where it is sure. The cuts are kept in `tools/yerushalmi_cuts.json`: stages are kept by the letters and by a comment's number on its amud, so building it again must not move them
- The four commentators: Piotrkow, 1898-1900 (public domain)

## Daily learning
Schedules of your own, as many as you like, for the Tanach, the Talmud, the Mishnah, the Tosefta and the Yerushalmi (`app.js`, "learning every day"): how much a day and on which days, where and on what day it begins — by the Hebrew calendar or the civil one —, where it ends, and what happens then (it stops, begins again, or comes back every Hebrew year or month). A programme others are in the middle of is joined by choosing where it is up to today. Each has a card on its own home page.

## Sefarim Chitzonim
- Makabim I and II, Hebrew: Isaac Seckel Fränkel, Ketuvim Acharonim (1830), public domain — via Sefaria
- Makabim I, English: Brenton's Septuagint, Wikisource edition (CC-BY-SA), as divided by Sefaria to Fränkel's verses; names adapted (the adapted text is CC-BY-SA too)
- Makabim II, English: Brenton's Septuagint (1851, public domain; eBible corpus) fitted to Fränkel's verses, and the Sefaria Community Translation (CC0) where it has the verse

English is given for the pesukim and every meforash that has a translation (Beit HaLevi is almost all in Hebrew only).

## Accounts

Sign in (email and password) to keep your favourites, bookmarks, divrei Torah, your own translations, your stages of Gemara and settings on all your devices. Accounts use the Firebase project `accounts-for-ai-websites` through its REST API, and are shared with the two other sites on the same web address, the [Verb Atlas](https://rafidavidneville-code.github.io/grammar/) and the [Zmanim site](https://rafidavidneville-code.github.io/zmanim/): the sign-in is kept in the browser's local storage under `tanach:acct`, so signing in or out on one of the three does it on all of them. Each site keeps its own documents under `users/<uid>/`: this site in `tanach`, the Verb Atlas in `grammar` and the Zmanim site in `zmanim`. The Firestore security rules should let each person read and write only their own documents:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
