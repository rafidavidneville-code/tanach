/* Gemara — the Bavli with Rashi and Tosfos, read and learnt the way Mercava does (the owner, 29 Dec 2026).

   The words are the site's (data/gemara, built by tools/build_gemara.py); every stage and every translation is yours:
   highlight words → Translation / stage → write it (the literal words in bold, the explanation in grey between them), or
   don't → tap the kind of stage. Each Rashi and each Tosfos is a stage by itself; tapping the Gemara does something only
   on an amud that has been divided.

   A stage: { id, m, ty, en, ps: [{ d, l, a, b }], t, u, fav }
     m    masechet · d amud ("2a") · l lane: "g" the Gemara, "r3" / "t0" a Rashi / Tosfos by its number on the amud
     a, b the letters it covers, counted in its lane (vowels, points and spaces don't count: nikud on or off is the same)
     en   your translation: <b>literal</b>, plain = explanation, <br>
     sf   1: no words of your own — Sefaria's translation, while that's on
     ps   more than one part when it runs over to the next amud
   Punctuation you changed is kept beside them: { id: "p:2a:g5", pu: 1, m, d, b, e } — b the piece of Gemara ("g5"), the
   Rashi ("r3") or the Tosfos ("t0") it is in, e what stands after its k-th letter, as you want it: { "12": "? " }.
   Kept in this browser (IndexedDB, a chunk for every ten amudim, as the text is) and, signed in, in your account
   (users/<uid>/tanach/z-gem-<masechet>_<n>), merged stage by stage. */
(() => {
  "use strict";
  window.TanachGemara = (A) => {
    const { $, $$, esc, settings, saveSettings, toast, plainGem, store, writeClipboard, htmlToText, confirmInline, PANE } = A;
    const beside = A.beside || ((e, ov) => e.target === ov);         // (a tap beside a box, that began there: closes it)
    const app = () => $("#app");
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    /* ───────── the text ───────── */
    let IDX = null, idxP = null;
    const files = new Map();
    const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status + " " + u); return r.json(); });
    /* the Mishnah, all of it, is in the same shape (tools/build_mishnah.py; the owner, 30 Dec 2026: "all of Shas Mishnayot … exactly how
       it is shas Gemara sets, with Rambam on the inside and Rav meshanetz on the outside … a mishna mode which does this for mishnayot
       that even have Gemara on"): a masechet of it is "mishnah-peah", its lanes the Mishnah, the Rambam (r) and the Rash MiShantz —
       or, where he didn't write, the Bartenura (t); its pages, a few mishnayot of a perek each, are 2a, 2b … inside, and shown and
       addressed by perek and mishnah (#mishnah-peah-2-3) */
    /* …and the Tosefta too (tools/build_tosefta.py; the owner, 30 Dec 2026: "Do you have all of the Toseftas added as well?"): a masechet of it
       is "tosefta-peah", a page a perek, addressed by perek and halacha (#tosefta-peah-2-3), with nothing beside it; its English is Sefaria's volunteers', on over half of it, and on Berakhot Eliyahu Gurevich's */
    /* …and the Yerushalmi (tools/build_yerushalmi.py; the owner, 30 Dec 2026: "then add Yerushalmi with ordinary commentators inside outside all with English
       if possible"): a masechet of it is "yerushalmi-peah", its amudim those of the Vilna edition; on the inside Korban HaEdah and after it Sheyarei Korban, on the
       outside Penei Moshe and after it Mareh HaPanim — where there's no Korban HaEdah, Penei Moshe inside and Mareh HaPanim outside. It goes by the daf as the Gemara
       does (#yerushalmi-peah-1a), and is quoted by its perek and halacha, which open it too (#yerushalmi-peah-1-2). Its English, and the notes in it, H. W. Guggenheimer's */
    const TO = (m) => /^tosefta-/.test(m || ""), MI = (m) => /^mishnah-/.test(m || "") || TO(m), YE = (m) => /^yerushalmi-/.test(m || ""), dirOf = (m) => (MI(m) ? `data/${m.slice(0, 7)}/${m.slice(8)}` : YE(m) ? "data/yerushalmi/" + m.slice(11) : "data/gemara/" + m);
    const index = () => (IDX ? Promise.resolve(IDX) : idxP || (idxP = Promise.all([getJSON("data/gemara/index.json"), ...["mishnah", "tosefta", "yerushalmi"].map((k) => getJSON(`data/${k}/index.json`).catch(() => null))]).then(([d, mi, to, ye]) => {
      const add = (x, k0) => { for (const k in x.m) d.m[k0 + k] = Object.assign(x.m[k], { mi: k }); return x.sedarim.map((s) => Object.assign({}, s, { m: s.m.map((k) => k0 + k) })); };
      if (mi) d.mish = add(mi, "mishnah-"); if (to) { d.tos = add(to, "tosefta-"); d.of = to.of || {}; } if (ye) d.yer = add(ye, "yerushalmi-");
      return (IDX = d);
    }).catch((e) => { idxP = null; throw e; })));
    const M = (m) => IDX.m[m];
    const num = (d) => (parseInt(d, 10) - 1) * 2 + (/b$/.test(d) ? 1 : 0);
    const amud = (n) => `${(n >> 1) + 1}${n & 1 ? "b" : "a"}`;
    const has = (m, n) => !!M(m) && n >= num(M(m).from) && n <= num(M(m).to);
    const fileNo = (m, d) => Math.floor((num(d) - num(M(m).from)) / IDX.per);
    const chunkKey = (m, d) => `${m}_${fileNo(m, d)}`;
    async function amudData(m, d, of = m) {
      const u = `${dirOf(m)}/${fileNo(of, d)}.json`;
      if (!files.has(u)) {
        // (its long dashes short ones — the owner, 30 Dec 2026: "dashes are way to long shorten")
        files.set(u, getJSON(u).then((x) => { if (!/\/en\//.test(u)) for (const y of Object.values(x)) if (y && y.g) { y.g = y.g.map((h) => (h ? h.replace(/\s*—\s*/g, " – ") : h)); if (YE(of)) y.ye = 1; } return x; }).catch((e) => { files.delete(u); throw e; }));
        for (const k of files.keys()) { if (files.size <= 12) break; if (k !== u) files.delete(k); }
      }
      return (await files.get(u))[d];
    }
    /* Sefaria's own division, with its translation (William Davidson — Koren Steinsaltz): a piece of the Gemara and its
       English, <b>what the words say</b> and the explanation between. Loaded only when it's turned on (the owner, 29 Dec
       2026: "Add toggleable sefaria staging with translation, the bold should be in the literal translation part and the
       regular should be included in the explanation tab") */
    /* (the owner, 29 Dec 2026: "the bold should be in the literal and all of it bold and unbold should be in the explanation ;
       everything should be the same font/ colour as if the user typed it himself": its words in italics — transliterated
       ones, which came out lighter and in another font — are as the words around them) */
    const enData = (m, d) => (TO(m) && !M(m).tr ? Promise.resolve([]) : amudData(m + "/en", d, m)).then((l) => (l || []).map((x) => (x ? x.replace(/<\/?(?:i|em)>/g, "") : x)));
    /* the English of a Rashi and a Tosfos, where there is one (tools/build_cen.py; the owner, 30 Dec 2026: "If you can find a Rashi and
       Tosfos translation on safaria") → { t0: [whose, its html], r3: …} of an amud. In it, beside <b> and <i>: <q data-w="a-b"> the Hebrew
       each bit of it is of, with its letters in the comment; <sup title="…"> a note; <aside><h5>Overview</h5>… what R. Piekarski says before
       and after the Tosfos itself; <cite> his "Tosfos asks:"; <dfn> the dibbur hamatchil where bold isn't what the words say */
    const cenData = async (m, d) => { const l = M(m) && M(m).cen; return (l && l.includes(fileNo(m, d)) && (await amudData(m + "/cen", d, m))) || {}; };
    const WHO = { p: "R. Ephraim Piekarski", b: "Jan Buckler", s: "Sefaria volunteers", v: "R. Shraga Silverstein", a: "R. Robert Alpert (Conservative)", k: "Kollel Iyun Hadaf" };      // (v, a: the Bartenura — tools/build_cenm.py)
    // (the Kollel's Tosfos, put here with Rabbi Kornfeld's permission — tools/build_kollel.py: and who of them wrote it)
    const whose = (k, m) => (k === "k" && M(m) && M(m).kw ? `${M(m).kw.replace(/\bRabbi\b/g, "R.")}, ` : "") + (WHO[k] || "Sefaria");
    // only its words: for a copy, a sheet, writing your own
    const bareEn = (h) => (!h || !/<(?:aside|q|sup|cite)\b/.test(h) ? h || "" : h.replace(/<aside>[\s\S]*?<\/aside>/g, "<br>").replace(/<q\b[^>]*>[\s\S]*?<\/q>/g, " ").replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/g, "").replace(/<\/?cite>/g, "").replace(/\s*<br>(?:\s|<br>)*/g, "<br>").replace(/^(?:<br>|\s)+|(?:<br>|\s)+$/g, "").replace(/ {2,}/g, " "));
    const dfnB = (h) => String(h || "").replace(/<(\/?)dfn>/g, "<$1b>"), noB = (h) => !/<(?:b|strong)\b/i.test(h || "");
    // (to be written over: where nothing in it is bold, all of it is what the words say)
    const edEn = (h) => (h && noB(h) ? `<b>${h.replace(/<\/?dfn>/g, "")}</b>` : h || "");
    // the bits of it, each with the letters of the comment it is of → [{ a, b, he, en }]
    const bitsOf = (h) => { const out = []; for (const x of h.replace(/<aside>[\s\S]*?<\/aside>|<cite>[\s\S]*?<\/cite>/g, "").split(/(?=<q\b)/)) { const q = /^<q(?: data-w="(\d+)-(\d+)")?>([\s\S]*?)<\/q>([\s\S]*)$/.exec(x); if (q && q[1]) out.push({ a: +q[1], b: +q[2], he: q[3], en: bareEn(q[4]) }); else if (q && out.length) out[out.length - 1].en += " " + bareEn(q[4]); } return out; };
    // the English of just the letters a–b of a comment
    async function cenPart(m, d, l, a, b) {
      const c = (await cenData(m, d).catch(() => ({})))[l], x = ((await amudData(m, d))[l[0]] || [])[+l.slice(1)]; if (!c || !x) return "";
      const he = commHTML(x).replace(/<[^>]*>/g, ""), n = (he.match(/[א-ת]/g) || []).length, all = bareEn(c[1]); if (b - a >= n * .85) return all;
      const on = bitsOf(c[1]).filter((u) => Math.min(u.b, b) - Math.max(u.a, a) > Math.min(u.b - u.a, b - a) * .3); if (on.length) return on.map((u) => u.en).join(" ");
      if (c[0] === "b") return all;                                       // (his goes far round what the words say: no telling which of it is of these)
      try { return (await A.enOfPart(he, all, a, b)) || ""; } catch { return ""; }
    }
    /* the pesukim the Gemara quotes on an amud, by its letters (tools/build_gempq.py) → [{ a, b, s, c, v, v2 }] — a masechet's
       are loaded once; not there, the daf is as it is without them */
    const PQ = new Map();
    const pqOf = async (m, d) => { if (!PQ.has(m)) PQ.set(m, getJSON(`${dirOf(m)}/pq.json`).catch(() => { PQ.delete(m); return {}; })); const x = (await PQ.get(m))[d] || {}; return Object.entries(x).flatMap(([s, l]) => l.map(([a, n, c, v, v2]) => ({ a, b: a + n, s, c, v, v2 }))).sort((p, q) => p.a - q.a); };
    // the letters each piece covers, one after another: [[a, b], …]
    const segsOf = (data) => { let n = 0; return data.g.map((h) => { const a = n; for (const c of String(h).replace(/<[^>]*>/g, "")) if (c >= "\u05d0" && c <= "\u05ea") n++; return [a, n]; }); };
    // a page of the Mishnah: [perek, its first mishnah, its last]; and the page a mishnah is on
    const pgOf = (m, d) => (M(m) && M(m).pg && M(m).pg[num(d) - num(M(m).from)]) || null, pgHe = ([p, a, b]) => `${plainGem(p)}:${plainGem(a)}${b > a ? "–" + plainGem(b) : ""}`, pgEn = ([p, a, b]) => `${p}:${a}${b > a ? "–" + b : ""}`;
    const pageAt = (m, p, v) => { const l = M(m).pg; let i = l.findIndex((x) => x[0] === p && v >= x[1] && v <= x[2]); if (i < 0) i = l.findIndex((x) => x[0] === p); return i < 0 ? null : amud(num(M(m).from) + i); };
    const dafHe = (d, m = cur && cur.m) => { const g = MI(m) && pgOf(m, d); return g ? (TO(m) ? "פרק " + plainGem(g[0]) : pgHe(g)) : `${plainGem(parseInt(d, 10))}${/b$/.test(d) ? ":" : "."}`; };
    const masHe = (m) => `${TO(m) ? "תוספתא " : YE(m) ? "ירושלמי " : M(m).g ? "משנה " : ""}${M(m).he}`;       // (a masechet that has Gemara too: which of the two it is)
    const nameHe = (m, d) => `${masHe(m)} ${dafHe(d, m)}`;
    const nameEn = (m, d) => (MI(m) ? `${TO(m) ? "Tosefta" : "Mishnah"} ${M(m).en} ${pgOf(m, d) ? (TO(m) ? pgOf(m, d)[0] : pgEn(pgOf(m, d))) : ""}` : `${YE(m) ? "Yerushalmi " : ""}${M(m).en} ${d}`);
    /* the perek and halacha of the Yerushalmi a piece is of — one that began on an amud before goes on until the next begins — → [perek, halacha]; פ״א ה״ב; and the amud a halacha begins on */
    const halAt = (m, d, data, i = 0) => { const n = num(d); let at = null; M(m).ha.forEach((l, p) => l.forEach((a, h) => { if (a && num(a) < n) at = [p + 1, h + 1]; })); for (const [k, p, h] of (data && data.hl) || []) if (k <= i || !at) at = [p, h]; return at || [1, 1]; };
    const gersh = (c, n) => { const t = c + plainGem(n); return t.slice(0, -1) + "״" + t.slice(-1); }, halHe = ([p, h]) => `${gersh("פ", p)} ${gersh("ה", h)}`;
    const halPage = (m, p, h) => { const l = M(m).ha[p - 1]; if (!l) return null; for (let k = Math.min(h, l.length); k > 0; k--) if (l[k - 1]) return l[k - 1]; return null; };
    /* the names in the bar at the foot; what's in .w is left out on a phone, where they ran over each other ("משנה ראש השנה ד:א–ז" between
       "ג:א–ח" and "ד:ח–ט"): the masechet of Mishnah is one by its page, and the arrows need only where the next page starts */
    const footNm = (d, m) => { const g = MI(m) && pgOf(m, d); return !g ? dafHe(d, m) : TO(m) ? `<span class="w">פרק </span>${plainGem(g[0])}` : pgHe([g[0], g[1], 0]) + (g[2] > g[1] ? `<span class="w">–${plainGem(g[2])}</span>` : ""); };
    const labelMe = (d, m) => `<span class="he"><span class="ms">${esc(masHe(m))}</span><span>${TO(m) && pgOf(m, d) ? footNm(d, m) : dafHe(d, m)}</span></span>`;      // (in the top bar: a long name is cut, never the place)
    const footMe = (d, m) => { const k = TO(m) ? "תוספתא " : YE(m) ? "ירושלמי " : MI(m) && M(m).g ? "משנה " : "", g = MI(m) && pgOf(m, d); return `<span class="gn-ms">${k ? `<span class="w">${k}</span>` : ""}${esc(M(m).he)}</span><span>${TO(m) && g ? footNm(d, m) : dafHe(d, m)}</span>`; };
    const hash = (m, d, v) => { const g = MI(m) && pgOf(m, d); return g ? `#${m}-${g[0]}-${v || g[1]}` : YE(m) ? `#${m}-${d}` : `#gemara-${m}-${d}`; };
    const mishHash = ([m, p, v]) => `#${m}-${p}-${v}`;
    // which mishnah a piece of the page is of; and those that letters a–b of it are of → [perek, first, last]
    const mnAt = (data, seg) => { let v = null; for (const [s, n] of data.mn || []) if (s <= seg) v = n; return v; };
    const mnOf = (m, d, data, a, b) => { const g = pgOf(m, d); if (!g || !data) return g; const S = segsOf(data), on = S.map((x, i) => i).filter((i) => S[i][0] < b && a < S[i][1]); return on.length ? [g[0], mnAt(data, on[0]), mnAt(data, on[on.length - 1])] : g; };
    /* which of the three the menus are on, each device its own: "g" the Gemara, with the Mishnah of what has none; "m" the Mishnah; "t" the
       Tosefta. And a masechet in another of them, when it's there (the three Toseftas of Kelim are the Mishnah's one) */
    const kindOf = (m) => (TO(m) ? "t" : YE(m) ? "y" : MI(m) ? "m" : "g"), mode = () => (dev.mi === "t" && IDX.tos ? "t" : dev.mi === "y" && IDX.yer ? "y" : dev.mi && dev.mi !== "y" && IDX.mish ? "m" : "g"), setMode = (k) => setDev("mi", k === "t" || k === "y" ? k : k === "m");
    const inKind = (m, k) => { const b = m.replace(/^(?:mishnah|tosefta|yerushalmi)-/, "").replace(/^kelim-.*/, "kelim"), x = k === "g" ? b : k === "m" ? "mishnah-" + b : k === "y" ? "yerushalmi-" + b : "tosefta-" + (b === "kelim" ? "kelim-kamma" : b); return IDX.m[x] ? x : null; };
    const KINDS = [["g", "תלמוד", "Talmud"], ["m", "משנה", "Mishnah"], ["t", "תוספתא", "Tosefta"], ["y", "ירושלמי", "Yerushalmi"]], kinds = (m) => KINDS.filter(([k]) => (k === "g" || (k === "m" ? IDX.mish : k === "y" ? IDX.yer : IDX.tos)) && (!m || inKind(m, k)));
    const sedAll = (k = mode()) => (k === "t" ? IDX.tos : k === "y" ? IDX.yer : IDX.mish ? IDX.mish.map((s) => Object.assign({}, s, { m: s.m.map((x) => (M(x).g && k === "g" ? x.slice(8) : x)) })) : IDX.sedarim), odd = (m) => MI(m) && mode() === "g";
    const miSeg = (m) => { const l = kinds(m), on = m ? kindOf(m) : mode(); return l.length > 1 ? `<span class="gv-seg gem-mi" role="group" aria-label="${l.map((x) => x[2]).join(" or ")}">${l.map(([k, h]) => `<button type="button" data-mi="${k}" class="${on === k ? "on" : ""}" aria-pressed="${on === k}">${h}</button>`).join("")}</span>` : ""; };
    const ORD = "ראשון|שני|שלישי|רביעי|חמישי|ששי|שביעי|שמיני|תשיעי|עשירי|אחד עשר|שנים עשר|שלשה עשר|ארבעה עשר|חמשה עשר|ששה עשר|שבעה עשר|שמונה עשר|תשעה עשר|עשרים|עשרים ואחד|עשרים ושנים|עשרים ושלשה|עשרים וארבעה|עשרים וחמשה|עשרים וששה|עשרים ושבעה|עשרים ושמונה|עשרים ותשעה|שלשים".split("|");
    // the perek an amud opens in (one that begins further down it is the next)
    const perekOf = (m, d) => { const n = num(d); let p = M(m).per[0]; for (const x of M(m).per) if (num(x[3]) < n || (num(x[3]) === n && x[5] === 0)) p = x; return p; };

    /* ───────── what is yours: settings ───────── */
    const DEF = { nikud: true, punct: true, en: true, expl: true, lines: true, colors: true, rashi: true, link: true };
    const G = () => (settings.gem && typeof settings.gem === "object" ? settings.gem : (settings.gem = {}));
    const opt = (k) => (G()[k] === undefined ? DEF[k] : G()[k]);
    const setOpt = (k, v) => { settings.gem = Object.assign({}, G(), { [k]: v }); saveSettings(); };
    // punctuation: all of it, only what you put in yourself, or none
    const pMode = () => { const v = opt("punct"); return v === true ? "all" : v === "mine" ? "mine" : "none"; };
    // (the layout and the size are each device's own — and the split screen's; with nothing chosen, the daf where there's room for it)
    const DEVK = PANE ? "tanach:gemdev-pane" : "tanach:gemdev";
    const dev = (() => { try { return JSON.parse(localStorage.getItem(DEVK) || "{}"); } catch { return {}; } })();
    const setDev = (k, v) => { dev[k] = v; try { localStorage.setItem(DEVK, JSON.stringify(dev)); } catch {} };
    const viewOf = () => dev.view || (((app() && app().clientWidth) || innerWidth) < 600 ? "text" : "daf");
    const sizeOf = () => (viewOf() === "text" ? dev.size : dev.zoom) || 1;            // (of the letters in the text view, of the whole page in the other: pinch())
    const TYPES0 = [
      ["mishnah", "משנה", "Mishnah", "#7b2d26"], ["statement", "מימרא", "Statement", "#3f6f9f"], ["question", "שאלה", "Question", "#c06a1b"],
      ["answer", "תשובה", "Answer", "#3d7d5a"], ["challenge", "קושיא", "Challenge", "#b8383d"], ["resolution", "תירוץ", "Resolution", "#24808a"],
      ["proof", "ראיה", "Proof", "#7857a8"], ["rejection", "דחייה", "Rejection", "#94486f"], ["braisa", "ברייתא", "Braisa", "#8a7a22"],
      ["pasuk", "פסוק", "Pasuk", "#a5813b"], ["conclusion", "מסקנה", "Conclusion", "#4d6270"], ["story", "מעשה", "Story", "#66803a"],
    ].map(([id, he, en, c]) => ({ id, he, en, c }));
    const types = () => (Array.isArray(G().types) ? G().types : TYPES0);
    const typeOf = (id) => (id ? types().find((t) => t.id === id) || null : null);
    const setTypes = (l) => setOpt("types", l);
    const typeName = (t) => (t ? `<span class="he">${esc(t.he || t.en)}</span>${t.he && t.en ? `<small>${esc(t.en)}</small>` : ""}` : "");

    /* ───────── your stages: kept here ───────── */
    const CH = new Map();                                  // chunk → { items: {id: stage}, tomb: {id: t}, seen, dirty, who }
    let dbP = null;
    const openDB = () => dbP || (dbP = new Promise((res) => {
      try {
        const r = indexedDB.open("tanach-gemara", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("chunks");
        r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
      } catch { res(null); }
    }));
    const dbTx = async (mode, f, fall) => {
      const db = await openDB(); if (!db) return fall();
      return new Promise((res) => {
        try { const t = db.transaction("chunks", mode), q = f(t.objectStore("chunks")); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => res(fall()); } catch { res(fall()); }
      });
    };
    const LS = "tanach:gem:";
    const dbGet = (k) => dbTx("readonly", (s) => s.get(k), () => { try { return JSON.parse(localStorage.getItem(LS + k) || "null"); } catch { return null; } });
    const dbPut = (k, v) => dbTx("readwrite", (s) => s.put(v, k), () => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch {} });
    const dbKeys = () => dbTx("readonly", (s) => s.getAllKeys(), () => Object.keys(localStorage).filter((k) => k.startsWith(LS)).map((k) => k.slice(LS.length))).then((l) => l || []);
    async function chunk(k) {
      if (CH.has(k)) return CH.get(k);
      const v = (await dbGet(k)) || {}; if (CH.has(k)) return CH.get(k);
      const c = { items: v.items || {}, tomb: v.tomb || {}, seen: v.seen || "", dirty: !!v.dirty, who: v.who || "" };
      CH.set(k, c); return c;
    }
    const bc = (() => { try { return new BroadcastChannel("tanach-gemara"); } catch { return null; } })();
    if (bc) bc.onmessage = async (e) => { const k = e.data && e.data.k; if (!k) return; CH.delete(k); if (cur && cur.keys.includes(k)) { await loadStages(); paint(); } };
    async function keep(k, quiet) { const c = CH.get(k); if (!c) return; await dbPut(k, { items: c.items, tomb: c.tomb, seen: c.seen, dirty: c.dirty, who: c.who }); if (bc) bc.postMessage({ k }); if (!quiet) pushSoon(); }
    const homeOf = (st) => chunkKey(st.m, st.pu ? st.d : st.ps[0].d);
    // put in / taken out: [stage, …] and ids gone; `u` set, so that the newest copy wins between devices
    async function write(puts, dels = []) {
      const ks = new Set(), now = Date.now();
      for (const st of dels) { const k = homeOf(st), c = await chunk(k); delete c.items[st.id]; c.tomb[st.id] = now; c.dirty = true; ks.add(k); }
      for (const st of puts) { const k = homeOf(st), c = await chunk(k); st.u = now; c.items[st.id] = st; delete c.tomb[st.id]; c.dirty = true; ks.add(k); }
      for (const k of ks) await keep(k);
    }
    const newId = () => "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    async function allStages() { const out = []; for (const k of await dbKeys()) out.push(...Object.values((await chunk(k)).items).filter((x) => !x.pu)); return out; }

    /* ───────── and in your account ───────── */
    const C = A.cloud, DOC = (k) => `z-gem-${k}`;
    let pushT = 0, busy = false, told = false;
    const pushSoon = () => { if (PANE || !C.ready()) return; clearTimeout(pushT); pushT = setTimeout(() => sync(), 2500); };
    async function api(path, init = {}) {
      const r = await (C.fetch || fetch)(C.url() + path, Object.assign({}, init, { headers: Object.assign({ Authorization: `Bearer ${await C.token()}` }, init.body ? { "Content-Type": "application/json" } : {}) }));
      const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error((j.error && (j.error.status || j.error.message)) || r.status), { code: r.status, st: j.error && j.error.status });
      return j;
    }
    // the newer copy of each stage; a removal remembered
    function merge(c, rm) {
      let mine = false, theirs = false;
      for (const [id, t] of Object.entries(rm.tomb || {})) if (!(c.tomb[id] >= t)) { c.tomb[id] = t; theirs = true; }
      for (const id of Object.keys(c.tomb)) if (!((rm.tomb || {})[id] >= c.tomb[id])) mine = true;
      for (const [id, x] of Object.entries(rm.data || {})) { const y = c.items[id]; if (!y || (x.u || 0) > (y.u || 0)) { if ((c.tomb[id] || 0) < (x.u || 0)) { c.items[id] = x; theirs = true; } else mine = true; } }
      for (const [id, y] of Object.entries(c.items)) { if ((c.tomb[id] || 0) >= (y.u || 0)) { delete c.items[id]; theirs = true; continue; } const x = (rm.data || {})[id]; if (!x || (y.u || 0) > (x.u || 0)) mine = true; }
      return { mine, theirs };
    }
    async function pullOne(k) {
      const j = await api("/" + DOC(k)), c = await chunk(k); let rm = {}; try { rm = JSON.parse(j.fields.json.stringValue); } catch {}
      const r = merge(c, rm); c.seen = j.updateTime; c.dirty = r.mine; c.who = C.uid(); await keep(k, true); C.had(DOC(k), j.updateTime); return r.theirs;
    }
    async function pushOne(k) {
      const c = await chunk(k), body = JSON.stringify({ fields: { json: { stringValue: JSON.stringify({ data: c.items, tomb: c.tomb, t: Date.now() }) } } });
      const cond = c.seen ? `currentDocument.updateTime=${encodeURIComponent(c.seen)}` : "currentDocument.exists=false";
      c.dirty = false;
      try { const j = await api(`/${DOC(k)}?updateMask.fieldPaths=json&${cond}`, { method: "PATCH", body }); c.seen = j.updateTime; c.who = C.uid(); await keep(k, true); C.wrote(DOC(k), j.updateTime); }
      catch (e) { c.dirty = true; if (e.code === 409 || e.code === 400 || e.code === 404 || e.code === 412) return false; throw e; }   // (changed on another device meanwhile)
      return true;
    }
    /* which there are in the account, and the time of each. They are asked for by their names: the list of everything tells of every dvar Torah's copies too, and each document told of is
       counted (see "as little as possible", app.js) — it was asked for at every pause in writing. Should that not be answered, the list of everything */
    async function inAccount() {
      const out = [], on = (d) => { const n = d && d.name && decodeURIComponent(d.name.split("/").pop()); if (n && n.startsWith("z-gem-")) out.push([n, d.updateTime]); };
      try {
        const at = C.url().replace(/^.*?\/v1\//, ""), f = (op, n) => ({ fieldFilter: { field: { fieldPath: "__name__" }, op, value: { referenceValue: `${at}/${n}` } } });
        const r = await (C.fetch || fetch)(C.url().replace(/\/tanach$/, ":runQuery"), { method: "POST", headers: { Authorization: `Bearer ${await C.token()}`, "Content-Type": "application/json" }, body: JSON.stringify({ structuredQuery: { select: { fields: [{ fieldPath: "__name__" }] }, from: [{ collectionId: "tanach" }], where: { compositeFilter: { op: "AND", filters: [f("GREATER_THAN_OR_EQUAL", "z-gem-"), f("LESS_THAN", "z-gem.")] } } } }) });
        const j = await r.json(); if (r.ok && Array.isArray(j) && j.every((x) => !x.document || x.document.updateTime)) { j.forEach((x) => on(x.document)); return out; }
      } catch (e) { if (e instanceof TypeError) throw e; }
      let tok = ""; do { const j = await api(`?pageSize=300&mask.fieldPaths=v${tok ? `&pageToken=${encodeURIComponent(tok)}` : ""}`).catch((e) => { if (e.code === 404) return {}; throw e; }); (j.documents || []).forEach(on); tok = j.nextPageToken || ""; } while (tok);
      return out;
    }
    async function sync() {
      if (PANE || busy || !C.ready()) return; busy = true;
      let brought = false;
      try {
        let L = C.lately(); if (!L) { L = await inAccount(); C.listed(L); } const remote = {}; for (const [n, u] of L) remote[n.slice(6)] = u;
        const local = await dbKeys(), who = C.uid();
        for (const k of local) { const c = await chunk(k); if (c.who && c.who !== who) { c.seen = ""; c.dirty = true; c.who = who; } }
        for (const k of Object.keys(remote)) { const c = await chunk(k); if (C.later(remote[k], c.seen)) brought = (await pullOne(k)) || brought; }
        for (const k of new Set([...local, ...CH.keys()])) { const c = await chunk(k); if (!c.dirty || (!Object.keys(c.items).length && !Object.keys(c.tomb).length)) continue; if (!(await pushOne(k))) { await pullOne(k).catch(() => { c.seen = ""; }); await pushOne(k); } }
      } catch (e) { console.warn("gemara sync", e.message); if (/PERMISSION_DENIED/.test(e.st || e.message) && !told) { told = true; toast("Your stages are kept on this device — your account didn’t take them"); } }
      busy = false;
      if (brought && cur) { if (A.still) await A.still(); if (!cur) return; await loadStages(); paint(); }     // (not under your finger)
    }

    /* ───────── the Gemara page: sedarim, masechtot ───────── */
    // its name: נגעים יב:ג–ד; over a perek's end, יב:ז–יג:א; over a masechet's, both by name
    const mishSpan = ([[m, p, v], [m2, p2, v2]]) => [["he", plainGem], ["en", String]].map(([l, g]) => `${M(m)[l]} ${g(p)}:${g(v)}${m2 !== m ? ` · ${M(m2)[l]} ${g(p2)}:${g(v2)}` : `–${p2 !== p ? g(p2) + ":" : ""}${g(v2)}`}`);
    /* a schedule of your own in the Talmud, by dapim or amudim, and in the Mishnah and the Tosefta, by mishnayot, halachos or perakim (app.js,
       "learning every day") */
    const YT = {};
    function yomiText(k) {
      if (YT[k]) return YT[k]; const mi = k === "mish" || k === "tos", to = k === "tos", ye = k === "yer", sed = to ? IDX.tos : ye ? IDX.yer : mi ? IDX.mish : IDX.sedarim; if (!sed) return null;
      const L = sed.flatMap((x) => x.m), C = {};
      // (each masechet's places in a unit, and how many come before it)
      const cells = { daf: (m) => { const a = num(M(m).from) >> 1, z = num(M(m).to) >> 1; return Array.from({ length: z - a + 1 }, (_, i) => ({ m, n: Math.max((a + i) * 2, num(M(m).from)) })); }, am: (m) => { const a = num(M(m).from), z = num(M(m).to); return Array.from({ length: z - a + 1 }, (_, i) => ({ m, n: a + i })); },
        mn: (m) => M(m).pg.flatMap(([p, a, b]) => Array.from({ length: b - a + 1 }, (_, i) => ({ m, p, v: a + i }))), pk: (m) => [...new Set(M(m).pg.map((x) => x[0]))].map((p) => ({ m, p, v: 1 })) };
      const all = (u) => C[u] || (C[u] = (() => { const l = [], at = {}; for (const m of L) { at[m] = l.length; l.push(...cells[u](m)); } l.at0 = at; return l; })());
      const units = mi ? [{ id: "mn", he: to ? "הלכות" : "משניות", n: 2 }, { id: "pk", he: "פרקים", n: 1 }] : [{ id: "daf", he: "דפים", n: 1 }, { id: "am", he: "עמודים", n: 1 }], U = (u) => (cells[u] && units.some((x) => x.id === u) ? u : units[0].id);
      const index = (u, p) => { const l = all(U(u)), a = p && l.at0[p.m]; if (a == null) return 0; let i = a; for (let j = a; j < l.length && l[j].m === p.m; j++) { const x = l[j]; if (mi ? x.p < p.p || (x.p === p.p && x.v <= (p.v || 1)) : x.n <= p.n || (U(u) === "daf" && x.n >> 1 === p.n >> 1)) i = j; else break; } return i; };
      const one = (u, x) => (mi ? (u === "pk" ? [plainGem(x.p), String(x.p)] : [`${plainGem(x.p)}:${plainGem(x.v)}`, `${x.p}:${x.v}`]) : u === "daf" ? [plainGem((x.n >> 1) + 1), String((x.n >> 1) + 1)] : [dafHe(amud(x.n), x.m), amud(x.n)]);
      const link = (u, x) => (mi ? mishHash([x.m, x.p, x.v]) : hash(x.m, amud(x.n)));
      const label = (u, i, j) => {
        u = U(u); const l = all(u), a = l[i], b = l[j], pre = mi && u === "pk" ? ["פרק ", ""] : ["", ""], [h, e] = one(u, a), [h2, e2] = one(u, b), same = a.m === b.m; if (mi && u === "mn" && same) { const [x, y] = mishSpan([[a.m, a.p, a.v], [b.m, b.p, b.v]]); return { he: i === j ? `${M(a.m).he} ${h}` : x, en: i === j ? `${M(a.m).en} ${e}` : y, h: link(u, a), at: a }; }
        return { he: `${M(a.m).he} ${pre[0]}${h}${i === j ? "" : same ? `–${h2}` : ` – ${M(b.m).he} ${pre[0]}${h2}`}`, en: `${M(a.m).en} ${e}${i === j ? "" : same ? `–${e2}` : ` – ${M(b.m).en} ${e2}`}`, h: link(u, a), at: a };
      };
      const lastOf = (u, ms) => { const l = all(u), m = ms[ms.length - 1], a = l.at0[m]; let i = a; while (i + 1 < l.length && l[i + 1].m === m) i++; return i; };
      const T = {
        page: to ? "Tosefta’s home page" : ye ? "Yerushalmi’s home page" : mi ? "Mishnah’s home page" : "Talmud’s home page",
        units, total: (u) => all(U(u)).length, index, place: (u, i) => { const l = all(U(u)); return Object.assign({}, l[Math.max(0, Math.min(l.length - 1, i))]); }, label,
        ends: (u, i) => { u = U(u); const m = all(u)[i].m, sd = sed.find((x) => x.m.includes(m)); return [[M(m).he, lastOf(u, [m])], [`סדר ${sd.he}`, lastOf(u, sd.m)], [to ? "התוספתא" : ye ? "הירושלמי" : mi ? "ששה סדרי משנה" : "הש״ס", all(u).length - 1]].map(([he, n]) => ({ he, i: n })).filter((x, k, l) => !k || x.i !== l[k - 1].i); },
        lastOf: (u, i) => lastOf(U(u), [all(U(u))[i].m]),
        sels: (u, p) => {
          u = U(u); const o = [{ l: "Masechet", v: p.m, g: sed.map((x) => [x.he, x.m.map((m) => [m, M(m).he])]) }], l = all(u).filter((x) => x.m === p.m);
          if (!mi) o.push({ l: u === "daf" ? "Daf" : "Amud", v: p.n, g: [["", l.map((x) => [x.n, one(u, x)[0]])]] });
          else { o.push({ l: "Perek", v: p.p, g: [["", [...new Set(l.map((x) => x.p))].map((x) => [x, plainGem(x)])]] }); if (u === "mn") o.push({ l: to ? "Halacha" : "Mishnah", v: p.v, g: [["", l.filter((x) => x.p === p.p).map((x) => [x.v, plainGem(x.v)])]] }); }
          return o;
        },
        pick: (u, p, k, v) => (!k ? Object.assign({}, all(U(u))[all(U(u)).at0[v]]) : mi ? (k === 1 ? { m: p.m, p: +v, v: 1 } : { m: p.m, p: p.p, v: +v }) : { m: p.m, n: +v }),
      };
      return (YT[k] = T);
    }
    const lastDaf = (k) => { const l = store.get({ m: "mishlast", t: "toslast", y: "yerlast" }[k] || "gemlast", null); return l && IDX.m[l.m] && has(l.m, num(l.d)) ? l : null; };
    const bookmarks = () => store.get("gembm", []).filter((x) => x && IDX.m[x.m]);
    /* all of Shas on one screen (the owner, 29 Dec 2026: "To much space with Gemara Home Screen"): where you were and the daf
       of the day, your bookmarks, and the sedarim side by side. And the Mishnah the same (30 Dec 2026: "Create Mishnah mode on Gemara
       homepage using the bubbles you've already made; clicking on a mesechta with this should take you only to the mishnayot"): the
       bubbles at the top turn the whole page — where you were, the two mishnayot of the day, your bookmarks, all sixty-three masechtot */
    async function renderHome(r) {
      if (r && (r.mi || MI(r.m) || YE(r.m))) setMode(/^[ty]$/.test(r.mi) ? r.mi : r.m ? kindOf(r.m) : "m");
      document.title = "Talmud — דברי תורה"; A.setPicker(null);
      app().innerHTML = `<div class="home gem-home"><div class="loading">טוען…</div></div>`;
      try { await index(); } catch { app().innerHTML = `<div class="home gem-home"><p class="empty">The Talmud couldn’t be loaded — check the connection and try again.</p></div>`; return; }
      if (A.current().view !== "gemara") return;
      const card = (label, he, en, h) => `<a class="gh-card" href="${h}"><small>${label}</small><span class="en">${esc(en)}</span><b class="he">${esc(he)}</b></a>`;
      const seder = (s) => `<section class="gh-sed"><h2><span class="he">${esc(s.he)}</span><small>${esc(s.en)}</small></h2>${s.m.map((m) => `<button type="button" class="gh-m${odd(m) ? " mi" : ""}${/ .* /.test(M(m).he) && TO(m) ? " two" : ""}" data-m="${m}"><span class="he">${esc(M(m).he)}${odd(m) ? ` <i>משנה</i>` : ""}</span><span class="en">${esc(M(m).en)}</span></button>`).join("")}</section>`;
      app().innerHTML = `<div class="home gem-home"></div>`; const root = $(".gem-home");
      const draw = () => {
        const K = mode(), mi = K !== "g", last = lastDaf(K), yk = { m: "mish", t: "tos", y: "yer" }[K] || "daf", yo = A.yomi.cards(yk, yomiText(yk)), tabs = kinds();
        const he = (m, d) => (mi ? `${M(m).he} ${dafHe(d, m)}` : nameHe(m, d)), en = (m, d) => (mi ? nameEn(m, d).replace(/^(?:Mishnah|Tosefta|Yerushalmi) /, "") : nameEn(m, d)), bm = bookmarks().filter((x) => kindOf(x.m) === K).sort((a, b) => (b.t || 0) - (a.t || 0));
        const at = last && TO(last.m) ? `${pgOf(last.m, last.d)[0]}:${/-(\d+)$/.test(last.h || "") ? last.h.split("-").pop() : 1}`.split(":").map(Number) : null;      // (the halacha you were at)
        document.title = `${KINDS.find((x) => x[0] === K)[2]} — דברי תורה`; root.classList.toggle("mish", mi && K !== "y");
        root.innerHTML = `${tabs.length > 1 ? `<div class="gh-mode"><span class="gh-tabs${tabs.length > 3 ? " three four" : tabs.length > 2 ? " three" : ""}" role="group" aria-label="${tabs.map((x) => x[2]).join(", ")}">${tabs.map(([k, h, e]) => `<button type="button" data-mi="${k}" class="${K === k ? "on" : ""}" aria-pressed="${K === k}"><span class="he">${h}</span><span class="en">${e}</span></button>`).join("")}</span></div>` : ""}
        <div class="gh-top">${last ? card("Continue", at ? `${M(last.m).he} ${at.map(plainGem).join(":")}` : he(last.m, last.d), at ? `${M(last.m).en} ${at.join(":")}` : en(last.m, last.d), last.h || hash(last.m, last.d)) : ""}${yo}${A.yomi.add(yk)}</div>
        ${bm.length ? `<div class="gh-bms" aria-label="Bookmarks">${A.icons.bookmark}${bm.map((x) => `<span class="gem-bm"><a href="${hash(x.m, x.d)}" title="${esc(nameEn(x.m, x.d))}"><span class="he">${esc(he(x.m, x.d))}</span></a><button type="button" data-unbm="${x.m}|${x.d}" aria-label="Remove the bookmark">✕</button></span>`).join("")}</div>` : ""}
        <div class="gh-shas${IDX.mish ? " all" : ""}">${(K === "y" ? [[0], [1], [2], [3, 4]] : IDX.mish ? [[0], [1], [2, 3], [4], [5]] : [[0, 1], [2], [3], [4, 5]]).map((l) => `<div class="gh-col">${l.map((i) => sedAll()[i]).filter(Boolean).map(seder).join("")}</div>`).join("")}</div>`;
      };
      draw(); for (const k of ["daf", "mish", "tos", "yer"]) A.yomi.wire(root, k, draw);
      root.addEventListener("click", (e) => {
        const m = e.target.closest("[data-m]"); if (m) { openPick(m.dataset.m, true); return; }
        const q = e.target.closest("[data-mi]"); if (q) { const k = q.dataset.mi; if (k === mode()) return; setMode(k); if (/^#(?:gemara|mishnah|tosefta|yerushalmi)$/.test(location.hash)) history.replaceState(history.state, "", { g: "#gemara", m: "#mishnah", t: "#tosefta", y: "#yerushalmi" }[k]); draw(); $(`[data-mi="${k}"]`, root).focus({ preventScroll: true }); return; }
        const u = e.target.closest("[data-unbm]"); if (u) { const [mm, d] = u.dataset.unbm.split("|"); store.set("gembm", store.get("gembm", []).filter((x) => !(x.m === mm && x.d === d))); u.closest(".gem-bm").remove(); if (!$(".gem-bm", root)) $(".gh-bms", root).remove(); }
      });
      if (r && r.m) openPick(r.m, true);
    }

    /* the popup: a masechet's dapim by its perakim, each daf with its two amudim */
    async function openPick(m, home) {
      await index();
      let ov = $("#gemPick");
      if (!ov) {
        ov = document.createElement("div"); ov.id = "gemPick"; ov.className = "overlay"; ov.hidden = true;
        ov.innerHTML = `<div class="dialog picker gem-picker" role="dialog" aria-modal="true" aria-labelledby="gemPickT"><div class="dialog-head"><button class="icon-btn back" type="button" data-back aria-label="All masechtot" title="All masechtot"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><h2 id="gemPickT"></h2><span class="gp-mi"></span><button type="button" class="pk-sw he" data-tan>תנ״ך ›</button><button class="icon-btn" type="button" data-x aria-label="Close">✕</button></div><div class="dialog-body"></div></div>`;
        document.body.append(ov);
        ov.addEventListener("click", (e) => {
          if (beside(e, ov) || e.target.closest("[data-x]")) { A.closeAllDialogs(); return; }
          if (e.target.closest("[data-back]")) { showAll(); return; }
          if (e.target.closest("[data-tan]")) { A.closeAllDialogs(); A.openPicker(null); return; }
          { const q = e.target.closest("[data-mi]"); if (q) { setMode(q.dataset.mi); const at = ov._m && (inKind(ov._m, q.dataset.mi) || ov._m); if (at) showDapim(at); else showAll(); return; } }
          const b = e.target.closest("[data-m]"); if (b) { showDapim(b.dataset.m); return; }
          if (e.target.closest("a[href]")) A.closeAllDialogs();
        });
      }
      ov._home = !!home; const body = $(".dialog-body", ov), title = $("#gemPickT");
      const showAll = () => {
        ov._m = null; $(".gp-mi", ov).innerHTML = ov._home ? "" : miSeg(); $("[data-back]", ov).hidden = true; $("[data-tan]", ov).hidden = !PANE; const K = mode(); title.innerHTML = IDX.mish && !ov._home ? "" : `<span class="he">${KINDS.find((x) => x[0] === K)[1]}</span>`;
        // (the daf of the day and your bookmarks; then all of Shas, a line or two for each seder)
        const mi = K === "m", yk = { m: "mish", t: "tos", y: "yer" }[K] || "daf", y = A.yomi.first(yk, yomiText(yk)), q = (m, d, s) => `<a class="pk-q" href="${hash(m, d)}" title="${esc(nameEn(m, d))}">${s ? `<small>${s}</small>` : A.icons.bookmark}${esc(nameHe(m, d))}</a>`;
        const bm = bookmarks().filter((x) => kindOf(x.m) === K).sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 6), quick = (y && !y.later ? `<a class="pk-q" href="${y.h}" title="${esc(y.en)}"><small>${esc(y.nm)}</small>${esc(y.he)}</a>` : "") + bm.map((x) => q(x.m, x.d)).join("");
        body.innerHTML = `${quick ? `<div class="pk-quick he">${quick}</div>` : ""}<div class="gp-all he" dir="rtl">${sedAll().map((s) => `<div class="gp-row"><b>${esc(s.he)}</b><div>${s.m.map((x) => `<button type="button" class="gp-m${cur && cur.m === x ? " current" : ""}${odd(x) ? " mi" : ""}" data-m="${x}" title="${esc(M(x).en)}${odd(x) ? " — Mishnah" : ""}">${esc(M(x).he)}</button>`).join("")}</div></div>`).join("")}</div>`;
        body.scrollTop = 0;
      };
      const showDapim = async (x) => {
        ov._m = x; if (kindOf(x) !== mode() && !(odd(x) && !inKind(x, "g"))) setMode(kindOf(x));      // (the Mishnah of what has no Gemara is among the Gemara too)
        const sw = ov._home ? "" : miSeg(x); $(".gp-mi", ov).innerHTML = sw; $("[data-back]", ov).hidden = ov._home; $("[data-tan]", ov).hidden = true; title.innerHTML = `<span class="he">${esc(YE(x) && !sw ? "ירושלמי " : MI(x) && !sw ? (TO(x) ? "תוספתא " : "משנה ") : "")}${esc(M(x).he)}</span> <small>${esc(M(x).en)}</small>`;
        const done = new Set();
        for (let k = 0; k <= fileNo(x, M(x).to); k++) for (const st of Object.values((await chunk(`${x}_${k}`)).items)) if (st.ps.some((p) => p.l === "g")) for (const p of st.ps) done.add(p.d);
        body.innerHTML = MI(x) ? M(x).per.map((p) => `<section class="gp-perek mi" dir="rtl"><h3 class="he" title="${esc(p[2] || "")}"><b>${plainGem(p[0])}</b> ${esc(p[1])}</h3><div class="gp-mish">${M(x).pg.map((g, i) => [g, amud(num(M(x).from) + i)]).filter(([g]) => g[0] === p[0]).map(([g, d]) => `<span class="gp-pg${TO(x) ? " to" : ""}${cur && cur.m === x && cur.d === d ? " current" : ""}${done.has(d) ? " done" : ""}">${Array.from({ length: g[2] - g[1] + 1 }, (_, k) => g[1] + k).map((v) => `<a href="${hash(x, d, v)}" title="${esc(`${M(x).en} ${g[0]}:${v}`)}"${cur && cur.m === x && cur.d === d && v === g[1] ? ` class="current"` : ""}>${plainGem(v)}</a>`).join("")}</span>`).join("")}</div></section>`).join("") + (done.size ? `<p class="set-note gp-note"><i class="gp-dot"></i> has stages you made</p>` : "") : M(x).per.map((p, i) => {
          const a = num(p[3]), z = num(p[4]), cells = [];
          for (let f = a >> 1; f <= z >> 1; f++) {
            const am = [f * 2, f * 2 + 1].filter((n) => n >= a && n <= z);
            const link = (n) => (am.includes(n) ? `<a href="${hash(x, amud(n))}" class="${cur && cur.m === x && num(cur.d) === n ? "current" : ""}${done.has(amud(n)) ? " done" : ""}" title="${esc(nameEn(x, amud(n)))}" aria-label="${esc(nameEn(x, amud(n)))}">${n & 1 ? "ב" : plainGem(f + 1)}</a>` : `<i>${n & 1 ? "" : plainGem(f + 1)}</i>`);
            cells.push(`<span class="gp-daf">${link(f * 2)}${link(f * 2 + 1)}</span>`);
          }
          return `<section class="gp-perek" dir="rtl"><h3 class="he" title="${esc(p[2] || "")} · ${esc(p[3])}–${esc(p[4])}"><b>${plainGem(i + 1)}</b> ${esc(p[1])}</h3><div class="gp-dapim">${cells.join("")}</div>${YE(x) ? `<div class="gp-hal"><small>הלכה</small>${(M(x).ha[p[0] - 1] || []).map((d, h) => (d ? `<a href="#${x}-${p[0]}-${h + 1}" title="${esc(`${M(x).en} ${p[0]}:${h + 1} — ${d}`)}">${plainGem(h + 1)}</a>` : "")).join("")}</div>` : ""}</section>`;
        }).join("") + (done.size ? `<p class="set-note gp-note"><i class="gp-dot"></i> has stages you made</p>` : "");
        const c = $("a.current, .gp-pg.current", body); if (c) c.scrollIntoView({ block: "center" }); else body.scrollTop = 0;
      };
      A.openDialog("#gemPick"); if (m && M(m)) await showDapim(m); else showAll();
    }

    /* ───────── an amud ───────── */
    let cur = null;                                       // { m, d, data, keys, stages, pieces, act }
    const stripN = /[\u0591-\u05bd\u05bf-\u05c7]/g;
    const isL = (c) => c >= "\u05d0" && c <= "\u05ea", isM = (c) => (c >= "\u0591" && c <= "\u05bd") || c === "\u05bf" || c === "\u05c1" || c === "\u05c2" || c === "\u05c4" || c === "\u05c5" || c === "\u05c7";
    /* what stands between one letter and the next is a gap — k letters in, counted in its own piece. goes over them all:
       f(k, gap, in brackets, first or last) → the gap as it should be; the tags stay where they are */
    const ENT = { "&nbsp;": "\u00a0", "&quot;": '"', "&amp;": "&", "&lt;": "<", "&gt;": ">", "&thinsp;": "\u2009", "&#39;": "'" }, enc = (s) => s.replace(/[&<>]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;"));
    function repunct(h, f) {
      let out = "", k = 0, dep = 0, gap = [], letter = false;
      const flush = (last) => {
        const s = gap.map((x) => x.s || "").join(""), r = f(k, s, dep, !k || last);
        for (const c of s) { if (c === "(") dep++; else if (c === ")") dep = Math.max(0, dep - 1); }
        if (r === s) out += gap.map((x) => x.t || enc(x.s)).join("");
        else {
          const at = gap.map((x, i) => (x.s ? i : -1)).filter((i) => i >= 0);
          if (!at.length) out += /^[\s([״"“]/.test(r) && !last ? gap.map((x) => x.t).join("") + enc(r) : enc(r) + gap.map((x) => x.t).join("");
          else { const cut = at.length > 1 && r.search(/\s/) >= 0 ? r.search(/\s/) : r.length; out += gap.map((x, i) => x.t || (i === at[0] ? enc(at.length > 1 ? r.slice(0, cut) : r) : i === at[at.length - 1] ? enc(r.slice(cut)) : "")).join(""); }
        }
        gap = [];
      };
      const add = (c) => { const p = gap[gap.length - 1]; if (p && p.s) p.s += c; else gap.push({ s: c }); };
      for (const m of String(h || "").matchAll(/<[^>]*>|&[a-z#0-9]+;|[\s\S]/gi)) {
        const c = m[0];
        if (c.length > 1 && c[0] === "<") gap.push({ t: c });
        else if (c.length > 1 && c[0] === "&") add(ENT[c.toLowerCase()] || c);
        else if (isL(c)) { flush(false); out += c; k++; letter = true; continue; }
        else if (letter && isM(c)) { out += c; continue; }
        else add(c);
        letter = false;
      }
      flush(true); return out;
    }
    // a gap without its punctuation; the geresh of an abbreviation is its word's, brackets stay (and in Rashi and Tosfos what's in them: a place)
    const bare1 = (s) => { const q = /^[׳']+/.exec(s), t = s.slice(q ? q[0].length : 0); const r = t.replace(/[.,:;?!…"״“”„‟׃׀|]/g, "").replace(/[—–]|(^|\s)-(?=\s|$)/g, " ").replace(/\s+/g, " "); return (q ? q[0] : "") + r; };
    function bareGap(s, comm, dep, edge) {
      if (!s) return s;
      if (!edge && !/[\s—–.,:;?!]/.test(s)) return s;
      let r;
      if (comm && dep) { const i = s.indexOf(")"); if (i < 0) return s; r = s.slice(0, i + 1) + bare1(s.slice(i + 1)); }
      else if (comm && s.includes("(")) { const i = s.indexOf("("); r = bare1(s.slice(0, i)) + s.slice(i); } else r = bare1(s);
      return edge || /\s/.test(r) ? r : r + " ";
    }
    /* words made bold, italic or underlined (the owner, 29 Dec 2026: "allow bolding, itallixing and underlining with
       shortcuts"): with what you changed in the piece, e.f = [[from letter, to letter, "biu"], …]. What stands between two
       letters is as both of them are; the piece's own tags stay whole */
    const FB = { b: 1, i: 2, u: 4 }, fTags = (f, end) => ["b", "i", "u"].filter((c) => f & FB[c]).map((c) => (end ? `</${c}>` : `<${c} class="hf">`))[end ? "reverse" : "slice"]().join("");
    const fmtArr = (e, n) => { const l = new Uint8Array(n); for (const [a, b, s] of (e && e.f) || []) for (let i = Math.max(0, a); i < Math.min(b, n); i++) for (const c of s) l[i] |= FB[c] || 0; return l; };
    const fmtRuns = (l) => { const out = []; for (let i = 0; i < l.length;) { let j = i; while (j < l.length && l[j] === l[i]) j++; if (l[i]) out.push([i, j, ["b", "i", "u"].filter((c) => l[i] & FB[c]).join("")]); i = j; } return out; };
    function fmt(h, runs) {
      const n = Math.max(...runs.map((x) => x[1])), F = fmtArr({ f: runs }, n); let out = "", k = 0, on = 0; const to = (f) => { if (f !== on) { out += fTags(on, true) + fTags(f); on = f; } };
      for (const m of String(h).matchAll(/<[^>]*>|&[a-z#0-9]+;|[\s\S]/gi)) {
        const c = m[0]; if (c.length > 1 && c[0] === "<") to(0); else if (isL(c)) { to(k < n ? F[k] : 0); k++; } else if (!isM(c)) to(k && k < n ? F[k - 1] & F[k] : 0);
        out += c;
      }
      to(0); return out;
    }
    // words copied with it: marks in the text, made tags again (hx) or left out (tx)
    const FM = { b: "\ue001", i: "\ue003", u: "\ue005", "/b": "\ue002", "/i": "\ue004", "/u": "\ue006" };
    function rangeText(r) {
      const c = r.commonAncestorContainer, root = c.nodeType === 3 ? c.parentNode : c; if (!(root.querySelector && root.querySelector(".hf")) && !(root.closest && root.closest(".hf"))) return r.toString();
      let out = "", on = 0, t; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), of = (el) => { let f = 0; for (; el && el.nodeType === 1; el = el.parentElement) if (el.classList.contains("hf")) f |= FB[el.tagName.toLowerCase()] || 0; return f; };
      const mk = (f, e) => ["b", "i", "u"].filter((x) => f & FB[x]).map((x) => FM[e ? "/" + x : x])[e ? "reverse" : "slice"]().join("");
      while ((t = w.nextNode())) { if (!r.intersectsNode(t)) continue; const a = t === r.startContainer ? r.startOffset : 0, b = t === r.endContainer ? r.endOffset : t.data.length; if (b <= a) continue; const f = of(t.parentElement); if (f !== on) { out += mk(on, true) + mk(f); on = f; } out += t.data.slice(a, b); }
      return out + mk(on, true);
    }
    const tx = (s) => String(s || "").replace(/[\ue001-\ue006]/g, ""), hx = (s) => esc(s).replace(/[\ue001-\ue006]/g, (c) => `<${Object.keys(FM).find((k) => FM[k] === c)}>`);
    // a piece as the page shows it (e: what you changed in it)
    function show(h, comm, e) {
      const m = pMode();
      if (m !== "all" || e) h = repunct(h, (k, s, dep, edge) => (e && m !== "none" && e[k] !== undefined ? e[k] : m === "all" ? s : bareGap(s, comm, dep, edge)));
      if (e && e.f && e.f.length) h = fmt(h, e.f);
      return opt("nikud") ? h : h.replace(stripN, "");
    }
    const SRC = { rashbam: "רשב״ם", mefaresh: "מפרש", rambam: "רמב״ם", rash: "ר״ש משאנץ", bart: "ברטנורא", kh: "קרבן העדה", sk: "שיירי קרבן", pm: "פני משה", mh: "מראה הפנים" };
    // a lane's name, by one comment in it; and those of a page: [the middle, the inside, the outside], and short ones for a button
    const laneNm = (l, data, m) => (l === "g" ? (TO(m) ? "תוספתא" : YE(m) ? "ירושלמי" : MI(m) ? "משנה" : "תלמוד") : SRC[((data[l[0]] || [])[+l.slice(1)] || [])[3]] || (l[0] === "t" ? "תוספות" : "רש״י"));
    const pageNm = (m, data) => (TO(m) ? ["תוספתא", "", ""] : YE(m) ? ["ירושלמי", ...(M(m).kh ? ["kh", "pm"] : ["pm", "mh"]).map((k) => SRC[k])] : MI(m) ? ["משנה", "רמב״ם", M(m).out === "rash" ? "ר״ש משאנץ" : "ברטנורא"] : ["תלמוד", data.r.length && data.r.every((x) => x[3]) ? SRC[data.r[0][3]] : "רש״י", "תוספות"]);
    const shortNm = (l, m) => (l[0] === "g" ? "שלב" : YE(m) ? (l[0] === "r" ? (M(m).kh ? "ק״ה" : "פ״מ") : M(m).kh ? "פ״מ" : "מה״פ") : MI(m) ? (l[0] === "r" ? "רמב״ם" : M(m).out === "rash" ? "ר״ש" : "רע״ב") : l[0] === "t" ? "תוס׳" : "רש״י"), enNm = (l, m) => (YE(m) ? (l[0] === "r" ? (M(m).kh ? "Korban HaEdah" : "Penei Moshe") : M(m).kh ? "Penei Moshe" : "Mareh HaPanim") : MI(m) ? (l[0] === "r" ? "Rambam" : M(m).out === "rash" ? "Rash MiShantz" : "Bartenura") : l[0] === "t" ? "Tosfos" : "Rashi");
    const commHTML = (x) => `${x[1] ? `<b class="dh">${x[1]}</b>${/[.:]$/.test(x[1]) ? " " : " – "}` : ""}${x[2]}`;
    // (each mishnah's number before it: drawn beside the words, not one of their letters)
    // (in the Yerushalmi each halacha, with its number)
    const hlB = (data, i) => { const x = data.hl && data.hl.find((y) => y[0] === i); return x ? `<span class="mnb hl${i ? "" : " top"}" aria-hidden="true"><i data-hl="${x[2] === 1 ? `פרק ${plainGem(x[1])} · ` : ""}הלכה ${plainGem(x[2])}"></i></span>` : ""; };
    const laneOf = (data, pu, l) => (l === "g" ? data.g.map((h, i) => {
      if (data.ye) return `${hlB(data, i)}<span class="gs" data-n="${i}">${show(h, false, pu["g" + i])}</span>`;
      // (each mishnah on a line of its own, a rule above it, its letter and its first word large — the owner, 30 Dec 2026: "Make seperation between Mishnayot clearer, bigger letters, etc")
      const mn = data.mn && data.mn.some((x) => x[0] === i); return `${mn && i ? `<span class="mnb" aria-hidden="true"></span>` : ""}<span class="gs" data-n="${i}"${mn ? ` data-mn="${plainGem(mnAt(data, i))}"` : ""}>${mn ? show(h, false, pu["g" + i]).replace(/^(\s*)([^\s<]+)(?=\s)/, '$1<big class="mn">$2</big>') : show(h, false, pu["g" + i])}</span>`;
    }).join(" ") : show(commHTML(data[l[0]][+l.slice(1)]), true, pu[l]));
    const laneBase = (l) => laneOf(cur.data, cur.pu, l);
    async function puOf(m, d) { const o = {}; for (const x of Object.values((await chunk(chunkKey(m, d))).items)) if (x.pu && x.d === d) o[x.b] = x.e; return o; }
    async function loadStages() {
      if (!cur) return; const { m, d } = cur, keys = [chunkKey(m, d)];
      if ((num(d) - num(M(m).from)) % IDX.per === 0 && num(d) > num(M(m).from)) keys.push(chunkKey(m, amud(num(d) - 1)));
      const l = []; for (const k of keys) l.push(...Object.values((await chunk(k)).items));
      if (!cur || cur.m !== m || cur.d !== d) return;
      cur.keys = keys; cur.stages = l.filter((s) => !s.pu && s.ps.some((p) => p.d === d)); cur.pu = {}; for (const s of l) if (s.pu && s.d === d) cur.pu[s.b] = s.e;
      if (cur.sf) await sefFill();
    }
    /* where an amud ends in the middle of what is being said, so does the piece of Gemara there, and the next amud begins with
       the rest of it: they are one stage (the owner, 30 Dec 2026: "only end stage at end of amud if the stage actually ends there").
       It has ended when its last sign is a full stop, a question or a cry — after a comma, a colon, a dash or nothing it goes on */
    const ends = (data) => { const t = plain(data.g[data.g.length - 1]).replace(stripN, "").trim(); return /^הדרן עלך/.test(t) || /[.?!]$/.test(t.replace(/[\s״”"'׳’)\]]+$/, "")); };
    // (in the Yerushalmi it is marked: its pieces are cut by the sentence)
    const goesOn = (x, y) => !!(x && y && x.g.length && y.g.length) && (x.ye ? !!x.on : !ends(x) && !/^(?:מתני|גמ|הדרן)(?![א-ת])/.test(plain(y.g[0]).replace(stripN, "").trim()));
    async function runOver(c) {
      if (MI(c.m)) { c.run = {}; return; } const n = num(c.d);
      const at = async (k) => { if (!has(c.m, n + k)) return null; const d = amud(n + k), [data, en, pu] = await Promise.all([amudData(c.m, d), enData(c.m, d).catch(() => []), puOf(c.m, d)]); return { d, data, en, pu }; };
      const [a, b] = await Promise.all([at(-1).catch(() => null), at(1).catch(() => null)]);
      const side = (x, i) => { const S = segsOf(x.data); return { p: { d: x.d, l: "g", a: S[i][0], b: S[i][1] }, en: x.en[i] || "", he: tx(htmlToText(show(x.data.g[i], false, x.pu["g" + i]))).replace(/\s+/g, " ").trim() }; };
      c.run = { pv: a && goesOn(a.data, c.data) ? side(a, a.data.g.length - 1) : null, nx: b && goesOn(c.data, b.data) ? side(b, 0) : null };
    }
    // what a piece of Sefaria's has on the amud before and on the one after
    const runOf = (p) => { const R = cur && cur.run, S = cur && cur.segs; if (!R || !p || p.st || p.l !== "g" || p.sf === undefined || !S.length) return {}; return { pv: p.sf === 0 && p.a <= S[0][0] ? R.pv : null, nx: p.sf === S.length - 1 && p.b >= S[S.length - 1][1] ? R.nx : null }; };
    const runPs = (p) => { const { pv, nx } = runOf(p); return [pv && pv.p, nx && nx.p].filter(Boolean); };
    // Sefaria's stages and translation, always there (the owner, 29 Dec 2026: "Remove toggle for sefaria translation it should always be on")
    async function sefFill() {
      const c = cur; if (!c) return;
      let sf = null, cen = {}; try { [sf, cen] = await Promise.all([enData(c.m, c.d), cenData(c.m, c.d).catch(() => ({})), runOver(c).catch(() => {})]); } catch { return; }
      const o = {}; for (const st of c.stages) if (st.sf && !st.en) o[st.id] = await enStage(st).catch(() => "");
      if (cur === c) { c.sf = sf; c.cen = cen; c.sfen = o; }
    }
    // Sefaria's words for the letters a–b of an amud: of each piece most of which is in them, or which they lie in
    const sefIn = (S, sf, a, b) => S.map(([x, y], i) => { const n = Math.min(y, b) - Math.max(x, a); return n > 0 && sf[i] && (n * 2 >= y - x || n * 2 > b - a) ? sf[i] : ""; }).filter(Boolean).join(" ");
    /* the English of just the words quoted from a piece — by which of its clauses say what those words do (A.enOfPart) — and not all that
       Sefaria has on the piece (30 Dec 2026) */
    async function enPart(m, d, a, b) {
      const data = await amudData(m, d), sf = await enData(m, d).catch(() => null); if (!sf) return ""; const S = segsOf(data), out = [];
      for (let i = 0; i < S.length; i++) {
        const [x, y] = S[i], p = Math.max(a, x), q = Math.min(b, y), n = q - p; if (n <= 0 || !sf[i]) continue;
        if (/<sup\b/.test(sf[i])) sf[i] = bareEn(sf[i]);
        if (n >= (y - x) * .85) { out.push(sf[i]); continue; } if (n < 9 && n * 6 < b - a) continue;      // (a word over its edge)
        let t = ""; try { t = await A.enOfPart(String(data.g[i]).replace(/<[^>]*>/g, ""), sf[i], p - x, q - x); } catch {} out.push(t || sf[i]);
      }
      return A.enEnds(out.join(" "));
    }
    // a stage's translation: yours, or Sefaria's
    async function enStage(st) {
      if (st.en || !st.sf) return st.en || ""; const out = [];
      for (const p of st.so || st.ps) if (p.l === "g") out.push(sefIn(segsOf(await amudData(st.m, p.d)), await enData(st.m, p.d), p.a, p.b)); else { const c = (await cenData(st.m, p.d))[p.l]; if (c && !out.includes(c[1])) out.push(c[1]); }
      return out.filter(Boolean).join(" ");
    }
    /* where on the page you are — the word at the head of what is seen —, and gone back to: as high on the screen, whatever its size (app.js: keepDaf) */
    const spotNow = () => { if (!cur || !$(".gem .daf")) return null; const at = topWord(4), o = { m: cur.m, d: cur.d, tab: cur.tab || "" }; return at ? Object.assign(o, { k: at.k, i: at.i, y: Math.round(at.y) }) : o; };
    function toKept(x) { if (!cur || !x || !x.k || cur.m !== x.m || cur.d !== x.d) return; if (viewOf() === "text" && x.k !== (cur.tab || "g") && $(`.gem-tabs [data-tab="${x.k}"]`)) tab(x.k); putWord(x); }
    // what a daf is made of, fetched before it is gone to: the page you're on stays until it is here (needsOf, in app.js)
    async function needs(r) {
      await index(); if (r.view !== "daf") return; const d = r.pm && M(r.m) && (M(r.m).pg || YE(r.m)) ? (YE(r.m) ? halPage(r.m, r.pm[0], r.pm[1]) : pageAt(r.m, r.pm[0], r.pm[1])) || r.d : r.d; if (!M(r.m) || !d || !has(r.m, num(d))) return;
      await Promise.allSettled([amudData(r.m, d), enData(r.m, d), cenData(r.m, d), pqOf(r.m, d)]);
    }
    async function renderDaf(r) {
      const place = () => { if (r.pm && IDX && M(r.m) && (M(r.m).pg || YE(r.m))) r.d = (YE(r.m) ? halPage(r.m, r.pm[0], r.pm[1]) : pageAt(r.m, r.pm[0], r.pm[1])) || "0a"; }; place();        // (#mishnah-peah-2-3: the page that mishnah is on)
      if (IDX && M(r.m) && has(r.m, num(r.d || "0a"))) A.setLabel(labelMe(r.d, r.m)); else A.setPicker(null);
      const pend = cur && cur.pend; const app0 = app();
      if (!$(".gem", app0)) app0.innerHTML = `<div class="gem"><div class="loading" style="padding:60px 0">טוען…</div></div>`;
      let data;
      try { await index(); place(); if (!M(r.m) || !has(r.m, num(r.d || "0a"))) { app0.innerHTML = `<div class="gem"><p class="empty">${TO(r.m) ? "There is no such halacha in the Tosefta." : YE(r.m) && r.pm ? "There is no such halacha in the Yerushalmi." : MI(r.m) ? "There is no such mishnah." : "There is no such daf."}</p></div>`; return; } data = await amudData(r.m, r.d); }
      catch { app0.innerHTML = `<div class="gem"><p class="empty">This daf couldn’t be loaded — check the connection and try again.</p></div>`; return; }
      const now = A.current(); if (now.view !== "daf" || now.m !== r.m || now.d !== r.d) return;
      cur = { m: r.m, d: r.d, data, segs: segsOf(data), sf: null, cen: {}, sfen: {}, keys: [], stages: [], pu: {}, pieces: {}, act: null, tab: (A.keptTab && A.keptTab()) || "" };
      await loadStages(); if (!cur || cur.d !== r.d) return;
      const me = cur, sfp = sefFill(); let late = false;
      const pqp = pqOf(r.m, r.d).then((l) => { me.pq = l; if (cur === me && $(".gem .daf")) paintPq(); }).catch(() => {});
      await Promise.race([Promise.all([sfp, pqp]), sleep(260)]); if (cur !== me) return; if (!cur.sf) { late = true; sfp.then(() => { if (cur === me && cur.sf) paint(); }); }
      document.title = TO(r.m) || YE(r.m) ? nameHe(r.m, r.d) : `${nameHe(r.m, r.d)} — ${MI(r.m) ? "משנה" : "תלמוד"}`;
      A.setLabel(labelMe(r.d, r.m));
      if (A.shown) A.shown(r.m, r.d);
      const vis = !!(A.visiting && A.visiting(r.m, r.d)); cur.read = () => { const v = TO(r.m) ? topMn() || 1 : 0; return Object.assign({ m: r.m, d: r.d, he: v ? refMn(r.m, r.d, v)[0] : nameHe(r.m, r.d), vis }, MI(r.m) || YE(r.m) ? { h: hash(r.m, r.d, v) } : {}); }; if (A.readDaf) A.readDaf(cur.read());        // ("Continue": only what is really read — app.js)
      draw(); unzoom(); footSoon(); if (r.kept) r.keptAt = r.at || pend ? null : r.kept[r.m + ":" + r.d] || null;
      // what it was opened for: a stage of a favourite, the first one after turning the page with ‹ ›
      // (a mishnah further down the page, gone to by its number: shown)
      const mv = !r.at && !pend && !(r.keptAt && r.keptAt.k) && r.pm && pgOf(r.m, r.d) && r.pm[1] > pgOf(r.m, r.d)[1] ? r.pm[1] : 0;
      if (r.pm && pgOf(r.m, r.d)) me.mv = r.pm[1]; if (r.pm && YE(r.m)) me.ph = r.pm;
      if (mv) sleep(80).then(() => { if (cur !== me) return; const l = me.data.mn, i = l.findIndex((x) => x[1] === mv); if (i >= 0) spot(me.segs[l[i][0]][0], me.segs[(l[i + 1] ? l[i + 1][0] : me.segs.length) - 1][1]); });
      if (YE(r.m) && r.pm && !r.at && !pend && !(r.keptAt && r.keptAt.k)) sleep(80).then(() => { const x = cur === me && (me.data.hl || []).find((y) => y[1] === r.pm[0] && y[2] === r.pm[1]); if (x && x[0]) spot(me.segs[x[0]][0], me.segs[x[0]][1]); });
      if (r.at || pend) (late ? Promise.race([sfp, sleep(2500)]) : Promise.resolve()).then(() => sleep(60)).then(() => {
        if (!cur || cur.d !== r.d) return;
        if (pend) { const s = seq(pend.lane); if (s.length) act(pend.dir > 0 ? s[0] : s[s.length - 1], true); }
        else { if (!r.at) return; if (/^p[0z]$/.test(r.at)) { const l = cur.pieces.g || [], x = l[r.at === "p0" ? 0 : l.length - 1]; if (x) act(x, true); return; } const st = cur.stages.find((x) => x.id === r.at.toLowerCase()); const p = st && Object.values(cur.pieces).flat().find((x) => x.st === st); if (p) act(p, true); else if (/^[rt]\d+$/.test(r.at) && cur.pieces[r.at]) act(cur.pieces[r.at][0], true); else if (/^[rt]$/.test(r.at)) { if (viewOf() === "text") tab(r.at); } else { const w = /^w(\d+)x(\d+)$/.exec(r.at); if (w) spot(+w[1], +w[2]); } }
      });
      if (drafted()) setTimeout(() => { if (cur && cur.d === r.d) redraft(); }, 120);
      // the next amud ready
      const n = num(r.d) + 1; if (has(r.m, n)) { amudData(r.m, amud(n)).catch(() => {}); enData(r.m, amud(n)).catch(() => {}); cenData(r.m, amud(n)).catch(() => {}); }
    }
    const AA = `<svg viewBox="0 0 26 20" width="25" height="19" aria-hidden="true"><path d="M2 17L7.6 3h1L14.2 17M4 12.4h8.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M23.6 9.6V17M23.6 13.3a3.2 3.7 0 1 1-6.4 0 3.2 3.7 0 0 1 6.4 0z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    // the divrei Torah that bring something of this amud (as beside a pasuk): a scroll — tap for them
    const dvarsHere = () => { const l = (A.dvarsOn && A.dvarsOn(cur.m, cur.d)) || []; return l.length ? `<button type="button" class="gn-i gn-dt pg-dt" data-dts="${l.join(",")}" title="${l.length === 1 ? "A dvar Torah brings" : l.length + " divrei Torah bring"} ${TO(cur.m) ? "a halacha here" : MI(cur.m) ? "a mishnah here" : "this amud"}" aria-label="Divrei Torah on this ${MI(cur.m) ? "page" : "amud"}">${A.icons.scroll}${l.length > 1 ? `<span>${l.length}</span>` : ""}</button>` : ""; };
    const marked = () => bookmarks().some((x) => x.m === cur.m && x.d === cur.d);
    function draw() {
      const { m, d, data } = cur, v = viewOf(), a = /a$/.test(d), p = perekOf(m, d), n = num(d);
      const lane = (k, he) => { let src = ""; const list = data[k]; return `<div class="dt dt-${k}" lang="he">${list.map((x, i) => { const s = x[3] || ""; const lab = (k === "r" || MI(m) || data.ye) && s !== src && (i || s) ? `<span class="gsrc${data.ye ? " big" : ""}">${SRC[s] || "רש״י"}</span> ` : ""; src = s; return `${lab}<span class="gc" data-l="${k}${i}" data-n="${x[0]}"></span>`; }).join(" ")}${list.length ? "" : v === "text" ? `<p class="empty he">אין ${he} בעמוד זה</p>` : ""}</div>`; };
      const [gN, rName, tName] = pageNm(m, data), pg = MI(m) && pgOf(m, d);
      app().innerHTML = `<div class="gem on gem-${v}${pg ? " mish" : ""}${TO(m) ? " tos" : ""}${data.ye ? " yer" : ""}${opt("rashi") ? "" : " rashi-off"}${opt("colors") ? " colors" : ""}${opt("lines") ? " lines" : ""}" data-m="${m}" data-d="${d}">
        ${v === "text" && !TO(m) ? `<div class="gem-tabs" role="tablist">${[["g", gN], ["r", rName], ["t", tName]].map(([k, h]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === (cur.tab || "g")}">${h}</button>`).join("")}</div>` : ""}
        <div class="gem-box" tabindex="-1"><div class="daf-page${a ? " am-a" : " am-b"}" data-tab="${cur.tab || "g"}">
          <div class="daf-head he"><span>${esc(p[1])}</span><span>פרק ${ORD[p[0] - 1] || plainGem(p[0])}</span><span>${TO(m) ? "תוספתא " : data.ye ? `<span class="yw">ירושלמי </span>` : ""}${esc(M(m).he)}</span><span class="dh-n">${TO(m) ? plainGem(p[0]) : pg ? `${plainGem(pg[1])}${pg[2] > pg[1] ? "–" + plainGem(pg[2]) : ""}` : `${plainGem(parseInt(d, 10))}${a ? "." : ":"}`}</span></div>
          <div class="daf-scroll"><div class="daf-fit"><div class="daf">
            <div class="dl dl-g"><i class="sp tp"></i><i class="sp sr"></i><i class="sp sl"></i><div class="dt dt-g" lang="he">${data.g.length ? "" : `<span class="empty">${m === "nazir" || data.ye ? "אין טקסט בעמוד זה" : ""}</span>`}</div></div>
            <div class="dl dl-r"><i class="sp tp"></i><i class="sp md"></i><i class="sp nd"></i>${lane("r", rName)}</div>
            <div class="dl dl-t"><i class="sp tp"></i><i class="sp md"></i><i class="sp nd"></i>${lane("t", tName)}</div>
          </div></div></div>
        </div></div>
        <nav class="gem-nav" aria-label="Amudim"><button type="button" class="gn-i" data-view aria-haspopup="dialog" aria-expanded="${!!$("#gemView")}" aria-label="How the page looks" title="How the page looks — nikud, punctuation, English, layout, size">${AA}</button>
          <span class="gn-m"><a class="gn-b${has(m, n + 1) ? "" : " off"}" ${has(m, n + 1) ? `href="${hash(m, amud(n + 1))}"` : ""} title="${TO(m) ? "Next perek" : pg ? "Next page" : "Next amud"}" data-turn="1">‹ <span class="he">${has(m, n + 1) ? footNm(amud(n + 1), m) : "הבא"}</span></a><button type="button" class="gn-c he" data-pick title="${TO(m) ? "Choose a halacha" : pg ? "Choose a mishnah" : "Choose a daf"}">${footMe(d, m)}<i>▾</i></button><a class="gn-b${has(m, n - 1) ? "" : " off"}" ${has(m, n - 1) ? `href="${hash(m, amud(n - 1))}"` : ""} title="${TO(m) ? "Previous perek" : pg ? "Previous page" : "Previous amud"}" data-turn="-1"><span class="he">${has(m, n - 1) ? footNm(amud(n - 1), m) : "הקודם"}</span> ›</a></span>
          <span class="gn-r">${dvarsHere()}<button type="button" class="gn-i gn-copy${gather ? " on" : ""}" data-cp aria-pressed="${!!gather}" aria-label="Copy mode" title="Copy mode — copy one thing after another, and paste them together">${A.icons.copy}</button><button type="button" class="gn-i gt-bm${marked() ? " on" : ""}" data-bm aria-pressed="${marked()}" aria-label="Bookmark" title="Bookmark this amud">${A.icons.bookmark}</button></span></nav>
      </div>`;
      const root = $(".gem");
      root.style.setProperty("--gz", sizeOf()); snug(root);
      closeSel(); paint(); gatherBar(); layout(); wire(root); closeStrip(); watch(root);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (root.isConnected) { layout(); if (A.holding()) toSpot(); } });
      { const f = document.activeElement; if (!f || f === document.body) scr().focus({ preventScroll: true }); }      // (the keys that scroll go to it)
    }
    /* what scrolls is the daf, in its own box between the bar at the top and the one at the foot — the page itself stands
       still, so no bar can come loose from its edge, however fast it's scrolled (the owner, 29 Dec 2026: "When you scroll
       up quickly the bottom bar becomes disconnected") */
    const scr = () => $(".gem-box") || document.scrollingElement, topY = () => scr().scrollTop, goY = (y, smooth) => scr().scrollTo({ top: Math.max(0, y), behavior: smooth ? "smooth" : "auto" });
    const boxTop = () => { const b = $(".gem-box"); return b ? b.getBoundingClientRect().top : A.barBottom(); };
    // the word at the top of what's seen, and back to it once the daf is laid out another way
    function topWord(dn = 4) {
      const box = $(".gem-box"); if (!box || !cur || box.scrollTop < 8) return null; const t = boxTop();
      for (const k of viewOf() === "text" ? [cur.tab || "g"] : ["g", "r", "t"]) { const W = wordsOn(k), z = zOf(), b = W && $(".gem .daf").getBoundingClientRect().top, ln = W && W.lines.find((q) => b + q.mid * z > t + dn); if (ln) return { k, i: ln.w[0].i, y: b + ln.mid * z - t }; }
      return null;
    }
    // (a page of the Tosefta is a whole perek: the halacha you are at, for "Continue" — the one that begins in the upper part of what's seen, or goes on there)
    const topMn = () => {
      const box = $(".gem-box"); if (!box || !cur) return 0; const t = box.getBoundingClientRect(), l = $$(".gem .dt-g .gs[data-mn]").map((x) => [x, x.getClientRects()[0]]).filter(([, r]) => r && r.top < t.top + box.clientHeight * .4), x = l.pop();
      return x ? mnAt(cur.data, +x[0].dataset.n) || 0 : 0;
    };
    // (the Yerushalmi: the halacha you are at — of the piece tapped; the one the page was opened at, while it's in sight; or the last that begins in the upper part of what's seen)
    const halNow = () => {
      if (cur.act && cur.act.l === "g") return halAt(cur.m, cur.d, cur.data, segAt(cur.act.a));
      const b = $(".gem-box"), t = b ? b.getBoundingClientRect() : { top: 0 }, H = b ? b.clientHeight : innerHeight, top = (k) => { const x = $(`.gem .dt-g .gs[data-n="${k}"]`), r = x && x.getClientRects()[0]; return r ? r.top - t.top : null; };
      const l = ((cur.data || {}).hl || []).map((x) => [x, top(x[0])]).filter((x) => x[1] !== null), on = cur.ph && l.find(([x, y]) => x[1] === cur.ph[0] && x[2] === cur.ph[1] && y > -30 && y < H * .75); if (on) return cur.ph;
      const x = l.filter((y) => y[1] < H * .4).pop(); return x ? [x[0][1], x[0][2]] : halAt(cur.m, cur.d, cur.data, -1);
    };
    const refMn = (m, d, v) => { const p = pgOf(m, d)[0]; return [`${masHe(m)} ${plainGem(p)}:${plainGem(v)}`, `${TO(m) ? "Tosefta" : "Mishnah"} ${M(m).en} ${p}:${v}`]; };
    function putWord(at) { if (!at || !cur) return; const W = wordsOn(at.k), w = W && W.words[at.i]; if (w) goY(topY() + $(".gem .daf").getBoundingClientRect().top + W.lines[w.ln].mid * zOf() - boxTop() - at.y); }

    /* ── letters: a place in a lane is how many letters come before it ── */
    function letters(el) {
      const list = []; let n = 0, t; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while ((t = w.nextNode())) { let c = 0; for (const ch of t.data) if (isL(ch)) c++; list.push({ t, a: n, c }); n += c; }
      return { list, n };
    }
    const laneEl = (l) => (l === "g" ? $(".gem .dt-g") : $(`.gem .gc[data-l="${l}"]`));
    // where letter k begins; where the k-th letter ends, with its vowels and the point after it (word: only the word itself)
    function atStart(L, k) { for (const x of L.list) if (x.c && k < x.a + x.c) { let n = x.a; for (let i = 0; i < x.t.data.length; i++) if (isL(x.t.data[i])) { if (n === k) return { t: x.t, o: i }; n++; } } return null; }
    function atEnd(L, k, word) { for (const x of L.list) if (x.c && k <= x.a + x.c) { let n = x.a; const s = x.t.data; for (let i = 0; i < s.length; i++) if (isL(s[i])) { n++; if (n === k) { let j = i + 1; while (j < s.length && (word ? /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7׳']/ : /[\u0591-\u05c7׳״'".,:;?!)\]]/).test(s[j])) j++; return { t: x.t, o: j }; } } } return null; }
    function wrap(el, a, b, cls, attrs, word) {
      const L = letters(el), s = atStart(L, a), e = atEnd(L, b, word); if (!s || !e) return;
      let on = false; const cut = [];
      for (const x of L.list) {
        if (x.t === s.t) on = true;
        if (on) cut.push([x.t, x.t === s.t ? s.o : 0, x.t === e.t ? e.o : x.t.data.length]);
        if (x.t === e.t) break;
      }
      for (const [t, i, j] of cut) {
        if (j <= i) continue;
        const mid = i ? t.splitText(i) : t; if (j - i < mid.data.length) mid.splitText(j - i);
        const sp = document.createElement("span"); sp.className = cls; for (const k in attrs) sp.setAttribute(k, attrs[k]);
        mid.parentNode.insertBefore(sp, mid); sp.append(mid);
      }
    }
    /* the pieces of a lane: your stages in it and, once it has any, what lies between them — a stage as well, from the top
       of the amud or the stage before it, whichever is nearer, to the next stage or the end of the amud (the owner, 29 Dec
       2026). With Sefaria's division on, what lies between them is its pieces. A Rashi or a Tosfos with no stages of its
       own is one stage by itself */
    const piecesOf = (l, n) => cutUp(cur, l, n);
    function cutUp(c, l, n) {
      const ps = [], sf = l === "g" ? c.sf : null;
      for (const st of c.stages) st.ps.forEach((p, k) => { if (p.d === c.d && p.l === l && p.a < n) ps.push({ l, a: p.a, b: Math.min(p.b, n), st, k }); });
      ps.sort((x, y) => x.a - y.a);
      if (!ps.length && !sf) return l === "g" ? [] : [{ l, a: 0, b: n, st: null, whole: true }];
      const out = []; let at = 0;
      const fill = (a, b) => {
        if (!sf) { out.push({ l, a, b, st: null, gap: true }); return; }
        c.segs.forEach(([x, y], i) => { const p = Math.max(a, x), q = Math.min(b, y); if (q <= p || (q - p < 3 && y - x > 6)) return; out.push(sf[i] ? { l, a: p, b: q, st: null, sf: i } : { l, a: p, b: q, st: null, gap: true }); });
      };
      for (const p of ps) { if (p.a > at) fill(at, p.a); if (p.b > at) { p.a = Math.max(p.a, at); out.push(p); at = p.b; } }
      if (at < n) fill(at, n);
      return out;
    }
    function paintLane(l) {
      const el = laneEl(l); if (!el || !(l !== "g" || cur.data.g.length)) return;
      el.innerHTML = laneBase(l); el._rf = false; const n = letters(el).n; el._n = n;
      const ps = (cur.pieces[l] = piecesOf(l, n));
      ps.forEach((p, i) => { p.i = i; p.key = `${l}.${i}`; });
      if (ps.length === 1 && ps[0].whole) { el.dataset.k = ps[0].key; el.removeAttribute("style"); return; }
      delete el.dataset.k;
      for (const p of ps.slice().reverse()) { const t = p.st && typeOf(p.st.ty); wrap(el, p.a, p.b, p.st ? `st${t ? " ty" : p.st.un && l === "g" ? " un" : ""}` : "gap", Object.assign({ "data-k": p.key }, t ? { style: `--c:${t.c}` } : {})); }
      /* where a stage ends: a line after its last word, on the line of the words — so at the end of a line, and at the end of
         the amud, never at the start of the next (the owner, 29 Dec 2026: "they should be on the lines and taller and also
         darker and toggleable, if the stage ends at the end of the line the mark should be at the end of the line not the
         start of the new, same rule for end of an ammud"). None where it goes on on the next amud, nor after a Rashi */
      for (const p of ps.slice().reverse()) if ((l === "g" || p.i < ps.length - 1) && !(p.st && p.b >= n && p.k < p.st.ps.length - 1) && !(l === "g" && !p.st && p.b >= n && (cur.run ? cur.run.nx : cur.data.ye ? cur.data.on : !MI(cur.m) && !ends(cur.data)))) wrap(el, p.b - 1, p.b, "sfe", {});
    }
    /* the pesukim quoted are links, as in the meforshim (the owner, 29 Dec 2026: "When the Gemara quotes a possuk it should be
       linked as with in meforshim"): the words themselves in the Gemara, the places named in brackets in Rashi and Tosfos
       — and in the English of a stage. A tap opens the pasuk, and from there its place, beside or in full */
    const pqAttr = (x) => ({ "data-pq": [x.s, x.c, x.v, x.v2 || ""].join(":"), title: A.refTag(x.s, x.c, x.v) }), gemAttr = (x) => ({ "data-pq": `gem:${x.m}:${x.d}`, title: nameHe(x.m, x.d) });
    function paintPq() { const el = laneEl("g"); if (el && cur.pq && !$(".gpq", el)) for (const x of cur.pq) wrap(el, x.a, x.b, "gpq", pqAttr(x), true); }
    // (characters a–b of what an element says)
    function wrapText(el, a, b, cls, attrs) {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), cut = []; let t, n = 0;
      while ((t = w.nextNode())) { const z = n + t.data.length; if (z > a && n < b) cut.push([t, Math.max(0, a - n), Math.min(t.data.length, b - n)]); n = z; if (n >= b) break; }
      for (const [x, i, j] of cut) { const mid = i ? x.splitText(i) : x; if (j - i < mid.data.length) mid.splitText(j - i); const sp = document.createElement("span"); sp.className = cls; for (const k in attrs) sp.setAttribute(k, attrs[k]); mid.parentNode.insertBefore(sp, mid); sp.append(mid); }
    }
    // Rashi and Tosfos: found once for the amud, a comment at a time while nothing else is going on
    async function paintRefs() {
      const me = cur; if (!me) return; const ls = [...me.data.r.map((_, i) => "r" + i), ...me.data.t.map((_, i) => "t" + i)];
      for (const l of ls) {
        if (cur !== me || !$(".gem .daf")) return; const el = laneEl(l); if (!el || el._rf || !/[(\[]/.test(el.textContent)) continue;
        const t = el.textContent; let R = me.refs && me.refs[l]; if (!R) { await sleep(4); const g = dapimIn(t, YE(me.m) ? inKind(me.m, "g") || "" : me.m), p = (await A.pasukRefs(t).catch(() => [])).filter((x) => !g.some((y) => y.a < x.b && x.a < y.b)); (me.refs || (me.refs = {}))[l] = R = g.concat(p).filter((x) => x.b > x.a); }
        if (cur !== me || !el.isConnected || el.textContent !== t || el._rf) continue; el._rf = true; for (const x of R) wrapText(el, x.a, x.b, "gref", x.k === "gem" ? gemAttr(x) : pqAttr(x));
      }
    }
    function openPq(el) { const [s, c, v, v2] = el.dataset.pq.split(":"); if (s === "gem") A.openRef({ k: "gem", m: c, d: v }); else A.pasukPop(Object.assign({ k: "p", s, c: +c, v: +v }, v2 ? { more: [[s, +c, +v2]] } : {})); }
    function paint() {
      if (!cur || !$(".gem .daf")) return;
      const was = cur.act; cur.pieces = {}; cur.lie = null;
      paintLane("g"); paintPq(); setTimeout(paintRefs, 350); cur.data.r.forEach((_, i) => paintLane("r" + i)); cur.data.t.forEach((_, i) => paintLane("t" + i));
      if (was) { const p = Object.values(cur.pieces).flat().find((x) => (was.st ? x.st && x.st.id === was.st.id && x.k === was.k : x.l === was.l && x.a === was.a)); if (p) act(p); else closeStrip(); }
    }

    /* ───────── צורת הדף: the Gemara in the middle, Rashi on the inside, Tosfos on the outside, each filling the space the
       others leave (three layers, each kept out of the others' room by floats; the heights found by measuring) ───────── */
    function layout() {
      const root = $(".gem"); if (!root) return;
      const daf = $(".daf", root); if (!daf) return;
      const box = $(".daf-scroll", root), fitEl = $(".daf-fit", root);
      cur.lie = null; warm(); if (pick) requestAnimationFrame(drawPick); $$(".dt", daf).forEach((x) => x.removeAttribute("style"));
      if (!root.classList.contains("gem-daf")) { daf.removeAttribute("style"); fitEl.removeAttribute("style"); box.classList.remove("wide"); return; }
      const mid0 = box.scrollWidth > box.clientWidth + 2 ? (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth : 0.5, avail = box.clientWidth, z = sizeOf(), W0 = 700, small = avail < 560;
      // (larger or smaller by a pinch: the whole page, its lines as they were — on a phone laid out at one width and scaled)
      const fit = small ? (avail * z) / W0 : 1, w = small ? W0 : Math.round(avail * z);
      const f0 = Math.max(14.5, Math.min(21, (small ? W0 : avail) / 43)) * (small ? 1 : z), f = cur.data.mn ? f0 * 1.13 : f0, fs = f0 * 0.76, lg = Math.round(f * (opt("nikud") ? 1.62 : 1.45)), ls = Math.round(fs * 1.5);
      const gap = Math.round(w * 0.022), side = Math.round(w * 0.245);
      daf.style.cssText = `width:${w}px;--f:${f}px;--fs:${fs}px;--lg:${lg}px;--ls:${ls}px;--sw:${side - 6}px;` + (fit !== 1 ? `transform:scale(${fit});transform-origin:0 0;` : "");
      const right = $(".daf-page", root).classList.contains("am-a") ? "r" : "t";        // (Rashi is always on the inside of the page)
      const lay = (k) => { const el = $(`.dl-${k}`, daf); return { el, k, tp: $(".tp", el), md: $(".md", el), nd: $(".nd", el), dt: $(".dt", el), has: cur.data[k].length > 0, side: k === right ? "left" : "right" }; };
      const R = lay("r"), T = lay("t"), Gm = $(".dl-g", daf), gt = $(".dt", Gm), INF = 60000;
      const put = (el, fl, wd, h) => { el.style.cssText = `float:${fl};clear:${fl};width:${wd}px;height:${Math.max(0, h)}px;`; };
      const comm = (x, top, mid, end) => { put(x.tp, x.side, w / 2 + gap / 2, top); put(x.md, x.side, w - side, mid); put(x.nd, x.side, w / 2 + gap / 2, end); return x.has ? x.dt.offsetHeight : 0; };
      // (the room above the Gemara's first line is its own padding: Safari lit it up with that line, over Rashi and Tosfos)
      const main = (top, hr, ht) => { const a = right === "r" ? hr : ht, b = right === "r" ? ht : hr, off = top ? Math.round(top + gap * 0.5) : 0; put($(".tp", Gm), "right", w, 0); put($(".sr", Gm), "right", side + gap, a ? a + off : 0); put($(".sl", Gm), "left", side + gap, b ? b + off : 0); gt.style.paddingTop = off + "px"; return gt.offsetHeight; };
      for (const x of [R, T]) x.el.style.display = x.has ? "" : "none";
      const up = (h) => Math.ceil(h / ls) * ls;
      let top = R.has && T.has ? Math.min(4 * ls, up(comm(R, INF, 0, 0)), up(comm(T, INF, 0, 0))) : 0;
      let hr = R.has ? INF : 0, ht = T.has ? INF : 0, mE = 0, rE = 0, tE = 0;
      for (let i = 0; i < 6; i++) {
        mE = main(top, hr, ht); const mid = Math.max(0, mE - top + gap * 0.6);
        rE = comm(R, top, mid, INF); tE = comm(T, top, mid, INF);
        const nr = !R.has ? 0 : rE <= mE + 2 ? Math.max(0, rE - top + 2) : INF, nt = !T.has ? 0 : tE <= mE + 2 ? Math.max(0, tE - top + 2) : INF;
        if (nr === hr && nt === ht) break;
        if (i > 2 && ((nr === INF && hr < INF) || (nt === INF && ht < INF))) break;                        // (it ends just where the Gemara does)
        hr = nr; ht = nt;
      }
      const mid = Math.max(0, mE - top + gap * 0.6);
      if (R.has && T.has) { if (rE > mE && tE > mE) { if (rE <= tE) tE = comm(T, top, mid, rE - mE - gap * 0.6 + ls * 0.3); else rE = comm(R, top, mid, tE - mE - gap * 0.6 + ls * 0.3); } else if (rE > mE) rE = comm(R, top, mid, 0); else if (tE > mE) tE = comm(T, top, mid, 0); }
      else if (R.has && rE > mE) rE = comm(R, top, mid, 0); else if (T.has && tE > mE) tE = comm(T, top, mid, 0);
      const h = Math.max(mE, rE, tE) + 6; daf.style.height = h + "px"; daf.style.setProperty("--h", h + "px");
      // (what keeps a room free is no longer than the page itself)
      for (const dl of $$(".dl", daf)) { let left = h; const g0 = dl === Gm; for (const x of $$(".sp", dl)) { const n = Math.min(parseFloat(x.style.height) || 0, Math.max(0, left)); x.style.height = n + "px"; if (!g0 || x.classList.contains("tp")) left -= n; } }
      // (on a phone the whole page is made smaller; larger than the screen, it is moved sideways — its middle kept in the middle)
      fitEl.style.cssText = fit !== 1 || w !== avail ? `width:${Math.round(w * fit)}px;height:${Math.ceil(h * fit) + 2}px;` : "";
      const wide = w * fit > avail + 2; box.classList.toggle("wide", wide); if (wide) box.scrollLeft = mid0 * box.scrollWidth - box.clientWidth / 2;
    }
    /* ───────── highlighting words ─────────
       (the owner, 29 Dec 2026: "Highlighting the top line of the Gemara is near impossible", "Same with highlighting any part
       of rashi and Tosfos", "Still almost impossible to highlight things on top line of Gemara rashi tosfot") Done here, all
       of it, and not by the browser: the three texts lie side by side in one page, and Safari, with a finger or a pointer a
       hair over a first line or between two texts, took the beginning of one, or the whole of another. Whole words, from
       the one it began on to the one nearest the finger, always in the text it began in; over the first line it is still
       that line, past a line's end its last word. A finger is held a moment on a word, then drawn along; a mouse or a
       trackpad is pressed and drawn. Each end has a handle, to move it. */
    let pick = null;                      // { k: "g" | "r" | "t", i, j } — the first word and the last, by their number in that text
    let drag = null, pickAt = 0;          // while it's being drawn: { k, at: the word that stays, x, y, dx, dy, touch }
    const zOf = () => { const d = $(".gem .daf"); return d ? d.getBoundingClientRect().width / (d.offsetWidth || 1) || 1 : 1; };
    // the words of a text as they lie on the page, line by line, in the daf's own measure: { words: [{ i, l, a, b, L, R, ln }], lines: [{ mid, h, L, R, w }], p }
    const wordsOn = (k) => { const g = wordsBy(k); let r = g.next(); while (!r.done) r = g.next(); return r.value; };
    function* wordsBy(k) {
      const daf = $(".gem .daf"), el = daf && $(`.dt-${k}`, daf); if (!el || !cur) return null; const C = cur.lie || (cur.lie = {}); if (C[k] && C[k].el === el) return C[k];
      const z = zOf(), r = document.createRange(), words = [], lines = []; let ln = null, b0 = daf.getBoundingClientRect(), n0 = 0;
      for (const n of k === "g" ? [el] : $$(".gc", el)) {
        let t = "", c = 0; const at = []; for (const x of letters(n).list) for (let i = 0; i < x.t.data.length; i++) { t += x.t.data[i]; at.push([x.t, i, c]); if (isL(x.t.data[i])) c++; }
        for (const m of t.matchAll(/\S+/g)) {
          if (!/[א-ת]/.test(m[0])) continue; if (++n0 % 24 === 0) { yield; b0 = daf.getBoundingClientRect(); }
          const p = at[m.index], q = at[m.index + m[0].length - 1]; r.setStart(p[0], p[1]); r.setEnd(q[0], q[1] + 1); let c0 = r.getBoundingClientRect(); if (!c0.width) continue;
          if (ln && c0.height / z > ln.h * 1.8) c0 = [...r.getClientRects()].find((x) => x.width > 1) || c0;
          const mid = ((c0.top + c0.bottom) / 2 - b0.top) / z, h = c0.height / z, L = (c0.left - b0.left) / z, R = (c0.right - b0.left) / z;
          if (!ln || Math.abs(mid - ln.mid) > ln.h * .45) { ln = { mid, h, L, R, w: [] }; lines.push(ln); }
          const w = { i: words.length, l: k === "g" ? "g" : n.dataset.l, a: p[2], b: q[2] + (isL(q[0].data[q[1]]) ? 1 : 0), L, R, ln: lines.length - 1 }; words.push(w); ln.w.push(w); ln.L = Math.min(ln.L, L); ln.R = Math.max(ln.R, R);
        }
      }
      return (C[k] = { el, words, lines, p: parseFloat(getComputedStyle(el).lineHeight) || 30 });
    }
    /* measured ahead of being wanted, a few words at a time while nothing is being done: the first highlight on a daf waited for all of it
       (the owner, 31 Dec 2026: "In general the new highlight is very laggy") */
    let warmT = 0; function warm() {
      clearTimeout(warmT); const me = cur, C = cur && cur.lie; if (!me || drag) return; let g = null, ks = ["g", "r", "t"];
      const go = () => {
        if (cur !== me || cur.lie !== C || drag || !$(".gem .daf")) return; if (A.moving(400) || document.hidden) { warmT = setTimeout(go, 400); return; }
        const t = performance.now(); while (performance.now() - t < 5) { if (!g) { const k = ks.shift(); if (!k) return; g = wordsBy(k); } if (g.next().done) g = null; } warmT = setTimeout(go, 16);
      };
      warmT = setTimeout(go, 700);
    }
    // the word nearest a point of the screen — in the text k, or in whichever of them lies there → { k, w, d: how far off it is }
    function wordAt(x, y, k) {
      const daf = $(".gem .daf"); if (!daf || !cur) return null; const b = drag && drag.m ? drag.m.daf : daf.getBoundingClientRect(), z = drag && drag.m ? drag.m.z : zOf(), X = (x - b.left) / z, Y = (y - b.top) / z; let best = null, e = Infinity;
      for (const kk of k ? [k] : viewOf() === "text" ? [cur.tab || "g"] : ["g", "r", "t"]) {
        const W = wordsOn(kk); if (!W) continue;
        for (const q of W.lines) { const off = Math.abs(q.mid - Y), far = k ? 0 : Math.hypot(Math.max(0, q.L - X, X - q.R), Math.max(0, off - W.p / 2)), f = far * 1000 + off; if (f < e) { e = f; best = { k: kk, ln: q, d: far * z }; } }
      }
      if (!best) return null; let w = null, d = Infinity; for (const q of best.ln.w) { const f = Math.max(0, q.L - X, X - q.R); if (f < d) { d = f; w = q; } } return { k: best.k, w, d: best.d };
    }
    // where the daf lies on the screen; while a finger draws, asked once for each picture, before anything is changed
    const measure = () => { const box = $(".gem .daf-scroll"), d = $(".gem .daf"); if (!box || !d) return null; const r = d.getBoundingClientRect(), s = box.getBoundingClientRect(), z = zOf(); return { box, daf: r, z, ox: r.left - s.left + box.scrollLeft, oy: r.top - s.top + box.scrollTop }; };
    // drawn: a band along each line, and the two handles; only what is different from what's there is touched
    function drawPick() {
      const box = $(".gem .daf-scroll"); if (!box) return; const W = pick && wordsOn(pick.k), a = W && W.words[pick.i], b = W && W.words[pick.j]; let u = $(".hlx", box), t = $(".hly", box);
      if (!a || !b) { if (u) u.remove(); if (t) t.remove(); return; }
      const { ox, oy, z } = (drag && drag.m) || measure(), h = W.p * z; let k = 0;
      if (!u) { u = document.createElement("div"); u.className = "hlx"; u.setAttribute("aria-hidden", "true"); t = document.createElement("div"); t.className = "hly"; t.innerHTML = `<i data-h="0"></i><i data-h="1"></i>`; box.append(u, t); }
      const put = (el, css) => { if (el._c !== css) el.style.cssText = el._c = css; };
      for (let n = a.ln; n <= b.ln; n++, k++) { const q = W.lines[n], R = n === a.ln ? a.R : q.R, L = n === b.ln ? b.L : q.L; if (!u.children[k]) u.append(document.createElement("i")); put(u.children[k], `left:${(ox + L * z - 1).toFixed(1)}px;top:${(oy + q.mid * z - h / 2).toFixed(1)}px;width:${((R - L) * z + 2).toFixed(1)}px;height:${h.toFixed(1)}px`); }
      for (; k < u.children.length; k++) put(u.children[k], "display:none");
      const at = (el, x, ln) => put(el, `transform:translate(${(ox + x * z).toFixed(1)}px,${(oy + W.lines[ln].mid * z + h / 2).toFixed(1)}px);--h:${h.toFixed(1)}px`);
      at(t.children[0], a.R + 1 / z, a.ln); at(t.children[1], b.L - 1 / z, b.ln);
    }
    function setPick(k, i, j) { pick = { k, i: Math.min(i, j), j: Math.max(i, j) }; drawPick(); }
    // (the word a finger is on, over it, where it can be seen)
    function bubble(w) {
      let b = $("#gemBub"); if (!w || !drag || !drag.touch) { if (b) b.remove(); return; } if (!b) { b = document.createElement("div"); b.id = "gemBub"; b.className = "gem-bub he"; b.setAttribute("aria-hidden", "true"); document.body.append(b); }
      if (drag.w !== w) { b.textContent = heOf({ l: w.l, a: w.a, b: w.b }).replace(/<[^>]*>/g, ""); b._w = b.offsetWidth; b._h = b.offsetHeight; }
      const y = drag.y - b._h - 46; b.style.cssText = `left:0;top:0;transform:translate(${Math.max(8, Math.min(innerWidth - b._w - 8, drag.x - b._w / 2)).toFixed(0)}px,${(y < 6 ? drag.y + 46 : y).toFixed(0)}px)`;
    }
    // (what lies over the daf is put out of the way, and a mouse has its shape, by themselves — not by a rule for everything on the page, worked out for all of it each time)
    function picking(on) { let e = $("#hlShield"); for (const x of $$(".gem-strip, .gem-selbar")) x.style.visibility = on ? "hidden" : ""; if (!on) { if (e) e.remove(); } else if (!e && !drag.touch) { e = document.createElement("div"); e.id = "hlShield"; document.body.append(e); } }
    function beginPick(x, y, from, touch, off) {
      closeView(); if (!$("#gemSel")) sel = null; drag = { k: from.k, at: from.i, x, y, dx: off ? off[0] : 0, dy: off ? off[1] : 0, touch, raf: 0, w: null, m: null }; picking(true); stepPick();
    }
    function movePick(x, y) { if (!drag) return; drag.x = x; drag.y = y; if (!drag.raf) drag.raf = requestAnimationFrame(stepPick); }
    // once for each picture on the screen, however often the finger is heard of
    function stepPick() {
      if (!drag) return; drag.raf = 0; const v = drag.v || (drag.v = scr().getBoundingClientRect()), t = v.top + 22, f = v.bottom - 22, d = drag.y < t ? drag.y - t : drag.y > f ? drag.y - f : 0; let on = false;
      // (at the edge of what's seen, the daf goes on under it)
      if (d) { const y0 = topY(); scr().scrollTop += Math.max(-16, Math.min(16, d / 2.5)); on = Math.abs(topY() - y0) >= .5; }
      drag.m = measure(); const q = wordAt(drag.x - drag.dx, drag.y - drag.dy, drag.k);
      if (q) { bubble(q.w); if (drag.w !== q.w) { drag.w = q.w; setPick(drag.k, drag.at, q.w.i); } }
      if (on && drag && !drag.raf) drag.raf = requestAnimationFrame(stepPick);
    }
    function endPick() { if (!drag) return; if (drag.raf) { cancelAnimationFrame(drag.raf); drag.raf = 0; stepPick(); cancelAnimationFrame(drag.raf); } drag = null; bubble(null); pickAt = performance.now(); picking(false); selBar(); }
    // where a handle is taken hold of: how far from the end it moves, so that the words stay to be seen over the finger
    function grip(h, x, y) { const W = wordsOn(pick.k), w = W.words[+h.dataset.h ? pick.j : pick.i], b = $(".gem .daf").getBoundingClientRect(), z = zOf(), q = W.lines[w.ln]; return { from: { k: pick.k, i: +h.dataset.h ? pick.i : pick.j }, off: [x - (b.left + (+h.dataset.h ? w.L + 2 : w.R - 2) * z), y - (b.top + q.mid * z)] }; }
    function wirePick(page) {
      const ready0 = (e) => cur && !e.target.closest("a, button, input");
      // a mouse, a trackpad
      page.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "touch" || (e.pointerType === "pen" && "ontouchstart" in window) || e.button || !ready0(e)) return;
        const h = pick && e.target.closest(".hly i"), x0 = e.clientX, y0 = e.clientY, g = h ? grip(h, x0, y0) : null, q = g ? null : wordAt(x0, y0); if (!g && (!q || q.d > 46)) return;
        const far = e.shiftKey && pick && q && q.k === pick.k; if (far) { const at = Math.abs(q.w.i - pick.i) > Math.abs(q.w.i - pick.j) ? pick.i : pick.j; beginPick(x0, y0, { k: q.k, i: at }, false); }
        if (g) beginPick(x0, y0, g.from, false, g.off);
        const move = (m) => { if (!(m.buttons & 1) && m.type !== "pointerup") { up(); return; } if (!drag) { if (Math.hypot(m.clientX - x0, m.clientY - y0) < 4) return; closeSel(); beginPick(m.clientX, m.clientY, { k: q.k, i: q.w.i }, false); return; } movePick(m.clientX, m.clientY); };
        const up = () => { for (const t of ["pointermove", "mousemove"]) window.removeEventListener(t, move, true); for (const t of ["pointerup", "mouseup", "pointercancel"]) window.removeEventListener(t, up, true); endPick(); };
        for (const t of ["pointermove", "mousemove"]) window.addEventListener(t, move, true); for (const t of ["pointerup", "mouseup", "pointercancel"]) window.addEventListener(t, up, true);
      });
      page.addEventListener("dblclick", (e) => { if (!ready0(e)) return; const q = wordAt(e.clientX, e.clientY); if (!q || q.d > 14) return; closeStrip(); setPick(q.k, q.w.i, q.w.i); pickAt = performance.now(); selBar(); });
      // a finger: held a moment
      let T = 0, at = null; const off = () => { clearTimeout(T); at = null; };
      page.addEventListener("touchstart", (e) => {
        off(); if (e.touches.length !== 1) { if (drag) endPick(); return; } if (!ready0(e)) return; const t = e.touches[0], x = t.clientX, y = t.clientY, h = pick && e.target.closest(".hly i");
        if (h) { const g = grip(h, x, y); beginPick(x, y, g.from, true, g.off); return; }
        at = [x, y]; T = setTimeout(() => { const q = at && wordAt(x, y); at = null; if (!q || q.d > 46) return; closeSel(); beginPick(x, y, { k: q.k, i: q.w.i }, true); }, 280);
      }, { passive: true });
      page.addEventListener("touchmove", (e) => {
        const t = e.touches[0]; if (drag && drag.touch) { if (e.cancelable) e.preventDefault(); movePick(t.clientX, t.clientY); return; }
        if (at && Math.hypot(t.clientX - at[0], t.clientY - at[1]) > 9) off();
      }, { passive: false });
      for (const ev of ["touchend", "touchcancel"]) page.addEventListener(ev, (e) => { off(); if (!drag || !drag.touch) return; if (e.cancelable) e.preventDefault(); endPick(); }, { passive: false });
      page.addEventListener("contextmenu", (e) => { if (drag || at) e.preventDefault(); });
    }
    /* laid out again when the room for it changes (the screen turned, the split screen opened or its bar moved): at once, before anything is
       drawn, with the word that was at the top of what's seen at the same height on the screen (the owner, 30 Dec 2026: "Again things
       jumping around when changing modes split to full changing width"). See STILL in app.js, which says when */
    let ro = null, roT = 0, roRoot = null, roW = 0, slow = 0, lastFit = 0, spotA = null, spotT = 0;
    const snug = (root) => { const w = root.clientWidth; root.classList.toggle("tight", w < 500); };
    function noteSpot(dn = 66) { clearTimeout(spotT); if (!cur || innerHeight < 80 || A.paneShut() || !$(".gem-box")) return; const at = topWord(dn); spotA = at ? Object.assign(at, { y: at.y + boxTop() + A.frameTop() }) : { top: 1 }; }
    // (the word noted is still in sight, and nothing has moved: only its height, noted again)
    function sameSpot() { const at = spotA; if (!at || at.top || !cur || !$(".gem-box")) return !!at && !!at.top && topY() < 8; const W = wordsOn(at.k), w = W && W.words[at.i], y = w ? $(".gem .daf").getBoundingClientRect().top + W.lines[w.ln].mid * zOf() : -1; return y > boxTop() + 2 && y < innerHeight - 60; }
    const noteSoon = () => { if (A.holding()) return; clearTimeout(spotT); spotT = setTimeout(() => noteSpot(), 140); };
    function toSpot() {
      const at = spotA; if (!at || !cur) return; if (at.top) { if (topY() > 0 && topY() < 40) goY(0); return; }
      const W = wordsOn(at.k), w = W && W.words[at.i]; if (!w) return; const want = Math.max(boxTop() + 4, at.y - A.frameTop()), d = $(".gem .daf").getBoundingClientRect().top + W.lines[w.ln].mid * zOf() - want; if (Math.abs(d) > .6) scr().scrollTop += d;
    }
    function refit() {
      const root = roRoot, w = root && root.isConnected ? root.clientWidth : 0; if (!cur || !w || innerHeight < 80 || A.paneShut()) return;
      if (Math.abs(w - roW) >= 2) { const t0 = performance.now(); roW = w; snug(root); if (!dev.view && !root.classList.contains("gem-" + viewOf())) draw(); else layout(); slow = Math.min(260, (performance.now() - t0) * 1.4); lastFit = performance.now(); }
      toSpot();
    }
    function watch(root) {
      roRoot = root; roW = root.clientWidth; const b = $(".gem-box", root); if (b) b.addEventListener("scroll", noteSoon, { passive: true }); noteSoon();
      if (!window.ResizeObserver) return; if (ro) ro.disconnect();
      // (a window being dragged wider: as often as it can be laid out)
      ro = new ResizeObserver(() => { if (!root.isConnected) { ro.disconnect(); return; } if (Math.abs(root.clientWidth - roW) < 2) return; clearTimeout(roT); if (performance.now() - lastFit < slow) roT = setTimeout(refit, slow); else refit(); });
      ro.observe(root);
    }

    /* ───────── tapping ───────── */
    function pieceAt(e) {
      const el = e.target.closest(".st, .gap, .gc[data-k]");
      if (!el || !el.dataset.k) { const q = wordAt(e.clientX, e.clientY); return (q && q.d < 13 && (cur.pieces[q.w.l] || []).find((p) => p.a <= q.w.a && q.w.a < p.b)) || null; }      // (between the lines: the words beside the finger)
      const [l, i] = el.dataset.k.split("."); return (cur.pieces[l] || [])[+i] || null;
    }
    function wire(root) {
      const daf = $(".daf-page", root);
      wirePick(daf); pinch(root);
      daf.addEventListener("click", (e) => {
        if (e.target.closest("a, button") || performance.now() - pickAt < 160) return;
        if (pick) { closeSel(); return; }                    // (a tap anywhere lets go of what's highlighted)
        if (e.target.tagName === "IMG") { showPic(e.target); return; }
        const pq = e.target.closest("[data-pq]"); if (pq) { openPq(pq); return; }
        const p = pieceAt(e); if (!p || (cur.act && cur.act.key === p.key)) { closeStrip(); return; }
        act(p);
      });
      root.addEventListener("click", (e) => {
        if (pick && performance.now() - pickAt > 160 && e.target.closest(".gem-box") && !e.target.closest(".daf-page")) closeSel();
        const go = e.target.closest(".gn-b"); if (go && cur.act && !e.metaKey && !e.ctrlKey) { e.preventDefault(); step(+go.dataset.turn); return; }
        const b = e.target.closest("button"); if (!b || !root.contains(b)) return;
        if (b.hasAttribute("data-view")) { viewPanel(); return; }
        if (b.hasAttribute("data-cp") || b.hasAttribute("data-cbc") || b.hasAttribute("data-cbx")) { gatherTap(b); return; }
        if (b.hasAttribute("data-bm")) { const l = store.get("gembm", []), on = marked(); store.set("gembm", on ? l.filter((x) => !(x.m === cur.m && x.d === cur.d)) : l.concat({ m: cur.m, d: cur.d, t: Date.now() })); b.classList.toggle("on", !on); b.setAttribute("aria-pressed", String(!on)); toast(on ? "Bookmark removed" : "Bookmarked"); return; }
        if (b.dataset.tab) { tab(b.dataset.tab); return; }
        if (b.hasAttribute("data-pick")) openPick(cur.m);
      });
      // a swipe across turns the amud (the next one to the left, as in the sefer)
      let x0 = null, y0 = 0, t0 = 0;
      daf.addEventListener("touchstart", (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
      daf.addEventListener("touchend", (e) => {
        if (x0 == null || Date.now() - t0 > 600) return; const dx = e.changedTouches[0].clientX - x0, dy = Math.abs(e.changedTouches[0].clientY - y0); x0 = null;
        if (pick || drag || performance.now() - pickAt < 300 || Math.abs(dx) < 90 || dy > 45 || (window.visualViewport && visualViewport.scale > 1.05) || $(".daf-scroll.wide", root)) return;
        turn(dx > 0 ? 1 : -1);
      }, { passive: true });
    }
    // a drawing of the Rambam's, tapped: large
    function showPic(im) {
      let ov = $("#gemPic");
      if (!ov) {
        ov = document.createElement("div"); ov.id = "gemPic"; ov.className = "overlay"; ov.hidden = true;
        ov.innerHTML = `<div class="dialog gem-pic" role="dialog" aria-modal="true" aria-label="Drawing"><button class="icon-btn" type="button" data-x aria-label="Close">✕</button><img alt="ציור"></div>`;
        document.body.append(ov); ov.addEventListener("click", () => A.closeAllDialogs());
      }
      const x = $("img", ov), w = +im.getAttribute("width") || im.naturalWidth || 300, h = +im.getAttribute("height") || im.naturalHeight || 300; x.src = im.src; x.width = w; x.height = h; x.style.width = `min(100%, ${Math.round(w * Math.min(3, Math.max(1, 640 / w)))}px, ${(76 * w / h).toFixed(1)}vh)`;
      closeStrip(); A.openDialog("#gemPic");
    }
    /* larger and smaller by a pinch (the owner, 29 Dec 2026: "Instead of zoom buttons, remove them and allow regular zooming and
       shrinking by pinch and sideways scroll when required"): two fingers on the page, or a pinch on a trackpad. The page
       grows under the fingers and is laid out at that size when they're lifted, the same words where they were; wider than
       the screen, it scrolls sideways. In the text view the letters grow */
    function pinch(root) {
      let q = null, T = 0, two = false;
      const fitEl = () => $(".daf-fit", root), lim = () => (viewOf() === "text" ? [.7, 2.4] : [.5, 3.2]);
      const begin = (x, y) => { const b = fitEl().getBoundingClientRect(); q = { z: sizeOf(), s: 1, x, y, fx: (x - b.left) / b.width, fy: (y - b.top) / b.height }; closeSel(); fitEl().style.transformOrigin = `${x - b.left}px ${y - b.top}px`; };
      const at = (s, x, y) => { if (!q) return; const [lo, hi] = lim(); q.s = Math.max(lo / q.z, Math.min(hi / q.z, s)); q.dx = x == null ? 0 : x - q.x; q.dy = y == null ? 0 : y - q.y; fitEl().style.transform = `translate(${q.dx}px,${q.dy}px) scale(${q.s})`; };
      const end = () => {
        if (!q) return; const me = q; q = null; let z = me.z * me.s; if (Math.abs(z - 1) < .05) z = 1; const el = fitEl(); if (!el) return; el.style.transform = ""; el.style.transformOrigin = "";
        setDev(viewOf() === "text" ? "size" : "zoom", Math.round(z * 100) / 100); root.style.setProperty("--gz", sizeOf()); layout();
        const b = el.getBoundingClientRect(), box = $(".daf-scroll", root); box.scrollLeft += b.left + me.fx * b.width - me.x - (me.dx || 0); scr().scrollTop += b.top + me.fy * b.height - me.y - (me.dy || 0);
      };
      const mid = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)]; let d0 = 1;
      root.addEventListener("touchstart", (e) => { if (e.touches.length !== 2) return; two = true; const [x, y, d] = mid(e.touches); d0 = d || 1; begin(x, y); }, { passive: true });
      root.addEventListener("touchmove", (e) => { if (!two || e.touches.length !== 2) return; if (e.cancelable) e.preventDefault(); const [x, y, d] = mid(e.touches); at(d / d0, x, y); }, { passive: false });
      for (const ev of ["touchend", "touchcancel"]) root.addEventListener(ev, (e) => { if (two && e.touches.length < 2) { two = false; end(); } }, { passive: true });
      // (Safari on a Mac: gesture events; the others: the wheel with ctrl)
      root.addEventListener("gesturestart", (e) => { e.preventDefault(); if (!two) begin(e.clientX, e.clientY); });
      root.addEventListener("gesturechange", (e) => { e.preventDefault(); if (!two) at(e.scale); });
      root.addEventListener("gestureend", (e) => { e.preventDefault(); if (!two) end(); });
      root.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); if (!q) begin(e.clientX, e.clientY); at(q.s * Math.exp(-e.deltaY * (e.deltaMode ? .05 : .008))); clearTimeout(T); T = setTimeout(end, 180); }, { passive: false });
    }
    /* a daf's own page never scrolls: when an iPad's keyboard has gone, or the page came here still zoomed, Safari can leave it a little off what's on
       the screen, and it is put back, once all is still. (On every other page this sent you to the top a moment after Safari's bar folded away: the owner,
       30 Dec 2026, "scrolling down quickly on any page can jump you to the top".) It used to be measured, and the foot of the daf moved by as much —
       wrongly measured, that pushed the end of the daf and the bar under it off the screen: the owner, 31 Dec 2026, "sometimes scrolling down hides the
       bottom eg, like pushing paper downwards into a folder" */
    let footT = 0;
    const onDaf = () => document.body.dataset.view === "daf" && !!$(".gem-box");
    function footSoon() {
      clearTimeout(footT); if (!onDaf()) return;
      footT = setTimeout(() => {
        const v = window.visualViewport, e = document.activeElement; if (!onDaf() || (e && (e.isContentEditable || /^(INPUT|TEXTAREA|SELECT|IFRAME)$/.test(e.tagName)))) return;
        if (scrollX || scrollY) window.scrollTo(0, 0); else if (v && v.scale < 1.02 && v.offsetTop > 1) { window.scrollTo(0, 1); window.scrollTo(0, 0); }
      }, 240);
    }
    // (come from a page Safari had zoomed: back to its own size)
    function unzoom() { const v = window.visualViewport, m = document.querySelector('meta[name="viewport"]'); if (!v || v.scale < 1.02 || !m || /maximum-scale/.test(m.content)) return; const c0 = m.content; m.content = c0 + ", maximum-scale=1"; setTimeout(() => { m.content = c0; footSoon(); }, 400); }
    if (window.visualViewport) { visualViewport.addEventListener("resize", footSoon); visualViewport.addEventListener("scroll", footSoon); window.addEventListener("resize", footSoon); document.addEventListener("focusout", () => { if (document.body.dataset.view === "daf") for (const t of [0, 420, 900]) setTimeout(footSoon, t); }); }
    // (Safari's own zoom of the whole page isn't wanted on a daf)
    for (const ev of ["gesturestart", "gesturechange"]) document.addEventListener(ev, (e) => { if (document.body.dataset.view === "daf" && e.cancelable) e.preventDefault(); }, { passive: false });
    const turn = (dir, pend) => { const n = num(cur.d) + dir; if (!has(cur.m, n)) return false; if (pend) cur.pend = { lane: pend, dir }; location.hash = hash(cur.m, amud(n)); return true; };
    function tab(k) { closeSel(); cur.lie = null; cur.tab = k; warm(); const pg = $(".daf-page"); if (pg) pg.dataset.tab = k; $$(".gem-tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === k))); }
    /* how the page looks, in one place: a button in the bar under the page opens it (the owner, 29 Dec 2026: "in general
       clean up more UI") — the row of buttons that was over every daf */
    function closeView() { const x = $("#gemView"); if (!x) return false; x.remove(); const b = $(".gem-nav [data-view]"); if (b) b.setAttribute("aria-expanded", "false"); return true; }
    const viewHTML = () => {
      const v = viewOf(), z = sizeOf(), sw = (k, he, en, on) => `<label class="toggle"><span><span class="he">${he}</span><small>${en}</small></span><input type="checkbox" data-o="${k}"${on ? " checked" : ""}></label>`;
      return `<div class="gv-card" role="dialog" aria-label="How the page looks">
        ${kinds(cur.m).length > 1 ? `<div class="gv-row">${kinds(cur.m).reduce((t, [k, h]) => t + `<button type="button" data-twin="${k}" class="${kindOf(cur.m) === k ? "on" : ""}" aria-pressed="${kindOf(cur.m) === k}">${h}</button>`, `<span class="gv-seg" role="group" aria-label="${kinds(cur.m).map((x) => x[2]).join(", ")}">`)}</span></div>` : ""}
        <div class="gv-row"><span class="gv-seg" role="group" aria-label="Layout"><button type="button" data-v="daf" class="${v === "daf" ? "on" : ""}">צורת הדף</button><button type="button" data-v="text" class="${v === "text" ? "on" : ""}">טקסט</button></span></div>
        ${TO(cur.m) ? "" : sw("nikud", "ניקוד", "Nikud", opt("nikud"))}${sw("punct", "פיסוק", "Punctuation", pMode() === "all")}${pMode() === "all" ? "" : sw("mine", "רק הפיסוק שלי", "Only my punctuation", pMode() === "mine").replace('class="toggle"', 'class="toggle sub"')}${sw("en", "תרגום", "English", opt("en"))}${opt("en") && !TO(cur.m) ? sw("expl", "ביאור", "Explanation", opt("expl")).replace('class="toggle"', 'class="toggle sub"') : ""}${sw("lines", "קווים בין השלבים", "Lines between stages", opt("lines"))}${sw("colors", "צבעי השלבים", "Stages in colour", opt("colors"))}
        <button type="button" class="gv-all" data-gset>Kinds of stage, and all the Talmud settings ›</button></div>`;
    };
    function viewPanel() {
      if (closeView()) return;
      const el = document.createElement("div"); el.id = "gemView"; el.className = "gem-view"; el.innerHTML = viewHTML(); document.body.append(el);
      const b0 = $(".gem-nav [data-view]"); if (b0) b0.setAttribute("aria-expanded", "true");
      el.addEventListener("change", (e) => {
        const k = e.target.dataset.o; if (!k) return; const on = e.target.checked;
        if (k === "punct") setOpt("punct", on ? true : G().pmine ? "mine" : false); else if (k === "mine") { settings.gem = Object.assign({}, G(), { pmine: on, punct: on ? "mine" : false }); saveSettings(); } else setOpt(k, on);
        if (k === "punct" || k === "mine" || k === "en") el.innerHTML = viewHTML(); redraw(k === "mine" ? "punct" : k);
      });
      el.addEventListener("click", (e) => {
        if (e.target === el) { closeView(); return; }
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.twin) { closeView(); if (kindOf(cur.m) !== b.dataset.twin) toTwin(b.dataset.twin); return; }
        if (b.dataset.v) { const y = $(".daf-page"); setDev("view", b.dataset.v); cur.tab = "g"; draw(); if (y) goY(0); el.innerHTML = viewHTML(); }
        else if (b.hasAttribute("data-gset")) { closeView(); A.openSettings("gemara"); }
      });
    }
    /* a masechet's Gemara and its Mishnah: from an amud to the mishnah it is on — the first that begins on it, or the one before —
       and from a mishnah to its place in the Gemara */
    async function toTwin(k) {
      const m = cur.m, d = cur.d, t = inKind(m, k); if (!t) return; setMode(k); let D = {};
      /* (the Tosefta's perakim are its own — its fourth of Berachos is the Mishnah's sixth: tools/build_tosefta.py worked out which goes with which) */
      // (the Yerushalmi goes by the perek and the halacha, each beginning with its mishnah: nearly always the Mishnah's own number)
      if (YE(m) || YE(t)) {
        if (YE(m)) {
          const [p, h] = halNow();
          if (MI(t)) { if (TO(t)) { const [x, q] = (IDX.of[m.slice(11)] || [])[p - 1] || [t.slice(8), 1]; location.hash = hash("tosefta-" + x, pageAt("tosefta-" + x, q, 1)); return; } const l = M(t).pg.filter((x) => x[0] === p), v = Math.min(h, l.length ? l[l.length - 1][2] : 1); location.hash = hash(t, pageAt(t, p, v), v); return; }
          let D = {}; try { D = await getJSON(`${dirOf(inKind(m, "m"))}/daf.json`); } catch {} let x = null; for (let k = h; k > 0 && !x; k--) x = D[`${p}:${k}`]; location.hash = hash(t, x ? x[0] : M(t).from); return;
        }
        let at = null; if (TO(m)) at = [M(m).mp[pgOf(m, d)[0] - 1] || 1, 1]; else if (MI(m)) { const g = pgOf(m, d); at = [g[0], cur.mv || g[1]]; } else { let D = {}; try { D = await getJSON(`${dirOf(inKind(m, "m"))}/daf.json`); } catch {} const l = Object.entries(D).map(([k, [x]]) => [k, num(x)]).filter((x) => x[1] <= num(d)).sort((x, y) => x[1] - y[1]).pop(); at = l ? l[0].split(":").map(Number) : [1, 1]; }
        location.hash = `#${t}-${at[0]}-${Math.min(at[1], (M(t).ha[at[0] - 1] || [1]).length)}`; return;
      }
      const base = m.replace(/^(?:mishnah|tosefta)-/, "").replace(/^kelim-.*/, "kelim"), mp = TO(m) ? M(m).mp[pgOf(m, d)[0] - 1] || 1 : 0;
      const toTos = (p) => { const [x, q] = (IDX.of[base] || [])[p - 1] || [t.slice(8), 1]; location.hash = hash("tosefta-" + x, pageAt("tosefta-" + x, q, 1)); };
      if (TO(t) && MI(m)) { toTos(pgOf(m, d)[0]); return; } if (TO(m) && k === "m") { location.hash = hash(t, pageAt(t, mp, 1)); return; }
      try { D = await getJSON(`${dirOf(inKind(m, "m"))}/daf.json`); } catch { toast("That couldn’t be loaded — check the connection"); return; }
      if (MI(t)) {
        const l = Object.entries(D).map(([k, [x, s]]) => ({ k: k.split(":").map(Number), n: num(x), s })).sort((x, y) => x.n - y.n || x.s - y.s), n = num(d), x = l.find((y) => y.n === n) || l.filter((y) => y.n < n).pop() || l[0];
        if (TO(t)) { toTos(x ? x.k[0] : 1); return; } if (x) location.hash = hash(t, pageAt(t, x.k[0], x.k[1]), x.k[1]); return;
      }
      // (the mishnah tapped; the one the page was opened at, while it's in sight; or the one at the top)
      const g = pgOf(m, d), w = topWord(), a = cur.act && cur.act.l === "g" ? cur.act : w && w.k === "g" ? wordsOn("g").words[w.i] : null, on = cur.mv && $$(".gem .gs").find((y) => mnAt(cur.data, +y.dataset.n) === cur.mv), r = on && on.getBoundingClientRect(), t0 = boxTop();
      const v = r && !cur.act && r.bottom > t0 + 20 && r.top < t0 + scr().clientHeight * .7 ? cur.mv : a ? mnOf(m, d, cur.data, a.a, a.a + 1)[1] : g[1]; let x = mp ? D[`${mp}:1`] : null; if (!mp) for (let k = v; k > 0 && !x; k--) x = D[`${g[0]}:${k}`];
      if (!x) x = Object.values(D)[0]; const S = segsOf(await amudData(t, x[0]))[x[1]]; location.hash = `${hash(t, x[0])}${S ? `-w${S[0]}x${S[1]}` : ""}`;
    }
    // a setting changed: the words again, or only how they look
    function redraw(k) {
      if (!cur || !$(".gem")) return; const at = topWord(), a = cur.act;
      if (k === "colors" || k === "lines" || k === "en" || k === "expl") { $(".gem").classList.toggle("colors", !!opt("colors")); $(".gem").classList.toggle("lines", !!opt("lines")); if (a) act(a); return; }
      draw(); putWord(at); if (a) { const p = (cur.pieces[a.l] || []).find((x) => x.a === a.a); if (p) act(p); }
    }
    const seq = (lane) => { const k = lane[0]; return k === "g" ? cur.pieces.g || [] : cur.data[k].flatMap((_, i) => cur.pieces[k + i] || []); };

    /* ───────── the strip under the page: your translation of the piece tapped ───────── */
    /* the arrows at the foot (the owner, 29 Dec 2026: "When you have a stage clicked on (even if its not defined) arrows should
       take you to the next/ previous stage, otherwise; amud"): with a piece tapped — a stage, what's between stages, a
       Rashi, a Tosfos — the next one and the one before, and past the last of them on to the next amud; otherwise the
       amudim. The arrow keys do the same. */
    function feet() {
      const p = cur && cur.act, s = p ? seq(p.l) : [], i = p ? s.indexOf(p) : -1, n = cur ? num(cur.d) : 0; if (!cur) return;
      $$(".gem .gn-b").forEach((b) => {
        const dir = +b.dataset.turn, st = !!(p && s[i + dir]), am = has(cur.m, n + dir), t = $(".he", b);
        b.classList.toggle("off", !st && !am); b.classList.toggle("st-go", st); t.innerHTML = st ? esc(shortNm(p.l, cur.m)) : am ? footNm(amud(n + dir), cur.m) : dir > 0 ? "הבא" : "הקודם";
        const what = p && p.l !== "g" ? enNm(p.l, cur.m) : "stage"; b.title = `${dir > 0 ? "Next" : "Previous"} ${st ? what : TO(cur.m) ? "perek" : MI(cur.m) ? "page" : "amud"}`; b.setAttribute("aria-label", b.title);
      });
    }
    function closeStrip() { const s = $("#gemStrip"); if (s) s.remove(); if (cur) { cur.act = null; feet(); } $$(".gem .on-piece").forEach((x) => x.classList.remove("on-piece")); $$(".gem .rel").forEach((x) => x.classList.remove("rel")); unlight(); document.body.classList.remove("gem-open"); }
    const heOf = (p) => {                                   // the words of a piece on this amud
      const L = letters(laneEl(p.l)), s = atStart(L, p.a), e = atEnd(L, p.b); if (!s || !e) return "";
      const r = document.createRange(); r.setStart(s.t, s.o); r.setEnd(e.t, e.o); return rangeText(r).replace(/\s+/g, " ").trim();
    };
    // (the words of its parts on other amudim, there before Copy is tapped: an iPad copies only within the tap)
    const ready = (l) => l.forEach((p) => p.st && p.st.ps.length > 1 && p.st.ps.forEach((x) => { if (x.d !== cur.d) amudData(p.st.m, x.d).catch(() => {}); }));
    async function heFull(p) { const { pv, nx } = runOf(p); return pv || nx ? [pv && pv.he, heOf(p), nx && nx.he].filter(Boolean).join(" ") : !p.st || p.st.ps.length < 2 ? heOf(p) : heParts(p.st); }      // …and of its parts on other amudim
    async function heParts(st) {
      const out = []; for (const x of st.ps) {
        const data = await amudData(st.m, x.d), el = document.createElement("div"); el.innerHTML = laneOf(data, await puOf(st.m, x.d), x.l);
        const L = letters(el), s = atStart(L, x.a), e = atEnd(L, x.b); if (!s || !e) continue; const r = document.createRange(); r.setStart(s.t, s.o); r.setEnd(e.t, e.o); out.push(rangeText(r).replace(/\s+/g, " ").trim());
      }
      return out.join(" ");
    }
    const laneName = (l) => laneNm(l, cur.data, cur.m);
    /* ── a comment's own words in the Gemara: its dibbur hamatchil found word by word, so that what lights up is those
       words and no part of the next (the owner, 29 Dec 2026). Spelt with or without ו / י, a letter in front (וזה — זה), a
       word in short (כו׳, א״ר, ק״ש) or the censor's (עובד כוכבים — גוי) are the same word; כו׳ passes over what it leaves out.
       Over all of Shas: 98% of 145,000 found ── */
    const MARKS = /[\u0591-\u05bd\u05bf-\u05c7]/g;
    const WORD = /[א-ת](?:[\u0591-\u05bd\u05bf-\u05c7'׳"״]*[א-ת])*['׳]?/g;
    const plain = (h) => String(h || "").replace(/<br\s*\/?>/g, " ").replace(/<[^>]*>/g, "").replace(/&[a-z#0-9]+;/gi, " ");
    // a text's words: w its letters, a–b the letters it covers (counted from n0), ab: written short (כו׳, א״ר)
    function wordsOf(h, n0 = 0) {
      const t = plain(h).replace(/\u05be/g, " "), out = []; let at = 0, n = n0; const cnt = (s) => { let k = 0; for (const c of s) if (c >= "\u05d0" && c <= "\u05ea") k++; return k; };
      for (const m of t.matchAll(WORD)) { n += cnt(t.slice(at, m.index)); const w = m[0].replace(/[^א-ת]/g, ""); out.push({ w, a: n, b: n + w.length, ab: /["״'׳]/.test(m[0].replace(MARKS, "")), q: /["״]/.test(m[0]) }); n += w.length; at = m.index + m[0].length; }
      n += cnt(t.slice(at)); out.n = n; return out;
    }
    const FIN = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
    const sk = new Map();
    // the word without what is spelt either way: ו and י inside it, ם / ן and א / ה at its end
    function skel(w) { let s = sk.get(w); if (s === undefined) { const x = [...w]; let e = x[x.length - 1]; if (e === "ם" || e === "ן") e = "N"; else if (e === "ה" || e === "א") e = "A"; else e = FIN[e] || e; s = (x.length > 1 ? x[0] + x.slice(1, -1).filter((c) => c !== "ו" && c !== "י").join("") : "") + (x.length > 2 && (e === "ו" || e === "י") ? "" : e); if (sk.size > 60000) sk.clear(); sk.set(w, s); } return s; }
    function lev1(a, b) {                                        // one letter different, more or less
      if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
      const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x.length > 1 && x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
    }
    const SYN = { עובד: "גוי|נכרי", עובדי: "גוים|נכרים|גויים|נכריים", כוכבים: "זרה|גוי|גוים", עכום: "גוי|נכרי|גוים|נכרים", תרתי: "תרי", תרי: "תרתי", משום: "מפני", מפני: "משום", שס: "תלמודא|גמרא", השס: "תלמודא|גמרא", נכרי: "גוי", נכרים: "גוים", נכרית: "גויה", אינון: "נינהו", נינהו: "אינון" };
    const NUM = { א: "אחד|אחת|ראשון|ראשונה", ב: "שני|שתי|שנים|שתים|שניה|תרי|תרתי", ג: "שלש|שלשה|שלוש|שלושה|שלישי|שלישית|תלתא|תלת", ד: "ארבע|ארבעה|רביעי|רביעית|ארבעא", ה: "חמש|חמשה|חמישה|חמישי|חמישית|חמשא", ו: "שש|ששה|ששי|שישה|שיתא", ז: "שבע|שבעה|שביעי|שביעית|שבעא", ח: "שמונה|שמיני|שמנה|תמניא", ט: "תשע|תשעה|תשיעי", י: "עשר|עשרה|עשירי|עשרים" };
    function sim(d, g) {                                         // a word of the dibbur hamatchil (d), one of the Gemara (g): 0 – 1
      const x = d.w, y = g.w; if (x === y) return 1;
      if (d.ab && !d.q) {                                        // אמרי׳, ר׳, ג׳
        if (x.length === 1 && NUM[x] && NUM[x].split("|").includes(y)) return .9;
        if (y.startsWith(x) && (x.length > 1 || "רדהאפ".includes(x))) return x.length > 1 ? .95 : .75;
        if (x.length > 2 && skel(y).startsWith(skel(x).replace(/[NA]$/, ""))) return .8;
      }
      if (SYN[x] && SYN[x].split("|").includes(y)) return .85; if (SYN[x.slice(1)] && x[0] === y[0] && SYN[x.slice(1)].split("|").includes(y.slice(1))) return .8;
      const s = skel(x), z = skel(y); if (s === z && s.length > 1) return .92; if (s === z && x.length > 1 && y.length > 1) return .8;
      const lo = x.length < y.length ? x : y, hi = lo === x ? y : x, dl = hi.length - lo.length;
      if (dl && dl < 4 && lo.length > 1 && /^[ודהבכלמש]+$/.test(hi.slice(0, dl)) && hi.endsWith(lo)) return lo.length > 2 ? .85 : .65;
      if (lo.length > 2) { for (const p of [1, 2]) if (/^[ודהבכלמש]+$/.test(hi.slice(0, p)) && skel(hi.slice(p)) === skel(lo)) return .78; }
      if (lo.length > 3 && lev1(x, y)) return .72;
      if (lo.length > 2 && s.length > 2 && z.length > 2 && lev1(s, z)) return .6;
      return 0;
    }
    // a word written by its first letters (א״ר, ק״ש, אע״פ, ואב״א) over the r words of the Gemara from k → how well
    function initials(x, G, k, r) {
      if (k + r > G.length) return 0; let best = 0;
      const go = (i, j, s) => { if (j === r) { if (i === x.length) best = Math.max(best, s / r); return; } const y = G[k + j].w; for (let n = 1; n <= Math.min(4, x.length - i - (r - j - 1)); n++) { if (y[n - 1] !== x[i + n - 1]) break; go(i + n, j + 1, s + 1); } };
      go(0, 0, 0); return best ? .9 : 0;
    }
    const ETC = /^(?:ו?כו|ו?גו|ו?כול|ו?כולי)$/, SOFT = /^(?:הג|גרס|מתני|מתניתין|גמ|גמרא|פיסקא|הכי|גרסינן|וגרסינן|גרסי)$/;
    const wt = (w) => [0, .3, .6, .85][w.length] || 1;
    /* D: the words of the dibbur hamatchil, G: the Gemara's (each with s, its segment). near(k): how much this place is
       the likely one. → { q, parts: [[a, b] …] } the stretches of letters it covers, always whole words; or null */
    function matchDH(D, G, near) {
      const E = []; const d = []; let max = 0;
      D.forEach((x, i) => { if (ETC.test(x.w) && (x.ab || (/כולי$/.test(x.w) && (i === D.length - 1 || !/^עלמ/.test(D[i + 1].w))))) { if (d.length) E[d.length] = true; return; } d.push(x); });
      if (!d.length || !G.length) return null;
      const soft = d.map((x, i) => i < 3 && SOFT.test(x.w) && (x.ab || i < 2) && d.length > i + 1), W = d.map((x, i) => (soft[i] ? .05 : wt(x.w))); W.forEach((v) => (max += v));
      const m = Math.min(d.length, 40), n = G.length, S = [], B = [], lead = [0];
      for (let i = 0; i < m; i++) lead.push(lead[i] + (soft[i] ? 0 : .42 * W[i]));
      let best = null;
      for (let i = 0; i < m; i++) {
        S.push(new Float64Array(n).fill(-9)); B.push(new Array(n).fill(null));
        for (let j = 0; j < n; j++) {
          const opts = []; const s1 = sim(d[i], G[j]); if (s1) opts.push([1, s1 * W[i]]);
          if (d[i].q && d[i].w.length > 1) for (let r = 2; r <= Math.min(5, d[i].w.length); r++) if (j - r + 1 >= 0) { const s2 = initials(d[i].w, G, j - r + 1, r); if (s2) opts.push([r, s2 * Math.max(W[i], .5 * r)]); }
          for (const [r, v] of opts) {
            const k = j - r + 1; let s = v - lead[i] + (i < 4 ? near(k) : 0), b = null;
            for (let p = i - 1, sd = 0; p >= 0 && i - p < 6; p--) {
              let etc = false; for (let e = p + 1; e <= i; e++) if (E[e]) etc = true;
              const far = etc ? 90 : 7;
              for (let g = k - 1; g >= 0 && k - g <= far; g--) { if (S[p][g] < -5) continue; const gap = k - g - 1, c = S[p][g] + v - sd - (gap ? (etc ? .1 + .004 * gap : .22 + .14 * (gap - 1)) : 0); if (c > s) { s = c; b = [p, g, etc && gap > 0]; } }
              sd += soft[p] ? 0 : .42 * W[p];
            }
            if (s > S[i][j]) { S[i][j] = s; B[i][j] = { r, b, v }; }
          }
          if (S[i][j] > -5) { let tail = 0; for (let e = i + 1; e < d.length; e++) tail += .42 * W[e]; const t = S[i][j] - tail; if (!best || t > best.t + 1e-9) best = { t, i, j }; }
        }
      }
      if (!best) return null;
      const parts = []; let letters = 0, got = 0, all = 0, run = 0, i = best.i, j = best.j, i0 = i;
      for (;;) {
        const x = B[i][j], k = j - x.r + 1; got += Math.min(W[i], x.v); all += W[i]; run++; i0 = i; for (let z = k; z <= j; z++) letters += G[z].w.length;
        if (parts.length && !parts[0].cut) parts[0][0] = G[k].a; else { const q = [G[k].a, G[j].b]; parts.unshift(q); }
        if (!x.b) break; if (x.b[2]) parts[0].cut = true; [i, j] = x.b;
      }
      // (found when most of its words are there — or its opening words, one after another)
      const q = got / max, open = i0 <= 1 && run >= 3 && letters >= 9 && got / all > .85 && best.i - i0 < run + 1;
      if ((q < .52 && !open) || letters < 2 || (letters < 4 && q < .9)) return null;
      return { q, t: best.t, max, parts: parts.map((p) => [p[0], p[1]]) };
    }
    /* all of an amud's: { r: [match | null …], t: […] } */
    function matchAll(data) {
      const G = [], S = []; let n = 0; data.g.forEach((h, s) => { const w = wordsOf(h, n); S.push([n, w.n]); n = w.n; w.forEach((x) => { x.s = s; G.push(x); }); });
      const first = S.map((_, s) => G.findIndex((x) => x.s === s)), out = { S };
      for (const k of ["r", "t"]) {
        let pa = 0, ps = -1;
        out[k] = data[k].map((x) => {
          const D = wordsOf(x[1]); if (!D.length) return null; const s = x[0]; if (s !== ps) { ps = s; pa = 0; }
          let lo = s - 1; while (lo > 0 && first[lo] < 0) lo--; lo = Math.max(0, lo); const from = first[lo] < 0 ? 0 : first[lo]; let to = G.length; for (let e = s + 3; e < first.length; e++) if (first[e] >= 0) { to = first[e]; break; }
          const try1 = (a, b) => { const W = G.slice(a, b); return matchDH(D, W, (j) => (W[j].s === s ? .3 : W[j].s === s + 1 ? .05 : 0) + (W[j].a >= pa ? .12 : 0) - j * 1e-5); };
          let r = try1(from, to); if (!r || r.q < .75) { const w = try1(0, G.length); if (w && (!r || w.q > r.q + .2)) r = w; }
          if (r && r.parts[0][0] >= pa) pa = r.parts[0][0]; return r;
        });
      }
      return out;
    }
    const dhs = () => cur.dh || (cur.dh = matchAll(cur.data)), dhOf = (l) => (dhs()[l[0]] || [])[+l.slice(1)] || null;
    // where a comment is: its words; where they aren't to be found, the piece of Gemara it's on
    const placeOf = (l) => { const y = dhOf(l); if (y) return [y.parts[0][0], y.parts[y.parts.length - 1][1]]; const x = cur.data[l[0]][+l.slice(1)]; return (x && dhs().S[x[0]]) || null; };
    const relOf = (p) => (p.l !== "g" ? [] : ["r", "t"].flatMap((k) => cur.data[k].map((_, i) => k + i)).filter((l) => { const w = placeOf(l); return w && w[0] < p.b && p.a < w[1]; }));
    const unlight = () => $$(".gem .dhw").forEach((x) => { const y = x.parentNode; x.replaceWith(...x.childNodes); y.normalize(); });
    function light(l) { unlight(); const y = dhOf(l), el = y && laneEl("g"); if (el) for (const [a, b] of y.parts.slice().reverse()) wrap(el, a, b, "dhw", {}, true); }
    /* the places it names in brackets — "(שבת דף מג.)", "בפרק הזורק (דף פב:)", "לקמן (דף יג:)", "(ויקרא כג)" — each a button on the
       strip that opens it beside. A daf by itself is the masechet named just before it, or the one with that perek, or (after
       לעיל, לקמן, פירקין) this one; if it can't be told, it's left */
    const bareP = (t) => t.replace(/[^א-ת\s]/g, "").replace(/\s+/g, " ").trim();
    function dapimIn(t, m) {
      const out = A.gemRefs(t);
      for (const x of t.matchAll(/[(\[](?:(לעיל|לקמן|לקמיה)\s+)?(?:ב?דף|ד['׳])\s+([א-ת"״'׳]{1,6})([.:])?(?:\s*ע["״]([אב]))?/g)) {
        if (out.some((y) => y.a < x.index + x[0].length && x.index < y.b)) continue;
        const b = x[3] === ":" || x[4] === "ב", before = t.slice(Math.max(0, x.index - 80), x.index).replace(/\s+$/, "");
        let mm = x[1] ? m : A.gemNamed(before);
        if (!mm && /(?:לעיל|לקמן|לקמיה|בסמוך|פירקין|פרקין|מכילתין)[^()]{0,24}$/.test(before)) mm = m;
        if (!mm) {
          const p = /(?:פרק|פ['׳])\s+([^()\[\]]{2,40})$/.exec(before), q = p && bareP(p[1]);
          if (q) {
            const l = []; for (const [k, v] of Object.entries(IDX.m)) if (!v.mi) for (const r of v.per) { const nm = bareP(r[1]), d = A.dafNum(x[2], b, k); if (d && (nm === q || (q.length > 3 && nm.startsWith(q + " ")) || (nm.length > 3 && q.startsWith(nm + " "))) && num(d) >= num(r[3]) && num(d) <= num(r[4])) l.push(k); }
            if (l.includes(m)) mm = m; else if (l.length === 1) mm = l[0];
          } else if (/פ["״]ק$/.test(before)) { const d = A.dafNum(x[2], b, m); if (d && num(d) <= num(M(m).per[0][4])) mm = m; }
        }
        const d = mm && A.dafNum(x[2], b, mm); if (d) out.push({ a: x.index, b: x.index + x[0].length, k: "gem", m: mm, d });
      }
      return out;
    }
    async function refsIn(t, m) {
      if (!/[(\[]/.test(t)) return [];
      const g = dapimIn(t, YE(m) ? inKind(m, "g") || "" : m).map((x) => Object.assign({ he: nameHe(x.m, x.d) }, x)), p = (await A.pasukRefs(t)).filter((x) => !g.some((y) => y.a < x.b && x.a < y.b));
      const seen = new Set([nameHe(m, cur ? cur.d : "2a")]); return g.concat(p).sort((a, b) => a.a - b.a).filter((x) => !seen.has(x.he) && seen.add(x.he)).slice(0, 12);
    }
    /* a piece's translation: yours, or Sefaria's; as it's shown, without the explanation when that's turned off (the owner,
       29 Dec 2026: "add toggle to turn off explanation") — only the literal words, in bold */
    const cenOf = (l) => (l && l !== "g" && cur && cur.cen && cur.cen[l]) || null;
    const isSef = (p) => (p.st ? !p.st.en && !!p.st.sf : p.l === "g" ? p.sf !== undefined : !!cenOf(p.l));
    const allEn = (p) => { if (p.st) return p.st.en || (p.st.sf && cur.sfen[p.st.id]) || ""; if (p.l !== "g") return (cenOf(p.l) || [])[1] || ""; if (p.sf === undefined || !cur.sf) return ""; const { pv, nx } = runOf(p); return [pv && pv.en, cur.sf[p.sf], nx && nx.en].filter(Boolean).join(" "); };
    const rawEn = (p) => bareEn(allEn(p));
    function literal(h, sef) {
      h = bareEn(h); if (opt("expl") || !h || (sef && noB(h))) return h; const box = document.createElement("div"); box.innerHTML = h; let out = "";
      const walk = (n, b) => { for (const x of n.childNodes) { if (x.nodeType === 3) { if (b) out += esc(x.data); continue; } const t = x.tagName; if (t === "BR") { if (b) out += " "; continue; } const bb = b || /^(B|STRONG)$/.test(t); if (bb && !b && out && !/\s$/.test(out)) out += " "; if (t === "I" && b) { out += "<i>"; walk(x, b); out += "</i>"; } else walk(x, bb); } };
      walk(box, false); out = out.replace(/\s+/g, " ").trim(); return out ? `<b>${out}</b>` : "";
    }
    const enOf = (p) => literal(rawEn(p), isSef(p));
    /* (all of it is on the page, what explains in spans of its own, and a class says whether they show: so going from one to the
       other is at once — the owner, 30 Dec 2026: "prevent lag when switching between them") */
    function laid(h) {
      const box = document.createElement("div"); box.innerHTML = h || ""; const gap = () => { const s = document.createElement("span"); s.className = "ls"; s.textContent = " "; return s; };
      const go = (n) => { for (const x of [...n.childNodes]) { if (x.nodeType === 3) { if (!x.data) continue; const s = document.createElement("span"); s.className = "x"; x.replaceWith(s, gap()); s.append(x); } else if (x.tagName === "BR") x.after(gap()); else if (/^(?:Q|DETAILS)$/.test(x.tagName)) x.after(gap()); else if (!/^(?:B|STRONG|SUP)$/.test(x.tagName)) go(x); } };
      go(box); return { html: box.innerHTML, b: !!box.querySelector("b, strong") };
    }
    let lxT = 0, tall = false;                                          // (tall: a long Tosfos read in a box most of the page high, until it's made small again)
    function setLit(lit) {
      settings.gem = Object.assign({}, G(), { expl: !lit }); const bar = $("#gemStrip"), en = bar && $(".gs-en", bar);
      if (bar) $$(".gs-lx button", bar).forEach((b) => { const on = (b.dataset.do === "lit") === lit; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
      if (en) { en.classList.toggle("lit", lit && !en.classList.contains("all")); en.scrollTop = 0; requestAnimationFrame(() => { if (en.isConnected) en.classList.toggle("long", en.scrollHeight > 96); }); }
      clearTimeout(lxT); lxT = setTimeout(saveSettings, 700);                      // (kept, and sent to your other devices, once you've settled on one)
    }
    const enBy = (m) => (TO(m) ? { gu: "E. Gurevich", vo: WHO.s }[M(m).tr] || "" : MI(m) ? { ss: "R. Silverstein", ku: "Kulp" }[M(m).tr] || "Sefaria" : YE(m) ? "H. W. Guggenheimer" : "Sefaria");        // (whose English it is: the Mishnah's isn't all Koren's)
    /* the two of them, a tap away over the translation itself: מילולי, only the words in bold; ביאור, all of it (the owner, 30 Dec
       2026: "Did you ever attempt to create the seperation between the literal and explanation in sefaria's translation" — it
       was there, but only as a switch in the settings) */
    const lxBtns = (p) => (opt("en") && !(isSef(p) && noB(rawEn(p))) && /[^\s.,;:!?()[\]"'“”‘’–—-]/.test(rawEn(p).replace(/<b>[\s\S]*?<\/b>/g, "").replace(/<[^>]*>|&[a-z#0-9]+;/g, ""))
      ? `<span class="gs-lx" role="group" aria-label="How much of the translation">${[["lit", "מילולי", "Only the literal words", !opt("expl")], ["exp", "ביאור", "With the explanation", opt("expl")]].map(([k, he, en, on]) => `<button type="button" class="he${on ? " on" : ""}" data-do="${k}" aria-pressed="${!!on}" title="${en}">${he}</button>`).join("")}</span>` : "");
    const STAR = (on) => `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
    function act(p, bring) {
      if (!cur) return; closeSel();
      $$(".gem .on-piece").forEach((x) => x.classList.remove("on-piece")); $$(".gem .rel").forEach((x) => x.classList.remove("rel"));
      cur.act = p; const st = p.st, t = st && typeOf(st.ty); ready([p]);
      if (viewOf() === "text" && (cur.tab || "g") !== p.l[0]) tab(p.l[0]);
      const els = p.whole ? [laneEl(p.l)] : (st ? cur.pieces[p.l].filter((x) => x.st && x.st.id === st.id) : [p]).flatMap((x) => $$(`.gem [data-k="${x.key}"]`)); els.forEach((x) => { x.classList.add("on-piece"); x.style.setProperty("--c", t ? t.c : "var(--gold)"); });
      const rel = opt("link") ? relOf(p) : [];
      if (p.l !== "g" && opt("link")) light(p.l); else unlight();
      rel.forEach((l) => { const x = laneEl(l); if (x) x.classList.add("rel"); });
      let bar = $("#gemStrip"); if (!bar) { bar = document.createElement("div"); bar.id = "gemStrip"; bar.className = "gem-strip"; bar.setAttribute("aria-live", "polite"); document.body.append(bar); bar.addEventListener("click", stripTap); }
      document.body.classList.add("gem-open");
      const sf = isSef(p), L = opt("en") ? laid(allEn(p).replace(/<aside><h5>(.*?)<\/h5>/g, "<details><summary>$1</summary>").replace(/<\/aside>/g, "</details>")) : { html: "" }, en = L.html, n = num(cur.d);
      const over = runOf(p), more = over.pv || over.nx ? [over.pv && ["מתחיל בדף ", over.pv.p.d, "pz"], over.nx && ["ממשיך בדף ", over.nx.p.d, "p0"]].filter(Boolean).map(([t, d, at]) => `<a class="gs-over he" href="${hash(cur.m, d)}-${at}">${t}${dafHe(d)}</a>`).join("") : st && st.ps.length > 1 ? st.ps.filter((x) => x.d !== cur.d).map((x) => `<a class="gs-over he" href="${hash(cur.m, x.d)}-${st.id}">${num(x.d) > n ? "ממשיך ב" : "מתחיל ב"}דף ${dafHe(x.d)}</a>`).join("").replace(/ב(?:דף) (?=[^<]*:)/g, MI(cur.m) ? "ב־" : "$&").replace(/דף פרק/g, "פרק") : "";
      const grp = (k, nm) => { const l = rel.filter((x) => x[0] === k); return l.length ? `<button type="button" class="gs-relb he" data-rel="${l[0]}">${nm}${l.length > 1 ? ` ${l.length}` : ""}</button>` : ""; };
      bar.style.setProperty("--c", t ? t.c : "var(--gold)");
      bar.innerHTML = `<div class="gs-body">
          <div class="gs-top"><button type="button" class="gs-type${t ? "" : " none"}" data-do="edit" title="${t ? "Change it" : "Choose what it is"}">${t ? typeName(t) : `<span class="he">${p.l === "g" ? "שלב" : laneName(p.l)}</span>`}</button>${p.l !== "g" && t ? `<span class="gs-lane he">${laneName(p.l)}</span>` : ""}${more}${divided(p.l) ? `<button type="button" class="gs-relb" data-do="one" title="Take its stages away: one big stage again, with all its translations">↺ <span class="he">שלב אחד</span></button>` : ""}${grp("r", pageNm(cur.m, cur.data)[1])}${grp("t", pageNm(cur.m, cur.data)[2])}${lxBtns(p)}
            <span class="gs-tools"><button type="button" data-do="fav" class="${st && st.fav ? "on" : ""}" aria-pressed="${!!(st && st.fav)}" aria-label="Favourite" title="Favourite">${STAR(st && st.fav)}</button><button type="button" data-do="copy" aria-label="Copy" title="Copy">${A.icons.copy}</button><button type="button" data-do="edit" aria-label="Edit" title="Edit">✎</button><button type="button" class="gs-tall" data-do="tall" aria-label="Larger" title="Larger" aria-pressed="${tall}">⤢</button><button type="button" data-do="x" aria-label="Close" title="Close">✕</button></span></div>
          ${opt("en") ? (en ? `<div class="gs-en${sf && !L.b ? " all" : `${opt("expl") ? "" : " lit"}${L.b ? "" : " nob"}`}" dir="${sf ? "ltr" : "auto"}">${en}${sf ? ` <span class="gs-src">${p.l === "g" ? enBy(cur.m) : esc(whose((cenOf(p.l) || [])[0], cur.m))}</span>` : ""}</div>` : `<button type="button" class="gs-none" data-do="edit">＋ Write a translation</button>`) : ""}
        </div>`;
      feet();
      // (longer than the box: it scrolls there, under its row of buttons, which stays)
      bar.classList.toggle("tall", tall); const enEl = $(".gs-en", bar), size = () => { enEl.classList.toggle("long", enEl.scrollHeight > 96); bar.classList.toggle("can", tall || enEl.scrollHeight > enEl.clientHeight + 30); };
      if (enEl) { size(); A.longBox(enEl); $$("details", enEl).forEach((x) => x.addEventListener("toggle", () => { size(); enEl.dispatchEvent(new Event("scroll")); })); }
      if (enEl && /\d:\d/.test(enEl.textContent)) { const t = enEl.textContent; A.pasukRefs(t).then((l) => { if (!enEl.isConnected || enEl.textContent !== t || $(".gref", enEl)) return; for (const x of l) wrapText(enEl, x.a, x.b, "gref", pqAttr(x)); }).catch(() => {}); }
      (p.l !== "g" ? refsIn(tx(heOf(p)), cur.m) : Promise.resolve([...new Map((cur.pq || []).filter((x) => x.a >= p.a && x.b <= p.b).map((x) => [`${x.s}:${x.c}:${x.v}`, { k: "p", s: x.s, c: x.c, v: x.v, he: A.refTag(x.s, x.c, x.v) }])).values()].slice(0, 12))).then((l) => {
        if (!l.length || !cur || cur.act !== p || !bar.isConnected || $(".gs-refs", bar)) return;
        const row = document.createElement("div"); row.className = "gs-refs he"; row.dir = "rtl"; row.innerHTML = l.map((x, i) => `<button type="button" data-ref="${i}" title="Open it beside">${esc(x.he)}</button>`).join(""); bar._refs = l;
        $(".gs-body", bar).append(row);
      }).catch(() => {});
      if (bring) bringIn(els);
      else requestAnimationFrame(() => bringIn(els, true));
    }
    // the words a dvar Torah brings, when the daf is opened from it: lit up, until something is tapped
    function spot(a, b) {
      const el = laneEl("g"); if (!el) return; unlight(); wrap(el, a, b, "dhw", {}, true); if (viewOf() === "text") tab("g");
      const x = $(".gem .dhw"); if (!x) return; const r = x.getBoundingClientRect(), box = $(".daf-scroll.wide"); if (box) box.scrollLeft += r.left + r.width / 2 - box.getBoundingClientRect().left - box.clientWidth / 2;
      goY(topY() + r.top - boxTop() - Math.min(150, innerHeight * .2));
    }
    // the piece in sight, above the strip
    function bringIn(els, soft) {
      const el = els[0], bar = $("#gemStrip"); if (!el || !bar) return;
      const box = $(".daf-scroll.wide");                      // (a page larger than a phone's screen: sideways too)
      if (box) { const b = box.getBoundingClientRect(), q = el.getClientRects()[0] || el.getBoundingClientRect(), wd = Math.min(q.width, b.width - 20); if (q.right > b.right - 4 || q.right - wd < b.left + 4) box.scrollBy({ left: q.right - b.right + (b.width - wd) / 2, behavior: soft ? "smooth" : "auto" }); }
      const r = el.getBoundingClientRect(), last = els[els.length - 1].getBoundingClientRect(), top = boxTop() + 10, bot = bar.getBoundingClientRect().top - 10;
      if (r.top >= top && Math.min(last.bottom, r.top + 60) <= bot) return;
      goY(topY() + r.top - top - Math.max(0, (bot - top) * 0.25), soft);
    }
    function step(dir) {
      const p = cur.act; if (!p) return; const s = seq(p.l), nx = s[s.indexOf(p) + dir];
      if (nx) act(nx, true); else turn(dir, p.l);
    }
    async function stripTap(e) {
      const p = cur && cur.act; if (!p) return;
      const rl = e.target.closest("[data-rel]"); if (rl) { const q = (cur.pieces[rl.dataset.rel] || [])[0]; if (q) act(q, true); return; }
      const pq = e.target.closest("[data-pq]"); if (pq) { openPq(pq); return; }
      const rf = e.target.closest("[data-ref]"); if (rf) { A.openRef($("#gemStrip")._refs[+rf.dataset.ref]); return; }
      const nt = e.target.closest("sup[title]"); if (nt) { const z = nt.nextSibling; if (z && z.nodeType === 1 && z.classList.contains("gs-fn")) z.remove(); else { const x = document.createElement("span"); x.className = "gs-fn"; x.dir = "auto"; x.textContent = nt.title; nt.after(x); } return; }
      const b = e.target.closest("[data-do]"); if (!b) return;
      const k = b.dataset.do;
      if (k === "x") closeStrip();
      else if (k === "tall") { tall = !tall; const bar = $("#gemStrip"), en = $(".gs-en", bar); bar.classList.toggle("tall", tall); b.setAttribute("aria-pressed", String(tall)); if (en) en.dispatchEvent(new Event("scroll")); }
      else if (k === "lit" || k === "exp") setLit(k === "lit");
      else if (k === "one") await unstage([{ l: p.l, a: 0, b: 1e9 }]);
      else if (k === "edit") editor(p);
      else if (k === "fav") { const y = ($(".gs-en", $("#gemStrip")) || {}).scrollTop || 0, st = p.st ? Object.assign({}, p.st) : blank(p); if (st.fav) delete st.fav; else st.fav = Date.now(); await write([st]); await loadStages(); paint(); if (cur.act == null) { const q = (cur.pieces[p.l] || []).find((x) => x.a === p.a); if (q) act(q); } const e2 = $("#gemStrip .gs-en"); if (e2 && y) e2.scrollTop = y; toast(st.fav ? "Added to favourites" : "Taken out of favourites"); }
      else if (k === "copy") copyPieces([p], opt("en") ? "stages" : "he");
    }
    const blank = (p) => Object.assign({ id: newId(), m: cur.m, ty: "", en: "", ps: fuse([{ d: cur.d, l: p.l, a: p.a, b: p.b }, ...runPs(p)]), t: Date.now() }, isSef(p) ? { sf: 1 } : {});
    // (⌘C on what's highlighted — Safari has no "copy" where nothing of its own is — and, with nothing chosen on the page, the keys that scroll)
    document.addEventListener("keydown", (e) => {
      if (!cur || !$(".gem .daf") || $(".gem-ed") || e.altKey || !e.target.closest || e.target.closest("input, textarea, [contenteditable=true], select")) return; const s = getSelection();
      if (pick && (e.metaKey || e.ctrlKey) && !e.shiftKey && e.code === "KeyC" && (!s || s.isCollapsed)) { const l = readSel(); if (l) { e.preventDefault(); copyWords(l); } return; }
      if (e.metaKey || e.ctrlKey || document.activeElement !== document.body) return; const h = scr().clientHeight * .88, d = { ArrowDown: 64, ArrowUp: -64, PageDown: h, PageUp: -h, " ": e.shiftKey ? -h : h, Home: -1e7, End: 1e7 }[e.key];
      if (d) { e.preventDefault(); scr().scrollBy({ top: d, behavior: e.repeat || Math.abs(d) < 70 ? "auto" : "smooth" }); }
    });
    document.addEventListener("keydown", (e) => {
      if (!cur || !$(".gem .daf") || !e.target.closest || e.target.closest("input, textarea, [contenteditable=true], select") || e.metaKey || e.ctrlKey || e.altKey || $(".gem-ed")) return;
      if (e.key === "Escape" && closeView()) { e.preventDefault(); return; }
      if (pick && e.shiftKey && /^Arrow(Left|Right)$/.test(e.key)) { const W = wordsOn(pick.k), j = Math.max(pick.i, Math.min(W.words.length - 1, pick.j + (e.key === "ArrowLeft" ? 1 : -1))); setPick(pick.k, pick.i, j); selBar(); e.preventDefault(); return; }
      if (e.key === "Escape" && (cur.act || pick || $("#gemSel"))) { closeSel(); closeStrip(); e.preventDefault(); }
      else if (e.key === "ArrowLeft") { if (cur.act) step(1); else turn(1); e.preventDefault(); }
      else if (e.key === "ArrowRight") { if (cur.act) step(-1); else turn(-1); e.preventDefault(); }
    });

    /* ───────── what is highlighted ───────── */
    let sel = null;
    function closeSel() { const b = $("#gemSel"); if (b) b.remove(); sel = null; if (document.body.classList.contains("gem-sel")) document.body.classList.remove("gem-sel"); if (drag) { drag = null; picking(false); } if (pick) { pick = null; bubble(null); drawPick(); } }
    // → [{l, a, b}]: in the Gemara one stretch; in Rashi or Tosfos a stretch of each comment it covers
    function readSel() {
      const W = pick && cur && wordsOn(pick.k), out = []; if (!W) return null;
      for (const w of W.words.slice(pick.i, pick.j + 1)) { const q = out[out.length - 1]; if (q && q.l === w.l) q.b = w.b; else out.push({ l: w.l, a: w.a, b: w.b }); }
      return out.length ? out : null;
    }
    /* the words highlighted, as stages: from where they begin to where they end. An end a word short of a stage's, or a word
       over, is that stage's end (a finger is no more exact) → { ps: the pieces — the first and the last may be only a part —
       and end: they end at the end of a stage } */
    const oneWord = (l, a, b) => b <= a || !/\s/.test(heOf({ l, a, b }));
    function take(parts) {
      const out = []; let end = false;
      for (const q of parts) {
        const P = cur.pieces[q.l] || []; end = false; if (!P.length) continue;
        let { a, b } = q; const x = P.find((p) => p.a < b && b <= p.b), s = P.find((p) => p.a <= a && a < p.b);
        if (x) { end = x.b === b; if (!end && oneWord(q.l, b, x.b)) { b = x.b; end = true; } else if (!end) { const y = P[x.i - 1]; if (y && y.b > a && oneWord(q.l, x.a, b)) { b = y.b; end = true; } } }
        if (s && s.a < a) { if (oneWord(q.l, s.a, a)) a = s.a; else if (s.b < b && oneWord(q.l, a, s.b)) a = s.b; }
        for (const p of P) if (p.a < b && a < p.b) out.push(p.a >= a && p.b <= b ? p : Object.assign({}, p, { a: Math.max(p.a, a), b: Math.min(p.b, b), part: true }));
      }
      return { ps: out, end };
    }
    // the pieces of the end of the amud before; what the words highlighted can go on from: the stage that ends where they
    // begin, on this amud or — at its top — the last one of the amud before
    async function lastBefore() {
      const n = num(cur.d) - 1; if (!has(cur.m, n)) return null; const m = cur.m, d = amud(n), data = await amudData(m, d), segs = segsOf(data), ks = [chunkKey(m, d)];
      if ((n - num(M(m).from)) % IDX.per === 0 && n > num(M(m).from)) ks.push(chunkKey(m, amud(n - 1)));
      const stages = []; for (const k of ks) stages.push(...Object.values((await chunk(k)).items).filter((s) => !s.pu && s.ps.some((p) => p.d === d)));
      const sf = await enData(m, d).catch(() => null), ps = data.g.length ? cutUp({ stages, d, segs, sf }, "g", segs[segs.length - 1][1]) : [], p = ps[ps.length - 1];
      return p ? Object.assign({}, p, { d, en: p.sf !== undefined ? sf[p.sf] : undefined }) : null;
    }
    async function pieceBefore(q) {
      const P = cur.pieces.g || [], on = P.filter((p) => p.a < q.b && q.a < p.b);
      const x = q.a < 2 || (!P.some((p) => p.b <= q.a) && oneWord("g", 0, q.a)) ? await lastBefore() : [...P].reverse().find((p) => (p.b <= q.a ? oneWord("g", p.b, q.a) : p.b < q.b && p.a < q.a && oneWord("g", q.a, p.b))) || null;
      return x && !(x.st && on.some((p) => p !== x && p.st && p.st.id === x.st.id)) ? x : null;
    }
    async function selBar() {
      const parts = readSel(); if (!parts) { closeSel(); return; }
      const me = cur, one = parts.length === 1, { ps, end } = take(parts), prev = one && parts[0].l === "g" ? await pieceBefore(parts[0]) : null; if (cur !== me) return;
      const whole = ps.filter((p) => !p.part), many = whole.filter((p) => p.st || p.sf !== undefined).length;
      sel = { parts, ps, whole, end, prev }; ready(ps);
      let b = $("#gemSel"); if (!b) { b = document.createElement("div"); b.id = "gemSel"; b.className = "gem-selbar"; b.setAttribute("role", "toolbar"); b.setAttribute("aria-label", "The words highlighted"); document.body.append(b);
        b.addEventListener("click", selTap); }
      document.body.classList.add("gem-sel");
      // (copied three ways when it ends where a stage ends; otherwise only its Hebrew — the owner, 29 Dec 2026)
      const ic = gather ? "＋" : A.icons.copy;
      const un = parts.some(canUn), all1 = parts.some((q) => divided(q.l) && touched(q).length < cur.pieces[q.l].length);
      b.innerHTML = `${one ? `<button type="button" class="main" data-s="tr"><span class="he">תרגום / שלב</span><small>${many > 1 ? `Join ${many} stages` : "Translation · make stage"}</small></button>` : ""}${prev ? `<button type="button" data-s="link"><span class="he">המשך השלב הקודם</span><small>Link to stage before</small></button>` : ""}${un ? `<button type="button" data-s="un" title="Take the stages here away: one block, with all their translations"><span class="he">בטל שלבים</span><small>Unstage</small></button>` : ""}${all1 ? `<button type="button" data-s="un1" title="The whole of it one stage again"><span class="he">שלב אחד</span><small>One stage</small></button>` : ""}
        ${end ? `<span class="gsb-c" role="group" aria-label="Copy"><span class="gsb-l">${ic}</span><button type="button" data-s="blocks">Hebrew, then English</button><button type="button" data-s="stages">Stage by stage</button><button type="button" data-s="he">Hebrew only</button></span>` : `<button type="button" data-s="he">${ic} <small>Copy the Hebrew</small></button>`}
        ${whole.length ? `<button type="button" data-s="fav" aria-label="Favourite" title="Favourite">${STAR(whole.every((p) => p.st && p.st.fav))}</button>` : ""}`;
    }
    async function selTap(e) {
      const b = e.target.closest("[data-s]"); if (!b || !sel) return; const { parts, ps, whole, end, prev } = sel, k = b.dataset.s;
      const done = closeSel;
      if (k === "tr") { done(); editor(null, parts[0]); }
      else if (k === "link" && prev) { done(); await link(prev, parts[0]); }
      else if (k === "un") { done(); await unstage(parts); }
      else if (k === "un1") { done(); await unstage(parts.filter((q) => divided(q.l)).map((q) => ({ l: q.l, a: 0, b: 1e9 }))); }
      else if (k === "he") { await copyWords(parts); done(); }
      else if ((k === "stages" || k === "blocks") && end) { await copyPieces(ps, k); done(); }
      else if (k === "fav") { const on = whole.every((p) => p.st && p.st.fav), l = [...new Map(whole.map((p) => { const st = p.st ? Object.assign({}, p.st) : blank(p); if (on) delete st.fav; else st.fav = st.fav || Date.now(); return [st.id, st]; })).values()]; done(); await write(l); await loadStages(); paint(); toast(on ? "Taken out of favourites" : l.length > 1 ? `${l.length} stages added to favourites` : "Added to favourites"); }
    }

    /* ───────── copying: the Hebrew and then the English, stage by stage, or the Hebrew only ─────────
       (where it's from, in brackets, before the first word of the Hebrew, as in the Tanach: the owner, 31 Dec 2026, "The refrence bracket for Gemara
       should go before the first word on the Hebrew") */
    // (in the Yerushalmi with the perek and the halacha, as it is quoted: of a piece, or of the piece a letter is in)
    const segAt = (a) => Math.max(0, cur.segs.findIndex((x) => x[1] > a)), yeAt = (i, d = cur.d) => `${masHe(cur.m)} ${halHe(d === cur.d ? halAt(cur.m, d, cur.data, i) : halAt(cur.m, num(d) < num(cur.d) ? cur.d : d, null))}, ${dafHe(d)}`, at0 = (a) => (YE(cur.m) ? yeAt(segAt(a)) : nameHe(cur.m, cur.d));
    // (in the Mishnah: the very mishnayot, q: the letters meant)
    const refOf = (l, q) => { if (MI(cur.m)) { const g = l === "g" ? mnOf(cur.m, cur.d, cur.data, q ? q.a : 0, q ? q.b : 1e9) : [pgOf(cur.m, cur.d)[0], ...[0, 0].map(() => mnAt(cur.data, cur.data[l[0]][+l.slice(1)][0]))], at = `${masHe(cur.m)} ${pgHe(g)}`; if (l === "g") return at; const x = cur.data[l[0]][+l.slice(1)], dh = htmlToText(x[1] || "").replace(/[.:]$/, "").split(/\s+/).slice(0, 6).join(" "); return `${laneName(l)} ${at}${dh ? ` ד״ה ${dh}` : ""}`; }
      if (l === "g") return at0(q ? q.a : 0); const x = cur.data[l[0]][+l.slice(1)], dh = htmlToText(x[1] || "").replace(/[.:]$/, "").split(/\s+/).slice(0, 6).join(" "); return `${laneName(l)} ${YE(cur.m) ? yeAt(x[0]) : nameHe(cur.m, cur.d)}${dh ? ` ד״ה ${dh}` : ""}`; };
    const enOut = (en) => en.replace(/<b>/g, "\u0001").replace(/<\/b>/g, "\u0002").replace(/<br\s*\/?>/g, "\u0003").split(/(\u0001[^\u0002]*\u0002)/).map((x) => (x[0] === "\u0001" ? `<b>${x.slice(1, -1)}</b>` : x.trim() ? `<span style="color:#7a7a7a">${x}</span>` : x)).join("").replace(/\u0003/g, "<br>");
    // (the amudim a piece is on: from … to; several of them together: "ברכות ב.–ג:" — the owner, 31 Dec 2026: "the daf and amud (or plural if relevant)")
    const amudimOf = (p) => { const { pv, nx } = runOf(p), l = p.st && p.st.ps.length > 1 && p.l === "g" ? p.st.ps.map((x) => x.d) : []; return [...l, pv && pv.p.d, nx && nx.p.d, cur.d].filter(Boolean).sort((a, b) => num(a) - num(b)); };
    const refSpan = (l) => { const d = l.flatMap(amudimOf).sort((a, b) => num(a) - num(b)), a = d[0], b = d[d.length - 1]; return (YE(cur.m) ? (a === cur.d ? yeAt(segAt(Math.min(...l.map((p) => p.a)))) : yeAt(0, a)) : nameHe(cur.m, a)) + (a !== b ? `–${dafHe(b)}` : ""); };
    const refEnOf = (p) => { const g = p.l === "g", d = g && !MI(cur.m) ? amudimOf(p) : [cur.d], at = MI(cur.m) ? `${TO(cur.m) ? "Tosefta" : "Mishnah"} ${M(cur.m).en} ${pgEn(g ? mnOf(cur.m, cur.d, cur.data, p.a, p.b) : (() => { const v = mnAt(cur.data, cur.data[p.l[0]][+p.l.slice(1)][0]); return [pgOf(cur.m, cur.d)[0], v, v]; })())}` : `${YE(cur.m) ? `Yerushalmi ${M(cur.m).en} ${halAt(cur.m, cur.d, cur.data, g ? segAt(p.a) : cur.data[p.l[0]][+p.l.slice(1)][0]).join(":")}, ` : M(cur.m).en + " "}${d[0]}${d[0] !== d[d.length - 1] ? `–${d[d.length - 1]}` : ""}`, w = laneName(p.l); return g ? at : `${{ "רש״י": "Rashi", "תוספות": "Tosfos", "רשב״ם": "Rashbam", "מפרש": "Mefaresh", "רמב״ם": "Rambam", "ברטנורא": "Bartenura", "ר״ש משאנץ": "Rash MiShantz", "קרבן העדה": "Korban HaEdah", "שיירי קרבן": "Sheyarei Korban", "פני משה": "Penei Moshe", "מראה הפנים": "Mareh HaPanim" }[w] || w} on ${at}`; };
    const refSt = (p) => { const { pv, nx } = runOf(p); if (pv || nx) return refSpan([p]); const l = p.st && p.st.ps.length > 1 && p.l === "g" ? p.st.ps : null; if (MI(cur.m)) { if (!l || l[0].d === l[l.length - 1].d) return refOf(p.l, p); const x = pgOf(cur.m, l[0].d), y = pgOf(cur.m, l[l.length - 1].d); return `${masHe(cur.m)} ${plainGem(x[0])}:${plainGem(x[1])}–${y[0] !== x[0] ? plainGem(y[0]) + ":" : ""}${plainGem(y[2])}`; } return l && l[0].d !== l[l.length - 1].d ? `${nameHe(p.st.m, l[0].d)}–${dafHe(l[l.length - 1].d)}` : refOf(p.l, p); };
    const heP = (t) => `<p dir="rtl" style="text-align:right">${t}</p>`, enP = (t) => `<p dir="ltr" style="text-align:left">${t}</p>`;
    async function copyPieces(ps, how) {
      const seen = new Set(), l = ps.filter((p) => { const k = p.st ? p.st.id : `${p.l}:${p.a}`; if (seen.has(k)) return false; seen.add(k); return true; });
      const rows = []; for (const p of l) { const en = enOf(p); rows.push({ he: p.part ? heOf(p) : await heFull(p), en, out: isSef(p) && noB(en) ? dfnB(en) : enOut(en), l: p.l }); }
      const ref = !MI(cur.m) && l.length > 1 && l.every((p) => p.l === "g") ? refSpan(l) : MI(cur.m) && l.length > 1 && l.every((p) => p.l === "g") ? refOf("g", { a: Math.min(...l.map((p) => p.a)), b: Math.max(...l.map((p) => p.b)) }) : [...new Set(l.map((p) => (l.length > 1 && p.l !== "g" ? `${laneName(p.l)} ${nameHe(cur.m, cur.d)}` : refSt(p))))].join("; ");
      let html = "", plain = "";
      if (how === "he") { const t = rows.map((r) => r.he).join(" "); html = heP(`(${esc(ref)}) ${hx(t)}`); plain = `(${ref}) ${tx(t)}`; }
      else if (how === "blocks") { const t = rows.map((r) => r.he).join(" "), e = rows.map((r) => r.en).filter(Boolean); html = heP(`(${esc(ref)}) ${hx(t)}`) + (e.length ? enP(rows.map((r) => r.out).filter(Boolean).join(" ")) : ""); plain = `(${ref}) ${tx(t)}` + (e.length ? "\n\n" + e.map(htmlToText).join(" ") : ""); }
      else { html = rows.map((r, i) => heP((i ? "" : `(${esc(ref)}) `) + hx(r.he)) + (r.en ? enP(r.out) : "")).join(""); plain = rows.map((r, i) => (i ? "" : `(${ref}) `) + tx(r.he) + (r.en ? "\n" + htmlToText(r.en) : "")).join("\n\n"); }
      await give({ html, plain, t: `${ref} · ${tx(rows[0].he)}` }, how === "he" ? "Copied — the Hebrew only" : how === "blocks" ? "Copied — the Hebrew, then the English" : rows.length > 1 ? "Copied stage by stage" : "Copied");
    }
    const wordsOut = (parts) => { const t = parts.map((p) => heOf(p)).join(" "), ref = parts.length > 1 ? `${laneName(parts[0].l)} ${nameHe(cur.m, cur.d)}` : refOf(parts[0].l, { a: parts[0].a, b: parts[parts.length - 1].b }); return { html: heP(`(${esc(ref)}) ${hx(t)}`), plain: `(${ref}) ${tx(t)}`, t: `${ref} · ${tx(t)}` }; };
    const copyWords = (parts) => give(wordsOut(parts), "Copied");        // (just the words highlighted)
    /* copy mode: what you copy is added to what you copied before, and it's all pasted together (the owner, 29 Dec 2026: "when
       you click copy, you can copy something else and when you paste both things will paste") */
    const GK = PANE ? "tanach:gemcopy-pane" : "tanach:gemcopy";
    let gather = (() => { try { return JSON.parse(sessionStorage.getItem(GK) || "null"); } catch { return null; } })();
    const keepGather = () => { try { if (gather) sessionStorage.setItem(GK, JSON.stringify(gather)); else sessionStorage.removeItem(GK); } catch {} };
    const allGathered = () => ({ html: gather.map((x) => x.html).join('<p><br></p>'), plain: gather.map((x) => x.plain).join("\n\n") });
    function addTo(x) { const z = gather[gather.length - 1]; if (z && z.plain === x.plain) return false; gather.push(x); keepGather(); gatherBar(); return true; }
    async function give(x, msg) {
      if (!gather) { toast((await writeClipboard(x)) ? msg : "Couldn't reach the clipboard"); return; }
      const fresh = addTo(x), n = gather.length; toast((await writeClipboard(allGathered())) ? (fresh ? (n === 1 ? "Copied — copy something else, and both will paste" : `${n} things copied — they paste together`) : "That's in the copy already") : "Couldn't reach the clipboard");
    }
    function gatherMode(on = !gather) {
      gather = on ? gather || [] : null; keepGather(); gatherBar(); if (on) closeStrip(); if (sel) selBar();
      toast(on ? "Copy mode — everything you copy pastes together" : "Copy mode off");
    }
    function gatherBar() {
      const root = $(".gem"); A.copyBtn(!!gather); document.body.classList.toggle("gem-gather", !!gather && !!root); if (!root) return;
      const b0 = $(".gn-copy", root); if (b0) { b0.classList.toggle("on", !!gather); b0.setAttribute("aria-pressed", String(!!gather)); }
      let b = $(".gem-cb", root); if (!gather) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement("div"); b.className = "gem-cb"; root.prepend(b); }
      b.innerHTML = `<b>${A.icons.copy}<span>${gather.length ? gather.length : "Copy mode"}</span></b><div class="cb-l">${gather.map((x, i) => `<span class="cb-i he" dir="rtl"><span>${esc(x.t)}</span><button type="button" data-cbx="${i}" aria-label="Take it out of the copy">✕</button></span>`).join("") || `<span class="cb-h">Copy one thing after another — they paste together</span>`}</div>${gather.length ? `<button type="button" class="cb-b" data-cbc>Clear</button>` : ""}<button type="button" class="cb-b" data-cp>Done</button>`;
      const l = $(".cb-l", b); l.scrollLeft = l.scrollWidth;
    }
    async function gatherTap(b) {
      if (b.hasAttribute("data-cp")) { gatherMode(); return; }
      if (b.hasAttribute("data-cbc")) { gather = []; keepGather(); gatherBar(); toast("Cleared — start again"); return; }
      gather.splice(+b.dataset.cbx, 1); keepGather(); gatherBar(); if (gather.length) await writeClipboard(allGathered());
    }
    // (the device's own Copy on words highlighted here: the same words, with where they're from — and in copy mode, added)
    document.addEventListener("copy", (e) => {
      if (e.defaultPrevented || !cur || !$(".gem .daf") || $(".gem-ed")) return; const s = getSelection();
      // (words chosen in the strip, of its English: with where they're from too)
      const own = () => { const n = s.anchorNode, b = cur.act && n && (n.nodeType === 1 ? n : n.parentElement).closest("#gemStrip .gs-en"), t = b && s.toString().replace(/\s+/g, " ").trim(); if (!t) return null; const he = !/[A-Za-z]/.test(t), r = he ? refSt(cur.act) : refEnOf(cur.act); return { html: he ? heP(`(${esc(r)}) ${esc(t)}`) : enP(`${esc(t)} (${esc(r)})`), plain: he ? `(${r}) ${t}` : `${t} (${r})`, t: `${r} · ${t}` }; };
      const parts = s && !s.isCollapsed ? null : readSel(), x = parts ? wordsOut(parts) : s && !s.isCollapsed ? own() : null; if (!x) return; let out = x; if (gather) { addTo(x); out = allGathered(); }
      e.clipboardData.setData("text/html", out.html); e.clipboardData.setData("text/plain", out.plain); e.preventDefault(); toast(gather ? (gather.length > 1 ? `${gather.length} things copied — they paste together` : "Copied — copy something else, and both will paste") : "Copied");
    });

    /* ───────── making and changing a stage ───────── */
    const overlap = (p, q) => p.l === q.l && p.a < q.b && q.a < p.b;
    // (a stage made over others takes their place — the owner, 29 Dec 2026: "should delete all stages that are included in the
    // highlight (even if only part) and replace (only the highlighted words)": every one it touches goes, whole)
    /* …and one it takes only part of stays, on the rest of its words, with all the translation it had (the owner, 30 Dec 2026:
       "When you make a stage on part of a stage that already exists, move all the translation that was previously in the stage
       to the remaining part of that stage"). so: whose words Sefaria's translation of it is of, now that it has fewer */
    function restOf(s, q) {
      const ps = s.ps.flatMap((p) => (p.d !== cur.d || !overlap(p, q) ? [p] : [{ d: p.d, l: p.l, a: p.a, b: Math.min(p.b, q.a) }, { d: p.d, l: p.l, a: Math.max(p.a, q.b), b: p.b }].filter((x) => x.b > x.a)));
      return ps.length ? Object.assign({}, s, { ps }, s.sf && !s.en ? { so: s.so || s.ps } : {}) : null;
    }
    // several cut at once → { puts: what is left of each, dels: what is to be taken out }
    function cutDown(l, q) { const puts = [], dels = []; for (const s of l) { const r = restOf(s, q); if (!r) dels.push(s); else { puts.push(r); if (homeOf(r) !== homeOf(s)) dels.push(s); } } return { puts, dels }; }
    const under = (part, not) => cur.stages.filter((s) => (!not || !not.has(s.id)) && s.ps.some((p) => p.d === cur.d && overlap(p, part)));
    // written, with a way back
    /* unstaging (the owner, 29 Dec 2026: "When you highlight a section of text there should be an upstage button that removes all
       stages of the text in it- if only part of a stage is highlighted, that stage should still be removed; this should
       compact all translation and explanation into one block"): every stage the words touch, whole, is one block with no
       kind, all their translations in it one after another. "…also an option by meforshim to remove all staging and
       revert it back to one big stage": a Rashi or a Tosfos that was divided is one again, as it came */
    const touched = (q) => (cur.pieces[q.l] || []).filter((p) => p.a < q.b && q.a < p.b);
    const canUn = (q) => { const on = touched(q); return on.length > 1 || !!(on[0] && on[0].st && on[0].st.ty); };
    const divided = (l) => l !== "g" && (cur.pieces[l] || []).length > 1;
    async function unstage(parts) {
      const puts = [], gone = []; let open = null, n = 0;
      for (const q of parts) {
        const on = touched(q); if (!canUn(q)) continue; const { o, sts } = await asOne(on), here = { d: cur.d, l: q.l, a: on[0].a, b: on[on.length - 1].b }; n += on.length; gone.push(...sts);
        const block = Object.assign({ id: newId(), m: cur.m, t: Date.now() }, o, { ty: "", un: 1, ps: fuse([here, ...sts.flatMap((s) => s.ps)]) });
        if (!o.en && (q.l === "g" || cenOf(q.l))) block.sf = 1;                       // (with nothing of yours in it: Sefaria's translation of all of it)
        if (!o.en && q.l !== "g" && !o.fav && on.length === cur.pieces[q.l].length) continue;      // (a whole Rashi with nothing written is one stage by itself)
        puts.push(block); if (!open) open = block.id;
      }
      if (!puts.length && !gone.length) return; const at = parts[0];
      await commit(puts, gone, n > 1 ? "One block now" : "Unstaged", open, gone);
      if (!open && at.l !== "g") { const p = (cur.pieces[at.l] || [])[0]; if (p) act(p); }
    }
    async function commit(puts, dels, msg, open, old = []) {
      const ids = new Set([...puts, ...dels].map((x) => x.id)), before = cur.stages.concat(old.filter((x) => !cur.stages.some((y) => y.id === x.id))).filter((x) => ids.has(x.id)).map((x) => JSON.parse(JSON.stringify(x))), fresh = puts.filter((x) => !before.some((y) => y.id === x.id));
      const where = [cur.m, cur.d];
      await write(puts, dels.filter((x) => !puts.some((y) => y.id === x.id && homeOf(y) === homeOf(x))));
      await loadStages(); cur.act = null; paint(); closeStrip();
      if (open) { const p = Object.values(cur.pieces).flat().find((x) => x.st && x.st.id === open); if (p) act(p); }
      toast(msg, { label: "Undo", run: async () => { $("#toast").classList.remove("show"); await write(before, fresh); if (cur && cur.m === where[0]) { await loadStages(); cur.act = null; paint(); closeStrip(); } } });
    }
    // parts one after another on the same amud are one part
    const fuse = (ps) => { const out = []; for (const p of ps.slice().sort((x, y) => num(x.d) - num(y.d) || (x.l === y.l ? x.a - y.a : x.l < y.l ? -1 : 1))) { const z = out[out.length - 1]; if (z && z.d === p.d && z.l === p.l && p.a - z.b < 4) z.b = Math.max(z.b, p.b); else out.push({ d: p.d, l: p.l, a: p.a, b: p.b }); } return out; };
    /* pieces made into one stage: their translations one after another; Sefaria's stays Sefaria's as long as none of it is
       yours */
    async function asOne(ps) {
      const seen = new Set(), out = [], own = ps.some((p) => p.st && p.st.en), sts = [];
      for (const p of ps) { if (p.st) { if (seen.has(p.st.id)) continue; seen.add(p.st.id); sts.push(p.st); } out.push(p.st ? bareEn(await enStage(p.st)) : p.en !== undefined ? p.en : p.l !== "g" ? edEn(await cenPart(cur.m, cur.d, p.l, p.a, p.b)) : p.sf !== undefined && cur.sf ? cur.sf[p.sf] : ""); }
      const o = { ty: (sts.find((x) => x.ty) || {}).ty || "", en: own ? tidy(out.filter(Boolean).join(" ")) : "" }; if (!own && ps.some((p) => p.sf !== undefined || isSef(p))) o.sf = 1; const fav = Math.max(0, ...sts.map((x) => x.fav || 0)); if (fav) o.fav = fav;
      return { o, sts };
    }
    /* what's highlighted goes on from the stage before: all of it one stage, with one translation — the same whichever part you
       tap, on either amud (the owner, 29 Dec 2026: "When you link to previous stage all parts should now become one stage with
       the same translation"). The stages that were in it are in it still, words and translation */
    async function link(prev, q) {
      const t = take([q]), whole = t.ps.filter((p) => !p.part && !(prev.st && p.st && p.st.id === prev.st.id)), a = Math.min(q.a, ...whole.map((p) => p.a)), b = Math.max(t.end || !t.ps.length ? q.b : 0, t.end ? t.ps[t.ps.length - 1].b : q.b);
      const { o, sts } = await asOne([prev, ...whole]), here = { d: cur.d, l: "g", a, b };
      const ps = fuse([...(prev.st ? prev.st.ps : [{ d: prev.d || cur.d, l: "g", a: prev.a, b: prev.b }]), here, ...whole.flatMap((p) => (p.st ? p.st.ps : []))]);
      const st = Object.assign({ id: prev.st ? prev.st.id : newId(), m: cur.m, t: prev.st ? prev.st.t : Date.now() }, o, { ps }), gone = under(here, new Set(sts.map((x) => x.id))), left = cutDown(gone.filter((x) => x.id !== st.id), here);
      await commit([st, ...left.puts], [...left.dels, ...sts].filter((x) => x.id !== st.id), ps.some((p) => p.d !== cur.d) ? `One stage now, from ${dafHe(ps[0].d)} to ${dafHe(ps[ps.length - 1].d)}` : "One stage now", st.id, [...sts, ...gone]);
    }
    /* the popup: the words, your translation — the literal in bold, the explanation in grey between — and what kind of
       stage it is. Tapping the kind saves it. */
    const DRAFT = "tanach:gemdraft";
    const draft = (v) => { try { if (v) localStorage.setItem(DRAFT, JSON.stringify(v)); else localStorage.removeItem(DRAFT); } catch {} };
    const drafted = () => { try { const v = JSON.parse(localStorage.getItem(DRAFT) || "null"); return v && cur && v.m === cur.m && v.d === cur.d && Date.now() - v.t < 7 * 864e5 ? v : null; } catch { return null; } };
    // (written and not saved when the site was closed: open again with it)
    function redraft() {
      const v = drafted(); if (!v || PANE || $(".gem-ed")) return;
      const p = v.id ? Object.values(cur.pieces).flat().find((x) => x.st && x.st.id === v.id) : null;
      if (v.id && !p) { draft(null); return; }
      editor(p || (v.whole && cur.pieces[v.q.l] ? cur.pieces[v.q.l][0] : null), v.id || v.whole ? null : v.q, v.en); toast("What you were writing, as you left it");
    }
    /* (and since 29 Dec 2026, "Remove punctuation boxes when editing Hebrew and allow bolding, itallixing and underlining with
       shortcuts": the marks are typed; ⌘B ⌘I ⌘U — or B I U in the iPad's own menu — on the words highlighted, or on the
       word the cursor is in.) */
    /* the Hebrew of the popup: tap it and its punctuation is yours to change, as the Hebrew of the Tanach is (the owner, 29 Dec
       2026: "edit it in the same way you edit the Hebrew in tanach, changing only punctuation"). It is a list of letters
       with what stands after each; a key puts a mark in or takes one off where the cursor is, and nothing else can change.
       Kept as you go; what you changed shows green while you're in it */
    const MARKS_OK = /[.,:;?!'"״׳\-–—()[\]…]/, STOP = /[.,:;?!]/, HLP = typeof CSS !== "undefined" && CSS.highlights && typeof Highlight !== "undefined";
    function gapsOf(h) { const l = []; repunct(h, (k, s, dep, edge) => { l[k] = { s, dep, edge }; return s; }); return l; }
    function punctBox(box, q, keys) {
      const comm = q.l !== "g", S = comm ? null : dhs().S, letters = [], full = [];                       // letters: with their vowels; full: every gap of the words, k = 0 … n
      // the gaps of the piece itself, and which block each is kept in
      const blocks = comm ? [[q.l, 0]] : cur.data.g.map((_, i) => ["g" + i, S[i][0]]), src = new Map();
      const srcOf = (b) => { if (!src.has(b)) src.set(b, gapsOf(comm ? commHTML(cur.data[b[0]][+b.slice(1)]) : cur.data.g[+b.slice(1)])); return src.get(b); };
      const lenOf = (b) => (comm ? srcOf(b).length - 1 : S[+b.slice(1)][1] - S[+b.slice(1)][0]);
      const base = (b, k) => { const x = srcOf(b)[k] || { s: "", edge: true }; return pMode() === "all" ? x.s : bareGap(x.s, comm, x.dep, x.edge); };
      const now = (b, k) => { const e = cur.pu[b]; return e && pMode() !== "none" && e[k] !== undefined ? e[k] : base(b, k); };
      // where the gap after the lane's k-th letter is: one place, or the end of a piece of Gemara and the start of the next
      const at = (k) => { for (let i = 0; i < blocks.length; i++) { const [b, a] = blocks[i], n = lenOf(b); if (!n) continue; if (k > a && k < a + n) return [[b, k - a]]; if (k === a + n) { let j = i + 1; while (j < blocks.length && !lenOf(blocks[j][0])) j++; return j < blocks.length ? [[b, n], [blocks[j][0], 0]] : [[b, n]]; } if (k === a) return [[b, 0]]; } return []; };
      const read = (k, f) => at(k).map(([b, i]) => f(b, i)).join(" ");
      { const el = document.createElement("div"); el.innerHTML = laneBase(q.l); let n = 0, on = false; for (const c of el.textContent) { if (isL(c)) { n++; on = n > q.a && n <= q.b; if (on) letters.push(c); } else if (on && isM(c)) letters[letters.length - 1] += c; else on = false; } }
      const N = letters.length, cut = (s) => { const i = s.search(/\s/), j = s.length - (/\s\S*$/.exec(s) || [""])[0].length; return i < 0 ? null : { i, j: j + 1 }; };
      // before the first letter and after the last: only what leans on these words; the rest of that gap stays as it is
      const first = (s) => { const c = q.a === 0 ? null : cut(s); return c ? [s.slice(0, c.j), s.slice(c.j)] : q.a === 0 ? ["", s] : [s, ""]; }, last = (s) => { const c = cut(s); return c ? [s.slice(0, c.i), s.slice(c.i)] : [s, ""]; };
      const view = (f) => { const l = []; for (let k = 0; k <= N; k++) l.push(read(q.a + k, f)); const a = first(l[0]), z = last(l[N]); return { g: l.map((s, k) => (k === 0 ? a[1] : k === N ? z[0] : s)), pre: a[0], post: z[1] }; };
      let V = view(now), G = V.g.slice(); const orig = () => view(base).g, wide = V.g.map((s, k) => k > 0 && k < N && /[\s—–]/.test(s)), hist = [];
      let F = new Uint8Array(N), styled = false;                                       // (each letter: 1 bold, 2 italic, 4 underlined)
      const eachBlock = (f) => blocks.forEach(([b, a]) => { if (a >= q.b) return; const n = lenOf(b); if (n && a + n > q.a) f(b, a, n); });
      eachBlock((b, a, n) => { const x = cur.pu[b]; if (!x || !x.f) return; const l = fmtArr(x, n); for (let i = 0; i < n; i++) { const k = a + i - q.a; if (k >= 0 && k < N) F[k] = l[i]; } });
      const html = () => { let out = "", on = 0; const add = (t, f) => { if (!t) return; if (f !== on) { out += fTags(on, true) + fTags(f); on = f; } out += enc(t); }; add(G[0], 0); letters.forEach((c, i) => { add(c, F[i]); add(G[i + 1], i + 1 < N ? F[i] & F[i + 1] : 0); }); return out + fTags(on, true); };
      const text = () => { let t = G[0]; letters.forEach((c, i) => { t += c + G[i + 1]; }); return t; };
      // a place in the text: gap i, off letters into it
      const locate = (o) => { let n = G[0].length; if (o <= n) return { i: 0, off: o }; for (let i = 0; i < N; i++) { n += letters[i].length; if (o <= n) return { i: i + 1, off: 0 }; if (o <= n + G[i + 1].length) return { i: i + 1, off: o - n }; n += G[i + 1].length; } return { i: N, off: G[N].length }; };
      const place = (i, off) => { let n = G[0].length; if (i === 0) return off; for (let j = 0; j < i; j++) { n += letters[j].length; if (j + 1 === i) return n + off; n += G[j + 1].length; } return n; };
      const caret = () => { const s = getSelection(); if (!s.rangeCount || !box.contains(s.anchorNode)) return null; const r = s.getRangeAt(0), n = (nd, of) => { const x = document.createRange(); x.selectNodeContents(box); x.setEnd(nd, of); return x.toString().length; }; return [n(r.startContainer, r.startOffset), n(r.endContainer, r.endOffset)]; };
      // (the text node a place in the text is in; end: the one it ends)
      const spot = (o, end) => { const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let t, z = null; while ((t = w.nextNode())) { z = t; if (end ? o <= t.data.length : o < t.data.length) return [t, o]; o -= t.data.length; } return z && [z, z.data.length]; };
      const setCaret = (o, o2) => { const a = spot(o, o2 == null), b = o2 == null ? null : spot(o2, true); if (!a) return; const r = document.createRange(); r.setStart(...a); if (b) r.setEnd(...b); else r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
      // as it should be written: one space between words, none before a stop
      const neat = (s, k) => { if (k === 0 || k === N || !wide[k]) return s.replace(/\s+/g, ""); s = s.replace(/\s+/g, " ").replace(/\s+(?=[.,:;?!])/g, "").replace(/\s*[—–]\s*|\s+-\s+/g, comm ? " – " : " — ").replace(/\s+/g, " "); return /\s/.test(s) ? s : /^[([״"“]+$/.test(s) ? " " + s : s + " "; };
      const draw1 = (o, o2) => { box.innerHTML = html(); if (o != null) setCaret(o, o2); green(); };
      function green() {
        if (!HLP) return; CSS.highlights.delete("heedit"); if (!box.firstChild || document.activeElement !== box) { keys(changed()); return; }
        const O = orig(), rs = [], rg = (a, b) => { const x = spot(a), y = spot(b, true); if (!x || !y) return; const r = document.createRange(); r.setStart(...x); r.setEnd(...y); rs.push(r); };
        { let o = G[0].length, a = -1; letters.forEach((c, i) => { if (F[i] && a < 0) a = o; o += c.length; if (a >= 0 && !(i + 1 < N && F[i + 1])) { rg(a, o); a = -1; } o += G[i + 1].length; }); }
        for (let k = 0; k <= N; k++) { if (G[k] === O[k]) continue; const a = O[k].replace(/\s/g, ""), n0 = place(k, 0); let j = 0; [...G[k]].forEach((c, i) => { if (/\s/.test(c)) return; if (j < a.length && a[j] === c) j++; else rg(n0 + i, n0 + i + 1); }); if (j < a.length && k) { let w = k; while (w > 1 && !wide[w - 1]) w--; rg(place(w, 0) - letters[w - 1].length, place(k, 0)); } }
        if (rs.length) CSS.highlights.set("heedit", new Highlight(...rs)); keys(changed());
      }
      const changed = () => { const O = orig(); return F.some((x) => x) || G.some((s, k) => s !== O[k]); };
      let T = 0; const dirty = new Set();
      const set = (k, s) => { if (G[k] === s) return false; G[k] = s; dirty.add(k); return true; };
      const step = (f) => { hist.push([G.slice(), F.slice()]); if (hist.length > 60) hist.shift(); f(); clearTimeout(T); T = setTimeout(save, 500); };
      function put(ch) {
        const c = caret(); if (!c) return; let { i, off } = locate(c[1]);
        if (ch === '"') ch = "״"; else if (ch === "-" || ch === "–") ch = comm ? "–" : "—";
        // (in the middle of a word a stop goes to the word's end)
        if (!/[׳'״]/.test(ch)) while (i > 0 && i < N && !wide[i]) { i++; off = 0; }
        if (i === 0 && (STOP.test(ch) || ch === "—" || ch === "–")) return;
        let s = G[i];
        if (ch === "—" || ch === "–") { if (i === N || !wide[i] || /[—–]/.test(s)) return; const m = cut(s); s = s.slice(0, m.i) + ` ${ch} ` + s.slice(m.j); off = m.i + 3; }
        else if (/[([]/.test(ch) && i > 0 && i < N && off <= s.search(/\s/)) { s += ch; off = s.length; }
        else { const o = STOP.test(ch) ? s.search(STOP) : -1; if (o >= 0 && s[o] !== ch && !(/[?!]/.test(ch) && /[?!]/.test(s[o]))) { s = s.slice(0, o) + ch + s.slice(o + 1); off = o + 1; } else { if (STOP.test(ch) && wide[i] && off > s.search(/\s/)) off = s.search(/\s/); s = s.slice(0, off) + ch + s.slice(off); off++; } }
        s = neat(s, i); step(() => set(i, s)); draw1(place(i, Math.min(off, s.length)));
      }
      function del(dir) {
        const c = caret(); if (!c) return;
        if (c[0] !== c[1]) { const a = locate(c[0]), z = locate(c[1]); step(() => { for (let k = a.i; k <= z.i; k++) { let s = ""; [...G[k]].forEach((ch, n) => { const o = place(k, n); if (/\s/.test(ch) || o < c[0] || o >= c[1] || (!wide[k] && k > 0 && k < N)) s += ch; }); set(k, neat(s, k)); } }); draw1(c[0]); return; }
        const o = dir < 0 ? c[0] - 1 : c[0], t = text(); if (o < 0 || o >= t.length) return;
        let n = G[0].length, k = o < n ? 0 : -1, off = o; for (let i = 0; k < 0 && i < N; i++) { n += letters[i].length; if (o < n) { setCaret(dir < 0 ? n - letters[i].length : n); return; } if (o < n + G[i + 1].length) { k = i + 1; off = o - n; } n += G[i + 1].length; }
        if (k < 0) return; let s = G[k];
        if (/\s/.test(s[off])) { const d = dir < 0 ? off - 1 : off + 1; if (!s[d] || !/[—–]/.test(s[d])) { setCaret(dir < 0 ? c[0] - 1 : c[0] + 1); return; } off = d; }
        s = neat(s.slice(0, off) + s.slice(off + 1), k); step(() => set(k, s)); draw1(place(k, Math.min(off, s.length)));
      }
      // bold, italic, underlined: on, or off if all of it is already
      function style(bit) {
        const c = caret(); if (!c) return; let [a, b] = c; const t = text();
        if (a === b) { while (a > 0 && !/[\s—–]/.test(t[a - 1])) a--; while (b < t.length && !/[\s—–]/.test(t[b])) b++; }
        const ks = []; let o = G[0].length; for (let i = 0; i < N; i++) { const z = o + letters[i].length; if (o < b && a < z) ks.push(i); o = z + G[i + 1].length; } if (!ks.length) return;
        const on = ks.every((i) => F[i] & bit); step(() => { for (const i of ks) F[i] = on ? F[i] & ~bit : F[i] | bit; styled = true; }); draw1(c[0], c[0] === c[1] ? null : c[1]);
      }
      // kept: each gap that changed, in the block it belongs to
      async function save() {
        clearTimeout(T); if ((!dirty.size && !styled) || !cur) return; const E = {}, ed = (b) => E[b] || (E[b] = Object.assign({}, cur.pu[b]));
        if (styled) { styled = false; eachBlock((b, a, n) => { const e = ed(b), l = fmtArr(e, n); for (let i = 0; i < n; i++) { const k = a + i - q.a; if (k >= 0 && k < N) l[i] = F[k]; } const f = fmtRuns(l); if (f.length) e.f = f; else delete e.f; }); }
        if (dirty.size && pMode() === "none") setOpt("punct", "mine");                       // (yours show, even with the rest hidden)
        for (const k of dirty) {
          let s = G[k]; if (k === 0) s = V.pre + s; if (k === N) s += V.post; const w = at(q.a + k), one = (b, i, v) => { const e = ed(b); if (v === base(b, i)) delete e[i]; else e[i] = v; };
          if (w.length === 1) one(w[0][0], w[0][1], s); else { const c = s.search(/\s/); one(w[0][0], w[0][1], c < 0 ? s : s.slice(0, c)); one(w[1][0], w[1][1], c < 0 ? "" : s.slice(c + 1)); }
        }
        dirty.clear(); const puts = [], dels = [], { m, d } = cur;
        for (const [b, e] of Object.entries(E)) { const it = { id: `p:${d}:${b}`, pu: 1, m, d, b, e, ps: [], t: Date.now() }; if (Object.keys(e).length) { cur.pu[b] = e; puts.push(it); } else if (cur.pu[b]) { delete cur.pu[b]; dels.push(it); } }
        await write(puts, dels); if (!cur || cur.m !== m || cur.d !== d) return; paint(); layout();
      }
      box.setAttribute("contenteditable", "true"); box.setAttribute("role", "textbox"); box.setAttribute("aria-label", "The Hebrew — its punctuation can be changed, and words made bold, italic or underlined"); for (const a of ["spellcheck", "autocorrect", "autocapitalize", "autocomplete"]) box.setAttribute(a, a === "spellcheck" ? "false" : "off");
      box.innerHTML = html();
      box.addEventListener("beforeinput", (e) => {
        const t = e.inputType || ""; if (/Composition/.test(t)) return; e.preventDefault();
        if (t === "historyUndo") { back(); return; }
        const bit = { formatBold: 1, formatItalic: 2, formatUnderline: 4 }[t]; if (bit) { style(bit); return; }
        if (t.startsWith("delete")) { del(/Forward/.test(t) ? 1 : -1); return; }
        const d = e.data != null ? e.data : e.dataTransfer ? e.dataTransfer.getData("text/plain") : ""; if (!t.startsWith("insert") || t === "insertParagraph" || t === "insertLineBreak") return;
        for (const ch of String(d || "").slice(0, 12)) { if (MARKS_OK.test(ch)) put(ch); else if (/\s/.test(ch)) { const c = caret(), x = text(); if (c && /\s/.test(x[c[1]] || "")) setCaret(c[1] + 1); } }
      });
      box.addEventListener("input", () => { if (box.textContent !== text()) { const c = caret(); draw1(c ? c[0] : null); } });     // (a keyboard's own correction: undone)
      box.addEventListener("compositionend", () => setTimeout(() => { if (box.textContent !== text()) { const c = caret(); draw1(c ? Math.max(0, c[0] - 1) : null); } }, 0));
      box.addEventListener("keydown", (e) => { const mod = (e.metaKey || e.ctrlKey) && !e.altKey, bit = mod && { KeyB: 1, KeyI: 2, KeyU: 4 }[e.code]; if (bit) { e.preventDefault(); e.stopPropagation(); style(bit); } if (mod && e.code === "KeyZ") { e.preventDefault(); back(); } if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); box.blur(); } });
      box.addEventListener("focus", () => { setTimeout(green, 0); setTimeout(green, 350); }); box.addEventListener("blur", () => { if (HLP) CSS.highlights.delete("heedit"); save(); });
      const back = () => { const h0 = hist.pop(); if (!h0) return; h0[0].forEach((s, k) => set(k, s)); if (h0[1].some((x, i) => x !== F[i])) { F = h0[1]; styled = true; } clearTimeout(T); T = setTimeout(save, 500); const c = caret(); draw1(c ? c[0] : null); };
      return { save, style, reset() { const O = orig(); step(() => { O.forEach((s, k) => set(k, s)); if (F.some((x) => x)) { F = new Uint8Array(N); styled = true; } }); draw1(null); save(); }, changed, focus: () => box.focus() };
    }
    function editor(p, part, left) {
      closeEditor();
      const st = p && p.st, q = part || { l: p.l, a: p.a, b: p.b };
      const inside = part ? (cur.pieces[q.l] || []).filter((x) => (x.st || isSef(x)) && x.a >= q.a && x.b <= q.b) : p && !st && isSef(p) ? [p] : [];      // (stages wholly in the words highlighted are joined into this one)
      const ins = [...new Map(inside.filter((x) => x.st).map((x) => [x.st.id, x.st])).values()], uniq = inside.filter((x, i) => !x.st || inside.findIndex((y) => y.st && y.st.id === x.st.id) === i);
      let ty = st ? st.ty : ins.length === 1 ? ins[0].ty : "", edOf = (x) => (isSef(x) ? edEn(rawEn(x)) : rawEn(x)), en = p && !part ? edOf(p) : uniq.map(edOf).filter(Boolean).join(" ");
      // (stages the words take only part of: they stay on the rest of their words, with their translation)
      const cutSt = part ? under(q, new Set(ins.map((x) => x.id))) : [];
      const start = tidy(en), sefs = (st ? isSef(p) : uniq.length && uniq.every(isSef)) ? start : null, more = en ? "" : edEn(bareEn(q.l !== "g" ? (cenOf(q.l) || [])[1] : cur.sf ? sefIn(cur.segs, cur.sf, q.a, q.b) : "")), ov = document.createElement("div"); ov.className = "gem-ed"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", st ? "Edit the stage" : "A new stage");
      ov.innerHTML = `<div class="ge-card">
        <div class="ge-head"><b>${st || (p && (p.whole || p.sf !== undefined)) ? "Translation" : inside.length > 1 ? "Join into one stage" : "New stage"}</b><span class="he">${esc(refOf(q.l, q))}</span><button type="button" class="ge-x" aria-label="Close">✕</button></div>
        <div class="ge-he he" dir="rtl" lang="he"></div>
        <div class="ge-pu"><span class="ge-pu-h">Tap the Hebrew to change its punctuation, or for <b>bold</b>, <i>italics</i>, <u>underline</u> <small>⌘B ⌘I ⌘U</small></span><button type="button" class="ge-pu-r" hidden>↺ As it was</button></div>
        <div class="ge-modes" role="group" aria-label="What you are writing"><button type="button" data-mode="l"><b>Literal</b><span class="he">מילולי</span></button><button type="button" data-mode="x"><span class="x">Explanation</span><span class="he">ביאור</span></button></div>${sefs ? `<span class="ge-src">Sefaria — change it, and it's yours</span>` : more ? `<button type="button" class="ge-more">＋ Sefaria's here</button>` : ""}
        <div class="ge-in" contenteditable="true" dir="auto" role="textbox" aria-multiline="true" aria-label="Your translation" data-ph="Write the literal words first. Then put the cursor between them, tap Explanation, and fill in."></div>
        <div class="ge-tl"><span>Kind of stage <span class="he">סוג השלב</span></span><button type="button" class="ge-types">✎ Edit kinds</button></div>
        <div class="ge-ty">${typeChips(ty)}</div>
        <div class="ge-foot">${st ? `<button type="button" class="ge-del">${st.ps.length > 1 ? "Remove the stage" : "Remove"}</button>${st.ps.some((x) => x.d !== cur.d) ? `<button type="button" class="ge-unlink">Unlink from the other daf</button>` : ""}` : ""}${p && !part && p.l === "g" ? `<button type="button" class="ge-link" hidden>Link to the stage before</button>` : ""}<button type="button" class="ge-save${st || (p && !part) ? " chg" : ""}">${st || (p && !part) ? "Save" : "Save without a kind"}</button></div>
      </div>`;
      document.body.append(ov); document.body.classList.add("gem-editing"); aboveKeys(ov); still(ov);
      const inp = $(".ge-in", ov); inp.innerHTML = left || en || "";
      // (changed: the words themselves are different — just putting the cursor in the box, which Safari counts, isn't)
      const changed = () => tidy(inp.innerHTML) !== start, mark = () => ov.classList.toggle("dirty", changed());
      const pbox = $(".ge-he", ov), pu = punctBox(pbox, q, (c) => { $(".ge-pu-r", ov).hidden = !c; }); ov._pu = pu; $(".ge-pu-r", ov).hidden = !pu.changed();
      $(".ge-pu", ov).addEventListener("pointerdown", (e) => { if (e.target.closest("button")) e.preventDefault(); }); $(".ge-pu", ov).addEventListener("mousedown", (e) => { if (e.target.closest("button")) e.preventDefault(); });
      $(".ge-pu", ov).addEventListener("click", (e) => { if (e.target.closest(".ge-pu-r")) pu.reset(); });
      pbox.addEventListener("focus", () => ov.classList.add("pu-on")); pbox.addEventListener("blur", () => ov.classList.remove("pu-on"));
      const lk = $(".ge-link", ov); let before = null; if (lk) pieceBefore(q).then((x) => { before = x; lk.hidden = !x; }).catch(() => {});
      const at = { m: cur.m, d: cur.d }; let dT = 0;
      const jot = () => { clearTimeout(dT); if (!ov.isConnected) return; if (!changed()) { draft(null); return; } draft(Object.assign({ q, id: st ? st.id : "", whole: !!(p && p.whole), en: tidy(inp.innerHTML), t: Date.now() }, at)); };
      let mode = "l";
      const show = () => $$("[data-mode]", ov).forEach((b) => { const on = b.dataset.mode === mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
      const isB = () => { try { return document.queryCommandState("bold"); } catch { return mode === "l"; } };
      // (in the middle of bold words, what is typed is bold too)
      const within = () => { const s = getSelection(), t = s.isCollapsed && s.anchorNode; return !!(t && t.nodeType === 3 && t.parentElement.closest("b, strong") && s.anchorOffset > 0 && s.anchorOffset < t.data.length); };
      const want = () => { if (document.activeElement !== inp) return; if (mode === "x" && within()) return; try { document.execCommand("styleWithCSS", false, false); } catch {} if (isB() !== (mode === "l")) { try { document.execCommand("bold"); } catch {} } };
      /* Literal: what explains is out of sight; Explanation: all of it (the owner, 30 Dec 2026: "The unbold text should be hidden
         also in the pop up when literal is selected, prevent lag when switching between them"). Out of sight it is in spans of
         its own; the cursor, if it was in one, goes to the literal words beside it */
      const view = () => {
        const lit = mode === "l", s = getSelection(); if (!lit) { inp.classList.remove("lit"); return; }
        let at = -1; if (s.rangeCount && inp.contains(s.anchorNode)) { const r = document.createRange(); r.selectNodeContents(inp); r.setEnd(s.anchorNode, s.anchorOffset); at = r.toString().length; }
        $$(".x", inp).forEach((x) => x.replaceWith(...x.childNodes)); inp.normalize();
        const go = (n) => { for (const x of [...n.childNodes]) { if (x.nodeType === 3) { const y = document.createElement("span"); y.className = "x"; x.replaceWith(y); y.append(x); } else if (x.nodeType === 1 && !/^(?:B|STRONG|BR)$/.test(x.tagName) && !(x.style && +x.style.fontWeight >= 600)) go(x); } }; go(inp); inp.classList.add("lit");
        if (at < 0) return; const w = document.createTreeWalker(inp, NodeFilter.SHOW_TEXT); let t, n = 0, on = null; while ((t = w.nextNode())) { const b = !t.parentElement.closest(".x"); if (b && (n <= at || !on)) on = { t, o: Math.max(0, Math.min(at - n, t.data.length)) }; n += t.data.length; if (n > at && on) break; }
        if (on) { const r = document.createRange(); r.setStart(on.t, on.o); r.collapse(true); s.removeAllRanges(); s.addRange(r); }
      };
      const setMode = (m) => { if (mode !== m) { mode = m; show(); view(); } inp.focus({ preventScroll: true }); want(); };
      const empty = () => !inp.textContent.replace(/[\u200b\s]/g, "");
      inp.addEventListener("input", () => { clearTimeout(dT); dT = setTimeout(jot, 500); mark(); inp.classList.toggle("is-empty", empty()); if (empty()) want(); });
      inp.addEventListener("beforeinput", (e) => { if (/^insert(Text|Composition|Replacement)/.test(e.inputType)) want(); });
      inp.addEventListener("focus", () => setTimeout(want, 0));
      inp.addEventListener("paste", (e) => {
        e.preventDefault(); const cd = e.clipboardData, h = cd.getData("text/html"), t = cd.getData("text/plain");
        const clean = h && tidy(h); document.execCommand("insertHTML", false, clean && /<b>/.test(clean) ? clean : mode === "l" ? `<b>${esc(t).replace(/\n+/g, "<br>")}</b>` : `<span>${esc(t).replace(/\n+/g, "<br>")}</span>`);
      });
      $$("[data-mode]", ov).forEach((b) => { b.addEventListener("pointerdown", (e) => e.preventDefault()); b.addEventListener("click", () => setMode(b.dataset.mode)); });
      const away = () => { if (!ov.isConnected) { document.removeEventListener("visibilitychange", away); return; } if (document.hidden) jot(); };
      document.addEventListener("visibilitychange", away);
      const save = async (kind) => {
        const html = tidy(inp.innerHTML), now = Date.now();
        clearTimeout(dT); draft(null); closeEditor();
        // (Sefaria's words, not changed, stay Sefaria's: only the kind is kept)
        const same = sefs !== null && html === sefs, own = same ? { en: "", sf: 1 } : { en: html };
        if (st) { const s = Object.assign({}, st, { ty: kind }); delete s.sf; await commit([Object.assign(s, own)], [], "Saved", st.id); return; }
        if (p && p.whole && (!html || same) && !kind) return;
        // (joined with one that runs over a daf: the whole of it)
        const s = Object.assign({ id: newId(), m: cur.m, ty: kind, t: now }, own, { ps: fuse([{ d: cur.d, l: q.l, a: q.a, b: q.b }, ...(cutSt.length ? [] : ins.flatMap((x) => x.ps)), ...uniq.filter((x) => !x.st).flatMap(runPs)]) }), fav = Math.max(0, ...ins.map((x) => x.fav || 0)); if (fav) s.fav = fav;
        const gone = under(q, new Set(ins.map((x) => x.id))), left = cutDown(gone, q); await commit([s, ...left.puts], [...left.dels, ...ins], left.puts.some((x) => x.en || x.sf) ? "Stage made — the translation that was there is on the rest of its stage" : left.puts.length ? "Stage made" : inside.length > 1 ? "Joined into one stage" : p && !part ? "Saved" : "Stage made", s.id, [...ins, ...gone]);
      };
      ov.addEventListener("click", async (e) => {
        if (beside(e, ov) || e.target.closest(".ge-x")) { if (changed() && !confirmInline($(".ge-x", ov), "Close without saving?")) return; clearTimeout(dT); draft(null); closeEditor(); return; }
        const c = e.target.closest("[data-ty]"); if (c) { save(c.dataset.ty === ty && st ? "" : c.dataset.ty); return; }
        if (e.target.closest(".ge-save")) { save(ty); return; }
        if (e.target.closest(".ge-link") && before) { clearTimeout(dT); draft(null); closeEditor(); await link(before, q); return; }
        if (e.target.closest(".ge-more")) { const t = (q.l !== "g" && edEn(await cenPart(at.m, at.d, q.l, q.a, q.b))) || more; if (!$(".ge-more", ov)) return; inp.innerHTML = (empty() ? "" : inp.innerHTML + " ") + t; $(".ge-more", ov).remove(); inp.classList.remove("is-empty"); if (!opt("expl")) mode = "l"; else mode = "x"; show(); view(); mark(); jot(); inp.focus(); return; }
        if (e.target.closest(".ge-types")) { typesPanel(() => { $(".ge-ty", ov).innerHTML = typeChips(ty); }); return; }
        const del = e.target.closest(".ge-del"); if (del && confirmInline(del, "Tap again to remove")) { clearTimeout(dT); draft(null); closeEditor(); await commit([], [st], "Stage removed"); return; }
        if (e.target.closest(".ge-unlink")) { closeEditor(); const rest = Object.assign({}, st, { ps: st.ps.filter((x) => x.d !== cur.d) }); await commit([rest], homeOf(rest) !== homeOf(st) ? [st] : [], "Unlinked"); }
      });
      ov.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); $(".ge-x", ov).click(); }
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(ty); }
        if (e.key === "Tab" && e.target === inp && !e.shiftKey) { e.preventDefault(); setMode(mode === "l" ? "x" : "l"); }
      });
      inp.classList.toggle("is-empty", empty()); mark(); show();
      inp.focus(); if (en || left) { const r = document.createRange(); r.selectNodeContents(inp); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); mode = opt("expl") && inp.querySelector("b, strong") ? "x" : opt("expl") ? (isB() ? "l" : "x") : "l"; show(); if (mode === "l" && !opt("expl")) view(); } else want();
    }
    // (over what the keyboard leaves of the screen, on a phone or an iPad)
    function aboveKeys(ov) {
      const v = window.visualViewport; if (!v) return;
      const fit = () => { if (!ov.isConnected) { v.removeEventListener("resize", fit); v.removeEventListener("scroll", fit); return; } const kb = innerHeight - v.height > 120; ov.style.top = v.offsetTop + "px"; ov.style.bottom = "auto"; ov.style.height = v.height + "px"; ov.classList.toggle("kb", kb); };
      v.addEventListener("resize", fit); v.addEventListener("scroll", fit); fit();
    }
    /* nothing behind the pop up moves while it's open (the owner, 29 Dec 2026: "When stage pop up is open in Gemara you shouldn’t
       be able to scroll what’s behind"): a drag or the wheel moves only what can itself scroll in the pop up — the text
       box included — and if the keyboard pushed the page, it's put back where it was */
    function still(ov) {
      const x0 = scrollX, y0 = scrollY; let t0 = null, T = 0;
      const can = (t, dx, dy) => { const v = Math.abs(dy) >= Math.abs(dx); for (let el = t && t.nodeType === 1 ? t : t && t.parentElement; el && ov.contains(el); el = el.parentElement) { const cs = getComputedStyle(el); if (/auto|scroll/.test(v ? cs.overflowY : cs.overflowX) && (v ? (dy < 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) : el.scrollWidth - el.clientWidth > 1)) return true; } return false; };
      const down = (e) => { t0 = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.target, ok: null } : null; };
      const move = (e) => { if (!e.cancelable) return; if (!t0) { e.preventDefault(); return; } const dx = e.touches[0].clientX - t0.x, dy = e.touches[0].clientY - t0.y; if (t0.ok == null && Math.abs(dx) + Math.abs(dy) > 2) t0.ok = can(t0.t, dx, dy); if (!t0.ok) e.preventDefault(); };
      const wheel = (e) => { if (!e.ctrlKey && !can(e.target, -e.deltaX, -e.deltaY)) e.preventDefault(); };
      const put = () => { if (!ov.isConnected) { window.removeEventListener("scroll", back); return; } if (Math.abs(scrollY - y0) > 1 || Math.abs(scrollX - x0) > 1) window.scrollTo(x0, y0); }; function back() { clearTimeout(T); T = setTimeout(put, 140); }
      ov.addEventListener("touchstart", down, { passive: true }); ov.addEventListener("touchmove", move, { passive: false }); ov.addEventListener("wheel", wheel, { passive: false }); window.addEventListener("scroll", back, { passive: true });
      ov._still = () => { window.removeEventListener("scroll", back); clearTimeout(T); put(); };
    }
    function closeEditor() { $$(".gem-ed").forEach((x) => x._still && x._still()); $$(".gem-ed").forEach((x) => { if (x._pu) x._pu.save(); x.remove(); }); if (HLP) CSS.highlights.delete("heedit"); document.body.classList.remove("gem-editing"); }
    const typeChips = (on) => types().map((t) => `<button type="button" class="ge-chip${t.id === on ? " on" : ""}" data-ty="${esc(t.id)}" style="--c:${esc(t.c)}"><i></i>${typeName(t)}</button>`).join("");
    // what was typed or pasted → <b>literal</b> explanation <br>
    function tidy(html) {
      const box = document.createElement("div"); box.innerHTML = String(html).replace(/<!--[\s\S]*?-->/g, "").replace(/<(style|script|title|meta|link)[\s\S]*?(<\/\1>|>)/gi, ""); const runs = [];
      const walk = (n, b) => { for (const x of n.childNodes) {
        if (x.nodeType === 3) { const t = x.data.replace(/\u200b/g, "").replace(/\s+/g, " "); if (t) runs.push([b, t]); continue; }
        if (x.nodeType !== 1) continue; const tag = x.tagName; if (tag === "BR") { runs.push([null, "\n"]); continue; }
        const w = x.style && x.style.fontWeight, bb = /^(B|STRONG)$/.test(tag) ? w !== "normal" && w !== "400" : w ? w === "bold" || +w >= 600 : b;
        const blk = /^(P|DIV|LI|H\d)$/.test(tag); if (blk && runs.length && runs[runs.length - 1][1] !== "\n") runs.push([null, "\n"]); walk(x, bb); if (blk && x.nextSibling) runs.push([null, "\n"]);
      } };
      walk(box, false); let out = "", on = false;
      for (const [b, t] of runs) { if (b === null) { if (on) { out += "</b>"; on = false; } out += "<br>"; continue; } if (!!b !== on && t.trim()) { out += b ? "<b>" : "</b>"; on = !!b; } out += esc(t); }
      if (on) out += "</b>";
      return out.replace(/(<br>\s*){3,}/g, "<br><br>").replace(/^(\s|<br>)+|(\s|<br>)+$/g, "").replace(/<b>\s*<\/b>/g, "").replace(/<br>\s*<\/b>$/, "</b>").trim();
    }

    /* ───────── the kinds of stage: all yours to change ───────── */
    function typesHTML() {
      return `<div class="gy-list">${types().map((t, i, l) => `<div class="gy-row" data-i="${i}"><input type="color" value="${esc(t.c)}" aria-label="Colour"><input type="text" class="gy-he he" dir="rtl" value="${esc(t.he)}" placeholder="עברית" aria-label="Its name in Hebrew"><input type="text" class="gy-en" value="${esc(t.en)}" placeholder="English" aria-label="Its name in English"><button type="button" data-y="up" aria-label="Up"${i ? "" : " disabled"}>↑</button><button type="button" data-y="down" aria-label="Down"${i < l.length - 1 ? "" : " disabled"}>↓</button><button type="button" data-y="del" aria-label="Remove">✕</button></div>`).join("")}</div>
        <div class="gy-foot"><button type="button" data-y="add">＋ Add a kind</button><button type="button" data-y="reset">↺ The first list again</button></div>`;
    }
    function typesWire(box, changed) {
      const again = () => { box.innerHTML = typesHTML(); if (changed) changed(); if (cur && $(".gem .daf")) paint(); };
      box.innerHTML = typesHTML();
      const list = () => types().map((t) => Object.assign({}, t));
      box.addEventListener("change", (e) => { const r = e.target.closest(".gy-row"); if (!r) return; const l = list(), t = l[+r.dataset.i]; t.c = $("input[type=color]", r).value; t.he = $(".gy-he", r).value.trim(); t.en = $(".gy-en", r).value.trim(); setTypes(l); if (changed) changed(); if (cur && $(".gem .daf")) paint(); });
      box.addEventListener("click", (e) => {
        const b = e.target.closest("[data-y]"); if (!b) return; const k = b.dataset.y, r = b.closest(".gy-row"), i = r ? +r.dataset.i : -1, l = list();
        if (k === "up" || k === "down") { const j = i + (k === "up" ? -1 : 1); [l[i], l[j]] = [l[j], l[i]]; setTypes(l); again(); }
        else if (k === "del") { if (!confirmInline(b, "Sure?")) return; l.splice(i, 1); setTypes(l); again(); }
        else if (k === "add") { const pal = ["#3f6f9f", "#c06a1b", "#3d7d5a", "#b8383d", "#24808a", "#7857a8", "#94486f", "#8a7a22", "#66803a", "#4d6270"]; l.push({ id: "k" + Date.now().toString(36), he: "", en: "", c: pal[l.length % pal.length] }); setTypes(l); again(); const n = $$(".gy-he", box).pop(); if (n) n.focus(); }
        else if (k === "reset") { if (!confirmInline(b, "Put back the first list? Tap again")) return; setTypes(TYPES0.map((t) => Object.assign({}, t)).concat(l.filter((t) => !TYPES0.some((y) => y.id === t.id)))); again(); }
      });
    }
    function typesPanel(changed) {
      const ov = document.createElement("div"); ov.className = "gem-ed gem-ty-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Kinds of stage");
      ov.innerHTML = `<div class="ge-card"><div class="ge-head"><b>Kinds of stage</b><span class="he">סוגי שלבים</span><button type="button" class="ge-x" aria-label="Close">✕</button></div><div class="gy"></div></div>`;
      document.body.append(ov); aboveKeys(ov); still(ov); typesWire($(".gy", ov), changed);
      ov.addEventListener("click", (e) => { if (beside(e, ov) || e.target.closest(".ge-x")) { e.stopPropagation(); ov.remove(); } });
      ov.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); ov.remove(); } });
    }

    /* ───────── Settings › Gemara ───────── */
    const SETS = [["nikud", "Nikud <span class=\"he\">ניקוד</span>"], ["rashi", "Rashi script <span class=\"he\">כתב רש״י</span>"], ["en", "English translations <span class=\"he\">תרגום</span>"], ["expl", "The explanation in them <span class=\"he\">ביאור</span>"], ["lines", "Lines between the stages <span class=\"he\">קווים</span>"], ["colors", "Stages in colour <span class=\"he\">צבעים</span>"], ["link", "Light up the Rashi and Tosfos on a stage"]];
    // (the owner, 29 Dec 2026: "Punctuation setting doesn’t actually say what it is")
    const pSeg = () => `<div class="row gem-pseg"><span class="gp-l">Punctuation <span class="he">פיסוק</span><small>The commas, full stops and question marks in the Talmud, Rashi and Tosfos</small></span><div class="seg" role="radiogroup" aria-label="Punctuation">${[["all", "All of it"], ["mine", "Only mine"], ["none", "None"]].map(([v, l]) => `<button type="button" role="radio" data-gemp="${v}" aria-checked="${pMode() === v}" class="${pMode() === v ? "on" : ""}">${l}</button>`).join("")}</div></div>`;
    const settingsHTML = () => `${SETS.map(([k, l], i) => `<label class="toggle"><span>${l}</span><input type="checkbox" data-gem="${k}"${opt(k) ? " checked" : ""}></label>${i === 1 ? pSeg() : ""}`).join("")}
      <div class="row gem-clear" hidden><span class="gc-n"></span><button type="button" class="linkbtn" data-gemclear>Take off — Sefaria’s instead</button></div>
      <p class="set-note">The kinds of stage — change a name or a colour, add your own, put them in your order. The stages you made follow.</p><div class="gy"></div>`;
    /* (the owner, 29 Dec 2026: "remove the stage i made and replace with sefaria version so all the translation is sefaria
       translation"): every stage and translation of yours off at once, here and in your account, Sefaria's in their place;
       what is Sefaria's as it is — a favourite, a kind you gave it — stays */
    const ownStages = async () => { await index(); return (await allStages()).filter((x) => IDX.m[x.m] && !(x.sf && !x.en)); };
    const again = async () => { if (cur && $(".gem .daf")) { await loadStages(); cur.act = null; paint(); closeStrip(); } };
    async function clearOwn() {
      const l = await ownStages(); if (!l.length) return 0; const was = l.map((x) => JSON.parse(JSON.stringify(x))); await write([], l); await again();
      toast(`${l.length === 1 ? "Your stage is" : `Your ${l.length} stages are`} off — it’s all Sefaria’s now`, { label: "Undo", run: async () => { $("#toast").classList.remove("show"); await write(was); await again(); } }); return l.length;
    }
    function settingsWire(box) {
      typesWire($(".gy", box));
      { const row = $(".gem-clear", box), count = () => ownStages().then((l) => { row.hidden = !l.length; $(".gc-n", row).textContent = l.length === 1 ? "1 stage you made" : `${l.length} stages you made`; }).catch(() => {}); count(); $("[data-gemclear]", row).addEventListener("click", async (e) => { if (!confirmInline(e.currentTarget, "Tap again to take them off")) return; await clearOwn(); count(); }); }
      $$("[data-gem]", box).forEach((i) => i.addEventListener("change", () => { setOpt(i.dataset.gem, i.checked); if ($(".gem .daf")) redraw(i.dataset.gem); }));
      box.addEventListener("click", (e) => {
        const b = e.target.closest("[data-gemp]"); if (!b) return; const v = b.dataset.gemp; settings.gem = Object.assign({}, G(), { punct: v === "all" ? true : v === "mine" ? "mine" : false, pmine: v === "mine" }); saveSettings();
        $$("[data-gemp]", box).forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); }); if ($(".gem .daf")) redraw("punct");
      });
    }

    /* ───────── favourites ───────── */
    async function favourites() {
      await index(); const l = (await allStages()).filter((s) => s.fav && IDX.m[s.m]).sort((a, b) => b.fav - a.fav), out = [];
      const bare = (t) => t.replace(stripN, "").toLowerCase();
      for (const st of l) {
        try {
          const p = st.ps[0], data = await amudData(st.m, p.d), he = await heParts(st), en = literal(await enStage(st).catch(() => ""), !st.en);
          const lane = p.l === "g" ? "" : laneNm(p.l, data, st.m), t = typeOf(st.ty), mn = MI(st.m) && (p.l === "g" ? mnOf(st.m, p.d, data, p.a, p.b) : (() => { const v = mnAt(data, data[p.l[0]][+p.l.slice(1)][0]); return [pgOf(st.m, p.d)[0], v, v]; })());
          out.push({ st, he, en, lane, t, ref: mn ? `${masHe(st.m)} ${pgHe(mn)}` : nameHe(st.m, p.d), refEn: mn ? `${TO(st.m) ? "Tosefta" : "Mishnah"} ${M(st.m).en} ${pgEn(mn)}` : nameEn(st.m, p.d), href: `${hash(st.m, p.d)}-${st.id}`,
            txt: bare(`${tx(he)} ${htmlToText(en || "")} ${nameHe(st.m, p.d)} ${nameEn(st.m, p.d)} ${t ? t.he + " " + t.en : ""} ${lane}`) });
        } catch {}
      }
      return out;
    }
    const favCard = (x) => `<div class="gem-fav" style="--c:${x.t ? x.t.c : "var(--gold)"}"><a href="${x.href}"><span class="gf-top"><span class="he">${esc((x.lane ? x.lane + " · " : "") + x.ref)}</span>${x.t ? `<span class="gf-ty">${typeName(x.t)}</span>` : ""}</span><span class="gf-he he">${hx(x.he)}</span>${x.en ? `<span class="gf-en" dir="auto">${x.en}</span>` : ""}</a><button type="button" data-gunfav="${x.st.id}" aria-label="Take out of favourites" title="Take out of favourites">${STAR(true)}</button></div>`;
    async function unfav(id) { const st = (await allStages()).find((x) => x.id === id); if (!st) return; const y = Object.assign({}, st); delete y.fav; await write([y]); if (cur) await loadStages(); }

    /* ───────── what a dvar Torah brings from here: the words, and finding them ───────── */
    // a piece of the Gemara that's Mishnah (from מתני׳, or a perek's beginning, to גמ׳) or a braisa (it begins תנו רבנן, תניא …) → "m" | "b" | ""
    function whatIs(data, i) {
      if (data.mn) return "m"; if (data.ye) { for (let k = i; k >= 0; k--) { if (/^<big>משנה/.test(data.g[k] || "")) return "m"; if (/^<big>הלכה/.test(data.g[k] || "")) return ""; } return ""; }
      const t = (k) => String(data.g[k] || "").replace(/<[^>]*>/g, "").replace(/[\u0591-\u05c7]/g, "").trim(), M = /מתני['׳]/, G = /גמ['׳]/, H = /^הדרן עלך/; let m = null;
      for (let k = i; k >= 0 && m == null; k--) { const x = t(k), a = x.search(M), b = x.search(G); if (a >= 0 || b >= 0) m = a > b; else if (H.test(x)) m = k < i; }
      if (m == null) for (let k = i + 1; k < data.g.length; k++) { const x = t(k); if (G.test(x)) { m = true; break; } if (M.test(x) || H.test(x)) { m = false; break; } }
      return m ? "m" : /^(?:גמ['׳]\s*)?(?:(?:תנו רבנן|תניא|דתניא|כדתניא|ותניא|והתניא|דתנו רבנן|תנא דבי)(?![א-ת])|תנא[:,])/.test(t(i)) ? "b" : "";
    }
    // the other places in Shas the same words are, a passage told again in other words too → [{ m, d }]
    async function alike(t) {
      await index(); const D = say(t).slice(0, 130), long = D.length > 11; if (D.length < 3) return [];
      const c = (await whence(D.map((x) => x.w).join(" "), long ? 15 : 9)).filter((x) => x.l === "g"), out = [], run = (l, i) => `${skel(l[i].w)} ${skel(l[i + 1].w)} ${skel(l[i + 2].w)}`;
      for (const x of c.filter((x) => (long ? x.n > 1 : x.n * 2 >= c[0].n)).slice(0, 9)) {
        if (out.some((y) => y.m === x.m && y.d === x.d)) continue; const K = await look(x.m, x.d), r = inLane(D, K.g, "g", null); let q = r && r.q >= .8 ? r.q : 0;
        // (how much of it is there, in runs of three words and more — a long one among them)
        if (!q && long) { const has = new Set(); for (let i = 0; i + 2 < K.g.length; i++) has.add(run(K.g, i)); let on = 0, best = 0, n = 0; for (let i = 0; i < D.length; i++) { if (i + 2 < D.length && has.has(run(D, i))) { n = n ? n + 1 : 3; } else { if (n) { on += n; best = Math.max(best, n); } n = 0; } } if (best > 5 && on >= Math.max(9, D.length * .3)) q = on / D.length * .8; }
        if (q) out.push({ m: x.m, d: x.d, q });
      }
      return out.sort((x, y) => y.q - x.q).slice(0, 6);
    }
    // the words a source stands for: a piece of the Gemara (letters w of it), a whole Rashi or Tosfos → { he, en };
    // all: the whole amud, or all its Rashi or Tosfos → { rows: [{ he, en }] }
    async function words(m, d, ln, w, all) {
      await index(); const data = await amudData(m, d), pu = await puOf(m, d), li = /^([rt])(\d+)$/.exec(ln || "");
      if (li) {
        const x = data[li[1]][+li[2]]; if (!x) return null; const st = await mine(m, d, ln, 0, 1e9), c = st ? null : (await cenData(m, d).catch(() => ({})))[ln];
        return { he: show(commHTML(x), true, pu[ln]).replace(/<b class="dh">/, "<b>").replace(/ class="hf"/g, ""), en: st ? literal(await enStage(st)) : c ? dfnB(literal(c[1], true)) : "", u: c ? bitsOf(c[1]) : null, by: c ? c[0] : "" };
      }
      if (/^[rt]$/.test(ln || "")) { const cen = all ? await cenData(m, d).catch(() => ({})) : {}, cn = (k) => (cen[k] ? dfnB(literal(cen[k][1], true)) : ""); return all ? { rows: data[ln].map((x, i) => ({ ln: ln + i, mn: mnAt(data, x[0]), hl: YE(m) ? halAt(m, d, data, x[0]) : null, dh: dhShort(x), by: x[3] || "", he: show(commHTML(x), true, pu[ln + i]).replace(/<b class="dh">/, "<b>").replace(/ class="hf"/g, ""), en: cn(ln + i) })) } : { he: "", en: "" }; }
      if (!w && !all) return { he: "", en: "" };
      const el = document.createElement("div"); el.innerHTML = laneOf(data, pu, "g"); const L = letters(el);
      const cut = (a, b) => { const s = atStart(L, a), e = atEnd(L, Math.min(b, L.n)); if (!s || !e) return ""; const r = document.createRange(); r.setStart(s.t, s.o); while (r.startOffset && /["״“(\[]/.test(s.t.data[r.startOffset - 1])) r.setStart(s.t, r.startOffset - 1); r.setEnd(e.t, e.o); return hx(rangeText(r).replace(/\s+/g, " ").trim()); };
      if (all) { const S = segsOf(data), sf = await enData(m, d).catch(() => null); return { rows: S.map((g, i) => ({ w: [g[0], g[1]], mn: mnAt(data, i), hl: YE(m) ? halAt(m, d, data, i) : null, gk: whatIs(data, i), he: cut(g[0], g[1]), en: sf ? literal(sefIn(S, sf, g[0], g[1]), true) : "" })).filter((x) => x.he) }; }
      const a = w[0], b = Math.min(w[1], L.n), he = cut(a, b); if (!he) return { he: "", en: "" };
      const st = await mine(m, d, "g", a, b), sf = st ? null : await enData(m, d).catch(() => null);
      const S = segsOf(data), gk = whatIs(data, S.findIndex((g) => g[1] > a));
      return { he, gk, en: st ? literal(await enStage(st)) : sf ? literal(await enPart(m, d, a, b), true) : "" };
    }
    // some mishnayot of a perek (or w: some words of the page they are on)
    async function mishnah(m, p, v, v2, w) {
      await index(); const d = M(m) && M(m).pg && pageAt(m, p, v); if (!d) return { he: "", en: "" }; if (w) return words(m, d, "g", w);
      const data = await amudData(m, d), S = segsOf(data), on = S.filter((_, i) => { const n = mnAt(data, i); return n >= v && n <= (v2 || v); }); return on.length ? words(m, d, "g", [on[0][0], on[on.length - 1][1]]) : { he: "", en: "" };
    }
    // a stage of yours, with a translation, over (most of) these words
    async function mine(m, d, l, a, b) {
      const ks = [chunkKey(m, d)]; if ((num(d) - num(M(m).from)) % IDX.per === 0 && num(d) > num(M(m).from)) ks.push(chunkKey(m, amud(num(d) - 1)));
      let best = null; for (const k of ks) for (const st of Object.values((await chunk(k)).items)) if (!st.pu && st.en) for (const p of st.ps) if (p.d === d && p.l === l) { const n = Math.min(p.b, b) - Math.max(p.a, a); if (n > 0 && (l !== "g" || n >= (b - a) * 0.7) && (!best || n > best.n)) best = { st, n }; }
      return best && best.st;
    }
    /* finding: the dapim named (refs: {m, d, am, a, b, ln, dh}) and the Hebrew brought without a place of its own (phrases:
       {a, b, t}) → { links: the refs, each with the very Rashi or Tosfos (ln "r3") or the words (w) it means, and the words
       brought that name no place; quotes: the words brought beside a daf they are on } */
    const LOOK = new Map();
    async function look(m, d) {                              // an amud's words, to look in: each lane one list, with whose each word is
      const k = m + d; if (LOOK.has(k)) return LOOK.get(k);
      const data = await amudData(m, d), o = { data, segs: segsOf(data), g: [], r: [], t: [] }; let n = 0;
      data.g.forEach((h, s) => { const w = wordsOf(h, n); n = w.n; w.forEach((x) => { x.s = s; o.g.push(x); }); });
      for (const l of ["r", "t"]) data[l].forEach((x, s) => { const w = wordsOf(commHTML(x)); w.forEach((y) => { y.s = s; o[l].push(y); }); });
      if (LOOK.size > 40) LOOK.delete(LOOK.keys().next().value); LOOK.set(k, o); return o;
    }
    const say = (t) => wordsOf(t).filter((x) => x.w);
    // the words D in a lane: → { q, s0, s1 (the first and last piece or comment they are in), a, b (letters, in the Gemara) }
    function inLane(D, W, lane, only) {
      if (only != null) W = W.filter((x) => x.s === only); if (D.length < 2 || !W.length) return null;
      // (enough of its words are there at all, before looking closely)
      const have = new Set(W.map((x) => skel(x.w))); let hit = 0; for (const x of D) if (have.has(skel(x.w)) || (x.w.length > 2 && have.has(skel(x.w.slice(1)))) || x.ab) hit++; if (hit < Math.min(3, D.length) || hit < D.length * .5) return null;
      let base = 0, last = -1; const U = W.map((x) => { if (lane !== "g" && x.s !== last) { base += 1e5; last = x.s; } return lane === "g" ? x : Object.assign({}, x, { a: x.a + base, b: x.b + base }); });
      const r = matchDH(D, U, () => 0); if (!r) return null; const a = r.parts[0][0], b = r.parts[r.parts.length - 1][1], on = U.filter((x) => x.a >= a && x.b <= b); if (!on.length) return null;
      return { q: r.q, s0: on[0].s, s1: on[on.length - 1].s, a, b, n: on.length };
    }
    // a run of three words or more that is in both, however the rest goes (what's written in a Hebrew dvar Torah in the Gemara's own words)
    function runIn(D, W) {
      const at = new Map(); W.forEach((y, j) => { const k = skel(y.w); if (k) (at.get(k) || at.set(k, []).get(k)).push(j); }); let best = null;
      const ok = (x, y) => skel(x.w) === skel(y.w) || sim(x, y) >= .75;
      for (let i = 0; i + 2 < D.length; i++) for (const j of at.get(skel(D[i].w)) || []) {
        let a = i, b = j, hit = 0, let1 = 0, miss = 0, ea = i, eb = j;
        while (a < D.length && b < W.length) {
          if (ok(D[a], W[b])) { hit++; let1 += D[a].w.length; ea = a; eb = b; a++; b++; miss = 0; continue; }
          if (miss) break; miss = 1;
          if (a + 1 < D.length && ok(D[a + 1], W[b])) a++; else if (b + 1 < W.length && ok(D[a], W[b + 1])) b++; else if (a + 1 < D.length && b + 1 < W.length && ok(D[a + 1], W[b + 1])) { a++; b++; } else break;
        }
        if (hit >= 3 && let1 >= 11 && (!best || let1 > best.let1)) best = { let1, hit, i, j, ea, eb };
      }
      return best;
    }
    // a dibbur hamatchil written in English letters ("kafah aleihem"), by its consonants
    const enSk = (t) => t.toLowerCase().replace(/tz|ts/g, "z").replace(/sh|s/g, "t").replace(/ch|kh|ck|q|c/g, "k").replace(/th/g, "t").replace(/ph|f/g, "p").replace(/v|w/g, "b").replace(/j/g, "g").replace(/[^a-z]/g, "").replace(/[aeiouhy]/g, "").replace(/(.)\1+/g, "$1");
    const HSK = { ב: "b", ג: "g", ד: "d", ז: "z", ח: "k", ט: "t", כ: "k", ך: "k", ל: "l", מ: "m", ם: "m", נ: "n", ן: "n", ס: "t", פ: "p", ף: "p", צ: "z", ץ: "z", ק: "k", ר: "r", ש: "t", ת: "t" };
    const heSk = (t) => { let o = ""; const s = plain(t).replace(MARKS, ""); for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "ו" && (i === 0 || !isL(s[i - 1])) && isL(s[i + 1] || "")) o += "b"; else o += HSK[c] || ""; } return o.replace(/(.)\1+/g, "$1"); };
    const dhShort = (x) => { const t = plain(x[1] || x[2]).replace(MARKS, "").replace(/\s+/g, " ").replace(/[.:,]+$/, "").trim().split(" "); return t.slice(0, 5).join(" "); };
    /* what's said in English around a daf, in Sefaria's English of it: the piece (or two, or three) that says it — only when
       it's plain (its telling words are there, and nowhere else on the amud as many) */
    const EN_ALIAS = { hashem: "god lord holy blessed", hkbh: "god lord holy blessed", moshe: "moses", avraham: "abraham", yitzchak: "isaac", yaakov: "jacob", yosef: "joseph", aharon: "aaron", dovid: "david", david: "david", shlomo: "solomon", yehoshua: "joshua", esav: "esau", bilaam: "balaam", balak: "balak", pharaoh: "pharaoh", paroh: "pharaoh", mitzrayim: "egypt", mitzraim: "egypt", yisrael: "israel", yisroel: "israel jewish", bnei: "children", klal: "jewish people", jews: "jewish israel", shabbos: "shabbat", mitzvos: "mitzvot", mitzvah: "mitzva", mitzvot: "mitzvot", yetzer: "inclination", hara: "evil", tov: "good", beis: "house", bais: "house", hamikdash: "temple", mikdash: "temple", kohen: "priest", kohanim: "priests", kohein: "priest", levi: "levite", talmid: "student scholar", talmidim: "students", chacham: "scholar sage", chachamim: "sages rabbis", chazal: "sages", rabbanan: "sages rabbis", olam: "world", haba: "come", tefillah: "prayer", tefilah: "prayer", davening: "prayer pray", daven: "pray", davened: "prayed", teshuvah: "repentance repent penitents", tzedakah: "charity", goy: "gentile", goyim: "gentiles nations", nochri: "gentile", ger: "convert gentile", brachah: "blessing", bracha: "blessing", brachos: "blessings", luchos: "tablets", har: "mountain", sinai: "sinai", malach: "angel", malachim: "angels", malachei: "angels", neshamah: "soul", tzaddik: "righteous", tzaddikim: "righteous", rasha: "wicked", reshaim: "wicked", aveirah: "sin transgression", aveiros: "sins transgressions", yissurin: "suffering afflictions", yissurim: "suffering afflictions", limud: "study", learning: "study", learn: "study", learned: "study studied", simcha: "joy", emes: "truth", sheker: "falsehood", din: "judgment law", beinoni: "middling", mashiach: "messiah", geulah: "redemption", galus: "exile", korban: "offering", korbanos: "offerings", mizbeach: "altar", shechinah: "divine presence", shechina: "divine presence", bas: "daughter", ben: "son", eishes: "wife", wife: "wife", barrel: "tub", held: "overturned", father: "father", respect: "honor", kavod: "honor dignity", friend: "friend another fellow colleague", friends: "friends colleagues", whole: "entire whole", teshuva: "repentance repent penitents", baalei: "penitents", baal: "master", yevanim: "greeks", greeks: "greeks", heichal: "sanctuary", gadol: "high great", gehinnom: "gehenna", gehinom: "gehenna", yerushalayim: "jerusalem", jerusalem: "jerusalem", tefillin: "phylacteries", tzitzis: "fringes", sukkah: "sukka", megillah: "megilla", matzah: "matza", chametz: "leaven leavened", esrog: "etrog", challah: "halla", shechitah: "slaughter", eved: "slave", eidim: "witnesses", eid: "witness", medrash: "study hall", talmidei: "scholars", mikvah: "bath", tamei: "impure", tahor: "pure", tumah: "impurity", taharah: "purity purification", nes: "miracle", nissim: "miracles", pesach: "passover paschal", shavuos: "shavuot", succos: "sukkot", sukkos: "sukkot", chanukah: "hanukkah", mordechai: "mordecai", achashverosh: "ahasuerus", eliyahu: "elijah", shmuel: "samuel shmuel", shaul: "saul", yirmiyahu: "jeremiah", yeshaya: "isaiah", yeshayahu: "isaiah", yechezkel: "ezekiel", iyov: "job", nevuchadnetzar: "nebuchadnezzar", rivkah: "rebecca", rivka: "rebecca", rochel: "rachel", lavan: "laban", yishmael: "ishmael yishmael", noach: "noah", chava: "eve", chavah: "eve", kayin: "cain", hevel: "abel", chanah: "hannah", chana: "hannah", yehuda: "judah yehuda", yehudah: "judah yehuda", reuven: "reuben", shimon: "shimon simeon", binyamin: "benjamin", efraim: "ephraim", moav: "moab", bavel: "babylonia babylon", midbar: "wilderness desert", mabul: "flood", dor: "generation", mon: "manna", eigel: "calf", egel: "calf", mishkan: "tabernacle", aron: "ark", menorah: "candelabrum", ketores: "incense", anavah: "humility humble", anava: "humility humble", gaavah: "arrogance arrogant haughty", gaava: "arrogance arrogant haughty", kaas: "anger angry", anger: "anger angry", lashon: "malicious speech slander", loshon: "malicious speech slander", chesed: "kindness", rachamim: "mercy", emunah: "faith", bitachon: "trust", yirah: "fear", yiras: "fear", yirat: "fear", shamayim: "heaven", ahavah: "love", ahavas: "love", sinah: "hatred", sinas: "hatred", sinat: "hatred", chinam: "baseless wanton", baseless: "baseless wanton", shalom: "peace", sholom: "peace", zivug: "match", shidduch: "match", mazal: "constellation", parnassah: "livelihood sustenance food", parnasah: "livelihood sustenance food", livelihood: "livelihood sustenance", chochmah: "wisdom", daas: "knowledge", zechus: "merit", zchus: "merit", schar: "reward", onesh: "punishment", techiyas: "resurrection", maasim: "deeds actions", deeds: "deeds actions", actions: "actions deeds", neviim: "prophets", navi: "prophet", kodesh: "holy", hakodashim: "holies", avinu: "forefather patriarch", rebbi: "yehuda hanasi", rabbeim: "teachers", rebbeim: "teachers", livyasan: "leviathan", leviathan: "leviathan", lulav: "lulav", sefer: "book scroll", seforim: "books scrolls", klaf: "parchment", sofer: "scribe", shul: "synagogue", aliyah: "ascend", tochachah: "rebuke", tochacha: "rebuke", rebuke: "rebuke admonish", simchah: "joy", joy: "joy", happiness: "joy", sadness: "sadness sorrow sad", atzvus: "sadness sorrow", honest: "faithfully honest", honestly: "faithfully", business: "business transactions", fixed: "designated fixed", judgment: "judgment", heaven: "heaven heavenly", heavenly: "heaven divine", kol: "voice", youth: "youth lad", boy: "child lad youth", lad: "lad youth", young: "youth young", jug: "cruse jug", flask: "cruse", candle: "lamp", candles: "lamps lights", lights: "lights lamps", defiled: "defiled impure", meal: "feast meal", feast: "feast meal", baby: "child infant fetus embryo baby", womb: "womb", marry: "marry married wed", kill: "kill killed", murder: "murder kill", sea: "sea", splitting: "splitting", king: "king", smaller: "diminish", shrink: "diminish", moon: "moon", thirsty: "thirst", poor: "poor pauper", rich: "wealthy rich", wealthy: "wealthy rich", grave: "grave burial", graves: "graves burial", cemetery: "cemetery", door: "entrance door", tent: "tent tents", test: "test trial", nisayon: "trial", nisyonos: "trials", purify: "purify pure", baruch: "blessed", shem: "name", milah: "circumcision", bris: "circumcision covenant", avodah: "service", avodas: "service", zara: "idol", zarah: "idol", idols: "idols idol", ayin: "eye", chazan: "leader", tzibbur: "congregation community", tzibur: "congregation community", rosh: "head", lev: "heart", guf: "body", nefesh: "soul", pikuach: "saving", melachah: "labor", melacha: "labor", melachos: "labors", shofar: "shofar", dayan: "judge", dayanim: "judges", mamon: "money", ganav: "thief", gezel: "robbery", teachers: "teachers", rebbe: "teacher", disciples: "students", arrogant: "arrogant haughty", humble: "humble humility", argue: "disagreed dispute", argued: "disagreed dispute quarreling", fight: "quarrel", tzadikim: "righteous", tzadik: "righteous", righteous: "righteous", hakadosh: "god lord holy blessed", god: "god lord holy blessed", lord: "god lord holy blessed" };
    const EN_LITTLE = new Set("the and of to in a that he his for with it was is on as not they be all i my you your their them unto upon which from by this were are have had who will shall but so at an or there then when me him her we us our says said say saying gemara gemora talmud rabbi rav rabbis rashi tosfos if one would could should also only even what how why does did do has been being than into out up down very more most other each every some any no these those its it's between about after before because while where while says states teaches explains tells discusses writes brings there's here daf page perek mishna mishnah therefore according asks answers question means meaning like just can may might must therefore".split(" "));
    const stem = (w) => (w.length > 4 ? w.replace(/(?:ing|edly|ed|ly|es|s|'s)$/, "") : w.replace(/s$/, "")).replace(/(.)\1$/, "$1").replace(/e$/, "").replace(/i$/, "y");
    const enBag = (t, alias) => { const o = new Set(); for (const w of (String(t).replace(/<[^>]*>/g, " ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z][a-z'’]+/g) || [])) { const x = w.replace(/[’']s?$/, "").replace(/[’']/g, ""); if (alias && EN_ALIAS[x]) for (const y of EN_ALIAS[x].split(" ")) o.add(stem(y)); if (EN_LITTLE.has(x) || x.length < 3) continue; o.add(stem(x)); } return o; };
    // (a dvar Torah's words: each with what the translation may have for it)
    const enAsk = (t) => { const o = new Map(); for (const w of (String(t).replace(/<[^>]*>/g, " ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z][a-z'’]+/g) || [])) { const x = w.replace(/[’']s?$/, "").replace(/[’']/g, ""); if ((EN_LITTLE.has(x) || x.length < 3) && !EN_ALIAS[x]) continue; const l = [...new Set([x, ...(EN_ALIAS[x] || "").split(" ")].filter((y) => y && !EN_LITTLE.has(y)).map(stem))], k = l.slice().sort().join(" "); if (l.length && !o.has(k)) o.set(k, l); } return [...o.values()]; };
    function enPlace(near, around, sf, segs, dbg) {
      const N = sf.length; if (!N) return null; const B = sf.map((h) => enBag(h)), lit = sf.map((h) => enBag((String(h).match(/<b>[\s\S]*?<\/b>/g) || []).join(" "))), df = new Map(); B.forEach((s) => s.forEach((w) => df.set(w, (df.get(w) || 0) + 1)));
      const idf = (w) => Math.log((N + 2) / ((df.get(w) || 0) + .6)), q1 = enAsk(near), had = new Set(q1.flat()), q2 = enAsk(around).filter((l) => !l.some((w) => had.has(w)));
      // (what a word is worth: by the commonest of the words it may stand for that's on the amud; one that isn't there at all, three)
      const worth = (l) => Math.min(3, ...l.filter((w) => df.has(w)).map(idf)), all = q1.reduce((n, l) => n + worth(l), 0);
      const avg = B.reduce((n, s) => n + s.size, 0) / N || 1;
      const val = (S, L) => { let v = 0, n = 0, got = 0; for (const [q, k] of [[q1, 1], [q2, .4]]) for (const l of q) { let x = 0, top = 0; for (const w of l) if (S.has(w)) { const y = idf(w) * (L.has(w) ? 1 : .72); if (y > x) { x = y; top = idf(w); } } if (!x) continue; v += x * k; if (k === 1) got += Math.min(worth(l), top); if (k === 1 || top > 1.6) n++; } return [v / (S.size > avg ? .72 + .28 * S.size / avg : 1), n, got]; };
      const c = []; for (let i = 0; i < N; i++) { const S = new Set(), L = new Set(); for (let k = 0; k < 3 && i + k < N; k++) { if (!sf[i + k]) break; B[i + k].forEach((w) => S.add(w)); lit[i + k].forEach((w) => L.add(w)); const [v, n, got] = val(S, L); c.push({ i, j: i + k, v: v - k * 1.2, n, cov: all ? got / all : 0 }); } }
      c.sort((x, y) => y.v - x.v); const b = c[0]; if (!b) return null; const o = c.find((x) => x.j < b.i - 2 || x.i > b.j + 2) || { v: 0 }, r = b.v / Math.max(.01, o.v);
      const ok = b.n >= 2 && b.v >= (b.cov >= .6 && r >= 1.8 ? 2.2 : 3) && (b.cov >= .5 ? r >= 1.12 : b.cov >= .33 ? (r >= 1.22 && b.v >= 4) || r >= 2.2 : b.cov >= .25 && ((r >= 1.7 && b.v >= 7.5) || (r >= 2 && b.v >= 4.4)));
      return dbg || ok ? { i: b.i, j: b.j, v: b.v, o: o.v, n: b.n, cov: b.cov, no: !ok } : null;
    }
    /* ── three words at a time: how a quotation that doesn't say where it's from is looked up in all of Shas
       (data/gemara/find, tools/build_gemfind.js — which reads this very piece of code) ── */
    const SHORT = { אר: "אמר רבי", ר: "רבי", תר: "תנו רבנן", אל: "אמר ליה", הקבה: "הקדוש ברוך הוא", הקדבה: "הקדוש ברוך הוא", עי: "על ידי", קש: "קריאת שמע", תח: "תלמיד חכם", תלמידי_חכמים: "", עהז: "עולם הזה", עהב: "עולם הבא", עוהז: "עולם הזה", עוהב: "עולם הבא", בהמק: "בית המקדש", ביהמק: "בית המקדש", ביהכנ: "בית הכנסת", בהכנ: "בית הכנסת", ביהמד: "בית המדרש", בהמד: "בית המדרש", בש: "בית שמאי", אעפ: "אף על פי", אעג: "אף על גב", מט: "מאי טעמא", עז: "עבודה זרה", כג: "כהן גדול", יוהכ: "יום הכפורים", יוהכפ: "יום הכפורים", ארי: "אמר רבי יוחנן", ארא: "אמר רבי אלעזר", עאכו: "על אחת כמה וכמה", אא: "אם אמרת", אי: "אי נמי", גש: "גזירה שוה", קו: "קל וחומר", תל: "תלמוד לומר", שנא: "שנאמר" };
    const longOf = (x) => { if (!x.ab) return [x.w]; const w = x.w, y = SHORT[w]; if (y) return y.split(" "); if (w.length > 2 && /^[והשדבלכמ]/.test(w) && SHORT[w.slice(1)]) { const z = SHORT[w.slice(1)].split(" "); return [w[0] + z[0], ...z.slice(1)]; } return [w]; };
    const fnv = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ (h >>> 13)) >>> 0; };
    // the hashes of its runs of three words; pick: of every two of them the lesser (so any four words that are there share one)
    function runsOf(t) {
      const W = wordsOf(t).flatMap(longOf).map(skel).filter(Boolean), H = []; for (let i = 0; i + 2 < W.length; i++) H.push(fnv(W[i] + " " + W[i + 1] + " " + W[i + 2]));
      const pick = new Set(); for (let i = 0; i < Math.max(1, H.length - 1) && H.length; i++) pick.add(Math.min(...H.slice(i, i + 2))); return { all: H.length, pick, H };
    }
    // the places of three words
    const SHARD = new Map();
    const shard = (s) => {
      if (!SHARD.has(s)) { SHARD.set(s, fetch(`data/gemara/find/${s.toString(16).padStart(3, "0")}.bin`).then((r) => { if (!r.ok) throw new Error(r.status + " find"); return r.arrayBuffer(); }).then((b) => new DataView(b)).catch((e) => { SHARD.delete(s); throw e; })); if (SHARD.size > 90) SHARD.delete(SHARD.keys().next().value); }
      return SHARD.get(s);
    };
    let AMS = null;                                          // (the amudim of Shas in one row, as the index counts them)
    // (and after them the pages of the masechtot that are only Mishnah — Avos, Zeraim, Taharos … — which have a file of their own, tools/build_mishfind.js)
    const amAt = (n) => { if (!AMS) { AMS = []; let k = 0; const put = (m) => { const a = num(M(m).from), z = num(M(m).to); AMS.push([k, m, a]); k += z - a + 1; }; IDX.sedarim.flatMap((x) => x.m).forEach(put); AMS.mi = k; if (IDX.mish) IDX.mish.flatMap((x) => x.m).filter((m) => !M(m).g).forEach(put); } let i = AMS.length - 1; while (i > 0 && AMS[i][0] > n) i--; return { m: AMS[i][1], d: amud(AMS[i][2] + n - AMS[i][0]) }; };
    let MFIND = null; const mishFind = () => MFIND || (MFIND = fetch("data/mishnah/find.bin").then((r) => { if (!r.ok) throw new Error(r.status + " find"); return r.arrayBuffer(); }).then((b) => new DataView(b)).catch((e) => { MFIND = null; throw e; }));
    async function threesM(h) {
      if (!IDX.mish) return []; amAt(0); const v = await mishFind(), N = v.byteLength / 7, out = []; let lo = 0, hi = N; while (lo < hi) { const c = (lo + hi) >> 1; if (v.getUint32(c * 7) < h) lo = c + 1; else hi = c; }
      for (; lo < N && v.getUint32(lo * 7) === h; lo++) { const p = (v.getUint8(lo * 7 + 4) << 16) | v.getUint16(lo * 7 + 5); out.push((AMS.mi + (p >> 7)) * 512 + (p & 127)); } return out;
    }
    async function threes(h) {
      const [v, mi] = await Promise.all([shard(h >>> 23), threesM(h).catch(() => [])]), N = v.byteLength / 5, k = (h >>> 7) & 0xffff, out = mi; let lo = 0, hi = N; while (lo < hi) { const c = (lo + hi) >> 1; if (v.getUint16(c * 5) < k) lo = c + 1; else hi = c; }
      for (; lo < N && v.getUint16(lo * 5) === k; lo++) out.push((v.getUint8(lo * 5 + 2) << 16) | v.getUint16(lo * 5 + 3)); return out;
    }
    // the pieces and comments that have the runs of these words, the most of them first → [{ m, d, l, i, n }], many: how many have as many
    const WH = new Map();
    async function whence(t, z = 9) {
      const id = z + t; if (WH.has(id)) return WH.get(id); const { H } = runsOf(t), hs = [...new Set(H)], votes = new Map(), some = hs.length > z ? hs.filter((_, i) => Math.floor(i * z / hs.length) !== Math.floor((i - 1) * z / hs.length)) : hs;
      await Promise.all(some.map(async (h) => { for (const p of await threes(h)) votes.set(p, (votes.get(p) || 0) + 1); }));
      const l = [...votes].sort((x, y) => y[1] - x[1] || x[0] - y[0]), of = ([p, n]) => Object.assign(amAt(p >> 9), { l: "grt"[(p >> 7) & 3], i: p & 127, n, p }), out = l.slice(0, 16).map(of), top = l.filter((x) => x[1] === l[0][1]); out.many = top.length;
      // (a saying that's all over Shas: the first amud that speaks of it — it's there again and again, in the Gemara and in Rashi and Tosfos on it)
      if (top.length > 10) { const by = new Map(); for (const [p] of top) by.set(p >> 9, (by.get(p >> 9) || 0) + 1); const most = Math.max(...by.values()), a = [...by].filter((x) => x[1] >= Math.max(3, most * .6)).sort((x, y) => x[0] - y[0])[0]; if (a) out.home = top.filter(([p]) => p >> 9 === a[0]).map(of); }
      WH.set(id, out); if (WH.size > 300) WH.delete(WH.keys().next().value); return out;
    }
    // (the same words in two places: where they are a mishnah, before where the Gemara brings it)
    const mishFirst = ({ K, l, m, r }) => (l !== "g" || !r || r.s0 == null || TO(m) ? 0 : MI(m) ? 1 : whatIs(K.data, r.s0) === "m" ? 2 : 0);
    // words with no place given: where they are from — if it's plain (in one place, in two or three, or on a daf it speaks of).
    // p.run: the words that follow "אמרו חז״ל" — how many of them are the quotation isn't known
    async function fromAll(p, links) {
      const n = p.D.reduce((n, x) => n + x.w.length, 0), three = p.q && p.D.length === 3 && n >= 13;      // ("ארבעה נכנסו בפרדס": three words in marks, if it's only one place that has them)
      if (three) {
        const c = await whence(p.t), seen = new Set(), ok = []; if (!c.length || c.many > 8) return null;
        for (const x of c) { if (x.l !== "g" || seen.has(x.m + x.d)) continue; seen.add(x.m + x.d); const K = await look(x.m, x.d), r = inLane(p.D, K.g, "g", null); if (r && r.q >= .94) ok.push(Object.assign({}, x, { r, K })); }
        return ok.length === 1 ? ok[0] : null;
      }
      if (p.D.length < 4 || n < 13 || (!p.q && !p.run && p.D.length < 5 && n < 17)) return null;
      const c = await whence(p.t); if (!c.length || (p.run && c[0].n < 2)) return null;
      const near = (x) => (links.some((y) => y.m === x.m && y.d === x.d) ? 2 : links.some((y) => y.m === x.m) ? 1 : 0), ok = [], seen = new Set();
      const l = c.filter((x) => x.n * 2 >= c[0].n).sort((x, y) => (y.n - x.n) || near(y) - near(x) || "grt".indexOf(x.l) - "grt".indexOf(y.l) || x.p - y.p), all = c.many > 10 && !near(l[0]), said = p.q || p.D.length > 4; if (all && !(said && c.home)) return null;
      for (const x of all ? c.home : l) {
        const k = x.m + x.d + x.l + (x.l === "g" ? "" : x.i); if (seen.has(k)) continue; seen.add(k); if (seen.size > 6) break;
        const K = await look(x.m, x.d); let r = null, q = 0;
        if (p.run) { r = runIn(p.D, x.l === "g" ? K.g : K[x.l].filter((y) => y.s === x.i)); if (r && r.hit >= 4 && r.let1 >= 15) { q = r.let1 / 100; r.s0 = K[x.l === "g" ? "g" : x.l][0] && (x.l === "g" ? K.g[r.j].s : x.i); r.s1 = x.l === "g" ? K.g[r.eb].s : x.i; } }
        else { r = inLane(p.D, K[x.l], x.l, x.l === "g" ? null : x.i); q = r && r.q >= .86 ? r.q : 0; }
        if (q) ok.push(Object.assign({}, x, { r, K, q, near: near(x) }));
      }
      if (!ok.length) return null; const top = Math.max(...ok.map((x) => x.q)), best = ok.filter((x) => x.q >= top - .06).sort((x, y) => (y.near > 1) - (x.near > 1) || (y.l === "g") - (x.l === "g") || (Math.abs(x.q - y.q) < .02 ? mishFirst(y) - mishFirst(x) : 0) || y.near - x.near || "grt".indexOf(x.l) - "grt".indexOf(y.l) || (Math.abs(x.q - y.q) < .07 ? x.p - y.p : y.q - x.q));      // (the same words in several places: where they're said first)
      if (best[0].l !== "g" && !p.comm && best[0].near < 2) { const g = await inGem(p.D, c); if (g) return g; }
      return best[0].near || said || best.filter((x) => x.l === best[0].l).length <= 3 ? best[0] : null;
    }
    /* word for word only in a Rashi or a Tosfos that speaks of it ("באותה שעה נראתה לו דיוקנו של אביו" — Tosfos in Shabbat, of the Gemara in
       Sotah) and nobody said Rashi or Tosfos: the Gemara, if the same words are together there in another order or form */
    async function inGem(D, c) {
      if (D.length < 5) return null; const all = D.reduce((n, x) => n + x.w.length, 0), seen = new Set(); let best = null;
      for (const x of c) {
        if (x.l !== "g" || seen.has(x.m + x.d)) continue; seen.add(x.m + x.d); const K = await look(x.m, x.d), W = K.g;
        for (let j = 0; j < W.length; j++) {
          if (!D.some((y) => sim(y, W[j]) >= .8)) continue; const on = new Set(); let t = 0, e = j, k = 0;
          for (let z = j; z < Math.min(W.length, j + D.length + 6); z++) { const i = D.findIndex((y, i) => !on.has(i) && sim(y, W[z]) >= .8); if (i < 0) continue; on.add(i); t += D[i].w.length; e = z; k++; }
          if (k >= 5 && t >= all * .8 && (!best || t - (e - j) * .2 > best.v)) best = { v: t - (e - j) * .2, y: Object.assign({}, x, { K, r: { q: t / all, s0: W[j].s, s1: W[e].s, a: W[j].a, b: W[e].b } }) };
        }
      }
      return best && best.y;
    }
    /* ── sections of the Gemara (the owner, 30 Dec 2026: "The site should be able to automatically ascertain where sections of
       Gemara are from by matching the text and source them automatically also … What im getting now is if the daf and amud is
       said before, that is created as an empty source from that location"). Every stretch of Hebrew in a dvar Torah — in marks or
       not, its daf named or not — is laid beside Shas word by word: vowels or none, א״ר and הקב״ה, a word left out or added, dots
       or וכו׳ for what's passed over, and on from one line and one amud to the next. A Rashi or a Tosfos the same way. ── */
    const atomsOf = (l) => { const o = []; let etc = false; l.forEach((x, n) => { if (ETC.test(x.w) && x.ab) { etc = true; return; } for (const w of longOf(x)) { const k = skel(w); if (!k) continue; o.push({ k, n, x: w === x.w ? x : { w }, dots: etc || !!x.dots }); etc = false; } }); return o; };
    const laneAt = (K, l, i) => { const c = K.at || (K.at = {}), id = l === "g" ? "g" : l + i; if (c[id]) return c[id]; const W = l === "g" ? K.g : K[l].filter((x) => x.s === i), A = atomsOf(W), at = new Map(); for (let j = 0; j + 2 < A.length; j++) { const k = `${A[j].k} ${A[j + 1].k} ${A[j + 2].k}`; (at.get(k) || at.set(k, []).get(k)).push(j); } return (c[id] = { W, A, at }); };
    /* the words D beside G's: runs of three and more that are the same in both, one after another with little between, filled out
       word by word → { i0, i1, j0, j1 (the first and last of each, i1 and j1 past the end), hit, let1, cov (how much of what it covers of D is there) } */
    function beside2(D, G) {
      const A = G.A, runs = [], open = new Map();
      for (let i = 0; i + 2 < D.length; i++) { const l = G.at.get(`${D[i].k} ${D[i + 1].k} ${D[i + 2].k}`); if (!l || l.length > 14) continue; for (const j of l) { const g = j - i, r = open.get(g); if (r && i <= r.i1 - 2) r.i1 = i + 3; else { const z = { i0: i, i1: i + 3, j0: j }; open.set(g, z); runs.push(z); } } }
      if (!runs.length) return null; for (const r of runs) { r.n = r.i1 - r.i0; r.j1 = r.j0 + r.n; }
      const dotted = (a, b) => { for (let i = a; i <= b && i < D.length; i++) if (D[i].dots) return true; return false; };
      let best = null; runs.sort((x, y) => x.i0 - y.i0 || x.j0 - y.j0);
      runs.forEach((r, y) => {
        r.s = r.n; r.p = null;
        for (let x = y - 1; x >= 0; x--) {
          const q = runs[x]; if (q.i0 >= r.i0 || q.j0 >= r.j0) continue; const ov = Math.max(0, q.i1 - r.i0, q.j1 - r.j0), gi = Math.max(0, r.i0 - q.i1), gj = Math.max(0, r.j0 - q.j1); if (r.n - ov < 1 || gi > 9) continue;
          const dots = dotted(q.i1, r.i0); if (gj > (dots ? 220 : 18)) continue; const v = q.s + r.n - ov - .5 * gi - (dots ? .01 : .14) * gj; if (v > r.s) { r.s = v; r.p = q; }
        }
        if (!best || r.s > best.s) best = r;
      });
      const like = (i, j) => D[i].k === A[j].k || sim(D[i].x, A[j].x) >= .7, hit = new Set(), chain = []; for (let r = best; r; r = r.p) chain.unshift(r);
      chain.forEach((r, y) => {
        for (let i = r.i0; i < r.i1; i++) hit.add(i); if (!y) return; const q = chain[y - 1], a = q.i1, b = r.i0, c = q.j1, d = Math.min(r.j0, q.j1 + 24); if (b <= a || d <= c) return;
        // (what's between two runs: as many of its words as are there in order)
        const m = b - a, n = d - c, T = Array.from({ length: m + 1 }, () => new Uint8Array(n + 1)); for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) T[i][j] = like(a + i, c + j) ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
        for (let i = 0, j = 0; i < m && j < n; ) { if (like(a + i, c + j) && T[i][j] === T[i + 1][j + 1] + 1) { hit.add(a + i); i++; j++; } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
      });
      let i0 = chain[0].i0, j0 = chain[0].j0, i1 = chain[chain.length - 1].i1, j1 = chain[chain.length - 1].j1;
      // (and on from its two ends, a word misread or left out and all)
      for (const dir of [-1, 1]) {
        let i = dir < 0 ? i0 - 1 : i1, j = dir < 0 ? j0 - 1 : j1, slip = 0; const okI = (x) => x >= 0 && x < D.length, okJ = (x) => x >= 0 && x < A.length, two = (x, y) => okI(x) && okJ(y) && like(x, y) && (!okI(x + dir) || (okJ(y + dir) && like(x + dir, y + dir)));
        while (okI(i) && okJ(j) && !(dir > 0 && D[i].dots) && !(dir < 0 && D[i + 1] && D[i + 1].dots)) {
          if (like(i, j)) { hit.add(i); if (dir < 0) { i0 = i; j0 = j; } else { i1 = i + 1; j1 = j + 1; } i += dir; j += dir; if (slip) slip -= .34; continue; }
          if (slip > 1) break; slip++;
          if (two(i + dir, j + dir)) { i += dir; j += dir; } else if (two(i + dir, j)) i += dir; else if (two(i, j + dir)) j += dir; else if (two(i, j + 2 * dir)) j += 2 * dir; else if (two(i + 2 * dir, j + dir)) { i += 2 * dir; j += dir; } else break;
        }
      }
      let n = 0, let1 = 0; for (const i of hit) if (i >= i0 && i < i1) { n++; let1 += D[i].x.w.length; }
      return { i0, i1, j0, j1, hit: n, let1, cov: n / Math.max(1, i1 - i0) };
    }
    // the amudim (and the comments on them) that have most of these words three at a time → [{ m, d, l, i, v, n }]; few: how many places its rarest three are in
    async function seek(D, lo, hi) {
      const H = new Map(); for (let i = lo; i + 2 < hi; i++) if (!D[i + 1].dots && !D[i + 2].dots) H.set(fnv(`${D[i].k} ${D[i + 1].k} ${D[i + 2].k}`), i);
      const l = [...H.keys()], z = Math.min(l.length, 7 + Math.floor((hi - lo) / 10), 24), some = l.filter((_, i) => l.length <= z || Math.floor(i * z / l.length) !== Math.floor((i - 1) * z / l.length)), V = new Map(); let few = 1e9;
      await Promise.all(some.map(async (h) => { const P = await threes(h); if (!P.length) return; few = Math.min(few, P.length); if (P.length > 90) return; const w = 1 / (1 + Math.log2(P.length)); for (const k of new Set(P.map((p) => (((p >> 7) & 3) ? p : (p >> 9) << 9)))) { const x = V.get(k) || V.set(k, { v: 0, n: 0 }).get(k); x.v += w; x.n++; } }));
      const out = [...V].map(([k, x]) => Object.assign(amAt(k >> 9), { l: "grt"[(k >> 7) & 3], i: k & 127 }, x)).sort((x, y) => y.v - x.v || "grt".indexOf(x.l) - "grt".indexOf(y.l)); out.few = few; return out;
    }
    const COMM_SAID = /רש["״]י|רשב["״]ם|תוס|Rashi|Rashbam|Tos[ae]?f/i;
    // (words on a page of the Mishnah are of the mishnah that's named: "(אבות א, ב) … (שם, ו)" are two)
    const ofMn = (y, m, d, data, w) => { if (!y.mn) return true; const a = mnOf(m, d, data, w[0], w[1]); return !a || (a[0] === y.mn[0] && TO(m)) || (a[0] === y.mn[0] && a[1] <= y.mn[2] && a[2] >= y.mn[1]); };
    /* o: { refs: the other places named (pesukim), pes: pesukim's words found, skip(a, b): said to be another's (a meforash, a Midrash) }
       → { secs: [{ a, b (in the text), m, d, l, i, w, x (the link that names it), of (the first of them it goes on from) }], en: [{ a, b }] (its translation, copied with it), part } */
    async function sections(text, links, o = {}, breathe) {
      await index(); const rest = breathe || (async () => {}), S = [], secs = [], inRef = (i, e) => links.some((x) => i < x.b && x.a < e) || (o.refs || []).some((x) => i < x.b && x.a < e); let at = 0, part = false, asked = 0;
      for (const line of text.split("\n")) {
        let c = null, last = 0;
        for (const m of line.matchAll(WORD)) {
          const i = at + m.index, e = i + m[0].length, gap = c ? text.slice(last, i) : ""; if (c && /[A-Za-z]/.test(gap)) { S.push(c); c = null; } if (!c) c = { W: [] }; last = e;
          const t = m[0].replace(MARKS, ""), br = inRef(i, e); c.W.push({ w: t.replace(/[^א-ת]/g, ""), ab: /["״'׳]/.test(t), q: /["״]/.test(t), i, e, br, dots: /\.\.|…/.test(gap) });
        }
        if (c) S.push(c); at += line.length + 1;
      }
      const near = (a, b) => links.map((x) => ({ x, d: x.b <= a ? a - x.b : x.a >= b ? (x.a - b) * 1.6 : 0 })).filter((y) => y.d < 700).sort((u, v) => u.d - v.d).slice(0, 3).map((y) => y.x);
      const pasuk = (x) => (o.pes || []).some((f) => x.i < f.b && f.a < x.e);
      for (const st of S) {
        const W = st.W.filter((x) => !x.br), D = atomsOf(W); if (D.length < 3) continue; await rest();
        const todo = [[0, D.length]];
        while (todo.length) {
          const [lo, hi] = todo.pop(); if (hi - lo < 3) continue; const E = D.slice(lo, hi), a = W[E[0].n].i, b = W[E[E.length - 1].n].e, letters = E.reduce((n, x) => n + x.x.w.length, 0), all = E.filter((x) => pasuk(W[x.n])).length / E.length, prev = secs[secs.length - 1];
          let best = null; const seen = new Set(), P = [];
          const tryAt = async (m, d, l, i, bonus, how) => {
            if (!M(m) || !has(m, num(d))) return; const id = `${m}|${d}|${l}|${l === "g" ? "" : i}`; if (seen.has(id)) return; seen.add(id); const K = await look(m, d), r = beside2(E, laneAt(K, l, i)); if (!r) return;
            const v = r.let1 * r.cov + bonus + (l === "g" ? mishFirst({ K, l, m, r: { s0: laneAt(K, l, i).W[laneAt(K, l, i).A[r.j0].n].s } }) * .3 : 0); if (!best || v > best.v) best = { m, d, l, i, r, K, v, how };
          };
          // on from the one before it (the next line, the next amud); on the daf that's named by it; and then in all of Shas
          const goes = prev && a > prev.b && a - prev.b < 2600 && !/\n[ \t]*\n[^\n]*[A-Za-z][^\n]*\n[ \t]*\n/.test(text.slice(prev.b, a)); if (goes) { await tryAt(prev.m, prev.d, prev.l, prev.i, 7, "on"); if (prev.l === "g") await tryAt(prev.m, amud(num(prev.d) + 1), "g", 0, 6, "on"); }
          for (const x of near(a, b)) {
            const li = /^([rt])(\d+)$/.exec(x.ln || ""), ln = li ? [li[1]] : x.ln === "r" || x.ln === "b" ? ["r"] : x.ln === "t" ? ["t"] : x.ln === "rt" ? ["r", "t"] : ["g", "r", "t"];
            for (const d of x.ds || [x.d, amud(num(x.d) ^ 1), amud(num(x.d) + 1), amud(num(x.d) - 1)]) { if (!has(x.m, num(d))) continue; const { data } = await look(x.m, d); for (const l of ln) { if (l === "g") await tryAt(x.m, d, "g", 0, YE(x.m) ? 16 : 8, "named"); else if (li) await tryAt(x.m, d, l, +li[2], 8, "named"); else for (let i = 0; i < data[l].length; i++) await tryAt(x.m, d, l, i, l === ln[0] ? 7 : 2, "named"); } if (best && best.r.cov > .85 && best.r.hit > E.length * .8) break; }
          }
          const sure = best && best.r.cov >= .8 && best.r.hit >= E.length * .75;
          if (!sure && E.length >= 5 && letters >= 16 && all < .75 && asked < 60 && !(o.skip && o.skip(a, b))) {
            asked++; let l = []; try { l = await seek(E, 0, E.length); } catch { part = true; }
            // (what a Rashi or a Tosfos says over of the Gemara is the Gemara's, unless they are named)
            const comm = COMM_SAID.test(text.slice(Math.max(0, a - 90), a) + text.slice(b, b + 60)); for (const x of l.slice(0, 5)) { if (x.n < 2 && E.length > 8 && l[0].n > 2) break; await tryAt(x.m, x.d, x.l, x.i, x.l !== "g" ? 0 : comm ? 1 : 1 + letters * .18, "found"); } if (best) best.few = l.few;
          }
          if (!best) continue; const { r } = best, how = best.how, mine = E.slice(r.i0, r.i1), pas = mine.filter((x) => pasuk(W[x.n])).length / mine.length, out = mine.length - mine.filter((x) => pasuk(W[x.n])).length;
          const ok = how === "found" ? r.hit >= 5 && r.let1 >= 17 && r.cov >= (r.hit > 9 ? .7 : .8) && pas < .7 && (best.few < 12 || r.hit >= 9) : how === "on" ? r.hit >= 3 && r.let1 >= 9 && r.cov >= .7 && (out > 1 || r.j0 < 9 || (prev.d === best.d && r.j0 >= prev.j1 - 4 && r.j0 < prev.j1 + 26)) : r.hit >= 4 && r.let1 >= 12 && r.cov >= .62 && (pas < .8 || out > 2);
          if (!ok || (o.strict && !(r.hit >= 8 && r.cov >= .9))) continue; await rest();
          // the whole of what's quoted: a word or two at its ends that the site's text has otherwise is part of it (not past its quotation marks: … יוסף קבור" ועוד. ועיין)
          let i0 = lo + r.i0, i1 = lo + r.i1; const n0 = D[i0].n, n1 = D[i1 - 1].n, big = r.i1 - r.i0; let f = n0, t = n1; const lead = W.slice(D[lo].n, n0), tail = W.slice(n1 + 1, hi < D.length ? D[hi].n : W.length);
          if (lead.length && lead.length <= Math.min(4, big * .3) && !/[:(\[]|\.\s|,\s*$|(?:^|\s)["״“”„]$/.test(text.slice(lead[0].i, W[n0].i)) && !o.said?.(text.slice(lead[0].i, W[n0].i))) f = n0 - lead.length;
          if (tail.length && tail.length <= Math.min(4, big * .3) && !/[(\[]|[.:]\s|^["״“”]\s/.test(text.slice(W[n1].e, tail[0].i + 1))) t = n1 + tail.length;
          const G = laneAt(best.K, best.l, best.i), w = [G.W[G.A[r.j0].n].a, G.W[G.A[r.j1 - 1].n].b], s0 = G.W[G.A[r.j0].n].s;
          let xa = W[f].i, xb = W[t].e; if ((text.slice(xa, xb).match(/(?<![א-ת\u0591-\u05c7])["״“”„]|["״“”„](?![א-ת])/g) || []).length % 2) { if (/["״“„]/.test(text[xa - 1] || "")) xa--; else if (/["״”]/.test(text[xb] || "")) xb++; }
          if (o.his && o.his(xa, xb)) { if (lo < i0) todo.push([lo, i0]); if (i1 < hi) todo.push([i1, hi]); continue; }      // (said to be a meforash's, who brings it: his, if he has it)
          const x = { a: xa, b: xb, m: best.m, d: best.d, l: best.l, i: best.l === "g" ? s0 : best.i, w, j0: r.j0, j1: r.j1, hit: r.hit, let1: r.let1, cov: r.cov, how, data: best.K.data };
          // (the marks about it, and the stop after it, are left out; an abbreviation's own stays)
          secs.push(x); secs.sort((u, v) => u.a - v.a); if (lo < i0) todo.push([lo, i0]); if (i1 < hi) todo.push([i1, hi]);
        }
      }
      // its translation, copied under it: the lines after it whose words are those of Sefaria's English of it (the places it names are its own)
      const en = [];
      for (const [k, x] of secs.entries()) {
        if (x.l !== "g") continue; const sf = await enData(x.m, x.d).catch(() => null); if (!sf) continue; const K = await look(x.m, x.d), a = K.segs.findIndex((g) => g[1] > x.w[0]), b = K.segs.findIndex((g) => g[1] >= x.w[1]), has2 = new Set(); for (let i = Math.max(0, a - 1); i <= Math.min(sf.length - 1, (b < 0 ? sf.length : b) + 1); i++) enBag(sf[i] || "").forEach((w) => has2.add(w));
        const stop = k + 1 < secs.length ? secs[k + 1].a : text.length; let p = text.indexOf("\n", x.b), miss = 0;
        while (p >= 0 && p < stop && miss < 2) {
          const q0 = p + 1, e = text.indexOf("\n", q0), q1 = Math.min(e < 0 ? text.length : e, stop), line = text.slice(q0, q1); p = e; if (!line.trim()) { if (e < 0) break; continue; }
          const l = [...enBag(line)], n = l.filter((w) => has2.has(w)).length; if ((line.match(/[A-Za-z]/g) || []).length < 30 || l.length < 5) { miss++; continue; } if (n < l.length * .55) break; en.push({ a: q0, b: q1, of: x }); miss = 0;
        }
      }
      // which of the places named is each one's: said before it, or in brackets after it
      /* (two that don't follow on word for word are two, not one, when they are of two mishnayot — "…" (אבות א:ב) "…" (אבות א:ו) — or each has
         brackets of its own right after it) */
      const inBr = (x) => links.find((y) => y.a >= x.b && y.a - x.b < 12 && y.m === x.m), apart = (p, x) => {
        if (x.d === p.d && x.j0 <= p.j1 + 3) return false; if (inBr(p) && inBr(x) && inBr(p) !== inBr(x)) return true; if (!MI(x.m) || x.l !== "g") return false;
        const u = mnOf(p.m, p.d, p.data, p.w[0], p.w[1]), v = mnOf(x.m, x.d, x.data, x.w[0], x.w[1]); return !!u && !!v && (u[0] !== v[0] || v[1] > u[2]);
      };
      let last = null;
      for (const x of secs) {
        const between = (a, b) => text.slice(a, b), prev = last;
        // (it goes on from the one before: the next words of the amud, or the next amud's first)
        const on = prev && prev.m === x.m && prev.l === x.l && (x.l === "g" || (prev.i === x.i && prev.d === x.d)) && !/[A-Za-z]{3}/.test(en.filter((z) => z.a >= prev.b && z.b <= x.a).reduce((t, z) => t.replace(text.slice(z.a, z.b), ""), between(prev.b, x.a))) && ((x.d === prev.d && x.j0 >= prev.j1 - 3) || num(x.d) === num(prev.d) + 1) && !apart(prev, x); last = x;
        const ln = (y) => !y.ln || (/^[rt]\d+$/.test(y.ln) ? y.ln === x.l + x.i : y.ln === "rt" ? x.l !== "g" : (y.ln === "b" ? "r" : y.ln) === x.l), fits = (y) => y.m === x.m && Math.abs(num(y.d) - num(x.d)) <= (y.am ? 1 : 2) && ln(y) && !(y.ln && x.l === "g") && (x.l !== "g" || ofMn(y, x.m, x.d, x.data, x.w));
        const free = (y) => !secs.some((z) => z !== x && z.x === y && !(on && (z === prev || z.of === (prev.of || prev))));
        const bef = links.filter((y) => y.b <= x.a && fits(y) && free(y)).sort((u, v) => v.b - u.b)[0], aft = links.filter((y) => y.a >= x.b && fits(y) && free(y)).sort((u, v) => u.a - v.a)[0];
        const okB = bef && x.a - bef.b < 420 && !secs.some((z) => z !== x && z.a >= bef.b && z.b <= x.a) && !links.some((y) => y !== bef && y.a >= bef.b && y.b <= x.a && !fits(y)) && !/\n[ \t]*\n[^\n]*\n[ \t]*\n/.test(between(bef.b, x.a)), okA = aft && aft.a - x.b < 90 && !/[A-Za-zא-ת]{2}[^\n]{30}|\n[^\n]*\n/.test(between(x.b, aft.a)) && !secs.some((z) => z !== x && z.a >= x.b && z.b <= aft.a);
        if (on) { x.of = prev.of || prev; if (okA && !x.of.x) x.of.x = aft; if (okA) x.also = aft; continue; }
        x.x = okA && aft.a - x.b < 12 ? aft : okB ? bef : okA ? aft : null;
      }
      return { secs, en, part };
    }
    async function fromText(text, refs, phrases, breathe, found) {
      await index(); const links = refs.map((x) => Object.assign({}, x)), quotes = [], P = phrases.map((p) => Object.assign({ D: say(p.t) }, p)); const rest = breathe || (async () => {});
      const sides = (x) => { if (x.ds) return x.ds; const o = amud(num(x.d) ^ 1), l = [x.d]; if (!x.am) l.push(o); else l.push(o); for (const k of [1, 2, -1, -2]) { const y = num(x.d) + k; if (has(x.m, y) && !l.includes(amud(y))) l.push(amud(y)); } return l.filter((d) => has(x.m, num(d))); };
      const lanes = (x) => (x.ln === "r" || x.ln === "b" ? ["r"] : x.ln === "t" ? ["t"] : x.ln === "rt" ? ["r", "t"] : ["g", "r", "t"]);
      const para = (x) => [text.lastIndexOf("\n\n", x.a) + 1, (() => { const e = text.indexOf("\n\n", x.b); return e < 0 ? text.length : e; })()];
      const setComm = (x, d, l, i, data) => { const c = data[l][i]; x.d = d; x.ln = l + i; x.dhe = dhShort(c); if (c[3]) x.by = c[3]; };
      const used = [], toks = (a, b) => [...text.slice(a, b).matchAll(WORD)].map((m) => { const t = m[0].replace(MARKS, ""); return { w: t.replace(/[^א-ת]/g, ""), ab: /["״'׳]/.test(t), q: /["״]/.test(t), i: a + m.index, e: a + m.index + m[0].length }; });
      // 1. a dibbur hamatchil named
      for (const x of links) {
        if (!x.dh) continue; await rest(); const he = /[א-ת]/.test(x.dh), D = he ? say(x.dh) : null, E = he ? "" : enSk(x.dh); let best = null;
        for (const d of x.ds || sides(x).slice(0, 2)) for (const l of lanes(x).filter((l) => l !== "g")) {
          const { data } = await look(x.m, d);
          data[l].forEach((c, i) => {
            if (x.ln === "b" ? c[3] !== "rashbam" : x.ln === "r" && c[3] === "rashbam") return; let q = 0; const head = c[1] ? c[1] : String(c[2]).replace(/<[^>]*>/g, "").split(/\s+/).slice(0, 8).join(" ");
            if (D) { const W = say(head), n = Math.min(D.length, W.length); let k = 0; for (let z = 0; z < n; z++) { const v = sim(D[z], W[z]); if (!v) break; k += v; } q = n ? k / Math.min(D.length, Math.max(n, 1)) : 0; if (q < .75) { const m2 = W.length > 1 && matchDH(D, W, () => 0); if (m2 && m2.q >= .8) q = Math.max(q, m2.q * .92); } }
            else { const h = heSk(head); if (E.length >= 2 && (h.startsWith(E) || (E.length > 3 && h.startsWith(E.slice(0, 4))))) q = h.startsWith(E) ? .9 : .76; }
            if (q >= .75 && (!best || q > best.q + (best.d !== d ? .08 : 0.001))) best = { q, d, l, i, data };
          });
        }
        if (best) { setComm(x, best.d, best.l, best.i, best.data); x.sure = true; }
      }
      // 1½. copied from a daf, its place in brackets after it — "… (שבת פח.)" — word for word, however long, a stage at a time
      // with the English between: what's in it isn't linked by itself (as in a comment that's copied)
      const zones = [], isH = (c) => c >= "\u05d0" && c <= "\u05ea";
      // (whole sections of it, found by their words — sections(), above: each the place that names it, or a link by itself)
      const own = new Map();
      for (const z of (found && found.secs) || []) {
        const root = z.of || z, li = z.l !== "g"; used.push([z.a, z.b]); zones.push({ a: z.a, b: z.b }); for (const p of P) if (p.a < z.b && z.a < p.b) p.done = true;
        const set = async (x) => { if (li) setComm(x, z.d, z.l, z.i, (await look(z.m, z.d)).data); else { x.d = z.d; x.w = z.w.slice(); } };
        if (!z.of) {
          let x = z.x ? links[refs.indexOf(z.x)] : null; if (x) quotes.push({ a: z.a, b: z.b }); else { x = { m: z.m, d: z.d, a: z.a, b: z.b, qt: true }; links.push(x); }
          await set(x); x.ws = [[z.a, z.b]]; own.set(z, x);
        } else {
          const x = own.get(root); if (!x) continue; x.ws.push([z.a, z.b]); if (!li && z.d === x.d) { x.w = [Math.min(x.w[0], z.w[0]), Math.max(x.w[1], z.w[1])]; } else if (!li) { if (x.to && x.to.d === z.d) x.to.w = [Math.min(x.to.w[0], z.w[0]), Math.max(x.to.w[1], z.w[1])]; else x.to = { d: z.d, w: z.w.slice() }; }
          if (root.x) quotes.push({ a: z.a, b: z.b }); else { const y = { m: z.m, d: z.d, a: z.a, b: z.b, qt: true, cont: true }; await set(y); links.push(y); }
          if (z.also && z.also !== root.x) { const y = links[refs.indexOf(z.also)]; await set(y); y.cont = true; }
        }
      }
      // (its translation, copied with it)
      for (const z of (found && found.en) || []) { const x = own.get(z.of.of || z.of); if (x) (x.tr || (x.tr = [])).push([z.a, z.b]); }
      links.sort((x, y) => x.a - y.a);
      for (let i = 0; i < links.length; i++) {
        const x = links[i]; if (x.ws || x.cont || used.some((u) => x.a < u[1] && u[0] < x.b)) continue; if (!/^\s*[(\[]/.test(text.slice(x.a, x.b)) && !/^[א-ת״"'׳]+\s*[(\[]/.test(text.slice(x.a, x.b))) continue;
                const back = (e) => { const p = [], c = []; let k = e; for (; k >= 0 && text[k] !== "\n" && p.length < 4000; k--) if (isH(text[k])) { p.push(k); c.push(text[k]); } return { p: p.reverse(), s: c.reverse().join(""), k }; };
        const B = back(x.a - 1); if (B.s.length < 14) continue; await rest(); const li = /^([rt])(\d+)$/.exec(x.ln || ""), tail = B.s.slice(-14); let best = null;
        for (const d of li ? [x.d] : [...new Set([x.d, ...(x.ds || sides(x).slice(0, 2))])]) {
          const K = await look(x.m, d); if (!K.ls) K.ls = { g: K.data.g.join(" ").replace(/<[^>]*>/g, "").replace(/[^א-ת]/g, ""), r: K.data.r.map((c) => ((c[1] || "") + " " + (c[2] || "")).replace(/<[^>]*>/g, "").replace(/[^א-ת]/g, "")), t: K.data.t.map((c) => ((c[1] || "") + " " + (c[2] || "")).replace(/<[^>]*>/g, "").replace(/[^א-ת]/g, "")) };
          for (const l of li ? [li[1]] : lanes(x)) (l === "g" ? [K.ls.g] : K.ls[l]).forEach((S, c) => {
            if (li && c !== +li[2]) return; for (let z = S.indexOf(tail); z >= 0; z = S.indexOf(tail, z + 1)) { let k = 0; while (z - k > 0 && k < B.s.length - 14 && S[z - k - 1] === B.s[B.s.length - 15 - k]) k++; if (!best || k + 14 > best.n) best = { n: k + 14, z0: z - k, z1: z + 14, l, c, d, K, S }; }
          });
          if (best && best.n > 30) break;
        }
        if (!best || best.n < 18) continue; const { l, d, K, S } = best; let a = B.p[B.p.length - best.n], w0 = best.z0; const w1 = best.z1;
        // (from the start of a word)
        const inWord = (i) => { while (i > 0 && /[\u0591-\u05c7]/.test(text[i - 1])) i--; return i > 0 && isH(text[i - 1]); };
        for (let k = B.p.length - best.n; k < B.p.length - 1 && inWord(a); k++) { a = B.p[k + 1]; w0++; }
        const put = (a, b) => { quotes.push({ a, b }); used.push([a, b]); if (b - a > 30) zones.push({ a, b }); };
        put(a, B.p[B.p.length - 1] + 1);
        // (the stages before it, copied with it)
        if (l === "g" && best.n >= B.s.length) for (let e = B.k - 1, n = 0; e > 0 && n < 24; n++) {
          while (e > 0 && /\s/.test(text[e])) e--; const Y = back(e), line = text.slice(Y.k + 1, e + 1); if ((line.match(/[A-Za-z]/g) || []).length > Y.s.length) { e = Y.k - 1; continue; }
          const z = Y.s.length > 7 ? S.lastIndexOf(Y.s, w0) : -1; if (z < 0 || w0 - z > 2500) break; put(Y.p[0], Y.p[Y.p.length - 1] + 1); w0 = z; e = Y.k - 1;
        }
        if (l === "g") { const s0 = K.segs.findIndex((g) => g[1] > w0), s1 = K.segs.findIndex((g) => g[1] >= w1); x.d = d; x.w = [K.segs[Math.max(0, s0)][0], K.segs[s1 < 0 ? K.segs.length - 1 : s1][1]]; } else setComm(x, d, l, best.c, K.data);
        for (const p of P) if (used.some((u) => p.a < u[1] && u[0] < p.b)) p.done = true;
      }
      // 2. the words brought, on the dapim named by them
      const spoken = links.filter((x) => x.qt || x.cont);
      for (const p of P) {
        if (p.D.length < 2 || p.run || p.done) continue; await rest();
        const near = links.filter((x) => !spoken.includes(x)).map((x, i) => ({ x, i, d: x.b <= p.a ? p.a - x.b : x.a >= p.b ? x.a - p.b : 0 })).filter(({ x, d }) => { const [a, b] = para(x); return (p.a >= a && p.b <= b) || (d < 700 && !/\n\n[\s\S]*\n\n/.test(text.slice(Math.min(p.b, x.b), Math.max(p.a, x.a)))); }).sort((u, v) => u.d - v.d).slice(0, 4);
        let hit = null;
        for (const { x } of near) {
          const li = /^([rt])(\d+)$/.exec(x.ln || ""), ds = li ? [x.d] : sides(x); 
          for (const d of ds) {
            const K = await look(x.m, d);
            for (const l of li ? [li[1]] : lanes(x)) { const r = inLane(p.D, K[l], l, li ? +li[2] : null); if (r && r.q >= (p.q ? .72 : .8) && (!hit || r.q > hit.r.q + .1)) hit = { x, d, l, r, K }; if (hit && hit.r.q > .93) break; }
            await rest(); if (hit && hit.x === x) break;
          }
          if (hit) break;
        }
        if (!hit) continue; const { x, d, l, r, K } = hit; p.done = true; quotes.push({ a: p.a, b: p.b }); used.push([p.a, p.b]);
        if (l === "g") { if (/^[rt]/.test(x.ln || "")) continue; const w = [K.segs[r.s0][0], K.segs[r.s1][1]]; if (x.ws || !ofMn(x, x.m, d, K.data, [r.a, r.b])) { if (x.ws && w[0] < x.w[1] && w[1] > x.w[0]) continue; const y = { m: x.m, d, a: p.a, b: p.b, qt: true, w, wx: [r.a, r.b] }; quotes.splice(quotes.findIndex((q) => q.a === p.a && q.b === p.b), 1); links.push(y); continue; } if (!x.w || x.d !== d) { if (!x.w) { x.d = d; x.w = w; x.wx = [r.a, r.b]; x.wd = p.a <= x.a ? x.a - p.b : p.a - x.b; } } else if (w[0] <= x.w[1] + 400 && w[1] >= x.w[0] - 400) { x.w = [Math.min(x.w[0], w[0]), Math.max(x.w[1], w[1])]; delete x.wx; } }
        else if (!/\d/.test(x.ln || "") && (x.ln || !x.w)) setComm(x, d, l, r.s0, K.data);
      }
      // 3. said in its own words (Hebrew), or in English
      for (let i = 0; i < links.length; i++) {
        const x = links[i]; if (x.w || x.mn || /\d/.test(x.ln || "")) continue; await rest();
        const [p0, p1] = para(x), a = Math.max(p0, i && links[i - 1].a >= p0 ? links[i - 1].b : p0, x.a - 600), b = Math.min(p1, i + 1 < links.length ? links[i + 1].a : p1, x.b + 500), before = text.slice(a, x.a), after = text.slice(x.b, b), all = before + " " + after;
        const heb = (all.match(/[א-ת]/g) || []).length, lat = (all.match(/[A-Za-z]/g) || []).length;
        if (heb > 14) {
          const D = toks(Math.max(a, x.a - 420), x.a).concat(toks(x.b, Math.min(b, x.b + 320))).filter((t) => !used.some((u) => t.i < u[1] && u[0] < t.e)); let best = null;
          for (const d of sides(x).slice(0, x.am ? 3 : 4)) { const K = await look(x.m, d); for (const l of x.ln ? lanes(x) : ["g"]) { const r = runIn(D, K[l]); if (r && (!best || r.let1 > best.r.let1 * 1.25)) best = { r, d, l, K }; } if (best && best.d === x.d) break; }
          if (best) { const { r, d, l, K } = best, s0 = K[l][r.j].s, s1 = K[l][r.eb].s, q0 = D[r.i].i, q1 = D[r.ea].e; used.push([q0, q1]); if (r.hit >= 4 && r.hit >= (r.ea - r.i + 1) * .8 && !(q0 < x.a && q1 > x.b)) quotes.push({ a: q0, b: q1 }); if (l === "g") { x.d = d; x.w = [K.segs[s0][0], K.segs[s1][1]]; } else setComm(x, d, l, s0, K.data); continue; }
        }
        if (lat > 34 && !x.ln) {
          // (the sentence it's in, and what comes before and after it)
          const s0 = before.search(/[^.!?]*$/), pre = before.slice(s0), e = after.search(/[.!?](?:\s|$)/), post = e < 0 ? after : after.slice(0, e + 1), tight = (pre + " " + post).trim(), more = tight.length < 90 ? before.slice(0, s0).split(/(?<=[.!?])\s+/).slice(-2).join(" ") + " " + (e < 0 ? "" : after.slice(e + 1).split(/(?<=[.!?])\s+/).slice(0, 2).join(" ")) : before.slice(0, s0).split(/(?<=[.!?])\s+/).slice(-1).join(" ") + " " + (e < 0 ? "" : after.slice(e + 1).split(/(?<=[.!?])\s+/).slice(0, 1).join(" "));
          let best = null; for (const d of x.am ? [x.d] : sides(x).slice(0, 2)) { const K = await look(x.m, d), sf = await enData(x.m, d).catch(() => []); const r = enPlace(tight, more, sf, K.segs); if (r && (!best || r.v > best.r.v)) best = { r, d, K }; }
          if (best) { x.d = best.d; x.w = [best.K.segs[best.r.i][0], best.K.segs[best.r.j][1]]; x.en = true; }
        }
      }
      for (let i = links.length - 1; i >= 0; i--) if (links[i].soft && !/\d/.test(links[i].ln || "")) links.splice(i, 1);
      for (const x of links) { if (/^(?:rt|b)$/.test(x.ln || "")) x.ln = x.ln === "b" ? "r" : ""; delete x.sure; delete x.wd; }
      // 4. words that name no place: looked up in all of Shas
      let n = 0, part = false;
      for (const p of P) {
        if (p.done || n >= 40 || used.some((u) => p.a < u[1] && u[0] < p.b)) continue; await rest(); n++; if (p.run) p.D = toks(p.a, p.b).filter((t) => t.w); p.comm = COMM_SAID.test(text.slice(Math.max(0, p.a - 90), p.a) + text.slice(p.b, p.b + 60)); let y = null; try { y = await fromAll(p, links); } catch { part = true; break; }        // (no connection: left as they are)
        if (!y) continue; const x = { m: y.m, d: y.d, a: p.run ? p.D[y.r.i].i : p.a, b: p.run ? p.D[y.r.ea].e : p.b, qt: true }; used.push([x.a, x.b]); if (y.l === "g") { x.w = [y.K.segs[y.r.s0][0], y.K.segs[y.r.s1][1]]; if (y.r.b > y.r.a) x.wx = [y.r.a, y.r.b]; } else setComm(x, y.d, y.l, y.i, y.K.data); links.push(x); p.done = true;
      }
      // (a mishnah: all of it, where no words of it are brought; and its perek and mishnah, by where the words are)
      for (const x of links) {
        if (!MI(x.m)) continue; const data = await amudData(x.m, x.d).catch(() => null); if (!data) continue;
        if (!x.w && x.loose) continue; if (!x.w && x.mn) { const S = segsOf(data), on = S.filter((_, i) => { const v = mnAt(data, i); return v >= x.mn[1] && v <= (x.mn[2] || x.mn[1]); }); if (on.length) { x.w = [on[0][0], on[on.length - 1][1]]; x.all = 1; } }
        const w = x.wx || x.w; x.at = w ? mnOf(x.m, x.d, data, w[0], w[1]) : x.mn; if (x.to && x.at) { const d2 = await amudData(x.m, x.to.d).catch(() => null), y = d2 && mnOf(x.m, x.to.d, d2, x.to.w[0], x.to.w[1]); if (y && y[0] === x.at[0]) x.at = [x.at[0], x.at[1], y[2]]; delete x.to; }
      }
      return { links, quotes, zones, part };
    }
    /* every place in Shas and the Mishnah that has these words — a word otherwise, or left out, and all —, the likeliest first: offered when you link by
       hand, and where a quotation is asked where it's from (the owner, 30 Dec 2026: "first look for a possuk, then a Gemara/ mishna then a
       meforash") → links as fromText's, with q: how much of the words is there (up to 1) */
    async function places(t, max = 4) {
      await index(); const D = atomsOf(say(t)), C = new Map(), out = [], add = (x) => { const k = `${x.m}|${x.d}|${x.l}|${x.l === "g" ? 0 : x.i}`; if (!C.has(k)) C.set(k, x); }; if (D.length < 3) return out;
      const c = await whence(t); (c.home || []).forEach(add); c.forEach(add); (await seek(D, 0, D.length)).slice(0, 10).forEach(add); const L = IDX.sedarim.concat(IDX.mish || []).flatMap((z) => z.m), rank = (x) => L.indexOf(x.m) * 1e3 + num(x.d);
      for (const x of [...C.values()].slice(0, 20)) {
        const K = await look(x.m, x.d), W = laneAt(K, x.l, x.l === "g" ? 0 : x.i), r = beside2(D, W); if (!r || r.hit < Math.max(3, D.length * .6) || r.let1 < 9) continue; const a = W.W[W.A[r.j0].n], b = W.W[W.A[r.j1 - 1].n];
        const y = { m: x.m, d: x.d, qt: true, q: Math.min(1, r.hit / D.length) * (.5 + r.cov / 2), g: x.l === "g", mf: mishFirst({ K, l: x.l, m: x.m, r: { s0: a.s } }), o: rank(x) };
        if (y.g) { y.w = [K.segs[a.s][0], K.segs[b.s][1]]; y.wx = [a.a, b.b]; if (MI(x.m)) { y.at = mnOf(x.m, x.d, K.data, a.a, b.b); if (!y.at) continue; } } else { const z = K.data[x.l][x.i]; y.ln = x.l + x.i; y.dhe = dhShort(z); if (z[3]) y.by = z[3]; }
        out.push(y);
      }
      const top = Math.max(0, ...out.map((x) => x.q)); return out.filter((x) => x.q >= top - .25).sort((x, y) => Math.round((y.q - x.q) * 9) || y.g - x.g || y.mf - x.mf || x.o - y.o).slice(0, max);
    }

    return {
      renderHome, renderDaf, needs, openPick, words, mishnah, pgOf, yomiText,
      // how an amud opens, for the home page
      opening: async (m, d, h) => { await index(); if (!M(m) || !has(m, num(d))) return null; const x = await amudData(m, d), v = TO(m) ? +(/-(\d+)$/.exec(h || "") || [])[1] || 1 : 0, i = v ? Math.max(0, x.mn.findIndex((y) => y[1] === v)) : 0, k = v ? x.mn[i][0] : 0, nm = v ? refMn(m, d, x.mn[i][1]) : [nameHe(m, d), nameEn(m, d)]; return { he: nm[0], en: nm[1], t: x.g.slice(k, k + 6).join(" ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 220) }; }, alike, fromText, places, sections, index, sync, settingsHTML, settingsWire, favourites, favCard, unfav, allStages, bookmarks, lastDaf, nameHe, nameEn, hash, hashOf: (m, d) => (IDX && M(m) && d && has(m, num(d)) ? hash(m, d) : ""), pageAt, dafHe, has: (m, d) => !!IDX && has(m, num(d)),
      gather: gatherMode,
      leave() { document.body.classList.remove("gem-gather"); closeStrip(); closeSel(); closeEditor(); closeView(); cur = null; }, cur: () => cur, title: () => (cur ? nameHe(cur.m, cur.d) : ""),
      noteSpot, sameSpot, refit, spotNow, toKept, settingsChanged() { if (cur && $(".gem .daf")) { const at = topWord(); draw(); putWord(at); } },
      types, _: { enData, cenData, cenPart, bitsOf, get now() { return cur; }, spotAt: () => (spotA && !spotA.top ? { k: spotA.k, i: spotA.i } : null), spot: (at) => { const W = at && wordsOn(at.k), w = W && W.words[at.i]; return w ? $(".gem .daf").getBoundingClientRect().top + W.lines[w.ln].mid * zOf() : null; }, inGem, mishSpan, layout, wordsOn, wordAt, setPick, topWord, letters, readSel, pickAB: (l, a, b) => { closeSel(); if (!l) return; const k = l[0], W = wordsOn(k), on = W ? W.words.filter((w) => w.l === l && w.a < b && a < w.b) : []; if (on.length) { setPick(k, on[0].i, on[on.length - 1].i); selBar(); } }, editor, act, tidy, seq, dapimIn, take, link, pieceBefore, literal, enOf, fromText, places, sections, seek, beside2, atomsOf, laneAt, words, whence, inLane, look, matchDH, wordsOf, enPlace, alike, whatIs, amudData, clearOwn, ownStages, get gather() { return gather; } },
    };
  };
})();
