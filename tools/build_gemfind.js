/* data/gemara/find/<xxx>.bin — where in Shas words are from (Dec 2026): every run of three words of the Gemara, Rashi and
   Tosfos (two in three of them, chosen so that any four words that are there share one), so that the Hebrew a dvar Torah
   quotes without saying where it's from is found, as a pasuk's words are.
   512 files by the first nine bits of the run's hash; in each, five bytes an entry: the next sixteen bits, and the place —
   amud (13 bits, counted through index.json's masechtot), lane (2: Gemara, Rashi, Tosfos), piece or comment (7).
   The words are read as gemara.js reads them (wordsOf, skel, SHORT: the same code). Run after build_gemara.py:
   node tools/build_gemfind.js */
const fs = require("fs"), path = require("path");
const OUT = path.join(__dirname, "../data/gemara"), IDX = JSON.parse(fs.readFileSync(OUT + "/index.json")), src = fs.readFileSync(path.join(__dirname, "../gemara.js"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in gemara.js: " + a); return src.slice(i, j); };
const isL = (c) => c >= "\u05d0" && c <= "\u05ea";
const { runsOf } = new Function("isL", cut("    const MARKS = /", "    const SYN = {") + cut("    /* ── three words at a time", "    // the places of three words") + "\nreturn { runsOf };")(isL);
const num = (d) => (parseInt(d, 10) - 1) * 2 + (/b$/.test(d) ? 1 : 0), amud = (n) => `${(n >> 1) + 1}${n & 1 ? "b" : "a"}`;
const SH = Array.from({ length: 512 }, () => []); let A = 0, all = 0, kept = 0;
const add = (t, lane, i) => { const r = runsOf(t); all += r.all; for (const h of r.pick) { SH[h >>> 23].push([(h >>> 7) & 0xffff, (A << 9) | (lane << 7) | Math.min(i, 127)]); kept++; } };
for (const m of IDX.sedarim.flatMap((x) => x.m)) {
  const M = IDX.m[m], a = num(M.from), z = num(M.to); let file = null, no = -1;
  for (let n = a; n <= z; n++, A++) {
    const k = Math.floor((n - a) / IDX.per); if (k !== no) { file = JSON.parse(fs.readFileSync(`${OUT}/${m}/${k}.json`)); no = k; }
    const d = file[amud(n)]; if (!d) continue;
    // (a sentence can run on from one piece of Gemara to the next)
    d.g.forEach((h, i) => add(h + " " + String(d.g[i + 1] || "").replace(/<[^>]*>/g, "").split(/\s+/).slice(0, 3).join(" "), 0, i));
    d.r.forEach((x, i) => add((x[1] || "") + " " + (x[2] || ""), 1, i)); d.t.forEach((x, i) => add((x[1] || "") + " " + (x[2] || ""), 2, i));
  }
}
fs.rmSync(OUT + "/find", { recursive: true, force: true }); fs.mkdirSync(OUT + "/find"); let size = 0;
SH.forEach((l, s) => {
  const seen = new Set(), u = l.filter(([k, p]) => { const x = k * 4194304 + p; return !seen.has(x) && seen.add(x); }).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  // (three words that are in more than fifty places tell nothing)
  const n = new Map(); u.forEach(([k]) => n.set(k, (n.get(k) || 0) + 1)); for (let i = u.length - 1; i >= 0; i--) if (n.get(u[i][0]) > 50) u.splice(i, 1);
  const b = Buffer.alloc(u.length * 5);
  u.forEach(([k, p], i) => { b.writeUInt16BE(k, i * 5); b.writeUIntBE(p, i * 5 + 2, 3); }); size += b.length; fs.writeFileSync(`${OUT}/find/${s.toString(16).padStart(3, "0")}.bin`, b);
});
console.log(A, "amudim,", all, "runs,", kept, "kept,", (size / 1e6).toFixed(1), "MB in 512 files");
