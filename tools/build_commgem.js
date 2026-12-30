/* data/gq/<sefer>.json — where the meforshim quote the Gemara (the owner, 29 Dec 2026: "Also link when a mefaresh tanach
   quotes a Gemara"): {cid: {"c:v:i": [letters, [from, to, masechet, daf, w0, w1, 1?], …]}} — letters: how many the comment
   has (Hebrew letters only, as in data/pq), so that one changed since isn't marked in the wrong place; from–to: which of them;
   w0–w1: letters of that amud (as a daf's address has them: #gemara-sanhedrin-91b-w120x240). A 1 at the end: the comment names
   that daf itself — that is the link, and opens at these words.

   Every run of the comment's words that is in the Gemara is found (three words at a time, spelt with or without ו / י, short
   forms read out), and weighed: how unusual its words are one after another, in Shas and in the meforshim together, leaving
   out the words of pesukim and the names of people; how near it is to what the comment says of itself (a daf or a masechet
   named, "רבותינו אמרו"), whether the Gemara speaks of this pasuk there, and whether Sefaria links the two. A formula that is
   in many places, and words the comment says are from elsewhere (a midrash, a mishnah, another daf), are left.
   Midrash is left out: it doesn't quote the Gemara. Yalkut Shimoni does, whole passages at a time.
   Run it again whenever the meforshim's data changes (comments added, split or moved), as build_quotes.py.

   Reads the words as gemara.js does (the same code, as build_gemfind.js). Raw files: Sefaria's links, links0.csv … in
   $LINKS (default /home/claude/raw/links; storage.googleapis.com/sefaria-export/links/) — without them a few hundred short
   quotations are missed. Run after build_gemara.py, build_gempq.py and build_quotes.py:
   node --max-old-space-size=7000 tools/build_commgem.js [cid,cid …] */
const fs = require("fs"), path = require("path"), readline = require("readline");
const ROOT = path.join(__dirname, ".."), D = ROOT + "/data", G = D + "/gemara", LINKS = process.env.LINKS || "/home/claude/raw/links";
const read = (f) => JSON.parse(fs.readFileSync(f)), IDX = read(G + "/index.json"), I = read(D + "/index.json");
const gsrc = fs.readFileSync(ROOT + "/gemara.js", "utf8"), asrc = fs.readFileSync(ROOT + "/app.js", "utf8");
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error("not found: " + a); return s.slice(i, j); };
const isL = (c) => c >= "\u05d0" && c <= "\u05ea";
const K = new Function("isL", cut(gsrc, "    const MARKS = /", "    // a word written by its first letters") + cut(gsrc, "    const SHORT = {", "    const fnv") + "\nreturn { wordsOf, skel, sim, longOf, plain };")(isL);
const A = new Function(cut(asrc, "  function parseGematria(str) {", "\n  function ") + "\n" + cut(asrc, '  const MASECHTOT = "', "\n") + "\n" + cut(asrc, "  const HE_ALIASES = ", "\n\n  const BOOK_KEYS") + "\n" + cut(asrc, "  const GEM_LAST = ", "  // Hebrew in quotation marks of any kind") + "\n" + cut(asrc, "  // (other books, and mishnayos that have no Gemara", "\n  const BREF_SEL = ") + "\nreturn { gemMef, HE_ALIASES, GEM_HE, GEM_NAMES };")();
// the pesukim a comment names (as app.js, findSources), so that a "(שם)" after one isn't taken for the Gemara's
const books = Object.entries(I.books).map(([s, b]) => [b.he.replace(/["״׳']/g, ""), s]).concat(Object.entries(A.HE_ALIASES)).sort((x, y) => y[0].length - x[0].length), G4 = `[א-ת]{1,3}["'״׳]?[א-ת]?`;
const RE_PAS = new RegExp(`(${books.map((x) => x[0].replace(/ /g, "\\s+")).join("|")})\\s*,?\\s*(?:פרק\\s*)?(${G4})(?:\\s*[,:\\s]\\s*(?:(?:פסוק(?:ים)?|פס['׳])\\s*)?(${G4}))?(?![א-ת])`, "g");
const pasukim = (t) => [...t.matchAll(RE_PAS)].map((m) => ({ a: m.index, b: m.index + m[0].length, v: !!m[3] }));
const num = (d) => (parseInt(d, 10) - 1) * 2 + (/b$/.test(d) ? 1 : 0), amud = (n) => `${(n >> 1) + 1}${n & 1 ? "b" : "a"}`;
// the Name, however it's written
const nameOf = (w, ab) => (((w === "ה" || w === "ד") && ab) || /^(?:יי|ייי|יקוק|ידוד|יהוק)$/.test(w) ? "יהוה" : w.replace(/^(.{0,3})אלק(?=י|ים|ות)/, "$1אלה"));
const LEAVE = new Set(["midrash", "tanchuma"]);

/* ── the Gemara, one word after another ── */
const AM = [], ids = new Map(), sid = (s) => { let x = ids.get(s); if (x === undefined) { x = ids.size; ids.set(s, x); } return x; };
let GW = [], GA = [], GB = [], GM = [], GQ = []; const GR = [], quoted = new Map();
for (const m of IDX.sedarim.flatMap((x) => x.m)) {
  const M = IDX.m[m], a = num(M.from), z = num(M.to), pf = `${G}/${m}/pq.json`, pq = fs.existsSync(pf) ? read(pf) : {}; let file = null, no = -1;
  for (const d in pq) for (const s in pq[d]) for (const [p, , c, v] of pq[d][s]) { const k = `${s}:${c}:${v}`; if (!quoted.has(k)) quoted.set(k, []); quoted.get(k).push([m, num(d), p]); }
  for (let n = a; n <= z; n++) {
    const k = Math.floor((n - a) / IDX.per); if (k !== no) { file = read(`${G}/${m}/${k}.json`); no = k; }
    const d = amud(n), x = file[d]; if (!x) continue; const ai = AM.length; let L = 0; const Q = Object.values(pq[d] || {}).flat().map((q) => [q[0], q[0] + q[1]]);
    for (const h of x.g) { const w = K.wordsOf(h, L); L = w.n; for (const y of w) { y.w = nameOf(y.w, y.ab); if (y.w === "יהוה") y.ab = false; for (const s0 of K.longOf(y)) { const s = K.skel(s0); if (!s) continue; GW.push(sid(s)); GA.push(y.a); GB.push(y.b); GM.push(ai); GQ.push(Q.some((q) => y.a >= q[0] && y.b <= q[1]) ? 1 : 0); GR.push(y.w); } } }
    AM.push({ m, d, n, L });
  }
}
GW = Int32Array.from(GW); GA = Int32Array.from(GA); GB = Int32Array.from(GB); GM = Int32Array.from(GM); GQ = Uint8Array.from(GQ);
const N = GW.length, GIDS = ids.size;
// where each three words are
const H3 = (a, b, c) => { let h = Math.imul(a ^ 0x9e3779b9, 2654435761); h = Math.imul(((h ^ (h >>> 15)) + b) | 0, 2246822519); h = Math.imul(((h ^ (h >>> 13)) + c) | 0, 3266489917); return (h ^ (h >>> 16)) >>> 0; };
const hs = new Uint32Array(N), l3 = []; for (let i = 0; i + 2 < N; i++) { if (AM[GM[i]].m !== AM[GM[i + 2]].m) continue; hs[i] = H3(GW[i], GW[i + 1], GW[i + 2]); l3.push(i); }
l3.sort((x, y) => hs[x] - hs[y] || x - y); const O = Uint32Array.from(l3);
function at3(a, b, c) { const h = H3(a, b, c); let lo = 0, hi = O.length; while (lo < hi) { const m = (lo + hi) >> 1; if (hs[O[m]] < h) lo = m + 1; else hi = m; } const out = []; for (; lo < O.length && hs[O[lo]] === h && out.length <= 160; lo++) { const p = O[lo]; if (GW[p] === a && GW[p + 1] === b && GW[p + 2] === c) out.push(p); } return out; }

/* ── the comments ── */
function wordsIn(html) {
  const out = []; for (const y of K.wordsOf(html)) { y.w = nameOf(y.w, y.ab); if (y.w === "יהוה") y.ab = false; for (const s0 of K.longOf(y)) { const s = K.skel(s0); if (s) out.push({ a: y.a, b: y.b, w: y.w, g: sid(s), ab: y.ab }); } }
  return out;
}
const only = process.argv[2] ? process.argv[2].split(",") : Object.keys(I.comm).filter((c) => !LEAVE.has(c)), CM = [];
for (const cid of Object.keys(I.comm)) for (const slug of I.comm[cid]) {
  const f = `${D}/${cid}/${slug}.json`; if (!fs.existsSync(f)) continue;
  read(f).forEach((ch, c) => (ch || []).forEach((vs, v) => (vs || []).forEach((h, i) => { if (/[א-ת]/.test(h || "")) CM.push({ cid, slug, c: c + 1, v: v + 1, i, h: only.includes(cid) ? h : null, W: wordsIn(h) }); })));
}
// three words of a pasuk
const TN = new Set(); { const he = read(D + "/search/he.json"); for (const s in he) for (const ch of he[s] || []) for (const t of ch || []) { if (!t) continue; const l = t.replace(/ירושל ם/g, "ירושלים").split(/\s+/).map((w) => sid(K.skel(w.replace(/[^א-ת]/g, "")))); for (let i = 0; i + 2 < l.length; i++) TN.add(l[i] + " " + l[i + 1] + " " + l[i + 2]); } }
// how usual a word is after the one before it: in Shas and in the meforshim together
const V = ids.size, c1 = new Float64Array(V), c2 = new Map(); let T = 0; const pair = (a, b) => { const k = a * V + b; c2.set(k, (c2.get(k) || 0) + 1); };
for (let i = 0; i < N; i++) { c1[GW[i]]++; T++; if (i) pair(GW[i - 1], GW[i]); }
for (const x of CM) for (let i = 0; i < x.W.length; i++) { c1[x.W[i].g]++; T++; if (i) pair(x.W[i - 1].g, x.W[i].g); }
const inf = (a, b) => { const pb = (c1[b] + 0.5) / T; return a == null ? -Math.log(pb) : -Math.log((Math.max(0, (c2.get(a * V + b) || 0) - 2) + 30 * pb) / (c1[a] + 30)); };
const lev = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; };
const same = (w, p) => { if (w.ab || w.w === GR[p]) return 1; const v = 1 - lev(w.w, GR[p]) / Math.max(w.w.length, GR[p].length); return v >= 0.66 ? 1 : v >= 0.5 ? 0.6 : 0; };
const fits = (w, p) => w.g === GW[p] || K.sim({ w: w.w, ab: w.ab }, { w: GR[p] }) >= 0.78;

/* the runs of a comment's words that are in Shas, chained from threes along nearly equal steps */
function runs(W) {
  const open = [], done = [];
  for (let i = 0; i + 2 < W.length; i++) {
    const [x, y, z] = [W[i], W[i + 1], W[i + 2]]; if (x.g >= GIDS || y.g >= GIDS || z.g >= GIDS || x.x || y.x || z.x) continue; const l = at3(x.g, y.g, z.g); if (l.length > 160) continue;
    for (const p of l) {
      let best = null; for (const c of open) { if (c.m !== AM[GM[p]].m) continue; const di = i - c.i, dp = p - c.p; if (di <= 0 || dp <= 0 || di > 9 || dp > 12 || Math.abs(di - dp) > 5) continue; const v = Math.abs(di - dp) * 2 + di; if (!best || v < best.v) best = { c, v }; }
      if (best) { const c = best.c; for (let k = 0; k < 3; k++) c.P.set(i + k, p + k); c.i = i; c.p = p; c.i1 = i + 3; c.p1 = Math.max(c.p1, p + 3); }
      else open.push({ m: AM[GM[p]].m, i, p, i0: i, p0: p, i1: i + 3, p1: p + 3, P: new Map([[i, p], [i + 1, p + 1], [i + 2, p + 2]]) });
    }
    for (let k = open.length - 1; k >= 0; k--) if (open[k].i < i - 12) done.push(...open.splice(k, 1));
  }
  done.push(...open);
  // (a word or two more at each end, and those between, spelt a little differently)
  for (const c of done) {
    const ok = (i, p) => i >= 0 && i < W.length && p >= 0 && p < N && !W[i].x && fits(W[i], p); let i = c.i0 - 1, p = c.p0 - 1;
    for (let n = 0; n < 12; n++) { if (ok(i, p)) { c.P.set(i, p); c.i0 = i--; c.p0 = p--; } else if (ok(i - 1, p - 1) && ok(i - 2, p - 2)) { i--; p--; } else break; }
    i = c.i1; p = c.p1; for (let n = 0; n < 12; n++) { if (ok(i, p)) { c.P.set(i, p); c.i1 = ++i; c.p1 = ++p; } else if (ok(i + 1, p + 1) && ok(i + 2, p + 2)) { i++; p++; } else break; }
    for (let q = c.i0; q < c.i1; q++) if (!c.P.has(q) && c.P.has(q - 1) && ok(q, c.P.get(q - 1) + 1)) c.P.set(q, c.P.get(q - 1) + 1);
  }
  return done;
}

/* ── what else says so: Sefaria's links ── */
const NAMES = [["Rashi on ", "rashi"], ["Ramban on ", "ramban"], ["Rabbeinu Bahya, ", "bachya"], ["Sforno on ", "sforno"], ["Kli Yakar on ", "kliyakar"], ["Ibn Ezra on ", "ibnezra"], ["Or HaChaim on ", "orhachaim"], ["Rashbam on ", "rashbam"], ["Malbim Beur Hamilot on ", "malbim"], ["Malbim on ", "malbim"], ["Gur Aryeh on ", "guraryeh"], ["Radak on ", "radak"], ["Abarbanel on Torah, ", "abarbanel"], ["Abarbanel on ", "abarbanel"], ["Chizkuni, ", "chizkuni"], ["Kitzur Baal HaTurim on ", "baalhaturim"], ["Metzudat David on ", "metzudatdavid"], ["Metzudat Zion on ", "metzudatzion"]];
const SEFER = { Genesis: "genesis", Exodus: "exodus", Leviticus: "leviticus", Numbers: "numbers", Deuteronomy: "deuteronomy", Bereishit: "genesis", Bereshit: "genesis", Shemot: "exodus", Vayikra: "leviticus", Bamidbar: "numbers", Devarim: "deuteronomy" };
for (const s in I.books) SEFER[s.split("-").map((w) => (/^(?:i|ii)$/.test(w) ? w.toUpperCase() : w === "of" ? w : w[0].toUpperCase() + w.slice(1))).join(" ")] = s;
const MAS = {}; for (const m in IDX.m) { MAS[IDX.m[m].en] = m; MAS[m.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ")] = m; }
const linked = new Map();
async function readLinks() {
  const fl = fs.existsSync(LINKS) ? fs.readdirSync(LINKS).filter((f) => /^links\d+\.csv$/.test(f)) : []; let n = 0;
  for (const f of fl) for await (const line of readline.createInterface({ input: fs.createReadStream(`${LINKS}/${f}`) })) {
    const r = [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, "")); if (r.length < 7) continue;
    let [a, b, , ta, tb] = r; if (MAS[ta]) [a, b, ta, tb] = [b, a, tb, ta]; const m = MAS[tb], d = m && /^ (\d+[ab])/.exec(b.slice(tb.length)); if (!d || MAS[ta]) continue;
    if (SEFER[ta]) { const p = /^ (\d+):(\d+)/.exec(a.slice(ta.length)); if (p) { const k = `${SEFER[ta]}:${p[1]}:${p[2]}`; if (!quoted.has(k)) quoted.set(k, []); quoted.get(k).push([m, num(d[1]), -1]); } continue; }
    const c = NAMES.find((x) => ta.startsWith(x[0])), s = c && SEFER[ta.slice(c[0].length).split(",")[0]], p = s && /(\d+):(\d+)(?::(\d+))?(?:-\d+)?$/.exec(a); if (!p) continue;
    const k = `${c[1]}|${s}:${p[1]}:${p[2]}`; if (!linked.has(k)) linked.set(k, []); linked.get(k).push([m, num(d[1]), p[3] ? +p[3] : 0]); n++;
  }
  console.log(fl.length, "files of links,", n, "of these meforshim's");
}

/* ── weighing ── */
const SAID = /(?:רבותינו|רז["״]ל|חז["״]ל|ז["״]ל|חכמים|אמרו|דרשו|שדרשו|ששנינו|שנינו|תניא|תנן|תנו רבנן|ת["״]ר|גמרא|בגמ['׳]|מסכת|פרק|איתא|כדאיתא|אמרינן|דאמרינן|כדאמרינן|דרשת|מדרש|אגדה|הגדה|ברייתא|תלמוד)/;
const OTHER = /(?:ב["״]ר|בראשית רבה|שמו["״]ר|שמות רבה|ויק["״]ר|ויקרא רבה|במ["״]ר|במדבר רבה|דברים רבה|מדרש|תנחומא|תנח['׳]|מכילתא|ספרי|ספרא|תורת כהנים|ת["״]כ|פסיקתא|ירושלמי|תוספתא|ילקוט|פרקי דר|פדר["״]א|פרקי ר|אבות|סדר עולם|זוהר|איכה רבה|איכ["״]ר)/;
const heName = (w) => A.GEM_HE[w.replace(/["״]/g, "").replace(/\s+/g, " ")] || null;
const NAMED = new RegExp(`(?:^|[^א-ת])[ובדכמלשה]{0,3}(${A.GEM_NAMES})(?![א-ת"״])`, "g");
const MISH = new RegExp(`(${A.GEM_NAMES}|מידות|מדות|אבות|כלים|אהלות|נגעים|פרה|טהרות|מקוואות|מקואות|ביכורים|בכורים|שקלים|תרומות|מעשרות|מעשר שני|חלה|ערלה|פאה|דמאי|כלאים|שביעית|עדיות|קינים|ידים|ידיים|זבים|טבול יום|עוקצים|מכשירין)\\s*,?\\s*(?:פרק\\s+|פ["״])?[א-ת"״'׳]{1,4}\\s*[,:]\\s*[א-ת"״'׳]{1,3}`);
const TITLE = /^[ובדכלמשה]{0,2}(?:רבי|ר|רב|רבן|רבנו|רבינו|מר|אבא)$/, SON = /^(?:בן|בר|ברבי|ברב|בריה|בת|דרב)$/, PERSON = /^[ובדכלמש]{0,2}(?:הלל|שמאי|רבא|אביי|רבינא|שמואל|רבנן|חכמים|עקיבא|מאיר|יהודה|יוסי|שמעון|אליעזר|אלעזר|יהושע|ישמעאל|גמליאל|יוחנן|נתן|נחמיה|טרפון)$/;
const PQ = {}, pqOf = (x) => { const y = PQ[x.slug] || (PQ[x.slug] = fs.existsSync(`${D}/pq/${x.slug}.json`) ? read(`${D}/pq/${x.slug}.json`) : {}); return (y[x.cid] || {})[`${x.c}:${x.v}:${x.i}`] || []; };
function weigh(x) {
  const W = x.W; if (W.length < 4) return []; const pq = pqOf(x), t = K.plain(x.h), map = []; for (let i = 0; i < t.length; i++) if (isL(t[i])) map.push(i);
  const br = [...t.matchAll(/[(\[]([^()\[\]]{1,200})[)\]]/g)].map((m) => [m.index, m.index + m[0].length, m[1]]);
  for (let k = 0; k + 2 < W.length; k++) if (TN.has(W[k].g + " " + W[k + 1].g + " " + W[k + 2].g)) W[k].q = W[k + 1].q = W[k + 2].q = true;
  W.forEach((w, k) => {
    if (pq.some((q) => w.a >= q[0] && w.b <= q[1])) w.q = true; const ch = map[w.a]; w.x = br.some((b) => ch >= b[0] && ch < b[1]);
    const p = k ? W[k - 1] : {}; if (TITLE.test(p.w || "") || SON.test(w.w) || (SON.test(p.w || "") && k > 1 && W[k - 2].nm) || PERSON.test(w.w)) w.nm = true;
  });
  const R = runs(W); if (!R.length) return [];
  const refs = A.gemMef(t, pasukim(t)), names = []; NAMED.lastIndex = 0; for (let m; (m = NAMED.exec(t)); ) { const k = heName(m[1]); if (k) names.push([m.index, k]); }
  const hi = linked.get(`${x.cid}|${x.slug}:${x.c}:${x.v}`) || [], here = quoted.get(`${x.slug}:${x.c}:${x.v}`) || [], out = [];
  for (const r of R) {
    let info = 0, own = 0, tell = 0, prev = null, la = -1;
    for (let k = r.i0; k < r.i1; k++) {
      const p = r.P.get(k), w = W[k]; if (p === undefined) { prev = null; continue; } if (w.q || GQ[p]) { prev = w.g; continue; }
      const e = same(w, p); if (!e) { prev = null; continue; } if (!w.nm) { if (w.a !== la) { own += e; if (e === 1 && w.w.length > 2 && !w.ab && -Math.log(c1[w.g] / T) > 7.6) tell++; } info += e * inf(prev, w.g); } la = w.a; prev = w.g;
    }
    if (own < 2.5 || info < 11) continue;
    const a = AM[GM[r.p0]], z = AM[GM[r.p1 - 1]], c0 = map[W[r.i0].a], ce = map[W[r.i1 - 1].b - 1] + 1, on = (d) => d === a.n || d === z.n, by = (d) => Math.min(Math.abs(d - a.n), Math.abs(d - z.n));
    const ref = refs.some((y) => y.m === a.m && by(num(y.d)) <= 1), near = !ref && refs.some((y) => y.m === a.m && by(num(y.d)) <= 3), name = names.some((y) => y[1] === a.m && y[0] > c0 - 170 && y[0] < ce + 70);
    let link = 0; for (const [m, d, i] of hi) if (m === a.m) link = Math.max(link, on(d) ? (i === x.i + 1 ? 20 : 14) : by(d) === 1 ? 7 : 0);
    let pas = 0; for (const [m, d, p] of here) if (m === a.m) pas = Math.max(pas, on(d) ? (p >= 0 && Math.abs(p - GA[r.p0]) < 900 ? 8 : 6) : by(d) === 1 ? 3 : 0);
    // the source written right beside the words: this daf, another, a mishnah, another sefer
    const nb = br.filter((b) => b[0] >= ce - 1 && b[0] - ce < 45), adj = [nb[0], nb[1] && nb[1][0] - nb[0][1] < 14 ? nb[1] : null, br.filter((b) => b[1] <= c0 + 1 && c0 - b[1] < 12).pop()].filter(Boolean); let cite = "";
    for (const b of adj) { const g = refs.filter((y) => y.a < b[1] && b[0] < y.b); if (g.some((y) => y.m === a.m && by(num(y.d)) <= 1)) { cite = "same"; break; } if (cite) continue; if (g.length) cite = "daf"; else if (OTHER.test(b[2])) cite = "other"; else { const q = MISH.exec(b[2]); if (q) cite = heName(q[1]) === a.m ? "perek" : "mishnah"; } }
    let s = info + (ref ? 25 : near ? 8 : 0) + (name ? 12 : 0) + link + pas + (SAID.test(t.slice(Math.max(0, c0 - 70), Math.min(ce, c0 + 25))) ? 4 : 0) + (cite === "same" ? 15 : cite === "perek" ? 8 : 0);
    const den = r.P.size / (r.i1 - r.i0), skew = Math.abs(r.p1 - r.p0 - (r.i1 - r.i0)); if (den < 0.75) s -= (0.75 - den) * 40; if (skew > 3) s -= (skew - 3) * 1.5;
    out.push({ i0: W[r.i0].a, i1: W[r.i1 - 1].b, m: a.m, d: a.d, n: a.n, n1: z.n, w0: GA[r.p0], w1: z === a ? GB[r.p1 - 1] : a.L, own, info, tell, ref, name, link, cite, s });
  }
  return out;
}
// for each stretch of the comment's words, the likeliest place
function choose(R) {
  for (const r of R) { const l = R.filter((o) => o !== r && Math.min(o.i1, r.i1) - Math.max(o.i0, r.i0) > (r.i1 - r.i0) * 0.8 && o.info > r.info * 0.85), many = 1 + new Set(l.map((o) => o.m + o.d)).size; r.sure = r.s - (many > 2 && !r.ref && r.link < 14 && !r.name ? Math.min(16, (many - 2) * 3) : 0); }
  const out = [];
  for (const r of R.sort((x, y) => y.sure - x.sure || x.n - y.n)) {
    if (r.sure < 33) break; const told = r.ref || r.link >= 14 || r.cite === "same" || r.cite === "perek";
    if (!told && ((r.sure < 38 && r.tell < 2) || (r.tell < 1 && r.sure < 50))) continue;
    if (out.some((o) => r.i0 < o.i1 && o.i0 < r.i1) || (r.own < 4 && !(r.ref || r.link >= 14 || r.cite === "same")) || (r.info < 15 && !r.ref && r.cite !== "same")) continue;
    if (!r.ref && (r.cite === "daf" || r.cite === "mishnah" || (r.cite === "other" && !(r.link >= 14 && r.sure > 50) && r.sure < 80))) continue;
    out.push(r);
  }
  out.sort((x, y) => x.i0 - y.i0);
  // (one passage, told with words of the mefaresh's own between: one quotation)
  for (let k = 0; k + 1 < out.length; k++) { const x = out[k], y = out[k + 1]; if (x.m !== y.m || y.i0 - x.i1 > 160 || y.n < x.n || y.n - x.n1 > 1 || (y.n === x.n && (y.w0 < x.w0 || y.w0 - x.w1 > 900))) continue; x.i1 = y.i1; if (y.n === x.n) x.w1 = Math.max(x.w1, y.w1); else x.w1 = AM.find((a) => a.m === x.m && a.n === x.n).L; x.n1 = y.n1; x.ref = x.ref || y.ref; out.splice(k + 1, 1); k--; }
  return out;
}

(async () => {
  await readLinks(); const OUT = {}, tally = {};
  for (const x of CM) {
    if (!x.h) continue; const l = choose(weigh(x)); if (!l.length) continue;
    ((OUT[x.slug] = OUT[x.slug] || {})[x.cid] = OUT[x.slug][x.cid] || {})[`${x.c}:${x.v}:${x.i}`] = [(K.plain(x.h).match(/[א-ת]/g) || []).length].concat(l.map((r) => [r.i0, r.i1, r.m, r.d, r.w0, r.w1].concat(r.ref ? [1] : [])));
    const t = (tally[x.cid] = tally[x.cid] || [0, 0]); for (const r of l) t[r.ref ? 1 : 0]++;
  }
  fs.mkdirSync(D + "/gq", { recursive: true }); let size = 0;
  for (const s of new Set(CM.map((x) => x.slug))) {
    const f = `${D}/gq/${s}.json`, old = process.argv[2] && fs.existsSync(f) ? read(f) : {}, o = Object.assign(old, OUT[s] || {}); if (process.argv[2]) for (const c of only) if (!(OUT[s] || {})[c]) delete o[c];
    if (Object.keys(o).length) { fs.writeFileSync(f, JSON.stringify(o)); size += fs.statSync(f).size; } else if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  for (const c in tally) console.log(c.padEnd(14), String(tally[c][0]).padStart(6), "with no daf named,", String(tally[c][1]).padStart(5), "on a daf it names");
  console.log(Object.values(tally).reduce((n, x) => n + x[0] + x[1], 0), "quotations,", (size / 1e6).toFixed(1), "MB");
})();
