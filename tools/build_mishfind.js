/* data/mishnah/find.bin — where in the Mishnah words are from (Dec 2026): as data/gemara/find (build_gemfind.js), for the masechtot that
   have no Gemara — Avot, Zeraim but Berachot, Taharot but Niddah … — whose mishnayot aren't in its dapim. One file: every run of three words,
   seven bytes an entry, by the run's hash: the hash (4), and the place (3): page (counted through those masechtot, in order) and piece.
   Run after build_mishnah.py: node tools/build_mishfind.js */
const fs = require("fs"), path = require("path");
const OUT = path.join(__dirname, "../data/mishnah"), IDX = JSON.parse(fs.readFileSync(OUT + "/index.json")), GEM = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/gemara/index.json"))), src = fs.readFileSync(path.join(__dirname, "../gemara.js"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in gemara.js: " + a); return src.slice(i, j); };
const isL = (c) => c >= "\u05d0" && c <= "\u05ea";
const { runsOf } = new Function("isL", cut("    const MARKS = /", "    const SYN = {") + cut("    /* ── three words at a time", "    // the places of three words") + "\nreturn { runsOf };")(isL);
const num = (d) => (parseInt(d, 10) - 1) * 2 + (/b$/.test(d) ? 1 : 0), amud = (n) => `${(n >> 1) + 1}${n & 1 ? "b" : "a"}`;
const E = []; let A = 0; const ms = IDX.sedarim.flatMap((x) => x.m).filter((m) => !GEM.m[m]);
for (const m of ms) {
  const M = IDX.m[m], a = num(M.from), z = num(M.to); let file = null, no = -1;
  for (let n = a; n <= z; n++, A++) {
    const k = Math.floor((n - a) / IDX.per); if (k !== no) { file = JSON.parse(fs.readFileSync(`${OUT}/${m}/${k}.json`)); no = k; }
    const d = file[amud(n)]; if (!d) continue;
    d.g.forEach((h, i) => { for (const x of runsOf(h).H) E.push([x, A * 128 + Math.min(i, 127)]); });
  }
}
E.sort((x, y) => x[0] - y[0] || x[1] - y[1]); const u = E.filter((x, i) => !i || x[0] !== E[i - 1][0] || x[1] !== E[i - 1][1]);
const n = new Map(); u.forEach(([h]) => n.set(h, (n.get(h) || 0) + 1)); const l = u.filter(([h]) => n.get(h) <= 40);
const b = Buffer.alloc(l.length * 7); l.forEach(([h, p], i) => { b.writeUInt32BE(h, i * 7); b.writeUIntBE(p, i * 7 + 4, 3); }); fs.writeFileSync(OUT + "/find.bin", b);
console.log(ms.length, "masechtot,", A, "pages,", l.length, "runs,", (b.length / 1024).toFixed(0), "KB");
