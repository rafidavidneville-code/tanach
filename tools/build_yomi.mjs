/* data/yomi.json — the daily learning that goes by a calendar of its own (Dec 2026): for each civil day the part of Nach that Tanach
   Yomi has (the sedarim of the Mesorah, all of Nach from Simchat Torah to Simchat Torah, without Shabbat and Yom Tov, as in Eretz
   Yisrael), and how many amudim Dirshu's Amud Yomi counts in each masechet. The dates are worked out by @hebcal/learning (BSD-2-Clause,
   © hebcal): npm i @hebcal/learning, then node tools/build_yomi.mjs <its folder>. The rest — Daf Yomi, Nach Yomi, 929, Mishnah
   Yomi, a schedule of your own — is counted on the site itself. */
import fs from "fs"; import path from "path"; import { fileURLToPath, pathToFileURL } from "url";
const LIB = path.resolve(process.argv[2] || "node_modules/@hebcal/learning"), HERE = path.dirname(fileURLToPath(import.meta.url)), lib = (f) => import(pathToFileURL(path.join(LIB, "dist/esm", f)).href);
const { tanakhYomi } = await lib("tanakhYomiBase.js"), amudim = (await lib("amudim.json.js")).default;
const INDEX = JSON.parse(fs.readFileSync(path.join(HERE, "../data/index.json"))), GEM = JSON.parse(fs.readFileSync(path.join(HERE, "../data/gemara/index.json")));
const EN = { Joshua: "joshua", Judges: "judges", "I Samuel": "i-samuel", "II Samuel": "ii-samuel", "I Kings": "i-kings", "II Kings": "ii-kings", "Song of Songs": "song-of-songs", "I Chronicles": "i-chronicles", "II Chronicles": "ii-chronicles" };
const slug = (n) => EN[n] || n.toLowerCase(), nums = (s) => { const b = INDEX.books[s]; if (!b) throw new Error("no sefer " + s); return b.verses; };
const place = (t, was) => { const m = /^(?:(.+?) )?(?:(\d+):)?(\d+)$/.exec(t.trim()); const s = m[1] ? slug(m[1]) : was.s, c = m[2] ? +m[2] : was.c, v = +m[3]; if (!(v >= 1 && v <= nums(s)[c - 1])) throw new Error(`no such pasuk: ${t}`); return { s, c, v }; };
const parts = [], at = new Map(), days = [], from = new Date(2026, 8, 1), DAYS = 366 * 20;
for (let k = 0; k < DAYS; k++) {
  const r = tanakhYomi(new Date(from.getFullYear(), from.getMonth(), from.getDate() + k)); if (!r) { days.push(-1); continue; }
  if (!at.has(r.verses)) { const [a, b] = r.verses.split("-"), p = place(a, {}), q = place(b, p); at.set(r.verses, parts.length); parts.push([p.s, p.c, p.v, ...(q.s === p.s ? [] : [q.s]), q.c, q.v]); }
  days.push(at.get(r.verses));
}
// (the days one after another, mostly the next part: kept as what each is more than the one before)
const slugs = GEM.sedarim.flatMap((x) => x.m), names = Object.keys(amudim), G = { Berachot: "berakhot", Gitin: "gittin", Kidushin: "kiddushin", "Baba Kamma": "bava-kamma", "Baba Metzia": "bava-metzia", "Baba Batra": "bava-batra", Shevuot: "shevuot", Horayot: "horayot", "Rosh Hashana": "rosh-hashanah", Bechorot: "bekhorot", Arachin: "arakhin", Kinnim: "kinnim", Midot: "middot" };
const am = names.map((n) => [G[n] || (slugs.includes(slug(n).replace(/ /g, "-")) ? slug(n).replace(/ /g, "-") : slug(n).replace(/ /g, "-")), amudim[n]]);
fs.writeFileSync(path.join(HERE, "../data/yomi.json"), JSON.stringify({ tan: { from: "2026-09-01", p: parts, d: days }, amud: am }));
console.log(parts.length, "parts,", days.length, "days;", am.filter(([m]) => !slugs.includes(m)).map((x) => x.join(" ")).join(", ") || "all masechtot known", "—", (fs.statSync(path.join(HERE, "../data/yomi.json")).size / 1024).toFixed(0), "KB");
