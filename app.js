/* Tanach Reader — vanilla JS single-page app.
   Data: data/index.json
         data/text/<slug>.json          {he:[[...]], en:[[...]]}
         data/<commentary>/<slug>.json   [chapter][verse][comment]   (Hebrew)
         data/<commentary>-en/<slug>.json  same shape, English, aligned 1:1
   Routes (hash): ""                     → home
                  #<slug>-<ch>[-<v>]     → perek
                  #parsha-<id>[-<ch>-<v>] → parsha */
(() => {
  "use strict";
  /* the page puts you back in your place itself (on the same pasuk); the browser restoring an old scroll position on
     a reload or a return — at a moment of its own choosing, into a page that is laid out differently — would move it */
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch {}
  /* this page inside the split pane of another page of the site (see "Beside" further on): the Tanach beside a dvar
     Torah or a sheet — its own view and place (kept in memory, never written over the main page's), the same
     favourites, translations and sheets (written as always, and the main page told) */
  const SITE_V = "33d5fee8a2ee";                                   // (written by tools/build_manifest.py)
  const PANE = (() => { try { return window.parent !== window && /[?&]pane=1(?:&|$)/.test(location.search) && window.parent.location.origin === location.origin; } catch { return false; } })();
  let PANE_FULL = false;
  const SS = PANE ? "tanach:pane:" : "tanach:";                  // (the place kept for this tab: the pane's apart)

  /* ───────── Commentaries registry (add more here later) ───────── */
  const COMMENTARIES = [
    { id: "rashi", he: "רש״י", en: "Rashi", dir: "data/rashi/", enDir: "data/rashi-en/" },
    { id: "ibnezra", he: "אבן עזרא", heIntro: "הקדמת אבן עזרא", en: "Ibn Ezra", dir: "data/ibnezra/", enDir: "data/ibnezra-en/", introDir: "data/ibnezra-intro/", note: "Torah and much of Nach" },
    { id: "ramban", he: "רמב״ן", en: "Ramban", dir: "data/ramban/", enDir: "data/ramban-en/", introDir: "data/ramban-intro/", enSrc: "Chavel" },
    { id: "rashbam", he: "רשב״ם", en: "Rashbam", dir: "data/rashbam/", enDir: "data/rashbam-en/", enSrc: "Munk", note: "Torah" },
    { id: "bachya", he: "רבנו בחיי", heIntro: "הקדמת רבנו בחיי", en: "Rabbeinu Bachya", dir: "data/bachya/", enDir: "data/bachya-en/", introDir: "data/bachya-intro/", enSrc: "Munk", note: "Torah" },
    { id: "sforno", he: "ספורנו", heIntro: "הקדמת הספורנו", en: "Sforno", dir: "data/sforno/", enDir: "data/sforno-en/", introDir: "data/sforno-intro/", enSrc: "Munk", note: "Torah and Shir Hashirim" },
    { id: "kliyakar", he: "כלי יקר", heIntro: "הקדמת כלי יקר", en: "Kli Yakar", dir: "data/kliyakar/", enDir: "data/kliyakar-en/", introDir: "data/kliyakar-intro/", note: "Torah" },
    { id: "orhachaim", he: "אור החיים", heIntro: "הקדמת אור החיים", en: "Or HaChaim", dir: "data/orhachaim/", enDir: "data/orhachaim-en/", introDir: "data/orhachaim-intro/", enSrc: "Munk", note: "Torah" },
    { id: "beishalevi", he: "בית הלוי", heIntro: "הקדמת בית הלוי", en: "Beit HaLevi", dir: "data/beishalevi/", enDir: "data/beishalevi-en/", introDir: "data/beishalevi-intro/", note: "Bereshit and Shemot" },
    { id: "malbim", he: "מלבי״ם", en: "Malbim", dir: "data/malbim/", enDir: "data/malbim-en/", note: "Torah" },
    { id: "guraryeh", he: "גור אריה", en: "Gur Aryeh (Maharal)", dir: "data/guraryeh/", enDir: "data/guraryeh-en/", note: "Torah — the Maharal on Rashi" },
    // (Dec 2026, from Sefaria: the rest of the Mikraot Gedolot — Chizkuni, the Baal HaTurim printed there (Kitzur Ba'al
    // HaTurim), Radak, Ralbag, Abarbanel)
    { id: "chizkuni", he: "חזקוני", heIntro: "הקדמת החזקוני", en: "Chizkuni", dir: "data/chizkuni/", enDir: "data/chizkuni-en/", introDir: "data/chizkuni-intro/", enSrc: "Munk", note: "Torah" },
    { id: "baalhaturim", he: "בעל הטורים", en: "Baal HaTurim", dir: "data/baalhaturim/", enDir: "data/baalhaturim-en/", note: "Torah" },
    { id: "radak", he: "רד״ק", heIntro: "הקדמת הרד״ק", en: "Radak", dir: "data/radak/", enDir: "data/radak-en/", introDir: "data/radak-intro/", note: "Bereshit, Nevi'im, Tehillim, Divrei Hayamim" },
    { id: "ralbag", he: "רלב״ג", heIntro: "הקדמת הרלב״ג", en: "Ralbag", dir: "data/ralbag/", enDir: "data/ralbag-en/", introDir: "data/ralbag-intro/", note: "Torah, Nevi'im Rishonim and much of Ketuvim" },
    { id: "abarbanel", he: "אברבנאל", heIntro: "הקדמת האברבנאל", en: "Abarbanel", dir: "data/abarbanel/", enDir: "data/abarbanel-en/", introDir: "data/abarbanel-intro/", note: "Torah and Nevi'im" },
    // the midrash on each sefer — Midrash Rabbah on the Torah and the Megillot, Midrash Tehillim, Mishlei, Shmuel — under
    // its own name in each sefer (INDEX.midrashTitles); each section starts with its number, in bold
    { id: "midrash", he: "מדרש", en: "Midrash", midrash: true, heIntro: "פתיחתא", dir: "data/midrash/", enDir: "data/midrash-en/", introDir: "data/midrash-intro/", note: "Midrash Rabbah · Tehillim · Mishlei · Shmuel" },
  ];
  const introName = (c) => c.heIntro || `הקדמת ה${c.he}`;
  /* a meforash's name in a given sefer: the midrash is בראשית רבה on Bereshit, מדרש תהלים on Tehillim … */
  const midT = (s) => (typeof INDEX !== "undefined" && INDEX && INDEX.midrashTitles && INDEX.midrashTitles[s]) || null;
  const cmHe = (cm, s) => (!cm ? "" : cm.midrash && midT(s) ? midT(s)[0] : cm.he);
  const cmEn = (cm, s) => (!cm ? "" : cm.midrash && midT(s) ? midT(s)[1] : cm.en);
  /* Pages layout: each commentary can be switched on or off */
  const pgOn = (c) => settings["pg_" + c.id] !== false;
  /* …and put in the reader's order (Settings › Pages mode); a commentary added later goes at the end */
  const pgOrdered = () => {
    const ord = Array.isArray(settings.pg_order) ? settings.pg_order : [];
    const rank = (c) => { const i = ord.indexOf(c.id); return i < 0 ? 100 + COMMENTARIES.indexOf(c) : i; };
    return [...COMMENTARIES].sort((a, b) => rank(a) - rank(b));
  };
  const pgComms = (slug) => pgOrdered().filter((c) => avail(c, slug) && pgOn(c));
  const commMeta = (id) => COMMENTARIES.find((c) => c.id === id);
  /* which commentaries exist for a sefer, and which ones the current layout shows */
  const avail = (c, slug) => (INDEX && INDEX.comm && INDEX.comm[c.id] ? INDEX.comm[c.id].includes(slug) : c.id === "rashi");
  const activeComms = (slug) => settings.view === "pages"
    ? pgComms(slug)
    : COMMENTARIES.filter((c) => c.id === ((readerState && readerState.tab) || "rashi") && avail(c, slug));

  /* ───────── Storage (safe) ───────── */
  /* your account (see "Accounts" further on): what is kept, and this device's sign-in — declared before anything is
     stored, since every store.set notes its change */
  const CLOUD = { apiKey: "AIzaSyD45BCoobOYMp7_lvHB3DSCWC0ZDpcusXc", projectId: "accounts-for-ai-websites" };
  const SYNCED = {
    favourites: { list: true, id: (f) => (f.kind === "intro" ? `i:${f.cid}:${f.b}:${f.key}:${f.p}` : f.cid ? `c:${f.cid}:${f.b}:${f.c}:${f.v}:${f.i}` : `p:${f.b}:${f.c}:${f.v}`), ts: (f) => f.t || 0 },
    bookmarks: { list: true, id: (b) => (b.cid ? `c:${b.cid}:${b.b}:${b.c}:${b.v}:${b.i}` : `p:${b.b}:${b.c}:${b.v}`), ts: (b) => b.t || 0 },
    divrei: { list: true, id: (d) => d.id, ts: (d) => d.u || d.t || 0 },
    sheets: { list: true, id: (x) => x.id, ts: (x) => x.u || x.t || 0 },
    themes: { list: true, id: (x) => x.id, ts: (x) => x.u || x.t || 0 },
    sefarim: { list: true, id: (x) => x.id, ts: (x) => x.u || x.t || 0 },   // (sefarim you added for divrei Torah to be on)
    mytx: { map: true, ts: (x) => (x && x.t) || 0 },
    myhe: { map: true, ts: (x) => (x && x.t) || 0 },
    mytl: { map: true, ts: (x) => (x && x.t) || 0 },          // (your own Hebrew for transliterated words)
    pairs: { pairs: true },
    settings: { whole: true },
    last: { whole: true, lazy: true },        // (where you are reading: sent with the next sync, not on every move)
  };
  let acct = PANE ? null : (() => { try { return JSON.parse(localStorage.getItem("tanach:acct") || "null"); } catch { return null; } })();
  let syncMeta = (() => { try { return JSON.parse(localStorage.getItem("tanach:syncmeta") || "{}"); } catch { return {}; } })();
  let cloudApplying = false, cloudTimer = 0, cloudBusy = false, cloudState = "";
  const saveAcct = () => { try { if (acct) localStorage.setItem("tanach:acct", JSON.stringify(acct)); else localStorage.removeItem("tanach:acct"); } catch {} };
  const saveMeta = () => { try { localStorage.setItem("tanach:syncmeta", JSON.stringify(syncMeta)); } catch {} };
  const cloudReady = () => !!(CLOUD.apiKey && CLOUD.projectId);
  const store = {
    get(k, d) { try { const v = localStorage.getItem("tanach:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) {
      if (PANE && k === "settings") return;                     // (the pane's view is its own; its place is Continue reading too —
                                                                 //  the owner, 14 Dec 2026: "the last place you read should go to continue reading")
      let prev = null; try { prev = localStorage.getItem("tanach:" + k); } catch {}
      try { localStorage.setItem("tanach:" + k, JSON.stringify(v)); } catch {}
      if (PANE) { try { window.parent.postMessage({ tanachPane: "wrote", k, prev }, location.origin); } catch {} return; }   // (the main page sends it on)
      cloudNote(k, prev, v);                                   // your account: note the change and send it on
    },
  };

  const DEFAULTS = {
    mode: "side", nikkud: true, taamim: true, theme: "paper",
    rashiScript: true, rashiEn: true, rashiOpen: false, rashiLines: false, notes: true, copyFmt: "both",
    pasukEn: "metsudah", linkOpen: "split", maftir: true, weekday: false, haftarah: true, haftCustom: "a", petuchot: true, sedarim: true, view: "scroll", myPhrases: true, mfStrip: true, redQuotes: true, listPasuk: true, listParsha: true, listSeder: true,
    pg_rashi: true, pg_ibnezra: true, pg_ramban: true, pg_rashbam: true, pg_bachya: true, pg_sforno: true, pg_kliyakar: true, pg_orhachaim: true, pg_beishalevi: true, pg_malbim: true, pg_guraryeh: true, pg_midrash: true, pg_chizkuni: true, pg_baalhaturim: true, pg_radak: true, pg_ralbag: true, pg_abarbanel: true,
    pg_order: ["rashi", "ibnezra", "ramban", "rashbam", "chizkuni", "baalhaturim", "bachya", "sforno", "kliyakar", "orhachaim", "radak", "ralbag", "abarbanel", "beishalevi", "malbim", "guraryeh", "midrash"],
  };
  const settings = Object.assign({}, DEFAULTS, store.get("settings", {}));
  if (settings.haftOn2 !== 1) { settings.haftarah = true; settings.haftOn2 = 1; store.set("settings", settings); }   // (once, Dec 2026: the haftarah is shown by default)
  if (settings.inlineRashi) settings.rashiOpen = true;
  delete settings.inlineRashi; delete settings.panel; delete settings.scale;   // text size is now fixed to the standard
  let bookmarks = store.get("bookmarks", []);
  let favourites = store.get("favourites", []);
  let copyMode = false;

  /* ───────── Helpers ───────── */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function gematria(n) {
    if (n === 15) return "ט״ו"; if (n === 16) return "ט״ז";
    const ones = ["", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"];
    const tens = ["", "י", "כ", "ל", "מ", "נ", "ס", "ע", "פ", "צ"];
    const hund = ["", "ק", "ר", "ש", "ת"];
    let s = "", x = n;
    while (x >= 400) { s += "ת"; x -= 400; }
    if (x >= 100) { s += hund[Math.floor(x / 100)]; x %= 100; }
    if (x === 15) s += "טו"; else if (x === 16) s += "טז";
    else { s += tens[Math.floor(x / 10)] + ones[x % 10]; }
    return s.length === 1 ? s + "׳" : s.slice(0, -1) + "״" + s.slice(-1);
  }
  const plainGem = (n) => gematria(n).replace(/[׳״]/g, "");
  function parseGematria(str) {
    const v = { א:1,ב:2,ג:3,ד:4,ה:5,ו:6,ז:7,ח:8,ט:9,י:10,כ:20,ך:20,ל:30,מ:40,ם:40,נ:50,ן:50,ס:60,ע:70,פ:80,ף:80,צ:90,ץ:90,ק:100,ר:200,ש:300,ת:400 };
    let t = 0; for (const c of str.replace(/[׳״'"]/g, "")) { if (!v[c]) return NaN; t += v[c]; } return t;
  }

  const RE_TAAMIM = /[֑-ֽ֯]/g;
  const RE_NIKKUD = /[ְ-ׇּֿׁׂׅׄ]/g;
  function heText(html) {
    if (!html) return "";
    if (!settings.taamim || !settings.nikkud) html = html.replace(RE_TAAMIM, "");
    if (!settings.nikkud) html = html.replace(RE_NIKKUD, "");
    return html;
  }
  const heComm = (html) => (settings.nikkud ? html : html.replace(RE_TAAMIM, "").replace(RE_NIKKUD, ""));

  /* Turn stored HTML into clean copyable text (drops footnotes, markers; keeps kri/ktiv brackets) */
  function cleanFrag(frag) {
    frag.querySelectorAll("sup, i.footnote, .footnote, .mam-kq-trivial, .mam-spi-pe, .mam-spi-samekh, button, .rashi-dot, .no-copy").forEach((n) => n.remove());
    // ketiv (…) and qeri […] already carry their own brackets in the text
    frag.querySelectorAll("br").forEach((n) => n.replaceWith(" "));
    return frag;
  }
  const norm = (s) => s.replace(/[    ]/g, " ").replace(/\s+/g, " ").trim();
  function htmlToText(html) { const t = document.createElement("template"); t.innerHTML = html || ""; return norm(cleanFrag(t.content).textContent); }

  let toastTimer;
  function toast(msg, act) {
    const t = $("#toast");
    t.textContent = msg; t.classList.toggle("has-act", !!act);
    if (act) { const b = document.createElement("button"); b.type = "button"; b.className = "toast-act"; b.textContent = act.label; b.addEventListener("click", act.run); t.append(b); }
    t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), act ? 12000 : 2000);
  }

  /* ───────── Data ───────── */
  let INDEX = null, ORDER = [];
  const canon = (slug) => (book(slug).section === "chitzonim" ? "chitzonim" : "tanach");
  const nbBook = (slug, d) => { const s = ORDER[ORDER.indexOf(slug) + d]; return s && canon(s) === canon(slug) ? s : null; };
  const cache = new Map();      // url → promise
  const resolved = new Map();   // url → data (sync access for copy)
  const MISSING = new Set();    // urls that don't exist (404)
  /* memory: the data of the sefarim used last is kept, older ones are let go (a lighter page is less likely
     to be closed by the iPad while it is in the background) */
  const recentSlugs = [];
  const slugOf = (url) => { const m = /^data\/[^/]+\/([a-z0-9-]+)\.json$/.exec(url); return m && !/^data\/(index|manifest|lex|shabbat-il)\.json$/.test(url) ? m[1] : null; };
  function touchSlug(slug) {
    const i = recentSlugs.indexOf(slug); if (i >= 0) recentSlugs.splice(i, 1);
    recentSlugs.unshift(slug);
    if (recentSlugs.length <= 5) return;
    const keep = new Set(recentSlugs.slice(0, 5));
    if (readerState) keep.add(readerState.slug);
    if (PG) keep.add(PG.slug);
    for (const u of [...cache.keys()]) { const s2 = slugOf(u); if (s2 && !keep.has(s2)) { cache.delete(u); resolved.delete(u); } }
    for (let k = recentSlugs.length - 1; k >= 0; k--) if (!keep.has(recentSlugs[k])) recentSlugs.splice(k, 1);
  }
  function fetchJSON(url) {
    const sl = slugOf(url); if (sl) touchSlug(sl);
    if (!cache.has(url)) cache.set(url, fetch(url)
      .then((r) => { if (!r.ok) { if (r.status === 404) MISSING.add(url); throw new Error(r.status + " " + url); } return r.json(); })
      .then((d) => { const ts = textSlug(url); return ts && d && d.en ? withMets(ts, d) : d; })
      .then((d) => { resolved.set(url, d); return d; })
      .catch((e) => { cache.delete(url); throw e; }));
    return cache.get(url);
  }
  const textUrl = (slug) => `data/text/${slug}.json`;
  /* the pesukim's English (the owner, 13 Dec 2026: "switch to metsudah, but leave an option to use the jps"): Metsudah —
     the translation the Rashi English comes from, so a pasuk and Rashi's dibbur hamatchil read alike — where Sefaria has
     it (the Torah, Shoftim–Melachim, the five Megillot: data/en-metsudah/<slug>.json, listed in INDEX.enAlt.metsudah;
     tools/build_metsudah.py), else JPS 1917. A text keeps both (enJ, enM) and its en is the one chosen in Settings ›
     Translation, so whatever shows, copies, searches or exports a pasuk follows the choice. */
  function metsUrl(slug) { return `data/en-metsudah/${slug}.json`; }
  function hasMets(slug) { return !!(INDEX && INDEX.enAlt && (INDEX.enAlt.metsudah || []).includes(slug)); }
  function textSlug(url) { const m = /^data\/text\/([a-z0-9-]+)\.json$/.exec(url); return m ? m[1] : null; }
  function pickEn(t) { t.enJ = t.enJ || t.en; t.en = settings.pasukEn !== "jps" && t.enM ? t.enM : t.enJ; return t; }
  function withMets(slug, t) {
    t.enJ = t.enJ || t.en;
    if (settings.pasukEn === "jps" || t.enM || !hasMets(slug)) return Promise.resolve(pickEn(t));
    return fetchJSON(metsUrl(slug)).then((m) => {                 // (a pasuk Metsudah lacks keeps the JPS)
      t.enM = t.enJ.map((ch, ci) => ch.map((x, vi) => (m[ci] && m[ci][vi]) || x)); return pickEn(t);
    }, () => pickEn(t));
  }
  const pasukEnName = (slug) => (settings.pasukEn !== "jps" && hasMets(slug) ? "Metsudah" : "JPS 1917");
  function applyPasukEn() {
    const jobs = []; for (const [u, t] of resolved) { const s = textSlug(u); if (s && t && t.en) jobs.push(withMets(s, t)); }
    return Promise.all(jobs);
  }
  const commUrl = (cid, slug) => commMeta(cid).dir + slug + ".json";
  const commEnUrl = (cid, slug) => commMeta(cid).enDir + slug + ".json";
  const loadText = (slug) => fetchJSON(textUrl(slug));
  const loadComm = (cid, slug) => fetchJSON(commUrl(cid, slug));
  /* how many comments each meforash has on each pasuk of a sefer (tools/build_counts.py): {cid: [[n per pasuk] per
     perek]} — for Scroll's strip of meforshim under each pasuk */
  const countsUrl = (slug) => `data/counts/${slug}.json`;
  const countsIn = (slug) => !settings.mfStrip || resolved.has(countsUrl(slug)) || MISSING.has(countsUrl(slug));
  /* where the meforshim quote pesukim (tools/build_quotes.py): {cid: {"c:v:i": [[from, to] in letters]}} — shown red */
  /* a piece of midrash: which section (פרשה, סימן) it is part of — a section is split at its dibburei hamatchil, each
     on its pasuk; its number shows where it starts, and every piece's reference (and copy) carries it */
  const msecUrl = (slug) => `data/midrash-sec/${slug}.json`;
  const msecOf = (s, c, v, i) => { const d = resolved.get(msecUrl(s)); return d ? d[`${c}:${v}:${i}`] || null : null; };
  const pqUrl = (slug) => `data/pq/${slug}.json`;
  const pqIn = (slug) => !settings.redQuotes || resolved.has(pqUrl(slug)) || MISSING.has(pqUrl(slug));
  const pqOf = (cid, s, c, v, i) => { if (!settings.redQuotes) return null; const d = resolved.get(pqUrl(s)); return d && d[cid] ? d[cid][`${c}:${v}:${i}`] || null : null; };
  /* each phrase of a commentary matched to its English ahead of time (scripts/align — word links learned from all the
     translations, checked against comments aligned by hand); loaded with the English */
  const alignUrl = (cid, slug) => `data/align/${cid}/${slug}.json`;
  const hasAlign = (cid, slug) => !!(INDEX.align && (INDEX.align[cid] || []).includes(slug));
  /* Claude's own translation, phrase by phrase (every meforash but Rashi): data/<cid>-cl/<slug>.json =
     {"c:v:i": [dh (1 if the first Hebrew phrase is the dibbur hamatchil), [English of each Hebrew phrase, in order]]}.
     It replaces the published translation comment by comment as it is made: loadCommEn lays it over that English, so
     everything that reads a comment's English (Pages, copying, favourites, search) reads Claude's where it exists */
  const clUrl = (cid, slug) => `data/${cid}-cl/${slug}.json`;
  const hasCl = (cid, slug) => !!(INDEX.cl && (INDEX.cl[cid] || []).includes(slug));
  const CL_MERGED = new Map();
  const clHTML = (x) => x[1].map((p, k) => (k === 0 && x[0] ? `<b>${esc(p)}</b>` : esc(p))).join(" ");
  const loadCommEn = (cid, slug) => {
    const base = Promise.all([hasCl(cid, slug) ? fetchJSON(commEnUrl(cid, slug)).catch(() => { const e = []; resolved.set(commEnUrl(cid, slug), e); return e; }) : fetchJSON(commEnUrl(cid, slug)),
      hasAlign(cid, slug) ? fetchJSON(alignUrl(cid, slug)).catch(() => null) : null]).then(([en]) => en);
    if (!hasCl(cid, slug)) return base;
    const k = cid + ":" + slug;
    if (!CL_MERGED.has(k)) CL_MERGED.set(k, Promise.all([base, fetchJSON(clUrl(cid, slug))]).then(([en, cl]) => {
      for (const [key, x] of Object.entries(cl)) {
        const [c, v, i] = key.split(":").map(Number);
        (en[c - 1] ||= [])[v - 1] ||= []; en[c - 1][v - 1][i] = clHTML(x);
      }
      return en;
    }).catch((e) => { CL_MERGED.delete(k); return base; }));
    return CL_MERGED.get(k);
  };
  const clOf = (cid, s, c, v, i) => { const d = cid && resolved.get(clUrl(cid, s)); return (d && d[`${c}:${v}:${i}`]) || null; };
  const alignOf = (cid, s, c, v, i) => {
    const x = clOf(cid, s, c, v, i); if (x) return { cl: x[1], dh: x[0] };
    const d = cid && resolved.get(alignUrl(cid, s)); return (d && d[`${c}:${v}:${i}`]) || null;
  };
  const at = (data, c, v) => (data && data[c - 1] && data[c - 1][v - 1]) || [];

  const book = (slug) => INDEX.books[slug];
  const refEn = (slug, c, v) => `${book(slug).en} ${c}${v ? ":" + v : ""}`;
  const refHe = (slug, c, v) => `${book(slug).he} ${gematria(c)}${v ? ", " + gematria(v) : ""}`;
  const refHeShort = (slug, c, v) => `${book(slug).he} ${plainGem(c)}${v ? ":" + plainGem(v) : ""}`;

  /* parsha starts keyed "slug:c:v"; aliyot come from p.al (Shabbat 7, maftir, weekday 3) */
  const MARKS = new Map();
  const ALIYAH_HE = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שביעי"];
  const ALIYAH_EN = ["Rishon", "Sheni", "Shlishi", "Revi'i", "Chamishi", "Shishi", "Shevi'i"];
  const WEEKDAY_HE = ["כהן", "לוי", "ישראל"];
  const WEEKDAY_EN = ["Kohen", "Levi", "Yisrael"];
  function buildMarks() {
    INDEX.parshiot.forEach((p, i) => {
      p.index = i;
      const [c, v] = p.al ? p.al.s[0] : [p.range[1], p.range[2]];
      MARKS.set(`${p.range[0]}:${c}:${v}`, { parsha: p, p });
    });
  }
  const cmpPos = (a, b) => (a.c - b.c) || (a.v - b.v);
  function aliyahStops(p) {
    const slug = p.range[0];
    if (!p.al) return [];
    if (settings.weekday) return p.al.w.map(([c, v], i) => ({ p, slug, c, v, kind: "w", n: i, he: WEEKDAY_HE[i], en: WEEKDAY_EN[i] }));
    const out = p.al.s.map(([c, v], i) => ({ p, slug, c, v, kind: "s", n: i, he: ALIYAH_HE[i], en: ALIYAH_EN[i] }));
    if (settings.maftir && p.al.m) out.push({ p, slug, c: p.al.m[0], v: p.al.m[1], kind: "m", n: 7, he: "מפטיר", en: "Maftir" });
    return out;
  }
  const inParsha = (p, pos) => { const [s, c1, v1, c2, v2] = p.range; return s === pos.s && cmpPos(pos, { c: c1, v: v1 }) >= 0 && cmpPos(pos, { c: c2, v: v2 }) <= 0; };
  function relevantParshiot() {
    if (!readerState) return [];
    const r = readerState.r;
    if (r.view === "parsha") return [r.p];
    return INDEX.parshiot.filter((p) => p.range[0] === r.slug);
  }
  function menuParshiot() {
    if (!readerState) return [];
    if (PG) { const it = PG.items[PG.idx]; if (it && it.type === "haft") return INDEX.parshiot.filter((p) => p.id === it.pid); }
    if (readerState.r.view === "parsha") return [readerState.r.p];
    const pos = readerState.lastPos;
    // in a haftarah: its own parsha (its pesukim are in Nach — their perek says nothing about the parsha)
    if (pos && pos.haft && pos.pid) { const hp = INDEX.parshiot.find((x) => x.id === pos.pid); if (hp) return [hp]; }
    const all = relevantParshiot();
    const p = pos && all.find((x) => inParsha(x, pos));
    if (!p) return all.slice(0, 1);
    return [p];
  }

  /* ───────── Settings application ───────── */
  function applySettings() {
    const root = document.documentElement;
    if (settings.theme === "paper") delete root.dataset.theme; else root.dataset.theme = settings.theme;
    ["--he-size", "--en-size", "--rashi-size"].forEach((k) => root.style.removeProperty(k));   // sizes come from the stylesheet
    document.body.classList.toggle("rashi-plain", !settings.rashiScript);
    document.body.classList.toggle("hide-notes", !settings.notes);
    document.body.classList.toggle("rashi-lines", !!settings.rashiLines);
    document.body.classList.toggle("ps-breaks", !!settings.petuchot);
    document.body.classList.toggle("rashi-all", !!settings.rashiOpen);
    ["side", "stack", "he", "en"].forEach((m) => document.body.classList.toggle("mode-" + m, settings.mode === m));
  }
  function saveSettings() { store.set("settings", settings); applySettings(); }
  /* the page's viewing region starts below the top bar and the copy bar (scroll-padding on the page), kept to their
     height as it changes */
  function syncScrollPad() {
    const tb = $(".topbar"), cb = $("#copybar"); if (!tb) return;
    // (a bar stuck under the top bar — the dvar Torah's editing row — counts too, so the caret is never brought up
    //  under it and the page never jumps to put it there)
    const sb = $(".dvar-edit .dvar-top, .dvar-view .dvar-top");
    const h = Math.round(tb.getBoundingClientRect().bottom + (cb && !cb.hidden ? cb.offsetHeight : 0) + (sb ? sb.offsetHeight + 8 : 0));
    const v = h + "px"; if (document.documentElement.style.scrollPaddingTop !== v) document.documentElement.style.scrollPaddingTop = v;
  }
  if (window.ResizeObserver) { const o = new ResizeObserver(syncScrollPad); const watchBars = () => { const tb = $(".topbar"), cb = $("#copybar"); if (tb) o.observe(tb); if (cb) o.observe(cb); syncScrollPad(); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchBars); else watchBars(); }

  /* ───────── Routing ───────── */
  function parseRoute(hash) {
    const s = decodeURIComponent((hash || "").replace(/^#/, "")).toLowerCase();
    if (!s || s === "home") return { view: "home" };
    if (s === "offline") return { view: "offline" };
    if (s === "favourites" || s === "favorites") return { view: "favourites" };
    if (s === "account") return { view: "account" };
    if (s === "dictionary") return { view: "dict" };
    if (s === "divrei-torah") return { view: "divrei" };
    if (s === "dvar-new") return { view: "dvar-edit", id: null };
    if (s === "sheets") return { view: "sheets" };
    let sm = s.match(/^sheet-auto-(parsha|haft|chag|mef|intro|theme|sefer|bk)-([a-z0-9-]+)$/); if (sm) return { view: "sheet", auto: sm[1], key: sm[2] };
    sm = s.match(/^sheet-([a-z0-9]+)$/); if (sm) return { view: "sheet", id: sm[1] };
    let d = s.match(/^dvar-edit-([a-z0-9]+)$/); if (d) return { view: "dvar-edit", id: d[1] };
    d = s.match(/^dvar-([a-z0-9]+)$/); if (d) return { view: "dvar", id: d[1] };
    let m = s.match(/^parsha-([a-z-]+?)(?:-(\d+)-(\d+)|-(haftarah))?$/);
    if (m) {
      const p = INDEX.parshiot.find((x) => x.id === m[1]);
      return p ? { view: "parsha", p, c: m[2] ? +m[2] : null, v: m[3] ? +m[3] : null, haft: !!m[4] } : { view: "notfound" };
    }
    m = s.match(/^(.+?)-(\d+)(?:-(\d+))?$/);
    if (m && INDEX.books[m[1]]) {
      const b = book(m[1]); const c = +m[2]; const v = m[3] ? +m[3] : null;
      if (c >= 1 && c <= b.verses.length) return { view: "chapter", slug: m[1], c, v: v && v <= b.verses[c - 1] ? v : null };
    }
    if (INDEX.books[s]) return { view: "chapter", slug: s, c: 1, v: null };
    return { view: "notfound" };
  }
  const chapterHash = (slug, c, v) => `#${slug}-${c}${v ? "-" + v : ""}`;

  let current = null;
  let routeTok = 0, routedOnce = false;
  async function route() {
    if (!INDEX) return;                     // index still loading: boot() routes when it's ready
    const tok = ++routeTok;
    // (a dvar Torah's side list, ↓ and marks belong to its page)
    $$(".dv-aside, .dv-jump").forEach((x) => x.remove()); document.body.classList.remove("has-dv-aside");
    if (window.CSS && CSS.highlights) ["dvsearch", "dvsearchcur", "dvautoq"].forEach((k) => CSS.highlights.delete(k));
    setTimeout(showBack, 0);                // (views that return early below have set `current` by then)
    setTimeout(syncScrollPad, 60);          // (a page's own stuck bar counted, or no longer)
    if (veilUp && !layoutSwitch) veilTo(false, 120);   // a change of view cut short by this one
    // (the pane is never Home — Home has no top bar, and the pane's bar would vanish with it)
    if (PANE && parseRoute(location.hash).view === "home") { let h = ""; try { h = localStorage.getItem("tanach:splitat") || ""; } catch {} history.replaceState(null, "", location.pathname + location.search + (h && h !== "#" ? h : chapterHash(ORDER[0], 1))); }
    const r = parseRoute(location.hash);
    { const a = $("#app"); if (a) a.oninput = a.onclick = a.onpointerdown = a.onmousedown = null; }   // (a sheet's editor's handlers)
    if (r.view !== "sheet") SHEET_EDIT = null;
    // opening anything from the Home page opens it in Scroll
    if (current && current.view === "home" && (r.view === "chapter" || r.view === "parsha") && settings.view === "pages") { settings.view = "scroll"; saveSettings(); }
    closeAllDialogs();
    if (settings.view === "pages" && r.view === "parsha") {
      const p = r.p;
      if (r.haft && settings.haftarah) {
        if (PG && PG.slug === p.range[0] && $(".pager")) { closeAllDialogs(); const i = PG.items.findIndex((it) => it.type === "haft" && it.pid === p.id); if (i >= 0) { pagerShow(i, 0); return; } }
        current = { view: "chapter", slug: p.range[0], c: p.range[3], v: null, pgHaft: p.id };
        closeAllDialogs(); renderReader(current); return;
      }
      if (PG && PG.slug === p.range[0] && $(".pager")) {
        pagerGoTo(p.range[1], p.range[2]); return;
      }
      current = { view: "chapter", slug: p.range[0], c: p.range[1], v: p.range[2], pgParsha: p.id };
      suppressOpen = true; renderReader(current); return;
    }
    if (r.view === "chapter" && PG && readerState && readerState.slug === r.slug && $(".pager")) {
      current = Object.assign(current || {}, { c: r.c, v: r.v });
      pagerGoTo(r.c, r.v); return;
    }
    if (r.view === "chapter" && settings.view !== "pages" && readerState && readerState.r.view === "parsha" && $(".reader") && book(r.slug).section === "torah") {
      const p = readerState.r.p, at = { s: r.slug, c: r.c, v: r.v || (r.c === p.range[1] ? p.range[2] : 1) };
      if (inParsha(p, at)) {
        history.replaceState(null, "", r.v ? `#parsha-${p.id}-${r.c}-${r.v}` : `#parsha-${p.id}`);
        if (r.v) goToPlace(r.slug, r.c, r.v); else perekToTop(r.c);
        return;
      }
    }
    if (r.view === "chapter" && readerState && readerState.r.view === "chapter" && readerState.slug === r.slug && $("#seferBody")) {
      current = Object.assign(current || {}, { c: r.c, v: r.v });
      if (pendingAnchor && pendingAnchor.s === r.slug) {             // ← Back within the sefer on the page
        const a = pendingAnchor; pendingAnchor = null; suppressOpen = false;
        const el = win.bring(a.c, () => $(`#v-${a.s}-${a.c}-${a.v}`));
        if (el) { window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - a.top); win.above(); win.note(); trackPosition(true); }
        return;
      }
      jumpWithinSefer(r.c, r.v);
      return;
    }
    const veil = routedOnce && !quietShow && !layoutSwitch;
    routedOnce = true;
    if (veil) { await veilTo(true, 90); if (tok !== routeTok) return; }
    current = r;
    readerState = null;
    if (r.view !== "chapter" && r.view !== "parsha") { pendingAnchor = null; restoreSel = null; suppressOpen = false; syncTopLists(null); }   // (a place kept for the reader isn't carried on to the next one opened)
    $("#aliyahBtn").hidden = true; $("#topParsha").hidden = true; document.body.classList.remove("has-parsha");
    document.body.classList.toggle("home-view", r.view === "home");
    document.body.classList.remove("scroll-reader");
    if (FIND.keep && (r.view === "chapter" || r.view === "parsha") && settings.view !== "pages") { FIND.keep = false; $("#findList").hidden = true; } else { FIND.keep = false; closeFind(); }   // (a result opened from Find: the box stays)
    let work;
    if (r.view === "home") renderHome();
    else if (r.view === "offline") renderOffline();
    else if (r.view === "favourites") work = renderFavPage();
    else if (r.view === "account") renderAccountPage();
    else if (r.view === "dict") renderDictPage();
    else if (r.view === "divrei") renderDivreiPage();
    else if (r.view === "dvar") renderDvarPage(r.id);
    else if (r.view === "dvar-edit") renderDvarEdit(r.id);
    else if (r.view === "sheets") renderSheetsPage();
    else if (r.view === "sheet") work = renderSheetPage(r);
    else if (r.view === "chapter" || r.view === "parsha") work = renderReader(r);
    else renderNotFound();
    const toTop = r.view !== "chapter" && r.view !== "parsha";
    const backAt = toTop ? backY : null; backY = null;
    if (toTop) { window.scrollTo(0, backAt || 0); if (work) work = Promise.resolve(work).then((x) => { if (tok === routeTok) window.scrollTo(0, backAt || 0); return x; }); }
    if (backAt) requestAnimationFrame(() => { if (tok === routeTok) window.scrollTo(0, backAt); });
    showBack();
    if (veil) {
      if (work) await Promise.all([Promise.race([work, sleep(900)]), fontsReady(settings.view === "pages" ? "pages" : "scroll", 900)]);
      await frames(2); if (tok === routeTok) await veilTo(false, 170);
    }
    else if (work) await work;
  }

  /* ═════════ Favourites page · Divrei Torah ═════════
     Favourites: pesukim {b, c, v}, comments of a meforash {b, c, v, cid, i}, paragraphs of an introduction
     {kind: "intro", cid, b, key, p}. They live on their own page (#favourites) with search and filters; the divrei
     Torah you paste in live beside it (#divrei-torah), each with the pesukim and meforshim it quotes found and linked.
     Both are kept in this browser (localStorage), with export / import. */
  const isCommFav = (cid, s, c, v, i) => favourites.some((f) => f.cid === cid && f.kind !== "intro" && f.b === s && f.c === c && f.v === v && f.i === i);
  const isIntroFav = (cid, s, key, p) => favourites.some((f) => f.kind === "intro" && f.cid === cid && f.b === s && f.key === key && f.p === p);
  function toggleCommFav(cid, s, c, v, i) {
    const m = commMeta(cid);
    if (isCommFav(cid, s, c, v, i)) { favourites = favourites.filter((f) => !(f.cid === cid && f.kind !== "intro" && f.b === s && f.c === c && f.v === v && f.i === i)); toast(PG ? "הוסר מהמועדפים" : "Removed from favourites"); }
    else { favourites.push({ b: s, c, v, cid, i, t: Date.now() }); toast(PG ? `★ ${m ? cmHe(m, s) : cid} על ${book(s).he} ${plainGem(c)}:${plainGem(v)} — נוסף למועדפים` : `★ ${m ? cmEn(m, s) : cid} on ${refEn(s, c, v)} added to favourites`); }
    store.set("favourites", favourites); syncCommMarks(cid, s, c, v, i);
  }
  function toggleIntroFav(cid, s, key, p, c, v) {
    const m = commMeta(cid);
    if (isIntroFav(cid, s, key, p)) { favourites = favourites.filter((f) => !(f.kind === "intro" && f.cid === cid && f.b === s && f.key === key && f.p === p)); toast("Removed from favourites"); }
    else { favourites.push({ kind: "intro", cid, b: s, key, p, c: c || 1, v: v || 1, t: Date.now() }); toast(`★ ${m ? introName(m) : "Introduction"} added to favourites`); }
    store.set("favourites", favourites);
    $$(`.tx-fav[data-if="${cid}:${s}:${key}:${p}"]`).forEach((b) => setTxFav(b, isIntroFav(cid, s, key, p)));
  }
  function setTxFav(b, on) { b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); const sp = $("span", b); if (sp) sp.textContent = on ? "Favourite" : "Add to favourites"; }
  function syncCommMarks(cid, s, c, v, i) {
    const on = isCommFav(cid, s, c, v, i);
    $$(`.rrow[data-cid="${cid}"][data-s="${s}"][data-c="${c}"][data-v="${v}"][data-i="${i}"] .c-bm`).forEach((b) => { b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    $$(`.tx-fav[data-cf="${cid}:${s}:${c}:${v}:${i}"]`).forEach((b) => setTxFav(b, on));
    $$(`.pg-c[data-cid="${cid}"][data-s="${s}"][data-c="${c}"][data-v="${v}"][data-i="${i}"] .pg-cfav`).forEach((b) => { b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  }
  // what used to be a comment bookmark is a favourite now
  (() => {
    const cm = bookmarks.filter((b) => b.cid); if (!cm.length) return;
    for (const b of cm) if (!favourites.some((f) => f.cid === b.cid && f.kind !== "intro" && f.b === b.b && f.c === b.c && f.v === b.v && f.i === b.i)) favourites.push({ b: b.b, c: b.c, v: b.v, cid: b.cid, i: b.i, t: b.t || Date.now() });
    bookmarks = bookmarks.filter((b) => !b.cid); store.set("bookmarks", bookmarks); store.set("favourites", favourites);
  })();

  const iconScrollDoc = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 3.5h8.5L19 7v13.5H7zM15.5 3.5V7H19M10 11h6M10 14.5h6M10 18h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  const heNorm = (t) => (t || "").replace(RE_TAAMIM, "").replace(RE_NIKKUD, "").replace(/[־]/g, " ").replace(/[״"׳'`]/g, "").replace(/[^א-ת\s]/g, " ").replace(/\s+/g, " ").trim();
  function parshiotAt(s, c, v) {
    return INDEX.parshiot.filter((p) => p.range[0] === s && (c > p.range[1] || (c === p.range[1] && v >= p.range[2])) && (c < p.range[3] || (c === p.range[3] && v <= p.range[4])));
  }
  const savedTabs = (on) => `<nav class="sp-tabs" aria-label="Favourites and divrei Torah">
      <a href="#favourites" class="${on === "fav" ? "on" : ""}">${iconStar}<span class="en">Favourites</span><span class="he">מועדפים</span></a>
      <a href="#divrei-torah" class="${on === "dt" ? "on" : ""}">${iconScrollDoc}<span class="en">Divrei Torah</span><span class="he">דברי תורה</span></a>
    </nav>`;
  /* ← Back: following a link (a source in a dvar Torah, a favourite, a search result, a haftarah's "open in", a dvar
     Torah from a pasuk) leaves a button in the top bar to return to the exact place it was followed from — in the
     reader, the pasuk that was at the top of the screen, at the same height. Links followed one after another stack
     up, so each tap goes back one step */
  let BACKS = [], backY = null;
  const backTop = () => BACKS[BACKS.length - 1] || null;
  function hereNow() {
    if (!current) return null;
    const v = current.view, hash = location.hash || "#";
    if (v === "dvar") { const d = divrei.find((x) => x.id === current.id); return { hash, from: v, y: window.scrollY, label: d ? `Back to “${dvTitle(d)}”` : "Back to the dvar Torah" }; }
    if (v === "favourites") return { hash, from: v, y: window.scrollY, label: "Back to favourites" };
    if (v === "divrei") return { hash, from: v, y: window.scrollY, label: "Back to divrei Torah" };
    if (v === "account") return { hash, from: v, y: window.scrollY, label: "Back to your account" };
    if (v !== "chapter" && v !== "parsha") return null;
    // Scroll: the pasuk at the top of the screen and its height; Pages: the address already names the pasuk shown
    const row = readerState && settings.view === "scroll" && !PG ? topRow() : null;
    if (row) {
      const s = row.dataset.s, c = +row.dataset.c, vv = +row.dataset.v;
      const hs = row.closest(".haftarah"), hp = hs && INDEX.parshiot.find((x) => x.id === hs.dataset.p);
      return { hash, from: v, anchor: { s, c, v: vv, top: Math.round(row.getBoundingClientRect().top) }, label: hp ? `Back to the haftarah of ${hp.en}` : `Back to ${refEn(s, c, vv)}` };
    }
    const r = parseRoute(hash);
    const slug = r && (r.slug || (r.p && r.p.range[0]));
    if (PG && $(".pager")) {                                           // Pages: the very page you were on
      const it = PG.items[PG.idx];
      const lbl = it && it.type === "haft" ? `Back to the haftarah · ${book(it.s).en} ${it.c}:${it.v}` : it && it.type === "intro" ? "Back to the hakdamot" : it ? `Back to ${refEn(PG.slug, it.c, it.v)}` : "Back";
      return { hash, from: v, pgSpot: pagerSpot(), pgSlug: PG.slug, label: lbl };
    }
    const label = r && r.haft && r.p ? `Back to the haftarah of ${r.p.en}`
      : slug && INDEX.books[slug] ? `Back to ${r.v ? refEn(slug, r.c, r.v) : r.p && !r.c ? `Parashat ${r.p.en}` : `${book(slug).en} ${r.c || 1}`}` : "Back";
    return { hash, from: v, label };
  }
  function noteBack() {
    const h = hereNow(); if (!h) return;
    const t = backTop();
    if (t && t.hash === h.hash && t.from === h.from) { BACKS[BACKS.length - 1] = h; return; }   // the same place again
    BACKS.push(h); if (BACKS.length > 12) BACKS.shift();
  }
  // links that jump somewhere else (not the next perek, the tabs or the perek grid): note the way back first
  const JUMPS = 'a[href^="#dvar-"]:not([href^="#dvar-new"]):not([href^="#dvar-edit"]):not(.dcard), .pcard[data-href], #searchResults a[href^="#"]:not([data-book]), .haft-head a[href^="#"], .pg-haft-head a[href^="#"], .pg-head a[href^="#"], #favLink, #acctLink, #moreMenu a[href^="#"]';   // (the ⭐ and the profile icon on the top bar: back to the reader)
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest(JUMPS);
    if (!a || e.target.closest("button, sup") || !current || !/^(chapter|parsha|favourites|divrei|dvar|offline)$/.test(current.view)) return;
    noteBack();
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches && e.target.matches(".pcard[data-href]")) noteBack(); }, true);
  function goBack() {
    const k = BACKS.pop(); if (!k) return;
    if (k.anchor) { pendingAnchor = k.anchor; suppressOpen = true; }
    else if (k.pgSpot) { pendingPgSpot = { slug: k.pgSlug, spot: k.pgSpot }; suppressOpen = true; }
    else backY = k.y;
    if (location.hash === k.hash) route(); else location.hash = k.hash;
  }
  function showBack() {
    let b = document.getElementById("backPill");
    if (current && current.view === "home") BACKS = [];
    // a step that has been reached some other way (the page's own "← Divrei Torah", say) isn't offered any more
    while (backTop() && current && backTop().hash === location.hash && backTop().from === current.view) BACKS.pop();
    const t = backTop(), on = !!t && !!current && current.view !== "dvar-edit";
    document.body.classList.toggle("has-back", on);
    if (!on) { if (b) b.hidden = true; return; }
    if (!b) {
      b = document.createElement("button"); b.type = "button"; b.id = "backPill"; b.className = "back-pill";
      b.addEventListener("click", goBack);
      $(".topbar .brand").after(b);                       // in the top bar, beside the logo
    }
    b.innerHTML = `<span aria-hidden="true">←</span> <span class="bp-t" dir="auto">${esc(t.label)}</span><span class="bp-s">Back</span>`;
    b.title = t.label + (BACKS.length > 1 ? ` (and ${BACKS.length - 1} more step${BACKS.length > 2 ? "s" : ""} back)` : "");
    b.hidden = false;
  }
  /* from any page but Home and the reader, a place in Tanach — a perek from "Choose a sefer", a favourite — opens in the
     split screen first (the owner, 14 Dec 2026: "whenever opening choose a Sefer or clicking on a favourite pasuk, from
     anywhere except the homescreen, it should open in split screen first") */
  const splitFirst = () => !PANE && !!current && !["chapter", "parsha", "home"].includes(current.view);
  /* opening a source from these pages: Scroll (a meforash other than Rashi only shows in Pages) */
  function openSource(x) {
    if (splitFirst()) { splitOpen(x.kind === "intro" ? Object.assign({}, x, { k: "i" }) : x); return; }
    noteBack();
    if (x.kind === "intro" || x.k === "i") {
      settings.view = "pages"; saveSettings();
      pendingPgIntro = { s: x.s, key: x.parsha ? x.key : "sefer", parsha: x.parsha || null, anchor: `i:${x.cid}:${x.key}:${x.p}` };
      const h = chapterHash(x.s, x.c || 1); if (location.hash === h) route(); else location.hash = h; return;
    }
    const cid = x.cid;
    if (cid) { pendingComment = { cid, s: x.s, c: x.c, v: x.v, i: x.i }; settings.view = cid === "rashi" ? "scroll" : "pages"; }
    else settings.view = "scroll";
    saveSettings();
    const h = chapterHash(x.s, x.c, x.v); if (location.hash === h) route(); else location.hash = h;
  }
  let pendingPgIntro = null;

  /* ── favourites as things to show and search ── */
  async function favRecords() { return recordsFor(favourites.filter((f) => INDEX.books[f.b] && (!f.cid || commMeta(f.cid)))); }
  /* the pesukim and comments the divrei Torah quote that aren't favourites (shown on the favourites page on request) */
  function dvSrcRecords() {
    divreiReady();
    const seen = new Set(), list = [];
    for (const d of divrei) for (const x of d.src || []) {
      if (x.k === "i" || !x.v || !INDEX.books[x.s] || (x.k === "c" && !commMeta(x.cid))) continue;
      const k = srcKey(x); if (seen.has(k) || srcFav(x)) continue; seen.add(k);
      list.push(x.k === "c" ? { b: x.s, c: x.c, v: x.v, cid: x.cid, i: x.i } : { b: x.s, c: x.c, v: x.v });
    }
    return recordsFor(list).then((rs) => rs.map((r) => Object.assign(r, { notFav: true })));
  }
  async function recordsFor(list) {
    const jobs = [];
    for (const f of list) {
      if (!f.cid) jobs.push(loadText(f.b));
      else if (f.kind === "intro") { const m = commMeta(f.cid); if (m.introDir) jobs.push(fetchJSON(m.introDir + f.b + ".json")); }
      else { jobs.push(loadComm(f.cid, f.b)); if (commMeta(f.cid).enDir) jobs.push(loadCommEn(f.cid, f.b)); }
    }
    await Promise.allSettled(jobs);
    return list.map(favRecord).filter(Boolean);
  }
  function favRecord(f) {
    const b = book(f.b);
    const base = { f, s: f.b, c: f.c, v: f.v, i: f.i, sec: b.section, cid: f.cid || "", kind: !f.cid ? "pasuk" : f.kind === "intro" ? "intro" : "comm" };
    const fin = (he, en, extra) => Object.assign(base, { heHtml: he, enHtml: en, he: heNorm(htmlToText(he)), en: htmlToText(en).toLowerCase() }, extra);
    if (base.kind === "pasuk") {
      const t = resolved.get(textUrl(f.b)); if (!t || !t.he[f.c - 1]) return null;
      return fin(heText(t.he[f.c - 1][f.v - 1] || ""), t.en[f.c - 1][f.v - 1] || "", { dh: "", parsha: parshiotAt(f.b, f.c, f.v).map((p) => p.id), key: `p:${f.b}:${f.c}:${f.v}` });
    }
    const m = commMeta(f.cid);
    if (base.kind === "intro") {
      const d = resolved.get(m.introDir + f.b + ".json"), sc = d && d.find((x) => x.key === f.key); if (!sc) return null;
      return fin(heComm(sc.he_p[f.p] || ""), (sc.en_p || [])[f.p] || "", { dh: "", parsha: sc.parsha ? [sc.parsha] : [], secName: sc, key: `i:${f.cid}:${f.b}:${f.key}:${f.p}`, parshaId: sc.parsha || null, ikey: f.key, p: f.p });
    }
    const hd = resolved.get(commUrl(f.cid, f.b)), ed = m.enDir ? resolved.get(commEnUrl(f.cid, f.b)) : null;
    const he = hd ? at(hd, f.c, f.v)[f.i] : null; if (!he) return null;
    return fin(heComm(he), ed ? at(ed, f.c, f.v)[f.i] || "" : "", { dh: heNorm(extractDH(he).dh), parsha: parshiotAt(f.b, f.c, f.v).map((p) => p.id), key: `c:${f.cid}:${f.b}:${f.c}:${f.v}:${f.i}` });
  }
  const FAV_F = { q: "", sec: "", kind: "", sefer: "", parsha: "", cid: "", c: "", v: "", dh: "", dvt: "" };
  const numOf = (x) => { x = (x || "").trim(); if (!x) return null; return /^\d+$/.test(x) ? +x : parseGematria(x) || null; };
  function favMatches(r, F) {
    if (F.sec && r.sec !== F.sec) return false;
    if (F.kind && r.kind !== F.kind) return false;
    if (F.sefer && r.s !== F.sefer) return false;
    if (F.parsha && !r.parsha.includes(F.parsha)) return false;
    if (F.cid && r.cid !== F.cid) return false;
    const c = numOf(F.c), v = numOf(F.v);
    if (c && (r.kind === "intro" || r.c !== c)) return false;
    if (v && (r.kind === "intro" || r.v !== v)) return false;
    if (F.dh) { const d = heNorm(F.dh); if (r.kind !== "comm" || !r.dh.includes(d)) return false; }
    if (F.q) {
      for (const w of F.q.trim().split(/\s+/)) {
        if (/[א-ת]/.test(w)) { const h = heNorm(w); if (h && !r.he.includes(h)) return false; }
        else if (!r.en.includes(w.toLowerCase())) return false;
      }
    }
    return true;
  }
  function recLabel(r) {
    if (r.kind === "pasuk") return [`Pasuk`, "פסוק"];
    const m = commMeta(r.cid);
    if (r.kind === "intro") return [`${cmEn(m, r.s)} · Introduction${r.secName && r.secName.en && r.secName.en !== "Introduction" ? " · " + r.secName.en : ""}`, introName(m)];
    return [cmEn(m, r.s), cmHe(m, r.s)];
  }
  function recRef(r) {
    if (r.kind === "intro") {
      const p = r.parshaId && INDEX.parshiot.find((x) => x.id === r.parshaId);
      return [p ? `Parashat ${p.en}` : book(r.s).en, p ? `פרשת ${p.he}` : book(r.s).he];
    }
    return [refEn(r.s, r.c, r.v), refHe(r.s, r.c, r.v)];
  }
  function dtLinksFor(keys) {
    const ids = new Set(); for (const k of keys) for (const id of dtIndex().get(k) || []) ids.add(id);
    return [...ids].map((id) => divrei.find((d) => d.id === id)).filter(Boolean);
  }
  const recDts = (r) => r.kind === "intro" ? [] : dtLinksFor(r.kind === "comm" ? [r.key, `p:${r.s}:${r.c}:${r.v}`] : [r.key]);
  function recCard(r) {
    const [le, lh] = recLabel(r), [re, rh] = recRef(r);
    const dts = recDts(r);
    return `<div class="fcard${r.notFav ? " not-fav" : ""}" data-key="${esc(r.key)}" tabindex="0" role="link">
        <div class="fc-top"><span class="fc-kind">${esc(le)} · <span class="he">${esc(lh)}</span></span>
          <button type="button" class="fc-sheet" data-sheetrec="${esc(r.key)}" aria-label="Add to a sheet" title="Add to a sheet">＋</button>
          ${r.notFav ? `<button type="button" class="fc-star" data-addfav="${esc(r.key)}" aria-label="Add to favourites" title="Not in your favourites — add it">${iconStar}</button>`
            : `<button type="button" class="fc-star on" data-unfav="${esc(r.key)}" aria-label="Remove from favourites" title="Remove from favourites">${iconStar}</button>`}</div>
        <div class="fc-ref"><span class="en">${esc(re)}</span><span class="he">${esc(rh)}</span></div>
        <div class="fc-he">${r.heHtml}</div>
        ${r.enHtml ? `<div class="fc-en">${r.enHtml}</div>` : ""}
        ${dts.length ? `<div class="fc-dt">${dts.map((d) => `<a href="#dvar-${d.id}" class="dt-link">${iconScrollDoc}<span>${esc(dvTitle(d))}</span></a>`).join("")}</div>` : ""}
      </div>`;
  }
  // a favourite's key (p:s:c:v · c:cid:s:c:v:i · i:cid:s:key:p) as a thing for a sheet
  function recItem(key) {
    const [k, ...a] = key.split(":");
    if (k === "p") return { k: "p", s: a[0], c: +a[1], v: +a[2] };
    if (k === "c") return { k: "c", cid: a[0], s: a[1], c: +a[2], v: +a[3], i: +a[4] };
    if (k === "i") return { k: "i", cid: a[0], s: a[1], key: a.slice(2, -1).join(":"), p: +a[a.length - 1] };
    return null;
  }
  function unfav(key) {
    const [k, ...a] = key.split(":");
    if (k === "p") { const [s, c, v] = a; removeFav(s, +c, +v); syncMarks(s, +c, +v); }
    else if (k === "c") { const [cid, s, c, v, i] = a; if (isCommFav(cid, s, +c, +v, +i)) toggleCommFav(cid, s, +c, +v, +i); }
    else if (k === "i") { const [cid, s, ikey, p] = a; if (isIntroFav(cid, s, ikey, +p)) toggleIntroFav(cid, s, ikey, +p); }
  }
  async function renderFavPage() {
    leavePages(); setPicker(null);
    document.title = "Favourites — Tanach Reader";
    const app = $("#app");
    app.innerHTML = `<div class="saved-page">${savedTabs("fav")}<div class="loading" style="padding:30px 0">טוען…</div></div>`;
    const [recs, extra] = await Promise.all([favRecords(), dvSrcRecords()]);
    if (current.view !== "favourites") return;
    const F = FAV_F;
    // (every source your divrei Torah quote, in your favourites or not — the owner, 14 Dec 2026: "add a search option in
    //  favourites for all dvar Torah sources")
    const pool = () => (F.dvt === "src" ? extra : F.dvt === "alldt" ? recs.filter((r) => recDts(r).length).concat(extra) : recs);
    const opts = (vals, all) => `<option value="">${esc(all)}</option>` + vals.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("");
    const both = recs.concat(extra);
    const sefarim = ORDER.filter((s) => both.some((r) => r.s === s)).map((s) => [s, book(s).he]);
    const parshiot = INDEX.parshiot.filter((p) => both.some((r) => r.parsha.includes(p.id))).map((p) => [p.id, p.he]);
    const cids = COMMENTARIES.filter((m) => both.some((r) => r.cid === m.id)).map((m) => [m.id, m.midrash ? "מדרש" : m.he]);
    const chips = (name, list) => `<div class="sp-chips" data-f="${name}">${list.map(([v, en, he]) => `<button type="button" data-v="${v}" class="${F[name] === v ? "on" : ""}">${esc(en)}${he ? ` <span class="he">${esc(he)}</span>` : ""}</button>`).join("")}</div>`;
    app.innerHTML = `<div class="saved-page">
        ${savedTabs("fav")}
        <div class="sp-search"><input type="search" id="spQ" value="${esc(F.q)}" placeholder="Search the Hebrew or English…  חיפוש" autocomplete="off" spellcheck="false" aria-label="Search your favourites"></div>
        <div class="sp-filters sp-compact">
          ${chips("sec", [["", "All"], ...INDEX.sections.map((s) => [s.id, s.en, s.he])])}
          ${chips("kind", [["", "Everything"], ["pasuk", "Pesukim", "פסוקים"], ["comm", "Meforshim", "מפרשים"], ["intro", "Introductions", "הקדמות"]])}
          ${chips("dvt", [["", "All favourites"], ["in", "In a dvar Torah", "בדבר תורה"], ["out", "Not in a dvar Torah"], ["alldt", "All dvar Torah sources", "כל מקורות דברי התורה"], ["src", `Dvar Torah sources not in favourites${extra.length ? ` (${extra.length})` : ""}`]])}
          <div class="sp-row sp-wrap">
            <select data-f="sefer" aria-label="Sefer">${opts(sefarim, "כל הספרים")}</select>
            <select data-f="parsha" aria-label="Parsha">${opts(parshiot, "כל הפרשיות")}</select>
            <select data-f="cid" aria-label="Meforash">${opts(cids, "כל המפרשים")}</select>
            <input data-f="c" value="${esc(F.c)}" placeholder="פרק" inputmode="text" aria-label="Perek (פרק)" class="sp-num" dir="rtl" enterkeyhint="search">
            <input data-f="v" value="${esc(F.v)}" placeholder="פסוק" inputmode="text" aria-label="Pasuk (פסוק)" class="sp-num" dir="rtl" enterkeyhint="search">
            <input data-f="dh" value="${esc(F.dh)}" placeholder="דיבור המתחיל" aria-label="Dibbur hamatchil" dir="rtl" class="sp-dh" enterkeyhint="search">
            <button type="button" class="sp-clear">Clear</button>
          </div>
        </div>
        <div id="spResults"></div>
      </div>`;
    $$(".sp-filters select", app).forEach((s) => setSelVal(s, F[s.dataset.f] || ""));
    pillFilters($(".sp-filters", app));
    const draw = () => {
      const hits = pool().filter((r) => favMatches(r, F) && (F.dvt === "alldt" ? true : F.dvt === "in" ? recDts(r).length > 0 : F.dvt === "out" ? recDts(r).length === 0 : true)).sort((a, b) => ORDER.indexOf(a.s) - ORDER.indexOf(b.s) || a.c - b.c || a.v - b.v || (a.kind === "pasuk" ? -1 : 1) - (b.kind === "pasuk" ? -1 : 1) || COMMENTARIES.findIndex((m) => m.id === a.cid) - COMMENTARIES.findIndex((m) => m.id === b.cid) || (a.i || 0) - (b.i || 0));
      const res = $("#spResults");
      if (F.dvt === "src" && !extra.length) { res.innerHTML = `<p class="empty">${divrei.length ? "Every pasuk and comment your divrei Torah quote is already in your favourites." : "No divrei Torah yet."}</p>`; return; }
      if (!pool().length) { res.innerHTML = `<p class="empty">No favourites yet — tap the ☆ beside any pasuk, or on any comment of a meforash.</p>`; return; }
      if (!hits.length) { res.innerHTML = `<p class="empty">Nothing matches.</p>`; return; }
      res.innerHTML = `<div class="sp-count">${hits.length} of ${pool().length}${F.dvt === "src" ? " · quoted in your divrei Torah, not in your favourites" : F.dvt === "alldt" ? " · every pasuk and comment your divrei Torah quote" : ""}</div>` + INDEX.sections.map((sec) => {
        const g = hits.filter((r) => r.sec === sec.id); if (!g.length) return "";
        return `<div class="saved-group"><div class="group-label saved-label"><span class="en">${esc(sec.en)}<small>${g.length}</small></span><span class="he">${esc(sec.he)}</span></div><div class="fcards">${g.map(recCard).join("")}</div></div>`;
      }).join("");
    };
    draw();
    let t = 0;
    $("#spQ").addEventListener("input", (e) => { F.q = e.target.value; clearTimeout(t); t = setTimeout(draw, 150); });
    $$(".sp-filters input[data-f]", app).forEach((inp) => inp.addEventListener("input", () => { F[inp.dataset.f] = inp.value; clearTimeout(t); t = setTimeout(draw, 150); }));
    $$(".sp-filters select", app).forEach((sel) => sel.addEventListener("change", () => { F[sel.dataset.f] = sel.value; draw(); }));
    $$(".sp-chips", app).forEach((g) => g.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      F[g.dataset.f] = b.dataset.v; $$("button", g).forEach((x) => x.classList.toggle("on", x === b)); draw();
    }));
    $(".sp-clear", app).addEventListener("click", () => { Object.keys(F).forEach((k) => (F[k] = "")); renderFavPage(); });
    $("#spResults").addEventListener("click", (e) => {
      const sb = e.target.closest("[data-sheetrec]");
      if (sb) { e.stopPropagation(); const it = recItem(sb.dataset.sheetrec); if (it) sheetMenu(sb, [it]); return; }
      const u = e.target.closest("[data-unfav]");
      if (u) { e.stopPropagation(); unfav(u.dataset.unfav); const i = recs.findIndex((r) => r.key === u.dataset.unfav); if (i >= 0) recs.splice(i, 1); draw(); return; }
      const ad = e.target.closest("[data-addfav]");
      if (ad) {
        e.stopPropagation();
        const [k, ...a] = ad.dataset.addfav.split(":");
        if (k === "p") { const [s2, c2, v2] = a; if (!isFav(s2, +c2, +v2)) toggleFav(s2, +c2, +v2); syncMarks(s2, +c2, +v2); }
        else { const [cid, s2, c2, v2, i2] = a; if (!isCommFav(cid, s2, +c2, +v2, +i2)) toggleCommFav(cid, s2, +c2, +v2, +i2); }
        const i = extra.findIndex((r) => r.key === ad.dataset.addfav);
        if (i >= 0) { const r = extra.splice(i, 1)[0]; r.notFav = false; recs.push(r); }
        draw(); return;
      }
      if (e.target.closest("a")) return;
      const card = e.target.closest(".fcard"); if (!card) return;
      const r = pool().find((x) => x.key === card.dataset.key); if (!r) return;
      openSource(r.kind === "intro" ? { kind: "intro", s: r.s, cid: r.cid, key: r.ikey, p: r.p, parsha: r.parshaId, c: r.c } : { s: r.s, c: r.c, v: r.v, cid: r.kind === "comm" ? r.cid : "", i: r.i });
    });
  }

  /* ── divrei Torah ── */
  let divrei = store.get("divrei", []);
  let DT_INDEX = null;
  const saveDivrei = () => { store.set("divrei", divrei); DT_INDEX = null; };
  /* ── rich text for divrei Torah: what is pasted (Word, Google Docs, GoodNotes, Pages, a web page), typed or uploaded
     (.docx, .rtf, .txt) is kept as clean HTML — paragraphs, headings, lists (nested, bulleted or numbered), tables,
     bold, italic, underline and the editor's own text sizes — and nothing else, so no code or styling is ever seen.
     The plain text (for searching and for finding sources) is read from that HTML the same way every time
     (`richText`): blocks (a paragraph, a list item, a table cell) are separated by a blank line, a line break is a new line. ── */
  const RICH_DROP = new Set(["script", "style", "meta", "link", "title", "head", "xml", "svg", "math", "img", "picture", "video", "audio", "iframe", "object", "embed", "input", "button", "select", "textarea", "canvas", "template", "noscript", "colgroup", "col", "caption"]);
  const RICH_BLOCK = new Set(["p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "li", "blockquote", "pre", "section", "article", "header", "footer", "tr", "td", "th", "table", "thead", "tbody", "tfoot", "dt", "dd", "dl", "figcaption", "address", "center", "main", "aside", "nav", "figure"]);
  const HE_CHAR = /[֐-׿]/;
  /* nested list items [{lv, ol, html, start}] → <ul>/<ol>, a deeper item inside the one before it */
  function renderList(items) {
    let h = ""; const stack = [];
    for (const it of items) {
      const tag = it.ol ? "ol" : "ul", st = it.ol && it.start > 1 ? ` start="${it.start}"` : "";
      while (stack.length && stack[stack.length - 1].lv > it.lv) h += `</li></${stack.pop().tag}>`;
      const top = stack[stack.length - 1];
      if (!top || top.lv < it.lv) { h += `<${tag}${st}>`; stack.push({ tag, lv: it.lv }); }
      else if (top.tag !== tag) { h += `</li></${top.tag}><${tag}${st}>`; top.tag = tag; }
      else h += "</li>";
      h += `<li dir="auto"${it.al ? ` class="al-${it.al}"` : ""}>${it.html}`;
    }
    while (stack.length) h += `</li></${stack.pop().tag}>`;
    return h;
  }
  const renderTable = (rows) => `<table><tbody>${rows.map((r) => `<tr>${r.map((c) => { const t = c.th ? "th" : "td";
    return `<${t}${c.cs > 1 ? ` colspan="${Math.min(c.cs, 50)}"` : ""}${c.rs > 1 ? ` rowspan="${Math.min(c.rs, 500)}"` : ""} dir="auto">${c.html}</${t}>`; }).join("")}</tr>`).join("")}</tbody></table>`;
  const OL_MARK = /^[(\[]?(\d{1,3}|[a-z]{1,4}|[א-ת]{1,2})[.)\]]$/i;
  function sanitizeRich(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    // class rules of a <style> (Apple's HTML — GoodNotes, Pages, Notes — and Google Docs' keep bold and sizes there)
    const cls = new Map();
    for (const el of doc.querySelectorAll("style")) {
      for (const m of el.textContent.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g))
        for (const sel of m[1].split(",")) { const c = /\.([\w-]+)\s*$/.exec(sel.trim()); if (c) cls.set(c[1], (cls.get(c[1]) || "") + ";" + m[2]); }
    }
    const styleOf = (n) => ((n.getAttribute("class") || "").split(/\s+/).map((c) => cls.get(c) || "").join(";") + ";" + (n.getAttribute("style") || "")).toLowerCase().replace(/\s+/g, "");
    const flagsOf = (n, tag, st, f) => {
      const g = Object.assign({}, f), on = (re) => re.test(st);
      if (tag === "b" || tag === "strong") { g.b = !on(/(^|;)font-weight:(normal|[1-4]00)/); g.bcs = !on(/mso-bidi-font-weight:normal/) && g.b || on(/mso-bidi-font-weight:bold/); }
      else if (on(/(^|;)font-weight:(bold|bolder|[6-9]00)/)) { g.b = true; g.bcs = !on(/mso-bidi-font-weight:normal/); }
      else if (on(/(^|;)font-weight:(normal|[1-4]00)/)) { g.b = false; g.bcs = on(/mso-bidi-font-weight:bold/); }
      else if (on(/mso-bidi-font-weight:bold/)) g.bcs = true;
      else if (on(/mso-bidi-font-weight:normal/)) g.bcs = false;
      if (tag === "i" || tag === "em" || on(/(^|;)font-style:italic/)) { g.i = true; g.ics = !on(/mso-bidi-font-style:normal/); }
      else if (on(/(^|;)font-style:normal/)) { g.i = false; g.ics = on(/mso-bidi-font-style:italic/); }
      else if (on(/mso-bidi-font-style:italic/)) g.ics = true;
      if (tag === "u" || tag === "ins" || on(/text-decoration[^;]*underline/)) g.u = true;
      if (tag === "sup" || on(/vertical-align:super/)) g.sup = true;
      if (tag === "sub" || on(/vertical-align:sub/)) g.sub = true;
      const fs = /(?:^|\s)fs-(s|n|l|xl|xxl)(?:\s|$)/.exec(n.getAttribute("class") || ""); if (fs) g.fs = fs[1];
      // a line's alignment: the editor's own (al-l, al-c, al-r); from anywhere else, only centred text (Word's, a web page's)
      const al = /(?:^|\s)al-([lcr])(?:\s|$)/.exec(n.getAttribute("class") || "");
      if (al) g.al = al[1]; else if (/(^|;)text-align:center/.test(st) || (n.getAttribute("align") || "").toLowerCase() === "center" || tag === "center") g.al = "c";
      const kl = " " + (n.getAttribute("class") || "") + " ";
      if (/ (qt|q|dt-qt|pq) /.test(kl) || isRed(st)) { g.q = true; g.nq = false; }       // a quote: red and bold (red pasted in is one)
      if (/ nq /.test(kl)) { g.nq = true; g.q = false; }
      return g;
    };
    const wrap = (t, f) => {
      const bold = HE_CHAR.test(t) ? f.bcs : f.b;
      if (f.sup) t = `<sup>${t}</sup>`; else if (f.sub) t = `<sub>${t}</sub>`;
      if (f.u) t = `<u>${t}</u>`; if (HE_CHAR.test(t) ? f.ics : f.i) t = `<i>${t}</i>`; if (bold) t = `<b>${t}</b>`;
      if (f.fs) t = `<span class="fs-${f.fs}">${t}</span>`;
      if (f.q) t = `<span class="qt">${t}</span>`; else if (f.nq) t = `<span class="nq">${t}</span>`;
      return t;
    };
    const hidden = (st) => /display:none|visibility:hidden|mso-hide:all|mso-list:ignore/.test(st);
    const BLOCKISH = "p,div,h1,h2,h3,h4,h5,h6,ul,ol,li,table,blockquote,pre,section,article,dl,figure";
    const isBlock = (tag) => RICH_BLOCK.has(tag) || tag === "ul" || tag === "ol";
    // inline content of an element (a list item's, a table cell's): its paragraphs as lines; lists inside a cell as "• " lines
    const inline = (node, f, out, opts = {}) => {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { const t = n.data.replace(/[\r\n\t]+/g, " ").replace(/ /g, " "); if (t) out.push(wrap(esc(t), f)); continue; }
        if (n.nodeType !== 1) continue;
        const tag = n.tagName.toLowerCase();
        if (RICH_DROP.has(tag) || tag.includes(":")) continue;                 // Word's <o:p>, <v:shape> …
        const st = styleOf(n); if (hidden(st)) continue;
        if (tag === "br") { out.push("<br>"); continue; }
        if ((tag === "ul" || tag === "ol") && opts.skipLists) continue;
        if (tag === "table" && opts.skipLists) continue;
        const g = flagsOf(n, tag, st, f);
        if (tag === "li") { if (out.length && out[out.length - 1] !== "<br>") out.push("<br>"); out.push("• "); inline(n, g, out, opts); continue; }
        if (tag === "td" || tag === "th") { inline(n, g, out, opts); out.push(" "); continue; }
        if (isBlock(tag)) { if (out.length && out[out.length - 1] !== "<br>") out.push("<br>"); inline(n, g, out, opts); if (out.length && out[out.length - 1] !== "<br>") out.push("<br>"); continue; }
        inline(n, g, out, opts);
      }
      return out;
    };
    const tidy = (h) => h.replace(/(<br>)+$/, "").replace(/^(\s|<br>)+|(\s|<br>)+$/g, "").replace(/(<br>\s*){3,}/g, "<br><br>").replace(/<\/(b|i|u)><\1>/g, "").replace(/\s{2,}/g, " ");
    const inlineHTML = (n, f, opts) => tidy(inline(n, f, [], opts).join(""));
    const blocks = []; let cur = null, items = null;
    const flushP = () => { if (cur) { const h = tidy(cur.html); if (h.replace(/<[^>]+>/g, "").trim()) blocks.push(`<${cur.tag} dir="auto"${cur.al ? ` class="al-${cur.al}"` : ""}>${h}</${cur.tag}>`); } cur = null; };
    const flushL = () => { if (items && items.length) blocks.push(renderList(items)); items = null; };
    const flush = () => { flushP(); flushL(); };
    const addItem = (it) => { flushP(); if (!it.html.replace(/<[^>]+>/g, "").trim()) return; (items = items || []).push(it); };
    // a list: each item at its depth (nested lists, or Google Docs' aria-level), numbered or not
    const listItems = (el, depth, f, ordered) => {
      const ol = el.tagName.toLowerCase() === "ol" || ordered, start = +el.getAttribute("start") || 0; let first = true;
      for (const n of el.children) {
        const tag = n.tagName.toLowerCase(), st = styleOf(n); if (hidden(st) || RICH_DROP.has(tag)) continue;
        const g = flagsOf(n, tag, st, f);
        if (tag === "ul" || tag === "ol") { listItems(n, depth + 1, g); continue; }
        if (tag !== "li") { const h = inlineHTML(n, g, { skipLists: true }); if (h) addItem({ lv: depth, ol, html: h, al: g.al }); continue; }
        const lv = +n.getAttribute("aria-level") || depth;
        const lst = /list-style-type:([a-z-]+)/.exec(st), lol = lst ? !/^(disc|circle|square|none)$/.test(lst[1]) : ol;
        addItem({ lv, ol: lol, html: inlineHTML(n, g, { skipLists: true }), start: first ? start : 0, al: g.al }); first = false;
        for (const c of n.children) { const ct = c.tagName.toLowerCase(); if (ct === "ul" || ct === "ol") listItems(c, lv + 1, g); else if (ct === "table") { flush(); table(c, g); } }
      }
    };
    const table = (el, f) => {
      const rows = [...(el.rows || [])].filter((r) => r.closest("table") === el).map((r) => [...r.cells].map((c) => ({ th: c.tagName === "TH", cs: c.colSpan || 1, rs: c.rowSpan || 1, html: inlineHTML(c, flagsOf(c, c.tagName.toLowerCase(), styleOf(c), f)) })));
      const cells = rows.reduce((n, r) => n + r.length, 0);
      if (cells <= 1) { if (rows[0] && rows[0][0]) { const c = el.rows[0].cells[0]; walk(c, f); } return; }   // a table only for layout: its text
      if (rows.some((r) => r.some((c) => c.html.replace(/<[^>]+>/g, "").trim()))) blocks.push(renderTable(rows));
    };
    const walk = (node, f) => {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { const t = n.data.replace(/[\r\n\t]+/g, " ").replace(/ /g, " "); if (t.trim() || cur) { flushL(); if (!cur) cur = { tag: "p", html: "", al: f.al }; cur.html += wrap(esc(t), f); } continue; }
        if (n.nodeType !== 1) continue;
        const tag = n.tagName.toLowerCase();
        if (RICH_DROP.has(tag) || tag.includes(":")) continue;
        const st = styleOf(n); if (hidden(st)) continue;
        const g = flagsOf(n, tag, st, f);
        if (tag === "br") { if (cur) cur.html += "<br>"; continue; }
        if (tag === "ul" || tag === "ol") { flushP(); listItems(n, 1, g); continue; }
        if (tag === "li") { addItem({ lv: +n.getAttribute("aria-level") || 1, ol: false, html: inlineHTML(n, g, { skipLists: true }), al: g.al }); continue; }
        if (tag === "table") { flush(); table(n, g); continue; }
        if (tag === "tr" || tag === "td" || tag === "th" || tag === "tbody" || tag === "thead" || tag === "tfoot") { walk(n, g); continue; }
        // Word's list paragraphs: <p style="mso-list:l0 level2 lfo1"> with the bullet or number in a hidden span
        const wl = /mso-list:l\d+level(\d+)/.exec(st);
        if (wl && tag === "p") {
          const mk = [...n.querySelectorAll("span")].find((x) => /mso-list:ignore/.test(styleOf(x)));
          const mark = mk ? mk.textContent.replace(/\s+/g, "") : "";
          addItem({ lv: +wl[1], ol: OL_MARK.test(mark), html: inlineHTML(n, g), start: OL_MARK.test(mark) && /^\d+/.test(mark) ? parseInt(mark, 10) : 0 });
          continue;
        }
        if (isBlock(tag)) {
          if (n.querySelector(BLOCKISH)) { flush(); walk(n, g); flush(); continue; }   // a wrapper (a <div> of paragraphs)
          flush();
          const bt = /^h[1-6]$/.test(tag) ? "h3" : tag === "blockquote" ? "blockquote" : "p";
          cur = { tag: bt, html: inlineHTML(n, g), al: g.al }; flushP(); continue;
        }
        if (n.querySelector(BLOCKISH)) { flush(); walk(n, g); flush(); continue; }   // Google Docs: <b id="docs-internal-guid…"> around everything
        flushL(); if (!cur) cur = { tag: "p", html: "", al: f.al }; cur.html += inline(n, g, []).join("");
      }
    };
    walk(doc.body, { b: false, bcs: false, i: false, ics: false });
    flush();
    return blocks.join("");
  }
  /* plain text typed or pasted: paragraphs at blank lines, line breaks kept; **bold**, *italic*, __underline__ read;
     lines that start with a bullet (• ◦ ▪ - *) or a number (1. 2) …) are a list — indented or ◦ ▪ deeper; lines with
     tabs between their parts (a table copied as text) are a table */
  function richFromText(text) {
    const md = (s) => s.replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/__([^_\n]+)__/g, "<u>$1</u>").replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, "$1<i>$2</i>");
    const lines = (text || "").replace(/\r\n?/g, "\n").replace(/\u2028|\u2029/g, "\n").split("\n");
    const BUL = /^([ \t ]*)([•·▪◦○■●□‣⁃–\-*])[ \t ]+(.*)$/, NUM = /^([ \t ]*)(\d{1,3})[.)][ \t ]+(.*)$/;
    const depth = (ws, mark) => 1 + Math.min(5, Math.floor(ws.replace(/\t/g, "    ").replace(/ /g, " ").length / 3)) + (/[◦○]/.test(mark || "") ? 1 : /[▪■□]/.test(mark || "") ? 2 : 0);
    const tabs = (l) => (l.match(/\t/g) || []).length;
    const out = []; let para = [], items = [], rows = [];
    const endPara = () => {
      const ls = para.filter((l) => l.trim()); para = []; if (!ls.length) return;
      if (new Set(ls.map((l) => isoDir(l)).filter(Boolean)).size > 1) ls.forEach((l) => out.push(`<p dir="auto">${md(esc(l.trim()))}</p>`));
      else out.push(`<p dir="auto">${md(esc(ls.join("\n").trim())).replace(/\n/g, "<br>")}</p>`);
    };
    const endList = () => { if (items.length) out.push(renderList(items)); items = []; };
    const endTable = () => { if (rows.length > 1) out.push(renderTable(rows)); else if (rows.length) para.push(rows[0].map((c) => c.raw).join("  ")); rows = []; };
    for (let k = 0; k < lines.length; k++) {
      const l = lines[k], b = BUL.exec(l), n = !b && NUM.exec(l);
      if (tabs(l.trim()) && !b && !n && (rows.length || tabs(lines[k + 1] || "") === tabs(l))) {   // a table row
        endPara(); endList();
        rows.push(l.replace(/^[  ]+|[  ]+$/g, "").split("\t").map((c) => ({ raw: c, html: md(esc(c.trim())) }))); continue;
      }
      endTable();
      if (b || n) { endPara(); const m = b || n; items.push({ lv: depth(m[1], b && m[2]), ol: !!n, start: n && !items.length ? +n[2] : 0, html: md(esc(m[3].trim())) }); continue; }
      if (!l.trim()) { endPara(); endList(); continue; }
      if (items.length && /^[ \t ]{2,}\S/.test(l)) { items[items.length - 1].html += "<br>" + md(esc(l.trim())); continue; }   // a list item's next line
      endList(); para.push(l);
    }
    endTable(); endPara(); endList();
    return out.join("");
  }
  const looksHTML = (t) => /<\/?(p|div|br|b|strong|i|em|u|span|h[1-6]|ul|ol|li|table|tr|td)(\s[^>]*)?>/i.test(t);
  /* the text of rich HTML, and where each text node starts in it */
  function richText(root) {
    let text = "", nodes = [], blockOpen = false;
    const sep = (s) => { if (text && !/\n\n$/.test(text)) text = text.replace(/\n$/, "") + s; };
    const walk = (node) => {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { nodes.push([n, text.length]); text += n.data; continue; }
        if (n.nodeType !== 1) continue;
        const tag = n.tagName.toLowerCase();
        if (tag === "br") { text += "\n"; continue; }
        const block = RICH_BLOCK.has(tag) || tag === "ul" || tag === "ol";
        if (block) sep("\n\n");
        walk(n);
        if (block) sep("\n\n");
      }
    };
    walk(root);
    return { text: text.replace(/\n+$/, ""), nodes };
  }
  const richHolder = (html) => { const t = document.createElement("div"); t.innerHTML = html; return t; };
  const textOfRich = (html) => richText(richHolder(html)).text;
  /* ── quotes (the owner, 11 Dec 2026: "bold and make red anything you want in divrei Torah (turn into quote) even if
     it's not from Tanach", "something that automatically does it for all Hebrew, excluding transliterations"): words
     shown red and bold like the pesukim a dvar Torah quotes, kept in its HTML as <span class="qt">. Hebrew taken out of
     a quote by hand becomes <span class="nq">, so quoting all the Hebrew again leaves it as it is. Ranges are offsets
     of richText; a change rebuilds the spans, so the text (and the sources over it) never moves. ── */
  const rNorm = (l) => { const o = []; for (const r of l.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])) { const p = o[o.length - 1]; if (p && r[0] <= p[1]) p[1] = Math.max(p[1], r[1]); else o.push(r.slice()); } return o; };
  const rSub = (l, a, b) => rNorm(l.flatMap(([x, y]) => (y <= a || x >= b ? [[x, y]] : [[x, Math.min(y, a)], [Math.max(x, b), y]])));
  const rAnd = (l, a, b) => rNorm(l.map(([x, y]) => [Math.max(x, a), Math.min(y, b)]));
  const rCovers = (l, a, b, text) => { for (let k = a; k < b; k++) if (!/\s/.test(text[k]) && !l.some(([x, y]) => k >= x && k < y)) return false; return true; };
  function qRanges(root, nodes, cls) {
    const out = [];
    for (const [n, st] of nodes) { const el = n.parentElement && n.parentElement.closest("." + cls); if (el && root.contains(el)) out.push([st, st + n.data.length]); }
    return rNorm(out);
  }
  function setQuotes(root, q, nq) {
    root.querySelectorAll(".qt, .nq").forEach((el) => el.replaceWith(...el.childNodes));
    root.normalize();
    for (const [list, cls] of [[q, "qt"], [nq, "nq"]]) {
      const { nodes } = richText(root);
      for (const [a, b] of list.slice().reverse()) for (let k = nodes.length - 1; k >= 0; k--) {
        const [node, st] = nodes[k], en = st + node.data.length; if (en <= a || st >= b) continue;
        const x = Math.max(0, a - st), y = Math.min(node.data.length, b - st); if (!node.data.slice(x, y).trim()) continue;
        const mid = node.splitText(x); mid.splitText(y - x);
        const sp = document.createElement("span"); sp.className = cls; mid.replaceWith(sp); sp.append(mid);
      }
    }
  }
  // the Hebrew of a text as runs — not what was transliterated (inside U+2067…U+2069), not a bracket's Hebrew (a
  // reference, an aside); null when the text is mostly Hebrew and `force` isn't set (a Hebrew dvar Torah isn't all quotes)
  const HE_RUN = /[א-ת][֑-ׇא-ת׳״'"\-–—,.:;!?  ]*[֑-ׇא-ת׳״]|[א-ת]/g;
  function heRuns(text, force) {
    const iso = [];
    for (let i = text.indexOf("⁧"); i >= 0; i = text.indexOf("⁧", i + 1)) { const j = text.indexOf("⁩", i); iso.push([i, j < 0 ? text.length : j + 1]); if (j < 0) break; i = j; }
    if (!force) {
      let he = 0, la = 0;
      for (let k = 0; k < text.length; k++) { const ch = text[k]; if (/[א-ת]/.test(ch)) { if (!iso.some(([x, y]) => k >= x && k < y)) he++; } else if (/[A-Za-z]/.test(ch)) la++; }
      if (he > la) return null;
    }
    const runs = [];
    for (const m of text.matchAll(HE_RUN)) {
      const a = m.index, b = a + m[0].length;
      if (iso.some(([x, y]) => a < y && x < b)) continue;
      const pre = text.slice(0, a).replace(/\s+$/, "").slice(-1), post = text.slice(b).replace(/^\s+/, "")[0];
      if ((pre === "(" && post === ")") || (pre === "[" && post === "]")) continue;
      runs.push([a, b]);
    }
    return runs;
  }
  // every Hebrew run a quote, unless taken out by hand (.nq) → whether anything changed
  function quoteHebrew(root, force) {
    const { text, nodes } = richText(root), runs = heRuns(text, force); if (!runs || !runs.length) return false;
    const q = qRanges(root, nodes, "qt"), nq = qRanges(root, nodes, "nq");
    let add = runs; for (const [a, b] of nq) add = rSub(add, a, b);
    const q2 = rNorm(q.concat(add)); if (JSON.stringify(q2) === JSON.stringify(q)) return false;
    setQuotes(root, q2, nq); return true;
  }
  // the words [a, b) a quote, or no longer one (if they all are) → true (made a quote) | false | null (nothing there)
  function toggleQuote(root, a, b) {
    const { text, nodes } = richText(root);
    while (a < b && /\s/.test(text[a])) a++; while (b > a && /\s/.test(text[b - 1])) b--;
    if (b <= a) return null;
    let q = qRanges(root, nodes, "qt"), nq = qRanges(root, nodes, "nq");
    const on = !rCovers(q, a, b, text);
    if (on) { q = rNorm(q.concat([[a, b]])); nq = rSub(nq, a, b); }
    else { q = rSub(q, a, b); nq = rNorm(nq.concat(rAnd(heRuns(text, true), a, b))); }
    setQuotes(root, q, nq); return on;
  }
  const quoteAuto = () => false;      // (the Hebrew is no longer quoted by itself — a pasuk's or meforash's words are, as found; the owner, 17 Dec 2026)
  // the selection inside `root` as text offsets (null if none)
  function selOffsets(root) {
    const sl = getSelection(); if (!sl.rangeCount || sl.isCollapsed || !root.contains(sl.getRangeAt(0).commonAncestorContainer)) return null;
    const r = sl.getRangeAt(0), { nodes } = richText(root), a = offsetOf(root, nodes, r.startContainer, r.startOffset), b = offsetOf(root, nodes, r.endContainer, r.endOffset);
    return a == null || b == null || b <= a ? null : [a, b];
  }
  function reselect(root, a, b) { const { nodes } = richText(root), r = rangeAt(root, nodes, a, b); if (r) { const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); } }
  // is this CSS red? (a colour pasted in from a document whose quotes were red)
  function isRed(st) {
    const m = /(?:^|;)color:([^;]+)/.exec(st || ""); if (!m) return false;
    let v = m[1].trim(), r, g, b;
    if (v === "red" || v === "darkred" || v === "firebrick" || v === "crimson" || v === "brown") return true;
    let h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v);
    if (h) { h = h[1].length === 3 ? h[1].replace(/./g, "$&$&") : h[1]; [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
    else { const c = /^rgba?\((\d+),(\d+),(\d+)/.exec(v); if (!c) return false; [r, g, b] = c.slice(1, 4).map(Number); }
    return r >= 140 && g <= 90 && b <= 90 && r - Math.max(g, b) >= 80;
  }
  /* the dvar Torah's HTML with every source a link (sources are character ranges of its text) */
  function linkRich(html, src, qs) {
    const root = richHolder(html), { nodes } = richText(root);
    const order = src.map((x, n) => [x, n]).concat((qs || []).map((x) => [Object.assign({ qOnly: true }, x), -1])).filter(([x]) => x.b > x.a).sort((p, q) => q[0].a - p[0].a);
    let lastA = Infinity;
    for (const [x, n] of order) {
      if (x.b > lastA) continue;                                                  // overlaps a later one
      lastA = x.a;
      for (let k = nodes.length - 1; k >= 0; k--) {
        const [node, st] = nodes[k], en = st + node.data.length;
        if (en <= x.a || st >= x.b) continue;
        const s = Math.max(0, x.a - st), e = Math.min(node.data.length, x.b - st);
        const mid = node.splitText(s); mid.splitText(e - s);
        if (x.qOnly) { const sp = document.createElement("span"); sp.className = "dt-qt"; mid.parentNode.insertBefore(sp, mid); sp.appendChild(mid); continue; }   // a pasuk's words beside their reference: red
        const a = document.createElement("a"); a.className = "dt-src" + (x.k === "d" ? " dt-dv" : "") + (srcFav(x) ? " fav" : "") + (srcIsQuote(x, x.q) ? " dt-q" : ""); a.href = x.k === "d" ? `#dvar-${x.id}` : "#"; a.dataset.n = n; a.title = srcLabel(x)[0];
        mid.parentNode.insertBefore(a, mid); a.appendChild(mid);
      }
    }
    return fixIsoDirs(splitMixedLines(root)).innerHTML;
  }
  /* RTF (what some apps put on the clipboard — GoodNotes, Pages, Word — and .rtf files) → HTML: paragraphs, bold,
     italic, underline, Hebrew; list paragraphs (their bullet or number is in a \\listtext / \\pntext group, their depth
     \\ilvl) and tables (\\intbl paragraphs, \\cell, \\row) */
  function rtfToHtml(rtf) {
    let i = 0, para = "", cp = 1252, uc = 1, skip = 0, mark = "", lvl = 0, intbl = false, cell = "", row = [], rows = [], items = [];
    const blocks = [];
    const stack = []; let f = { b: false, i: false, u: false, dest: false, lt: false };
    const bytes = [];
    const flushBytes = () => { if (!bytes.length) return; let t = ""; try { t = new TextDecoder("windows-" + cp).decode(new Uint8Array(bytes)); } catch { t = String.fromCharCode(...bytes); } bytes.length = 0; emit(t); };
    const emit = (t) => { if (f.dest || !t) return; if (f.lt) { mark += t; return; } let s = esc(t); if (f.u) s = `<u>${s}</u>`; if (f.i) s = `<i>${s}</i>`; if (f.b) s = `<b>${s}</b>`; para += s; };
    const endList = () => { if (items.length) blocks.push(renderList(items)); items = []; };
    const endTable = () => { if (row.length) { rows.push(row); row = []; } if (rows.length) { endList(); blocks.push(renderTable(rows)); } rows = []; };
    const endPara = () => {
      flushBytes();
      if (intbl) { cell += (cell && para ? "<br>" : "") + para; para = ""; mark = ""; return; }
      if (rows.length || row.length) endTable();
      const m = mark.replace(/\s+/g, "");
      if (m) { const ol = OL_MARK.test(m); items.push({ lv: lvl + 1, ol, start: ol && /^\d+/.test(m) ? parseInt(m, 10) : 0, html: para }); }
      else { endList(); blocks.push(`<p>${para}</p>`); }
      para = ""; mark = "";
    };
    const DEST = /^(fonttbl|colortbl|stylesheet|info|pict|header|footer|headerl|headerr|footerl|footerr|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|themedata|colorschememapping|latentstyles|datastore|mmathPr|pgdsctbl|object|field|fldinst|bkmkstart|bkmkend|footnote|annotation|xe|tc|pnseclvl|pntxtb|pntxta|listpicture|expandedcolortbl)$/;
    while (i < rtf.length) {
      const ch = rtf[i];
      if (ch === "{") { flushBytes(); stack.push(Object.assign({}, f, { uc })); i++; continue; }
      if (ch === "}") { flushBytes(); const p = stack.pop(); if (p) { uc = p.uc; f = p; } i++; continue; }
      if (ch === "\\") {
        const nx = rtf[i + 1];
        if (nx === "'") { const b = parseInt(rtf.substr(i + 2, 2), 16); i += 4; if (skip > 0) { skip--; continue; } if (!f.dest) bytes.push(b); continue; }
        if (nx === "*") { f.dest = true; i += 2; continue; }
        if (nx === "\\" || nx === "{" || nx === "}") { flushBytes(); if (skip > 0) skip--; else emit(nx); i += 2; continue; }
        if (nx === "~") { flushBytes(); emit(" "); i += 2; continue; }
        if (nx === "\n" || nx === "\r") { endPara(); i += 2; continue; }
        const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i, i + 40));
        if (!m) { i += 2; continue; }
        i += m[0].length; const w = m[1], n = m[2] == null ? null : +m[2];
        if (DEST.test(w)) { f.dest = true; continue; }
        flushBytes();
        if (w === "listtext" || w === "pntext") { f.lt = true; continue; }      // the item's bullet or number
        if (w === "par" || w === "sect") endPara();
        else if (w === "pard") { intbl = false; lvl = 0; }
        else if (w === "intbl") intbl = true;
        else if (w === "itap") intbl = n > 0;
        else if (w === "ilvl") lvl = n || 0;
        else if (w === "cell" || w === "nestcell") { if (para) { cell += (cell ? "<br>" : "") + para; para = ""; } row.push({ html: cell }); cell = ""; intbl = true; }
        else if (w === "row" || w === "nestrow") { if (row.length) { rows.push(row); row = []; } intbl = false; }
        else if (w === "line") para += "<br>";
        else if (w === "tab") emit(f.lt ? "" : " ");
        else if (w === "b" || w === "ab") f.b = n !== 0;
        else if (w === "i" || w === "ai") f.i = n !== 0;
        else if (w === "ul") f.u = n !== 0;
        else if (w === "ulnone") f.u = false;
        else if (w === "plain") { f.b = f.i = f.u = false; }
        else if (w === "ansicpg") cp = n;
        else if (w === "uc") uc = n;
        else if (w === "u") { emit(String.fromCharCode(n < 0 ? n + 65536 : n)); skip = uc; }
        continue;
      }
      if (ch === "\r" || ch === "\n") { i++; continue; }
      if (skip > 0) { skip--; i++; continue; }
      if (rows.length && !intbl && ch.trim()) endTable();
      flushBytes(); emit(ch); i++;
    }
    endPara(); endTable(); endList();
    return sanitizeRich(blocks.join(""));
  }
  /* a Word file (.docx): its paragraphs and runs, bold / italic / underline (Hebrew bold is w:bCs), headings, lists
     (w:numPr, numbered or bulleted as word/numbering.xml says) and tables */
  async function docxToHtml(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    let eocd = -1; for (let p = u8.length - 22; p >= Math.max(0, u8.length - 70000); p--) if (dv.getUint32(p, true) === 0x06054b50) { eocd = p; break; }
    if (eocd < 0) throw new Error("not a zip");
    let p = dv.getUint32(eocd + 16, true); const count = dv.getUint16(eocd + 10, true); const entries = {};
    for (let k = 0; k < count; k++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      entries[new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nlen))] = { method, csize, off };
      p += 46 + nlen + xlen + clen;
    }
    const read = async (name) => {
      const entry = entries[name]; if (!entry) return null;
      const lh = entry.off, start = lh + 30 + dv.getUint16(lh + 26, true) + dv.getUint16(lh + 28, true);
      let data = u8.subarray(start, start + entry.csize);
      if (entry.method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
      return new DOMParser().parseFromString(new TextDecoder().decode(data), "application/xml");
    };
    const xml = await read("word/document.xml"); if (!xml) throw new Error("no document");
    const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const kid = (el, tag) => el && [...el.childNodes].find((c) => c.namespaceURI === W && c.localName === tag);
    const kids = (el, tag) => el ? [...el.childNodes].filter((c) => c.namespaceURI === W && c.localName === tag) : [];
    const val = (el) => el && el.getAttributeNS(W, "val");
    const on = (pr, tag) => { const e = kid(pr, tag); if (!e) return null; const v = val(e); return !(v === "0" || v === "false" || v === "none"); };
    // which lists are numbered: numId → abstractNum → each level's numFmt
    const fmt = {};
    const num = await read("word/numbering.xml").catch(() => null);
    if (num) {
      const abs = {};
      for (const a of num.getElementsByTagNameNS(W, "abstractNum")) { const lv = {}; for (const l of kids(a, "lvl")) lv[l.getAttributeNS(W, "ilvl")] = val(kid(l, "numFmt")) || "bullet"; abs[a.getAttributeNS(W, "abstractNumId")] = lv; }
      for (const n of num.getElementsByTagNameNS(W, "num")) fmt[n.getAttributeNS(W, "numId")] = abs[val(kid(n, "abstractNumId"))] || {};
    }
    // list styles (List Bullet, List Number 2 …) carry their numbering in word/styles.xml
    const styNum = {};
    const sty = await read("word/styles.xml").catch(() => null);
    if (sty) for (const st of sty.getElementsByTagNameNS(W, "style")) { const np = kid(kid(st, "pPr"), "numPr"); if (np) styNum[st.getAttributeNS(W, "styleId")] = np; }
    const runs = (para) => {
      let ph = "";
      for (const r of para.getElementsByTagNameNS(W, "r")) {
        const rpr = kid(r, "rPr");
        const b = on(rpr, "b"), bcs = on(rpr, "bCs"), it = on(rpr, "i"), ics = on(rpr, "iCs"), ul = on(rpr, "u");
        for (const c of r.childNodes) {
          if (c.namespaceURI !== W) continue;
          const t = c.localName === "t" ? c.textContent : c.localName === "tab" ? " " : c.localName === "br" ? "\n" : "";
          if (!t) continue;
          if (t === "\n") { ph += "<br>"; continue; }
          const he = HE_CHAR.test(t); let s = esc(t);
          if (ul) s = `<u>${s}</u>`; if (he ? (ics ?? it) : it) s = `<i>${s}</i>`; if (he ? (bcs ?? b) : b) s = `<b>${s}</b>`;
          ph += s;
        }
      }
      return ph;
    };
    const blocks = []; let items = [];
    const endList = () => { if (items.length) blocks.push(renderList(items)); items = []; };
    const body = kid(xml.documentElement, "body") || xml.documentElement;
    const walk = (parent) => {
      for (const el of parent.childNodes) {
        if (el.namespaceURI !== W) continue;
        if (el.localName === "p") {
          const ppr = kid(el, "pPr"), style = val(kid(ppr, "pStyle")) || "", own = kid(ppr, "numPr"), sn = styNum[style], ph = runs(el);
          const numId = val(kid(own, "numId")) || val(kid(sn, "numId"));
          if (numId && numId !== "0") {
            const sd = /List\s*(?:Bullet|Number|Continue)?\s*([2-9])$/i.exec(style);           // (List Bullet 2: the second level)
            const lv = +(val(kid(own, "ilvl")) || val(kid(sn, "ilvl")) || 0) || (sd ? +sd[1] - 1 : 0), f = (fmt[numId] || {})[lv] || (fmt[numId] || {})[0] || (/number/i.test(style) ? "decimal" : "bullet");
            if (ph) items.push({ lv: lv + 1, ol: !/^(bullet|none)$/.test(f), html: ph }); continue;
          }
          endList();
          if (ph) blocks.push(/heading|title|כותרת/i.test(style) ? `<h3>${ph}</h3>` : `<p>${ph}</p>`);
        } else if (el.localName === "tbl") {
          endList();
          const rows = kids(el, "tr").map((tr) => kids(tr, "tc").map((tc) => {
            const tcp = kid(tc, "tcPr"), span = +(val(kid(tcp, "gridSpan")) || 1);
            return { cs: span, html: kids(tc, "p").map(runs).filter(Boolean).join("<br>") };
          }));
          if (rows.length) blocks.push(renderTable(rows));
        } else if (el.localName === "sdt") walk(kid(el, "sdtContent") || el);
      }
    };
    walk(body); endList();
    return sanitizeRich(blocks.join(""));
  }
  /* pasting into the editor: HTML (Word, web pages), else RTF (some apps), else plain text — always cleaned */
  function wireRichEditor(ed, onChange, before = () => {}) {
    const insert = (html) => {
      ed.focus();
      if (!document.execCommand("insertHTML", false, html)) {
        const sel = getSelection(); if (!sel.rangeCount) { ed.insertAdjacentHTML("beforeend", html); return; }
        const r = sel.getRangeAt(0); r.deleteContents(); const frag = r.createContextualFragment(html); const last = frag.lastChild; r.insertNode(frag);
        if (last) { r.setStartAfter(last); r.collapse(true); sel.removeAllRanges(); sel.addRange(r); }
      }
    };
    ed.addEventListener("paste", (e) => {
      const cd = e.clipboardData; if (!cd) return;
      before();                                                       // (a step of its own in the editor's history)
      const types = [...(cd.types || [])];
      const html = types.includes("text/html") ? cd.getData("text/html") : "";
      const rtf = !html && (types.includes("text/rtf") || types.includes("application/rtf")) ? cd.getData("text/rtf") || cd.getData("application/rtf") : "";
      const text = cd.getData("text/plain");
      let out = "";
      if (html && html.replace(/<[^>]+>/g, "").trim()) out = sanitizeRich(html);
      else if (rtf) out = rtfToHtml(rtf);
      else if (text) out = looksHTML(text) ? sanitizeRich(richFromText(text).replace(/&lt;(\/?[a-z][a-z0-9]*(?:\s[^&]*?)?)&gt;/gi, "<$1>").replace(/&quot;/g, '"').replace(/&#39;/g, "'")) : richFromText(text);
      else return;                                                     // let the browser paste (then it is cleaned below)
      e.preventDefault();
      out = splitMixedLines(richHolder(out), true).innerHTML;          // a pasuk's line and its English's: paragraphs of their own
      // a single paragraph pastes into the line, without breaking it
      const one = /^<p dir="auto">((?:(?!<\/?p[ >]).)*)<\/p>$/s.exec(out);
      insert(one ? one[1] : out); onChange();
    });
    // anything the browser put in by itself (drag and drop, an app's own paste) is cleaned too
    ed.addEventListener("input", (e) => {
      if (e.inputType === "insertFromPaste" || e.inputType === "insertFromDrop") {
        if (/\sstyle=|<(font|o:p|meta)\b|\sclass="(?!(?:qt|nq|q|al-[lcr]|fs-(?:s|n|l|xl|xxl))")/i.test(ed.innerHTML)) {
          const at = selOffsets(ed) || (() => { const sl = getSelection(); if (!sl.rangeCount || !ed.contains(sl.anchorNode)) return null; const L = richText(ed), o = offsetOf(ed, L.nodes, sl.anchorNode, sl.anchorOffset); return o == null ? null : [o, o]; })();
          ed.innerHTML = sanitizeRich(ed.innerHTML);
          if (at) reselect(ed, at[1], at[1]); else placeCaretEnd(ed);
        }
      }
      onChange();
    });
  }
  const placeCaretEnd = (el) => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
  /* what a dvar Torah is on: {s: sefer, p: parsha id, c: perek, v: pasuk, topic} — chosen when it is saved (filled in
     from its sources if left empty), and what the Divrei Torah page filters by; and who said it (d.rabbi) */
  function plainToRich(text) { return (text || "").split(/\n{2,}/).map((p) => `<p dir="auto">${esc(p).replace(/\n/g, "<br>")}</p>`).join(""); }
  function remapSrc(oldT, newT, src) {
    const map = new Array(oldT.length + 1); let i = 0, j = 0;
    while (i < oldT.length) {
      if (j < newT.length && oldT[i] === newT[j]) { map[i++] = j++; continue; }
      if (/\s/.test(oldT[i])) { map[i++] = j; continue; }
      if (j < newT.length && /\s/.test(newT[j])) { j++; continue; }
      map[i++] = j; if (j < newT.length) j++;
    }
    map[oldT.length] = newT.length;
    return src.map((x) => Object.assign({}, x, { a: map[x.a] ?? x.a, b: map[x.b] ?? x.b }));
  }
  function guessOn(src) {
    const pes = src.filter((x) => x.v || x.c); if (!pes.length) return {};
    const n = new Map(); for (const x of pes) n.set(x.s, (n.get(x.s) || 0) + 1);
    const s = [...n.entries()].sort((a, b) => b[1] - a[1] || ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]))[0][0];
    const first = pes.find((x) => x.s === s);
    const p = first.v ? parshiotAt(s, first.c, first.v)[0] : null;
    return p ? { s, ps: [p.id] } : { s, c: first.c };
  }
  let divreiOk = false;
  function divreiReady() {
    if (divreiOk || !INDEX) return; divreiOk = true;
    let changed = false, hadMe = false;
    for (const d of divrei) {
      if (!d.html) { const html = plainToRich(d.text || ""), nt = textOfRich(html); d.src = remapSrc(d.text || "", nt, d.src || []); d.html = html; d.text = nt; changed = true; }
      if (!d.on) { d.on = guessOn(d.src || []); changed = true; }
      if (d.rabbi != null && !d.rabbis) { d.rabbis = d.rabbi ? [d.rabbi] : []; delete d.rabbi; changed = true; }
      if ((d.rabbis || []).some((r) => isYou(r) && r !== YOU)) {    // ("Me" → You, and last)
        d.rabbis = [...dvRabbisOf(d).filter((r) => r !== YOU), YOU]; changed = true; hadMe = true;
      }
      if (d.on && d.on.p && !d.on.ps) { d.on.ps = [d.on.p]; delete d.on.p; changed = true; }
      if (!d.hq && d.html && quoteAuto()) {                    // (the Hebrew quoted by itself, once — as on saving)
        const h = richHolder(d.html); if (quoteHebrew(h) && richText(h).text === richText(richHolder(d.html)).text) d.html = h.innerHTML;
        d.hq = 1; changed = true;
      }
      if (d.on && d.on.topic && !d.on.chag) {                  // (a festival written as its topic → its tag)
        const hit = CHAG_WORDS.find(([, re]) => re.test(d.on.topic.trim()));
        if (hit) { d.on.chag = [hit[0]]; if (chagOf(hit[0]) && d.on.topic.trim().replace(/[^a-zא-ת]/gi, "").length <= chagOf(hit[0])[1].replace(/[^a-z]/gi, "").length + 3) delete d.on.topic; changed = true; }
      }
      if (d.on && d.on.topic != null) {                        // (a topic → a theme)
        const x = themeFor(String(d.on.topic)); if (x) d.on.th = [...new Set([...(d.on.th || []), x.id])];
        delete d.on.topic; changed = true;
      }
    }
    { const by = new Map(), dup = new Map();                    // (the same theme made on two devices → one)
      for (const x of themes.slice().sort((a, b) => (a.t || 0) - (b.t || 0))) { const k = x.name.toLowerCase(); if (by.has(k)) dup.set(x.id, by.get(k).id); else by.set(k, x); }
      if (dup.size) {
        themes = themes.filter((x) => !dup.has(x.id)); saveThemes();
        for (const d of divrei) if (d.on && d.on.th && d.on.th.some((id) => dup.has(id))) { d.on.th = [...new Set(d.on.th.map((id) => dup.get(id) || id))]; changed = true; }
      } }
    // (your name, for "You" in what's exported: the owner's, Rafi Neville, where "Me" was the Rabbi — Account → Your name)
    if (hadMe && !myName()) { settings.myName = "Rafi Neville"; saveSettings(); }
    if (changed) saveDivrei();
  }
  const parshaById = (id) => INDEX.parshiot.find((p) => p.id === id);
  /* parsha tags: "vayishlach" (the parsha) or "vayishlach:h" (its haftarah) */
  const ptagP = (t) => parshaById(String(t).split(":")[0]);
  const ptagH = (t) => /:h$/.test(t);
  const ptagLabel = (t) => { const p = ptagP(t); return !p ? ["", ""] : ptagH(t) ? [`Haftarah of ${p.en}`, `הפטרת ${p.he}`] : [`Parashat ${p.en}`, `פרשת ${p.he}`]; };
  /* the Rabbi "You" (the owner, 20 Dec 2026: "change the Rabbi name 'Me' into Rafi Neville for exports and 'You' for my
     view; a default option for Rabbis should be 'You', which changes into the user's name when exporting"): written
     "You" here, and your name (Account → Your name) in anything exported. "Me" is read as You. */
  const YOU = "You";
  const isYou = (r) => /^\s*(you|me)\s*$/i.test(String(r || ""));
  const dvRabbisOf = (d) => { const l = d.rabbis || (d.rabbi ? [d.rabbi] : []); return l.some((r) => isYou(r) && r !== YOU) ? [...new Set(l.map((r) => (isYou(r) ? YOU : r)))] : l; };
  const myName = () => String((settings && settings.myName) || "").replace(/\s+/g, " ").trim();
  const rbOut = (r) => (isYou(r) ? myName() : r);
  const rabbisOut = (d) => dvRabbisOf(d).map(rbOut).filter(Boolean);
  /* tags of what a dvar Torah is for (the owner, 10 Dec 2026): the festivals and fast days (on.chag), the meforash it
     explains — only when it is there to explain him, not when he is quoted (on.mef), and whether it is an introduction
     to a parsha or a sefer (on.intro). Each has its own filter, and an automatic sheet. */
  const CHAG_GROUPS = [["yt", "Yamim Tovim", "ימים טובים"], ["m", "Other days", "ימים מיוחדים"], ["z", "Seasons", "זמנים"], ["f", "Fast days", "תעניות"]];
  const CHAGIM = [
    ["rosh-hashanah", "Rosh Hashanah", "ראש השנה", "yt"], ["yom-kippur", "Yom Kippur", "יום כיפור", "yt"], ["sukkot", "Sukkot", "סוכות", "yt"],
    ["hoshana-rabbah", "Hoshana Rabbah", "הושענא רבה", "yt"], ["shemini-atzeret", "Shemini Atzeret · Simchat Torah", "שמיני עצרת · שמחת תורה", "yt"],
    ["pesach", "Pesach", "פסח", "yt"], ["shavuot", "Shavuot", "שבועות", "yt"],
    ["chanukah", "Chanukah", "חנוכה", "m"], ["tu-bishvat", "Tu BiShvat", "ט״ו בשבט", "m"], ["purim", "Purim", "פורים", "m"], ["pesach-sheni", "Pesach Sheni", "פסח שני", "m"],
    ["lag-baomer", "Lag BaOmer", "ל״ג בעומר", "m"], ["tu-bav", "Tu BeAv", "ט״ו באב", "m"], ["rosh-chodesh", "Rosh Chodesh", "ראש חודש", "m"],
    ["yom-haatzmaut", "Yom HaAtzmaut", "יום העצמאות", "m"], ["yom-yerushalayim", "Yom Yerushalayim", "יום ירושלים", "m"],
    ["elul", "Elul", "אלול", "z"], ["aseret-yemei-teshuvah", "Aseret Yemei Teshuvah", "עשרת ימי תשובה", "z"], ["sefirah", "Sefirat HaOmer", "ספירת העומר", "z"],
    ["three-weeks", "The Three Weeks · Nine Days", "בין המצרים · תשעת הימים", "z"],
    ["tzom-gedaliah", "Tzom Gedaliah", "צום גדליה", "f"], ["asara-btevet", "Asara BeTevet", "עשרה בטבת", "f"], ["taanit-esther", "Taanit Esther", "תענית אסתר", "f"],
    ["taanit-bechorot", "Taanit Bechorot", "תענית בכורות", "f"], ["shiva-asar-btammuz", "Shiva Asar BeTammuz", "שבעה עשר בתמוז", "f"], ["tisha-bav", "Tisha BeAv", "תשעה באב", "f"],
  ];
  const chagOf = (id) => CHAGIM.find((x) => x[0] === id);
  // (a topic written before there were tags: Pesach, פורים, Chanukah … → its tag)
  const CHAG_WORDS = [["rosh-hashanah", /rosh ha-?shana|ראש השנה/i], ["yom-kippur", /yom kipp?ur|יום (?:ה)?כיפורים?/i], ["sukkot", /sukk?o[ts]|סוכות/i], ["hoshana-rabbah", /hoshana rabb?a|הושענא רבה/i],
    ["shemini-atzeret", /shemini atzeres?t?|simcha?t torah|simchas torah|שמיני עצרת|שמחת תורה/i], ["pesach", /^pesach|passover|^פסח/i], ["shavuot", /shavuo[ts]|שבועות/i],
    ["chanukah", /[ch]anukk?ah?|חנוכה/i], ["tu-bishvat", /tu b'?i?shvat|ט["״]?ו בשבט/i], ["purim", /purim|פורים/i], ["lag-baomer", /lag b'?a?omer|ל["״]?ג בעומר/i],
    ["rosh-chodesh", /rosh chodesh|ראש חודש/i], ["tisha-bav", /tisha b'?e?av|תשעה באב/i], ["elul", /^elul|^אלול/i], ["sefirah", /sefira|sefiras|ספירת העומר/i],
    ["three-weeks", /three weeks|nine days|bein hamm?eitz?arim|בין המצרים/i], ["tzom-gedaliah", /tzom gedal|צום גדליה/i], ["asara-btevet", /asara b'?e?tevet|עשרה בטבת/i],
    ["taanit-esther", /ta'?anis? esther|תענית אסתר/i], ["shiva-asar-btammuz", /shiva asar|י["״]ז בתמוז|שבעה עשר בתמוז/i]];
  // the meforshim a dvar Torah can be there to explain: the site's, and others often explained
  const MEF_EXTRA = [["onkelos", "Onkelos", "אונקלוס"], ["yonatan", "Targum Yonatan", "תרגום יונתן"], ["mizrachi", "Mizrachi", "מזרחי"], ["sifseichachamim", "Sifsei Chachamim", "שפתי חכמים"],
    ["daaszekeinim", "Daas Zekeinim", "דעת זקנים"], ["tosafot", "Tosafot (on the Torah)", "תוספות"], ["haamekdavar", "Haamek Davar (Netziv)", "העמק דבר"], ["meshechchochma", "Meshech Chochmah", "משך חכמה"],
    ["torahtemimah", "Torah Temimah", "תורה תמימה"], ["metzudot", "Metzudot", "מצודות"], ["alshich", "Alshich", "אלשיך"], ["sfasemes", "Sfas Emes", "שפת אמת"], ["shemmishmuel", "Shem MiShmuel", "שם משמואל"]];
  const mefList = () => COMMENTARIES.map((m) => [m.id, m.midrash ? "Midrash" : m.en, m.midrash ? "מדרש" : m.he]).concat(MEF_EXTRA);
  const mefOf = (id) => mefList().find((x) => x[0] === id);
  /* themes: your own tags for divrei Torah (the owner, 12 Dec 2026: "add ability to create own tags for divrei Torah
     under drop down themes") — {id, name, t} in your account (store "themes"); a dvar Torah's on.th = [ids]. Each has
     its filter (נושא) and its automatic sheet. The old free "topic" of a dvar Torah became a theme. */
  let themes = store.get("themes", []);
  const saveThemes = () => store.set("themes", themes);
  const themeOf = (id) => themes.find((x) => x.id === id);
  const dvThemes = (d) => ((d.on || {}).th || []).filter((id) => themeOf(id));
  const themesSorted = () => themes.slice().sort((a, b) => a.name.localeCompare(b.name));
  /* two kinds of your own tags (the owner, 17 Dec 2026: "change the name of the current theme one to methods and add a
     topic one"): a topic — what it is about (נושא) — and a method — how it goes about it (דרך: gematria, a mashal …). The
     tags made before are methods; a topic is {…, k: "topic"}. Both are on.th; a topic counts for more in suggestions. */
  const isTopic = (x) => !!x && x.k === "topic";
  const TAGK = { topic: ["Topic", "Topics", "נושא", "נושאים"], method: ["Method", "Methods", "דרך", "דרכים"] };
  const kindOf = (id) => (isTopic(themeOf(id)) ? "topic" : "method");
  const dvTopics = (d) => dvThemes(d).filter((id) => isTopic(themeOf(id)));
  const dvMethods = (d) => dvThemes(d).filter((id) => !isTopic(themeOf(id)));
  const tagsSorted = (kind) => themesSorted().filter((x) => (kind === "topic") === isTopic(x));
  function themeFor(name, kind = "method") {
    name = (name || "").replace(/\s+/g, " ").trim(); if (!name) return null;
    let x = themes.find((y) => y.name.toLowerCase() === name.toLowerCase() && (kind === "topic") === isTopic(y));
    if (!x) { x = { id: "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, t: Date.now() }; if (kind === "topic") x.k = "topic"; themes.push(x); saveThemes(); }
    return x;
  }
  const themeOptions = (count, kind) => (kind ? tagsSorted(kind) : themesSorted()).map((x) => { const n = count ? count(x.id) : 0; return count && !n ? "" : `<option value="${x.id}">${esc(x.name)}${n ? ` (${n})` : ""}</option>`; }).join("");
  /* sefarim beyond Tanach a dvar Torah can be on (the owner, 13 Dec 2026: "allow making divrei Torah on sefarim with
     dropdowns to search and tags"): [id, English, Hebrew, group] — Mishnah and the Bavli by masechet, the Midrashim, the
     Rambam's books, the Shulchan Aruch and halacha, machshava, mussar, chassidus, kabbalah, tefillah; and any sefer you
     add yourself (store "sefarim": {id, he, en, t}). A dvar Torah's on.sf = [{id, at}] — at: where in it (דף ב., פרק
     ג …), as you write it. */
  const SF_GROUPS = [["m", "Mishnah", "משנה"], ["b", "Talmud", "תלמוד"], ["mid", "Midrash", "מדרש"], ["h", "Halacha", "הלכה"], ["ma", "Machshava", "מחשבה"], ["mu", "Mussar", "מוסר"], ["ch", "Chassidus", "חסידות"], ["k", "Kabbalah", "קבלה"], ["t", "Tefillah", "תפילה"], ["u", "Your sefarim", "הספרים שלך"]];
  const MASECHTOT = "berakhot:ברכות:mb|peah:פאה:m|demai:דמאי:m|kilayim:כלאים:m|sheviit:שביעית:m|terumot:תרומות:m|maasrot:מעשרות:m|maaser-sheni:מעשר שני:m|challah:חלה:m|orlah:ערלה:m|bikkurim:ביכורים:m|shabbat:שבת:mb|eruvin:עירובין:mb|pesachim:פסחים:mb|shekalim:שקלים:mb|yoma:יומא:mb|sukkah:סוכה:mb|beitzah:ביצה:mb|rosh-hashanah:ראש השנה:mb|taanit:תענית:mb|megillah:מגילה:mb|moed-katan:מועד קטן:mb|chagigah:חגיגה:mb|yevamot:יבמות:mb|ketubot:כתובות:mb|nedarim:נדרים:mb|nazir:נזיר:mb|sotah:סוטה:mb|gittin:גיטין:mb|kiddushin:קידושין:mb|bava-kamma:בבא קמא:mb|bava-metzia:בבא מציעא:mb|bava-batra:בבא בתרא:mb|sanhedrin:סנהדרין:mb|makkot:מכות:mb|shevuot:שבועות:mb|eduyot:עדיות:m|avodah-zarah:עבודה זרה:mb|avot:אבות:m|horayot:הוריות:mb|zevachim:זבחים:mb|menachot:מנחות:mb|chullin:חולין:mb|bekhorot:בכורות:mb|arakhin:ערכין:mb|temurah:תמורה:mb|keritot:כריתות:mb|meilah:מעילה:mb|tamid:תמיד:mb|middot:מידות:m|kinnim:קינים:m|kelim:כלים:m|oholot:אהלות:m|negaim:נגעים:m|parah:פרה:m|tahorot:טהרות:m|mikvaot:מקוואות:m|niddah:נדה:mb|makhshirin:מכשירין:m|zavim:זבים:m|tevul-yom:טבול יום:m|yadayim:ידים:m|uktzin:עוקצין:m";
  const enName = (k) => k.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  const SEFARIM = [
    ...MASECHTOT.split("|").flatMap((x) => { const [k, he, w] = x.split(":"), out = [];
      if (w.includes("m")) out.push(k === "avot" ? ["m-avot", "Pirkei Avot", "פרקי אבות", "m"] : [`m-${k}`, `Mishnah ${enName(k)}`, `משנה ${he}`, "m"]);
      if (w.includes("b")) out.push([`b-${k}`, `Gemara ${enName(k)}`, `גמרא ${he}`, "b"]);
      return out; }),
    ["yerushalmi", "Talmud Yerushalmi", "תלמוד ירושלמי", "b"], ["tosefta", "Tosefta", "תוספתא", "b"], ["ein-yaakov", "Ein Yaakov", "עין יעקב", "b"],
    ...[["bereshit", "בראשית"], ["shemot", "שמות"], ["vayikra", "ויקרא"], ["bamidbar", "במדבר"], ["devarim", "דברים"], ["shir-hashirim", "שיר השירים"], ["rut", "רות"], ["eichah", "איכה"], ["kohelet", "קהלת"], ["esther", "אסתר"]].map(([k, he]) => [`mr-${k}`, `${enName(k)} Rabbah`, `${he} רבה`, "mid"]),
    ["tanchuma", "Midrash Tanchuma", "מדרש תנחומא", "mid"], ["midrash-tehillim", "Midrash Tehillim", "מדרש תהלים", "mid"], ["midrash-mishlei", "Midrash Mishlei", "מדרש משלי", "mid"], ["mechilta", "Mechilta", "מכילתא", "mid"], ["sifra", "Sifra", "ספרא", "mid"], ["sifrei", "Sifrei", "ספרי", "mid"],
    ["pirkei-derabbi-eliezer", "Pirkei DeRabbi Eliezer", "פרקי דרבי אליעזר", "mid"], ["yalkut-shimoni", "Yalkut Shimoni", "ילקוט שמעוני", "mid"], ["tanna-devei-eliyahu", "Tanna Devei Eliyahu", "תנא דבי אליהו", "mid"], ["avot-derabbi-natan", "Avot DeRabbi Natan", "אבות דרבי נתן", "mid"], ["pesikta", "Pesikta DeRav Kahana", "פסיקתא דרב כהנא", "mid"], ["midrash-hagadol", "Midrash HaGadol", "מדרש הגדול", "mid"],
    ...[["madda", "Madda", "מדע"], ["ahavah", "Ahavah", "אהבה"], ["zemanim", "Zemanim", "זמנים"], ["nashim", "Nashim", "נשים"], ["kedushah", "Kedushah", "קדושה"], ["haflaah", "Haflaah", "הפלאה"], ["zeraim", "Zeraim", "זרעים"], ["avodah", "Avodah", "עבודה"], ["korbanot", "Korbanot", "קרבנות"], ["taharah", "Taharah", "טהרה"], ["nezikin", "Nezikin", "נזיקין"], ["kinyan", "Kinyan", "קנין"], ["mishpatim", "Mishpatim", "משפטים"], ["shoftim", "Shoftim", "שופטים"]].map(([k, en, he]) => [`rambam-${k}`, `Rambam — Sefer ${en}`, `רמב״ם — ספר ${he}`, "h"]),
    ["sa-oc", "Shulchan Aruch Orach Chaim", "שולחן ערוך אורח חיים", "h"], ["sa-yd", "Shulchan Aruch Yoreh Deah", "שולחן ערוך יורה דעה", "h"], ["sa-eh", "Shulchan Aruch Even HaEzer", "שולחן ערוך אבן העזר", "h"], ["sa-cm", "Shulchan Aruch Choshen Mishpat", "שולחן ערוך חושן משפט", "h"],
    ["tur", "Tur", "טור", "h"], ["mishnah-berurah", "Mishnah Berurah", "משנה ברורה", "h"], ["kitzur", "Kitzur Shulchan Aruch", "קיצור שולחן ערוך", "h"], ["aruch-hashulchan", "Aruch HaShulchan", "ערוך השולחן", "h"], ["sa-harav", "Shulchan Aruch HaRav", "שולחן ערוך הרב", "h"], ["chayei-adam", "Chayei Adam", "חיי אדם", "h"], ["chinuch", "Sefer HaChinuch", "ספר החינוך", "h"], ["sefer-hamitzvot", "Sefer HaMitzvot", "ספר המצוות", "h"],
    ["kuzari", "Kuzari", "כוזרי", "ma"], ["moreh", "Moreh Nevuchim", "מורה נבוכים", "ma"], ["shemonah-perakim", "Shemonah Perakim", "שמונה פרקים", "ma"], ["emunot-vedeot", "Emunot VeDeot", "אמונות ודעות", "ma"], ["ikkarim", "Sefer HaIkkarim", "ספר העיקרים", "ma"], ["derech-hashem", "Derech Hashem", "דרך ה׳", "ma"], ["daat-tevunot", "Daat Tevunot", "דעת תבונות", "ma"], ["nefesh-hachaim", "Nefesh HaChaim", "נפש החיים", "ma"],
    ["netivot-olam", "Maharal — Netivot Olam", "מהר״ל — נתיבות עולם", "ma"], ["gevurot-hashem", "Maharal — Gevurot Hashem", "מהר״ל — גבורות ה׳", "ma"], ["tiferet-yisrael", "Maharal — Tiferet Yisrael", "מהר״ל — תפארת ישראל", "ma"], ["netzach-yisrael", "Maharal — Netzach Yisrael", "מהר״ל — נצח ישראל", "ma"], ["derech-chaim", "Maharal — Derech Chaim", "מהר״ל — דרך חיים", "ma"], ["ner-mitzvah", "Maharal — Ner Mitzvah", "מהר״ל — נר מצוה", "ma"], ["pachad-yitzchak", "Pachad Yitzchak", "פחד יצחק", "ma"], ["michtav-meeliyahu", "Michtav MeEliyahu", "מכתב מאליהו", "ma"], ["orot", "Orot", "אורות", "ma"], ["horeb", "Horeb", "חורב", "ma"],
    ["mesillat-yesharim", "Mesillat Yesharim", "מסילת ישרים", "mu"], ["chovot-halevavot", "Chovot HaLevavot", "חובות הלבבות", "mu"], ["orchot-tzaddikim", "Orchot Tzaddikim", "אורחות צדיקים", "mu"], ["shaarei-teshuvah", "Shaarei Teshuvah", "שערי תשובה", "mu"], ["tomer-devorah", "Tomer Devorah", "תומר דבורה", "mu"], ["iggeret-haramban", "Iggeret HaRamban", "אגרת הרמב״ן", "mu"], ["cheshbon-hanefesh", "Cheshbon HaNefesh", "חשבון הנפש", "mu"], ["alei-shur", "Alei Shur", "עלי שור", "mu"], ["sichot-mussar", "Sichot Mussar", "שיחות מוסר", "mu"], ["chafetz-chaim", "Chafetz Chaim", "חפץ חיים", "mu"], ["shemirat-halashon", "Shemirat HaLashon", "שמירת הלשון", "mu"], ["ahavat-chesed", "Ahavat Chesed", "אהבת חסד", "mu"],
    ["tanya", "Tanya", "תניא", "ch"], ["likutei-moharan", "Likutei Moharan", "ליקוטי מוהר״ן", "ch"], ["sfat-emet", "Sfat Emet", "שפת אמת", "ch"], ["kedushat-levi", "Kedushat Levi", "קדושת לוי", "ch"], ["noam-elimelech", "Noam Elimelech", "נועם אלימלך", "ch"], ["meor-einayim", "Meor Einayim", "מאור עינים", "ch"], ["degel", "Degel Machaneh Ephraim", "דגל מחנה אפרים", "ch"], ["toldot-yaakov-yosef", "Toldot Yaakov Yosef", "תולדות יעקב יוסף", "ch"], ["mei-hashiloach", "Mei HaShiloach", "מי השילוח", "ch"], ["shem-mishmuel", "Shem MiShmuel", "שם משמואל", "ch"], ["netivot-shalom", "Netivot Shalom", "נתיבות שלום", "ch"], ["likutei-torah", "Likutei Torah", "ליקוטי תורה", "ch"], ["torah-ohr", "Torah Ohr", "תורה אור", "ch"], ["bnei-yissaschar", "Bnei Yissaschar", "בני יששכר", "ch"], ["maggid-devarav", "Maggid Devarav LeYaakov", "מגיד דבריו ליעקב", "ch"], ["chiddushei-harim", "Chiddushei HaRim", "חידושי הרי״ם", "ch"],
    ["zohar", "Zohar", "זוהר", "k"], ["sefer-yetzirah", "Sefer Yetzirah", "ספר יצירה", "k"], ["etz-chaim", "Etz Chaim", "עץ חיים", "k"], ["shaarei-orah", "Shaarei Orah", "שערי אורה", "k"], ["pardes-rimonim", "Pardes Rimonim", "פרדס רימונים", "k"], ["shelah", "Shelah HaKadosh", "של״ה הקדוש", "k"],
    ["siddur", "Siddur", "סידור", "t"], ["haggadah", "Haggadah", "הגדה של פסח", "t"], ["machzor", "Machzor", "מחזור", "t"], ["selichot", "Selichot", "סליחות", "t"], ["kinot", "Kinot", "קינות", "t"], ["birkat-hamazon", "Birkat HaMazon", "ברכת המזון", "t"], ["zemirot", "Zemirot", "זמירות", "t"],
  ];
  let mySf = store.get("sefarim", []);
  const saveMySf = () => store.set("sefarim", mySf);
  const sfOf = (id) => { const x = SEFARIM.find((y) => y[0] === id); if (x) return { id, en: x[1], he: x[2], g: x[3] }; const u = mySf.find((y) => y.id === id); return u ? { id, en: u.en || u.he, he: u.he || u.en, g: "u", au: u.au || "" } : null; };
  const sfAll = () => SEFARIM.map(([id, en, he, g]) => ({ id, en, he, g })).concat(mySf.map((u) => ({ id: u.id, en: u.en || u.he, he: u.he || u.en, g: "u", au: u.au || "" })));
  const dvSf = (d) => ((d.on || {}).sf || []).map((x) => (typeof x === "string" ? { id: x } : x)).filter((x) => x && sfOf(x.id));
  const sfLabel = (x) => { const f = sfOf(x.id); return f ? [f.en + (x.at ? ` ${x.at}` : "") + (f.au ? ` — ${f.au}` : ""), f.he + (x.at ? ` ${x.at}` : "") + (f.au ? ` — ${f.au}` : "")] : ["", ""]; };
  // a sefer you add yourself: its name as you typed it (Hebrew or English) — the same name again is the same sefer
  function sfFor(name) {
    name = (name || "").replace(/\s+/g, " ").trim(); if (!name) return null;
    const he = HE_CHAR.test(name), key = sfKey(name);
    const have = sfAll().find((f) => sfKey(f.he) === key || sfKey(f.en) === key); if (have) return have.id;
    const id = "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    mySf.push({ id, he: he ? name : "", en: he ? "" : name, t: Date.now() }); saveMySf();
    return id;
  }
  // matching what you type: Hebrew without nikkud, geresh or gershayim; English as spelt either way (Berachos / Berakhot)
  const sfKey = (t) => HE_CHAR.test(t || "") ? heNorm(t || "").replace(/["'״׳־—\-]/g, " ").replace(/\s+/g, " ").trim()
    : (t || "").toLowerCase().replace(/[’'`ʼ.\-—]/g, " ").replace(/kh/g, "ch").replace(/([a-z])\1/g, "$1").replace(/(\w)(os|ot)\b/g, "$1ot").replace(/\b(gemara|talmud|mishnah?|bavli|masechet|maseches|tractate|rabbah?|midrash|sefer|the)\b/g, " ").replace(/\s+/g, " ").trim();
  /* the sefarim that fit what you typed, best first; "ברכות ב." / "Berachos 2a" — a sefer's name and then where in it */
  function sfSearch(q, lim = 40) {
    q = (q || "").replace(/\s+/g, " ").trim(); const all = sfAll();
    if (!q) return all.slice(0, lim).map((f) => ({ f, at: "" }));
    const kq = sfKey(q), out = [];
    for (const f of all) {
      let best = 0, at = "";
      for (const nm of [f.he, f.en]) {
        const kn = sfKey(nm); if (!kn) continue;
        const ws0 = kn.split(" ");
        // the name, and the name without its first words (Avot for Pirkei Avot, ברכות for גמרא ברכות, מדע for רמב״ם — ספר מדע)
        for (let j = 0; j < ws0.length; j++) {
          const k0 = ws0.slice(j).join(" "), cut = j ? 0.2 : 0;
          if (k0.length < 2) continue;
          if (k0 === kq) best = Math.max(best, 5 - cut);
          else if (kq.startsWith(k0 + " ")) {
            const ws = q.split(" ");                                   // (the words you typed after the name: where in it)
            let i = 1; while (i < ws.length && sfKey(ws.slice(0, i).join(" ")) !== k0) i++;
            const rest = ws.slice(i).join(" ");
            // (a daf — ב. / 2a — is the Gemara's; a perek and mishnah — 1:2 / א, ב — the Mishnah's)
            const tilt = f.g === "b" && /[.:]$|^\d+[ab]$/i.test(rest) ? 0.5 : f.g === "m" && /^\d+:\d+$|^[א-ת]{1,3},?\s*[א-ת]{1,3}$/.test(rest) && !/[.:]$/.test(rest) ? 0.5 : 0;
            if (best < 4 + tilt - cut) { best = 4 + tilt - cut; at = rest; }
          }
          else if (k0.startsWith(kq)) best = Math.max(best, 3 - cut);
          else if (!j && kq.length > 1 && kn.includes(kq)) best = Math.max(best, 1);
        }
        // (every word you typed starts a word of the name: רמב"ם מדע, shulchan aruch orach)
        const qw = kq.split(" ").filter((w) => w.length > 1);
        if (qw.length > 1 && qw.every((w) => ws0.some((x) => x.startsWith(w)))) best = Math.max(best, 2.5);
      }
      if (best) out.push({ f, at, best });
    }
    return out.sort((a, b) => b.best - a.best).slice(0, lim);
  }
  // the select of the sefarim in use (by group, counted) — the filter's dropdown
  const sfOptions = (count) => SF_GROUPS.map(([g, en, he]) => { const o = sfAll().filter((f) => f.g === g).map((f) => { const n = count ? count(f.id) : 0; return count && !n ? "" : `<option value="${f.id}">${esc(f.he)}${n ? ` (${n})` : ""}</option>`; }).join(""); return o ? `<optgroup label="${esc(he)}">${o}</optgroup>` : ""; }).join("");
  const dvChag = (d) => ((d.on || {}).chag || []);
  const dvMef = (d) => ((d.on || {}).mef || []);
  const dvPtags = (on) => (on && (on.ps || (on.p ? [on.p] : []))) || [];
  /* a sefer of Nach or the Sefarim Chitzonim as a tag, where there is no parsha to tag (the owner, 13 Dec 2026:
     "when you can't tag a parsha because it's in Nach … or on sefarim chitzonim, ensure you can tag the sefer, eg
     Yehoshua, Makabim I"): on.bk = [slugs]; the On sefer counts too when it is one of these */
  const nonTorah = (sl) => !!(sl && INDEX.books[sl] && book(sl).section !== "torah");
  const dvBks = (on) => { on = on || {}; const l = (on.bk || []).filter(nonTorah); if (nonTorah(on.s) && !l.includes(on.s)) l.unshift(on.s); return l; };
  function onSefer(on) { on = on || {}; const p = dvPtags(on).map(ptagP).find(Boolean); return on.s || (p ? p.range[0] : "") || ((on.bk || []).find(nonTorah) || ""); }
  // (in what's exported: "You" as your name)
  function dvTitleOut(d) {
    if (d.title && d.title.trim()) return d.title.trim();
    const r = rabbisOut(d); if (r.length) return r.join(" · ");
    return dvTitle(Object.assign({}, d, { rabbis: [], rabbi: null }));
  }
  /* a dvar Torah's title: its own, else its Rabbis, else its parshiot (one with none of these isn't saved) */
  function dvTitle(d) {
    if (d.title && d.title.trim()) return d.title.trim();
    const r = dvRabbisOf(d); if (r.length) return r.join(" · ");
    const ps = dvPtags(d.on).map((t) => ptagLabel(t)[0]).filter(Boolean); if (ps.length) return ps.join(" · ");
    const bk = dvBks(d.on); if (bk.length) return bk.map((b) => book(b).en).join(" · ");
    const sf = dvSf(d).map((x) => sfLabel(x)[0]).filter(Boolean); if (sf.length) return sf.join(" · ");
    const s = onSefer(d.on); if (s) return book(s).en;
    // (nothing else: its first words)
    const w = String(d.text || "").replace(/[\u2066-\u2069]/g, "").trim().split(/\s+/).filter(Boolean);
    if (w.length) return w.slice(0, 7).join(" ") + (w.length > 7 ? "…" : "");
    return "Dvar Torah";
  }
  function onLabel(on) {
    on = on || {}; const en = [], he = [];
    const tags = dvPtags(on), s = onSefer(on);
    for (const t of tags) { const [le, lh] = ptagLabel(t); if (le) { en.push(le); he.push(lh); } }
    if (s && (!tags.length || on.c)) {
      const b = book(s);
      if (on.c && on.v) { en.push(refEn(s, on.c, on.v)); he.push(refHe(s, on.c, on.v)); }
      else if (on.c) { en.push(`${b.en} ${on.c}`); he.push(`${b.he} ${plainGem(on.c)}`); }
      else { en.push(b.en); he.push(b.he); }
    }
    for (const b of dvBks(on)) if (b !== s) { en.push(book(b).en); he.push(book(b).he); }
    for (const id of on.chag || []) { const x = chagOf(id); if (x) { en.push(x[1]); he.push(x[2]); } }
    for (const x of dvSf({ on })) { const [le, lh] = sfLabel(x); en.push(le); he.push(lh); }   // (a sefer of yours named once is named so in both)
    return [en.join(" · "), he.join(" · ")];
  }
  // (a filter can hold several of one kind — two parshiot, three topics — "a|b": any of them; the owner, 16–17 Dec 2026)
  const fAny = (val, f) => String(val).split("|").filter(Boolean).some(f);
  function onMatches(d, F) {
    const on = d.on || {}, s = onSefer(on);
    if (F.sec === "sf") { if (!dvSf(d).length) return false; }
    else if (F.sec && !(s && book(s).section === F.sec) && !dvBks(on).some((b) => book(b).section === F.sec)) return false;
    if (F.sf && !fAny(F.sf, (id) => dvSf(d).some((x) => x.id === id))) return false;
    if (F.sefer && !fAny(F.sefer, (b) => s === b || dvBks(on).includes(b))) return false;
    if (F.parsha) {
      const tags = dvPtags(on);
      const one = (pt) => { if (tags.length) return tags.includes(pt); if (ptagH(pt)) return false; const p = parshaById(pt); return !!(p && s === p.range[0] && on.c && parshiotAt(s, on.c, on.v || 1).includes(p)); };
      if (!fAny(F.parsha, one)) return false;
    }
    const c = numOf(F.c), v = numOf(F.v);
    if (c && on.c !== c) return false;
    if (v && on.v !== v) return false;
    if (F.rabbi && !fAny(F.rabbi, (r) => dvRabbisOf(d).includes(r))) return false;
    if (F.th && !fAny(F.th, (t) => (on.th || []).includes(t))) return false;
    if (F.tp && !fAny(F.tp, (t) => (on.th || []).includes(t))) return false;
    if (F.chag && !fAny(F.chag, (x) => (on.chag || []).includes(x))) return false;
    if (F.mef && !fAny(F.mef, (x) => (on.mef || []).includes(x))) return false;
    if (F.intro && !on.intro) return false;
    return true;
  }
  // (dropdowns are in Hebrew where there is Hebrew — the owner, 11 Dec 2026: "if there's a choice between Hebrew and
  // English in dropdowns do the hebrew")
  const chagOptions = (count) => CHAG_GROUPS.map(([g, en, he]) => `<optgroup label="${esc(he)}">` + CHAGIM.filter((x) => x[3] === g).map(([id, e, h]) => { const n = count ? count(id) : 0; return `<option value="${id}">${esc(h)}${n ? ` (${n})` : ""}</option>`; }).join("") + `</optgroup>`).join("");
  const mefOptions = (count) => mefList().map(([id, e, h]) => { const n = count ? count(id) : 0; return `<option value="${id}">${esc(h)}${n ? ` (${n})` : ""}</option>`; }).join("");
  /* <select> options for every sefer (by section) and every parsha (by chumash); counts beside those in use */
  function seferOptions(count) {
    return INDEX.sections.map((sec) => `<optgroup label="${esc(sec.he)}">` +
      ORDER.filter((s) => book(s).section === sec.id).map((s) => { const n = count ? count(s) : 0; return `<option value="${s}">${esc(book(s).he)}${n ? ` (${n})` : ""}</option>`; }).join("") + `</optgroup>`).join("");
  }
  function parshaOptions(count, only, haft) {
    const bySefer = new Map(); for (const p of INDEX.parshiot) { if (only && p.range[0] !== only) continue; const l = bySefer.get(p.range[0]) || []; l.push(p); bySefer.set(p.range[0], l); }
    const opt = (v, t) => { const n = count ? count(v) : 0; return `<option value="${v}">${esc(t)}${n ? ` (${n})` : ""}</option>`; };
    return [...bySefer.entries()].map(([s, ps]) => `<optgroup label="${esc(book(s).he)}">` +
      ps.map((p) => opt(p.id, p.he) + (haft ? opt(p.id + ":h", `הפטרת ${p.he}`) : "")).join("") + `</optgroup>`).join("");
  }
  /* every source key → the divrei Torah that quote it ("p:s:c:v" for a pasuk, "c:cid:s:c:v:i" for a comment) */
  function dtIndex() {
    if (DT_INDEX) return DT_INDEX;
    DT_INDEX = new Map();
    const put = (k, d) => { const l = DT_INDEX.get(k) || []; if (!l.includes(d.id)) l.push(d.id); DT_INDEX.set(k, l); };
    for (const d of divrei) {
      for (const x of d.src || []) {
        const keys = x.k === "c" ? [`c:${x.cid}:${x.s}:${x.c}:${x.v}:${x.i}`, `p:${x.s}:${x.c}:${x.v}`] : x.v ? [`p:${x.s}:${x.c}:${x.v}`] : [];
        for (const [s2, c2, v2] of x.more || []) keys.push(`p:${s2}:${c2}:${v2}`);
        for (const k of keys) put(k, d);
      }
      const on = d.on || {}; if (on.s && on.c && on.v) put(`p:${on.s}:${on.c}:${on.v}`, d);   // the pasuk it is on
    }
    return DT_INDEX;
  }
  /* finding what a dvar Torah quotes — done by itself as it is pasted or typed:
       • references — בראשית א, ב · (שמות כ:ב) · Bereshit 1:2 · Genesis 1:2 · Gen. 1:2 · Shemot 20 …
       • the words of a pasuk quoted in Hebrew, matched against every pasuk of Tanach (data/search/he.json), and linked
         whole: out to its quotation marks, on through the pasuk's next words (with or without ו/י, a prefix letter),
         its "וגו'", and the reference written beside it
       • a meforash only where his own words are quoted — words of a comment after its dibbur hamatchil that aren't
         the pasuk's (a dibbur hamatchil alone is the pasuk); his name just before them is part of the link
       • "Rashi says", "the pasuk says", "כתב הרמב"ן" … with nothing to link to are returned as mentions, for the person
         to link by hand (as they can any words they select). Links made by hand (m: 1) are kept as they are. */
  const MEF_NAMES = [
    ["rashi", /רש["״]?י|\bRashi\b/g], ["ramban", /(?:ה)?רמב["״]?ן|\bRamban\b|Nachmanides/g], ["rashbam", /(?:ה)?רשב["״]?ם|\bRashbam\b/g], ["ibnezra", /(?:ה)?אבן עזרא|ראב["״]?ע|\bIbn Ezra\b/g],
    ["bachya", /רבינו בחיי|רבנו בחיי|\bBachya\b|\bBechaye\b/g], ["sforno", /(?:ה)?ספורנו|\bSe?[fp]orno\b/g], ["kliyakar", /(?:ה)?כלי יקר|\bK[e]?li Yakar\b/g],
    ["orhachaim", /(?:ה)?אור החיים|\bO[h]?r Ha[Cc]ha[iy]+m\b/g], ["beishalevi", /(?:ה)?בית הלוי|\bBei[ts] HaLevi\b/g],
    ["malbim", /(?:ה)?מלבי["״]?ם|\bMalbim\b/g], ["guraryeh", /(?:ה)?גור אריה|(?:ה)?מהר["״]?ל|\bGur Aryeh\b|\bMaharal\b/g],
    ["chizkuni", /(?:ה)?חזקוני|\bChizkuni\b|\bHizkuni\b/g], ["baalhaturim", /(?:ה)?בעל הטורים|\bBa'?al Ha[Tt]urim\b/g],
    ["radak", /(?:ה)?רד["״]?ק|\bRadak\b|\bKimchi\b/g], ["ralbag", /(?:ה)?רלב["״]?ג|\bRalbag\b|\bGersonides\b/g],
    ["abarbanel", /(?:ה)?(?:אברבנאל|אברבנל)|\bAbarbanel\b|\bAbravanel\b|\bAbrabanel\b/g],
    ["midrash", /(?:ב|ה|וה|כ)?מדרש(?: רבה| תהלים| תהילים| משלי| שמואל)?|(?:בראשית|שמות|ויקרא|במדבר|דברים|שיר השירים|רות|איכה|קהלת|אסתר) רבה|(?<![א-ת])(?:ב["״]ר|שמו["״]ר|ויק["״]ר|במ["״]ר|דב["״]ר|שהש["״]ר|איכ["״]ר|קה["״]ר|אס["״]ר)(?![א-ת])|\b(?:the\s+)?Midrash(?:\s+(?:Rabbah|Tehillim|Mishlei|Shmuel))?\b|\b(?:Bereshit|Bereishit|Breishit|Genesis|Shemot|Exodus|Vayikra|Leviticus|Bamidbar|Numbers|Devarim|Deuteronomy|Shir HaShirim|Song of Songs|Ruth|Rut|Eichah|Eikhah|Lamentations|Kohelet|Ecclesiastes|Esther) Rabb?ah\b/g],
  ];
  const PASUK_SAYS = /(?:ה)?(?:פסוק|כתוב|נביא|תורה)\s+(?:אומר|אומרת|כותב|כותבת|מספר|מספרת)|כתוב בתורה|שנאמר|דכתיב|כדכתיב|כמו שכתוב|כמ["״]ש|\b(?:the\s+)?(?:pasuk|passuk|possuk|posuk|verse|navi|prophet|torah|chumash)\s+(?:says|states|writes|tells us|teaches|describes|relates)\b|\bas (?:it|the verse) (?:says|states|is written|is stated)\b/gi;
  function heTokens(text) {
    const out = []; const re = /[א-ת][א-ת\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4-\u05C7"'״׳]*/g; let m;   // maqaf, paseq, sof pasuk end a word
    while ((m = re.exec(text))) {
      let w = m[0].replace(RE_TAAMIM, "").replace(RE_NIKKUD, "");
      const godName = /^[הד]['׳]$/.test(w);
      w = w.replace(/["'״׳]/g, "");
      if (godName || w === "יקוק" || w === "יהוה" || w === "ה") w = "יהוה";
      else if (/^(אלקים|אלוקים|אלוהים)$/.test(w)) w = "אלהים";
      // a quotation mark closing a quote is not part of the word (gershayim always stand before a word's last letter)
      out.push({ w, a: m.index, b: m.index + m[0].length - (/["״]$/.test(m[0]) ? 1 : 0) });
    }
    return out;
  }
  const SKEL = (w) => w.replace(/[וי]/g, "");
  const PFX = /^[והבלמכש]/;
  const sameWord = (a, b) => a === b || SKEL(a) === SKEL(b) || (a.length > 2 && PFX.test(a) && SKEL(a.slice(1)) === SKEL(b)) || (b.length > 2 && PFX.test(b) && SKEL(a) === SKEL(b.slice(1)));
  const ETC = new Set(["וגו", "וגומר", "וכו", "וכולי", "וגומ"]);
  /* a quotation is linked whole: if quotation marks are just around what was found, out to them */
  function toQuoteMarks(text, a, b) {
    const OPEN = /["“„״‘]/, CLOSE = /["”״’]/;
    let i = a - 1; while (i >= 0 && a - i <= 40 && text[i] !== "\n") {
      const ch = text[i];
      if (CLOSE.test(ch) && !OPEN.test(ch)) break;
      if (OPEN.test(ch) && (i === 0 || /[\s(\[:,–—-]/.test(text[i - 1]))) break;
      i--;
    }
    if (i < 0 || a - i > 40 || text[i] === "\n" || !(OPEN.test(text[i]) && (i === 0 || /[\s(\[:,–—-]/.test(text[i - 1])))) return [a, b];
    let j = CLOSE.test(text[b - 1] || "") ? b - 1 : b; while (j < text.length && j - b <= 120 && text[j] !== "\n") {
      if (CLOSE.test(text[j]) && (j + 1 >= text.length || !/[א-תA-Za-z]/.test(text[j + 1]))) return [i, j + 1];
      j++;
    }
    return [a, b];
  }
  /* every pasuk's words without ו/י (plene and defective spellings alike), made once */
  let HE_SK = null, HE_SKP = null;
  const BODY_TOK = new WeakMap();
  const skelCh = (vs) => vs.map((t) => (t ? t.split(" ").map(SKEL) : []));
  const heSkel = (HE) => {
    if (HE_SK) return HE_SK;
    const o = HE_SKP || {};
    for (const [s, chs] of Object.entries(HE)) { const b = o[s] || (o[s] = []); for (let i = 0; i < chs.length; i++) if (!b[i]) b[i] = skelCh(chs[i]); }
    return (HE_SK = o);
  };
  /* …made a little at a time while the editor sits open, so the first look for sources doesn't hold the page up (the owner,
     13 Dec 2026: "the edit page is very laggy") */
  let skelWarm = null;
  const warmSkel = () => skelWarm || (skelWarm = (async () => {
    const HE = await fetchJSON("data/search/he.json").catch(() => null); if (!HE || HE_SK) return;
    const o = HE_SKP || (HE_SKP = {});
    let t = performance.now();
    for (const [s, chs] of Object.entries(HE)) {
      const b = o[s] || (o[s] = []);
      for (let i = 0; i < chs.length; i++) {
        if (HE_SK) return;
        if (!b[i]) b[i] = skelCh(chs[i]);
        if (performance.now() - t > 10) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); }
      }
    }
    if (!HE_SK) HE_SK = o;
  })());
  /* names in a dvar Torah's English (Ashkenazi and Sephardi spellings) → the sefer */
  const EN_SEFER = {
    bereishis: "genesis", bereshis: "genesis", breishis: "genesis", breishit: "genesis", bereishit: "genesis", bereshit: "genesis", beraishis: "genesis", braishis: "genesis",
    shemos: "exodus", shemot: "exodus", shmos: "exodus", shmot: "exodus", vayikra: "leviticus", vayikrah: "leviticus", bamidbar: "numbers", bemidbar: "numbers", bamidbor: "numbers",
    devarim: "deuteronomy", devorim: "deuteronomy", dvarim: "deuteronomy", yehoshua: "joshua", shoftim: "judges", shofetim: "judges",
    shmuel: "samuel", shemuel: "samuel", melachim: "kings", melochim: "kings", yeshayahu: "isaiah", yeshaya: "isaiah", yeshayah: "isaiah", yishayahu: "isaiah",
    yirmiyahu: "jeremiah", yirmeyahu: "jeremiah", yirmiya: "jeremiah", yirmiyah: "jeremiah", yechezkel: "ezekiel", yechezkiel: "ezekiel",
    hoshea: "hosea", yoel: "joel", ovadiah: "obadiah", ovadia: "obadiah", ovadyah: "obadiah", yonah: "jonah", yona: "jonah", michah: "micah", micha: "micah",
    nachum: "nahum", chavakuk: "habakkuk", tzefaniah: "zephaniah", tzefanyah: "zephaniah", tzephaniah: "zephaniah", chaggai: "haggai", chagai: "haggai",
    zecharyah: "zechariah", zecharia: "zechariah", tehillim: "psalms", tehilim: "psalms", mishlei: "proverbs", mishley: "proverbs", iyov: "job", iyyov: "job",
    shirhashirim: "song-of-songs", rus: "ruth", rut: "ruth", eichah: "lamentations", eicha: "lamentations", koheles: "ecclesiastes", kohelet: "ecclesiastes", koheleth: "ecclesiastes",
    nechemiah: "nehemiah", nechemyah: "nehemiah", nechemia: "nehemiah", divreihayamim: "chronicles",
  };
  const EN_NUM = { i: "i", "1": "i", first: "i", aleph: "i", alef: "i", ii: "ii", "2": "ii", second: "ii", beis: "ii", bet: "ii", bais: "ii", beth: "ii" };
  function enSefer(pre, name, post) {
    const k = name.toLowerCase().replace(/[^a-z]/g, ""), base = EN_SEFER[k]; if (!base) return null;
    const numbered = base === "samuel" || base === "kings" || base === "chronicles", n = EN_NUM[(pre || post || "").toLowerCase()];
    if (numbered) return n ? `${n}-${base}` : null;
    return (pre || post) ? null : base;
  }
  /* an English quotation of a pasuk is compared with the site's English in these forms (names either way) */
  const EN_SAME = { god: "g", gd: "g", lord: "g", hashem: "g", elokim: "g", elohim: "g", jacob: "yaakov", yaakov: "yaakov", isaac: "yitzchak", yitzchak: "yitzchak", yitzchok: "yitzchak",
    abraham: "avraham", avraham: "avraham", moses: "moshe", moshe: "moshe", aaron: "aharon", aharon: "aharon", joseph: "yosef", yosef: "yosef", egypt: "mitzrayim", mitzrayim: "mitzrayim",
    israel: "yisrael", yisrael: "yisrael", yisroel: "yisrael", pharaoh: "paroh", paroh: "paroh", esau: "esav", esav: "esav", laban: "lavan", lavan: "lavan", rebecca: "rivkah", rivkah: "rivkah",
    rachel: "rachel", leah: "leah", sarah: "sarah", judah: "yehudah", yehudah: "yehudah", noah: "noach", noach: "noach", eve: "chavah", chavah: "chavah", canaan: "kenaan", kenaan: "kenaan" };
  const enQWords = (t) => t.toLowerCase().replace(/<[^>]+>/g, " ").replace(/g-d/g, "gd").replace(/[’']/g, "").replace(/[^a-z]+/g, " ").trim().split(" ").filter(Boolean).map((w) => EN_SAME[w] || w);
  async function findSources(text0, opt = {}) {
    // read with direction marks and soft hyphens as spaces and a maqaf as a dash (the same length: offsets hold)
    const text = text0.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\u00ad\u00a0]/g, " ").replace(/[\u05be\u2010\u2011]/g, "-");
    const keep = opt.keep || [], rejected = opt.rejected || new Set();
    const found = [];                                  // {k: "p"|"c", s, c, v, cid, i, a, b}
    const qspans = [];                                 // a pasuk's words quoted beside its linked reference: red, not linked
    const HE = await fetchJSON("data/search/he.json").catch(() => null);
    const HS = HE ? heSkel(HE) : null;
    const pasukWords = (s, c, v) => (HE && HE[s] && HE[s][c - 1] && HE[s][c - 1][v - 1]) || "";
    const pasukSk = (s, c, v) => (HS && HS[s] && HS[s][c - 1] && HS[s][c - 1][v - 1]) || [];
    // what the dvar Torah is on (the editor's sefer and parshiot) helps where the text leaves it open
    const ctxS = opt.s || null, ctxP = (opt.ps || []).map((t) => parshaById(String(t).split(":")[0])).filter(Boolean);
    const inCtx = (s, c, v) => ctxP.some((p) => { const [ps, c1, v1, c2, v2] = p.range; return ps === s && (c > c1 || (c === c1 && v >= v1)) && (c < c2 || (c === c2 && v <= v2)); });
    // 1. references
    const bookPat = [];
    for (const [s, b] of Object.entries(INDEX.books)) { bookPat.push([b.he.replace(/["״׳']/g, ""), s]); }
    for (const [a, s] of Object.entries(HE_ALIASES)) bookPat.push([a, s]);
    bookPat.sort((x, y) => y[0].length - x[0].length);
    const G = `[א-ת]{1,3}["'״׳]?[א-ת]?`;
    const heRef = new RegExp(`(${bookPat.map((x) => x[0].replace(/ /g, "\\s+")).join("|")})\\s*,?\\s*(?:פרק\\s*)?(${G})(?:\\s*[,:\\s]\\s*(?:פסוק\\s*)?(${G}))?(?![א-ת])`, "g");
    let m;
    while ((m = heRef.exec(text))) {
      const name = m[1].replace(/\s+/g, " "), s = (bookPat.find((x) => x[0] === name) || [])[1]; if (!s) continue;
      const c = parseGematria(m[2]), v = m[3] ? parseGematria(m[3]) : null;
      if (!(c >= 1 && c <= book(s).verses.length)) continue;
      if (v && !(v >= 1 && v <= book(s).verses[c - 1])) continue;
      found.push({ k: "p", s, c, v: v || null, a: m.index, b: m.index + m[0].length, ref: true });
    }
    const enRef = /\b(?:(I{1,2}|1|2|First|Second)\s+)?([A-Z][a-z]+(?:\s(?:[Hh]a[Ss]hirim|of\sSongs|[Hh]a[Yy]amim))?)\.?(?:\s+(I{1,2}|Aleph|Alef|Beis|Bet|Bais|Beth)\b)?\.?\s+(\d{1,3})(?:\s*[:.,]\s*(\d{1,3}))?/g;
    while ((m = enRef.exec(text))) {
      let s = enSefer(m[1], m[2], m[3]);
      if (!s && !m[3]) {
        const q = ((m[1] ? m[1] + " " : "") + m[2]).trim();
        const k = q.toLowerCase().replace(/[^a-z0-9]/g, ""), n = normEnBook(q);
        s = findBooks(q).filter((x) => ABBR[n] === x || (k.length >= 4 && (bookKeys(x).some((f) => f.startsWith(k)) || x.startsWith(n))))[0];
      }
      if (!s || !INDEX.books[s]) continue;
      const c = +m[4], v = m[5] ? +m[5] : null;
      if (!(c >= 1 && c <= book(s).verses.length)) continue;
      if (v && !(v >= 1 && v <= book(s).verses[c - 1])) continue;
      found.push({ k: "p", s, c, v, a: m.index, b: m.index + m[0].length, ref: true });
    }
    // references that lean on the one before: (שם) · (שם, ה) · (שם ג, ה) · (לב, כה) · (32:25) · (v. 25) · (פסוק כה)
    {
      const bare = [];
      const G1 = `((?!פסוק|פרק)[א-ת]{1,3}["'״׳]?[א-ת]?)`;
      const pats = [
        [new RegExp(`\\(\\s*שם\\s*(?:,?\\s*(?:(?:פרק\\s*)?${G1}(?:\\s*[,:]\\s*|\\s+))?(?:פסוק\\s*)?${G1})?\\s*\\)`, "g"), (m) => (m[1] && m[2] ? { c: parseGematria(m[1]), v: parseGematria(m[2]), need: "s" } : m[2] ? { v: parseGematria(m[2]), need: "sc" } : { need: "scv" })],
        [new RegExp(`\\(\\s*(?:פרק\\s*)?${G1}\\s*[,:]\\s*(?:פסוק\\s*)?${G1}\\s*\\)`, "g"), (m) => ({ c: parseGematria(m[1]), v: parseGematria(m[2]), need: "s" })],
        [new RegExp(`\\(\\s*פסוק\\s*${G1}\\s*\\)`, "g"), (m) => ({ v: parseGematria(m[1]), need: "sc" })],
        [/\((?:(?:ch(?:apter)?|perek)\.?\s*)?(\d{1,3})\s*:\s*(\d{1,3})\)/gi, (m) => ({ c: +m[1], v: +m[2], need: "s" })],
        [/\((?:v(?:erse|s)?\.?|pasuk|passuk|possuk)\s*(\d{1,3})\)/gi, (m) => ({ v: +m[1], need: "sc" })],
      ];
      for (const [re, f] of pats) { re.lastIndex = 0; while ((m = re.exec(text))) { if (found.some((x) => m.index < x.b && x.a < m.index + m[0].length)) continue; bare.push(Object.assign(f(m), { a: m.index, b: m.index + m[0].length })); } }
      bare.sort((x, y) => x.a - y.a);
      for (const r of bare) {
        const prev = found.filter((x) => x.b <= r.a).sort((x, y) => y.b - x.b)[0];
        let s = prev ? prev.s : ctxS, c = r.c, v = r.v;
        if (!s) continue;
        if (r.need === "sc" || r.need === "scv") { if (!prev) continue; c = prev.c; }
        if (r.need === "scv") v = prev.v;
        if (!(c >= 1 && c <= book(s).verses.length) || (v && !(v >= 1 && v <= book(s).verses[c - 1]))) continue;
        found.push({ k: "p", s, c, v: v || null, a: r.a, b: r.b, ref: true });
      }
      found.sort((x, y) => x.a - y.a);
    }
    // a reference in brackets is linked as the whole bracket — "(בראשית א, ג)", "(בראשית כה, ב-ג)", "(שמות כ, ב; כא, ה)",
    // "(עיין בראשית …)", "(Genesis 25:2-3)": a range's pesukim, and further references inside it, are noted with it (more)
    {
      const G2 = `[א-ת]{1,3}["'״׳]?[א-ת]?|\\d{1,3}`, num = (x) => (/^\d+$/.test(x) ? +x : parseGematria(x));
      for (const f of found) {
        if (!f.ref || f.br) continue;
        const open = text.lastIndexOf("(", f.a), close = text.indexOf(")", f.b);
        if (open < 0 || close < 0 || f.a - open > 16 || /[()\n]/.test(text.slice(open + 1, f.a)) || close - f.b > 60 || /[(\n]/.test(text.slice(f.b, close))) continue;
        const rest = text.slice(f.b, close), more = [];
        const addV = (s, c, v) => { if (s && c >= 1 && c <= book(s).verses.length && v >= 1 && v <= book(s).verses[c - 1] && more.length < 40) more.push([s, c, v]); };
        let m2 = new RegExp(`^\\s*(?:[-–—]|עד)\\s*(${G2})(?:\\s*[,:]\\s*(${G2}))?`).exec(rest);
        if (m2 && f.v) {
          const c2 = m2[2] ? num(m2[1]) : f.c, v2 = m2[2] ? num(m2[2]) : num(m2[1]);
          for (let c = f.c, v = f.v + 1; c < c2 || (c === c2 && v <= v2); ) { if (v > book(f.s).verses[c - 1]) { c++; v = 1; continue; } addV(f.s, c, v); v++; if (more.length >= 40) break; }
        }
        for (const m3 of rest.matchAll(new RegExp(`[;,]\\s*(?:ו?פרק\\s*)?(${G2})\\s*[,:]\\s*(?:פסוק\\s*)?(${G2})(?![א-ת\\d])`, "g"))) addV(f.s, num(m3[1]), num(m3[2]));
        for (const m3 of rest.matchAll(new RegExp(`(?:ו?פסוק|v(?:erse)?s?\\.?)\\s*(${G2})(?![א-ת\\d])`, "g"))) addV(f.s, f.c, num(m3[1]));
        f.a = open; f.b = close + 1; f.br = true; if (more.length) f.more = more;
      }
      // further references written inside the same bracket go with it
      for (const f of found) { if (!f.br) continue; for (const g of found) if (g !== f && g.ref && !g.gone && g.a >= f.a && g.b <= f.b) { g.gone = true; if (g.v) (f.more = f.more || []).push([g.s, g.c, g.v]); } }
      for (let k = found.length - 1; k >= 0; k--) if (found[k].gone) found.splice(k, 1);
    }
    // 2. quoted pesukim (Hebrew) — the words of a reference don't count as quoted words
    const refSpans = found.slice();
    const T = heTokens(text).map((t) => (refSpans.some((f) => t.a >= f.a && t.b <= f.b) ? Object.assign(t, { w: "\u0000" + t.w }) : t));
    const usable = (t) => t && t.w[0] !== "\u0000";
    const taken = new Array(T.length).fill(false);
    if (HE && T.length >= 3) {
      // matched without ו/י, so a quotation written plene or defective (בוער / בער) still matches its pasuk
      const TS = T.map((t) => SKEL(t.w));
      const tri = new Map();
      for (let i = 0; i + 2 < T.length; i++) { if (!usable(T[i]) || !usable(T[i + 1]) || !usable(T[i + 2])) continue; const k = `${TS[i]} ${TS[i + 1]} ${TS[i + 2]}`; (tri.get(k) || tri.set(k, []).get(k)).push(i); }
      const cands = [];
      for (const [s, chs] of Object.entries(HE)) chs.forEach((vs, ci) => vs.forEach((txt, vi) => {
        if (!txt) return;
        const W = txt.split(" "), WS = HS[s][ci][vi];
        for (let j = 0; j + 2 < W.length; j++) {
          const hits = tri.get(`${WS[j]} ${WS[j + 1]} ${WS[j + 2]}`); if (!hits) continue;
          for (const i of hits) {
            let n = 3; while (i + n < T.length && j + n < W.length && usable(T[i + n]) && TS[i + n] === WS[j + n]) n++;
            if (j > 0 && i > 0 && usable(T[i - 1]) && TS[i - 1] === WS[j - 1]) continue;
            cands.push({ s, c: ci + 1, v: vi + 1, i, j, n, W, letters: T.slice(i, i + n).reduce((t, x) => t + x.w.length, 0), whole: n === W.length });
          }
        }
      }));
      const refSefarim = new Set(found.map((f) => f.s).concat(ctxS ? [ctxS] : [], ctxP.map((p) => p.range[0]))), refPesukim = new Set(found.filter((f) => f.v).flatMap((f) => [`${f.s}:${f.c}:${f.v}`, ...(f.more || []).map(([s, c, v]) => `${s}:${c}:${v}`)]));
      const byStart = new Map();
      for (const x of cands) { if (x.letters < 9) continue; const k = `${x.i}:${x.n}`; (byStart.get(k) || byStart.set(k, []).get(k)).push(x); }
      const runs = [...byStart.values()].sort((a, b) => b[0].n - a[0].n);
      for (const group of runs) {
        let { i, n } = group[0];
        if (taken.slice(i, i + n).some(Boolean)) continue;
        let pick = null;
        if (group.length === 1) pick = group[0];
        else pick = group.find((x) => refPesukim.has(`${x.s}:${x.c}:${x.v}`)) || (group.filter((x) => inCtx(x.s, x.c, x.v)).length === 1 ? group.find((x) => inCtx(x.s, x.c, x.v)) : null) || (group.filter((x) => refSefarim.has(x.s)).length === 1 ? group.find((x) => refSefarim.has(x.s)) : null) || (group.length <= 2 && n >= 6 ? group[0] : null);
        if (!pick || (n < 4 && !pick.whole && !refSefarim.has(pick.s) && !refPesukim.has(`${pick.s}:${pick.c}:${pick.v}`) && pick.letters < 14)) continue;
        // the whole quotation: on through the pasuk's words before and after, written with or without ו/י or a prefix
        let j = pick.j; const W = pick.W;
        while (i > 0 && j > 0 && usable(T[i - 1]) && !taken[i - 1] && sameWord(T[i - 1].w, W[j - 1]) && T[i].a - T[i - 1].b <= 3) { i--; j--; n++; }
        while (i + n < T.length && j + n < W.length && usable(T[i + n]) && !taken[i + n] && sameWord(T[i + n].w, W[j + n]) && T[i + n].a - T[i + n - 1].b <= 3) n++;
        if (i + n < T.length && ETC.has(T[i + n].w) && T[i + n].a - T[i + n - 1].b <= 2) n++;
        for (let t = i; t < i + n; t++) taken[t] = true;
        const [a, b] = toQuoteMarks(text, T[i].a, T[i + n - 1].b + (/^['׳]/.test(text.slice(T[i + n - 1].b)) ? 1 : 0));
        found.push({ k: "p", s: pick.s, c: pick.c, v: pick.v, a, b, quote: true });
      }
    }
    // 3. meforshim — only their own words: what a comment says after its dibbur hamatchil, and not the pasuk's words
    const pes = found.filter((f) => f.k === "p" && f.v);
    const sefarim = [...new Set(pes.map((f) => f.s))].slice(0, 4);
    const avail = (cid, s) => (INDEX.comm[cid] || []).includes(s);
    await Promise.allSettled(sefarim.flatMap((s) => COMMENTARIES.filter((cm) => avail(cm.id, s)).map((cm) => loadComm(cm.id, s))));
    // a comment's own words, worked out once for each (it was again and again for every mention — the long pause)
    const bodyTokens = (cid, s, c, v) => {
      const d = resolved.get(commUrl(cid, s)); if (!d) return [];
      let m2 = BODY_TOK.get(d); if (!m2) BODY_TOK.set(d, (m2 = new Map()));
      const k = c + ":" + v; let r = m2.get(k);
      if (!r) m2.set(k, (r = at(d, c, v).map((h) => heTokens(htmlToText(commParts(h, "").heRest)).map((x) => x.w))));
      return r;
    };
    const inPesukim = (s, c, v, run) => { const q = " " + run.split(" ").map(SKEL).join(" ") + " "; for (let dv = -1; dv <= 1; dv++) if ((" " + pasukSk(s, c, v + dv).join(" ") + " ").includes(q)) return true; return false; };
    const firstAt = (from) => { let lo = 0, hi = T.length; while (lo < hi) { const md = (lo + hi) >> 1; if (T[md].a < from) lo = md + 1; else hi = md; } return lo; };
    const quoteIn = (toks, from, to, s, c, v, min) => {
      let best = null;
      if (!toks.length) return null;
      const tset = new Set(toks);
      for (let i = firstAt(from); i < T.length && T[i].a <= to; i++) {
        if (!usable(T[i]) || taken[i] || !tset.has(T[i].w)) continue;
        for (let j = 0; j < toks.length; j++) {
          if (toks[j] !== T[i].w) continue;
          let n = 1; while (i + n < T.length && j + n < toks.length && !taken[i + n] && sameWord(T[i + n].w, toks[j + n])) n++;
          const letters = T.slice(i, i + n).reduce((t, x) => t + x.w.length, 0);
          if (n >= min && letters >= 9 && (!best || n > best.n) && !inPesukim(s, c, v, T.slice(i, i + n).map((x) => x.w).join(" "))) best = { i, j, n };
        }
      }
      return best;
    };
    const named = [];
    for (const [cid, re] of MEF_NAMES) {
      if (!COMMENTARIES.some((cm) => cm.id === cid)) continue;
      re.lastIndex = 0;
      while ((m = re.exec(text))) {
        const at0 = m.index, at1 = at0 + m[0].length;
        if (/[A-Za-z]/.test(m[0]) || !mefWhole(text, at0, at1)) continue;   // (never English; only a whole word — not the רשי in מפרשים)
        const para0 = text.lastIndexOf("\n\n", at0) + 1, para1 = (text.indexOf("\n\n", at0) + 1 || text.length + 1) - 1;
        const before = pes.filter((f) => f.b <= at0 && f.a >= para0).sort((x, y) => y.b - x.b)[0];
        const after = pes.filter((f) => f.a >= at0 && f.a <= Math.min(para1, at0 + 160)).sort((x, y) => x.a - y.a)[0];
        let best = null;
        for (const q of [before, after].filter(Boolean)) for (let dv = -2; dv <= 2; dv++) {
          const v = q.v + dv; if (v < 1 || v > book(q.s).verses[q.c - 1] || !avail(cid, q.s)) continue;
          bodyTokens(cid, q.s, q.c, v).forEach((toks, i) => {
            const qq = quoteIn(toks, at0, Math.min(para1, at0 + 1200), q.s, q.c, v, 3);
            if (!qq) return;
            const sc = qq.n * 10 - Math.abs(dv) - (q === before ? 0 : .5) - (T[qq.i].a - at1) / 200;
            if (!best || sc > best.sc) best = { s: q.s, c: q.c, v, i, q: qq, sc };
          });
        }
        if (!best) { named.push({ cid, a: at0, b: at1 }); continue; }
        const { q } = best;
        let n = q.n; const toks = bodyTokens(cid, best.s, best.c, best.v)[best.i];
        while (q.i + n < T.length && q.j + n < toks.length && !taken[q.i + n] && sameWord(T[q.i + n].w, toks[q.j + n])) n++;
        for (let t = q.i; t < q.i + n; t++) taken[t] = true;
        let [a, b] = toQuoteMarks(text, T[q.i].a, T[q.i + n - 1].b);
        if (a - at1 <= 120 && !/\n/.test(text.slice(at1, a)) && /[א-ת]/.test(m[0]) && !/[A-Za-z]/.test(text.slice(at1, a))) a = at0;   // "ופירש רש״י …quoted words…" is one link (Hebrew only — English isn't linked)
        found.push({ k: "c", cid, s: best.s, c: best.c, v: best.v, i: best.i, a, b, quote: true, named: true });
      }
    }
    // quoted comments on the pesukim it speaks of, even unnamed (four or more of the comment's own words)
    for (const p of pes) for (const cm of COMMENTARIES) {
      if (!avail(cm.id, p.s)) continue;
      bodyTokens(cm.id, p.s, p.c, p.v).forEach((toks, i) => {
        const q = quoteIn(toks, 0, text.length, p.s, p.c, p.v, 4);
        if (!q) return;
        for (let t = q.i; t < q.i + q.n; t++) taken[t] = true;
        const [a, b] = toQuoteMarks(text, T[q.i].a, T[q.i + q.n - 1].b);
        found.push({ k: "c", cid: cm.id, s: p.s, c: p.c, v: p.v, i, a, b, quote: true });
      });
    }
    // a reference takes in the quotations right beside it — one pasuk or several, before it or after it: only the
    // reference (the whole bracket) is linked; a quoted pasuk stays red, not linked; a quoted meforash's link moves
    // onto the reference
    const sameSrc = (x, y) => x.k === y.k && x.s === y.s && x.c === y.c && (x.k === "c" ? x.cid === y.cid && x.i === y.i && x.v === y.v : (x.v === y.v || !x.v || !y.v));
    found.sort((x, y) => x.a - y.a);
    {
      const GAP = /^(?:[\s,.:;\[\]–—"“”״'׳-]|וגו['׳]?|וכו['׳]?){0,6}$/;
      const inRef = (Q, R) => Q.s === R.s && (!R.c || (Q.c === R.c && (!R.v || Q.v === R.v)) || (R.more || []).some(([s, c, v]) => s === Q.s && c === Q.c && v === Q.v) || (R.v && (R.more || []).length && Q.c >= R.c));
      // one of the very pesukim the reference names (a pasuk quoted, a few words of explanation, the next pasuk …, then the bracket)
      const covers = (R, Q) => Q.k === "p" && Q.quote && R.c && Q.s === R.s && ((Q.c === R.c && (!R.v || Q.v === R.v)) || (R.more || []).some(([s, c, v]) => s === Q.s && c === Q.c && v === Q.v));
      const takes = (Q, R) => !Q.ref && (Q.k === "p" ? Q.quote && (R.br || inRef(Q, R)) : Q.k === "c" ? Q.s === R.s && (!R.c || Q.c === R.c) : false);
      const take = (Q, R) => {
        // (a quotation of several pesukim can be found once for each, over the same words: all of them go)
        const same = found.filter((x) => !x.ref && !x.gone && x.a < Q.b && Q.a < x.b);
        const a0 = Math.min(...same.map((x) => x.a)), b0 = Math.max(...same.map((x) => x.b));
        if (same.some((x) => x.k === "p")) qspans.push({ a: a0, b: b0 });
        const qc = same.find((x) => x.k === "c");
        if (qc && R.k === "p") Object.assign(R, { k: "c", cid: qc.cid, i: qc.i, v: qc.v || R.v, c: qc.c || R.c });
        for (const x of same) x.gone = true;
        Q.a = a0; Q.b = b0;
      };
      for (const R of found.slice()) {
        if (!R.ref || R.gone) continue;
        let k = found.indexOf(R) - 1, edge = R.a;
        while (k >= 0) {
          const Q = found[k]; if (Q.gone) { k--; continue; }
          if (Q.b > edge || !takes(Q, R)) break;
          const gap = text.slice(Q.b, edge);
          if (!GAP.test(gap.trim() ? gap.replace(/\s+/g, " ") : "") && !(covers(R, Q) && gap.length <= 240 && !/\n/.test(gap))) break;
          take(Q, R); edge = Q.a; k--;
        }
        k = found.indexOf(R) + 1; edge = R.b;
        while (k < found.length) { const Q = found[k]; if (Q.gone) { k++; continue; } if (Q.a < edge || !GAP.test(text.slice(edge, Q.a).trim() ? text.slice(edge, Q.a).replace(/\s+/g, " ") : "") || !takes(Q, R)) break; take(Q, R); edge = Q.b; k++; }
      }
      // and anywhere in the same paragraph: a pasuk quoted there that a reference in it names is that reference's —
      // only the reference is linked, the quotation red (the nearest such reference)
      for (const Q of found.slice()) {
        if (Q.gone || Q.ref || Q.k !== "p" || !Q.quote) continue;
        const p0 = text.lastIndexOf("\n\n", Q.a), e = text.indexOf("\n\n", Q.b), p1 = e < 0 ? text.length : e;
        let R = found.filter((x) => x.ref && !x.gone && x.a > p0 && x.b <= p1 && covers(x, Q)).sort((x, y) => Math.min(Math.abs(x.a - Q.b), Math.abs(Q.a - x.b)) - Math.min(Math.abs(y.a - Q.b), Math.abs(Q.a - y.b)))[0];
        // or in the paragraphs around: the bracket on its own line, then the pesukim it names (א. … ב. …), or the
        // pesukim and then the bracket — the nearest reference before it, or after it, if that's the one naming it
        if (!R) {
          const refs = found.filter((x) => x.ref && !x.gone);
          const before = refs.filter((x) => x.b <= Q.a).sort((x, y) => y.b - x.b)[0], after = refs.filter((x) => x.a >= Q.b).sort((x, y) => x.a - y.a)[0];
          R = before && covers(before, Q) ? before : after && covers(after, Q) ? after : null;
        }
        if (R) take(Q, R);
      }
      for (let k = found.length - 1; k >= 0; k--) if (found[k].gone) found.splice(k, 1);
    }
    // two pieces of one quotation (no reference between them) are one link
    for (let t = 0; t + 1 < found.length; t++) {
      const x = found[t], y = found[t + 1];
      if (!x.ref && !y.ref && y.a >= x.b && /^[\s,.:;()\[\]–—"“”״-]{0,6}$/.test(text.slice(x.b, y.a)) && sameSrc(x, y)) { found.splice(t, 2, Object.assign({}, x, { a: x.a, b: y.b, v: x.v || y.v })); t--; }
    }
    // a Midrash copied from the site — "(בראשית רבה א, א) its words …", and its English on the next line: its bracket links
    // that piece of the Midrash, and nothing in the words copied with it is linked (the pesukim it brings are its own;
    // the owner, 13 Dec 2026: "ensure Midrash is linked correctly, with only the first bracket linked")
    // — and any meforash copied from the site, "(רש״י על בראשית, א:א, דבור המתחיל) its words…": its first bracket links
    // that comment; inside it, only brackets with a sefer, a perek and a pasuk are linked, never its words (the owner,
    // 16–17 Dec 2026: "link brackets even in copied meforshim")
    const zones = (await copiedMidrash(text)).concat(await copiedComm(text)).sort((x, y) => x.a - y.a);
    const isBracket = (f) => f.ref && f.v && f.s && /^\s*[(\[]/.test(text.slice(f.a, f.b)) && /[)\]][\s.,;:]*$/.test(text.slice(f.a, f.b));
    for (const x of zones) {
      const gone = (f) => f.a < x.zb && f.b > x.a && !(f.a >= x.b && isBracket(f));
      for (const l of [found, qspans, named]) for (let k = l.length - 1; k >= 0; k--) if (gone(l[k])) l.splice(k, 1);
      if (x.s) found.push({ k: "c", cid: x.cid || "midrash", s: x.s, c: x.c, v: x.v, i: x.i, a: x.a, b: x.b, ref: true });
    }
    // one link per stretch of text: a link made by hand first; a comment over the pasuk it is on; the longer over the shorter
    const auto = found.filter((f) => !rejected.has(`${srcKey(f)}|${text0.slice(f.a, f.b)}`));
    auto.sort((x, y) => x.a - y.a || (y.b - y.a) - (x.b - x.a));
    const out = keep.map((x) => Object.assign({}, x));
    for (const f of auto) {
      const o = out.find((x) => f.a < x.b && x.a < f.b);
      if (!o) { out.push(f); continue; }
      if (!o.m && f.k === "c" && o.k === "p" && f.s === o.s && f.c === o.c && f.v === o.v) out.splice(out.indexOf(o), 1, f);
    }
    // never English words (the owner, 14 and 16 Dec 2026: "never link English") — a reference written in English still is
    for (let k = out.length - 1; k >= 0; k--) { const x = out[k]; if (!x.m && !x.ref && (text.slice(x.a, x.b).match(/[A-Za-z]/g) || []).length >= 2) out.splice(k, 1); }
    out.sort((x, y) => x.a - y.a);
    for (const x of out) { if (x.m) continue; const r = padLink(text, x.a, x.b, out.filter((y) => y !== x)); x.a = r[0]; x.b = r[1]; }
    // what names a source without one to link: "Rashi says", "the pasuk says", "כתב הרמב״ן"
    const covered = (a, b) => out.some((x) => a < x.b + 2 && x.a < b + 60 && x.a >= a - 2);
    const mentions = named.filter((x) => !out.some((y) => x.a < y.b && y.a < x.b)).map((x) => ({ kind: "c", cid: x.cid, a: x.a, b: x.b }));
    PASUK_SAYS.lastIndex = 0;
    while ((m = PASUK_SAYS.exec(text))) { const a = m.index, b = a + m[0].length; if (!/[A-Za-z]/.test(m[0]) && !covered(a, b) && !out.some((y) => a < y.b && y.a < b)) mentions.push({ kind: "p", a, b }); }
    for (let k = mentions.length - 1; k >= 0; k--) if (zones.some((z) => mentions[k].a < z.zb && mentions[k].b > z.a)) mentions.splice(k, 1);
    mentions.sort((x, y) => x.a - y.a);
    return {
      src: out.map((x) => { if (x.k === "d") return { k: "d", id: x.id, a: x.a, b: x.b, m: 1, q: text0.slice(x.a, x.b) };
        const o = x.k === "i" ? { k: "i", s: x.s, cid: x.cid, key: x.key, parsha: x.parsha || null, c: x.c || null, t: x.t, a: x.a, b: x.b } : x.k === "c" ? { k: "c", s: x.s, c: x.c, v: x.v, cid: x.cid, i: x.i, a: x.a, b: x.b } : { k: "p", s: x.s, c: x.c, v: x.v, a: x.a, b: x.b }; if (x.m) o.m = 1; if (x.k === "p" && x.quote && !x.ref) o.qt = 1; if (x.more) o.more = x.more; o.q = text0.slice(x.a, x.b); return o; }),
      mentions: mentions.map((x) => Object.assign(x, { q: text0.slice(x.a, x.b) })),
      quotes: qspans.filter((x) => !out.some((y) => x.a < y.b && y.a < x.b)).map((x) => ({ a: x.a, b: x.b, q: text0.slice(x.a, x.b) })),
    };
  }
  /* "(בראשית רבה נג, יא, וַתֵּרֶא שָׂרָה)" (how the site copies a piece of the Midrash) → the piece: the section's first
     piece, or the one opening with those words; and how far the copy runs — to its line's end, and over the next line too
     when that is its English */
  /* a meforash's name as a word of its own (with a letter or two in front: ו, ה, ב, ל, כ, מ, ש) — not inside another word */
  function mefWhole(text, a, b) {
    if (/[\u05d0-\u05ea]/.test(text[b] || "")) return false;
    let i = a, n = 0; while (i > 0 && n < 2 && /[ובלכמשה]/.test(text[i - 1])) { i--; n++; }
    if (i > 0 && /[\u05d0-\u05ea"״'׳]/.test(text[i - 1])) return false;
    return true;
  }
  /* "(רש״י על בראשית, א:א, בראשית)" — how the site copies a comment — and what it copied with it: to its line's end, and
     the next line when that is English. → [{a, b (the bracket's end), zb (the copy's end), cid, s, c, v, i}] */
  async function copiedComm(text) {
    const byHe = new Map();
    for (const cm of COMMENTARIES) if (!cm.midrash && cm.he) byHe.set(cm.he.replace(/["״]/g, ""), cm.id);
    if (!byHe.size) return [];
    const bookHe = new Map(Object.entries(INDEX.books).map(([sl, b]) => [b.he.replace(/["״׳']/g, ""), sl]));
    const esc2 = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
    const nm = [...byHe.keys()].sort((a, b) => b.length - a.length).map((x) => esc2(x).replace(/(.)(?=.$)/, "$1[\"״]?")).join("|");
    const re = new RegExp(`\\((${nm})\\s+על\\s+([^,()\\n]{2,30}),\\s*([\u05d0-\u05ea"״׳']{1,5})\\s*:\\s*([\u05d0-\u05ea"״׳']{1,5})(?:\\s*,\\s*([^()\\n]{1,120}))?\\)`, "g");
    const key = (t) => (t || "").replace(/[\u0591-\u05C7]/g, "").replace(/[^\u05d0-\u05ea]/g, "");
    const out = []; let m;
    while ((m = re.exec(text))) {
      const cid = byHe.get(m[1].replace(/["״]/g, "")), s = bookHe.get(m[2].trim().replace(/["״׳']/g, ""));
      const a = m.index, b = a + m[0].length;
      let zb = text.indexOf("\n", b); if (zb < 0) zb = text.length;
      const nx = /^(\n\n?)([^\n]*)/.exec(text.slice(zb));
      if (nx) { const lat = (nx[2].match(/[A-Za-z]/g) || []).length, heb = (nx[2].match(/[\u05d0-\u05ea]/g) || []).length; if (lat > 20 && lat > heb * 2) zb += nx[0].length; }
      const z = { a, b, zb };
      if (cid && s) {
        const c = parseGematria(m[3]), v = parseGematria(m[4]);
        if (c >= 1 && v >= 1) {
          let i = 0;
          const dh = key(m[5]);
          if (dh) { const d = await loadComm(cid, s).catch(() => null), list = d ? at(d, c, v) : []; const k = list.findIndex((h) => { const t = key(htmlToText(commParts(h, "").heDH)); return t && (t.startsWith(dh.slice(0, 14)) || dh.startsWith(t.slice(0, 14))); }); if (k >= 0) i = k; }
          Object.assign(z, { cid, s, c, v, i });
        }
      }
      out.push(z);
    }
    return out;
  }
  async function copiedMidrash(text) {
    const T = (INDEX && INDEX.midrashTitles) || {}, names = new Map(), out = [];
    for (const [sl, [he]] of Object.entries(T)) { const l = names.get(he) || []; l.push(sl); names.set(he, l); }
    if (!names.size) return out;
    const esc2 = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
    const re = new RegExp(`\\((${[...names.keys()].sort((a, b) => b.length - a.length).map(esc2).join("|")})\\s+([^()\\n]{1,120})\\)`, "g");
    const key = (t) => t.replace(/[\u0591-\u05C7]/g, "").replace(/[^\u05d0-\u05ea]/g, "");
    let m;
    while ((m = re.exec(text))) {
      const a = m.index, b = a + m[0].length, parts = m[2].split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
      let at = null;
      for (const sl of names.get(m[1].replace(/\s+/g, " ")) || []) {
        const sec = await fetchJSON(msecUrl(sl)).catch(() => null); if (!sec) continue;
        for (let n = Math.min(3, parts.length); n >= 1 && !at; n--) {
          if (!parts.slice(0, n).every((x) => /^[\u05d0-\u05ea"'״׳]{1,5}$/.test(x))) continue;
          const lbl = key(parts.slice(0, n).join(" ")), dh = key(parts.slice(n).join(" "));
          const keys = Object.keys(sec).filter((k) => key(sec[k]) === lbl); if (!keys.length) continue;
          let k0 = keys[0];
          if (dh) {
            const H = await loadComm("midrash", sl).catch(() => null);
            const hit = H && keys.find((k) => { const [c, v, i] = k.split(":").map(Number); const x = H[c - 1] && H[c - 1][v - 1] && H[c - 1][v - 1][i]; const bm = x && /^\s*<b>(.*?)<\/b>/.exec(x); return bm && key(bm[1]).startsWith(dh.slice(0, 12)); });
            if (hit) k0 = hit;
          }
          const [c, v, i] = k0.split(":").map(Number); at = { s: sl, c, v, i };
        }
        if (at) break;
      }
      let zb = text.indexOf("\n", b); if (zb < 0) zb = text.length;
      // the line after: its English — the piece's own English (as the site copies it), or English on the very next line
      const nx = /^(\n\n?)([^\n]*)/.exec(text.slice(zb));
      if (nx) {
        const lat = (nx[2].match(/[A-Za-z]/g) || []).length, heb = (nx[2].match(/[\u05d0-\u05ea]/g) || []).length;
        let mine = false;
        if (at && lat > 20) {
          const E = await loadCommEn("midrash", at.s).catch(() => null), e = E && E[at.c - 1] && E[at.c - 1][at.v - 1] && E[at.c - 1][at.v - 1][at.i];
          const lk = (t) => t.replace(/<[^>]+>/g, " ").toLowerCase().replace(/[^a-z]/g, "").slice(0, 40);
          mine = !!e && lk(e).length >= 12 && lk(nx[2]).startsWith(lk(e).slice(0, Math.min(40, lk(e).length)));
        }
        if (mine || (nx[1] === "\n" && lat > 20 && lat > heb * 2)) zb += nx[0].length;
      }
      out.push(Object.assign({ a, b, zb }, at || {}));
    }
    return out;
  }
  /* a link takes in an opening bracket or quotation mark right before it, a closing one that closes one inside it,
     and a comma, semicolon, colon or full stop right after it (not where another link starts) */
  function padLink(text, a, b, others) {
    const free = (i) => !others.some((y) => i >= y.a && i < y.b);
    while (a > 0 && "([{“«\"״".includes(text[a - 1]) && free(a - 1)) a--;
    const PAIR = { ")": "(", "]": "[", "}": "{", "”": "“", "»": "«" }, count = (ch) => text.slice(a, b).split(ch).length - 1;
    for (;;) {
      const ch = text[b]; if (!ch || !free(b)) break;
      if (PAIR[ch]) { if (count(PAIR[ch]) > count(ch)) { b++; continue; } break; }
      if (ch === '"' || ch === "״") { if (count(ch) % 2 === 1) { b++; continue; } break; }
      if (",;:.׃".includes(ch)) { b++; continue; }
      break;
    }
    return [a, b];
  }
  /* is a link a quotation of a pasuk (red, like a dibbur hamatchil) rather than its reference? */
  const srcIsQuote = (x, q) => x.k === "p" && (x.qt || (!x.ref && /[א-ת]{2,}[^\d()]*\s[א-ת]{2,}/.test(q || "") && !/[()\d]|\bשם\b|פרק|פסוק/.test(q || "")));
  /* links made by hand follow their words when the text around them changes; ones whose words are gone are dropped */
  function relocate(list, text) {
    const out = [];
    for (const x of list) {
      if (text.slice(x.a, x.b) === x.q) { out.push(x); continue; }
      let best = -1, d = Infinity, p = text.indexOf(x.q);
      while (p >= 0) { if (Math.abs(p - x.a) < d) { d = Math.abs(p - x.a); best = p; } p = text.indexOf(x.q, p + 1); }
      if (best >= 0 && x.q) out.push(Object.assign({}, x, { a: best, b: best + x.q.length }));
    }
    return out;
  }
  const srcKey = (x) => (x.k === "d" ? `d:${x.id}` : x.k === "i" ? `i:${x.cid}:${x.s}:${x.key}` : x.k === "c" ? `c:${x.cid}:${x.s}:${x.c}:${x.v}:${x.i}` : `p:${x.s}:${x.c}:${x.v || ""}`);
  function srcLabel(x) {
    if (x.k === "d") { const d = divrei.find((y) => y.id === x.id), t = d ? dvTitle(d) : "(deleted)"; return [`Dvar Torah: ${t}`, `דבר תורה: ${t}`]; }
    if (x.k === "i") { const m = commMeta(x.cid) || { en: "", he: "" }, t = x.t || ["Introduction", "הקדמה"]; return [`${m.en} · ${t[0]}`, `${m.he} · ${t[1]}`]; }
    const ref = x.v ? [refEn(x.s, x.c, x.v), refHe(x.s, x.c, x.v)] : [`${book(x.s).en} ${x.c}`, `${book(x.s).he} ${plainGem(x.c)}`];
    if (x.k !== "c") return ref;
    const m = commMeta(x.cid); return [`${cmEn(m, x.s)} on ${ref[0]}`, `${cmHe(m, x.s)} על ${ref[1]}`];
  }
  const srcFav = (x) => (x.k === "d" ? false : x.k === "c" ? isCommFav(x.cid, x.s, x.c, x.v, x.i) : x.v ? isFav(x.s, x.c, x.v) : false);
  const dvarDate = (t) => { try { return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); } catch { return ""; } };
  function sourcesListHTML(d) {
    const seen = new Set(), rows = [];
    (d.src || []).forEach((x, n) => { const k = srcKey(x); if (seen.has(k)) return; seen.add(k); rows.push([x, n]); });
    if (!rows.length) return `<p class="empty">No pesukim or meforshim were found in it.</p>`;
    return rows.map(([x, n]) => { const [le, lh] = srcLabel(x); const f = srcFav(x);
      return `<div class="dt-srow"><a href="#" class="dt-open" data-n="${n}"><span class="en">${esc(le)}</span><span class="he">${esc(lh)}</span></a>
        ${x.v ? `<button type="button" class="fc-star ${f ? "on" : ""}" data-favsrc="${n}" aria-pressed="${f}" aria-label="${f ? "Remove from favourites" : "Add to favourites"}" title="${f ? "In your favourites" : "Add to favourites"}">${iconStar}</button>` : ""}</div>`; }).join("");
  }
  function wireDvarSources(root, d) {
    root.addEventListener("click", (e) => {
      const o = e.target.closest(".dt-src, .dt-open");
      // (the owner, 13 Dec 2026: "clicking on links to pesukim or meforshim should open the pop up for that meforash or
      // pasuk … when clicking divrei Torah links the dvar Torah preview pop up should come up")
      if (o) { e.preventDefault(); const x = d.src[+o.dataset.n]; if (x && x.k === "d") { dvarPopup([x.id], true); return; } if (x) srcPopup(x); return; }
      const fb = e.target.closest("[data-favsrc]");
      if (fb) {
        const x = d.src[+fb.dataset.favsrc];
        if (x.k === "c") toggleCommFav(x.cid, x.s, x.c, x.v, x.i); else toggleFav(x.s, x.c, x.v);
        const on = srcFav(x); fb.classList.toggle("on", on); fb.setAttribute("aria-pressed", String(on));
        $$(".dt-src", root).forEach((a) => { const y = d.src[+a.dataset.n]; a.classList.toggle("fav", srcFav(y)); });
      }
    });
  }
  /* ── Sheets (the owner, 10 Dec 2026): a page of divrei Torah, pesukim, meforshim, headings and notes — to read, edit,
     print or save as a PDF, or export as a Word document, a web page or text. Your own (#sheet-<id>), and automatic
     ones made from the divrei Torah's tags, always with every dvar Torah that belongs: each parsha (its haftarah's after
     it), each festival and fast, all the haftarot, each meforash a dvar Torah is there to explain, the introductions
     to the parshiot (#sheet-auto-<type>-<key>). Items:
       {k: "dt", id} a dvar Torah (as it is now) · {k: "p", s, c, v, c2, v2} pesukim · {k: "c", cid, s, c, v, i} a comment ·
       {k: "i", cid, s, key, p} a paragraph of an introduction · {k: "h", id, text} a heading · {k: "n", id, html} a note ── */
  let sheets = store.get("sheets", []);
  /* (the owner, 17 Dec 2026: "sheets aren't saving or deleting": a sync from the account, or the split screen's copy,
     could put a fresh list in `sheets` while a sheet was open — its edits then went to a copy no longer in the list. A
     sheet being saved is put back in the list by its id, and the list is read again from storage first) */
  const SHEETS_SEEN = new Set(sheets.map((x) => x.id));            // (ids this page has known: one gone from its list was deleted here)
  const saveSheets = (sh) => {
    const fresh = store.get("sheets", []), ours = new Map(sheets.map((x) => [x.id, x])), ts = (x) => x.u || x.t || 0;
    const out = sheets.map((x) => { const f = fresh.find((y) => y.id === x.id); return f && ts(f) > ts(x) && !(sh && x.id === sh.id) ? f : x; });
    for (const f of fresh) if (!ours.has(f.id) && !SHEETS_SEEN.has(f.id)) out.push(f);     // (added elsewhere meanwhile)
    if (sh) { const k = out.findIndex((x) => x.id === sh.id); if (k >= 0) out[k] = sh; else out.push(sh); }
    sheets = out; for (const x of sheets) SHEETS_SEEN.add(x.id);
    store.set("sheets", sheets);
  };
  const bookOrder = () => Object.keys(INDEX.books);
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const itemKey = (x) => x.part ? `${x.k}:${x.cid || ""}:${x.s}:${x.c}:${x.v}:${x.i || 0}:part:${x.part}` : x.k === "dt" ? `dt:${x.id}` : x.k === "p" ? `p:${x.s}:${x.c}:${x.v}:${x.c2 || x.c}:${x.v2 || x.v}` : x.k === "c" ? `c:${x.cid}:${x.s}:${x.c}:${x.v}:${x.i}` : x.k === "i" ? `i:${x.cid}:${x.s}:${x.key}:${x.p}` : `${x.k}:${x.id || ""}`;
  const dtItem = (d) => ({ k: "dt", id: d.id });
  /* never the same thing twice on a sheet (the owner, 11 Dec 2026: "ensure things aren't duplicated in the same
     sheet"): a dvar Torah, a comment or a paragraph is there once; pesukim already on it aren't added again, and pesukim
     that overlap pesukim on it (or run straight on from the last thing on it) join that range. Pesukim are counted
     through their sefer (pIdx), so ranges across perakim compare simply. */
  const isP = (x) => x && x.k === "p" && INDEX.books[x.s];
  const pIdx = (s, c, v) => { const V = book(s).verses; let n = 0; for (let k = 0; k < c - 1; k++) n += V[k]; return n + v; };
  const pSpan = (x) => [pIdx(x.s, x.c, x.v), pIdx(x.s, x.c2 || x.c, x.v2 || x.v)];
  function pAt(s, n) { const V = book(s).verses; let c = 1; while (c < V.length && n > V[c - 1]) { n -= V[c - 1]; c++; } return { c, v: n }; }
  function setSpan(x, a, b) { const f = pAt(x.s, a), l = pAt(x.s, b); x.c = f.c; x.v = f.v; if (a === b) { delete x.c2; delete x.v2; } else { x.c2 = l.c; x.v2 = l.v; } }
  function sheetHas(sh, x) {
    if (!isP(x) || x.part) return (sh.items || []).some((y) => itemKey(y) === itemKey(x));
    const [a, b] = pSpan(x);
    return (sh.items || []).some((y) => isP(y) && y.s === x.s && (([c, d]) => c <= a && b <= d)(pSpan(y)));
  }
  // → "added" | "joined" (to pesukim already on it) | "there" (nothing new)
  function sheetAdd(sh, x) {
    sh.items = sh.items || [];
    if (!isP(x) || x.part) {
      if (x.k !== "h" && x.k !== "n" && sheetHas(sh, x)) return "there";
      const y = Object.assign({}, x); if ((y.k === "h" || y.k === "n") && !y.id) y.id = newId();
      sh.items.push(y); return "added";
    }
    let [a, b] = pSpan(x);
    const last = sh.items[sh.items.length - 1];
    const hits = sh.items.filter((y) => isP(y) && y.s === x.s && (([c, d]) => (c <= b && a <= d) || (y === last && (d + 1 === a || b + 1 === c)))(pSpan(y)));
    if (!hits.length) { const y = { k: "p", s: x.s }; setSpan(y, a, b); sh.items.push(y); return "added"; }
    const keep = hits[0], [c0, d0] = pSpan(keep);
    for (const y of hits) { const [c, d] = pSpan(y); a = Math.min(a, c); b = Math.max(b, d); }
    if (hits.length === 1 && a === c0 && b === d0) return "there";
    setSpan(keep, a, b); sh.items = sh.items.filter((y) => y === keep || !hits.includes(y));
    return "joined";
  }
  // sheets made before this: anything there twice taken out, overlapping pesukim joined (once a visit)
  let sheetsTidied = false;
  function sheetsTidy() {
    if (sheetsTidied || !INDEX) return; sheetsTidied = true;
    let changed = false;
    // a copy of an automatic sheet made with the old "Make it mine" (same name, only its divrei Torah) takes its place
    divreiReady();
    const autos = autoSheets();
    for (const sh of sheets) {
      if (sh.auto) continue;
      const a = autos.find((x) => x.title === sh.title), ids = (sh.items || []).filter((x) => x.k === "dt").map((x) => x.id);
      if (!a || autoOverride(a) || !ids.length) continue;
      const aid = new Set(a.items.filter((x) => x.k === "dt").map((x) => x.id));
      if (ids.every((id) => aid.has(id))) { sh.auto = a.auto; sh.key = a.key; if (a.he) sh.he = a.he; changed = true; }
    }
    for (const sh of sheets) {
      const before = JSON.stringify(sh.items || []), t = { items: [] };
      for (const x of sh.items || []) sheetAdd(t, x);
      if (JSON.stringify(t.items) !== before) { sh.items = t.items; changed = true; }
    }
    if (changed) saveSheets();
  }
  // the order divrei Torah stand in: by parsha (or sefer, perek, pasuk), then title
  function dvSortKey(d) {
    const on = d.on || {}, t = dvPtags(on)[0], p = t && ptagP(t), s = onSefer(on);
    return [p ? INDEX.parshiot.indexOf(p) : 999, s ? bookOrder().indexOf(s) : 999, on.c || 0, on.v || 0];
  }
  const byDv = (a, b) => { const x = dvSortKey(a), y = dvSortKey(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return dvTitle(a).localeCompare(dvTitle(b)); };
  function placeLabel(d) { const on = d.on || {}, t = dvPtags(on)[0]; if (t) return ptagLabel(t); const s = onSefer(on); return s ? [book(s).en, book(s).he] : ["Other", "שונות"]; }
  // divrei Torah with a heading wherever the parsha (or sefer) changes
  function withHeads(list) { const items = []; let last = null; for (const d of list) { const [e, h] = placeLabel(d); if (e !== last) { items.push({ k: "h", text: `${e} · ${h}` }); last = e; } items.push(dtItem(d)); } return items; }
  function autoSheets() {
    divreiReady();
    const ds = divrei.slice().sort(byDv), out = [];
    for (const p of INDEX.parshiot) {
      const main = ds.filter((d) => onMatches(d, { parsha: p.id })), haft = ds.filter((d) => dvPtags(d.on).includes(p.id + ":h") && !main.includes(d));
      const items = main.map(dtItem); if (haft.length) items.push({ k: "h", text: `Haftarah · הפטרת ${p.he}` }, ...haft.map(dtItem));
      out.push({ auto: "parsha", key: p.id, title: `Parashat ${p.en}`, he: `פרשת ${p.he}`, short: [p.en, p.he], sefer: p.range[0], items, n: main.length + haft.length });
    }
    { const items = [], seen = new Set();
      for (const p of INDEX.parshiot) { const h = ds.filter((d) => dvPtags(d.on).includes(p.id + ":h") && !seen.has(d)); if (h.length) { h.forEach((d) => seen.add(d)); items.push({ k: "h", text: `Haftarah of ${p.en} · הפטרת ${p.he}` }, ...h.map(dtItem)); } }
      out.push({ auto: "haft", key: "all", title: "The Haftarot", he: "ההפטרות", short: ["All the haftarot", "כל ההפטרות"], items, n: seen.size }); }
    for (const [id, en, he, g] of CHAGIM) { const l = ds.filter((d) => dvChag(d).includes(id)); out.push({ auto: "chag", key: id, title: en, he, short: [en, he], cg: g, items: l.map(dtItem), n: l.length }); }
    for (const [id, en, he] of mefList()) { const l = ds.filter((d) => dvMef(d).includes(id)); out.push({ auto: "mef", key: id, title: `Explaining ${en}`, he: `ביאורים ב${he}`, short: [en, he], items: withHeads(l), n: l.length }); }
    { const l = ds.filter((d) => (d.on || {}).intro); out.push({ auto: "intro", key: "all", title: "Introductions to the parshiot", he: "פתיחות לפרשיות", short: ["All the introductions", "כל הפתיחות"], items: withHeads(l), n: l.length }); }
    for (const x of themesSorted()) { const l = ds.filter((d) => dvThemes(d).includes(x.id)); out.push({ auto: "theme", key: x.id, title: x.name, he: isTopic(x) ? "נושא" : "דרך", short: [x.name, ""], items: withHeads(l), n: l.length }); }
    for (const sl of bookOrder().filter(nonTorah)) { const l = ds.filter((d) => dvBks(d.on).includes(sl)); if (l.length) { const b = book(sl); out.push({ auto: "bk", key: sl, title: b.en, he: b.he, short: [b.en, b.he], sec: b.section, items: l.map(dtItem), n: l.length }); } }
    for (const f of sfAll()) { const l = ds.filter((d) => dvSf(d).some((x) => x.id === f.id)); if (l.length) out.push({ auto: "sefer", key: f.id, title: f.en, he: f.he, short: [f.en, f.he], sg: f.g, items: withHeads(l), n: l.length }); }
    return out;
  }
  const sheetHref = (sh) => sh.auto ? `#sheet-auto-${sh.auto}-${sh.key}` : `#sheet-${sh.id}`;
  /* an automatic sheet you edited: your version (kept in `sheets` with its auto and key) takes its place among the
     automatic ones — not among your own sheets (the owner, 11 Dec 2026: "whenever a sheet is edited it should replace
     the automatic one, don't add these to my sheets") */
  const autoOverride = (a) => sheets.find((x) => x.auto === a.auto && x.key === a.key);
  const ownSheets = () => sheets.filter((x) => !x.auto);
  // the automatic sheets as shown: yours where you edited one (with the automatic one's short name and group)
  function autoViews() {
    return autoSheets().map((a) => { const o = autoOverride(a); return o ? Object.assign({}, o, { short: a.short, cg: a.cg, sefer: a.sefer, n: (o.items || []).filter((x) => x.k === "dt").length, edited: true, gen: a }) : a; });
  }
  const sheetDts = (sh) => (sh.items || []).filter((x) => x.k === "dt").map((x) => divrei.find((d) => d.id === x.id)).filter(Boolean);
  function sheetCount(sh) {
    const n = { dt: 0, p: 0, c: 0 };
    for (const x of sh.items || []) { if (x.k === "dt") n.dt++; else if (isP(x)) { const [a, b] = pSpan(x); n.p += b - a + 1; } else if (x.k === "c" || x.k === "i") n.c++; }
    return [n.dt ? `${n.dt} ${n.dt === 1 ? "dvar" : "divrei"} Torah` : "", n.p ? `${n.p} ${n.p === 1 ? "pasuk" : "pesukim"}` : "", n.c ? `${n.c} from the meforshim` : ""].filter(Boolean).join(" · ") || "Empty";
  }
  /* ── the Sheets page: yours, then the automatic ones; search and filters ── */
  const SH_F = { q: "", kind: "", parsha: "", chag: "", mef: "", th: "", tp: "" };
  function renderSheetsPage() {
    leavePages(); setPicker(null); divreiReady();
    document.title = "Sheets — Tanach Reader"; sheetsTidy();
    const F = SH_F, app = $("#app"), autos = autoViews();
    const live = autos.filter((a) => a.n || a.edited);
    app.innerHTML = `<div class="saved-page">
        ${savedTabs("dt")}${dtSub("sh")}
        <div class="dt-actions"><button type="button" class="dt-add sh-new">＋ New sheet</button>
          <span class="sh-hint">Add divrei Torah with the ＋ beside each one; pesukim from your favourites or in copy mode.</span></div>
        <div class="sp-search"><input type="search" id="shQ" value="${esc(F.q)}" placeholder="Search the sheets — title, divrei Torah, Rabbi…  חיפוש" autocomplete="off" spellcheck="false" aria-label="Search the sheets"></div>
        <div class="sp-filters sp-compact" data-multi>
          <div class="sp-chips" data-f="kind">${[["", "All"], ["own", "Your sheets", "שלך"], ["auto", "Automatic", "אוטומטיים"], ["edited", "✎ Edited by me", "ערכתי"]].map(([v, en, he]) => `<button type="button" data-v="${v}" class="${F.kind === v ? "on" : ""}">${esc(en)}${he ? ` <span class="he">${esc(he)}</span>` : ""}</button>`).join("")}</div>
          <div class="sp-row sp-wrap">
            <select data-f="parsha" aria-label="Parsha"><option value="">כל הפרשיות</option>${parshaOptions(null, null, true)}</select>
            <select data-f="chag" aria-label="Festival or fast"><option value="">כל החגים והתעניות</option>${chagOptions()}</select>
            <select data-f="mef" aria-label="Meforash explained"><option value="">כל המפרשים</option>${mefOptions()}</select>
            ${tagsSorted("topic").length ? `<select data-f="tp" aria-label="Topic"><option value="">כל הנושאים</option>${themeOptions(null, "topic")}</select>` : ""}
            ${tagsSorted("method").length ? `<select data-f="th" aria-label="Method"><option value="">כל הדרכים</option>${themeOptions(null, "method")}</select>` : ""}
            <button type="button" class="sp-clear">Clear</button>
          </div>
        </div>
        <div id="shResults"></div>
      </div>`;
    $$(".sp-filters select", app).forEach((s) => setSelVal(s, F[s.dataset.f] || ""));
    pillFilters($(".sp-filters", app));
    const textOf = (sh) => [sh.title, sh.he || "", sh.sub || "", ...(sh.items || []).map((x) => x.k === "h" ? x.text : x.k === "n" ? htmlToText(x.html || "") : ""),
      ...sheetDts(sh).map((d) => `${dvTitle(d)} ${dvRabbisOf(d).join(" ")} ${rabbisOut(d).join(" ")} ${dvThemes(d).map((id) => themeOf(id).name).join(" ")} ${d.text || ""}`)].join(" ");
    const match = (sh) => {
      const ds = sheetDts(sh);
      if (F.parsha && !fAny(F.parsha, (pt) => (sh.auto === "parsha" && sh.key === pt.split(":")[0] && !ptagH(pt)) || ds.some((d) => onMatches(d, { parsha: pt }))
        || (sh.items || []).some((x) => x.k !== "dt" && x.s && parshiotAt(x.s, x.c, x.v || 1).some((p) => p.id === pt)))) return false;
      if (F.chag && !fAny(F.chag, (c) => (sh.auto === "chag" && sh.key === c) || ds.some((d) => dvChag(d).includes(c)))) return false;
      if (F.mef && !fAny(F.mef, (m) => (sh.auto === "mef" && sh.key === m) || ds.some((d) => dvMef(d).includes(m)) || (sh.items || []).some((x) => x.cid === m))) return false;
      for (const k of ["th", "tp"]) if (F[k] && !fAny(F[k], (t) => (sh.auto === "theme" && sh.key === t) || ds.some((d) => dvThemes(d).includes(t)))) return false;
      if (F.q) { const t = textOf(sh), he = heNorm(t), en = t.toLowerCase();
        for (const w of F.q.trim().split(/\s+/)) if (/[א-ת]/.test(w) ? !he.includes(heNorm(w)) : !en.includes(w.toLowerCase())) return false; }
      return true;
    };
    // your sheets as cards; the automatic ones as small bubbles (name, Hebrew, how many divrei Torah)
    const card = (sh) => sh.auto
      ? `<a class="shpill${sh.edited ? " edited" : ""}" href="${sheetHref(sh)}" title="${esc(sh.title)}${sh.he ? ` · ${esc(sh.he)}` : ""}${sh.edited ? " — edited by you" : ""}"><span class="shp-en">${esc(sh.short[0])}</span>${sh.short[1] ? `<span class="shp-he" dir="rtl">${esc(sh.short[1])}</span>` : ""}${sh.edited ? `<span class="shp-ed" aria-label="edited">✎</span>` : ""}<span class="shp-n" aria-label="${sh.n} ${sh.n === 1 ? "dvar" : "divrei"} Torah">${sh.n}</span></a>`
      : `<a class="shcard" href="${sheetHref(sh)}"><span class="sh-t" dir="auto">${esc(sh.title)}</span>${sh.sub ? `<span class="sh-sub" dir="auto">${esc(sh.sub)}</span>` : ""}
          <span class="sh-cnt">${esc(sheetCount(sh))}${sh.u ? ` · ${esc(dvarDate(sh.u))}` : ""}</span></a>`;
    const group = (en, he, list, cls = "") => list.length ? `<div class="saved-group ${cls}"><div class="group-label saved-label"><span class="en">${esc(en)}<small>${list.length}</small></span><span class="he">${esc(he)}</span></div><div class="${cls === "sh-auto" ? "shpills" : "shcards"}">${list.map(card).join("")}</div></div>` : "";
    const draw = () => {
      const own = F.kind === "auto" || F.kind === "edited" ? [] : ownSheets().sort((a, b) => (b.u || b.t) - (a.u || a.t)).filter(match);
      const au = F.kind === "own" ? [] : live.filter((a) => (F.kind !== "edited" || a.edited) && match(a));
      let h = "";
      if (F.kind !== "auto") h += own.length ? group("Your sheets", "הדפים שלך", own) : !ownSheets().length && F.kind === "own" ? `<p class="empty">No sheets yet — “＋ New sheet”, or ＋ beside a dvar Torah.</p>` : "";
      if (F.kind !== "own") {
        for (const s of bookOrder().filter((x) => book(x).section === "torah")) h += group(`${book(s).en} — Parshiot`, `${book(s).he} — פרשיות`, au.filter((a) => a.auto === "parsha" && a.sefer === s), "sh-auto");
        h += group("Haftarot", "הפטרות", au.filter((a) => a.auto === "haft"), "sh-auto");
        for (const sec of INDEX.sections.filter((x) => x.id !== "torah")) h += group(sec.en, sec.he, au.filter((a) => a.auto === "bk" && a.sec === sec.id), "sh-auto");
        for (const [g, en, he] of CHAG_GROUPS) h += group(en, he, au.filter((a) => a.auto === "chag" && a.cg === g), "sh-auto");
        h += group("Meforshim explained", "ביאורים במפרשים", au.filter((a) => a.auto === "mef"), "sh-auto");
        h += group("Introductions", "פתיחות", au.filter((a) => a.auto === "intro"), "sh-auto");
        h += group("Your topics", "נושאים", au.filter((a) => a.auto === "theme" && kindOf(a.key) === "topic"), "sh-auto");
        h += group("Your methods", "דרכים", au.filter((a) => a.auto === "theme" && kindOf(a.key) !== "topic"), "sh-auto");
        h += group("Sefarim", "ספרים", au.filter((a) => a.auto === "sefer"), "sh-auto");
        if (!live.length && F.kind === "auto") h += `<p class="empty">The automatic sheets fill themselves from your divrei Torah: tag them with a parsha, a festival or fast, the meforash they explain, or as an introduction.</p>`;
      }
      $("#shResults").innerHTML = h || `<p class="empty">${sheets.length || live.length ? "Nothing matches." : "No sheets yet. Make one with “＋ New sheet”, or tap ＋ beside a dvar Torah. Automatic sheets appear here for each parsha, festival and fast, the haftarot, each meforash explained and the introductions, from your divrei Torah’s tags."}</p>`;
    };
    draw();
    let t = 0;
    $("#shQ").addEventListener("input", (e) => { F.q = e.target.value; clearTimeout(t); t = setTimeout(draw, 150); });
    $$(".sp-filters select", app).forEach((sel) => sel.addEventListener("change", () => { F[sel.dataset.f] = sel.value; draw(); }));
    $(".sp-chips", app).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; F.kind = b.dataset.v; $$(".sp-chips button", app).forEach((x) => x.classList.toggle("on", x === b)); draw(); });
    $(".sp-clear", app).addEventListener("click", () => { Object.keys(F).forEach((k) => (F[k] = "")); renderSheetsPage(); });
    $(".sh-new", app).addEventListener("click", () => { const sh = makeSheet("New sheet"); SHEET_EDIT = sh.id; location.hash = `#sheet-${sh.id}`; });
  }
  function makeSheet(title, items = []) {
    const now = Date.now(), sh = { id: newId(), title, items: [], t: now, u: now };
    for (const x of items) sheetAdd(sh, x);
    sheets.push(sh); saveSheets(); return sh;
  }
  /* ── putting things on a sheet: a small menu of your sheets (the newest first), or a new one ── */
  function sheetMenu(anchor, items) {
    $$(".sh-pop").forEach((x) => x.remove());
    sheetsTidy();
    const has = (sh) => items.every((x) => sheetHas(sh, x));
    const list = ownSheets().sort((a, b) => (b.u || b.t) - (a.u || a.t)).concat(sheets.filter((x) => x.auto).sort((a, b) => (b.u || b.t) - (a.u || a.t)));
    const pop = document.createElement("div"); pop.className = "sh-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Add to a sheet");
    pop.innerHTML = `<div class="sh-pop-h">Add ${items.length > 1 ? `${items.length} things` : "it"} to a sheet <span class="he">הוסף לדף</span><button type="button" class="sh-pop-x" aria-label="Close">×</button></div>
      <div class="sh-pop-l">${list.map((sh) => `<button type="button" data-sid="${sh.id}"${has(sh) ? ' class="in"' : ""}><span dir="auto">${esc(sh.title)}</span><small>${has(sh) ? "✓ on it" : esc(sheetCount(sh))}${sh.auto ? " · automatic, edited" : ""}</small></button>`).join("") || `<p class="sh-pop-e">No sheets yet.</p>`}</div>
      <form class="sh-pop-n"><input type="text" placeholder="A new sheet’s name" aria-label="A new sheet’s name" dir="auto" enterkeyhint="done"><button type="submit">＋ New</button></form>`;
    document.body.append(pop);
    const r = anchor.getBoundingClientRect(), w = Math.min(320, innerWidth - 16);
    pop.style.width = w + "px";
    if (innerWidth <= 560) pop.classList.add("sheet-bottom");
    else { pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px"; const below = r.bottom + 6; pop.style.top = (below + 320 < innerHeight ? below : Math.max(8, r.top - 326)) + "px"; }
    const add = (sh) => {
      const r = items.map((x) => sheetAdd(sh, x)), added = r.filter((x) => x !== "there").length;
      if (added) { sh.u = Date.now(); saveSheets(sh); }
      close();
      toast(!added ? `Already on “${sh.title}”` : r.includes("joined") && !r.includes("added") ? `Joined to the pesukim on “${sh.title}”` : r.includes("there") ? `Added to “${sh.title}” — what was already there wasn't added again` : `Added to “${sh.title}”`);
    };
    const close = () => { pop.remove(); document.removeEventListener("pointerdown", out, true); };
    const out = (e) => { if (!pop.contains(e.target) && e.target !== anchor) close(); };
    setTimeout(() => document.addEventListener("pointerdown", out, true), 0);
    pop.addEventListener("click", (e) => {
      if (e.target.closest(".sh-pop-x")) { close(); return; }
      const b = e.target.closest("[data-sid]"); if (b) add(sheets.find((x) => x.id === b.dataset.sid));
    });
    $(".sh-pop-n", pop).addEventListener("submit", (e) => { e.preventDefault(); const name = $(".sh-pop-n input", pop).value.trim() || "New sheet"; const sh = makeSheet(name); add(sh); });
    const first = $(".sh-pop-l button", pop) || $(".sh-pop-n input", pop); if (first && innerWidth > 560) first.focus();
  }
  /* ── a sheet: read it, edit it (cleanly, in place), print it or export it ── */
  let SHEET_EDIT = null;
  const SHEET_DF = { q: "", sec: "", sefer: "", sf: "", parsha: "", c: "", v: "", rabbi: "", th: "", chag: "", mef: "", intro: "" };
  const LINK_DF = { q: "", sec: "", sefer: "", sf: "", parsha: "", c: "", v: "", rabbi: "", th: "", chag: "", mef: "", intro: "" };   // (linking to a dvar Torah)   // (the filters of "＋ Dvar Torah", kept while you're here)
  // a pasuk's or a comment's HTML kept to bold, italic and underline (no footnotes, links or classes)
  function inlineOnly(h) {
    const t = richHolder(h || "");
    t.querySelectorAll("sup, .footnote, script, style").forEach((x) => x.remove());
    [...t.querySelectorAll("*")].reverse().forEach((el) => {
      const tag = el.tagName.toLowerCase();
      if (["b", "strong", "i", "em", "u", "br"].includes(tag)) { [...el.attributes].forEach((a) => el.removeAttribute(a.name)); return; }
      if (el.matches(".pq, .qt, .q, .dt-qt")) { [...el.attributes].forEach((a) => el.removeAttribute(a.name)); el.className = "q"; return; }   // a quote stays one
      el.replaceWith(...el.childNodes);
    });
    return t.innerHTML.replace(/\s+/g, " ").trim();
  }
  const nextPasuk = (s, c, v) => (v < book(s).verses[c - 1] ? { c, v: v + 1 } : { c: c + 1, v: 1 });
  function pesukimOf(x) {
    const out = [], end = { c: x.c2 || x.c, v: x.v2 || x.v }; let at = { c: x.c, v: x.v };
    for (let n = 0; n < 400 && at.c <= book(x.s).verses.length; n++) { out.push(at); if (at.c === end.c && at.v === end.v) break; if (at.c > end.c) break; at = nextPasuk(x.s, at.c, at.v); }
    return out;
  }
  const shRangeEn = (x) => { const e = { c: x.c2 || x.c, v: x.v2 || x.v }; return `${book(x.s).en} ${x.c}:${x.v}${e.c !== x.c ? `–${e.c}:${e.v}` : e.v !== x.v ? `–${e.v}` : ""}`; };
  async function sheetLoad(items) {
    const jobs = [];
    for (const x of items) {
      if (x.k === "p" && INDEX.books[x.s]) jobs.push(loadText(x.s));
      else if (x.k === "c" && commMeta(x.cid)) { jobs.push(loadComm(x.cid, x.s)); if (commMeta(x.cid).enDir) jobs.push(loadCommEn(x.cid, x.s)); if (x.cid === "midrash") jobs.push(fetchJSON(msecUrl(x.s))); if (settings.redQuotes !== false) jobs.push(fetchJSON(pqUrl(x.s)).catch(() => null)); }
      else if (x.k === "i" && commMeta(x.cid) && commMeta(x.cid).introDir) jobs.push(fetchJSON(commMeta(x.cid).introDir + x.s + ".json"));
    }
    await Promise.allSettled(jobs);
  }
  // what an item says, ready to show: {kind, ref (Hebrew), refEn, rows [{he, en}], dt}
  function sheetItemData(x, withEn = true) {
    if (x.k === "dt") { const d = divrei.find((y) => y.id === x.id); return d ? { kind: "dt", d } : null; }
    if (x.k === "h") return { kind: "h", text: x.text || "" };
    if (x.k === "n") return { kind: "n", html: x.html || "" };
    if (x.part && (x.k === "p" || x.k === "c")) {
      // a part of a pasuk or of a comment (the owner, 16 Dec 2026): its words, with the place
      const whole = sheetItemData(Object.assign({}, x, { part: null }), false); if (!whole) return null;
      return Object.assign({}, whole, { part: true, badge: (whole.badge || "") + " · חלק", rows: [{ he: esc(x.part), en: "" }] });
    }
    if (x.k === "p") {
      const t = resolved.get(textUrl(x.s)); if (!t) return null;
      const ps = pesukimOf(x), one = ps.every((y) => y.c === ps[0].c);
      const ref = blockRef({ kind: "verse", s: x.s, items: ps, first: ps[0], last: ps[ps.length - 1] }).plain;
      // (your Hebrew and English for a pasuk — this sheet's own, or yours everywhere — in place of the source's)
      const pMine = (y) => { const k = `p:${x.s}:${y.c}:${y.v}`, o = x.ov && x.ov[k] || {}, tx = myTx[k]; return { he: o.he || myHeOf(k) || "", en: o.en || (tx && tx.en ? myTxHTML(tx) : "") }; };
      return { kind: "p", ref, refEn: shRangeEn(x), badge: ps.length > 1 ? "פסוקים" : "פסוק", loc: ref.replace(/^\(|\)$/g, "").replace(/, /, " "),
        rows: ps.map((y) => { const my = pMine(y); return { n: ps.length > 1 ? `${one ? "" : plainGem(y.c) + ":"}${plainGem(y.v)}` : "", c: y.c, v: y.v, he: my.he ? inlineOnly(my.he) : esc(htmlToText(heText((t.he[y.c - 1] || [])[y.v - 1] || ""))),
          en: !withEn ? "" : my.en ? inlineOnly(my.en) : inlineOnly((t.en[y.c - 1] || [])[y.v - 1] || "").replace(/<\/?(b|strong)>/g, "").replace(/(<br>\s*){2,}/g, "<br>").replace(/^(<br>\s*)+|(<br>\s*)+$/g, "") }; }) };
    }
    if (x.k === "c") {
      const m = commMeta(x.cid); if (!m) return null;
      if (!resolved.get(commUrl(x.cid, x.s))) return null;
      const cd = commData(x), ok = `c:${x.cid}:${x.s}:${x.c}:${x.v}:${x.i}`, ov = (x.ov && x.ov[ok]) || {}, he = ov.he || cd.he; if (!he) return null;
      const en = withEn ? (ov.en ? myTxHTML({ en: ov.en, h: 1 }) : cd.en || "") : "";
      const dh = dhOf(he);
      const sec = x.cid === "midrash" ? msecOf(x.s, x.c, x.v, x.i) : null;
      return { kind: "c", ref: blockRef({ kind: "comm", s: x.s, c: x.c, v: x.v, cid: x.cid, dh, sec }).plain, refEn: `${cmEn(m, x.s)} on ${refEn(x.s, x.c, x.v)}`,
        badge: cmHe(m, x.s), loc: `${sec ? sec + " · " : ""}על ${book(x.s).he} ${plainGem(x.c)}:${plainGem(x.v)}`,
        rows: [{ he: inlineOnly(markQuotes(heComm(he), pqOf(x.cid, x.s, x.c, x.v, x.i))), en: enLeadHTML(inlineOnly(en), "iso") }] };
    }
    if (x.k === "i") {
      const m = commMeta(x.cid); if (!m || !m.introDir) return null;
      const d = resolved.get(m.introDir + x.s + ".json"), sc = d && d.find((y) => y.key === x.key); if (!sc) return null;
      return { kind: "c", ref: `${introName(m)}${sc.parsha ? `, ${ptagLabel(sc.parsha)[1]}` : ` ${book(x.s).he}`}`, refEn: `${cmEn(m, x.s)} · Introduction`,
        badge: cmHe(m, x.s), loc: `הקדמה${sc.parsha ? ` · ${ptagLabel(sc.parsha)[1]}` : ` · ${book(x.s).he}`}`,
        rows: [{ he: inlineOnly(heComm(sc.he_p[x.p] || "")), en: withEn ? inlineOnly((sc.en_p || [])[x.p] || "") : "" }] };
    }
    return null;
  }
  /* "our Parsha", in a sheet only (the owner, 16 Dec 2026: "add option to replace, only in a sheet, Parshat X in the
     sheet's divrei Torah (or just X) with 'our Parsha'"): the sheet's own parshiot — 1: "Parshat Vayechi" / "פרשת ויחי"
     → our Parsha / פרשתנו; 2: and "Vayechi" by itself too. The divrei Torah themselves are not changed. */
  let OURP = store.get("ourp", {});
  const ourpKey = (sh) => sh.id || `${sh.auto}:${sh.key}`;
  const ourpOf = (sh) => (sh ? OURP[ourpKey(sh)] || 0 : 0);
  const ourpFor = (sh) => { const mode = ourpOf(sh); if (!mode) return null; const ps = [...sheetContext(sh).ps].map(parshaById).filter(Boolean); return ps.length ? { mode, ps } : null; };
  let OURP_NOW = null;                                   // {ps: [parshiot], mode} while a sheet is drawn
  function ourParsha(html, op) {
    if (!op || !op.mode || !op.ps.length) return html;
    const L = (w) => tlLoose(w.replace(/[^A-Za-z]/g, "")).replace(/s/g, "t");
    const names = op.ps.map((p) => ({ en: L(p.en), he: p.he.replace(/["״׳']/g, "") }));
    const box = richHolder(html), w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let n;
    const nodes = []; while ((n = w.nextNode())) nodes.push(n);
    const PRE = "(?:[Tt]he\\s+)?(?:[Pp]arshat|[Pp]arshas|[Pp]arashat|[Pp]arashas|[Pp]arasha|[Pp]arsha|[Ss]idra|[Ss]edra)";
    for (const t of nodes) {
      let d = t.data;
      // English: "Parshat X" (X one or two words), and X alone
      d = d.replace(new RegExp(`\\b${PRE}\\s+([A-Z][A-Za-z'’-]*(?:[\\s-][A-Z][A-Za-z'’-]*)?)`, "g"), (m0, x) => {
        const ws = x.split(/[\s-]+/);
        for (let k = ws.length; k >= 1; k--) { const head = ws.slice(0, k).join(" "); if (names.some((nm) => nm.en && nm.en === L(head))) return "our Parsha" + x.slice(x.indexOf(ws[k - 1]) + ws[k - 1].length); }
        return m0;
      });
      if (op.mode === 2) d = d.replace(/\b[A-Z][A-Za-z'’]*(?:[\s-][A-Z][A-Za-z'’]*)?/g, (x) => { const ws = x.split(/[\s-]+/); for (let k = ws.length; k >= 1; k--) { if (names.some((nm) => nm.en && nm.en === L(ws.slice(0, k).join(" ")))) return "our Parsha" + x.slice(x.indexOf(ws[k - 1]) + ws[k - 1].length); } return x; });
      // Hebrew: פרשת X → פרשתנו
      for (const nm of names) d = d.replace(new RegExp(`(?<![א-ת])([ובלמה]?)פרשת(?:\\s+השבוע,?)?\\s+${nm.he.replace(/\s+/g, "[\\s־-]+")}(?![א-ת])`, "g"), "$1פרשתנו");
      // (at the start of a sentence: Our Parsha)
      d = d.replace(/(^|[.!?]\s+|\n\s*)our Parsha/g, "$1Our Parsha");
      if (/^\s*our Parsha/.test(d) && !/[A-Za-z0-9,;:]\s*$/.test((t.previousSibling && t.previousSibling.textContent) || "")) d = d.replace(/^(\s*)our Parsha/, "$1Our Parsha");
      if (d !== t.data) t.data = d;
    }
    return box.innerHTML;
  }
  function sheetItemHTML(x, idx) {
    const it = sheetItemData(x); if (!it) return `<section class="sh-it sh-missing">Something that isn’t here any more (a dvar Torah deleted, or a source not loaded).</section>`;
    if (it.kind === "h") return `<h2 class="sh-h" dir="auto"><span>${esc(it.text)}</span></h2>`;
    if (it.kind === "n") return htmlToText(it.html) ? `<div class="sh-it sh-note dvar-body">${it.html}</div>` : "";
    if (it.kind === "dt") {
      const d = it.d, [oe, oh] = onLabel(d.on);
      return `<section class="sh-it sh-dt" data-id="${d.id}"><div class="sh-dt-k">Dvar Torah <span class="he">דבר תורה</span></div><h2 class="sh-dt-t" dir="auto"><a href="#dvar-${d.id}">${esc(dvTitle(d))}</a></h2>
          ${dvRabbisOf(d).length || oe ? `<div class="sh-meta">${dvRabbisOf(d).length ? `<span dir="auto">${dvRabbisOf(d).map(esc).join(" · ")}</span>` : ""}${oe ? `<span class="en">${esc(oe)}</span><span class="he">${esc(oh)}</span>` : ""}</div>` : ""}
          <div class="dvar-body">${isoMergeHTML(ourParsha(linkRich(d.html || plainToRich(d.text), d.src || [], d.qs || []), OURP_NOW))}</div></section>`;
    }
    return `<section class="sh-it sh-src sh-${it.kind}"${idx != null ? ` data-i="${idx}"` : ""}><header class="sh-src-h" dir="rtl"><span class="sh-badge">${esc(it.badge || "")}</span><span class="sh-loc">${esc(it.loc || it.ref)}</span><span class="sh-refen" dir="ltr">${esc(it.refEn)}</span></header>
        ${it.rows.map((r) => `<div class="sh-row"${r.c ? ` data-c="${r.c}" data-v="${r.v}"` : ""}>${r.n ? `<span class="sh-num" aria-hidden="true">${esc(r.n)}</span>` : ""}<div class="sh-txt"><p class="sh-he" dir="rtl">${r.he}</p>${r.en ? `<p class="sh-en" dir="ltr">${r.en}</p>` : ""}</div></div>`).join("")}</section>`;
  }
  // a compact line for an item while editing (dvar Torah, pesukim, comment)
  function sheetItemBrief(x) {
    if (x.k === "dt") { const d = divrei.find((y) => y.id === x.id); return d ? `<span class="sb-k">Dvar Torah</span> <b dir="auto">${esc(dvTitle(d))}</b>${dvRabbisOf(d).length ? ` <span dir="auto">· ${esc(dvRabbisOf(d).join(" · "))}</span>` : ""}` : `<span class="sb-k">A dvar Torah that isn’t here any more</span>`; }
    const it = sheetItemData(x, false); if (!it) return `<span class="sb-k">Not loaded</span>`;
    const he = htmlToText(it.rows.map((r) => r.he).join(" ")).slice(0, 140);
    return `<span class="sb-k">${x.k === "p" ? "Pesukim" : x.k === "i" ? "Introduction" : "Meforash"}</span> <span class="he" dir="rtl">${esc(it.ref)}</span> <span class="sb-he" dir="rtl">${esc(he)}${he.length >= 140 ? "…" : ""}</span>`;
  }
  async function renderSheetPage(r) {
    leavePages(); setPicker(null); divreiReady(); sheetsTidy();
    const app = $("#app");
    let sh = r.auto ? null : sheets.find((x) => x.id === r.id);
    const gen = r.auto ? autoSheets().find((x) => x.auto === r.auto && x.key === r.key) : sh && sh.auto ? autoSheets().find((x) => x.auto === sh.auto && x.key === sh.key) : null;
    if (r.auto) sh = (gen && autoOverride(gen)) || gen;
    if (!sh) { app.innerHTML = `<div class="saved-page">${savedTabs("dt")}${dtSub("sh")}<p class="empty">That sheet isn’t here (it may have been deleted, or made on another device).</p></div>`; return; }
    const pure = !sh.id, edited = !!(sh.id && sh.auto);          // an automatic sheet as made / your edited version of one
    document.title = `${sh.title} — Tanach Reader`;
    app.innerHTML = `<div class="saved-page">${savedTabs("dt")}${dtSub("sh")}<div class="loading" style="padding:30px 0">טוען…</div></div>`;
    await sheetLoad(sh.items || []);
    if (current.view !== "sheet" || (r.auto ? current.auto !== r.auto || current.key !== r.key : current.id !== r.id)) return;
    if (sh.id && SHEET_EDIT === sh.id) { sheetEdit(sh, gen); return; }
    OURP_NOW = ourpFor(sh);
    const hasP = sheetContext(sh).ps.size > 0;
    // divrei Torah that belong on an edited automatic sheet but aren't on it (and weren't taken off it)
    let more = edited && gen ? gen.items.filter((x) => x.k === "dt" && !sheetHas(sh, x) && !(sh.skip || []).includes(x.id)) : [];
    // (new divrei Torah that belong here go onto your edited version by themselves — the owner, 16 Dec 2026: "new divrei
    //  Torah should also be added to this sheet"; one you took off stays off)
    if (more.length) { for (const x of more) sheetAdd(sh, x); sh.u = Date.now(); saveSheets(sh); toast(`${more.length} new ${more.length === 1 ? "dvar" : "divrei"} Torah added to your sheet`); more = []; }
    app.innerHTML = `<div class="saved-page">${savedTabs("dt")}${dtSub("sh")}
        <article class="sheet">
          <div class="dvar-top"><a href="#sheets" class="dvar-back">← Sheets</a>
            <span class="dvar-tools"><button type="button" class="sh-edit">Edit</button>${hasP ? `<button type="button" class="sh-ourp${OURP_NOW ? " on" : ""}" aria-haspopup="menu" title="Write “our Parsha” for this sheet’s parsha, in its divrei Torah — here only">${OURP_NOW ? "✓ " : ""}Our parsha</button>` : ""}<button type="button" class="sh-export" aria-haspopup="menu">Export ▾</button>${edited ? `<button type="button" class="sh-reset" title="Throw away your changes: the sheet made by itself again">Undo my edits</button>` : pure ? "" : `<button type="button" class="sh-del">Delete</button>`}</span></div>
          <header class="sh-head"><h1 dir="auto">${esc(sh.title)}</h1>${sh.he ? `<div class="sh-he-t">${esc(sh.he)}</div>` : ""}
          ${sh.sub ? `<div class="sh-subt" dir="auto">${esc(sh.sub)}</div>` : ""}</header>
          ${pure ? `<p class="sh-autonote">Made by itself from your divrei Torah’s tags — every one that belongs. Edit it and your version takes its place here.</p>` : edited ? `<p class="sh-autonote">Your edited version of the automatic sheet.</p>` : ""}
          ${more.length ? `<div class="sh-more"><span>${more.length} more ${more.length === 1 ? "dvar" : "divrei"} Torah ${more.length === 1 ? "belongs" : "belong"} here: ${more.slice(0, 3).map((x) => { const d = divrei.find((y) => y.id === x.id); return d ? `“${esc(dvTitle(d))}”` : ""; }).filter(Boolean).join(", ")}${more.length > 3 ? "…" : ""}</span><button type="button" class="sh-addmore">＋ Add ${more.length === 1 ? "it" : "them"}</button></div>` : ""}
          ${(sh.items || []).length ? (sh.items || []).map((x, k) => sheetItemHTML(x, k)).join("") : `<p class="empty">${pure ? "Nothing here yet." : "Nothing on it yet — tap Edit to add divrei Torah, pesukim, headings and notes; or ＋ beside a dvar Torah, a favourite, or in copy mode."}</p>`}
        </article></div>`;
    $$(".sh-dt", app).forEach((sec) => { const d = divrei.find((x) => x.id === sec.dataset.id); if (d) wireDvarSources(sec, d); });
    /* the sheet's outline (the owner, 20 Dec 2026: "add to each sheet an outline to jump to pesukim, meforshim and each
       dvar Torah"): its headings, its pesukim and meforshim, its divrei Torah — at the side, as a dvar Torah's subheadings */
    { const art = $(".sheet", app);
      if (art) dvAside(app, art, {
        items: () => [...art.querySelectorAll(".sh-h, .sh-src, .sh-dt")],
        labelOf: (el) => el.matches(".sh-h") ? [el.textContent.trim(), "as-h"]
          : el.matches(".sh-dt") ? [((el.querySelector(".sh-dt-t") || el).textContent || "").trim(), "as-dt"]
          : [`${((el.querySelector(".sh-badge") || {}).textContent || "").trim()} ${((el.querySelector(".sh-loc") || {}).textContent || "").trim()}`.trim(), el.matches(".sh-p") ? "as-p" : "as-c"],
      }); }
    /* a dibbur hamatchil or a pasuk on the sheet: tap its Hebrew or its English and you're editing it, as in its pop up —
       your changes for this sheet only, or everywhere (the owner, 20 Dec 2026) */
    const article = $(".sheet", app);
    if (article) article.addEventListener("click", (e) => {
      const col = e.target.closest(".sh-src .sh-he, .sh-src .sh-en"); if (!col || e.target.closest("a, button")) return;
      const sl = getSelection(); if (sl && !sl.isCollapsed && col.contains(sl.anchorNode)) return;      // (words being selected, to copy)
      const sec = col.closest(".sh-src"), x0 = (sh.items || [])[+sec.dataset.i];
      if (!x0 || x0.part || (x0.k !== "c" && x0.k !== "p")) return;
      const row = col.closest(".sh-row"), c = x0.k === "p" ? +row.dataset.c : x0.c, v = x0.k === "p" ? +row.dataset.v : x0.v;
      if (!c || !v) return;
      let node = null, off = 0;
      if (document.caretPositionFromPoint) { const cp = document.caretPositionFromPoint(e.clientX, e.clientY); if (cp) { node = cp.offsetNode; off = cp.offset; } }
      else if (document.caretRangeFromPoint) { const rr = document.caretRangeFromPoint(e.clientX, e.clientY); if (rr) { node = rr.startContainer; off = rr.startOffset; } }
      const pl = node && col.contains(node) ? dvPlaceOf(col, node, off) : null;
      const el = document.createElement("div"); el.className = x0.k === "p" ? "pg-pasuk" : "pg-c";
      Object.assign(el.dataset, x0.k === "p" ? { s: x0.s, c, v } : { cid: x0.cid, s: x0.s, c: x0.c, v: x0.v, i: x0.i });
      let cur = x0;
      const same = (y) => y.k === cur.k && y.s === cur.s && (y.k === "c" ? y.cid === cur.cid && y.c === cur.c && y.v === cur.v && y.i === cur.i : (([a, b]) => a <= pSpan(cur)[0] && pSpan(cur)[1] <= b)(pSpan(y)));
      const SHX = {
        get x() { return cur; },
        save() {
          if (!sh.id) {                     // (a sheet made by itself: your own version of it, in its place, holds the change)
            const now = Date.now(), o = { id: newId(), auto: sh.auto, key: sh.key, title: sh.title, he: sh.he, items: [], t: now, u: now };
            for (const y of sh.items) sheetAdd(o, y);
            const k = sh.items.indexOf(cur), tgt = o.items.length === sh.items.length && o.items[k] && same(o.items[k]) ? o.items[k] : o.items.find(same);
            if (tgt) { if (cur.ov) tgt.ov = cur.ov; cur = tgt; }
            sheets.push(o); sh = o;
          }
          sh.u = Date.now(); saveSheets(sh);
        },
        done() { renderSheetPage(r); },
      };
      commPopup(el, { sheet: SHX, at: { side: col.classList.contains("sh-en") ? "en" : "he", pl } });
    });
    $(".sh-edit", app).addEventListener("click", () => {
      if (pure) {                                                // your own version of it, in its place
        const now = Date.now(), o = { id: newId(), auto: sh.auto, key: sh.key, title: sh.title, he: sh.he, items: [], t: now, u: now };
        for (const x of sh.items) sheetAdd(o, x);
        sheets.push(o); saveSheets(); SHEET_EDIT = o.id;
      } else SHEET_EDIT = sh.id;
      renderSheetPage(r);
    });
    if (edited) $(".sh-reset", app).addEventListener("click", (e) => { if (!confirmInline(e.currentTarget, "Undo all your edits? Tap again")) return; sheets = sheets.filter((x) => x.id !== sh.id); saveSheets(); toast("Back to the automatic sheet"); renderSheetPage({ auto: sh.auto, key: sh.key }); });
    else if (!pure) $(".sh-del", app).addEventListener("click", (e) => { if (!confirmInline(e.currentTarget, "Delete the sheet? Tap again")) return; sheets = sheets.filter((x) => x.id !== sh.id); saveSheets(); toast("Sheet deleted"); location.hash = "#sheets"; });
    if (more.length) $(".sh-addmore", app).addEventListener("click", () => { for (const x of more) sheetAdd(sh, x); sh.u = Date.now(); saveSheets(sh); renderSheetPage(r); });
    $(".sh-export", app).addEventListener("click", (e) => exportMenu(e.currentTarget, sh));
    const ob = $(".sh-ourp", app);
    if (ob) ob.addEventListener("click", () => {
      $$(".sh-pop").forEach((x) => x.remove());
      const cur = ourpOf(sh), ps = [...sheetContext(sh).ps].map(parshaById).filter(Boolean), p0 = ps[0];
      const pop = document.createElement("div"); pop.className = "sh-pop sh-ourpop"; pop.setAttribute("role", "menu");
      pop.innerHTML = `<div class="sh-pop-h">Our parsha <span class="he">פרשתנו</span><button type="button" class="sh-pop-x" aria-label="Close">×</button></div>
        <p class="sh-pop-n">In this sheet only — the divrei Torah themselves stay as they are.</p>
        <div class="sh-pop-l">${[[0, "As written", "Nothing changed"], [1, `“Parshat ${p0 ? p0.en : "…"}” → “our Parsha”`, `and פרשת ${p0 ? p0.he : "…"} → פרשתנו`], [2, `…and “${p0 ? p0.en : "…"}” by itself too`, "Every mention of the parsha's name"]].map(([v, a, b]) => `<button type="button" data-op="${v}" class="${cur === v ? "on" : ""}"><span>${cur === v ? "✓ " : ""}${esc(a)}</span><small>${esc(b)}</small></button>`).join("")}</div>`;
      document.body.append(pop);
      const r0 = ob.getBoundingClientRect(), w = Math.min(320, innerWidth - 16); pop.style.width = w + "px";
      if (innerWidth <= 560) pop.classList.add("sheet-bottom"); else { pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r0.right - w)) + "px"; pop.style.top = (r0.bottom + 6) + "px"; }
      const close = () => { pop.remove(); document.removeEventListener("pointerdown", out, true); };
      const out = (e) => { if (!pop.contains(e.target) && e.target !== ob) close(); };
      setTimeout(() => document.addEventListener("pointerdown", out, true), 0);
      pop.addEventListener("click", (e) => {
        if (e.target.closest(".sh-pop-x")) { close(); return; }
        const b = e.target.closest("[data-op]"); if (!b) return;
        const v = +b.dataset.op; if (v) OURP[ourpKey(sh)] = v; else delete OURP[ourpKey(sh)];
        store.set("ourp", OURP); close(); renderSheetPage(r);
      });
    });
  }
  /* suggestions while editing a sheet (the owner, 11 Dec 2026: "other divrei Torah that quote a possuk or mefaresh
     from that parsha"): what the sheet is about — its parshiot (its divrei Torah's tags, its pesukim and comments, an
     automatic parsha sheet's own), sefarim, festivals, meforshim and the very sources on it — and the divrei Torah not on
     it, scored: on one of its parshiot, quoting a source on it, quoting a pasuk or meforash in one of its parshiot, the
     same festival or meforash, the same sefer */
  function sheetContext(sh) {
    const C = { ps: new Set(), hs: new Set(), sefs: new Set(), chag: new Set(), mef: new Set(), th: new Set(), tp: new Set(), keys: new Set(), dts: new Set() };
    if (sh.auto === "parsha") C.ps.add(sh.key); else if (sh.auto === "chag") C.chag.add(sh.key); else if (sh.auto === "mef") C.mef.add(sh.key); else if (sh.auto === "theme") (kindOf(sh.key) === "topic" ? C.tp : C.th).add(sh.key);
    for (const x of sh.items || []) {
      if (x.k === "dt") {
        const d = divrei.find((y) => y.id === x.id); if (!d) continue; C.dts.add(d.id);
        for (const t of dvPtags(d.on)) (ptagH(t) ? C.hs : C.ps).add(String(t).split(":")[0]);
        dvChag(d).forEach((c) => C.chag.add(c)); dvMef(d).forEach((m) => C.mef.add(m)); dvMethods(d).forEach((t) => C.th.add(t)); dvTopics(d).forEach((t) => C.tp.add(t));
        const s = onSefer(d.on || {}); if (s) C.sefs.add(s); dvBks(d.on).forEach((b) => C.sefs.add(b));
        for (const y of d.src || []) C.keys.add(srcKey(y));
      } else if (x.s && INDEX.books[x.s]) {
        C.sefs.add(x.s);
        const at = x.k === "p" ? pesukimOf(x) : x.c ? [{ c: x.c, v: x.v || 1 }] : [];
        for (const y of at) { if (x.k === "p") C.keys.add(`p:${x.s}:${y.c}:${y.v}`); parshiotAt(x.s, y.c, y.v).forEach((p) => C.ps.add(p.id)); }
        if (x.k === "c") C.keys.add(`c:${x.cid}:${x.s}:${x.c}:${x.v}:${x.i}`);
      }
    }
    return C;
  }
  /* why a dvar Torah is offered for a sheet, strongest first (the owner, 17 Dec 2026: "topic should always take precedent
     over theme in recommendations for sheets, split recommendations into reasons eg, same parsha, sefer, theme, topic") */
  const SUG_WHY = [["tp", "The same topic", "אותו נושא"], ["ps", "The same parsha", "אותה פרשה"], ["src", "Quotes the same sources", "אותם מקורות"], ["chag", "The same festival or fast", "אותו חג"],
    ["mef", "Explains the same meforash", "מבאר אותו מפרש"], ["th", "The same method", "אותה דרך"], ["intro", "Introductions too", "גם פתיחות"], ["sefer", "The same sefer", "אותו ספר"]];
  function sheetSuggest(sh, max = 12) {
    const C = sheetContext(sh), skip = new Set(sh.skip || []), out = [];
    for (const d of divrei) {
      if (C.dts.has(d.id) || skip.has(d.id)) continue;
      let sc = 0; const why = [], tags = dvPtags(d.on), add = (r, n, t) => { sc += n; why.push({ r, t }); };
      const tp = dvTopics(d).filter((t) => C.tp.has(t)); if (tp.length) add("tp", 9 + tp.length, `On ${tp.map((t) => `“${themeOf(t).name}”`).join(", ")}`);
      const onP = tags.find((t) => !ptagH(t) && C.ps.has(t)); if (onP) add("ps", 5, `On ${ptagLabel(onP)[0]}`);
      const onH = tags.find((t) => ptagH(t) && (C.hs.has(String(t).split(":")[0]) || C.ps.has(String(t).split(":")[0]))); if (onH) add("ps", 3, `On the ${ptagLabel(onH)[0]}`);
      let qs = 0, qWhy = "";
      for (const y of d.src || []) {
        if (C.keys.has(srcKey(y))) { qs += 3; if (!qWhy) qWhy = `Quotes ${srcLabel(y)[0]}, which is on this sheet`; }
        else if (y.s && y.c && C.ps.size && parshiotAt(y.s, y.c, y.v || 1).some((p) => C.ps.has(p.id))) { qs += 2; if (!qWhy) qWhy = `Quotes ${srcLabel(y)[0]}`; }
      }
      if (qs) add("src", Math.min(qs, 8), qWhy);
      const ch = dvChag(d).find((c) => C.chag.has(c)); if (ch && chagOf(ch)) add("chag", 3, `Also ${chagOf(ch)[1]}`);
      const mf = dvMef(d).find((m) => C.mef.has(m)); if (mf && mefOf(mf)) add("mef", 3, `Also explains ${mefOf(mf)[1]}`);
      const tm = dvMethods(d).filter((t) => C.th.has(t)); if (tm.length) add("th", 2, `By ${tm.map((t) => `“${themeOf(t).name}”`).join(", ")}`);
      if (sh.auto === "intro" && (d.on || {}).intro) add("intro", 4, "Also an introduction");
      if (sh.auto === "haft" && tags.some(ptagH)) add("ps", 4, "On a haftarah");
      const s = onSefer(d.on || {}), sf = [s, ...dvBks(d.on)].find((x) => x && C.sefs.has(x)); if (sf && !onP) add("sefer", 1, `On ${book(sf).en}`);
      if (sc) { why.sort((a, b) => SUG_WHY.findIndex((x) => x[0] === a.r) - SUG_WHY.findIndex((x) => x[0] === b.r)); out.push({ d, sc, why, r: why[0].r }); }
    }
    // (a topic shared outranks everything else)
    return out.sort((a, b) => (b.why.some((w) => w.r === "tp") ? 1 : 0) - (a.why.some((w) => w.r === "tp") ? 1 : 0) || b.sc - a.sc || byDv(a.d, b.d)).slice(0, max);
  }
  // editing a sheet: its name and note at the top, each item with ↑ ↓ ✕, headings and notes written in place, things
  // added at the end — saved as you go
  function sheetEdit(sh, gen) {
    const app = $("#app");
    // (on an edited automatic sheet, a dvar Torah you take off isn't offered back as "belongs here")
    const unskip = (id) => { if (sh.skip) sh.skip = sh.skip.filter((x) => x !== id); };
    let saveT = 0; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { sh.u = Date.now(); saveSheets(sh); const st = $(".sh-saved", app); if (st) { st.textContent = "Saved"; setTimeout(() => { if (st.textContent === "Saved") st.textContent = ""; }, 1500); } }, 400); };
    const itemHTML = (x, i) => {
      const n = sh.items.length;
      const ctl = `<span class="she-ctl"><button type="button" data-act="up" aria-label="Move up"${i ? "" : " disabled"}>↑</button><button type="button" data-act="down" aria-label="Move down"${i < n - 1 ? "" : " disabled"}>↓</button><button type="button" data-act="del" aria-label="Remove">✕</button></span>`;
      if (x.k === "h") return `<div class="she-it she-h" data-i="${i}"><input type="text" class="she-hin" value="${esc(x.text || "")}" placeholder="A heading" dir="auto" aria-label="Heading">${ctl}</div>`;
      if (x.k === "n") return `<div class="she-it she-n" data-i="${i}"><div class="she-nw"><div class="she-ntools" role="toolbar" aria-label="Note formatting"><button type="button" data-nc="bold" aria-label="Bold"><b>B</b></button><button type="button" data-nc="italic" aria-label="Italic"><i>I</i></button><button type="button" data-nc="underline" aria-label="Underline"><u>U</u></button><button type="button" data-nq="sel" title="Quote — red and bold; again to take it off (⌘⌥Q)">${iconQuote}</button></div>
          <div class="she-nin dv-rich" contenteditable="true" dir="auto" data-ph="A note — write anything here" role="textbox" aria-multiline="true" aria-label="Note">${x.html || ""}</div></div>${ctl}</div>`;
      return `<div class="she-it" data-i="${i}"><div class="she-b">${sheetItemBrief(x)}</div>${ctl}</div>`;
    };
    const draw = () => {
      app.innerHTML = `<div class="saved-page">${savedTabs("dt")}${dtSub("sh")}
          <div class="sheet sheet-edit">
            <div class="dvar-top"><a href="#sheets" class="dvar-back">← Sheets</a><span class="sh-saved" aria-live="polite"></span><button type="button" class="dv-save sh-done">Done</button></div>
            <input type="text" class="dv-title sh-title-in" value="${esc(sh.title)}" placeholder="The sheet’s name  שם הדף" dir="auto" aria-label="The sheet’s name">
            <input type="text" class="sh-sub-in" value="${esc(sh.sub || "")}" placeholder="A line under it (for whom, when…) — if you like" dir="auto" aria-label="A line under the name">
            <div class="she-list">${sh.items.map(itemHTML).join("") || `<p class="empty">Empty — add things below.</p>`}</div>
            <div class="she-add"><span class="tb-l">Add</span>
              <button type="button" data-add="dt">＋ Dvar Torah</button><button type="button" data-add="p">＋ Pesukim</button><button type="button" data-add="c">＋ Meforash</button><button type="button" data-add="h">＋ Heading</button><button type="button" data-add="n">＋ Note</button></div>
            <div class="she-panel" hidden></div>
            <div class="she-sug"></div>
          </div></div>`;
      wireNotes(); drawSug();
    };
    // suggested divrei Torah, each with ＋
    const drawSug = () => {
      const box = $(".she-sug", app); if (!box) return;
      const list = sheetSuggest(sh);
      // (by why: the same topic, the same parsha, the same sources … the same sefer — each under its strongest reason)
      box.innerHTML = list.length ? `<div class="she-sh">Suggested divrei Torah <span class="he">הצעות</span></div>` + SUG_WHY.map(([r, en, he]) => {
        const g = list.filter((x) => x.r === r); if (!g.length) return "";
        return `<div class="she-sgh">${esc(en)} <span class="he">${esc(he)}</span></div>` + g.map(({ d, why }) => `<button type="button" class="she-pick she-sg" data-sg="${d.id}"><b dir="auto">${esc(dvTitle(d))}</b><small dir="auto">${esc(why.slice(0, 3).map((w) => w.t).join(" · "))}</small><span>＋</span></button>`).join("");
      }).join("") : "";
    };
    // the notes are small editors of their own (wired again whenever the list is redrawn)
    const noteSave = (ed) => { sh.items[+ed.closest(".she-it").dataset.i].html = sanitizeRich(ed.innerHTML); save(); };
    const wireNotes = () => $$(".she-nin", app).forEach((ed) => {
      if (ed.dataset.w) return; ed.dataset.w = "1";
      wireRichEditor(ed, () => {}); ed.addEventListener("input", () => noteSave(ed));
      // its Hebrew quoted by itself (as in a dvar Torah) after a paste and when you leave it
      ed.addEventListener("paste", () => setTimeout(() => { if (quoteAuto() && quoteHebrew(ed)) noteSave(ed); }, 0));
      ed.addEventListener("blur", () => { if (quoteAuto() && quoteHebrew(ed)) noteSave(ed); });
    });
    const drawList = () => { $(".she-list", app).innerHTML = sh.items.map(itemHTML).join("") || `<p class="empty">Empty — add things below.</p>`; wireNotes(); };
    draw();
    app.oninput = (e) => {
      if (e.target.matches(".sh-title-in")) { sh.title = e.target.value.trim() || "Untitled sheet"; document.title = `${sh.title} — Tanach Reader`; save(); }
      else if (e.target.matches(".sh-sub-in")) { sh.sub = e.target.value.trim(); save(); }
      else if (e.target.matches(".she-hin")) { sh.items[+e.target.closest(".she-it").dataset.i].text = e.target.value; save(); }
    };
    // a note's own buttons keep the words selected in it
    app.onpointerdown = app.onmousedown = (e) => { if (e.target.closest(".she-ntools")) e.preventDefault(); };
    app.onclick = (e) => {
      const nb = e.target.closest("[data-nc], [data-nq]");
      if (nb) {
        const ed = $(".she-nin", nb.closest(".she-it")); if (!ed) return;
        if (nb.dataset.nc) { if (!ed.contains(getSelection().anchorNode)) ed.focus(); document.execCommand(nb.dataset.nc); }
        else if (nb.dataset.nq === "he") { if (!quoteHebrew(ed, true)) toast("No Hebrew here that isn't a quote already"); }
        else { const ab = selOffsets(ed); if (!ab) { toast("Select the words to make a quote"); return; } if (toggleQuote(ed, ab[0], ab[1]) != null) reselect(ed, ab[0], ab[1]); }
        noteSave(ed); return;
      }
      if (e.target.closest(".sh-done")) { app.oninput = app.onclick = app.onpointerdown = app.onmousedown = null; SHEET_EDIT = null; clearTimeout(saveT); sh.u = Date.now(); saveSheets(sh); renderSheetPage(sh.auto ? { auto: sh.auto, key: sh.key } : { id: sh.id }); return; }
      const sg = e.target.closest("[data-sg]");
      if (sg) { unskip(sg.dataset.sg); if (sheetAdd(sh, { k: "dt", id: sg.dataset.sg }) !== "there") save(); drawList(); drawSug(); toast("Added to the sheet"); return; }
      const a = e.target.closest("[data-act]");
      if (a) {
        const i = +a.closest(".she-it").dataset.i, act = a.dataset.act;
        if (act === "del") { const [x] = sh.items.splice(i, 1); if (sh.auto && x && x.k === "dt") sh.skip = [...new Set([...(sh.skip || []), x.id])]; }
        else { const j = act === "up" ? i - 1 : i + 1; if (j < 0 || j >= sh.items.length) return; [sh.items[i], sh.items[j]] = [sh.items[j], sh.items[i]]; }
        save(); draw(); const it = $(`.she-it[data-i="${act === "up" ? i - 1 : act === "down" ? i + 1 : Math.min(i, sh.items.length - 1)}"]`, app); if (it) it.scrollIntoView({ block: "nearest" }); return;
      }
      const ad = e.target.closest("[data-add]"); if (!ad) return;
      const panel = $(".she-panel", app), k = ad.dataset.add;
      if (k === "h" || k === "n") {
        sh.items.push(k === "h" ? { k: "h", id: newId(), text: "" } : { k: "n", id: newId(), html: "" }); save(); draw();
        const last = $(`.she-it[data-i="${sh.items.length - 1}"] ${k === "h" ? ".she-hin" : ".she-nin"}`, app); if (last) { last.focus(); last.scrollIntoView({ block: "center" }); }
        return;
      }
      panel.hidden = false;
      if (k === "dt") {
        // the divrei Torah filters — themes, parsha, sefer, festival, meforash, Rabbi, introductions — and the search
        const F = SHEET_DF, all = divrei.slice().sort(byDv);
        const draws = () => {
          const hits = all.filter((d) => onMatches(d, F) && dvTextMatch(d, F.q));
          return hits.length ? `<div class="sp-count">${hits.length} of ${all.length}</div>` + hits.map((d) => {
            const inIt = sheetHas(sh, { k: "dt", id: d.id }), tags = [...dvThemes(d).map((id) => themeOf(id).name), ...dvChag(d).map((c) => (chagOf(c) || [])[1]), ...dvMef(d).map((m) => `Explains ${(mefOf(m) || [])[1]}`), (d.on || {}).intro ? "Introduction" : ""].filter(Boolean);
            return `<button type="button" class="she-pick${inIt ? " in" : ""}" data-dt="${d.id}"><b dir="auto">${esc(dvTitle(d))}</b><small dir="auto">${esc([dvRabbisOf(d).join(" · "), onLabel(d.on)[0]].filter(Boolean).join(" · "))}</small>${tags.length ? `<span class="she-tags">${tags.map((t) => `<span class="dc-tag" dir="auto">${esc(t)}</span>`).join("")}</span>` : ""}<span class="she-pk">${inIt ? "✓" : "＋"}</span></button>`;
          }).join("") : `<p class="empty">${all.length ? "Nothing matches." : "No divrei Torah yet."}</p>`;
        };
        const open = () => {
          panel.innerHTML = `<div class="she-ph">Add divrei Torah <span class="he">הוספת דברי תורה</span><button type="button" class="she-px" aria-label="Close">×</button></div>
            <input type="search" class="she-q" value="${esc(F.q)}" placeholder="Search — title, text, Rabbi, theme…  חיפוש" aria-label="Search your divrei Torah" autocomplete="off">
            ${dvFiltersHTML(F, all, false)}<div class="she-picks">${draws()}</div>`;
          const redraw = () => { $(".she-picks", panel).innerHTML = draws(); };
          dvFiltersWire(panel, F, redraw, open);
          let t = 0; $(".she-q", panel).addEventListener("input", (ev) => { F.q = ev.target.value; clearTimeout(t); t = setTimeout(redraw, 150); });
        };
        open();
        panel.onclick = (ev) => {
          if (ev.target.closest(".she-px")) { panel.hidden = true; return; }
          const b = ev.target.closest("[data-dt]"); if (!b || b.classList.contains("in")) return;
          unskip(b.dataset.dt); if (sheetAdd(sh, { k: "dt", id: b.dataset.dt }) !== "there") save(); b.classList.add("in"); $(".she-pk", b).textContent = "✓";
          drawList(); drawSug();
        };
      } else if (k === "c") mefPanel(panel, sh, async (x) => {
        const res = sheetAdd(sh, x);
        if (res === "there") { toast("That is already on the sheet"); return false; }
        save(); await sheetLoad([x]); drawList(); drawSug(); toast(x.part ? "Added — those words" : "Added"); return true;
      });
      else if (k === "p") pesukimPanel(panel, sh, async (x) => {
        const res = sheetAdd(sh, x);
        if (res === "there") { toast(`${shRangeEn(x)} is already on the sheet`); return false; }
        save(); await sheetLoad([x]); drawList(); drawSug(); toast(res === "joined" ? "Joined to the pesukim already on it" : `Added ${shRangeEn(x)}`); return true;
      });
    };
  }
  /* ── adding pesukim to a sheet (the owner, 12 Dec 2026: "improve searching for pesukim with dropdowns, in sheets"):
     dropdowns (in Hebrew) for the sefer, the parsha (Torah), from perek / pasuk to perek / pasuk, with the pesukim shown
     as you choose; or type a reference, or words of the pasuk (Hebrew or English — found in all of Tanach, this sefer
     first): tap a pasuk found to set the dropdowns to it, ＋ to add it at once. Starts after the sheet's last pesukim
     (else at the sheet's parsha, else where you were reading) and moves on after each add. ── */
  const PK = { s: null };
  function pesukimPanel(panel, sh, add) {
    const B = (s) => book(s), V = (s, c) => B(s).verses[c - 1] || 1;
    // where to start
    let st = null;
    const lastP = [...(sh.items || [])].reverse().find(isP);
    if (lastP) { const e = { c: lastP.c2 || lastP.c, v: lastP.v2 || lastP.v }, n = nextPasuk(lastP.s, e.c, e.v); st = n.c <= B(lastP.s).verses.length ? { s: lastP.s, c: n.c, v: n.v } : { s: lastP.s, c: e.c, v: e.v }; }
    else if (PK.s && INDEX.books[PK.s.s]) st = PK.s;
    else if (sh.auto === "parsha") { const p = parshaById(sh.key); if (p) st = { s: p.range[0], c: p.range[1], v: p.range[2] }; }
    if (!st) { const l = store.get("last", null); st = l && INDEX.books[l.s] ? { s: l.s, c: l.c || 1, v: l.v || 1 } : { s: "genesis", c: 1, v: 1 }; }
    const P = { s: st.s, c1: st.c, v1: st.v, c2: st.c, v2: st.v };
    const num = (n) => plainGem(n);
    const opts = (n, sel) => Array.from({ length: n }, (_, i) => `<option value="${i + 1}"${i + 1 === sel ? " selected" : ""}>${num(i + 1)}</option>`).join("");
    panel.innerHTML = `<div class="she-ph">Add pesukim <span class="he">הוספת פסוקים</span><button type="button" class="she-px" aria-label="Close">×</button></div>
      <div class="pk" dir="rtl">
        <div class="pk-row">
          <label class="pk-f pk-sf"><span>ספר</span><select class="pk-s" aria-label="Sefer">${seferOptions()}</select></label>
          <label class="pk-f pk-pf"><span>פרשה</span><select class="pk-p" aria-label="Parsha"></select></label>
        </div>
        <div class="pk-row">
          <span class="pk-g"><span class="pk-gl">מ־</span><label class="pk-f"><span>פרק</span><select class="pk-c1" aria-label="From perek"></select></label><label class="pk-f"><span>פסוק</span><select class="pk-v1" aria-label="From pasuk"></select></label></span>
          <span class="pk-g"><span class="pk-gl">עד</span><label class="pk-f"><span>פרק</span><select class="pk-c2" aria-label="To perek"></select></label><label class="pk-f"><span>פסוק</span><select class="pk-v2" aria-label="To pasuk"></select></label></span>
        </div>
        <div class="pk-pv" aria-live="polite"></div>
        <button type="button" class="pk-add"></button>
      </div>
      <div class="pk-or">or type a place, or words of a pasuk <span class="he">או חפש</span></div>
      <form class="she-pf"><input type="search" class="she-pq" placeholder="Bereshit 12:1-3 · תהלים כג · ויאמר אלקים יהי אור · let there be light" aria-label="A place in Tanach, or words of a pasuk" autocomplete="off" enterkeyhint="search"></form>
      <div class="pk-res" aria-live="polite"></div>`;
    const $p = (q) => $(q, panel), sS = $p(".pk-s"), sP = $p(".pk-p"), c1 = $p(".pk-c1"), v1 = $p(".pk-v1"), c2 = $p(".pk-c2"), v2 = $p(".pk-v2");
    const item = () => { const x = { k: "p", s: P.s, c: P.c1, v: P.v1 }; if (P.c2 !== P.c1 || P.v2 !== P.v1) { x.c2 = P.c2; x.v2 = P.v2; } return x; };
    // the parsha (Torah) the start is in
    const fillParsha = () => {
      const ps = INDEX.parshiot.filter((p) => p.range[0] === P.s);
      $p(".pk-pf").hidden = !ps.length;
      sP.innerHTML = `<option value="">—</option>` + ps.map((p) => `<option value="${p.id}">${esc(p.he)}</option>`).join("");
      const at = parshiotAt(P.s, P.c1, P.v1)[0]; sP.value = at ? at.id : "";
    };
    let seq = 0;
    const draw = async () => {
      const n = B(P.s).verses.length;
      P.c1 = Math.min(Math.max(1, P.c1), n); P.v1 = Math.min(Math.max(1, P.v1), V(P.s, P.c1));
      P.c2 = Math.min(Math.max(P.c1, P.c2), n); P.v2 = Math.min(Math.max(1, P.v2), V(P.s, P.c2));
      if (P.c2 === P.c1 && P.v2 < P.v1) P.v2 = P.v1;
      sS.value = P.s; c1.innerHTML = opts(n, P.c1); v1.innerHTML = opts(V(P.s, P.c1), P.v1);
      c2.innerHTML = Array.from({ length: n - P.c1 + 1 }, (_, i) => P.c1 + i).map((c) => `<option value="${c}"${c === P.c2 ? " selected" : ""}>${num(c)}</option>`).join("");
      const lo = P.c2 === P.c1 ? P.v1 : 1;
      v2.innerHTML = Array.from({ length: V(P.s, P.c2) - lo + 1 }, (_, i) => lo + i).map((v) => `<option value="${v}"${v === P.v2 ? " selected" : ""}>${num(v)}</option>`).join("");
      fillParsha();
      const x = item(), ps = pesukimOf(x), ref = blockRef({ kind: "verse", s: x.s, items: ps, first: ps[0], last: ps[ps.length - 1] }).plain, there = sheetHas(sh, x);
      const ad = $p(".pk-add"); ad.textContent = there ? `✓ ${ref} — on the sheet` : `＋ הוסף ${ref}`; ad.disabled = there;
      const my = ++seq, pv = $p(".pk-pv");
      if (!resolved.get(textUrl(P.s))) { pv.innerHTML = `<span class="pk-ld">טוען…</span>`; await loadText(P.s).catch(() => null); if (my !== seq) return; }
      const t = resolved.get(textUrl(P.s)); if (!t) { pv.textContent = ""; return; }
      const line = (c, v) => esc(htmlToText(heText((t.he[c - 1] || [])[v - 1] || "")));
      pv.innerHTML = ps.length === 1 ? `<p>${line(ps[0].c, ps[0].v)}</p>`
        : `<p><span class="pk-n">${num(ps[0].v)}</span> ${line(ps[0].c, ps[0].v)}</p>${ps.length > 2 ? `<p class="pk-mid">… ${ps.length - 2} ${ps.length - 2 === 1 ? "פסוק" : "פסוקים"} …</p>` : ""}<p><span class="pk-n">${num(ps[ps.length - 1].v)}</span> ${line(ps[ps.length - 1].c, ps[ps.length - 1].v)}</p>`;
    };
    const setTo = (s, c, v, c2, v2) => { P.s = s; P.c1 = c; P.v1 = v; P.c2 = c2 || c; P.v2 = v2 || v; draw(); };
    sS.addEventListener("change", () => setTo(sS.value, 1, 1));
    sP.addEventListener("change", () => { const p = parshaById(sP.value); if (p) setTo(p.range[0], p.range[1], p.range[2]); });
    c1.addEventListener("change", () => { const c = +c1.value; setTo(P.s, c, 1); });
    v1.addEventListener("change", () => { const v = +v1.value; const keep = P.c2 > P.c1 || P.v2 > v; P.v1 = v; if (!keep) { P.c2 = P.c1; P.v2 = v; } draw(); });
    c2.addEventListener("change", () => { P.c2 = +c2.value; P.v2 = P.c2 === P.c1 ? Math.max(P.v1, P.v2) : V(P.s, P.c2) < P.v2 ? V(P.s, P.c2) : P.v2; draw(); });
    v2.addEventListener("change", () => { P.v2 = +v2.value; draw(); });
    $p(".pk-add").addEventListener("click", async () => {
      const x = item(); if (!(await add(x))) return;
      PK.s = { s: P.s, c: P.c1, v: P.v1 };
      const n = nextPasuk(P.s, P.c2, P.v2); if (n.c <= B(P.s).verses.length) setTo(P.s, n.c, n.v); else draw();   // on to the next pasuk
    });
    // typing: a place → the dropdowns go there; words → the pesukim that have them
    const inp = $p(".she-pq"), res = $p(".pk-res");
    let tq = 0, fseq = 0;
    const find = async () => {
      const q = inp.value.trim(), my = ++fseq;
      if (!q) { res.innerHTML = ""; return; }
      const x = parsePesukim(q);
      if (x) { setTo(x.s, x.c, x.v, x.c2, x.v2); res.innerHTML = `<p class="pk-hint">${esc(shRangeEn(x))} — set above; ＋ to add it.</p>`; return; }
      // (the Name as people write it: ה׳ / ד׳ / השם → יהוה, אלקים / אלוקים → אלהים)
      const qn = q.replace(/(^|\s)(?:[הד]['׳"]|השם)(?=\s|$)/g, "$1יהוה").replace(/אלו?ק(?=[יה])/g, "אלה");
      if (/[A-Za-z]/.test(qn) && !EN_NAMES) { await enNamesReady(); if (my !== fseq) return; }
      const { he, en } = findSplit(qn), RX = findRes(he, en);
      if ((!he || he.replace(/\s/g, "").length < 2) && (!en || en.length < 3)) { res.innerHTML = `<p class="pk-hint">Keep typing…</p>`; return; }
      res.innerHTML = `<p class="pk-hint">מחפש…</p>`;
      const [HE, ENS] = await Promise.all([he ? fetchJSON("data/search/he.json").catch(() => null) : null, en ? srchEnBoth() : null]);
      if (my !== fseq) return;
      const books = Object.keys(INDEX.books).filter((b) => !/maccabees/.test(b) || b === P.s), order = [P.s, ...books.filter((b) => b !== P.s)], hits = [], near = []; let n = 0;
      for (const s of order) {
        const H = HE && HE[s]; if (he && !H) continue;
        const chs = H || INDEX.books[s].verses.map((k) => Array(k).fill(""));
        for (let ci = 0; ci < chs.length; ci++) for (let vi = 0; vi < chs[ci].length; vi++) {
          const th = H ? H[ci][vi] || "" : "";
          if (he && !(th.includes(he) && RX.he.test(th))) continue;
          let sc = 3, te = "";
          if (en) { [sc, te] = enBest(ENS(s, ci, vi), RX.en); if (!sc) continue; }
          n++; near.push([sc, { s, c: ci + 1, v: vi + 1, th: th.replace(/ [פס]$/, ""), te }]);
        }
      }
      hits.push(...near.sort((a, b) => b[0] - a[0]).slice(0, 60).map((x) => x[1]));
      res.innerHTML = hits.length ? `<p class="pk-hint">${n > hits.length ? `${n} pesukim — the first ${hits.length}` : `${n} ${n === 1 ? "pasuk" : "pesukim"}`}${n > 1 ? ` (${esc(B(P.s).he)} first)` : ""}</p>` + hits.map((h) => {
        const x = { k: "p", s: h.s, c: h.c, v: h.v }, on = sheetHas(sh, x);
        return `<div class="pk-hit" data-s="${h.s}" data-c="${h.c}" data-v="${h.v}"><button type="button" class="pk-go" title="Set the dropdowns to this pasuk"><span class="pk-ref" dir="rtl">${esc(B(h.s).he)} ${num(h.c)}:${num(h.v)}</span><span class="pk-sn" dir="${he ? "rtl" : "ltr"}">${he ? findSnip(h.th, he, 40, RX.he) : enSnip(h.te, RX.en, 50)}</span></button><button type="button" class="pk-plus" aria-label="Add this pasuk"${on ? " disabled" : ""}>${on ? "✓" : "＋"}</button></div>`;
      }).join("") : `<p class="pk-hint">No pasuk has ${esc(q)}.</p>`;
    };
    inp.addEventListener("input", () => { clearTimeout(tq); tq = setTimeout(find, 260); });
    $p(".she-pf").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(tq); find(); inp.blur(); });
    res.addEventListener("click", async (e) => {
      const hit = e.target.closest(".pk-hit"); if (!hit) return;
      const s = hit.dataset.s, c = +hit.dataset.c, v = +hit.dataset.v;
      if (e.target.closest(".pk-plus")) { const b = e.target.closest(".pk-plus"); if (await add({ k: "p", s, c, v })) { b.textContent = "✓"; b.disabled = true; draw(); } return; }
      // (the pasuk whole, with its English — Add to the sheet, the words you select, or Cancel; the owner, 16 Dec 2026)
      srcPopup({ k: "p", s, c, v }, { okLabel: "Add to the sheet", part: true, confirm: async (part) => { const x = part ? { k: "p", s, c, v, part } : { k: "p", s, c, v }; if (await add(x)) { const b = hit.querySelector(".pk-plus"); if (b && !part) { b.textContent = "✓"; b.disabled = true; } draw(); } } });
    });
    panel.onclick = (ev) => { if (ev.target.closest(".she-px")) panel.hidden = true; };
    draw();
  }
  /* ── a meforash on a sheet (the owner, 16 Dec 2026: "add ability to add a meforash dibbur hamatchil or part of a
     dibbur hamatchil to sheets"): the sefer, perek and pasuk, the meforash — its comments there, each by its dibbur
     hamatchil; or words to find in it in this sefer. Tap one: the whole of it, with its English — Add, the words you
     select in it, or Cancel ── */
  const MK = { s: null, c: 1, v: 1, cid: "rashi" };
  function mefPanel(panel, sh, add) {
    const lastC = [...(sh.items || [])].reverse().find((x) => x.k === "c" || isP(x));
    if (lastC) Object.assign(MK, { s: lastC.s, c: lastC.c, v: lastC.v });
    else if (!MK.s) { const p = sh.auto === "parsha" ? parshaById(sh.key) : null, l = store.get("last", null); Object.assign(MK, p ? { s: p.range[0], c: p.range[1], v: p.range[2] } : l && INDEX.books[l.s] ? { s: l.s, c: l.c || 1, v: l.v || 1 } : { s: "genesis", c: 1, v: 1 }); }
    const comms = (s) => COMMENTARIES.filter((cm) => (INDEX.comm[cm.id] || []).includes(s));
    panel.innerHTML = `<div class="she-ph">Add a meforash <span class="he">הוספת מפרש</span><button type="button" class="she-px" aria-label="Close">×</button></div>
      <div class="pk" dir="rtl"><div class="pk-row">
        <label class="pk-f pk-sf"><span>ספר</span><select class="mk-s" aria-label="Sefer">${seferOptions()}</select></label>
        <label class="pk-f"><span>פרק</span><select class="mk-c" aria-label="Perek"></select></label>
        <label class="pk-f"><span>פסוק</span><select class="mk-v" aria-label="Pasuk"></select></label>
        <label class="pk-f"><span>מפרש</span><select class="mk-m" aria-label="Meforash"></select></label></div>
        <div class="mk-list" aria-live="polite"></div></div>
      <div class="pk-or">or find words in this meforash on this sefer <span class="he">או חפש</span></div>
      <form class="she-pf mk-f"><input type="search" class="mk-q" placeholder="דיבור המתחיל, or English words" aria-label="Words of the comment" autocomplete="off" enterkeyhint="search" dir="auto"></form>
      <div class="mk-res" aria-live="polite"></div>`;
    const $p = (q) => $(q, panel), sS = $p(".mk-s"), sC = $p(".mk-c"), sV = $p(".mk-v"), sM = $p(".mk-m");
    let seq = 0;
    const opt = (n, at) => Array.from({ length: n }, (_, i) => `<option value="${i + 1}"${i + 1 === at ? " selected" : ""}>${plainGem(i + 1)}</option>`).join("");
    const draw = async () => {
      const B = book(MK.s), cs = comms(MK.s);
      if (!cs.some((x) => x.id === MK.cid)) MK.cid = cs[0] ? cs[0].id : "";
      MK.c = Math.min(Math.max(1, MK.c), B.verses.length); MK.v = Math.min(Math.max(1, MK.v), B.verses[MK.c - 1]);
      sS.value = MK.s; sC.innerHTML = opt(B.verses.length, MK.c); sV.innerHTML = opt(B.verses[MK.c - 1], MK.v);
      sM.innerHTML = cs.map((cm) => `<option value="${cm.id}"${cm.id === MK.cid ? " selected" : ""}>${esc(cmHe(cm, MK.s))}</option>`).join("") || `<option value="">—</option>`;
      const box = $p(".mk-list"), my = ++seq;
      if (!MK.cid) { box.innerHTML = `<p class="pk-hint">No meforash here on this sefer.</p>`; return; }
      box.innerHTML = `<p class="pk-hint">טוען…</p>`;
      const D = await loadComm(MK.cid, MK.s).catch(() => null); if (my !== seq) return;
      const list = D ? at(D, MK.c, MK.v) : [];
      box.innerHTML = list.length ? `<p class="pk-hint">${list.length} ${list.length === 1 ? "comment" : "comments"} — tap one to see it</p><div class="dvp-grid">` + list.map((h, i) => { let dh = htmlToText(commParts(h, "").heDH).trim(); if (!dh) { const w = htmlToText(commParts(h, "").heRest).trim().split(/\s+/); dh = w.slice(0, 5).join(" ") + (w.length > 5 ? "…" : ""); } const on = sheetHas(sh, { k: "c", cid: MK.cid, s: MK.s, c: MK.c, v: MK.v, i }); return `<button type="button" class="dvp-c1 mk-c1${on ? " on" : ""}" data-i="${i}"><b>${esc(dh)}</b>${on ? " ✓" : ""}</button>`; }).join("") + `</div>`
        : `<p class="pk-hint">${esc(commMeta(MK.cid).en || "")} says nothing on this pasuk.</p>`;
    };
    const show = (c, v, i) => srcPopup({ k: "c", cid: MK.cid, s: MK.s, c, v, i }, { okLabel: "Add to the sheet", part: true, confirm: async (part) => { const x = { k: "c", cid: MK.cid, s: MK.s, c, v, i }; if (part) x.part = part; if (await add(x)) draw(); } });
    const find = async () => {
      const q = $p(".mk-q").value.trim(), res = $p(".mk-res"), my = ++seq;
      if (q.replace(/[^\p{L}]/gu, "").length < 2) { res.innerHTML = ""; return; }
      const { he, en } = findSplit(q), RX = findRes(he, en), m = commMeta(MK.cid);
      res.innerHTML = `<p class="pk-hint">מחפש…</p>`;
      const [H, E] = await Promise.all([he ? srchGet(`data/search/c/${MK.cid}/${MK.s}.json`) : null, en && m.enDir ? srchGet(commEnUrl(MK.cid, MK.s), true) : null]);
      if (my !== seq) return;
      const out = [], chs = H || E || [];
      for (let ci = 0; ci < chs.length; ci++) for (let vi = 0; vi < (chs[ci] || []).length; vi++) (chs[ci][vi] || []).forEach((_, i) => {
        const th = H ? ((H[ci] || [])[vi] || [])[i] || "" : "", te = E ? (((E[ci] || [])[vi] || [])[i] || "") : "";
        if (he && !(th.includes(he) && RX.he.test(th))) return; if (en && !RX.en.test(normEn(te))) return;
        if (out.length < 40) out.push({ c: ci + 1, v: vi + 1, i, th });
      });
      res.innerHTML = out.length ? out.map((x) => `<button type="button" class="pk-hit mk-hit" data-c="${x.c}" data-v="${x.v}" data-i="${x.i}"><span class="pk-ref" dir="rtl">${esc(refHe(MK.s, x.c, x.v))}</span> <span class="pk-sn" dir="rtl">${esc(x.th.slice(0, 70))}</span></button>`).join("") : `<p class="pk-hint">Nothing with those words.</p>`;
    };
    sS.addEventListener("change", () => { MK.s = sS.value; MK.c = 1; MK.v = 1; draw(); });
    sC.addEventListener("change", () => { MK.c = +sC.value; MK.v = 1; draw(); });
    sV.addEventListener("change", () => { MK.v = +sV.value; draw(); });
    sM.addEventListener("change", () => { MK.cid = sM.value; draw(); find(); });
    let tq = 0; $p(".mk-q").addEventListener("input", () => { clearTimeout(tq); tq = setTimeout(find, 300); });
    $p(".mk-f").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(tq); find(); });
    panel.onclick = (e) => {
      if (e.target.closest(".she-px")) { panel.hidden = true; return; }
      const c1 = e.target.closest(".mk-c1"); if (c1) { show(MK.c, MK.v, +c1.dataset.i); return; }
      const h = e.target.closest(".mk-hit"); if (h) show(+h.dataset.c, +h.dataset.v, +h.dataset.i);
    };
    draw();
  }
  /* "Bereshit 12:1-3", "בראשית יב א-ג", "Tehillim 23", "Shemot 12:40-13:2" → {k: "p", s, c, v, c2, v2} */
  function parsePesukim(q) {
    q = (q || "").trim(); if (!q) return null;
    const [a, b] = q.split(/\s*[-–—]\s*(?=[\dא-ת])/);
    const hit = searchQuery(a).find((r) => r.t === "Pasuk" || r.t === "Perek"); if (!hit) return null;
    const r = parseRoute(hit.hash); if (r.view !== "chapter") return null;
    const s = r.slug, B = book(s), num = (x) => (/^\d+$/.test(x) ? +x : parseGematria(x));
    let c = r.c, v = r.v || 1, c2 = c, v2 = r.v || B.verses[c - 1];
    if (b) {
      const m = b.trim().match(/^(\d+|[א-ת]{1,4}["״׳']?[א-ת]?)(?:\s*[:., ]\s*(\d+|[א-ת]{1,4}["״׳']?[א-ת]?))?$/); if (!m) return null;
      if (m[2]) { c2 = num(m[1]); v2 = num(m[2]); } else if (r.v) v2 = num(m[1]); else { c2 = num(m[1]); v2 = B.verses[c2 - 1]; }
    }
    if (!c2 || c2 > B.verses.length || c2 < c) return null;
    v2 = Math.min(v2 || 1, B.verses[c2 - 1]); if (c2 === c && v2 < v) return null;
    const x = { k: "p", s, c, v }; if (c2 !== c || v2 !== v) { x.c2 = c2; x.v2 = v2; } return x;
  }
  // the picked pesukim (runs of them as one) and comments of copy mode, as things for a sheet, in Tanach order
  function picksItems(range) {
    const order = Object.keys(INDEX.books), co = COMMENTARIES.map((x) => x.id);
    let us = [];
    // (only some of a pasuk's or a comment's words selected: those words — the owner, 16 Dec 2026: "add ability to add
    //  only part of a pasuk")
    const sk = (t) => (t || "").replace(/[\u0591-\u05C7]/g, "").replace(/[^\u05d0-\u05ea]/g, "");
    const partOf = (u) => {
      const t = u.heSel && u.heSel.txt; if (!t) return null;
      let full = "";
      try { if (u.kind === "verse") { const tx = resolved.get(textUrl(u.s)); full = tx ? htmlToText(heText(tx.he[u.c - 1][u.v - 1])) : ""; } else { const d = commData(u); full = d && d.he ? htmlToText(heComm(d.he)) : ""; } } catch { full = ""; }
      return full && sk(t) && sk(t) !== sk(full) && sk(full).includes(sk(t)) ? t.replace(/\s+/g, " ").trim() : null;
    };
    const asItem = (u) => { const part = partOf(u), x = u.kind === "verse" ? { k: "p", s: u.s, c: u.c, v: u.v } : u.cid ? { k: "c", cid: u.cid, s: u.s, c: u.c, v: u.v, i: u.i } : null; if (x && part) x.part = part; return x; };
    if (range) { try { us = unitsFromRange(range).map(asItem).filter(Boolean); } catch { us = []; } }
    if (!us.length) us = [...[...picks.values()].map((p) => ({ k: "p", s: p.s, c: p.c, v: p.v })), ...[...commPicks.values()].map((p) => ({ k: "c", cid: p.cid, s: p.s, c: p.c, v: p.v, i: p.i })), ...partPicks.map(asItem).filter(Boolean)];
    const seen = new Set();
    const units = us.filter((u) => { const k = itemKey(u); if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => order.indexOf(a.s) - order.indexOf(b.s) || a.c - b.c || a.v - b.v || (a.k === b.k ? (a.k === "c" ? co.indexOf(a.cid) - co.indexOf(b.cid) || a.i - b.i : 0) : a.k === "p" ? -1 : 1));
    const out = [];
    for (const u of units) {
      const last = out[out.length - 1];
      if (u.k === "p" && !u.part && last && last.k === "p" && !last.part && last.s === u.s) { const nx = nextPasuk(u.s, last.c2 || last.c, last.v2 || last.v); if (nx.c === u.c && nx.v === u.v) { last.c2 = u.c; last.v2 = u.v; continue; } }
      out.push(u);
    }
    return out;
  }
  /* ── exporting a sheet: Print / PDF (the browser's own: on an iPad, Print → Save to Files), a Word document
     (.docx, made here), a web page (.html), a copy to paste anywhere (Google Docs, GoodNotes, an email), or text ── */
  function exportMenu(anchor, sh) {
    $$(".sh-pop").forEach((x) => x.remove());
    const pop = document.createElement("div"); pop.className = "sh-pop sh-exp"; pop.setAttribute("role", "menu");
    pop.innerHTML = `<div class="sh-pop-h">Export <span class="he">ייצוא</span><button type="button" class="sh-pop-x" aria-label="Close">×</button></div>
      <label class="sh-pop-o"><input type="checkbox" class="sh-en" ${settings.sheetEn === false ? "" : "checked"}> With the English of pesukim and meforshim</label>
      <label class="sh-pop-o sh-pop-eco" title="The same layout in black only — no colours, no shading, no boxes — for Print, the PDF, the web page and Word"><input type="checkbox" class="sh-eco" ${settings.sheetEco ? "checked" : ""}> Eco print — no colours, no boxes <span class="he">חסכוני</span></label>
      <div class="sh-pop-l">
        <button type="button" data-x="edit"><span>Edit in Word or Google Docs</span><small>${navigator.canShare ? "Pick Word or Docs in the list that opens" : "A Word document, ready to open in Word or Google Docs"} — colours, blocks and styles kept</small></button>
        <button type="button" data-x="pdf"><span>PDF — print, GoodNotes, Files</span><small>A PDF made here${navigator.canShare ? ", then the list to send it to: Print, GoodNotes, Save to Files…" : ", to open, print or keep"}</small></button>
        <button type="button" data-x="copy"><span>Copy for Google Docs or Word</span><small>Then paste into a document: the blocks and colours come with it</small></button>
        <button type="button" data-x="goodnotes"><span>Copy for GoodNotes or Notes</span><small>Then paste into a text box: colours, bold and lines between pesukim</small></button>
        <button type="button" data-x="print"><span>Print</span><small>The device's print${isIOS() ? " (or a PDF where printing can't open)" : " — or \"Save as PDF\" there"}</small></button>
        <button type="button" data-x="docx"><span>Download the Word document (.docx)</span><small>Word, Pages, Google Docs, LibreOffice</small></button>
        <button type="button" data-x="html"><span>Web page (.html)</span><small>Opens in any browser; to send or keep</small></button>
        <button type="button" data-x="txt"><span>Text (.txt)</span><small>Plain text, no formatting</small></button>
      </div>`;
    document.body.append(pop);
    const r = anchor.getBoundingClientRect(), w = Math.min(320, innerWidth - 16); pop.style.width = w + "px";
    if (innerWidth <= 560) pop.classList.add("sheet-bottom"); else { pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px"; pop.style.top = (r.bottom + 6) + "px"; }
    const close = () => { pop.remove(); document.removeEventListener("pointerdown", out, true); };
    const out = (e) => { if (!pop.contains(e.target) && e.target !== anchor) close(); };
    setTimeout(() => document.addEventListener("pointerdown", out, true), 0);
    pop.addEventListener("click", (e) => {
      if (e.target.closest(".sh-pop-x")) { close(); return; }
      const b = e.target.closest("[data-x]"); if (!b) return;
      const en = $(".sh-en", pop).checked; settings.sheetEn = en; saveSettings();
      const eco = $(".sh-eco", pop).checked; settings.sheetEco = eco; saveSettings();
      const doc = sheetDoc(sh, en, eco), name = (sh.title || "sheet").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "sheet";
      close();
      if (b.dataset.x === "print") printSheet(doc, sh);
      else if (b.dataset.x === "pdf") pdfFlow(doc, sh);
      else if (b.dataset.x === "goodnotes") writeClipboard(sheetPasteHtml(doc, false)).then((ok) => toast(ok ? "Copied — paste it into GoodNotes, Notes or an email" : "Couldn't copy here"));
      else if (b.dataset.x === "docx") { download(docxOf(doc), name + ".docx"); toast("Word document made"); }
      else if (b.dataset.x === "html") { download(new Blob([sheetHtmlFile(doc)], { type: "text/html" }), name + ".html"); toast("Web page made"); }
      else if (b.dataset.x === "txt") { download(new Blob([textOfRich(doc.html)], { type: "text/plain;charset=utf-8" }), name + ".txt"); toast("Text file made"); }
      else if (b.dataset.x === "copy") writeClipboard(sheetPasteHtml(doc, true)).then((ok) => toast(ok ? "Copied — paste it into a Google Doc or Word document" : "Couldn't copy here"));
      else if (b.dataset.x === "edit") {
        // the Word document handed to the device's share list (on an iPad: Word, Docs …), else downloaded
        const blob = docxOf(doc), fname = name + ".docx", file = typeof File === "function" ? new File([blob], fname, { type: blob.type }) : null;
        const fallback = () => { download(blob, fname); toast("Word document made — open it in Word, or in Google Drive with Google Docs"); };
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: sh.title }).catch((err) => { if (!err || err.name !== "AbortError") fallback(); });
        else fallback();
      }
    });
  }
  /* "Copy for Google Docs or Word" (the owner, 13 Dec 2026: "allow for easy editing of a sheet in word or docs, keeping
     the format"): the sheet as HTML whose look is all written into it — each source a table (a tinted reference row, a
     row per pasuk / comment, the red or gold edge), the dvar Torah and notes one-cell tables, explicit right-to-left —
     because pasting into a document keeps inline styles and tables, not a page's classes */
  function sheetPasteHtml(doc, tables = true) {
    const root = richHolder(doc.html), out = [];
    const F_EN = "Georgia, 'EB Garamond', 'Times New Roman', serif", F_HE = "'Frank Ruhl Libre', 'Noto Serif Hebrew', 'Times New Roman', serif", F_RA = "'Noto Rashi Hebrew', 'Frank Ruhl Libre', 'Times New Roman', serif";
    const FS = { "fs-s": "10.5pt", "fs-n": "12pt", "fs-l": "15pt", "fs-xl": "18pt", "fs-xxl": "22pt" };
    const dirOf = (el) => { const d = el.getAttribute("dir"); if (d === "rtl" || d === "ltr") return d; const m = /[A-Za-z\u05D0-\u05EA]/.exec(el.textContent || ""); return m && /[\u05D0-\u05EA]/.test(m[0]) ? "rtl" : "ltr"; };
    const fixDirs = (box) => box.querySelectorAll("p, li, h1, h2, h3, h4, blockquote, td, th").forEach((el) => { const d = dirOf(el); el.setAttribute("dir", d); el.style.direction = d; if (!el.style.textAlign && el.tagName !== "TD" && el.tagName !== "TH") el.style.textAlign = d === "rtl" ? "right" : "left"; });
    const inner = (el) => {                                    // a dvar Torah's or a note's body, its looks written in
      const b = el.cloneNode(true);
      b.querySelectorAll(".src").forEach((x) => { x.style.color = "#7b2d26"; x.removeAttribute("class"); });
      b.querySelectorAll("[class]").forEach((x) => {
        const f = /fs-(s|n|l|xl|xxl)/.exec(x.className); if (f) x.style.fontSize = FS["fs-" + f[1]];
        const al = /(?:^|\s)al-([lcr])(?:\s|$)/.exec(x.className); if (al) x.style.textAlign = { l: "left", c: "center", r: "right" }[al[1]];
        if (x.classList.contains("subh")) { x.style.fontWeight = "bold"; x.style.fontSize = "13.5pt"; x.style.margin = "8pt 0 3pt"; }
        if (!x.classList.contains("q")) x.removeAttribute("class");
      });
      // (GoodNotes and Notes don't take tables: each row a line, its cells apart)
      if (!tables) b.querySelectorAll("table").forEach((t) => { const ps = [...t.rows].map((r) => `<p style="margin:0 0 3pt">${[...r.cells].map((c) => c.innerHTML.replace(/<\/?(p|div)[^>]*>/g, " ").trim()).join(" &nbsp;│&nbsp; ")}</p>`).join(""); const w = document.createElement("div"); w.innerHTML = ps; t.replaceWith(...w.childNodes); });
      b.querySelectorAll("table").forEach((t) => { t.style.borderCollapse = "collapse"; t.style.margin = "4pt 0 8pt"; });
      b.querySelectorAll("td, th").forEach((c) => { c.style.border = "1px solid #ddd2bd"; c.style.padding = "3pt 6pt"; c.style.verticalAlign = "top"; });
      b.querySelectorAll("p").forEach((x) => { if (!x.style.margin) x.style.margin = "0 0 6pt"; });
      fixDirs(b); return b.innerHTML;
    };
    const box = (st, html) => `<table style="width:100%;border-collapse:collapse;margin:0 0 12pt"><tbody><tr><td style="${st}">${html}</td></tr></tbody></table>`;
    for (const el of root.children) {
      if (el.matches("h1")) out.push(`<h1 dir="${dirOf(el)}" style="text-align:center;color:#7b2d26;font-family:${F_EN};font-size:22pt;font-weight:bold;margin:0 0 2pt">${el.innerHTML}</h1>`);
      else if (el.matches("p.sub")) { const rtl = dirOf(el) === "rtl"; out.push(`<p dir="${rtl ? "rtl" : "ltr"}" style="text-align:center;color:#5a4f43;font-family:${rtl ? F_HE : F_EN};font-size:${rtl ? "14pt" : "12pt"};${rtl ? "" : "font-style:italic;"}margin:0 0 2pt">${el.innerHTML}</p>`); }
      else if (el.matches("hr")) out.push(`<hr style="border:0;border-top:3px double #a5813b;height:0;margin:8pt 0 14pt">`);
      else if (el.matches("h2")) out.push(`<h2 dir="${dirOf(el)}" style="text-align:center;color:#7b2d26;font-family:${F_EN};font-size:14pt;font-weight:bold;border-bottom:1px solid #a5813b;padding-bottom:3pt;margin:18pt 0 10pt">${el.innerHTML}</h2>`);
      else if (el.matches(".src-block") && !tables) {
        // (for GoodNotes, Notes, Mail: tables don't paste there, so the reference is a coloured line, each pasuk or
        // comment its own paragraphs, and short lines set them apart)
        const comm = el.classList.contains("comm"), edge = comm ? "#a5813b" : "#7b2d26";
        const ref = el.querySelector("p.ref").cloneNode(true);
        ref.querySelectorAll(".badge").forEach((x) => { x.removeAttribute("class"); x.setAttribute("style", `background-color:${edge};color:#ffffff;font-weight:bold;font-size:11pt`); x.innerHTML = `&nbsp;${x.innerHTML}&nbsp;`; });
        ref.querySelectorAll(".refen").forEach((x) => { x.removeAttribute("class"); x.setAttribute("style", `color:#8a7e6f;font-weight:normal;font-family:${F_EN};font-size:10.5pt`); });
        out.push(`<p dir="rtl" style="direction:rtl;text-align:right;font-family:${F_HE};font-size:13pt;font-weight:bold;color:${edge};margin:14pt 0 6pt;border-bottom:1px solid ${edge};padding-bottom:2pt">${ref.innerHTML}</p>`);
        const rows = [...el.querySelectorAll(".row")];
        rows.forEach((r, k) => {
          const he = r.querySelector("p.he"), en = r.querySelector("p.en");
          if (he) he.querySelectorAll(".num").forEach((x) => { x.removeAttribute("class"); x.setAttribute("style", "color:#a5813b;font-weight:bold"); x.innerHTML = `(${x.innerHTML})`; });
          if (he) out.push(`<p dir="rtl" style="direction:rtl;text-align:right;font-family:${comm && el.classList.contains("rashi") ? F_RA : F_HE};font-size:${comm ? "13pt" : "15pt"};line-height:1.6;color:#221b14;margin:0 0 3pt">${he.innerHTML}</p>`);
          if (en) out.push(`<p dir="ltr" style="direction:ltr;text-align:left;font-family:${F_EN};font-size:12pt;color:#5a4f43;margin:0 0 4pt">${en.innerHTML}</p>`);
          if (k < rows.length - 1) out.push(`<p style="text-align:center;color:#b9a57a;font-size:9pt;margin:2pt 0">· · ·</p>`);
        });
        out.push(`<p style="text-align:center;color:${edge};font-size:9pt;margin:6pt 0 10pt">━━━━━━━━━━</p>`);
      }
      else if (el.matches(".src-block")) {
        const comm = el.classList.contains("comm"), edge = comm ? "#a5813b" : "#7b2d26", tint = comm ? "#fbf6ea" : "#fbf8f1", cell = `border:1px solid #ddd2bd;border-right:4px solid ${edge};`;
        const ref = el.querySelector("p.ref").cloneNode(true);
        ref.querySelectorAll(".badge").forEach((x) => { x.removeAttribute("class"); x.setAttribute("style", `background-color:${edge};color:#ffffff;font-weight:bold;font-size:10pt`); x.innerHTML = `&nbsp;${x.innerHTML}&nbsp;`; });
        ref.querySelectorAll(".refen").forEach((x) => { x.removeAttribute("class"); x.setAttribute("style", `color:#8a7e6f;font-weight:normal;font-family:${F_EN};font-size:10pt`); });
        let rows = "";
        for (const r of el.querySelectorAll(".row")) {
          const he = r.querySelector("p.he"), en = r.querySelector("p.en");
          if (he) he.querySelectorAll(".num").forEach((x) => { x.removeAttribute("class"); x.setAttribute("style", "color:#a5813b;font-weight:bold;font-size:10.5pt"); x.innerHTML = `(${x.innerHTML})`; });
          rows += `<tr><td style="${cell}background-color:${tint};padding:6pt 10pt">${he ? `<p dir="rtl" style="direction:rtl;text-align:${comm ? "justify" : "right"};font-family:${comm && el.classList.contains("rashi") ? F_RA : F_HE};font-size:${comm ? "12.5pt" : "14pt"};line-height:1.6;color:#221b14;margin:0 0 3pt">${he.innerHTML}</p>` : ""}${en ? `<p dir="ltr" style="direction:ltr;text-align:left;font-family:${F_EN};font-size:11.5pt;color:#5a4f43;margin:0">${en.innerHTML}</p>` : ""}</td></tr>`;
        }
        out.push(`<table style="width:100%;border-collapse:collapse;margin:0 0 12pt"><tbody><tr><td dir="rtl" style="${cell}background-color:#efe7d6;padding:4pt 10pt;direction:rtl;text-align:right;font-family:${F_HE};font-size:12pt;font-weight:bold;color:#7b2d26">${ref.innerHTML}</td></tr>${rows}</tbody></table>`);
      }
      else if (el.matches(".dvt-one")) out.push(inner(el.querySelector(".dt")));
      else if (el.matches(".dvt") && !tables) {
        const k = el.querySelector(".kind-l"), h3 = el.querySelector("h3"), meta = el.querySelector(".meta"), dt = el.querySelector(".dt");
        out.push(`${k ? `<p style="font-family:${F_EN};font-size:9pt;letter-spacing:1px;color:#8a7e6f;margin:14pt 0 0">${k.innerHTML.toUpperCase()}</p>` : ""}${h3 ? `<p dir="${dirOf(h3)}" style="font-family:${F_EN};font-size:16pt;font-weight:bold;color:#7b2d26;margin:0 0 2pt">${h3.innerHTML}</p>` : ""}${meta ? `<p dir="${dirOf(meta)}" style="font-size:11pt;color:#5a4f43;margin:0 0 6pt">${meta.innerHTML}</p>` : ""}${dt ? inner(dt) : ""}<p style="text-align:center;color:#7b2d26;font-size:9pt;margin:6pt 0 10pt">━━━━━━━━━━</p>`);
      }
      else if (el.matches(".note") && !tables) out.push(`<p style="color:#a5813b;font-size:9pt;margin:8pt 0 0">NOTE</p>${inner(el)}`);
      else if (el.matches(".dvt")) {
        const k = el.querySelector(".kind-l"), h3 = el.querySelector("h3"), meta = el.querySelector(".meta"), dt = el.querySelector(".dt");
        out.push(box("border:1px solid #ddd2bd;border-top:3px solid #7b2d26;background-color:#fbf8f1;padding:7pt 12pt 9pt",
          `${k ? `<p style="font-family:${F_EN};font-size:8.5pt;letter-spacing:1px;color:#8a7e6f;margin:0">${k.innerHTML.toUpperCase()}</p>` : ""}${h3 ? `<h3 dir="${dirOf(h3)}" style="font-family:${F_EN};font-size:15pt;font-weight:bold;color:#7b2d26;margin:0 0 2pt">${h3.innerHTML}</h3>` : ""}${meta ? `<p dir="${dirOf(meta)}" style="font-size:10.5pt;color:#5a4f43;margin:0 0 6pt">${meta.innerHTML}</p>` : ""}${dt ? inner(dt) : ""}`));
      }
      else if (el.matches(".note")) out.push(box("border:1px solid #e5d6b3;border-right:4px solid #a5813b;background-color:#f5ecd7;padding:6pt 10pt", inner(el)));
      else out.push(el.outerHTML);
    }
    const html = `<meta charset="utf-8"><div style="font-family:${F_EN};font-size:12pt;line-height:1.5;color:#221b14">${out.join("")}</div>`;
    return { html, plain: tables ? textOfRich(doc.html) : textOfRich(out.join("")) };
  }
  function download(blob, name) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  /* the sheet as plain HTML to print or export: title, then each thing — a dvar Torah with its title, Rabbis and what
     it's on; pesukim and comments with their reference (Hebrew, as copying writes it) and English if wanted */
  function sheetDoc(sh, withEn, eco = false) {
    const h = [`<h1 dir="auto">${esc(sh.title)}</h1>`];
    if (sh.he) h.push(`<p class="sub" dir="rtl">${esc(sh.he)}</p>`);
    if (sh.sub) h.push(`<p class="sub" dir="auto">${esc(sh.sub)}</p>`);
    h.push(`<hr class="head-rule">`);
    for (const x of sh.items || []) {
      const it = sheetItemData(x, withEn); if (!it) continue;
      if (it.kind === "h") { h.push(`<h2 dir="auto">${esc(it.text)}</h2>`); continue; }
      if (it.kind === "n") { if (htmlToText(it.html)) { const nb = richHolder(sanitizeRich(it.html)); nb.querySelectorAll(".qt").forEach((q) => { q.className = "q"; }); nb.querySelectorAll(".nq").forEach((q) => q.replaceWith(...q.childNodes)); h.push(`<div class="note">${nb.innerHTML}</div>`); } continue; }
      if (it.kind === "dt") {
        const d = it.d, [oe] = onLabel(d.on), meta = [rabbisOut(d).join(" · "), oe].filter(Boolean).join(" — ");
        // the dvar Torah as written, its quotations of pesukim marked (as on the page), its links as plain words
        const body = richHolder(ourParsha(linkRich(d.html || plainToRich(d.text), d.src || [], d.qs || []), ourpFor(sh)));
        try { mergeIsoDom(body); } catch {}
        body.querySelectorAll("a, button, .dt-fav, sup.dt-n").forEach((a) => { if (a.matches("button, .dt-fav, sup.dt-n")) a.remove(); else { const sp = document.createElement("span"); sp.className = "src"; sp.append(...a.childNodes); a.replaceWith(sp); } });
        body.querySelectorAll(".dt-qt, .qt").forEach((q) => { q.className = "q"; });
        body.querySelectorAll(".nq").forEach((q) => q.replaceWith(...q.childNodes));
        body.querySelectorAll(".al-l, .al-c, .al-r").forEach((el) => { el.style.textAlign = { l: "left", c: "center", r: "right" }[/al-([lcr])/.exec(el.className)[1]]; });
        body.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((h) => { const p = document.createElement("p"); for (const at of h.attributes) if (at.name !== "class") p.setAttribute(at.name, at.value); p.className = "subh"; p.append(...h.childNodes); h.replaceWith(p); });
        body.querySelectorAll("[class]").forEach((el) => { if (!/^(src|q|subh|fs-(s|n|l|xl|xxl))$/.test(el.className)) el.removeAttribute("class"); });
        body.querySelectorAll("[data-n], [data-iso], [role], [tabindex], [title], [aria-label]").forEach((el) => ["data-n", "data-iso", "role", "tabindex", "title", "aria-label"].forEach((k) => el.removeAttribute(k)));
        if (sh.one) h.push(`<div class="dvt dvt-one"><div class="dt">${body.innerHTML}</div></div>`);
        else h.push(`<div class="dvt"><p class="kind-l">Dvar Torah · דבר תורה</p><h3 dir="auto">${esc(dvTitleOut(d))}</h3>${meta ? `<p class="meta" dir="auto">${esc(meta)}</p>` : ""}<div class="dt">${body.innerHTML}</div></div>`);
        continue;
      }
      let s = `<p class="ref" dir="rtl"><span class="badge">${esc(it.badge || "")}</span> ${esc(it.loc || it.ref)}<span class="refen"> · ${esc(it.refEn)}</span></p>`;
      it.rows.forEach((r, k) => { s += `<div class="row${k === it.rows.length - 1 ? " last" : ""}"><p class="he" dir="rtl">${r.n ? `<span class="num">${esc(r.n)}</span> ` : ""}${inlineOnly(r.he)}</p>` + (r.en ? `<p class="en" dir="ltr">${it.kind === "c" ? enLeadHTML(r.en, "drop") : r.en}</p>` : "") + `</div>`; });
      h.push(`<div class="src-block ${it.kind === "p" ? "pas" : `comm${settings.rashiScript !== false ? " rashi" : ""}`}">${s}</div>`);
    }
    const out = richHolder(h.join("\n"));
    out.querySelectorAll(".q").forEach((q) => q.setAttribute("style", eco ? "font-weight:bold" : "color:#9b2c22;font-weight:bold"));
    return { title: sh.title, html: out.innerHTML, eco };
  }
  // (the site's colours: accent #7b2d26, gold #a5813b, paper #f6f1e6 / #efe7d6, card #fbf8f1, rules #ddd2bd / #e8dfcc,
  // ink #221b14 / #5a4f43 / #8a7e6f; Rashi script for the meforshim when the site uses it)
  const SHEET_CSS = `
    .sheet-doc { font-family: "EB Garamond", Georgia, "Times New Roman", serif; font-size: 12pt; line-height: 1.5; color: #221b14; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .sheet-doc [dir="rtl"], .sheet-doc .he { font-family: "Noto Serif Hebrew", "Frank Ruhl Libre", "SBL Hebrew", "David", "Times New Roman", serif; text-align: right; }
    .sheet-doc h1 { font-size: 23pt; color: #7b2d26; margin: 0 0 2pt; text-align: center; font-weight: 600; }
    .sheet-doc .sub { text-align: center; color: #5a4f43; margin: 0 0 4pt; font-style: italic; }
    .sheet-doc .sub[dir="rtl"] { font-family: "Frank Ruhl Libre", "Noto Serif Hebrew", serif; font-style: normal; text-align: center; font-size: 14pt; }
    .sheet-doc .head-rule { border: 0; border-top: 3px double #a5813b; margin: 8pt 0 14pt; }
    .sheet-doc h2 { display: flex; align-items: center; gap: 10pt; font-size: 14pt; color: #7b2d26; margin: 18pt 0 8pt; font-weight: 600; text-align: center; break-after: avoid; page-break-after: avoid; }
    .sheet-doc h2::before, .sheet-doc h2::after { content: ""; flex: 1; border-top: 0.75pt solid #a5813b; }
    .sheet-doc p { margin: 0 0 4pt; }
    .sheet-doc .subh { font-weight: 700; font-size: 13.5pt; margin: 8pt 0 3pt; break-after: avoid; page-break-after: avoid; }
    .sheet-doc .al-l, .sheet-doc [dir].al-l { text-align: left; } .sheet-doc .al-c, .sheet-doc [dir].al-c { text-align: center; } .sheet-doc .al-r, .sheet-doc [dir].al-r { text-align: right; }
    .sheet-doc .src-block { border: 0.75pt solid #ddd2bd; border-right: 3pt solid #7b2d26; border-radius: 8pt; background: #fbf8f1; margin: 0 0 10pt; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
    .sheet-doc .src-block.comm { border-right-color: #a5813b; background: #fbf6ea; }
    .sheet-doc .ref { margin: 0; padding: 4pt 10pt; background: #efe7d6; border-bottom: 0.75pt solid #ddd2bd; color: #7b2d26; font-weight: 700; font-family: "Frank Ruhl Libre", "Noto Serif Hebrew", serif; font-size: 12pt; }
    .sheet-doc .badge { display: inline-block; background: #7b2d26; color: #fff; border-radius: 9pt; padding: 0 7pt; font-size: 10pt; font-weight: 700; margin-left: 4pt; }
    .sheet-doc .comm .badge { background: #a5813b; }
    .sheet-doc .refen { font-family: "EB Garamond", Georgia, serif; font-weight: 400; color: #8a7e6f; font-size: 10pt; }
    .sheet-doc .row { padding: 5pt 10pt 6pt; border-bottom: 0.5pt solid #e8dfcc; }
    .sheet-doc .row.last { border-bottom: 0; }
    .sheet-doc .row .he { font-size: 14pt; line-height: 1.7; margin: 0 0 2pt; }
    .sheet-doc .comm .row .he { font-size: 12.5pt; line-height: 1.75; text-align: justify; }
    .sheet-doc .comm.rashi .row .he { font-family: "Noto Rashi Hebrew", "Noto Serif Hebrew", serif; }
    .sheet-doc .num { display: inline-block; min-width: 13pt; text-align: center; color: #a5813b; font-family: "Frank Ruhl Libre", serif; font-weight: 700; font-size: 10.5pt; border: 0.75pt solid #a5813b; border-radius: 8pt; padding: 0 3pt; margin-left: 3pt; }
    .sheet-doc .en { color: #5a4f43; margin: 0; font-size: 11.5pt; }
    .sheet-doc .dvt { border: 0.75pt solid #ddd2bd; border-top: 2.5pt solid #7b2d26; border-radius: 8pt; background: #fbf8f1; padding: 7pt 12pt 9pt; margin: 0 0 10pt; }
    .sheet-doc .dvt.dvt-one { border: 0 !important; background: none; padding: 0; }
    .sheet-doc .kind-l { font-size: 8.5pt; letter-spacing: .08em; text-transform: uppercase; color: #8a7e6f; margin: 0 0 1pt; }
    .sheet-doc h3 { font-size: 15pt; color: #7b2d26; margin: 0 0 2pt; font-weight: 600; break-after: avoid; page-break-after: avoid; }
    .sheet-doc .meta { color: #5a4f43; font-size: 10.5pt; margin: 0 0 6pt; padding-bottom: 4pt; border-bottom: 0.5pt solid #e8dfcc; }
    .sheet-doc .q { color: #9b2c22; font-weight: 700; }
    .sheet-doc .src { color: #7b2d26; }
    .sheet-doc .note { background: #f5ecd7; border-right: 3pt solid #a5813b; border-radius: 6pt; padding: 6pt 10pt; margin: 0 0 10pt; }
    .sheet-doc table { border-collapse: collapse; margin: 0 0 8pt; }
    .sheet-doc td, .sheet-doc th { border: 0.5pt solid #ddd2bd; padding: 3pt 6pt; vertical-align: top; }
    .sheet-doc ul, .sheet-doc ol { margin: 0 0 6pt; padding-inline-start: 18pt; }
    .sheet-doc .fs-s { font-size: 10.5pt; } .sheet-doc .fs-n { font-size: 12pt; } .sheet-doc .fs-l { font-size: 15pt; } .sheet-doc .fs-xl { font-size: 18pt; } .sheet-doc .fs-xxl { font-size: 22pt; }
    .sheet-doc blockquote { margin: 0 0 6pt; padding-inline-start: 10pt; border-inline-start: 2pt solid #ddd2bd; }
    /* eco print (the owner, 13 Dec 2026: "same format minus all colours and the boxes in the background"): black only,
       no shading or boxes — a thin rule under each reference, dotted lines between pesukim, the headings' lines */
    .sheet-doc.eco, .sheet-doc.eco * { color: #000 !important; background: none !important; background-color: transparent !important; box-shadow: none !important; }
    .sheet-doc.eco .src-block, .sheet-doc.eco .dvt, .sheet-doc.eco .note { border: 0 !important; border-radius: 0 !important; margin: 0 0 13pt; padding: 0; overflow: visible; }
    .sheet-doc.eco .ref { padding: 0 0 2pt; margin: 0 0 3pt; border-bottom: 0.75pt solid #000 !important; }
    .sheet-doc.eco .badge { border: 0.75pt solid #000; border-radius: 9pt; padding: 0 6pt; margin-left: 5pt; font-weight: 700; }
    .sheet-doc.eco .row { padding: 4pt 0 5pt; border-bottom: 0.5pt dotted #000 !important; }
    .sheet-doc.eco .row.last { border-bottom: 0 !important; }
    .sheet-doc.eco .num { border-color: #000 !important; }
    .sheet-doc.eco .head-rule { border-top-color: #000 !important; }
    .sheet-doc.eco h2::before, .sheet-doc.eco h2::after { border-top-color: #000 !important; }
    .sheet-doc.eco .dvt { border-top: 0.75pt solid #000 !important; padding-top: 5pt; }
    .sheet-doc.eco .meta { border-bottom: 0.5pt dotted #000 !important; }
    .sheet-doc.eco .note { border-right: 1.5pt solid #000 !important; padding: 2pt 9pt 2pt 0; font-style: italic; }
    .sheet-doc.eco .q { font-weight: 700; }
    .sheet-doc.eco td, .sheet-doc.eco th { border-color: #000 !important; }
    .sheet-doc .kp { break-inside: avoid; page-break-inside: avoid; }
    .sheet-doc .kn { height: 64pt; margin-bottom: -64pt; pointer-events: none; }`;
  /* a heading never ends a page (the owner, 13 Dec 2026: "headings in sheets don't start at the bottom of a page — there
     should always be at least a few lines beneath it"): a section heading before a source block (kept whole) is
     wrapped with it; any other heading (with the label and details that go with it) is wrapped with an empty 64pt
     block that overlaps what follows. The wrapper may not be split, so when fewer than ~4 lines fit under the heading
     it goes over to the next page (WebKit ignores break-after: avoid). For printing and the web page; the PDF has its
     own rule (sheetPdf), Word keepNext. */
  function keepHeads(root) {
    const heads = root.querySelectorAll("h2, h3, p.ref, p.kind-l");
    const done = new Set();
    heads.forEach((h) => {
      if (done.has(h)) return;
      const grp = [h]; let n = h.nextElementSibling;
      while (n && n.matches("h3, p.meta, p.kind-l") && grp.length < 4) { grp.push(n); n = n.nextElementSibling; }
      grp.forEach((x) => done.add(x));
      const w = document.createElement("div"); w.className = "kp";
      h.before(w); grp.forEach((x) => w.append(x));
      if (n && n.matches(".src-block, .note") && h.matches("h2")) { w.append(n); return; }   // (a source block is kept whole: the heading goes with it)
      const k = document.createElement("div"); k.className = "kn"; k.setAttribute("aria-hidden", "true"); w.append(k);
    });
    return root;
  }
  const keptHtml = (html) => { const d = document.createElement("div"); d.innerHTML = html; return keepHeads(d).innerHTML; };
  function sheetHtmlFile(doc) {
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(doc.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;1,400&family=Frank+Ruhl+Libre:wght@400;700&family=Noto+Rashi+Hebrew:wght@400;600&family=Noto+Serif+Hebrew:wght@400;600&display=swap" rel="stylesheet">
<style>body { margin: 0; background: #f6f1e6; } main { max-width: 780px; margin: 0 auto; padding: 28px 22px 60px; } @page { size: A4; margin: 16mm; } @media print { body { background: none; } main { padding: 0; max-width: none; } }${SHEET_CSS}</style></head>
<body${doc.eco ? ' style="background:#fff"' : ""}><main class="sheet-doc${doc.eco ? " eco" : ""}">${keptHtml(doc.html)}</main></body></html>`;
  }
  // printing here: the sheet alone on the page (everything else hidden while printing — on an iPad, Print, then
  // "Save to Files" for a PDF)
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  /* (Safari zooms in when a box with small writing is tapped — and a page zoomed in leaves the top bar and the other
     fixed things behind as it scrolls: the owner, 20 Dec 2026, "the top bar and the subtitle menu and down arrow don't
     stick when scrolling sometimes". maximum-scale stops that zoom; Safari still lets a pinch zoom.) */
  if (isIOS()) { const vm = document.querySelector('meta[name="viewport"]'); if (vm && !/maximum-scale/.test(vm.content)) vm.content += ", maximum-scale=1"; }
  const isStandalone = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  function printSheet(doc, sh) {
    // (the owner, 13 Dec 2026: "opening print doesn't work on iPad for sheets" — a home-screen app on an iPad can't
    // print at all, and some in-app browsers can't either: there a PDF is made and handed over to print or keep)
    if (isIOS() && isStandalone()) { pdfFlow(doc, sh, "Printing can't open from the home-screen app, so here is a PDF to print"); return; }
    let opened = false; const mark = () => { opened = true; };
    window.addEventListener("beforeprint", mark, { once: true });
    setTimeout(() => { window.removeEventListener("beforeprint", mark); if (!opened && isIOS()) pdfFlow(doc, sh, "Printing didn't open here, so here is a PDF to print"); }, 1200);
    let area = $("#printArea"); if (area) area.remove();
    area = document.createElement("div"); area.id = "printArea";
    area.innerHTML = `<style>${SHEET_CSS}</style><div class="sheet-doc${doc.eco ? " eco" : ""}">${keptHtml(doc.html)}</div>`;
    document.body.append(area); document.body.classList.add("printing");
    const done = () => { document.body.classList.remove("printing"); area.remove(); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();   // (in the tap itself, for Safari; what's set aside for printing is hidden on the screen, so it can wait for afterprint)
  }
  /* ── a PDF made here (the owner, 13 Dec 2026: print on an iPad, GoodNotes): the sheet laid out on A4 pages (breaks
     between lines, never after a heading or a reference), each page drawn by the browser itself — its HTML in an SVG
     <foreignObject>, loaded from a data: URL (WebKit lets the canvas be read then) — at twice the size, the site's
     fonts written into it; the pages (JPEG) put into a PDF written by hand. Then: Share (Print, GoodNotes, Files…),
     Open, Download. ── */
  const PDF_W = 794, PDF_H = 1123, PDF_M = 50, PDF_S = 2;   // A4 at 96 dpi; margins; drawn at twice the size
  let PDF_FONTS = null;
  const b64 = (buf) => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  async function pdfFonts() {                                  // the site's fonts as @font-face rules with the files written in
    if (PDF_FONTS != null) return PDF_FONTS;
    try {
      const link = [...document.querySelectorAll('link[rel="stylesheet"]')].find((l) => /fonts\.googleapis\.com/.test(l.href));
      if (!link) return (PDF_FONTS = "");
      const css = await (await fetch(link.href)).text(), out = [];
      const blocks = css.split(/(?=\/\*\s*[\w-]+\s*\*\/\s*@font-face)/).filter((b) => /@font-face/.test(b) && /EB Garamond|Frank Ruhl Libre|Noto Serif Hebrew|Noto Rashi Hebrew/.test(b) && /\/\*\s*(hebrew|latin|latin-ext)\s*\*\//.test(b));
      await Promise.all(blocks.map(async (b, k) => {
        const m = /url\((https:[^)]+)\)/.exec(b); if (!m) return;
        const r = await fetch(m[1]); if (!r.ok) return;
        out[k] = b.replace(/\/\*[^*]*\*\//, "").replace(m[1], `data:font/woff2;base64,${b64(await r.arrayBuffer())}`);
      }));
      PDF_FONTS = out.filter(Boolean).join("\n");
    } catch { PDF_FONTS = ""; }
    return PDF_FONTS;
  }
  async function sheetPdf(doc, progress = () => {}) {
    const fonts = await pdfFonts(), CW = PDF_W - 2 * PDF_M, CH = PDF_H - 2 * PDF_M - 18;
    const host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    host.style.cssText = `position:fixed;left:-30000px;top:0;width:${CW}px;background:#fff;pointer-events:none`;
    host.innerHTML = `<style>${SHEET_CSS}</style><div class="sheet-doc${doc.eco ? " eco" : ""}">${doc.html}</div>`;
    document.body.append(host);
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const d = $(".sheet-doc", host), t0 = d.getBoundingClientRect().top, total = Math.ceil(d.getBoundingClientRect().height);
      // where a page may end: between blocks, rows, paragraphs and the lines of a paragraph
      const cuts = new Set([total]), keep = [];
      d.querySelectorAll(":scope > *, .row, p, li, tr, h1, h2, h3, blockquote").forEach((el) => {
        const r = el.getBoundingClientRect(); cuts.add(Math.round(r.top - t0)); cuts.add(Math.round(r.bottom - t0));
        if (el.matches("h1, h2, h3, p.ref, p.kind-l, p.meta")) {
          let s = el;                                   // (a heading that opens a framed block: the frame goes with it)
          while (s.parentElement && s.parentElement !== d && Math.abs(s.parentElement.getBoundingClientRect().top - r.top) < 16) s = s.parentElement;
          const a = Math.round(s.getBoundingClientRect().top - t0); cuts.add(a);
          keep.push([a, Math.round(r.bottom - t0)]);
        }
      });
      // headings that follow one another (label, title, details) go as one
      keep.sort((x, y) => x[0] - y[0]);
      const heads = [];
      for (const [a, b] of keep) { const l = heads[heads.length - 1]; if (l && a - l[1] <= 24) l[1] = Math.max(l[1], b); else heads.push([a, b]); }
      const UNDER = 72;                                 // at least ~3 lines under a heading on its page
      d.querySelectorAll("p, li").forEach((el) => {
        if (el.getBoundingClientRect().height < 80) return;
        const rg = document.createRange(); rg.selectNodeContents(el);
        for (const r of rg.getClientRects()) cuts.add(Math.round(r.bottom - t0) + 1);
      });
      const cl = [...cuts].filter((y) => y > 0).sort((a, b) => a - b), pages = [];
      for (let y0 = 0; y0 < total - 2; ) {
        let y1 = cl.filter((y) => y > y0 && y <= y0 + CH).pop();
        if (y1 == null) y1 = Math.min(total, y0 + CH);
        if (y1 < total) {                               // (no heading left at a page's foot: it goes over with what it heads)
          const k = heads.filter(([a, b]) => a > y0 + CH * .25 && a < y1 && y1 - b < UNDER).pop(); if (k) y1 = k[0];
        }
        pages.push([y0, y1]); y0 = y1;
      }
      // each page, drawn by the browser
      const xml = new XMLSerializer().serializeToString(Object.assign(document.createElement("div"), { innerHTML: `<style>${fonts}\n${SHEET_CSS} .sheet-doc{background:#fff}</style><div class="sheet-doc${doc.eco ? " eco" : ""}">${doc.html}</div>` }));
      const out = [];
      for (let i = 0; i < pages.length; i++) {
        progress(i + 1, pages.length);
        const [y0, y1] = pages[i], h = y1 - y0;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PDF_W * PDF_S}" height="${PDF_H * PDF_S}" viewBox="0 0 ${PDF_W} ${PDF_H}"><foreignObject x="${PDF_M}" y="${PDF_M}" width="${CW}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${CW}px;height:${h}px;overflow:hidden"><div style="margin-top:${-y0}px;width:${CW}px">${xml}</div></div></foreignObject></svg>`;
        const img = new Image();
        await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error("page image")); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
        try { await img.decode(); } catch {}
        await new Promise((r) => setTimeout(r, i ? 60 : 250));        // (WebKit: the fonts inside the image settle)
        const c = document.createElement("canvas"); c.width = PDF_W * PDF_S; c.height = PDF_H * PDF_S;
        const x = c.getContext("2d"); x.fillStyle = "#ffffff"; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 0, 0, c.width, c.height);
        x.fillStyle = doc.eco ? "#000000" : "#8a7e6f"; x.font = `${11 * PDF_S}px Georgia, serif`; x.textAlign = "center";
        x.fillText(`${doc.title} · ${i + 1} / ${pages.length}`, c.width / 2, (PDF_H - PDF_M / 2) * PDF_S);
        const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
        if (!blob) throw new Error("canvas");
        out.push({ bytes: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height });
      }
      return pdfFromJpegs(out, doc.title);
    } finally { host.remove(); }
  }
  function pdfFromJpegs(pages, title) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const add = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, ...body) => { offs[n] = len; add(`${n} 0 obj\n`); body.forEach(add); add("\nendobj\n"); };
    const W = 595.28, H = 841.89, N = pages.length;
    add("%PDF-1.4\n"); add(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const t16 = [...(title || "")].map((ch) => ch.codePointAt(0)).flatMap((cp) => cp > 0xffff ? [0xd800 + ((cp - 0x10000) >> 10), 0xdc00 + ((cp - 0x10000) & 0x3ff)] : [cp]).map((u) => u.toString(16).padStart(4, "0")).join("");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, `<< /Type /Pages /Count ${N} /Kids [${pages.map((_, i) => `${4 + 3 * i} 0 R`).join(" ")}] >>`);
    obj(3, `<< /Title <FEFF${t16}> /Creator (Tanach Reader) >>`);
    pages.forEach((p, i) => {
      const pn = 4 + 3 * i, cs = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
      obj(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${pn + 2} 0 R >> >> /Contents ${pn + 1} 0 R >>`);
      obj(pn + 1, `<< /Length ${cs.length} >>\nstream\n`, cs, "\nendstream");
      obj(pn + 2, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`, p.bytes, "\nendstream");
    });
    const xref = len, n = 4 + 3 * N;
    add(`xref\n0 ${n}\n0000000000 65535 f \n` + Array.from({ length: n - 1 }, (_, k) => `${String(offs[k + 1]).padStart(10, "0")} 00000 n \n`).join(""));
    add(`trailer\n<< /Size ${n} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: "application/pdf" });
  }
  // making it (a few seconds), then a small card to send it on — the tap there lets the share list open
  async function pdfFlow(doc, sh, why) {
    $$(".sh-pop").forEach((x) => x.remove());
    const card = document.createElement("div"); card.className = "sh-pop sh-pdf"; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", "PDF");
    card.innerHTML = `<div class="sh-pop-h">PDF <span class="he">להדפסה ולשמירה</span><button type="button" class="sh-pop-x" aria-label="Close">×</button></div>${why ? `<p class="sh-pdf-why">${esc(why)}.</p>` : ""}<p class="sh-pdf-st" aria-live="polite">Making the pages…</p><div class="sh-pdf-b"></div>`;
    document.body.append(card); card.classList.add("sheet-bottom", "pdf-card");
    const close = () => card.remove();
    card.addEventListener("click", (e) => { if (e.target.closest(".sh-pop-x")) close(); });
    const name = (sh && sh.title || doc.title || "sheet").replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80) || "sheet";
    let pdf;
    try { pdf = await sheetPdf(doc, (i, n) => { const st = $(".sh-pdf-st", card); if (st) st.textContent = `Making page ${i} of ${n}…`; }); }
    catch (err) { const st = $(".sh-pdf-st", card); if (st) st.textContent = "The PDF couldn't be made here — try “Edit in Word or Google Docs”, then print from there."; return; }
    if (!card.isConnected) return;
    const file = typeof File === "function" ? new File([pdf], name + ".pdf", { type: "application/pdf" }) : null, url = URL.createObjectURL(pdf);
    const share = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    $(".sh-pdf-st", card).textContent = `Ready — ${Math.max(1, Math.round(pdf.size / 1024))} KB.`;
    $(".sh-pdf-b", card).innerHTML = `${share ? `<button type="button" class="sh-pdf-share">Share — Print, GoodNotes, Files…</button>` : ""}<a class="sh-pdf-open" href="${url}" target="_blank" rel="noopener">Open</a><a class="sh-pdf-dl" href="${url}" download="${esc(name)}.pdf">Download</a>`;
    if (share) $(".sh-pdf-share", card).addEventListener("click", () => navigator.share({ files: [file], title: name }).then(close).catch(() => {}));
    setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
  }
  /* ── a Word document (.docx) made here from the sheet's HTML: paragraphs (right to left for Hebrew), headings,
     lists, tables, bold / italic / underline, the quotations of pesukim in red — in a zip made by hand ── */
  const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zipStore(files, type) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = typeof f.data === "string" ? enc.encode(f.data) : f.data, crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    }
    const cenLen = cen.reduce((n, x) => n + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cenLen, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type });
  }
  function docxOf(doc) {
    const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const xe = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
    const isHe = (t) => /[֐-׿]/.test(t);
    const body = [], ordered = [];
    const rtlOf = (el) => { const d = el.getAttribute && el.getAttribute("dir"); if (d === "rtl") return true; if (d === "ltr") return false; const m = /[A-Za-zא-ת]/.exec(el.textContent || ""); return m ? isHe(m[0]) : false; };
    const SZ = { "fs-s": 20, "fs-n": 24, "fs-l": 30, "fs-xl": 36, "fs-xxl": 44 };
    const run = (t, f) => {
      const he = isHe(t);
      const pr = (f.b ? "<w:b/><w:bCs/>" : "") + (f.i ? "<w:i/><w:iCs/>" : "") + (f.color ? `<w:color w:val="${f.color}"/>` : "") + (f.sz ? `<w:sz w:val="${f.sz}"/><w:szCs w:val="${f.sz + 2}"/>` : "") + (f.u ? '<w:u w:val="single"/>' : "") + (f.shd ? `<w:shd w:val="clear" w:color="auto" w:fill="${f.shd}"/>` : "") + (f.va ? `<w:vertAlign w:val="${f.va}"/>` : "") + (he ? "<w:rtl/>" : "");
      return `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ""}<w:t xml:space="preserve">${xe(t)}</w:t></w:r>`;
    };
    const runsOf = (node, f, acc) => {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { const t = n.data.replace(/\s+/g, " "); if (t) { // a run is all one direction: split Hebrew from English
            for (const piece of t.match(/[֐-׿][֐-׿\s.,:;'"״׳()\-–—!?]*|[^֐-׿]+/g) || []) acc.push(run(piece, f)); } continue; }
        if (n.nodeType !== 1) continue;
        const tag = n.tagName.toLowerCase();
        if (tag === "br") { acc.push("<w:r><w:br/></w:r>"); continue; }
        if (tag === "ul" || tag === "ol" || tag === "table") continue;
        const g = Object.assign({}, f), cl = n.className || "";
        if (tag === "b" || tag === "strong") g.b = true;
        if (tag === "i" || tag === "em") g.i = true;
        if (tag === "u") g.u = true;
        if (tag === "sup") g.va = "superscript"; if (tag === "sub") g.va = "subscript";
        if (/\bq\b/.test(cl)) { g.color = "9B2C22"; g.b = true; } else if (/\bsrc\b/.test(cl)) g.color = "7B2D26";
        if (/\bbadge\b/.test(cl)) { g.color = "FFFFFF"; g.b = true; g.shd = n.closest(".comm") ? "A5813B" : "7B2D26"; g.sz = 20; }
        if (/\brefen\b/.test(cl)) { g.color = "8A7E6F"; g.b = false; g.sz = 19; }
        if (/\bnum\b/.test(cl)) { g.color = "A5813B"; g.b = true; g.sz = 21; }
        const fs = /\bfs-(s|n|l|xl|xxl)\b/.exec(cl); if (fs) g.sz = SZ["fs-" + fs[1]];
        runsOf(n, g, acc);
      }
      return acc;
    };
    // a line aligned by hand (al-l / al-c / al-r, or its style): Word's left and right in a right-to-left paragraph are
    // its start and end, so they are turned round there
    const jcOf = (el) => {
      const c = /(?:^|\s)al-([lcr])(?:\s|$)/.exec(el.className || ""), t = c ? { l: "left", c: "center", r: "right" }[c[1]] : (el.style && el.style.textAlign) || "";
      if (t === "center") return '<w:jc w:val="center"/>';
      if (t !== "left" && t !== "right") return "";
      return `<w:jc w:val="${(t === "left") !== rtlOf(el) ? "left" : "right"}"/>`;
    };
    const para = (el, style, ppr = "", f = {}) => {
      const acc = runsOf(el, f, []); if (!acc.length && !style) return;
      body.push(`<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}${ppr}${rtlOf(el) ? "<w:bidi/>" : ""}${jcOf(el)}</w:pPr>${acc.join("")}</w:p>`);
    };
    const list = (el, lvl) => {
      const num = el.tagName === "OL" ? (ordered.push(1), ordered.length + 1) : 1;
      for (const li of el.children) {
        if (li.tagName !== "LI") continue;
        para(li, "ListParagraph", `<w:numPr><w:ilvl w:val="${Math.min(lvl, 4)}"/><w:numId w:val="${num}"/></w:numPr>`);
        for (const k of li.children) if (k.tagName === "UL" || k.tagName === "OL") list(k, lvl + 1);
      }
    };
    const table = (el) => {
      const rows = [...el.rows]; if (!rows.length) return;
      const cols = Math.max(...rows.map((r) => [...r.cells].reduce((n, c) => n + (c.colSpan || 1), 0)));
      const cw = Math.floor(9752 / cols);
      let x = `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="${cw * cols}" w:type="dxa"/>${rtlOf(el) ? "<w:bidiVisual/>" : ""}</w:tblPr><w:tblGrid>${`<w:gridCol w:w="${cw}"/>`.repeat(cols)}</w:tblGrid>`;
      for (const r of rows) {
        x += "<w:tr>";
        for (const c of r.cells) {
          const keep = body.length; para(c, "", "", c.tagName === "TH" ? { b: true } : {}); const ps = body.splice(keep).join("") || "<w:p/>";
          x += `<w:tc><w:tcPr><w:tcW w:w="${cw * (c.colSpan || 1)}" w:type="dxa"/>${c.colSpan > 1 ? `<w:gridSpan w:val="${c.colSpan}"/>` : ""}</w:tcPr>${ps}</w:tc>`;
        }
        x += "</w:tr>";
      }
      body.push(x + "</w:tbl>");
    };
    /* a source (pesukim, a meforash): a framed table — its reference on a tinted first row, then a row for each pasuk
       or comment with a line between, a thick edge on the right in the site's red (pesukim) or gold (meforshim) */
    const srcTable = (el) => {
      const comm = /\bcomm\b/.test(el.className), edge = comm ? "A5813B" : "7B2D26", tint = comm ? "FBF6EA" : "FBF8F1", TW = 9752;
      const b = (side, sz, color, val = "single") => `<w:${side} w:val="${val}" w:sz="${sz}" w:space="0" w:color="${color}"/>`, nil = (side) => `<w:${side} w:val="nil"/>`;
      const borders = doc.eco ? `${nil("top")}${nil("left")}${nil("bottom")}${nil("right")}${b("insideH", 4, "000000", "dotted")}` : `${b("top", 4, "DDD2BD")}${b("left", 4, "DDD2BD")}${b("bottom", 4, "DDD2BD")}${b("right", 24, edge)}${b("insideH", 4, "E8DFCC")}`;
      let x = `<w:tbl><w:tblPr><w:tblW w:w="${TW}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>${borders}</w:tblBorders><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="160" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="160" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${TW}"/></w:tblGrid>`;
      const cell = (fill, make, keepNext) => { const keep = body.length; make(); const ps = body.splice(keep).join("") || "<w:p/>"; x += `<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="${TW}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="${fill}"/></w:tcPr>${keepNext ? ps.replace(/<w:pPr>/g, "<w:pPr><w:keepNext/>") : ps}</w:tc></w:tr>`; };
      for (const k of el.children) {
        if (k.matches("p.ref")) cell("EFE7D6", () => para(k, "Ref", doc.eco ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="000000"/></w:pBdr>' : ""), true);
        else if (k.matches(".row")) cell(tint, () => { for (const q of k.children) para(q, q.matches(".he") ? (comm ? "CommHe" : "PasukHe") : "EnText"); });
      }
      body.push(x + "</w:tbl>", `<w:p><w:pPr><w:spacing w:after="0" w:line="160" w:lineRule="exact"/></w:pPr></w:p>`);
    };
    const walk = (root) => {
      for (const el of root.children) {
        const tag = el.tagName.toLowerCase(), cl = el.className || "";
        if (tag === "div" && /\bsrc-block\b/.test(cl)) { srcTable(el); continue; }
        if (tag === "hr") { body.push(`<w:p><w:pPr><w:pBdr><w:bottom w:val="double" w:sz="6" w:space="1" w:color="A5813B"/></w:pBdr><w:spacing w:after="240"/></w:pPr></w:p>`); continue; }
        if (tag === "p" && /\bkind-l\b/.test(cl)) { para(el, "Kind"); continue; }
        if (tag === "h1") para(el, "Title");
        else if (tag === "h2") para(el, "Heading1");
        else if (tag === "h3") para(el, "Heading2");
        else if (tag === "ul" || tag === "ol") list(el, 0);
        else if (tag === "table") table(el);
        else if (tag === "blockquote") para(el, "Quote");
        else if (tag === "div" || tag === "section") { if (/\bnote\b/.test(cl)) { const keep = body.length; walk(el); for (let k = keep; k < body.length; k++) body[k] = body[k].replace("<w:pPr>", '<w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F5ECD7"/>'); } else walk(el); }
        else if (tag === "p") para(el, /\bsubh\b/.test(cl) ? "SubHead" : /\bsub\b/.test(cl) ? "Subtitle" : /\bmeta\b/.test(cl) ? "Meta" : /\bref\b/.test(cl) ? "Ref" : /\ben\b/.test(cl) ? "EnText" : "");
        else para(el, "");
      }
    };
    walk(richHolder(doc.html));
    const pPr = (x) => `<w:pPr>${x}</w:pPr>`;
    const style = (id, name, ppr, rpr, extra = "") => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>${extra}${ppr ? pPr(ppr) : ""}${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}</w:style>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}>
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia" w:eastAsia="Georgia" w:cs="Times New Roman"/><w:sz w:val="22"/><w:szCs w:val="26"/><w:lang w:val="en-GB" w:bidi="he-IL"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
${style("Title", "Title", '<w:jc w:val="center"/><w:spacing w:after="40"/>', '<w:b/><w:bCs/><w:color w:val="7B2D26"/><w:sz w:val="44"/><w:szCs w:val="48"/>', "<w:qFormat/>")}
${style("Subtitle", "Subtitle", '<w:jc w:val="center"/><w:spacing w:after="60"/>', '<w:i/><w:color w:val="5A4F43"/><w:sz w:val="23"/><w:szCs w:val="28"/>', "<w:qFormat/>")}
${style("Heading1", "heading 1", '<w:keepNext/><w:jc w:val="center"/><w:spacing w:before="300" w:after="140"/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="3" w:color="A5813B"/></w:pBdr><w:outlineLvl w:val="0"/>', '<w:b/><w:bCs/><w:color w:val="7B2D26"/><w:sz w:val="28"/><w:szCs w:val="32"/>', "<w:qFormat/>")}
${style("Heading2", "heading 2", '<w:keepNext/><w:spacing w:before="0" w:after="40"/><w:outlineLvl w:val="1"/>', '<w:b/><w:bCs/><w:color w:val="7B2D26"/><w:sz w:val="30"/><w:szCs w:val="34"/>', "<w:qFormat/>")}
${style("SubHead", "Subheading", '<w:keepNext/><w:spacing w:before="160" w:after="60"/>', '<w:b/><w:bCs/><w:sz w:val="27"/><w:szCs w:val="31"/>')}
${style("Kind", "Kind", '<w:keepNext/><w:spacing w:before="240" w:after="0"/><w:pBdr><w:top w:val="single" w:sz="18" w:space="6" w:color="7B2D26"/></w:pBdr>', '<w:caps/><w:color w:val="8A7E6F"/><w:sz w:val="17"/><w:szCs w:val="19"/><w:spacing w:val="16"/>')}
${style("PasukHe", "Pasuk", '<w:jc w:val="right"/><w:spacing w:after="40" w:line="300" w:lineRule="auto"/>', '<w:sz w:val="28"/><w:szCs w:val="30"/>')}
${style("CommHe", "Meforash", '<w:jc w:val="both"/><w:spacing w:after="40" w:line="300" w:lineRule="auto"/>', '<w:sz w:val="24"/><w:szCs w:val="26"/>')}
${style("Meta", "Meta", '<w:keepNext/><w:spacing w:after="120"/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="3" w:color="E8DFCC"/></w:pBdr>', '<w:color w:val="5A4F43"/><w:sz w:val="20"/><w:szCs w:val="22"/>')}
${style("Ref", "Reference", '<w:keepNext/><w:spacing w:before="0" w:after="0"/>', '<w:b/><w:bCs/><w:color w:val="7B2D26"/><w:sz w:val="23"/><w:szCs w:val="27"/>')}
${style("EnText", "English", '<w:spacing w:after="40"/>', '<w:color w:val="5A4F43"/><w:sz w:val="21"/>')}
${style("Quote", "Quote", '<w:ind w:left="360" w:right="360"/>', "")}
${style("ListParagraph", "List Paragraph", '<w:spacing w:after="40"/><w:contextualSpacing/>', "")}
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="B9AB92"/><w:left w:val="single" w:sz="4" w:space="0" w:color="B9AB92"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="B9AB92"/><w:right w:val="single" w:sz="4" w:space="0" w:color="B9AB92"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="B9AB92"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="B9AB92"/></w:tblBorders><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
</w:styles>`;
    const lvls = (fmts) => fmts.map(([f, t], l) => `<w:lvl w:ilvl="${l}"><w:start w:val="1"/><w:numFmt w:val="${f}"/><w:lvlText w:val="${t}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 * (l + 1)}" w:hanging="360"/></w:pPr></w:lvl>`).join("");
    const BUL = [["bullet", "•"], ["bullet", "◦"], ["bullet", "▪"], ["bullet", "•"], ["bullet", "◦"]], DEC = [["decimal", "%1."], ["lowerLetter", "%2."], ["lowerRoman", "%3."], ["decimal", "%4."], ["lowerLetter", "%5."]];
    const numbering = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>${lvls(BUL)}</w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>${lvls(DEC)}</w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${ordered.map((_, k) => `<w:num w:numId="${k + 2}"><w:abstractNumId w:val="1"/>${[0, 1, 2, 3, 4].map((l) => `<w:lvlOverride w:ilvl="${l}"><w:startOverride w:val="1"/></w:lvlOverride>`).join("")}</w:num>`).join("")}</w:numbering>`;
    // eco: black only, no shading
    const ink = (x) => (doc.eco ? x.replace(/<w:shd [^>]*\/>/g, "").replace(/(w:color w:val=|w:color=)"[0-9A-Fa-f]{6}"/g, '$1"000000"') : x);
    const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body.join("")}<w:sectPr><w:footerReference w:type="default" r:id="rId4"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1077" w:right="1077" w:bottom="1077" w:left="1077" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    return zipStore([
      { name: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
      { name: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
      { name: "docProps/core.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xe(doc.title || "")}</dc:title><dc:creator>Tanach Reader</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</dcterms:created></cp:coreProperties>` },
      { name: "word/_rels/document.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${R}/numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="${R}/settings" Target="settings.xml"/><Relationship Id="rId4" Type="${R}/footer" Target="footer1.xml"/></Relationships>` },
      { name: "word/document.xml", data: ink(document) },
      { name: "word/styles.xml", data: ink(styles) },
      { name: "word/numbering.xml", data: numbering },
      { name: "word/settings.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ${W}><w:zoom w:percent="100"/><w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><w:themeFontLang w:val="en-GB" w:bidi="he-IL"/></w:settings>` },
      { name: "word/footer1.xml", data: ink(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${W}><w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="0"/></w:pPr><w:r><w:rPr><w:color w:val="8A7E6F"/><w:sz w:val="17"/>${isHe(doc.title || "") ? "<w:rtl/>" : ""}</w:rPr><w:t xml:space="preserve">${xe(doc.title || "")}</w:t></w:r><w:r><w:rPr><w:color w:val="8A7E6F"/><w:sz w:val="17"/></w:rPr><w:t xml:space="preserve"> · </w:t></w:r><w:fldSimple w:instr=" PAGE "><w:r><w:rPr><w:color w:val="8A7E6F"/><w:sz w:val="17"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`) },
    ], "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  }
  /* the search filters' dropdowns as small pills (the owner, 11 Dec 2026: "improve formatting of search drop downs …
     especially on phone"): each native <select> lies unseen over a pill of its own width (not the longest option's)
     that names the filter, or shows what it is set to — gold, with × to clear it; tapping still opens the device's own
     list. Kept up to date on every change in the filters (a page may set one select from another). */
  const PILL_L = { sf: ["ספרים נוספים", "Sefer beyond Tanach"], sefer: ["ספר", "Sefer"], parsha: ["פרשה", "Parsha"], chag: ["חג / תענית", "Festival or fast"], mef: ["מבאר את", "Explains a meforash"], rabbi: ["רב", "Rabbi"], tp: ["נושא", "Topic"], th: ["דרך", "Method"], cid: ["מפרש", "Meforash"] };
  const PILL_CH = `<svg class="fp-ch" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  /* several of one kind in one filter (where the page takes it — data-multi): each one picked is added ("בראשית + נח"),
     × clears them (the owner, 16–17 Dec 2026: "search several tags of the same type at the same time, eg two parshiot") */
  const MULTI_F = new Set(["parsha", "sefer", "sf", "chag", "mef", "rabbi", "th", "tp"]);
  const optLabel = (sel, v) => { const o = [...sel.options].find((x) => x.value === v); return o ? o.textContent.replace(/\s*\(\d+\)\s*$/, "").trim() : v; };
  function setSelVal(sel, v) {
    $$("option[data-multi]", sel).forEach((o) => o.remove());
    if (v && v.includes("|")) { const o = document.createElement("option"); o.value = v; o.dataset.multi = "1"; o.hidden = true; o.textContent = v.split("|").map((x) => optLabel(sel, x)).join(" + "); sel.append(o); }
    sel.value = v; sel.dataset.vals = v || "";
  }
  function pillFilters(root) {
    if (!root) return;
    $$("select", root).forEach((sel) => {
      if (sel.closest(".fpill")) return;
      if (MULTI_F.has(sel.dataset.f) && sel.closest("[data-multi]")) {
        sel.title = "Pick one — then another to have both";
        sel.addEventListener("change", () => {
          const v = sel.value, prev = (sel.dataset.vals || "").split("|").filter(Boolean);
          if (!v) { setSelVal(sel, ""); return; }
          if (v.includes("|") || !prev.length || prev.includes(v)) { setSelVal(sel, prev.includes(v) && prev.length > 1 ? prev.join("|") : v); return; }
          setSelVal(sel, [...prev, v].join("|"));
        }, true);
      }
      const [he, en] = PILL_L[sel.dataset.f] || [sel.getAttribute("aria-label") || "", sel.getAttribute("aria-label") || ""];
      const p = document.createElement("span"); p.className = "fpill"; p.dir = "rtl";
      p.innerHTML = `<span class="fp-box"><span class="fp-l">${esc(he)}</span><span class="fp-v" dir="auto"></span>${PILL_CH}</span><button type="button" class="fp-x" aria-label="Clear the ${esc(en.toLowerCase())} filter" hidden>×</button>`;
      sel.replaceWith(p); $(".fp-box", p).append(sel); sel.classList.remove("set");
      $(".fp-x", p).addEventListener("click", () => { sel.value = ""; sel.dispatchEvent(new Event("change", { bubbles: true })); sel.focus({ preventScroll: true }); });
    });
    const sync = () => $$(".fpill", root).forEach((p) => {
      const sel = $("select", p), o = sel.selectedOptions[0], on = !!sel.value;
      p.classList.toggle("set", on); p.classList.toggle("off", sel.disabled);
      $(".fp-v", p).textContent = on && o ? o.textContent.replace(/\s*\(\d+\)\s*$/, "").trim() : "";
      $(".fp-x", p).hidden = !on;
    });
    if (!root.dataset.pills) { root.dataset.pills = "1"; root.addEventListener("change", sync); }
    sync();
  }
  const DT_F = { q: "", sec: "", sefer: "", sf: "", parsha: "", c: "", v: "", rabbi: "", th: "", tp: "", chag: "", mef: "", intro: "" };
  /* the Divrei Torah page and its Sheets beside it (#divrei-torah, #sheets) */
  const dtSub = (on) => `<nav class="dt-sub" aria-label="Divrei Torah and sheets"><a href="#divrei-torah" class="${on === "dt" ? "on" : ""}">Divrei Torah <span class="he">דברי תורה</span></a><a href="#sheets" class="${on === "sh" ? "on" : ""}">Sheets <span class="he">דפי מקורות</span></a></nav>`;
  // a dvar Torah's card (with ＋ to put it on a sheet)
  function dvCardHTML(d) {
    const [oe, oh] = onLabel(d.on), n = new Set((d.src || []).map(srcKey)).size;
    const tags = [...dvTopics(d).map((id) => `<span class="dc-tag dc-th dc-tp" dir="auto">${esc(themeOf(id).name)}</span>`), ...dvMethods(d).map((id) => `<span class="dc-tag dc-th" dir="auto">${esc(themeOf(id).name)}</span>`), ...dvMef(d).map((id) => { const m = mefOf(id); return m ? `<span class="dc-tag">${esc(m[1])} · <span class="he">${esc(m[2])}</span></span>` : ""; }), (d.on || {}).intro ? `<span class="dc-tag">Introduction · <span class="he">פתיחה</span></span>` : ""].join("");
    const sum = d.summary && d.summary.text ? d.summary.text : (d.text || "").slice(0, 260);
    return `<div class="dcard-w"><a class="dcard" href="#dvar-${d.id}">
        <div class="dc-title" dir="auto">${esc(dvTitle(d))}</div>
        ${dvRabbisOf(d).length || oe ? `<div class="dc-on">${dvRabbisOf(d).map((r) => `<span class="dc-rabbi" dir="auto">${esc(r)}</span>`).join("")}${oe ? `<span class="en">${esc(oe)}</span><span class="he">${esc(oh)}</span>` : ""}</div>` : ""}
        ${tags ? `<div class="dc-tags">${tags}</div>` : ""}
        <div class="dc-date">${esc(dvarDate(d.u || d.t))} · ${n} source${n === 1 ? "" : "s"}</div>
        ${d.summary && d.summary.text ? `<div class="dc-text" dir="${lineDir(sum)}">${esc(sum)}</div>` : `<div class="dc-text dv-prev">${dvPreviewHTML(d, 240)}</div>`}
      </a><button type="button" class="dc-add" data-sheet-dt="${d.id}" aria-label="Add “${esc(dvTitle(d))}” to a sheet" title="Add to a sheet">＋</button></div>`;
  }
  const dvRabbis = () => [...new Set(divrei.flatMap((d) => dvRabbisOf(d).map((r) => r.trim())).filter(Boolean))].sort((a, b) => (a === YOU) - (b === YOU) || a.localeCompare(b));
  /* the divrei Torah filters — the Divrei Torah page's, and a sheet's "＋ Dvar Torah" (the owner, 12 Dec 2026: "when
     adding divrei Torah to sheet include regular divrei Torah search stuff eg tags") */
  function dvFiltersHTML(F, all, nums = true) {
    const cnt = (fn) => (x) => all.filter((d) => fn(d, x)).length, rabbis = dvRabbis(), nIntro = all.filter((d) => (d.on || {}).intro).length, nSf = all.filter((d) => dvSf(d).length).length;
    const sfo = nSf ? sfOptions(cnt((d, id) => dvSf(d).some((x) => x.id === id))) : "";
    const ropts = `<option value="">כל הרבנים</option>` + rabbis.map((v) => `<option value="${esc(v)}">${esc(v)} (${all.filter((d) => dvRabbisOf(d).includes(v)).length})</option>`).join("");
    const topts = themeOptions(cnt((d, id) => dvThemes(d).includes(id)), "method"), popts = themeOptions(cnt((d, id) => dvThemes(d).includes(id)), "topic");
    return `<div class="sp-filters sp-compact" data-multi>
          <div class="sp-chips" data-f="sec">${[["", "All"], ...INDEX.sections.map((s) => [s.id, s.en, s.he])].map(([v, en, he]) => `<button type="button" data-v="${v}" class="${F.sec === v ? "on" : ""}">${esc(en)}${he ? ` <span class="he">${esc(he)}</span>` : ""}</button>`).join("")}${nSf ? `<button type="button" data-v="sf" class="${F.sec === "sf" ? "on" : ""}" title="On a sefer beyond Tanach — Gemara, Mishnah, Midrash, Rambam …">Beyond Tanach <span class="he">ספרים נוספים</span> <small>${nSf}</small></button>` : ""}<button type="button" class="sp-intro${F.intro ? " on" : ""}" aria-pressed="${!!F.intro}" title="Introductions to a parsha or a sefer">Introductions <span class="he">פתיחות</span>${nIntro ? ` <small>${nIntro}</small>` : ""}</button></div>
          <div class="sp-row sp-wrap">
            ${popts ? `<select data-f="tp" aria-label="Topic"><option value="">כל הנושאים</option>${popts}</select>` : ""}
            ${topts ? `<select data-f="th" aria-label="Method"><option value="">כל הדרכים</option>${topts}</select>` : ""}
            <select data-f="sefer" aria-label="On which sefer"><option value="">כל הספרים</option>${seferOptions(cnt((d, s) => onSefer(d.on || {}) === s || dvBks(d.on).includes(s)))}</select>
            <select data-f="parsha" aria-label="On which parsha"><option value="">כל הפרשיות</option>${parshaOptions(cnt((d, id) => onMatches(d, { parsha: id })), null, true)}</select>
            ${sfo ? `<select data-f="sf" aria-label="On a sefer beyond Tanach"><option value="">כל שאר הספרים</option>${sfo}</select>` : ""}
            <select data-f="chag" aria-label="Festival or fast day"><option value="">כל החגים והתעניות</option>${chagOptions(cnt((d, id) => dvChag(d).includes(id)))}</select>
            <select data-f="mef" aria-label="Explains a meforash"><option value="">כל המפרשים</option>${mefOptions(cnt((d, id) => dvMef(d).includes(id)))}</select>
            ${rabbis.length ? `<select data-f="rabbi" aria-label="Rabbi">${ropts}</select>` : ""}
            ${nums ? `<input data-f="c" value="${esc(F.c || "")}" placeholder="פרק" aria-label="Perek (פרק)" class="sp-num" dir="rtl" inputmode="text" enterkeyhint="search">
            <input data-f="v" value="${esc(F.v || "")}" placeholder="פסוק" aria-label="Pasuk (פסוק)" class="sp-num" dir="rtl" inputmode="text" enterkeyhint="search">` : ""}
            <button type="button" class="sp-clear">Clear</button>
          </div>
        </div>`;
  }
  function dvFiltersWire(root, F, draw, reset) {
    const box = $(".sp-filters", root); if (!box) return;
    $$("select", box).forEach((s) => setSelVal(s, F[s.dataset.f] || ""));
    pillFilters(box);
    let t = 0;
    $$("input[data-f]", box).forEach((inp) => inp.addEventListener("input", () => { F[inp.dataset.f] = inp.value; clearTimeout(t); t = setTimeout(draw, 150); }));
    $$("select", box).forEach((sel) => sel.addEventListener("change", () => {
      F[sel.dataset.f] = sel.value;
      if (sel.dataset.f === "parsha" && sel.value) { const bs = [...new Set(sel.value.split("|").map((x) => ptagP(x).range[0]))]; F.sefer = bs.length === 1 ? bs[0] : ""; const ss = $('select[data-f="sefer"]', box); if (ss) setSelVal(ss, F.sefer); }
      if (sel.dataset.f === "sefer" && F.parsha && sel.value && !F.parsha.split("|").some((x) => sel.value.split("|").includes(ptagP(x).range[0]))) { F.parsha = ""; const sp = $('select[data-f="parsha"]', box); if (sp) setSelVal(sp, ""); }
      draw();
    }));
    $(".sp-chips", box).addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.classList.contains("sp-intro")) { F.intro = F.intro ? "" : "1"; b.classList.toggle("on", !!F.intro); b.setAttribute("aria-pressed", String(!!F.intro)); draw(); return; }
      F.sec = b.dataset.v; $$(".sp-chips button[data-v]", box).forEach((x) => x.classList.toggle("on", x === b)); draw();
    });
    $(".sp-clear", box).addEventListener("click", () => { Object.keys(F).forEach((k) => (F[k] = "")); reset(); });
  }
  function dvTextMatch(d, q) {
    if (!q || !q.trim()) return true;
    const t = `${dvTitle(d)} ${dvRabbisOf(d).join(" ")} ${rabbisOut(d).join(" ")} ${dvThemes(d).map((id) => themeOf(id).name).join(" ")} ${dvSf(d).map((x) => sfLabel(x).join(" ")).join(" ")} ${d.summary ? d.summary.text : ""} ${d.text}`, he = heNorm(t), en = t.toLowerCase();
    for (const w of q.trim().split(/\s+/)) if (/[א-ת]/.test(w) ? !he.includes(heNorm(w)) : !en.includes(w.toLowerCase())) return false;
    return true;
  }
  /* your topics and methods, to rename, delete or turn from one kind to the other (the owner, 16 Dec 2026: "add ability
     to edit tags already created") — from the Divrei Torah page, as in the editor */
  /* a Rabbi's name changed — or taken off — in every dvar Torah (the owner, 18 Dec 2026: "add ability to edit rabbi tags") */
  function rabbiRename(from, to) {
    to = (to || "").replace(/\s+/g, " ").trim(); if (isYou(to)) to = YOU; let n = 0;
    for (const d of divrei) {
      const rs = dvRabbisOf(d); if (!rs.includes(from)) continue;
      d.rabbis = [...new Set(rs.map((r) => (r === from ? to : r)).filter(Boolean))]; delete d.rabbi; d.u = Date.now(); n++;
    }
    if (n) saveDivrei();
    return n;
  }
  /* (the owner, 20 Dec 2026: "allow for the rearrangement of the order of tags"): a tag dragged along its row goes where
     it's dropped — with a mouse straight away, with a finger once it's been held a moment (a quick swipe still scrolls).
     onOrder gets the tags' data-ord in their new order. */
  const reorderIn = (arr, order) => { const pos = order.slice().sort((a, b) => a - b), vals = order.map((i) => arr[i]), out = arr.slice(); pos.forEach((p, k) => { out[p] = vals[k]; }); return out; };
  function tagDrag(row, onOrder) {
    if (!row || row._drag) return; row._drag = true;
    let st = null, dropped = 0;
    const chips = () => [...row.children].filter((c) => c.hasAttribute("data-ord"));
    const chipOf = (t) => { const c = t && t.closest ? t.closest("[data-ord]") : null; return c && c.parentElement === row ? c : null; };
    const begin = () => { st.on = true; st.chip.classList.add("tag-drag"); row.classList.add("tags-dragging"); try { row.setPointerCapture(st.id); } catch {} if (navigator.vibrate) try { navigator.vibrate(8); } catch {} };
    const end = (e) => {
      if (!st || (e && e.pointerId !== st.id)) return;
      clearTimeout(st.t); const s0 = st; st = null;
      if (!s0.on) return;
      s0.chip.classList.remove("tag-drag"); row.classList.remove("tags-dragging"); dropped = Date.now();
      const order = chips().map((c) => +c.dataset.ord);
      if (order.some((v, k) => v !== s0.was[k])) onOrder(order);
    };
    row.addEventListener("pointerdown", (e) => {
      const chip = chipOf(e.target);
      if (!chip || e.button > 0 || chips().length < 2 || e.target.closest("input, select, textarea, button[aria-label^='Remove'], .tag-h")) return;
      st = { chip, id: e.pointerId, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType !== "mouse", was: chips().map((c) => +c.dataset.ord) };
      if (st.touch) st.t = setTimeout(() => { if (st && !st.on) begin(); }, 280);
    });
    row.addEventListener("pointermove", (e) => {
      if (!st || e.pointerId !== st.id) return;
      if (!st.on) {
        const far = Math.hypot(e.clientX - st.x, e.clientY - st.y);
        if (st.touch) { if (far > 10) { clearTimeout(st.t); st = null; } return; }   // (moved before the hold: a scroll)
        if (far < 6) return;
        begin();
      }
      e.preventDefault();
      const over = chipOf(document.elementFromPoint(e.clientX, e.clientY));
      if (over && over !== st.chip) {
        const r = over.getBoundingClientRect(), rtl = getComputedStyle(row).direction === "rtl";
        const after = (e.clientX > r.left + r.width / 2) !== rtl;
        if (after ? over.nextSibling !== st.chip : over.previousSibling !== st.chip) row.insertBefore(st.chip, after ? over.nextSibling : over);
      }
    });
    row.addEventListener("pointerup", end); row.addEventListener("pointercancel", end);
    row.addEventListener("touchmove", (e) => { if (st && st.on) e.preventDefault(); }, { passive: false });
    row.addEventListener("contextmenu", (e) => { if (st) e.preventDefault(); });
    row.addEventListener("click", (e) => { if (Date.now() - dropped < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
  }
  function tagManager(after, opts = {}) {
    closeDvarPopup();
    const pop = document.createElement("div"); pop.className = "dt-pop tm-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Your Rabbis, topics and methods");
    // (You: your name for what's exported, changed here — the tag itself stays "You")
    const rrow = (r) => r === YOU ? `<div class="dv-thm-r tm-you"><span class="tm-you-l">You</span><input type="text" class="tm-myname" value="${esc(myName())}" placeholder="Your name — in what you export" dir="auto" aria-label="Your name, for “You” in what you export" autocomplete="name"><small>${divrei.filter((y) => dvRabbisOf(y).includes(YOU)).length}</small></div>`
      : `<div class="dv-thm-r" data-rabbi="${esc(r)}"><input type="text" value="${esc(r)}" dir="auto" aria-label="Rename ${esc(r)}"><small>${divrei.filter((y) => dvRabbisOf(y).includes(r)).length}</small><button type="button" class="dv-thm-del rb-del" aria-label="Take ${esc(r)} off every dvar Torah">✕</button></div>`;
    const draw = () => {
      const row = (x) => `<div class="dv-thm-r" data-id="${x.id}"><input type="text" value="${esc(x.name)}" dir="auto" aria-label="Rename ${esc(x.name)}"><button type="button" class="dv-thm-k${isTopic(x) ? " tp" : ""}" title="${isTopic(x) ? "A topic — tap to make it a method" : "A method — tap to make it a topic"}">${isTopic(x) ? "Topic · נושא" : "Method · דרך"}</button><small>${divrei.filter((y) => dvThemes(y).includes(x.id)).length}</small><button type="button" class="dv-thm-del" aria-label="Delete ${esc(x.name)}">✕</button></div>`;
      const rs = dvRabbis(); if (!rs.includes(YOU)) rs.push(YOU);
      pop.innerHTML = `<div class="dtp-card tm-card"><button type="button" class="dtp-x" aria-label="Close">${iconX}</button>
        <div class="dv-thm-h">Your tags <span class="he">התגיות שלך</span><span class="dv-thm-n">rename in place — in every dvar Torah · ⇄ changes a topic to a method · ✕ takes it off every dvar Torah</span></div>
        <div class="tm-g tm-rabbis"><b>Rabbis · רבנים</b>${rs.map(rrow).join("") || `<p class="dv-note">None yet.</p>`}</div>
        <div class="tm-new"><input type="text" class="tm-in" placeholder="A new one…" dir="auto" aria-label="A new topic or method" autocomplete="off"><button type="button" class="tm-add" data-k="topic">＋ Topic</button><button type="button" class="tm-add" data-k="method">＋ Method</button></div>
        <div class="tm-g"><b>Topics · נושאים</b>${tagsSorted("topic").map(row).join("") || `<p class="dv-note">None yet.</p>`}</div>
        <div class="tm-g"><b>Methods · דרכים</b>${tagsSorted("method").map(row).join("") || `<p class="dv-note">None yet.</p>`}</div></div>`;
    };
    draw(); document.body.append(pop);
    const changed = () => { saveThemes(); draw(); if (after) after(); };
    pop.addEventListener("change", (e) => {
      if (e.target.matches(".tm-myname")) { settings.myName = e.target.value.replace(/\s+/g, " ").trim(); saveSettings(); toast(settings.myName ? `“You” is “${settings.myName}” in what you export` : "No name: “You” is left out of what you export"); return; }
      const r = e.target.closest(".dv-thm-r"); if (!r || !e.target.matches("input")) return;
      if (r.dataset.rabbi != null) {
        const from = r.dataset.rabbi, to = e.target.value.replace(/\s+/g, " ").trim(); if (!to || to === from) { draw(); return; }
        const n = rabbiRename(from, to); if (opts.onRabbi) opts.onRabbi(from, to);
        toast(`“${from}” is now “${to}” in ${n} ${n === 1 ? "dvar" : "divrei"} Torah`); draw(); if (after) after(); return;
      }
      const x = themeOf(r.dataset.id), v = e.target.value.replace(/\s+/g, " ").trim(); if (!x || !v) { draw(); return; }
      const same = themes.find((y) => y !== x && y.name.toLowerCase() === v.toLowerCase() && isTopic(y) === isTopic(x));
      if (same) { for (const y of divrei) if (y.on && y.on.th && y.on.th.includes(x.id)) y.on.th = [...new Set(y.on.th.map((id) => (id === x.id ? same.id : id)))]; themes = themes.filter((y) => y !== x); saveDivrei(); }
      else { x.name = v; x.u = Date.now(); }
      changed();
    });
    pop.addEventListener("click", (e) => {
      if (e.target === pop || e.target.closest(".dtp-x")) { closeDvarPopup(); return; }
      const add = e.target.closest(".tm-add"); if (add) { const inp = $(".tm-in", pop); if (themeFor(inp.value, add.dataset.k)) { toast(`${TAGK[add.dataset.k][0]} “${inp.value.trim()}” made`); changed(); } return; }
      const kb = e.target.closest(".dv-thm-k"); if (kb) { const x = themeOf(kb.closest(".dv-thm-r").dataset.id); if (x) { if (isTopic(x)) delete x.k; else x.k = "topic"; x.u = Date.now(); changed(); } return; }
      const rb = e.target.closest(".rb-del");
      if (rb) { if (!confirmInline(rb, "Take off?")) return; const from = rb.closest(".dv-thm-r").dataset.rabbi, n = rabbiRename(from, ""); if (opts.onRabbi) opts.onRabbi(from, ""); toast(`“${from}” taken off ${n} ${n === 1 ? "dvar" : "divrei"} Torah`); draw(); if (after) after(); return; }
      const b = e.target.closest(".dv-thm-del"); if (!b || !confirmInline(b, "Delete?")) return;
      const id = b.closest(".dv-thm-r").dataset.id;
      themes = themes.filter((x) => x.id !== id);
      for (const y of divrei) if (y.on && y.on.th && y.on.th.includes(id)) y.on.th = y.on.th.filter((t) => t !== id);
      saveDivrei(); changed();
    });
  }
  function renderDivreiPage() {
    leavePages(); setPicker(null); divreiReady();
    document.title = "Divrei Torah — Tanach Reader";
    const F = DT_F, app = $("#app");
    const all = divrei.slice().sort((a, b) => (b.u || b.t) - (a.u || a.t));
    app.innerHTML = `<div class="saved-page">
        ${savedTabs("dt")}${dtSub("dt")}
        <div class="dt-actions">
          <a class="dt-add" href="#dvar-new">＋ Add a dvar Torah</a>
          <button type="button" class="dt-tags" title="Rename or take off your Rabbis, topics and methods — in every dvar Torah">✎ Tags</button>
          <button type="button" class="dt-exp">Export</button>
          <label class="dt-imp">Import<input type="file" accept="application/json,.json" hidden></label>
        </div>
        <div class="sp-search"><input type="search" id="dtQ" value="${esc(F.q)}" placeholder="Search the divrei Torah — title, text, Rabbi…  חיפוש" autocomplete="off" spellcheck="false" aria-label="Search your divrei Torah"></div>
        ${dvFiltersHTML(F, all)}
        <div id="dtResults"></div>
      </div>`;
    const match = (d) => onMatches(d, F) && dvTextMatch(d, F.q);
    const draw = () => {
      const hits = all.filter(match), res = $("#dtResults");
      if (!all.length) { res.innerHTML = `<p class="empty">No divrei Torah yet. Paste one in with “Add a dvar Torah” — the pesukim and meforshim it quotes are found and linked.</p>`; return; }
      if (!hits.length) { res.innerHTML = `<p class="empty">Nothing matches.</p>`; return; }
      res.innerHTML = `<div class="sp-count">${hits.length} of ${all.length}</div><div class="dcards">` + hits.map(dvCardHTML).join("") + `</div>`;
    };
    draw();
    let t = 0;
    $("#dtQ").addEventListener("input", (e) => { F.q = e.target.value; clearTimeout(t); t = setTimeout(draw, 150); });
    dvFiltersWire(app, F, draw, renderDivreiPage);
    $("#dtResults").addEventListener("click", (e) => { const b = e.target.closest("[data-sheet-dt]"); if (b) { e.preventDefault(); sheetMenu(b, [{ k: "dt", id: b.dataset.sheetDt }]); } });
    $(".dt-tags", app).addEventListener("click", () => tagManager(() => renderDivreiPage()));
    $(".dt-exp", app).addEventListener("click", () => {
      const blob = new Blob([JSON.stringify({ divrei, favourites, sheets }, null, 1)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "tanach-divrei-torah.json"; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
    $(".dt-imp input", app).addEventListener("change", async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        const d = JSON.parse(await file.text()); let n = 0, nf = 0, ns = 0;
        for (const x of d.divrei || []) if (x && x.id && !divrei.some((y) => y.id === x.id)) { divrei.push(x); n++; }
        for (const f of d.favourites || []) if (f && f.b && !favourites.some((g) => JSON.stringify({ ...g, t: 0 }) === JSON.stringify({ ...f, t: 0 }))) { favourites.push(f); nf++; }
        for (const x of d.sheets || []) if (x && x.id && !sheets.some((y) => y.id === x.id)) { sheets.push(x); ns++; }
        saveDivrei(); store.set("favourites", favourites); if (ns) saveSheets(); divreiOk = false;
        toast(`Imported ${n} divrei Torah, ${nf} favourites${ns ? ` and ${ns} sheets` : ""}`); renderDivreiPage();
      } catch { toast("That file couldn't be read"); }
    });
  }
  function renderDvarPage(id) {
    leavePages(); setPicker(null); divreiReady();
    const d = divrei.find((x) => x.id === id), app = $("#app");
    if (!d) { app.innerHTML = `<div class="saved-page">${savedTabs("dt")}<p class="empty">That dvar Torah isn't here (it may have been deleted, or saved on another device).</p></div>`; return; }
    document.title = `${dvTitle(d)} — Tanach Reader`;
    const [oe, oh] = onLabel(Object.assign({}, d.on, { sf: [] }));            // (its sefarim: tags below, each to its sheet)
    app.innerHTML = `<div class="saved-page">
        ${savedTabs("dt")}
        <article class="dvar dvar-view">
          <div class="dvar-top"><a href="#divrei-torah" class="dvar-back">← Divrei Torah</a>
            <span class="dvar-tools"><button type="button" class="dvar-find" title="Find in it (⌘F)" aria-label="Find in this dvar Torah">${iconSearch}<span class="dvt-l">Find</span></button><button type="button" class="dvar-exp" title="Copy, print, PDF, Word, GoodNotes…" aria-label="Copy or export">${iconShare}<span class="dvt-l">Export</span></button><button type="button" class="dvar-sheet" title="Put it on a sheet" aria-label="Put it on a sheet">${iconPlus}<span class="dvt-l">Sheet</span></button><button type="button" class="dvar-del" aria-label="Delete" title="Delete">${iconTrash}</button></span></div>
          <div class="dv-findbar" hidden></div>
          <h1 dir="auto" class="dvar-h1" title="Tap to edit">${esc(dvTitle(d))}</h1>
          ${dvRabbisOf(d).length ? `<div class="dvar-rabbi" dir="auto">${dvRabbisOf(d).map(esc).join(" · ")}</div>` : ""}
          ${oe ? `<div class="dvar-on"><span class="en">On ${esc(oe)}</span><span class="he">על ${esc(oh)}</span></div>` : ""}
          ${dvMef(d).length || (d.on || {}).intro || dvThemes(d).length || dvSf(d).length ? `<div class="dc-tags">${dvSf(d).map((x) => { const [le, lh] = sfLabel(x); return `<a class="dc-tag dc-sf" href="#sheet-auto-sefer-${x.id}">📚 ${esc(le)}${lh !== le ? ` · <span class="he">${esc(lh)}</span>` : ""}</a>`; }).join("")}${[...dvTopics(d), ...dvMethods(d)].map((id) => `<a class="dc-tag dc-th${isTopic(themeOf(id)) ? " dc-tp" : ""}" href="#sheet-auto-theme-${id}" dir="auto" title="${isTopic(themeOf(id)) ? "Topic · נושא" : "Method · דרך"}">${esc(themeOf(id).name)}</a>`).join("")}${dvMef(d).map((id) => { const m = mefOf(id); return m ? `<a class="dc-tag" href="#sheet-auto-mef-${id}">Explains ${esc(m[1])} · <span class="he">${esc(m[2])}</span></a>` : ""; }).join("")}${(d.on || {}).intro ? `<a class="dc-tag" href="#sheet-auto-intro-all">Introduction · <span class="he">פתיחה</span></a>` : ""}</div>` : ""}
          <div class="dvar-date">${esc(dvarDate(d.t))}${d.u && d.u !== d.t ? ` · edited ${esc(dvarDate(d.u))}` : ""}</div>
          <section class="dvar-sum" data-id="${d.id}" hidden></section>
          <div class="dvar-body">${linkRich(d.html || plainToRich(d.text), d.src || [], d.qs || [])}</div>
          <p class="dvar-tapnote">Tap the text to edit it · <span class="he">הקישו על הטקסט לעריכה</span></p>
          <h2 class="dvar-sh">Sources <span class="he">מקורות</span></h2>
          <div class="dvar-srcs">${sourcesListHTML(d)}</div>
          ${(() => { const from = divrei.filter((y) => y.id !== d.id && (y.src || []).some((x) => x.k === "d" && x.id === d.id));
            return from.length ? `<h2 class="dvar-sh">Linked from <span class="he">מקושר מ־</span></h2><div class="dvar-srcs">${from.map((y) => `<div class="dt-srow"><a href="#dvar-${y.id}" class="dt-from"><span class="en" dir="auto">${esc(dvTitle(y))}</span><span class="he" dir="auto">${esc(dvRabbisOf(y).join(" · "))}</span></a></div>`).join("")}</div>` : ""; })()}
        </article>
      </div>`;
    wireDvarSources($(".dvar", app), d);
    refreshSummary(d);
    // one saved before sources were linked whole (and meforshim only by their own words): look again, once
    if ((d.fv || 0) < 7) refindSources(d).then((ok) => { if (ok && current.view === "dvar" && current.id === id) renderDvarPage(id); });
    $(".dvar-sheet", app).addEventListener("click", (e) => sheetMenu(e.currentTarget, [{ k: "dt", id }]));
    // (the export of a sheet — and a copy — for it alone; the owner, 16 Dec 2026)
    $(".dvar-exp", app).addEventListener("click", (e) => exportMenu(e.currentTarget, dvSheetOf(d)));
    const body = $(".dvar-body", app);
    try { mergeIsoDom(body); } catch {}
    const fb = dvFindBar($(".dv-findbar", app), () => body);
    $(".dvar-find", app).addEventListener("click", () => fb.toggle());
    const keyF = (e) => { if (!body.isConnected) { document.removeEventListener("keydown", keyF); return; } if ((e.metaKey || e.ctrlKey) && e.code === "KeyF" && !e.altKey) { e.preventDefault(); fb.open(); } };
    document.addEventListener("keydown", keyF);
    dvAside(app, body);
    // tapping the text: the editor, the cursor where you tapped, that line where it was on the screen
    const toEdit = (pl, y, title) => { DV_GOTO = { id, pl, y, edit: true, title }; goNow(`#dvar-edit-${id}`); };
    body.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.target.closest("a, button, input, select, .dt-src, .dt-open, [data-favsrc], .no-copy, sup")) return;
      const sl = getSelection(); if (sl && !sl.isCollapsed && body.contains(sl.anchorNode)) return;     // (words being selected, to copy)
      let node = null, off = 0;
      if (document.caretPositionFromPoint) { const cp = document.caretPositionFromPoint(e.clientX, e.clientY); if (cp) { node = cp.offsetNode; off = cp.offset; } }
      else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(e.clientX, e.clientY); if (r) { node = r.startContainer; off = r.startOffset; } }
      if (!node || !body.contains(node)) { node = e.target; off = 0; }
      toEdit(dvPlaceOf(body, node, off), e.clientY);
    });
    $(".dvar-h1", app).addEventListener("click", (e) => toEdit(null, e.clientY, true));
    // back from the editor: the same place on the screen
    if (DV_GOTO && DV_GOTO.id === id && !DV_GOTO.edit) {
      const g = DV_GOTO; DV_GOTO = null;
      const put = () => { const r = g.pl ? rectOfRange(dvRangeAt(body, g.pl)) : null; if (r) window.scrollTo(0, Math.max(0, r.top + scrollY - g.y)); };
      put(); requestAnimationFrame(put);
    }
    $(".dvar-del", app).addEventListener("click", () => {
      if (!confirmInline($(".dvar-del", app), "Delete it? Tap again")) return;
      divrei = divrei.filter((x) => x.id !== id); saveDivrei(); toast("Dvar Torah deleted"); location.hash = "#divrei-torah";
    });
  }
  async function refindSources(d) {
    try {
      const r = await findSources(d.text || "", { s: (d.on || {}).s || null, ps: dvPtags(d.on), keep: (d.src || []).filter((x) => x.m).map((x) => Object.assign({}, x, { q: (d.text || "").slice(x.a, x.b) })), rejected: new Set(d.rej || []) });
      d.src = r.src.map((x) => { const o = Object.assign({}, x); delete o.q; return o; }); d.qs = (r.quotes || []).map((x) => ({ a: x.a, b: x.b })); d.fv = 7; saveDivrei(); return true;
    } catch (e) { return false; }
  }
  /* a destructive button asks once more on itself instead of a dialog */
  function confirmInline(btn, label) {
    if (btn.dataset.armed) return true;
    btn.dataset.armed = "1"; const old = btn.innerHTML; btn.textContent = label; btn.classList.add("armed");
    setTimeout(() => { delete btn.dataset.armed; btn.innerHTML = old; btn.classList.remove("armed"); }, 3500);
    return false;
  }
  /* where text offsets of the editor are in its DOM, and back (for highlights and for linking a selection) */
  function rangeAt(root, nodes, a, b) {
    const pos = (x, end) => {
      for (let k = 0; k < nodes.length; k++) { const [n, st] = nodes[k], en = st + n.data.length; if (end ? x <= en && x > st : x < en && x >= st) return [n, x - st]; }
      return null;
    };
    const s = pos(a, a === b && a > 0), e = pos(b, true); if (!s || !e) return null;     // (a caret at a word's end: in that word)
    const r = document.createRange(); r.setStart(s[0], s[1]); r.setEnd(e[0], e[1]); return r;
  }
  function offsetOf(root, nodes, node, off) {
    if (node.nodeType === 3) { const f = nodes.find((x) => x[0] === node); return f ? f[1] + Math.min(off, node.data.length) : null; }
    const kid = node.childNodes[off];                    // an element and a child's place: the first text from there on
    for (const [n, st] of nodes) {
      if (kid ? kid === n || kid.contains(n) || (kid.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) : !node.contains(n) && (node.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING)) return st;
    }
    const last = nodes[nodes.length - 1]; return last ? last[1] + last[0].data.length : 0;
  }
  let TRANSLIT = null;
  /* your own Hebrew for words written in English letters (the owner: "a way to manually transliterate words"), kept and
     synced: {key: {lat, he, cap, t}} — key the words as the finder reads them; cap: only when written with a capital
     (Lot, not "a lot"). The finder takes them before anything else. */
  let myTl = store.get("mytl", {});
  const saveMyTl = () => { store.set("mytl", myTl); if (TRANSLIT) TRANSLIT.mine = mineMap(); };
  /* (the owner, 20 Dec 2026: "remove all duplicates from the dictionary and prevent them from being added"): one entry
     for a word — its key as the finder reads it now, its English letters without stray punctuation; of two for the same
     word, the newer. Done when it loads and when another device's copy comes in; adding a word that's there changes it. */
  function tlDedupe() {
    const out = {};
    for (const [k, x] of Object.entries(myTl || {})) {
      if (!x || !(x.he || x.off)) continue;
      const lat = String(x.lat || k).replace(/\s+/g, " ").replace(/^[\s,.;:!?"“”'‘’()\[\]]+|[\s,.;:!?"“”‘’()\[\]]+$/g, "").trim();
      const k2 = tlKey(lat); if (!k2) continue;
      const y = Object.assign({}, x, { lat, he: String(x.he || "").replace(/\s+/g, " ").trim() });
      if (out[k2] && (y.t || 0) < (out[k2].t || 0)) continue;
      out[k2] = y;
    }
    const was = Object.keys(myTl || {}).length;
    if (JSON.stringify(out) === JSON.stringify(myTl)) return 0;
    myTl = out; saveMyTl();
    return was - Object.keys(out).length;
  }
  setTimeout(() => { try { tlDedupe(); } catch {} }, 0);
  function mineMap() {
    const m = new Map(); let n = 1;
    for (const [k, x] of Object.entries(myTl || {})) { if (!x || !(x.he || x.off) || !k) continue; m.set(k, x); n = Math.max(n, k.split(" ").length); }
    m.maxN = n; return m;
  }
  /* your dictionary's words in a stretch of text [lo, hi]: [{a, b, he}] — the longest of yours that fits, as the finder
     reads them (Yaakov's: the name; a capital where you asked for one); never a word you keep in English letters */
  const tlAutoOn = () => settings.tlAuto !== false;
  function mineRuns(text, lo = 0, hi = text.length) {
    const M = TRANSLIT ? TRANSLIT.mine : mineMap(); if (!M.size) return [];
    const toks = [], re = /[A-Za-z][A-Za-z'’ʼ]*/g; let m;
    while ((m = re.exec(text))) {
      if (m.index > hi + 2) break;
      let w = m[0], b = m.index + w.length; while (/['’ʼ]$/.test(w)) { w = w.slice(0, -1); b--; }
      const pos = /^(.+?)(?:['’ʼ](?:s|re|ll|ve|d|m))$/i.exec(w); if (pos && !M.has(tlNorm(w))) { w = pos[1]; b = m.index + w.length; }
      toks.push({ a: m.index, b, n: tlNorm(w), cap: /^[A-Z]/.test(w) });
    }
    const joined = (i, j) => /^[ \t -]+$/.test(text.slice(toks[i].b, toks[j].a)), out = [];
    for (let i = 0; i < toks.length; i++) {
      for (let n = Math.min(M.maxN, toks.length - i); n >= 1; n--) {
        let ok = true; for (let j = i; ok && j < i + n - 1; j++) if (!joined(j, j + 1)) ok = false;
        if (!ok) continue;
        const x = M.get(toks.slice(i, i + n).map((t) => t.n).join(" "));
        if (!x || (x.cap && !toks[i].cap)) continue;
        if (x.he && !x.off && toks[i + n - 1].b > lo && toks[i].a < hi) out.push({ a: toks[i].a, b: toks[i + n - 1].b, he: x.he });
        i += n - 1; break;
      }
    }
    return out;
  }
  /* the transliteration lists: the hand-made one (names, terms — data/translit.json, [latin, hebrew, kind]) and the one
     made from the vowelled Tanach and Rashi (data/translit-gen.json, {spelling: "heb|heb", "*…" = only inside a phrase}),
     with the pairs of words that stand together in Tanach, to tell a phrase */
  const tlLoose = (w) => w.toLowerCase().replace(/['’`ʼ]/g, "").replace(/ph/g, "f").replace(/kh/g, "ch").replace(/sh/g, "S").replace(/ch/g, "X")
    .replace(/t[zs]|z/g, "C").replace(/th/g, "t").replace(/ck/g, "k").replace(/[qc]/g, "k").replace(/w/g, "v").replace(/b/g, "v").replace(/[aeiou]/g, "").replace(/(.)\1+/g, "$1");
  // English words written with a capital in the middle of a sentence that are still English (He, His — said of Hashem)
  const TL_CAPS = new Set("i a an the he him his himself you your yours who whom whose thee thou thy thine me my mine we us our it its she her they them their this that god lord almighty creator divine heaven heavens heavenly holy sages sage rabbis patriarchs matriarchs prophets prophet torah jewish jew jews english hebrew aramaic greek greeks roman romans rome christian christians america american americans england british europe monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december mr mrs ms dr rebbetzin chief new york jersey london world war".split(" "));
  const tlNorm = (w) => w.toLowerCase().replace(/['’`ʼ]/g, "").replace(/kh/g, "ch").replace(/(.)\1+/g, "$1").replace(/([aeiou])h$/, "$1");
  const tlKey = (lat) => (lat.match(/[A-Za-z'’`ʼ]+/g) || []).map(tlNorm).filter(Boolean).join(" ");
  // (a word of yours that is also an English word — Lot, Even — is Hebrew only when written with a capital)
  const capOnly = (lat, T) => { const w = lat.trim(), r = w.toLowerCase().replace(/['’`ʼ]/g, ""); return /^[A-Z]/.test(w) && !/\s/.test(w) && !!T && (T.en.has(r) || T.enx.has(r) || T.dic.has(r) || TL_CAPS.has(r)); };
  async function loadTranslit() {
    if (TRANSLIT) return TRANSLIT;
    const [rows, gen, HE, BI] = await Promise.all([fetchJSON("data/translit.json").catch(() => null), fetchJSON("data/translit-gen.json").catch(() => null), fetchJSON("data/search/he.json").catch(() => null), fetchJSON("data/translit-bi.json").catch(() => null)]);
    if (!rows) return null;
    const man = new Map(); let maxN = 1;
    // (a short lower-case term — mon, nes, ger — counts only inside a phrase: it's too often an English word)
    for (const [lat, he, kind] of rows) { const k = lat.split(/[\s-]+/).map(tlNorm).join(" "); if (!man.has(k)) man.set(k, { he, kind, only: kind === "t" && !k.includes(" ") && k.length <= 3, hand: true, lat0: lat.toLowerCase().replace(/['’`ʼ]/g, "").replace(/-/g, " ") }); maxN = Math.max(maxN, k.split(" ").length); }
    // every proper noun of Tanach, each spelt every way (Yitzchak, Yitzchok, Yitzhak …): a name, so only with a capital
    for (const [he, lats] of Object.entries((gen || {})["~nm"] || {})) for (const k of lats.split("|")) { if (!man.has(k)) man.set(k, { he, kind: "n", only: false }); maxN = Math.max(maxN, k.split(" ").length); }
    // and as English writes them: Jacob, Moses, Darius, Egypt, Jerusalem, Bethlehem, Mount Sinai
    const exm = new Map();
    for (const [he, lats] of Object.entries((gen || {})["~ex"] || {})) for (const k of lats.split("|")) { exm.set(k, { he, kind: "n", only: false, ex: true }); maxN = Math.max(maxN, k.split(" ").length); }
    // a loose key for every name (no vowels, like sounds as one): other spellings of a name (Yehotsadok)
    const loose = new Map();
    for (const [he, lats] of Object.entries((gen || {})["~nm"] || {})) for (const k of lats.split("|")) { if (k.includes(" ")) continue; const l = tlLoose(k); if (l.length >= 3 && !loose.has(l)) loose.set(l, he); }
    const bi = new Set();
    if (HE) for (const chs of Object.values(HE)) for (const vs of chs) for (const t of vs) { if (!t) continue; const w = t.split(" "); for (let i = 0; i + 1 < w.length; i++) bi.add(w[i] + " " + w[i + 1]); }
    for (const p of BI || []) bi.add(p);              // and the pairs of the Mishnah, the Gemara, the siddur … (kal vachomer)
    const set = (k) => new Set(((gen || {})[k] || "").split(" "));
    TRANSLIT = { rows, man, exm, maxN, gen: gen || {}, bi, en: set("~en"), enx: set("~enx"), cx: (gen || {})["~cx"] || {}, nmen: set("~nmen"), exc: set("~exc"), lzen: set("~lzen"), loose,
      ph: phIndex((gen || {})["~ph"] || []), mine: mineMap(), dic: set("~dic"), enn: set("~enn"), enf: set("~enf"), lt: (gen || {})["~lt"] || {}, lta: set("~lta"), ltb: set("~ltb") };
    return TRANSLIT;
  }
  /* the transliterations in a text: [{a, b, lat, he, phrase}] — the hand-made list first (longest first); then words
     of the made list, each taken where it stands beside another in a pair found in Tanach (a phrase), or alone if
     it's long enough and not an English word */
  const TL_ABBR = [[/\b(?:zt(?:["״”]?z)?["״”]l|zatza["״”]l|zt'l)(?![A-Za-z])/gi, 'זצ"ל'], [/\bB["״”]H(?![A-Za-z])/g, 'ב"ה'], [/\bz["״”]l(?![A-Za-z])/gi, 'ז"ל'], [/\bshlit["״”]a(?![A-Za-z])/gi, 'שליט"א'],
    [/\b[ao]["״”]h(?![A-Za-z])/gi, 'ע"ה'], [/\bzy["״”]a(?![A-Za-z])/gi, 'זי"ע'], [/\bB["״”]?S["״”]D(?![A-Za-z])/g, 'בס"ד'], [/\bHKB["״”]H(?![A-Za-z])/g, 'הקב"ה'], [/\bI["״”]?Y["״”]H(?![A-Za-z])/gi, 'אי"ה']];
  /* common phrases (maaseh avos siman labanim): each Hebrew word by the consonants it can be spelt with (א ע silent; ו, י a
     vowel or v, y; ה silent or h; ח ch or h; כ k or ch; פ p or f; ש sh or s; s, t, ת, ט, ס one; ז צ tz one; b v w one),
     and a word written in English letters by its consonants the same way — so every spelling of the phrase is found */
  const HCLS = { "א": [""], "ב": ["v"], "ג": ["g"], "ד": ["d"], "ה": ["", "h"], "ו": ["v", ""], "ז": ["C"], "ח": ["X", "h"], "ט": ["t"], "י": ["y", ""],
    "כ": ["k", "X"], "ך": ["k", "X"], "ל": ["l"], "מ": ["m"], "ם": ["m"], "נ": ["n"], "ן": ["n"], "ס": ["t"], "ע": [""], "פ": ["p", "f"], "ף": ["p", "f"],
    "צ": ["C"], "ץ": ["C"], "ק": ["k"], "ר": ["r"], "ש": ["S", "t"], "ת": ["t"] };
  function hskels(he) {
    if (he === "ה'") he = "השם";
    let out = [""], first = true;
    for (const ch of he) { let c = HCLS[ch]; if (!c) continue; if (first && ch === "ה") c = ["h"]; first = false; /* (הטוב is hatov, not tov) */ const nx = []; for (const x of out) for (const y of c) nx.push(x + y); out = nx.length > 1024 ? nx.slice(0, 1024) : nx; }
    return new Set(out.map((x) => x.replace(/(.)\1+/g, "$1")));
  }
  const lskel = (n) => n.replace(/ph/g, "f").replace(/sh/g, "S").replace(/[ck]h/g, "X").replace(/t[zs]|z/g, "C").replace(/th/g, "t").replace(/ck/g, "k")
    .replace(/[cq]/g, "k").replace(/[wb]/g, "v").replace(/s/g, "t").replace(/j/g, "y").replace(/x/g, "kt").replace(/[aeiou'’ʼ-]/g, "").replace(/(.)\1+/g, "$1");
  function phIndex(list) {
    const idx = new Map();
    for (const he of list) {
      const w = he.split(/\s+/).map(hskels); if (w.length < 2) continue;
      const ph = { he, w, n: w.length };
      for (const k of w[0]) { if (!idx.has(k)) idx.set(k, []); idx.get(k).push(ph); }
    }
    return idx;
  }
  // (English that is never part of a Hebrew phrase: "the Shema" is not תא שמע)
  const PH_STOP = new Set("the a an and of to in on at by for or is it as be we he she they you me my his her our its was are were this that with from not no so but all can come some one two up out if do did has had have will would shall should may might must been being who what when where which why how than then there these those into over under about after before more most such only very just also any each few many much own same other too here".split(" "));
  function findTranslit(text, T, skip = []) {
    const inSkip = (a, b) => skip.some(([x, y]) => a < y && x < b);
    const toks = [], abbr = []; let m;
    for (const [re, he] of TL_ABBR) { re.lastIndex = 0; while ((m = re.exec(text))) if (!inSkip(m.index, m.index + m[0].length)) abbr.push({ a: m.index, b: m.index + m[0].length, lat: m[0], he, phrase: false }); }
    for (const [re, he] of BAVLI_RE) {
      re.lastIndex = 0;
      while ((m = re.exec(text))) {
        const a = m.index, d = DAF_RE.exec(text.slice(a + m[0].length)); if (!d || inSkip(a, a + m[0].length) || abbr.some((x) => a < x.b && x.a < a + m[0].length)) continue;
        const n = +(d[1] || d[3]), side = (d[2] || d[4] || "").toLowerCase(), b = a + m[0].length + d[0].length;
        abbr.push({ a, b, lat: text.slice(a, b), he: `${he} ${plainGem(n)}${/^(a|al)/.test(side) ? "." : ":"}`, phrase: true });
      }
    }
    const re = /[A-Za-z][A-Za-z'’ʼ]*/g;
    while ((m = re.exec(text))) {
      let w = m[0], b = m.index + w.length; while (/['’ʼ]$/.test(w)) { w = w.slice(0, -1); b--; }
      // Yaakov's, Moshe's: the name is written in Hebrew, the 's stays (יעקב's); Here's, We're, Don't: the English word
      const pos = /^(.+?)(?:['’ʼ](?:s|re|ll|ve|d|m)|n['’ʼ]t)$/i.exec(w), hk = T.man.get(tlNorm(w));
      if (pos && !(hk && hk.hand && hk.lat0 === w.toLowerCase().replace(/['’`ʼ]/g, ""))) { w = pos[1]; b = m.index + w.length; }
      if (abbr.some((x) => m.index < x.b && x.a < b)) continue;
      toks.push({ a: m.index, b, w, n: tlNorm(w), skip: inSkip(m.index, b) });
    }
    const joined = (i, j) => /^[ \t\u00A0-]+$/.test(text.slice(toks[i].b, toks[j].a));
    // a word at the start of a sentence (its capital says nothing); a capital in the middle of one: likely a Hebrew word or a name
    const atStart = (t) => {
      const pre0 = text.slice(Math.max(0, t.a - 40), t.a).replace(/[\s\u2066-\u2069]+$/, "");
      if (!pre0 || /["“‘(\[—–]$/.test(pre0)) return true;                  // opening a quotation or a bracket
      const pre = pre0.replace(/["”’')\]]+$/, ""); return !pre || /[.!?:;\n]$/.test(pre);
    };
    for (const t of toks) { t.cap = /^[A-Z]/.test(t.w); t.start = t.cap && atStart(t); t.mid = t.cap && !t.start && !TL_CAPS.has(t.w.toLowerCase()); t.raw = t.w.toLowerCase().replace(/['’`ʼ]/g, ""); }
    // at the start of a sentence (the owner): a word that isn't a name of Tanach stays English if it's an English word — of
    // the dictionary (However, Even), a name English has of its own (Moore, Anne), an everyday token (Soo, Gov) — unless
    // it's a Hebrew word English has taken in (Shalom, Kosher)
    const enStart = (t) => t.start && (T.dic.has(t.raw) || T.enn.has(t.raw) || T.enf.has(t.raw) || !/[aeiouy]/.test(t.raw));
    const DIV = { "ה'": "יהוה", "אלקים": "אלהים", "ה' אלקים": "יהוה אלהים" };
    const out = [];
    // your own Hebrew for words, before anything else — whatever they look like
    if (T.mine && T.mine.size) for (let i = 0; i < toks.length; i++) {
      for (let n = Math.min(T.mine.maxN, toks.length - i); n >= 1; n--) {
        let ok = !toks.slice(i, i + n).some((t) => t.skip || t.man); for (let j = i; ok && j < i + n - 1; j++) if (!joined(j, j + 1)) ok = false;
        if (!ok) continue;
        const x = T.mine.get(toks.slice(i, i + n).map((t) => t.n).join(" "));
        if (!x || (x.cap && !toks[i].cap)) continue;
        if (x.off) { for (let j = i; j < i + n; j++) toks[j].skip = true; i += n - 1; break; }      // (kept in English letters)
        for (let j = i; j < i + n; j++) toks[j].man = j === i ? { n, he: x.he, only: false, mine: true } : "in";
        i += n - 1; break;
      }
    }
    // common phrases, in any spelling (the longest that fits)
    if (T.ph && T.ph.size) {
      for (const t of toks) t.sk = lskel(t.n);
      for (let i = 0; i < toks.length; i++) {
        let best = null;
        for (const ph of T.ph.get(toks[i].sk) || []) {
          if (i + ph.n > toks.length || (best && best.n >= ph.n)) continue;
          let ok = true, en = 0, len = 0;
          for (let j = 0; j < ph.n && ok; j++) {
            const t = toks[i + j];
            if (t.skip || PH_STOP.has(t.raw) || !ph.w[j].has(t.sk) || (j && !joined(i + j - 1, i + j))) ok = false;
            if (T.en.has(t.raw) || T.enx.has(t.raw) || T.dic.has(t.raw)) en++;
            len += t.sk.length;
          }
          if (ok && len >= 3 && en * 2 <= ph.n) best = ph;
        }
        if (!best) continue;
        for (let j = i; j < i + best.n; j++) toks[j].man = j === i ? { n: best.n, he: best.he, only: false } : "in";
        i += best.n - 1;
      }
    }
    // the hand-made list
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].man) continue;
      for (let n = Math.min(T.maxN, toks.length - i); n >= 1; n--) {
        let ok = !toks.slice(i, i + n).some((t) => t.man); for (let j = i; ok && j < i + n - 1; j++) if (!joined(j, j + 1)) { ok = false; break; }
        if (!ok) continue;
        // (the hand list first: Hashem is ה', not the Hashem of Divrei Hayamim)
        const k = toks.slice(i, i + n).map((t) => t.n).join(" "), rk = toks.slice(i, i + n).map((t) => t.raw).join(" "), hm = T.man.get(k);
        const e = (hm && hm.hand && hm.lat0 === rk && hm) || T.exm.get(rk) || hm;   // (Aaron isn't the hand list's Aron)
        if (!e || (e.kind === "n" && !/^[A-Z]/.test(toks[i].w)) || toks.slice(i, i + n).some((t) => t.skip)) continue;
        // a name of Tanach changes wherever it stands, the start of a sentence too (the owner: Job, Lot, Eve) — but not an
        // everyday word (On, So, No), a word English always capitalises (He, God), a spelling of a name that is really an
        // English name (Moore, Bella, Asia) or token (Soo, Gov), or an English word made a name by its doubled letter (Hood)
        if (n === 1 && e.kind === "n") {
          const tk = toks[i], exact = !!e.ex || (e.hand && e.lat0 === rk);
          if (T.enx.has(tk.raw) || !/[aeiouy]/.test(tk.raw) || (tk.start && TL_CAPS.has(tk.raw))) continue;
          if (!tk.start && !tk.mid && (T.nmen.has(tk.raw) || T.exc.has(tk.raw))) continue;
          // (a name's own English or Hebrew form — Job, Lot, Moshe — is always the name; another spelling made for it that is
          // also an English word — Chain, Dear, Hero — is the English word at the start of a sentence)
          if (!exact && (T.enn.has(tk.raw) || enStart(tk) || (T.dic.has(tk.raw) && tk.raw !== tlNorm(tk.w)))) continue;
        }
        for (let j = i; j < i + n; j++) toks[j].man = j === i ? { n, he: e.he, only: e.only } : "in";
        i += n - 1; break;
      }
    }
    // the letters' names (Vav, Hei, Gimmel, Mem Sofit): as Hebrew writes them (וו, הא, גימל, מם סופית); one that is an English
    // word too (Nun, Shin, Pe, Hey) only with a capital in the middle of a sentence, after "letter", beside Sofit or another
    // letter (Alef, Bet and Gimmel); Sin, Tzadik, Chet … only after "letter" or beside another
    const ltOf = (t) => (t ? T.lt[t.raw] : null);
    const ltNear = (k, d) => {
      let j = k + d; if (!toks[j]) return null;
      // (Alef, Bet and Gimmel; the Shin and the Sin; from Alef to Tav)
      for (let s = 0; s < 2 && toks[j + d] && /^(and|or|then|to|through|the|a|vs|versus|from)$/i.test(toks[j].w); s++) j += d;
      const gap = d > 0 ? text.slice(toks[k].b, toks[j].a) : text.slice(toks[j].b, toks[k].a);
      return /^(?:[\s,\/&+\-–]|\b(?:and|or|then|to|through|the|a|vs|versus|from)\b)*$/i.test(gap) ? toks[j] : null;
    };
    const ltCtx = (k) => {
      const p = toks[k - 1], nx = toks[k + 1], gp = p ? text.slice(p.b, toks[k].a) : "", gn = nx ? text.slice(toks[k].b, nx.a) : "";
      return !!(p && /^(letters?|final|otiyot|os|ot)$/i.test(p.w) && /^\s+$/.test(gp)) || !!(nx && /^(sofit|sofis|sophit|final)$/i.test(nx.w) && /^\s+$/.test(gn));
    };
    const isLt = toks.map((t) => {
      const he = ltOf(t); if (!he || t.skip) return 0;
      if (T.ltb.has(t.raw)) return 0;                                  // decided below
      if (T.lta.has(t.raw)) return t.mid ? 2 : 0;
      return /^(sofit|sofis|sophit)$/.test(t.raw) ? 1 : 2;
    });
    for (let pass = 0; pass < 3; pass++) for (let k = 0; k < toks.length; k++) {
      if (isLt[k] === 2 || !ltOf(toks[k]) || toks[k].skip) continue;
      const nb = [ltNear(k, -1), ltNear(k, 1)].some((x) => x && isLt[toks.indexOf(x)] === 2);
      if (ltCtx(k) || nb) isLt[k] = 2;
      else if (isLt[k] === 1 && !nb) isLt[k] = 0;
    }
    // (Sofit only beside a letter)
    for (let k = 0; k < toks.length; k++) if (/^(sofit|sofis|sophit)$/.test(toks[k].raw) && !((ltNear(k, -1) && isLt[toks.indexOf(ltNear(k, -1))] === 2))) isLt[k] = 0;
    for (let k = 0; k < toks.length; k++) {
      if (isLt[k] !== 2) continue;
      const t = toks[k];
      if (t.man === "in" || (t.man && t.man.n > 1)) continue;          // inside a phrase of the hand list (Reish Lakish)
      t.man = { n: 1, he: ltOf(t), only: false };
    }
    // the made list: candidates for every other word
    for (const t of toks) {
      if (t.man || t.skip) continue;
      const raw = t.raw;
      // an English word ("!", or one that looks like a spelling) is Hebrew only written with a capital mid-sentence (Bet)
      let g = T.enx.has(raw) || (T.en.has(raw) && !t.mid) || enStart(t) || (t.cap && T.enn.has(raw)) ? null : T.gen[t.n];
      if (g && g[0] === "!") g = t.mid && t.n.length >= 3 ? g.slice(1) : null;
      if (g) { t.only = g[0] === "*" && !t.mid; t.cands = g.replace(/^\*/, "").split("|"); continue; }
      // an English word that also begins a Hebrew phrase — Bet Hamikdash, Am Haaretz, Even Haezer: only as that phrase
      if (T.cx[raw]) { t.cands = [T.cx[raw]]; t.only = !t.mid; t.cx = !t.mid; continue; }
      // a name spelt another way (Yehotsadok): same sounds without the vowels — with a capital, not an English word
      if (t.cap && t.n.length >= 4 && !T.lzen.has(raw) && !TL_CAPS.has(raw) && !T.enx.has(raw) && !T.man.has(t.n) && !T.exm.has(raw) && (t.mid || !T.en.has(raw)) && !enStart(t) && !T.enn.has(raw)) {
        const he = T.loose.get(tlLoose(t.n)); if (he) { t.cands = [he]; t.only = false; }
      }
    }
    const heOf = (t) => (t.man && t.man !== "in" ? t.man.he : null);
    const vHe = (h) => DIV[h] || h;
    const pairOK = (x, y) => T.bi.has(vHe(x).split(" ").pop() + " " + vHe(y).split(" ")[0]);
    // runs of words that could be Hebrew, side by side
    let i = 0;
    while (i < toks.length) {
      if (!(toks[i].man || toks[i].cands)) { i++; continue; }
      let j = i; while (j + 1 < toks.length && (toks[j + 1].man || toks[j + 1].cands) && joined(j, j + 1)) j++;
      const run = toks.slice(i, j + 1).filter((t) => t.man !== "in");
      // each word's Hebrew: the one that pairs with its neighbours in Tanach, if any
      const pick = run.map((t) => (t.man ? [t.man.he] : t.cands));
      const ch = pick.map((c) => c[0]), ver = run.map(() => false);
      for (let k = 0; k + 1 < run.length; k++) {
        const xs = ver[k] ? [ch[k]] : pick[k]; let done = false;
        for (const x of xs) { for (const y of pick[k + 1]) if (pairOK(x, y)) { ch[k] = x; ch[k + 1] = y; ver[k] = ver[k + 1] = true; done = true; break; } if (done) break; }
      }
      // a word stands as Hebrew: from the hand-made list; in a Tanach pair; or alone, long and not English
      // a word that is only Hebrew inside a phrase (an English word, a very short one) needs a neighbour that is clearly Hebrew
      const weak = (t) => (t.man ? !!t.man.only : t.only);
      // (Bet, Am, Even … : only before the word it is joined to — Hamikdash, a name — never before Hashem: "I am Hashem")
      const cxOK = (k) => k + 1 < run.length && pairOK(ch[k], ch[k + 1]) && !/^(ה'|השם|יהוה)/.test(ch[k + 1]) && (/^[A-Z]/.test(run[k].w) || /^ha/.test(run[k + 1].n));
      const keepT = run.map((t, k) => (t.cx ? cxOK(k) : (!!t.man && !t.man.only) || ver[k] || (!t.only && !t.man && (t.n.length >= 4 || t.mid) && /[aeiou]/.test(t.n))));
      for (let k = 0; k < run.length;) {
        if (!keepT[k]) { k++; continue; }
        // (words side by side with nothing but a space between are one phrase, read right to left — "Parshat Vayechi" is
        //  פרשת ויחי; with a comma or the like between, each stays a word of its own — the owner, 14 and 16 Dec 2026)
        let e = k; while (e + 1 < run.length && keepT[e + 1]) e++;
        if (run.slice(k, e + 1).every(weak)) { k = e + 1; continue; }     // "at all" isn't את על
        const t0 = run[k], t1 = run[e], last = t1.man && t1.man.n > 1 ? toks[toks.indexOf(t1) + t1.man.n - 1] : t1;
        out.push({ a: t0.a, b: last.b, lat: text.slice(t0.a, last.b), he: ch.slice(k, e + 1).join(" "), phrase: e > k, mine: run.slice(k, e + 1).some((t) => t.man && t.man.mine) });
        k = e + 1;
      }
      i = j + 1;
    }
    // Rav, Rebbe and the like by themselves stay English — only with the name after them are they written in Hebrew
    for (let k = out.length - 1; k >= 0; k--) if (!out[k].phrase && !out[k].mine && TL_TITLE.test(out[k].lat.trim())) out.splice(k, 1);
    // a masechet with its daf: Sanhedrin 92a → סנהדרין צב. (92b → צב:)
    for (const o of out) {
      const last = o.he.split(" ").pop(); if (!BAVLI_HE.has(last) && !BAVLI_HE.has(o.he)) continue;
      const m2 = DAF_RE.exec(text.slice(o.b)); if (!m2) continue;
      const n = +(m2[1] || m2[3]), side = (m2[2] || m2[4] || "").toLowerCase(); if (!(n >= 2 && n <= 200)) continue;
      o.b += m2[0].length; o.lat = text.slice(o.a, o.b); o.he += " " + plainGem(n) + (/^(a|al)/.test(side) ? "." : ":"); o.phrase = true;
    }
    return out.concat(abbr).sort((x, y) => x.a - y.a);
  }
  const TL_TITLE = /^(?:ha)?(?:rav|rebbe|rebbi|rabbi|reb|rabbeinu|rabbenu|rabbainu|harav|horav|hagaon|rabban)$/i;
  const BAVLI = MASECHTOT.split("|").map((x) => x.split(":")).filter((x) => x[2].includes("b"));
  const BAVLI_HE = new Set(BAVLI.map((x) => x[1]));
  const DAF_RE = /^\s+(?:daf\s+)?(\d{1,3})\s*([ab])\b|^\s+(?:daf\s+)?(\d{1,3})\s*(?:amud\s+)?(aleph|alef|bet|beis|bais)\b/i;
  // a masechet's name as people spell it (Berakhot, Berachos; Bava Kamma, Baba Kama) — for "Berachos 5a" though the lists lack it
  const BAVLI_RE = BAVLI.map(([k, he]) => [new RegExp(`\\b${k.split("-").map((w) => w.replace(/kh/g, "(?:kh|ch)").replace(/^bava$/, "ba[vb]a").replace(/mm/g, "mm?").replace(/t$/, "(?:t|s|th)")).join("[\\s-]+")}(?=\\s+(?:daf\\s+)?\\d{1,3}\\s*(?:[ab]\\b|amud|aleph|alef|bet|beis|bais))`, "gi"), he]);
  /* where a dvar Torah gives a pasuk in English — so its words stay as they are, never written in Hebrew: the site's
     own translation (five words or more running as in a pasuk of a sefer it speaks of — four inside quotation marks),
     and any English in quotation marks right beside a pasuk's reference or its Hebrew */
  async function pasukEnSpans(text, src, qs, sefarim) {
    const spans = [], W = []; let m;
    // (a pasuk or meforash copied from the site, with its English: all of it stays as it is)
    try { for (const z of (await copiedMidrash(text)).concat(await copiedComm(text))) spans.push([z.a, z.zb]); } catch {}
    const wre = /[A-Za-z][A-Za-z'’]*/g;
    while ((m = wre.exec(text))) W.push({ a: m.index, b: m.index + m[0].length, w: m[0].toLowerCase().replace(/['’]/g, "") });
    const ss = [...new Set(sefarim)].filter((x) => x && INDEX.books[x]);
    const texts = await Promise.all(ss.map((x) => loadText(x).catch(() => null)));
    const N = 4, sh = new Set();
    for (const t of texts) {
      if (!t || !t.en) continue;
      for (const ch of t.en) for (const v of ch) {
        const ws = (v || "").replace(/<[^>]+>/g, " ").toLowerCase().replace(/['’]/g, "").match(/[a-z]+/g) || [];
        for (let i = 0; i + N <= ws.length; i++) sh.add(ws.slice(i, i + N).join(" "));
      }
    }
    // the quotation marks around a place, in its paragraph
    const quoted = (a, b) => {
      const p0 = Math.max(text.lastIndexOf("\n", a), 0), p1 = (text.indexOf("\n", b) + 1 || text.length + 1) - 1;
      const before = text.slice(p0, a), after = text.slice(b, p1);
      const o = Math.max(before.lastIndexOf("“"), before.lastIndexOf('"')), c = after.search(/["”]/);
      if (o < 0 || c < 0 || /["“”]/.test(before.slice(o + 1)) ) return null;
      return [p0 + o, b + c + 1];
    };
    const near = (i) => /^[\s,.;:!?"“”‘’'()\[\]—–-]*$/.test(text.slice(W[i].b, W[i + 1].a));
    const gram = (i) => W.slice(i, i + N).map((x) => x.w).join(" ");
    if (sh.size) {
      let i = 0;
      while (i + N <= W.length) {
        let ok = true; for (let k = i; k < i + N - 1; k++) if (!near(k)) { ok = false; break; }
        if (!(ok && sh.has(gram(i)))) { i++; continue; }
        let j = i + N - 1;
        while (j + 1 < W.length && near(j) && sh.has(gram(j - N + 2))) j++;
        const q = quoted(W[i].a, W[j].b);
        if (q) spans.push(q); else if (j - i + 1 >= 5) spans.push([W[i].a, W[j].b]);
        i = j + 1;
      }
    }
    // a pasuk given in English in one's own words, next to its reference — the sentence before the reference, or
    // after "Shemos 19:3:" — when most of its words are the pasuk's (in the site's English)
    const tx = {}; ss.forEach((x, k) => { tx[x] = texts[k]; });
    const STOP = new Set("the and of to in a an is was were be been he she it they them his her him their that this with for on at by from as unto said says say saying who which but not all so then there shall will you your i me my we us our thus also upon out up into came come let had has have do did its".split(" "));
    const cw = (t) => (t.toLowerCase().replace(/['’]/g, "").match(/[a-z]+/g) || []).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(?:es|s|ed|ing)$/, ""));
    for (const R of src) {
      if (R.k !== "p" || R.qt || !R.v || !tx[R.s]) continue;
      const pv = new Set();
      for (const [x, c, v] of [[R.s, R.c, R.v], ...(R.more || [])]) { const e = tx[x] && tx[x].en[c - 1] && tx[x].en[c - 1][v - 1]; if (e) cw(e.replace(/<[^>]+>/g, " ")).forEach((w) => pv.add(w)); }
      if (!pv.size) continue;
      const like = (a, b) => { const ws = cw(text.slice(a, b)); return ws.length >= 3 && ws.filter((w) => pv.has(w)).length >= ws.length * 0.6; };
      const p0 = text.lastIndexOf("\n", R.a) + 1, nl = text.indexOf("\n", R.b), p1 = nl < 0 ? text.length : nl;
      // back from the reference, sentence by sentence
      let end = R.a;
      for (let k = 0; k < 3; k++) {
        const seg = text.slice(p0, end), cut = Math.max(seg.search(/[.!?;:"“”][^.!?;:"“”]*$/), -1);
        const a = cut < 0 ? p0 : p0 + cut + 1;
        if (!/[A-Za-z]/.test(text.slice(a, end)) || !like(a, end)) break;
        spans.push([a, end]); end = a - 1; if (end <= p0) break;
      }
      // on from "reference:"
      const lead = /[:,—–-]\s*$/.test(text.slice(R.a, R.b)) ? /^\s*/.exec(text.slice(R.b, p1)) : /^\s*[:,—–-]\s*/.exec(text.slice(R.b, p1));
      if (lead) {
        let st = R.b + lead[0].length;
        for (let k = 0; k < 3 && st < p1; k++) {
          const rest = text.slice(st, p1), e = rest.search(/[.!?;]/), b = e < 0 ? p1 : st + e + 1;
          if (!like(st, b)) break;
          spans.push([st, b]); st = b;
        }
      }
    }
    // English in quotation marks beside a pasuk: its reference, or its Hebrew
    const anchors = src.filter((x) => x.k === "p").map((x) => [x.a, x.b]).concat((qs || []).map((x) => [x.a, x.b]));
    const QR = /["“]([^"“”\n]{2,800})["”]/g;
    while ((m = QR.exec(text))) {
      const a = m.index, b = a + m[0].length;
      if (!/[A-Za-z]{2,}/.test(m[1]) || /[\u05D0-\u05EA]/.test(m[1].replace(/[\u2066-\u2069]/g, ""))) continue;
      const close = anchors.some(([x, y]) => (x < b && a < y) || (y <= a && a - y <= 30 && !/[.!?\n]/.test(text.slice(y, a))) || (x >= b && x - b <= 30 && !/[.!?\n]/.test(text.slice(b, x).replace(/^[.,]/, ""))));
      if (close) spans.push([a, b]);
    }
    // and the sources themselves (a reference, a linked quotation) stay as they are
    for (const x of src) spans.push([x.a, x.b]);
    return spans;
  }
  /* a paragraph's direction by its first letter outside any Hebrew written in for a transliteration (an isolate,
     ⁧…⁩): the browser's dir="auto" would take that Hebrew word for the start of a Hebrew paragraph — and turn the
     English line around, in the Hebrew font */
  function isoDir(t) {
    let d = 0;
    for (const ch of t) {
      if (ch === "\u2066" || ch === "\u2067" || ch === "\u2068") d++;
      else if (ch === "\u2069") d = Math.max(0, d - 1);
      else if (!d) { if (/[\u0590-\u05FF\u200F\u061C]/.test(ch)) return "rtl"; if (/[A-Za-z\u200E]/.test(ch)) return "ltr"; }
    }
    return null;
  }
  function fixIsoDirs(root) {
    for (const el of [root, ...root.querySelectorAll("p, li, h1, h2, h3, h4, blockquote, div")]) {
      if (el.getAttribute("dir") !== "auto" && !el.hasAttribute("data-iso")) continue;
      const t = el.textContent, d = /[\u2066-\u2069]/.test(t) ? isoDir(t) : null;
      if (d) { el.setAttribute("dir", d); el.setAttribute("data-iso", ""); }
      else if (el.hasAttribute("data-iso")) { el.setAttribute("dir", "auto"); el.removeAttribute("data-iso"); }
    }
    return root;
  }
  const textDir = (t) => (/[\u2066-\u2069]/.test(t) && isoDir(t)) || "auto";
  /* (the owner, 19 Dec 2026, of the previews and the outline: "only if the whole line is Hebrew should it go right to
     left") — a line with any English in it runs left to right, even when it starts with a Hebrew word */
  const lineDir = (t) => { t = String(t || ""); return /[A-Za-z]/.test(t) ? "ltr" : /[\u05D0-\u05EA]/.test(t) ? "rtl" : "auto"; };
  /* a paragraph whose lines (at line breaks) run different ways — a pasuk, its English, a line of one's own — can't be
     one direction: on the page each line becomes a block of its own direction; in the editor, a paragraph of its own */
  const BLOCKS = "p, li, blockquote, div, h1, h2, h3, h4, td, th";
  function splitMixedLines(root, asParas) {
    const els = [...root.querySelectorAll(BLOCKS)];
    if (asParas && [...root.childNodes].some((n) => n.nodeName === "BR")) els.unshift(root);
    for (const el of els) {
      if (!el.parentNode || ![...el.childNodes].some((n) => n.nodeName === "BR") || (el !== root && el.querySelector(BLOCKS))) continue;
      const lines = [[]];
      for (const n of [...el.childNodes]) { if (n.nodeName === "BR") lines.push([]); else if (el === root && n.nodeType === 1 && n.matches(BLOCKS)) lines.push([n], []); else lines[lines.length - 1].push(n); }
      const txt = (ns) => ns.map((n) => n.textContent).join("");
      const dirs = lines.map((ns) => isoDir(txt(ns)));
      if (new Set(dirs.filter(Boolean)).size < 2) continue;
      if (asParas) {
        if (el.tagName === "LI" || el.tagName === "TD" || el.tagName === "TH") continue;
        const frag = document.createDocumentFragment();
        for (const ns of lines) {
          if (!txt(ns).trim()) continue;
          if (ns.length === 1 && ns[0].nodeType === 1 && ns[0].matches(BLOCKS)) { frag.appendChild(ns[0]); continue; }
          const p = document.createElement("p"); p.setAttribute("dir", "auto"); ns.forEach((n) => p.appendChild(n)); frag.appendChild(p);
        }
        if (el === root) { root.textContent = ""; root.appendChild(frag); } else el.replaceWith(frag);
      } else {
        el.textContent = "";
        lines.forEach((ns, k) => { const sp = document.createElement("span"); sp.className = "dv-ln"; sp.setAttribute("dir", dirs[k] || "auto"); if (ns.length) ns.forEach((n) => sp.appendChild(n)); else sp.appendChild(document.createElement("br")); el.appendChild(sp); });
      }
    }
    return root;
  }
  let DV_TAB = null;                                             // (the editor's tools box open, if any)
  /* ── the keyboard (the owner, 18 Dec 2026: "all regular shortcuts that work on all editing apps should use cmd; all
     ones specific to this website should use only the alt key; no shortcuts should use only one key; they should all be
     intuitive; include one for opening split screen and each edit option"). One list: the edit bar's ⌨ box, the ⌥/
     list anywhere, the buttons' tooltips and the keys themselves all come from it. Keys are read by their place on the
     keyboard (e.code) — so they work the same with the Hebrew keyboard, and ⌥ letters (å, ß …) don't get in the way;
     ⌥E, ⌥I, ⌥N, ⌥U and ⌥` are left alone: on an Apple keyboard they start an accent. ⌘ is Ctrl, ⌥ Alt, away from Apple. */
  const IS_APPLE = /Mac|iPhone|iPad|iPod/.test(navigator.platform || "") || /Mac OS X|iPad|iPhone/.test(navigator.userAgent);
  /* (an iPad's keyboard can send ⌥S as just the letter it makes, "ß" — with no ⌥ and no key's place: those letters are
     read as the ⌥ keys they come from; nobody types ß or ∂ in a dvar Torah — the owner, 19 Dec 2026: "split screen
     shortcut doesn't work when editing") */
  const OPT_CH = { "å": "KeyA", "ç": "KeyC", "∂": "KeyD", "ƒ": "KeyF", "˙": "KeyH", "˚": "KeyK", "¬": "KeyL", "ø": "KeyO", "π": "KeyP", "œ": "KeyQ", "®": "KeyR", "ß": "KeyS", "†": "KeyT", "Ω": "KeyZ", "÷": "Slash", "™": "Digit2" };
  const OPT_CH_S = { "¸": "KeyZ", "\uf8ff": "KeyK" };
  let SC_LAST = 0;                                       // (when a shortcut last ran: the letter its keys make isn't typed too)
  document.addEventListener("beforeinput", (e) => { if (Date.now() - SC_LAST < 400 && e.data && (OPT_CH[e.data] || OPT_CH_S[e.data])) e.preventDefault(); }, true);
  const keyOf = (e) => {
    let code = e.code, alt = e.altKey, shift = e.shiftKey;
    const k = e.key || "";
    if (!e.metaKey && !e.ctrlKey && (OPT_CH[k] || OPT_CH_S[k]) && (!alt || !code || code === "Unidentified" || !/^(Key|Digit|Slash)/.test(code))) { code = OPT_CH[k] || OPT_CH_S[k]; alt = true; if (OPT_CH_S[k]) shift = true; }
    else if (alt && (!code || code === "Unidentified") && (OPT_CH[k] || OPT_CH_S[k])) code = OPT_CH[k] || OPT_CH_S[k];
    return (e.metaKey || e.ctrlKey ? "M" : "") + (alt ? "A" : "") + (shift ? "S" : "") + ":" + code;
  };
  function keyLabel(k) {
    const [m, code] = k.split(":");
    const key = { BracketRight: "]", BracketLeft: "[", ArrowDown: "↓", ArrowRight: "→", Slash: "/", Enter: "↩" }[code] || code.replace(/^Key|^Digit/, "");
    if (IS_APPLE) return (m.includes("A") ? "⌥" : "") + (m.includes("S") ? "⇧" : "") + (m.includes("M") ? "⌘" : "") + key;
    return [m.includes("M") && "Ctrl", m.includes("A") && "Alt", m.includes("S") && "Shift", key].filter(Boolean).join("+");
  }
  // [id, keys, what it does, in Hebrew, group, the button it is (in the editor)]
  const SC = [
    ["bold", "M:KeyB", "Bold", "מודגש", "text", '[data-cmd="bold"]'], ["italic", "M:KeyI", "Italic", "נטוי", "text", '[data-cmd="italic"]'], ["underline", "M:KeyU", "Underline", "קו תחתון", "text", '[data-cmd="underline"]'],
    ["subh", "MA:Digit2", "Subheading — again for ordinary text", "כותרת משנה", "text", ".dv-subh"],
    ["quote", "A:KeyQ", "Quote — again to take it off", "ציטוט", "text", '[data-q="sel"]'],
    ["al-l", "MS:KeyL", "Align left", "יישור לשמאל", "para", '[data-al="l"]'], ["al-c", "MS:KeyE", "Centre", "מרכוז", "para", '[data-al="c"]'], ["al-r", "MS:KeyR", "Align right", "יישור לימין", "para", '[data-al="r"]'],
    ["ul", "MS:Digit8", "Bulleted list", "רשימה", "para", '[data-cmd="insertUnorderedList"]'], ["ol", "MS:Digit7", "Numbered list", "רשימה ממוספרת", "para", '[data-cmd="insertOrderedList"]'],
    ["ind", "M:BracketRight", "More indent", "הזחה", "para", '[data-ind="1"]'], ["outd", "M:BracketLeft", "Less indent", "פחות הזחה", "para", '[data-ind="-1"]'],
    ["para", "A:KeyP", "The paragraph box", "תיבת הפסקה", "para", '.dv-tab[data-tab="fmt"]'],
    ["table", "A:KeyT", "Insert a table", "טבלה", "table", '[data-tbl="new"]'], ["row", "A:ArrowDown", "A row below (in a table)", "שורה", "table", '[data-tbl="row"]'], ["col", "A:ArrowRight", "A column after (in a table)", "עמודה", "table", '[data-tbl="col"]'],
    ["link", "A:KeyL", "Link the selected words", "קישור", "links", ".dv-linksel"], ["unlink", "A:KeyK", "Take the link off", "הסרת קישור", "links", ".dv-unlink"],
    ["openlink", "A:Enter", "Open the link the cursor is in", "פתיחת הקישור", "links", null], ["chlink", "AS:KeyK", "Change the link the cursor is in", "שינוי הקישור", "links", null],
    ["hebrew", "A:KeyH", "The Hebrew box", "תיבת העברית", "hebrew", '.dv-tab[data-tab="he"]'], ["tlit", "A:KeyA", "Transliterations — into Hebrew letters", "תעתיק לעברית", "hebrew", ".dv-tlit"],
    ["repl", "A:KeyR", "Replace", "החלפה", "hebrew", ".dv-repl"],
    ["untl", "A:KeyZ", "Revert transliterations — back to English letters", "חזרה לאותיות לועזיות", "hebrew", ".dv-untl"], ["dict", "A:KeyD", "Your dictionary", "המילון שלך", "hebrew", ".dv-dict"],
    ["find", "M:KeyF", "Find", "חיפוש בטקסט", "edit", ".dv-findb"], ["undo", "M:KeyZ", "Undo", "ביטול", "edit", ".dv-undo"], ["redo", "MS:KeyZ", "Redo", "שחזור", "edit", ".dv-redo"],
    ["file", "A:KeyO", "Upload a file", "העלאת קובץ", "edit", ".dv-file"], ["save", "M:KeyS", "Done — save it and see it", "סיום ושמירה", "edit", ".dv-save-top"],
    ["undoall", "AS:KeyZ", "Revert everything — back to how it was when you opened it", "ביטול כל השינויים", "edit", ".dv-undoall"],
    ["split", "A:KeyS", "Split screen — open or close", "מסך מפוצל", "site", "#splitBtn"], ["search", "A:KeyF", "Search the Tanach", "חיפוש בתנ״ך", "site", "#searchBtn"],
    ["keys", "A:Slash", "These shortcuts", "קיצורי המקלדת", "site", '.dv-tab[data-tab="keys"]'],
  ];
  const SC_G = [["text", "Text", "טקסט"], ["para", "Paragraph", "פסקה"], ["table", "Table", "טבלה"], ["links", "Links", "קישורים"], ["hebrew", "Hebrew", "עברית"], ["edit", "Editing", "עריכה"], ["site", "Anywhere on the site", "בכל האתר"]];
  const scKey = (id) => (SC.find((x) => x[0] === id) || [])[1];
  // the list, as rows to tap (in the editor each one does what it says)
  function scListHTML(ids) {
    return `<p class="dvk-note">${IS_APPLE ? "⌘" : "Ctrl"} — what every editor has · ${IS_APPLE ? "⌥" : "Alt"} — this site's own</p>` + SC_G.map(([g, en, he]) => {
      const rows = SC.filter((x) => x[4] === g && (!ids || ids.includes(x[0]))); if (!rows.length) return "";
      return `<div class="dvk-g"><div class="dvk-h">${en} <span class="he">${he}</span></div>${rows.map(([id, k, ten, the]) => `<button type="button" class="dvk" data-sc="${id}" title="${esc(the)}"><span>${esc(ten)}</span><kbd>${esc(keyLabel(k))}</kbd></button>`).join("")}</div>`;
    }).join("");
  }
  // a button's tooltip: what it does, and its keys
  /* (the owner, 20 Dec 2026: "in shortcut menu change cmd symbol to ctrl if that device is not apple"): away from Apple,
     ⌘ ⌥ ⇧ written anywhere in a tooltip read Ctrl, Alt, Shift — "Find (⌘F)" → "Find (Ctrl+F)" */
  const keyText = (t) => IS_APPLE ? t : String(t).replace(/([⌘⌥⇧]+)(\S*?)(?=[\s),;]|$)/g, (m0, mods, k) =>
    [mods.includes("⌘") && "Ctrl", mods.includes("⌥") && "Alt", mods.includes("⇧") && "Shift", k === "↩" ? "Enter" : k].filter(Boolean).join("+"));
  function keyTitles(root) {
    if (IS_APPLE || !root || !root.querySelectorAll) return;
    const fix = (el) => { const t = el.getAttribute("title"); if (t && /[⌘⌥⇧]/.test(t)) el.setAttribute("title", keyText(t)); };
    if (root.hasAttribute && root.hasAttribute("title")) fix(root);
    root.querySelectorAll("[title]").forEach(fix);
  }
  if (!IS_APPLE && window.MutationObserver) new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) keyTitles(n); })
    .observe(document.documentElement, { childList: true, subtree: true });
  function scTitles(root) { for (const [id, k, en, , , sel] of SC) if (sel) $$(sel, root).forEach((b) => { b.title = `${en} (${keyLabel(k)})`; if (!b.getAttribute("aria-keyshortcuts")) b.setAttribute("aria-keyshortcuts", keyLabel(k).replace(/⌘/g, "Meta+").replace(/⌥/g, "Alt+").replace(/⇧/g, "Shift+")); }); }
  // split screen, from the keyboard (here, or from inside the pane)
  function scSplit() {
    if (PANE) { try { window.parent.__tanachSplit.close(); } catch {} return; }
    if (current && current.view === "home" && !SPLIT.on) { toast("Split screen opens from any page but Home"); return; }
    if (SPLIT.on) splitClose(); else splitOpen(null);
  }
  // the list anywhere but the editor (⌥/)
  function scPopup() {
    closeDvarPopup();
    const pop = document.createElement("div"); pop.className = "dt-pop sc-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Keyboard shortcuts");
    pop.innerHTML = `<div class="dtp-card sc-card"><button type="button" class="dtp-x" aria-label="Close">${iconX}</button><div class="dvk-title">Keyboard shortcuts <span class="he">קיצורי מקלדת</span></div>${scListHTML()}<p class="dvk-note">The text, paragraph, table, link and Hebrew ones work while you edit a dvar Torah. Reading in Pages: ← → turn the page, ↑ ↓ go to the next pasuk; Esc closes what is open.</p></div>`;
    document.body.append(pop);
    pop.addEventListener("click", (e) => {
      if (e.target === pop || e.target.closest(".dtp-x")) { closeDvarPopup(); return; }
      const b = e.target.closest("[data-sc]"); if (!b) return;
      const id = b.dataset.sc; closeDvarPopup();
      if (id === "split") scSplit(); else if (id === "search") $("#searchBtn").click();
    });
  }
  /* a box that takes only Hebrew writes Hebrew with any keyboard (the owner, 16 Dec 2026: "when typing in a box that only
     accepts Hebrew, change the keyboard automatically to Hebrew"): a page can't switch the device's keyboard, so the keys
     give the Hebrew letters they have on an Israeli keyboard (t → א, c → ב, d → ג …); the letters to tap are there too */
  const HE_KEYMAP = { q: "/", w: "׳", e: "ק", r: "ר", t: "א", y: "ט", u: "ו", i: "ן", o: "ם", p: "פ", a: "ש", s: "ד", d: "ג", f: "כ", g: "ע", h: "י", j: "ח", k: "ל", l: "ך", z: "ז", x: "ס", c: "ב", v: "ה", b: "נ", n: "מ", m: "צ", ",": "ת", ".": "ץ", ";": "ף" };
  const HE_ONLY = "input.dvm-he, input.dvt-he, input[data-heonly], textarea[data-heonly]";
  document.addEventListener("beforeinput", (e) => {
    const t = e.target; if (!t || !t.matches || !t.matches(HE_ONLY) || e.inputType !== "insertText" || !e.data || e.data.length !== 1) return;
    const ch = e.data.toLowerCase(), he = HE_KEYMAP[ch]; if (!he) return;
    const p = t.selectionStart ?? t.value.length, q = t.selectionEnd ?? p;
    if (/[,.;]/.test(ch) && !/[\u05d0-\u05ea]$/.test(t.value.slice(0, p))) return;   // (a comma or a stop after a word stays one; in a word it's ת, ץ, ף)
    e.preventDefault();
    t.setRangeText(he, p, q, "end");
    t.dispatchEvent(new Event("input", { bubbles: true }));
  }, true);
  document.addEventListener("input", (e) => {                     // (what came some other way — pasted, put in by the keyboard's corrections)
    const t = e.target; if (!t || !t.matches || !t.matches(HE_ONLY) || !/[A-Za-z]/.test(t.value)) return;
    const p = t.selectionStart; t.value = t.value.replace(/[A-Za-z]/g, (c) => HE_KEYMAP[c.toLowerCase()] || c); if (p != null) t.setSelectionRange(p, p);
  }, true);
  /* a title and a subheading in title case (the owner, 16 Dec 2026: "capitalise the first letter of every word in title
     and subheading — except conjunctions or determiners or any other word that wouldn't normally be capitalised"): only
     English words' first letters are touched (never Hebrew, never a word's other letters); a small word mid-title is
     made small again only when it was written as an ordinary capitalised word ("Of", not "OR") */
  const TC_SMALL = new Set("a an the and but or nor for so yet as at by in of off on per to up via vs v from into onto with over upon than unto".split(" "));
  function titleCaseStr(t) {
    const words = [...t.matchAll(/[A-Za-z][A-Za-z'’]*/g)];
    if (!words.length) return t;
    const out = t.split("");
    words.forEach((m, k) => {
      const w = m[0], lw = w.toLowerCase(), i = m.index;
      const prev = t.slice(0, i), afterColon = /[:—–?!]\s*$/.test(prev), joined = /[A-Za-z0-9]$/.test(prev) || /['’]$/.test(prev) && /[A-Za-z]['’]$/.test(prev);
      if (joined) return;                                // (the letters after an apostrophe or in the middle of a word)
      const first = k === 0 || afterColon, last = k === words.length - 1;
      if (!first && !last && TC_SMALL.has(lw)) { if (w === w[0] + w.slice(1).toLowerCase() && w.length > 1 || w.length === 1) { out[i] = w[0].toLowerCase(); } return; }
      if (/^[a-z]/.test(w)) out[i] = w[0].toUpperCase();
    });
    return out.join("");
  }
  function titleCase(el) {
    if (!el) return false;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = []; let n;
    while ((n = w.nextNode())) nodes.push(n);
    const all = nodes.map((x) => x.data).join(""), tc = titleCaseStr(all);
    if (tc === all) return false;
    let at = 0;
    for (const x of nodes) { const nd = tc.slice(at, at + x.data.length); at += x.data.length; if (nd !== x.data) x.data = nd; }
    return true;
  }
  /* the subheadings of a dvar Torah, at the side to jump to (the owner, 16–17 Dec 2026: "an automatic outline for
     subheadings … always visible on the side"); and a ↓ to the end, like WhatsApp's — on the page and in the editor.
     Wide screens: a column beside the text; narrower: a ☰ button that opens the list. */
  function dvAside(app, body, opts = {}) {
    $$(".dv-aside, .dv-jump", document).forEach((x) => x.remove());
    const aside = document.createElement("nav"); aside.className = "dv-aside"; aside.setAttribute("aria-label", "Subheadings");
    const jump = document.createElement("button"); jump.type = "button"; jump.className = "dv-jump"; jump.setAttribute("aria-label", "To the end"); jump.title = "To the end"; jump.innerHTML = iconDown; jump.hidden = true;
    document.body.append(aside, jump);
    // (opts.items: what to list instead of the subheadings — a sheet's headings, pesukim, meforshim and divrei Torah;
    //  opts.labelOf(el) → [text, class])
    const heads = opts.items || (() => [...body.querySelectorAll("h1, h2, h3, h4")].filter((h) => h.textContent.trim()));
    const labelOf = opts.labelOf || ((h) => [h.textContent.trim(), ""]);
    let sig = "";
    const draw = () => {
      if (!body.isConnected) { aside.remove(); jump.remove(); return; }
      const hs = heads(), s2 = hs.map((h) => labelOf(h)[0]).join("\u0001");
      aside.hidden = !hs.length; document.body.classList.toggle("has-dv-aside", !!hs.length);
      if (s2 === sig) return; sig = s2;
      aside.innerHTML = `<button type="button" class="dv-as-t" aria-expanded="false"><span class="dv-as-ic">☰</span><span class="dv-as-l">Contents <span class="he">תוכן</span></span></button><ol class="dv-as-list">${hs.map((h, k) => { const [tx, cl] = labelOf(h); return `<li${cl ? ` class="${cl}"` : ""}><button type="button" data-k="${k}" dir="${lineDir(tx)}">${esc(tx.slice(0, 80))}</button></li>`; }).join("")}</ol>`;
    };
    const top = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--topbar-h")) || 56) + (($(".dvar-edit .dvar-top, .dvar-view .dvar-top") || {}).offsetHeight || 0) + 12;
    aside.addEventListener("click", (e) => {
      const t = e.target.closest(".dv-as-t"); if (t) { const on = !aside.classList.contains("open"); aside.classList.toggle("open", on); t.setAttribute("aria-expanded", on); return; }
      const b = e.target.closest("[data-k]"); if (!b) return;
      const h = heads()[+b.dataset.k]; if (!h) return;
      aside.classList.remove("open");
      window.scrollTo({ top: h.getBoundingClientRect().top + scrollY - top(), behavior: "smooth" });
      if (opts.onJump) opts.onJump(h);
    });
    document.addEventListener("pointerdown", function out(e) { if (!aside.isConnected) { document.removeEventListener("pointerdown", out, true); return; } if (!aside.contains(e.target)) aside.classList.remove("open"); }, true);
    const seen = () => {
      if (!body.isConnected) { window.removeEventListener("scroll", seen); return; }
      const r = body.getBoundingClientRect();
      jump.hidden = r.bottom < innerHeight + 40 || r.height < innerHeight * 0.8;
      // (the subheading you're reading, marked)
      const hs = heads(), lim = top() + 30; let cur = -1;
      hs.forEach((h, k) => { if (h.getBoundingClientRect().top <= lim) cur = k; });
      $$("[data-k]", aside).forEach((b) => b.classList.toggle("on", +b.dataset.k === cur));
    };
    jump.addEventListener("click", () => {
      if (opts.toEnd) { opts.toEnd(); return; }
      const r = body.getBoundingClientRect(); window.scrollTo({ top: r.bottom + scrollY - innerHeight + 80, behavior: "smooth" });
    });
    window.addEventListener("scroll", seen, { passive: true });
    draw(); seen();
    return { draw: () => { draw(); seen(); }, seen };
  }
  /* view ⇄ edit, at the same place (the owner, 17 Dec 2026: "transition from viewing to editing should be smooth …
     tapping the text enters edit at that point … pressing Done should return to viewing in that position"): a place in
     the text is its paragraph's number and the letters before it in that paragraph (not counting the page's own
     additions: the numbers, the ♡s), with where on the screen it was */
  const DV_SKIP = "sup.dt-n, button, .dt-fav, .no-copy, .dt-note, .dv-caret, .dv-openlink";
  function dvTexts(root) {                               // the text nodes, without the page's additions
    const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => { const x = n.parentElement && n.parentElement.closest(DV_SKIP); return x && root.contains(x) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    let n; while ((n = w.nextNode())) out.push(n); return out;
  }
  const nsp = (t) => t.replace(/\s/g, "").length;      // (letters only: spaces and line breaks differ between the page and the editor)
  function dvPlaceOf(root, node, off) {
    if (!node || !root.contains(node)) return null;
    let o = 0; const kid = node.nodeType === 1 ? node.childNodes[off] : null;
    const F = Node.DOCUMENT_POSITION_FOLLOWING;
    for (const n of dvTexts(root)) {
      if (node.nodeType === 3) { if (n === node) return { o: o + nsp(n.data.slice(0, off)) }; }
      else if (kid ? kid === n || kid.contains(n) || (kid.compareDocumentPosition(n) & F) : !node.contains(n) && (node.compareDocumentPosition(n) & F)) return { o };
      o += nsp(n.data);
    }
    return { o };
  }
  function dvRangeAt(root, pl) {
    if (!pl) return null;
    const ts = dvTexts(root), r = document.createRange(); let o = 0;
    for (const n of ts) {
      const k = nsp(n.data);
      if (o + k >= pl.o && k) { let need = pl.o - o, i = 0; while (i < n.data.length && need > 0) { if (!/\s/.test(n.data[i])) need--; i++; } r.setStart(n, i); r.collapse(true); return r; }
      o += k;
    }
    const last = ts[ts.length - 1]; if (!last) return null; r.setStart(last, last.data.length); r.collapse(true); return r;
  }
  // (the text at the top of the screen, under the bars)
  function dvTopPlace(root) {
    const bar = $(".dvar-edit .dvar-top, .dvar-view .dvar-top"), y = Math.max((bar ? bar.getBoundingClientRect().bottom : 0) + 12, root.getBoundingClientRect().top + 4), b = root.getBoundingClientRect();
    if (y > innerHeight || b.bottom < y) return null;
    const x = b.left + Math.min(40, b.width / 2), x2 = b.right - Math.min(40, b.width / 2);
    for (const xx of [x, x2]) {
      let node = null, off = 0;
      if (document.caretPositionFromPoint) { const cp = document.caretPositionFromPoint(xx, y); if (cp) { node = cp.offsetNode; off = cp.offset; } }
      else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(xx, y); if (r) { node = r.startContainer; off = r.startOffset; } }
      const pl = node && root.contains(node) ? dvPlaceOf(root, node, off) : null;
      if (pl) { const rr = rectOfRange(dvRangeAt(root, pl)); return { pl, y: rr ? rr.top : y }; }
    }
    return null;
  }
  const rectOfRange = (r) => { if (!r) return null; const rs = r.getClientRects(); if (rs.length) return rs[0]; const el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement; return el.getBoundingClientRect(); };
  // a dvar Torah by itself as a sheet, for the sheet's ways out (print, PDF, Word, a copy for Docs or GoodNotes…)
  function dvSheetOf(d) {
    const [oe] = onLabel(d.on || {});
    return { id: "dv-" + d.id, title: dvTitleOut(d), sub: [rabbisOut(d).join(" · "), oe].filter(Boolean).join(" — "), items: [{ k: "dt", id: d.id }], one: true };
  }
  /* finding words in a dvar Torah (the owner, 16 Dec 2026: "add search in dt feature"): every match marked, the one
     you're on darker, ‹ › (Enter, ⇧Enter) between them; vowels and cantillation don't count */
  function dvFindBar(host, getRoot) {
    host.classList.add("dv-findbar");
    host.innerHTML = `<span class="dvf-ic">${iconSearch}</span><input type="search" class="dvf-in" placeholder="Find in it · חיפוש" dir="auto" enterkeyhint="search" aria-label="Find in it" autocomplete="off" spellcheck="false"><span class="dvf-n" aria-live="polite"></span><button type="button" class="dvf-p" aria-label="The one before" title="The one before (⇧Enter)">${iconUp}</button><button type="button" class="dvf-nx" aria-label="The next" title="The next (Enter)">${iconDn}</button><button type="button" class="dvf-x" aria-label="Close" title="Close (Esc)">×</button>`;
    const inp = $(".dvf-in", host), cnt = $(".dvf-n", host);
    let hits = [], cur = -1, t = 0, sig = "";
    const HL = !!(window.CSS && CSS.highlights && typeof Highlight !== "undefined");
    const paint = () => {
      if (!HL) return;
      CSS.highlights.set("dvsearch", new Highlight(...hits)); CSS.highlights.set("dvsearchcur", new Highlight(...(hits[cur] ? [hits[cur]] : [])));
    };
    const run = (keep) => {
      const q = inp.value.replace(/[\u0591-\u05BD\u05BF-\u05C7]/g, "").trim().toLowerCase(), root = getRoot(); hits = [];
      if (q && root) {
        let text = ""; const map = [];
        for (const n of dvTexts(root)) { for (let i = 0; i < n.data.length; i++) { const ch = n.data[i]; if (/[\u0591-\u05BD\u05BF-\u05C7]/.test(ch)) continue; text += ch.toLowerCase(); map.push([n, i]); } text += "\n"; map.push(null); }
        let i = 0;
        while ((i = text.indexOf(q, i)) >= 0 && hits.length < 3000) { const a = map[i], b = map[i + q.length - 1]; if (a && b) { const r = document.createRange(); r.setStart(a[0], a[1]); r.setEnd(b[0], b[1] + 1); hits.push(r); } i += q.length; }
      }
      if (!keep || cur >= hits.length) cur = hits.length ? 0 : -1;
      // (the first one below the top of the screen)
      if (!keep && hits.length) { const lim = ($(".dvar-edit .dvar-top, .dvar-view .dvar-top") || document.body).getBoundingClientRect().bottom; const k = hits.findIndex((r) => r.getBoundingClientRect().top >= lim); cur = k >= 0 ? k : 0; }
      cnt.textContent = q ? (hits.length ? `${cur + 1} / ${hits.length}` : "none") : "";
      paint(); if (!keep) show();
    };
    const show = () => {
      const r = hits[cur]; if (!r) return;
      const b = r.getBoundingClientRect(), bar = host.getBoundingClientRect().bottom;
      if (b.top < bar + 8 || b.bottom > innerHeight - 60) window.scrollTo({ top: b.top + scrollY - Math.max(bar + 40, innerHeight / 3), behavior: "smooth" });
    };
    const step = (d) => { if (!hits.length) return; if (sig !== inp.value) { sig = inp.value; run(true); } cur = (cur + d + hits.length) % hits.length; cnt.textContent = `${cur + 1} / ${hits.length}`; paint(); show(); };
    inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { sig = inp.value; run(false); }, 140); });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); step(e.shiftKey ? -1 : 1); } else if (e.key === "Escape") { e.preventDefault(); api.close(); } });
    host.addEventListener("mousedown", (e) => { if (e.target.closest("button")) e.preventDefault(); });
    host.addEventListener("click", (e) => { if (e.target.closest(".dvf-p")) step(-1); else if (e.target.closest(".dvf-nx")) step(1); else if (e.target.closest(".dvf-x")) api.close(); });
    const api = {
      open() { host.hidden = false; inp.focus(); inp.select(); if (inp.value) run(true); },
      close() { host.hidden = true; hits = []; cur = -1; if (HL) { CSS.highlights.delete("dvsearch"); CSS.highlights.delete("dvsearchcur"); } },
      toggle() { host.hidden ? api.open() : api.close(); },
      refresh() { if (!host.hidden && inp.value) run(true); },
      get on() { return !host.hidden; },
    };
    return api;
  }
  // where two right-to-left islands stand with only spaces between them: [the first's end, the second's start] to take out
  function isoJoins(text) {
    const out = [], re = /\u2069([ \u00a0]+)\u2067/g; let m;
    while ((m = re.exec(text))) {
      const before = text.slice(0, m.index), open = before.search(/[\u2066-\u2068][^\u2066-\u2069]*$/);
      if (open < 0 || text[open] !== "\u2067") continue;
      out.push(m.index, m.index + m[0].length - 1);
      re.lastIndex = m.index + m[0].length - 1;
    }
    return out;
  }
  // the same on a page's text as shown (the dvar Torah's page, its sheet): one phrase, right to left
  function mergeIsoDom(root) {
    for (const blk of root.querySelectorAll("p, li, h1, h2, h3, h4, td, th, blockquote, div")) {
      if (blk.querySelector("p, li, h1, h2, h3, h4, td, th, blockquote, div")) continue;
      const nodes = []; const w = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) nodes.push(n);
      let text = ""; const starts = nodes.map((x) => { const st = text.length; text += x.data; return st; });
      const dels = isoJoins(text); if (!dels.length) continue;
      for (const p of dels.slice().reverse()) { let k = starts.length - 1; while (k > 0 && starts[k] > p) k--; const x = nodes[k], i = p - starts[k]; if (i >= 0 && i < x.data.length) x.data = x.data.slice(0, i) + x.data.slice(i + 1); }
    }
  }
  /* the start of a dvar Torah as it is written — its subheadings, its paragraphs, its quotes red, each Hebrew line right
     to left, the bracket on its right — for its card and its preview (the owner, 18 Dec 2026: "fix formatting of
     previews"): to `max` letters, ending on a whole word */
  function dvPreviewHTML(d, max = 300) {
    let box;
    try { box = richHolder(d.html || plainToRich(d.text || "")); mergeIsoDom(box); } catch { return `<p dir="${lineDir(d.text)}">${esc((d.text || "").slice(0, max))}</p>`; }
    box.querySelectorAll("script, style, img, iframe, video, a[href]").forEach((x) => (x.tagName === "A" ? x.replaceWith(...x.childNodes) : x.remove()));
    const out = []; let n = 0;
    const LEAF = "p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, pre, div";
    const leaves = [...box.querySelectorAll(LEAF)].filter((el) => !el.querySelector(LEAF));
    if (!leaves.length && box.textContent.trim()) leaves.push(box);
    for (const el of leaves) {
      const t = el.textContent.replace(/[\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim(); if (!t) continue;
      const head = /^H[1-6]$/.test(el.tagName), dir = lineDir(t);
      let html = el.innerHTML;
      if (n + t.length > max) {
        const room = Math.max(40, max - n); let cut = t.slice(0, room); const sp = cut.lastIndexOf(" "); if (sp > room * 0.6) cut = cut.slice(0, sp);
        html = esc(cut.replace(/[\s,.;:—–-]+$/, "")) + "…";
      } else if ([...el.childNodes].some((x) => x.nodeName === "BR")) {     // (lines at line breaks: each its own way)
        const lines = [[]];
        for (const x of [...el.childNodes]) { if (x.nodeName === "BR") lines.push([]); else lines[lines.length - 1].push(x); }
        html = lines.filter((ns) => ns.some((x) => x.textContent.trim())).map((ns) => {
          const sp = document.createElement("span"); sp.className = "dv-ln"; ns.forEach((x) => sp.appendChild(x.cloneNode(true)));
          sp.setAttribute("dir", lineDir(sp.textContent)); return sp.outerHTML;
        }).join("");
      }
      out.push(head ? `<div class="dp-h" dir="${dir}">${html}</div>` : `<p dir="${dir}">${html}</p>`);
      n += t.length; if (n >= max) break;
    }
    return out.join("") || `<p dir="${lineDir(d.text)}">${esc((d.text || "").slice(0, max))}</p>`;
  }
  const isoMergeHTML = (h) => { try { const b = richHolder(h); mergeIsoDom(b); return b.innerHTML; } catch { return h; } };
  let DV_GOTO = null;                                    // {id, pl: {k, o}, y, edit}: where to open the page or the editor
  let ROUTED_NOW = null;                                 // (a hash already shown — its hashchange is not shown again)
  function goNow(hash) {                                 // a page shown at once (inside the tap — the iPad's keyboard comes up only then)
    quietShow = true;
    try {
      if (location.hash !== hash) { ROUTED_NOW = hash; location.hash = hash; setTimeout(() => { if (ROUTED_NOW === hash) ROUTED_NOW = null; }, 1500); }
      route();
    } finally { quietShow = false; }
  }
  function renderDvarEdit(id) {
    leavePages(); setPicker(null); divreiReady();
    const d = id ? divrei.find((x) => x.id === id) : null, app = $("#app");
    document.title = `${d ? "Edit" : "New"} dvar Torah — Tanach Reader`;
    const DRAFT = "tanach:dvdraft:" + (d ? d.id : "new");
    const draft = (() => { try { const x = JSON.parse(localStorage.getItem(DRAFT) || "null"); return x && x.html && Date.now() - (x.t || 0) < 60 * 864e5 ? x : null; } catch { return null; } })();
    const on = Object.assign({}, d ? d.on : draft && draft.on);
    app.innerHTML = `<div class="saved-page">
        <div class="dvar-edit">
          <div class="dvar-top"><a href="${d ? `#dvar-${d.id}` : "#divrei-torah"}" class="dvar-back">← ${d ? "Back" : "Divrei Torah"}</a><span class="dv-h" aria-live="polite">${d ? "Editing" : "New dvar Torah"}</span><button type="button" class="dv-save dv-save-top" disabled title="Saved as you write — Done finishes it">Done</button></div>
          <textarea id="dvTitle" class="dv-title" rows="1" placeholder="Title  כותרת" dir="auto" aria-label="Title" enterkeyhint="next">${esc(d ? d.title : draft ? draft.title || "" : "")}</textarea>
          <div class="dv-meta">
            <div class="tagbox" id="dvRabbis"><span class="tb-l">Rabbis <span class="he">רבנים</span></span><span class="tb-tags"></span>
              <input type="text" class="rb-add" list="dvRabbiList" placeholder="＋ Rabbi" dir="auto" autocomplete="off" aria-label="Add a Rabbi — who said or wrote it" enterkeyhint="done">
              <button type="button" class="dv-thman-b rb-man" title="Rename or take off a Rabbi — in every dvar Torah" aria-label="Rename or take off a Rabbi in every dvar Torah">✎</button></div>
            <datalist id="dvRabbiList">${[...dvRabbis().filter((r) => r !== YOU), YOU].map((r) => `<option value="${esc(r)}">`).join("")}</datalist>
            <div class="tagbox" id="dvParshiot"><span class="tb-l">Parsha / sefer <span class="he">פרשה / ספר</span></span><span class="tb-tags"></span>
              <select aria-label="Add a parsha or its haftarah — or, in Nach and the Sefarim Chitzonim, the sefer"><option value="">＋ פרשה או ספר</option>${parshaOptions(null, null, true)}${INDEX.sections.filter((x) => x.id !== "torah").map((sec) => `<optgroup label="${esc(sec.he)}">${ORDER.filter((sl) => book(sl).section === sec.id).map((sl) => `<option value="bk:${sl}">${esc(book(sl).he)}</option>`).join("")}</optgroup>`).join("")}</select></div>
            <div class="tagbox dv-onrow"><span class="tb-l">On <span class="he">על</span></span>
              <select id="dvSefer" aria-label="Sefer"><option value="">ספר</option>${seferOptions()}</select>
              <input id="dvPerek" placeholder="Perek" aria-label="Perek" value="${on.c ? on.c : ""}" inputmode="numeric">
              <input id="dvPasuk" placeholder="Pasuk" aria-label="Pasuk" value="${on.v ? on.v : ""}" inputmode="numeric">
</div>
            <div class="tagbox sf-tb" id="dvSf"><span class="tb-l">Sefarim <span class="he">ספרים</span></span><span class="tb-tags"></span>
              <span class="sf-box"><input type="text" class="sf-in" placeholder="＋ ספר — גמרא, משנה, מדרש, רמב״ם…" dir="auto" autocomplete="off" autocapitalize="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="dvSfList" aria-autocomplete="list" aria-label="Add a sefer beyond Tanach that it is on — type to search; a name and then where in it (ברכות ב.) works too" enterkeyhint="done">
              <div class="sf-list" id="dvSfList" role="listbox" hidden></div></span></div>
            <div class="tagbox dv-tk" id="dvTopics" data-kind="topic"><span class="tb-l">Topics <span class="he">נושאים</span></span><span class="tb-tags"></span>
              <select aria-label="Add a topic — or make a new one"></select>
              <input type="text" class="dv-thnew" placeholder="A new topic, then Enter" aria-label="A new topic" dir="auto" enterkeyhint="done" autocomplete="off" hidden>
              <button type="button" class="dv-thman-b" title="Rename or delete your topics and methods" aria-label="Rename or delete your topics and methods">✎</button></div>
            <div class="tagbox dv-tk" id="dvThemes" data-kind="method"><span class="tb-l">Methods <span class="he">דרכים</span></span><span class="tb-tags"></span>
              <select aria-label="Add a theme — or make a new one"></select>
              <input type="text" class="dv-thnew" placeholder="A new theme, then Enter" aria-label="A new theme" dir="auto" enterkeyhint="done" autocomplete="off" hidden>
              <button type="button" class="dv-thman-b" title="Rename or delete your themes" aria-label="Rename or delete your themes">✎</button></div>
            <div class="dv-thman" hidden></div>
            <div class="tagbox" id="dvChag"><span class="tb-l">Festival / fast <span class="he">חג / תענית</span></span><span class="tb-tags"></span>
              <select aria-label="Add a festival or fast day"><option value="">＋ חג או תענית</option>${chagOptions()}</select></div>
            <div class="tagbox" id="dvMef" title="Only when the dvar Torah is there to explain this meforash — not when it just quotes him"><span class="tb-l">Explains <span class="he">ביאור</span></span><span class="tb-tags"></span>
              <select aria-label="Add the meforash it explains"><option value="">＋ המפרש שהוא מבאר</option>${mefOptions()}</select></div>
            <label class="dv-intro"><input type="checkbox" id="dvIntro"${on.intro ? " checked" : ""}> An introduction to the parsha or sefer <span class="he">פתיחה</span></label>
            <p class="dv-note dv-onnote" hidden>Filled in from its sources — change it if it's on something else.</p>
          </div>
          <div class="dv-doc">
          <div class="dv-tools" role="toolbar" aria-label="Editing">
            <div class="dv-row dv-tabrow">
              <span class="dv-grp dv-biu" role="group" aria-label="Text"><button type="button" data-cmd="bold" aria-label="Bold" title="Bold (⌘B)"><b>B</b></button><button type="button" data-cmd="italic" aria-label="Italic" title="Italic (⌘I)"><i>I</i></button><button type="button" data-cmd="underline" aria-label="Underline" title="Underline (⌘U)"><u>U</u></button><button type="button" class="dv-subh" data-blk="h3" aria-label="Subheading" title="Subheading — bold and a little larger; again for ordinary text (⌘⌥2)">${iconHead}</button><button type="button" class="dv-q" data-q="sel" aria-label="Quote" title="Quote — red and bold; again to take it off (⌘⇧Q)">${iconQuote}</button></span>
              <div class="dv-tabs" role="group" aria-label="More tools">
                <button type="button" class="dv-tab" data-tab="fmt" aria-expanded="false" aria-haspopup="true" aria-label="Paragraph: alignment, lists, table, a file" title="Paragraph: alignment, lists, a table, a file">${iconPara}<span class="dv-cv">${iconCaret}</span></button>
                <button type="button" class="dv-tab" data-tab="he" aria-expanded="false" aria-haspopup="true" aria-label="Hebrew: transliterations, replace, your dictionary" title="Hebrew: transliterations, replace, your dictionary"><span class="dv-ti dv-aleph">א</span><span class="dv-cv">${iconCaret}</span></button>
                <button type="button" class="dv-tab dv-tab-keys" data-tab="keys" aria-expanded="false" aria-haspopup="true" aria-label="Keyboard shortcuts" title="Keyboard shortcuts">${iconKeys}<span class="dv-cv">${iconCaret}</span></button>
              </div>
              <span class="dv-tsp"></span>
              <span class="dv-side"><button type="button" class="dv-findb" aria-label="Find in it" title="Find in it (⌘F)">${iconSearch}</button><button type="button" class="dv-act dv-linksel" disabled aria-label="Link the selected words" title="Link the selected words to a pasuk, a meforash or a dvar Torah (⌥L)">${iconLinkP}</button><button type="button" class="dv-act dv-unlink" hidden aria-label="Unlink" title="Take the links off the selected words (⇧⌘K)">${iconUnlink}</button>
              <span class="dv-grp dv-hist"><button type="button" class="dv-undo" data-hist="undo" aria-label="Undo" title="Undo (⌘Z)" disabled>${iconUndo}</button><button type="button" class="dv-redo" data-hist="redo" aria-label="Redo" title="Redo (⇧⌘Z)" disabled>${iconRedo}</button></span></span>
            </div>
            <div class="dv-panes">
            <div class="dv-row dv-pane" data-pane="fmt" role="group" data-label="Paragraph · פסקה" hidden>
              <span class="dv-grp" role="group" aria-label="Alignment"><button type="button" data-al="l" aria-label="Align left" title="Align left (⌘⇧L)">${iconAlL}</button><button type="button" data-al="c" aria-label="Centre" title="Centre (⌘⇧E)">${iconAlC}</button><button type="button" data-al="r" aria-label="Align right" title="Align right (⌘⇧R)">${iconAlR}</button></span>
              <span class="dv-grp" role="group" aria-label="Lists"><button type="button" data-cmd="insertUnorderedList" aria-label="Bulleted list" title="Bulleted list (⌘⇧8)">${iconUl}</button><button type="button" data-cmd="insertOrderedList" aria-label="Numbered list" title="Numbered list (⌘⇧7)">${iconOl}</button><button type="button" data-ind="-1" aria-label="Less indent" title="Less indent (⌘[)">${iconOutd}</button><button type="button" data-ind="1" aria-label="More indent" title="More indent (⌘])">${iconInd}</button></span>
              <span class="dv-grp dv-tbl" role="group" aria-label="Table"><button type="button" data-tbl="new" aria-label="Insert a table" title="Insert a table (⌘⌥T)">${iconTable}<span class="dv-bl">Table</span></button><button type="button" data-tbl="row" class="dv-intbl" title="A row below (⌘⌥↓)">＋ Row</button><button type="button" data-tbl="col" class="dv-intbl" title="A column after (⌘⌥→)">＋ Column</button><button type="button" data-tbl="delrow" class="dv-intbl" title="Take this row out">− Row</button><button type="button" data-tbl="delcol" class="dv-intbl" title="Take this column out">− Column</button><button type="button" data-tbl="del" class="dv-intbl" title="Take the table out">Remove table</button></span>
              <label class="dv-act dv-file" title="Word (.docx), RTF, text or a web page — added at the end, with its bold, lists and tables (⌘⇧O)">${iconUpload}<span class="dv-bl">Upload a file</span><input type="file" accept=".docx,.rtf,.txt,.md,.html,.htm,text/plain,text/rtf,text/html,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden></label>
            </div>
            <div class="dv-row dv-pane dv-keys" data-pane="keys" role="group" data-label="Shortcuts · קיצורים" hidden>${scListHTML()}</div>
            <div class="dv-row dv-pane" data-pane="he" role="group" data-label="Hebrew · עברית" hidden>
              <span class="dv-grp dv-grp-act" role="group" aria-label="Hebrew"><button type="button" class="dv-act dv-tlit" title="Write transliterated words (Shabbos, Bereishis, Moshe…) in Hebrew (⌘⇧T)"><span class="dv-aleph">א</span> Transliterations</button><button type="button" class="dv-act dv-repl" title="Replace a word (typed or selected) — here only, or everywhere (⌘⇧F)">${iconReplace} Replace</button><button type="button" class="dv-act dv-dict" title="Your dictionary: the words you write in English letters and their Hebrew (⌘⇧D)">${iconBook} Dictionary</button><button type="button" class="dv-act dv-untl" title="Back to the English letters: one or all of the words written in Hebrew here">${iconRevert} English letters again</button></span>
            </div>
            </div>
          </div>
          <div class="dv-panel" hidden></div>
          <div id="dvText" class="dv-rich" contenteditable="true" dir="auto" role="textbox" aria-multiline="true" aria-label="The dvar Torah" data-ph="Paste the dvar Torah here — Hebrew, English or both. Bold, italics, lists and tables from Word, Google Docs, GoodNotes or a web page are kept. The pesukim and meforshim it quotes are found and linked by themselves.">${d ? d.html || plainToRich(d.text) : draft ? draft.html : ""}</div>
          <div class="dv-docend"><span class="dv-endmark" aria-hidden="true">סוף · End</span>
            <div class="dv-endbar"><span class="dv-saved" aria-live="polite"></span><span class="dv-status" aria-live="polite"></span><span class="dv-need" hidden>Saved — a title, a Rabbi or a parsha will make it easier to find.</span><span class="dv-tsp"></span><button type="button" class="dv-undoall" hidden title="Put it back as it was when you opened it">Undo all changes</button><button type="button" class="dv-save" disabled>Done</button></div></div>
          </div>
          <div class="dv-found"></div>
        </div>
      </div>`;
    const ed = $("#dvText"), saves = $$(".dv-save", app), box = $(".dv-found"), sef = $("#dvSefer"), panel = $(".dv-panel"), status = $(".dv-status"), tools = $(".dv-tools", app);
    sef.value = on.s || "";
    sef.addEventListener("change", () => { $(".dv-onnote").hidden = true; drawTags(); });
    // Rabbis and parshiot are tags: as many as it has; a parsha's tag can add its haftarah
    let bks = (on.bk || []).filter(nonTorah);
    const bkTags = () => { const l = bks.slice(); if (nonTorah(sef.value) && !l.includes(sef.value)) l.unshift(sef.value); return l; };
    let rabbis = d ? dvRabbisOf(d).slice() : [YOU], ptags = dvPtags(on).slice(), chags = (on.chag || []).slice(), mefs = (on.mef || []).slice(), ths = (on.th || []).filter((id) => themeOf(id)), sfs = dvSf({ on }).map((x) => Object.assign({}, x));
    const canSave = () => !!ed.textContent.trim();       // (always saved once there's text — the owner, 17 Dec 2026: "saving doesn't work sometimes")
    const tagsNone = () => !($("#dvTitle").value.trim() || rabbis.some((r) => r !== YOU) || ptags.length || sfs.length || sef.value || bks.length);
    const upd = () => { saves.forEach((b) => { b.disabled = false; }); $(".dv-need").hidden = !(ed.textContent.trim() && tagsNone()); };
    const drawTags = () => {
      $("#dvRabbis .tb-tags").innerHTML = rabbis.map((r, i) => (r === YOU
        ? `<span class="tag tag-you" data-ord="${i}" title="${esc(myName() ? `You — “${myName()}” in what you export` : "You — your name (Account) in what you export")}"><span class="rb-you">You</span><button type="button" data-rr="${i}" aria-label="Remove You">×</button></span>`
        : rbEd === i
        ? `<span class="tag tag-ed"><input type="text" class="rb-edin" value="${esc(r)}" dir="auto" aria-label="The Rabbi's name" enterkeyhint="done" autocomplete="off"></span>`
        : `<span class="tag" dir="auto" data-ord="${i}"><button type="button" class="rb-name" data-re="${i}" title="Change the name (here)">${esc(r)}</button><button type="button" data-rr="${i}" aria-label="Remove ${esc(r)}">×</button></span>`)).join("");
      $("#dvParshiot .tb-tags").innerHTML = ptags.map((t, i) => { const [le, lh] = ptagLabel(t), p = ptagP(t);
        return `<span class="tag${ptagH(t) ? " haft" : ""}" data-ord="${i}"><span>${esc(le.replace(/^Parashat /, ""))}</span> <span class="he">${esc(lh)}</span>${!ptagH(t) && !ptags.includes(p.id + ":h") ? `<button type="button" class="tag-h" data-ph="${p.id}">＋ Haftarah</button>` : ""}<button type="button" data-pr="${i}" aria-label="Remove">×</button></span>`; }).join("")
        + bkTags().map((sl) => `<span class="tag bk"><span>${esc(book(sl).en)}</span> <span class="he">${esc(book(sl).he)}</span><button type="button" data-bkr="${sl}" aria-label="Remove ${esc(book(sl).en)}">×</button></span>`).join("");
      $("#dvChag .tb-tags").innerHTML = chags.map((id, i) => { const x = chagOf(id); return x ? `<span class="tag" data-ord="${i}"><span>${esc(x[1])}</span> <span class="he">${esc(x[2])}</span><button type="button" data-cr="${i}" aria-label="Remove">×</button></span>` : ""; }).join("");
      $("#dvMef .tb-tags").innerHTML = mefs.map((id, i) => { const x = mefOf(id); return x ? `<span class="tag" data-ord="${i}"><span>${esc(x[1])}</span> <span class="he">${esc(x[2])}</span><button type="button" data-mr="${i}" aria-label="Remove">×</button></span>` : ""; }).join("");
      ths = ths.filter((id) => themeOf(id));
      for (const box of $$(".dv-tk", app)) {
        const k = box.dataset.kind;
        $(".tb-tags", box).innerHTML = ths.map((id, i) => (kindOf(id) === k ? `<span class="tag th${k === "topic" ? " tp" : ""}" dir="auto" data-ord="${i}">${esc(themeOf(id).name)}<button type="button" data-thr="${i}" aria-label="Remove">×</button></span>` : "")).join("");
        $("select", box).innerHTML = `<option value="">＋ ${TAGK[k][2]}</option>` + tagsSorted(k).filter((x) => !ths.includes(x.id)).map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("") + `<option value="__new">＋ ${TAGK[k][2]} ${k === "topic" ? "חדש" : "חדשה"}…</option>`;
      }
      $("#dvSf .tb-tags").innerHTML = sfs.map((x, i) => { const f = sfOf(x.id); return f ? `<span class="tag sf" data-ord="${i}" title="${esc(f.en)}${f.au ? ` — ${esc(f.au)}` : ""}"><span class="he">${esc(f.he)}</span>${f.g === "u" ? (sfAuEd === i ? `<input type="text" class="sf-auin" value="${esc(f.au || "")}" placeholder="המחבר · Author" dir="auto" aria-label="Who wrote ${esc(f.en)}" enterkeyhint="done" autocomplete="off">` : `<button type="button" class="sf-au${f.au ? " set" : ""}" data-sfau="${i}" title="Who wrote it">${f.au ? esc(f.au) : "＋ מחבר"}</button>`) : ""}${sfAtEd === i ? `<input type="text" class="sf-atin" value="${esc(x.at || "")}" placeholder="דף ב. / פרק ג" dir="auto" aria-label="Where in ${esc(f.en)}" enterkeyhint="done" autocomplete="off">` : `<button type="button" class="sf-at${x.at ? " set" : ""}" data-sfa="${i}" title="Where in it — a daf, a perek, a halacha">${x.at ? esc(x.at) : "＋ איפה"}</button>`}<button type="button" data-sfr="${i}" aria-label="Remove ${esc(f.en)}">×</button></span>` : ""; }).join("");
      const ai = $("#dvSf .sf-atin"); if (ai) { ai.focus(); ai.select(); }
      upd();
    };
    // (You — or your own name typed — is the Rabbi "You"; a new Rabbi goes before You, which is last unless moved)
    const addRabbi = (inp) => {
      let v = inp.value.replace(/[,،]+$/, "").replace(/\s+/g, " ").trim();
      if (isYou(v) || (myName() && v.toLowerCase() === myName().toLowerCase())) v = YOU;
      if (v && !rabbis.includes(v)) { const k = rabbis.indexOf(YOU); if (v !== YOU && k >= 0 && k === rabbis.length - 1) rabbis.splice(k, 0, v); else rabbis.push(v); }
      inp.value = ""; drawTags(); autoSoon();
    };
    const rin = $("#dvRabbis .rb-add");
    // (a Rabbi's name changed here — or, from ✎, in every dvar Torah)
    let rbEd = -1;
    const rbDone = (inp) => { const i = rbEd; rbEd = -1; let v = inp.value.replace(/\s+/g, " ").trim(); if (isYou(v)) v = YOU; if (i >= 0 && i < rabbis.length) { if (!v) rabbis.splice(i, 1); else if (rabbis.includes(v) && rabbis[i] !== v) rabbis.splice(i, 1); else rabbis[i] = v; } drawTags(); autoSoon(); };
    $("#dvRabbis").addEventListener("keydown", (e) => { if (!e.target.matches(".rb-edin")) return; if (e.key === "Enter") { e.preventDefault(); rbDone(e.target); } else if (e.key === "Escape") { rbEd = -1; drawTags(); } });
    $("#dvRabbis").addEventListener("focusout", (e) => { if (e.target.matches(".rb-edin")) setTimeout(() => { if (rbEd >= 0 && e.target.isConnected) rbDone(e.target); }, 0); });
    $(".rb-man", app).addEventListener("click", () => tagManager(null, { onRabbi: (from, to) => { const k = rabbis.indexOf(from); if (k >= 0) { if (!to || rabbis.includes(to)) rabbis.splice(k, 1); else rabbis[k] = to; } if (to && !rabbis.includes(to) && k >= 0) rabbis.splice(k, 0, to); drawTags(); autoSoon(); } }));
    rin.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addRabbi(rin); } });
    rin.addEventListener("change", () => addRabbi(rin));
    $("#dvRabbis").addEventListener("click", (e) => {
      const nb = e.target.closest("[data-re]"); if (nb) { rbEd = +nb.dataset.re; drawTags(); const inp = $("#dvRabbis .rb-edin"); if (inp) { inp.focus(); inp.select(); } return; }
      const b = e.target.closest("[data-rr]"); if (b) { rabbis.splice(+b.dataset.rr, 1); drawTags(); } else if (e.target === e.currentTarget) rin.focus();
    });
    // (each row of tags in the order you drag them into)
    const reordered = () => { drawTags(); autoSoon(); };
    tagDrag($("#dvRabbis .tb-tags"), (o) => { rabbis = reorderIn(rabbis, o); reordered(); });
    tagDrag($("#dvParshiot .tb-tags"), (o) => { ptags = reorderIn(ptags, o); reordered(); });
    tagDrag($("#dvChag .tb-tags"), (o) => { chags = reorderIn(chags, o); reordered(); });
    tagDrag($("#dvMef .tb-tags"), (o) => { mefs = reorderIn(mefs, o); reordered(); });
    $$(".dv-tk .tb-tags", app).forEach((row) => tagDrag(row, (o) => { ths = reorderIn(ths, o); reordered(); }));
    tagDrag($("#dvSf .tb-tags"), (o) => { sfs = reorderIn(sfs, o); reordered(); });
    const addPtag = (t) => { if (!t || ptags.includes(t)) return; ptags.push(t); if (!sef.value) sef.value = ptagP(t).range[0]; $(".dv-onnote").hidden = true; drawTags(); };
    const addBk = (sl) => { if (!nonTorah(sl)) return; if (!bks.includes(sl)) bks.push(sl); if (!sef.value) sef.value = sl; $(".dv-onnote").hidden = true; drawTags(); };
    $("#dvParshiot select").addEventListener("change", (e) => { const v = e.target.value; if (v.startsWith("bk:")) addBk(v.slice(3)); else addPtag(v); e.target.value = ""; });
    $("#dvParshiot").addEventListener("click", (e) => {
      const h = e.target.closest("[data-ph]"); if (h) { addPtag(h.dataset.ph + ":h"); return; }
      const k = e.target.closest("[data-bkr]");
      if (k) { const sl = k.dataset.bkr; bks = bks.filter((x) => x !== sl); if (sef.value === sl) { sef.value = ""; perekEl.value = ""; pasukEl.value = ""; } drawTags(); autoSoon(); return; }
      const r = e.target.closest("[data-pr]"); if (r) { ptags.splice(+r.dataset.pr, 1); drawTags(); }
    });
    $("#dvChag select").addEventListener("change", (e) => { const v = e.target.value; if (v && !chags.includes(v)) chags.push(v); e.target.value = ""; drawTags(); });
    $("#dvChag").addEventListener("click", (e) => { const r = e.target.closest("[data-cr]"); if (r) { chags.splice(+r.dataset.cr, 1); drawTags(); } });
    $("#dvMef select").addEventListener("change", (e) => { const v = e.target.value; if (v && !mefs.includes(v)) mefs.push(v); e.target.value = ""; drawTags(); });
    $("#dvMef").addEventListener("click", (e) => { const r = e.target.closest("[data-mr]"); if (r) { mefs.splice(+r.dataset.mr, 1); drawTags(); } });
    // themes: pick one, or "＋ נושא חדש…" to name a new one; ✎ to rename or delete them
    const thMan = $(".dv-thman");
    for (const box of $$(".dv-tk", app)) {
      const k = box.dataset.kind, sel = $("select", box), nw = $(".dv-thnew", box);
      sel.addEventListener("change", () => { const v = sel.value; sel.value = ""; if (v === "__new") { nw.hidden = false; nw.focus(); return; } if (v && !ths.includes(v)) ths.push(v); drawTags(); });
      const addNew = () => { const x = themeFor(nw.value, k); nw.value = ""; nw.hidden = true; if (x && !ths.includes(x.id)) { ths.push(x.id); toast(`${TAGK[k][0]} “${x.name}”`); } drawTags(); if (!thMan.hidden) drawMan(); };
      nw.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addNew(); } else if (e.key === "Escape") { nw.value = ""; nw.hidden = true; } });
      nw.addEventListener("blur", () => { if (nw.value.trim()) addNew(); else nw.hidden = true; });
      box.addEventListener("click", (e) => { const r = e.target.closest("[data-thr]"); if (r) { ths.splice(+r.dataset.thr, 1); drawTags(); } });
    }
    const drawMan = () => {
      thMan.innerHTML = `<div class="dv-thm-h">Your topics and methods <span class="he">הנושאים והדרכים שלך</span><span class="dv-thm-n">rename in place · ⇄ makes a topic a method, or a method a topic · ✕ deletes it from every dvar Torah</span></div>` + (themes.length ? themesSorted().sort((a, b) => (isTopic(b) ? 1 : 0) - (isTopic(a) ? 1 : 0)).map((x) => `<div class="dv-thm-r" data-id="${x.id}"><input type="text" value="${esc(x.name)}" dir="auto" aria-label="Rename ${esc(x.name)}"><button type="button" class="dv-thm-k${isTopic(x) ? " tp" : ""}" title="${isTopic(x) ? "A topic — tap to make it a method" : "A method — tap to make it a topic"}">${isTopic(x) ? "Topic · נושא" : "Method · דרך"}</button><small>${divrei.filter((y) => dvThemes(y).includes(x.id)).length}</small><button type="button" class="dv-thm-del" aria-label="Delete ${esc(x.name)}">✕</button></div>`).join("") : `<p class="dv-note">None yet — “＋ נושא חדש…” or “＋ דרך חדשה…” makes one.</p>`);
    };
    $$(".dv-thman-b", app).forEach((b) => b.addEventListener("click", () => { thMan.hidden = !thMan.hidden; if (!thMan.hidden) drawMan(); }));
    thMan.addEventListener("change", (e) => {
      const r = e.target.closest(".dv-thm-r"); if (!r) return;
      const x = themeOf(r.dataset.id), v = e.target.value.replace(/\s+/g, " ").trim(); if (!x || !v) { drawMan(); return; }
      const same = themes.find((y) => y !== x && y.name.toLowerCase() === v.toLowerCase() && isTopic(y) === isTopic(x));
      if (same) {                                              // (renamed to one you have: the two become one)
        for (const y of divrei) if (y.on && y.on.th && y.on.th.includes(x.id)) y.on.th = [...new Set(y.on.th.map((id) => (id === x.id ? same.id : id)))];
        ths = [...new Set(ths.map((id) => (id === x.id ? same.id : id)))]; themes = themes.filter((y) => y !== x); saveDivrei();
      } else { x.name = v; x.u = Date.now(); }
      saveThemes(); drawMan(); drawTags();
    });
    thMan.addEventListener("click", (e) => {
      const kb = e.target.closest(".dv-thm-k");
      if (kb) { const x = themeOf(kb.closest(".dv-thm-r").dataset.id); if (x) { if (isTopic(x)) delete x.k; else x.k = "topic"; x.u = Date.now(); saveThemes(); drawMan(); drawTags(); } return; }
      const b = e.target.closest(".dv-thm-del"); if (!b || !confirmInline(b, "Delete?")) return;
      const id = b.closest(".dv-thm-r").dataset.id;
      themes = themes.filter((x) => x.id !== id);
      for (const y of divrei) if (y.on && y.on.th && y.on.th.includes(id)) y.on.th = y.on.th.filter((t) => t !== id);
      ths = ths.filter((t) => t !== id); saveThemes(); saveDivrei(); drawMan(); drawTags();
    });
    /* sefarim beyond Tanach (the owner, 13 Dec 2026: "allow making divrei Torah on sefarim with dropdowns to search and
       tags"): type and the dropdown below lists the sefarim that fit — Hebrew or English, either spelling; a name and
       then where in it ("ברכות ב.", "Avot 1:2") gives the place too; one not in the list is added as yours. Each is a
       tag; ＋ איפה on it says where in the sefer. */
    let sfAtEd = -1, sfAct = 0, sfRes = [], sfAuEd = -1;
    const sfIn = $("#dvSf .sf-in"), sfList = $("#dvSfList");
    const sfClose = () => { sfList.hidden = true; sfIn.setAttribute("aria-expanded", "false"); };
    const drawSfList = () => {
      const q = sfIn.value.replace(/\s+/g, " ").trim();
      sfRes = sfSearch(q, q ? 40 : 400).filter((r) => !sfs.some((x) => x.id === r.f.id && (x.at || "") === (r.at || "")));
      const exact = sfRes.some((r) => r.best >= 4);
      if (q && !exact) sfRes.push({ f: null, at: "", q });
      sfAct = Math.min(sfAct, Math.max(0, sfRes.length - 1));
      const opt = (r, i) => r.f ? `<button type="button" role="option" class="sf-opt${i === sfAct ? " act" : ""}" data-i="${i}" aria-selected="${i === sfAct}"><span class="he">${esc(r.f.he)}</span>${r.at ? ` <b class="sf-oat">${esc(r.at)}</b>` : ""}<span class="en">${esc(r.f.en)}</span></button>`
        : `<button type="button" role="option" class="sf-opt sf-new${i === sfAct ? " act" : ""}" data-i="${i}">＋ Add “${esc(r.q)}” as a sefer <span class="he">ספר חדש</span></button>`;
      let h = "";
      if (q) h = sfRes.map(opt).join("");
      else for (const [g, en, he] of SF_GROUPS) { const l = sfRes.map((r, i) => [r, i]).filter(([r]) => r.f && r.f.g === g); if (l.length) h += `<div class="sf-g"><span class="he">${esc(he)}</span> ${esc(en)}</div>` + l.map(([r, i]) => opt(r, i)).join(""); }
      sfList.innerHTML = h || `<p class="dv-note">Nothing matches.</p>`;
      sfList.hidden = false; sfIn.setAttribute("aria-expanded", "true");
      const a = $(".sf-opt.act", sfList); if (a && q) a.scrollIntoView({ block: "nearest" });
    };
    const sfPick = (i) => {
      const r = sfRes[i]; if (!r) return;
      const id = r.f ? r.f.id : sfFor(r.q); if (!id) return;
      if (!sfs.some((x) => x.id === id && (x.at || "") === (r.at || ""))) sfs.push(r.at ? { id, at: r.at } : { id });
      if (!r.f) toast(`“${r.q}” added to your sefarim`);
      sfIn.value = ""; sfAct = 0; sfClose(); drawTags();
    };
    sfIn.addEventListener("input", () => { sfAct = 0; drawSfList(); });
    sfIn.addEventListener("focus", drawSfList);
    sfIn.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== sfIn) sfClose(); }, 150));
    sfIn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (sfList.hidden) drawSfList(); sfAct = (sfAct + (e.key === "ArrowDown" ? 1 : -1) + sfRes.length) % Math.max(1, sfRes.length); drawSfList(); }
      else if (e.key === "Enter") { e.preventDefault(); if (sfIn.value.trim()) sfPick(sfAct); }
      else if (e.key === "Escape") { sfClose(); }
    });
    sfList.addEventListener("pointerdown", (e) => e.preventDefault());       // (the box keeps the focus: the keyboard stays up)
    sfList.addEventListener("mousedown", (e) => e.preventDefault());
    sfList.addEventListener("click", (e) => { const o = e.target.closest(".sf-opt"); if (o) sfPick(+o.dataset.i); });
    $("#dvSf").addEventListener("click", (e) => {
      const r = e.target.closest("[data-sfr]"); if (r) { sfs.splice(+r.dataset.sfr, 1); sfAtEd = -1; drawTags(); return; }
      const a = e.target.closest("[data-sfa]"); if (a) { sfAtEd = +a.dataset.sfa; drawTags(); return; }
      const au = e.target.closest("[data-sfau]"); if (au) { sfAuEd = +au.dataset.sfau; drawTags(); const inp = $("#dvSf .sf-auin"); if (inp) { inp.focus(); inp.select(); } return; }
      if (e.target === e.currentTarget) sfIn.focus();
    });
    const sfAtDone = (inp) => { const i = sfAtEd; if (i < 0 || !sfs[i]) return; const v = inp.value.replace(/\s+/g, " ").trim(); if (v) sfs[i].at = v; else delete sfs[i].at; sfAtEd = -1; drawTags(); };
    const sfAuDone = (inp) => { const i = sfAuEd; sfAuEd = -1; const x = sfs[i], u = x && mySf.find((y) => y.id === x.id); if (u) { const v = inp.value.replace(/\s+/g, " ").trim(); if (v) u.au = v; else delete u.au; u.u = Date.now(); saveMySf(); } drawTags(); autoSoon(); };
    $("#dvSf").addEventListener("keydown", (e) => { if (!e.target.matches(".sf-auin")) return; if (e.key === "Enter") { e.preventDefault(); sfAuDone(e.target); } else if (e.key === "Escape") { sfAuEd = -1; drawTags(); } });
    $("#dvSf").addEventListener("focusout", (e) => { if (e.target.matches(".sf-auin")) setTimeout(() => { if (sfAuEd >= 0 && e.target.isConnected) sfAuDone(e.target); }, 0); });
    $("#dvSf").addEventListener("keydown", (e) => { if (!e.target.matches(".sf-atin")) return; if (e.key === "Enter") { e.preventDefault(); sfAtDone(e.target); } else if (e.key === "Escape") { sfAtEd = -1; drawTags(); } });
    $("#dvSf").addEventListener("focusout", (e) => { if (e.target.matches(".sf-atin")) setTimeout(() => { if (sfAtEd >= 0 && e.target.isConnected) sfAtDone(e.target); }, 0); });
    $("#dvTitle").addEventListener("input", upd);
    // (the title wraps onto more lines rather than run out of its box — one line of text all the same: Enter goes on)
    { const t = $("#dvTitle"), fit = () => { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; };
      t.addEventListener("input", () => { if (/[\r\n]/.test(t.value)) t.value = t.value.replace(/[\r\n]+/g, " "); fit(); });
      t.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); ed.focus(); } });
      requestAnimationFrame(fit); if (window.ResizeObserver) new ResizeObserver(() => { if (t.isConnected) fit(); }).observe(t.parentElement); }
    drawTags();
    // the text as the finder sees it (the editor's own DOM), its sources and mentions in the same offsets
    let live = richText(ed), src = [], mentions = [], qspans = (d && d.qs || []).map((x) => Object.assign({ q: (d.text || "").slice(x.a, x.b) }, x)), rejected = new Set(d && d.rej || []), busy = 0, dirty = false, timer = 0;
    if (d) src = remapSrc(d.text || "", live.text, d.src || []).map((x) => Object.assign(x, { q: live.text.slice(x.a, x.b) }));
    const paint = () => {
      if (!window.CSS || !CSS.highlights || typeof Highlight === "undefined") return;
      const rs = (list) => list.map((x) => rangeAt(ed, live.nodes, x.a, x.b)).filter(Boolean);
      CSS.highlights.set("dvsrc", new Highlight(...rs(src.filter((x) => !x.m))));
      CSS.highlights.set("dvman", new Highlight(...rs(src.filter((x) => x.m))));
      CSS.highlights.set("dvmention", new Highlight(...rs(mentions)));
      // the words that will show red and bold by themselves: a pasuk's or a meforash's words (not a bracket's reference)
      const HE = /[\u05d0-\u05ea]/;
      const auto = qspans.concat(src.filter((x) => !x.ref && (x.quote || x.m))).filter((x) => HE.test(live.text.slice(x.a, x.b)));
      CSS.highlights.set("dvautoq", new Highlight(...rs(auto)));
    };
    const showFound = () => {
      const t = live.text;
      const rows = src.map((x, n) => { const [le, lh] = srcLabel(x); const q = t.slice(x.a, x.b);
        return `<div class="dt-srow${x.m ? " man" : ""}"><span class="dv-q" dir="auto">“${esc(q.slice(0, 70))}${q.length > 70 ? "…" : ""}”</span> → <span class="en">${esc(le)}</span> <span class="he">${esc(lh)}</span>${x.m ? ` <span class="dv-tag">linked by you</span>` : ""}
          <button type="button" class="dv-rm" data-n="${n}" aria-label="Remove this link">✕</button></div>`; }).join("");
      const ment = mentions.map((x, n) => `<div class="dt-srow ment"><span class="dv-q" dir="auto">“${esc(x.q)}”</span> <span class="dv-tag">${x.kind === "c" ? esc(commMeta(x.cid).en) + " — which comment?" : "which pasuk?"}</span>
          <button type="button" class="dv-linkm" data-n="${n}">Link…</button></div>`).join("");
      const nS = new Set(src.map(srcKey)).size;
      const html = src.length || mentions.length ? `<div class="dv-srcs">
          <div class="dv-srch"><span class="dv-srct">Sources <span class="he">מקורות</span></span>${nS ? `<span class="dv-pill">${nS} linked</span>` : ""}${mentions.length ? `<span class="dv-pill red">${mentions.length} to link</span>` : ""}</div>
          ${src.length ? `<p class="dv-note">Found as you paste or type — remove any that isn't right, or select words and link them yourself.</p><div class="dv-srows">${rows}</div>` : ""}
          ${mentions.length ? `<div class="dv-srch2">Not linked yet <span class="he">טרם קושרו</span></div><p class="dv-note">These name a source without quoting it — tap the word in the text (marked red), or Link… here.</p><div class="dv-srows">${ment}</div>` : ""}
        </div>` : "";
      if (box.dataset.html !== html) {
        const h0 = box.offsetHeight; box.innerHTML = html; box.dataset.html = html;
        box.style.minHeight = Math.max(h0, parseFloat(box.style.minHeight) || 0) + "px";
      }
      paint();
    };
    const detect = async () => {
      const my = ++busy; live = richText(ed);
      if (!live.text.trim()) { src = []; mentions = []; status.textContent = ""; showFound(); return; }
      status.textContent = "Finding the sources…";
      const keep = relocate(src.filter((x) => x.m), live.text);
      let r; try { r = await findSources(live.text, { keep, rejected, s: sef.value || null, ps: ptags }); } catch (e) { r = { src: keep, mentions: [] }; }
      if (my !== busy) return;
      live = richText(ed); src = relocate(r.src, live.text); mentions = r.mentions.filter((x) => live.text.slice(x.a, x.b) === x.q); qspans = relocate(r.quotes || [], live.text);
      dirty = false; status.textContent = src.length ? `${new Set(src.map(srcKey)).size} source${new Set(src.map(srcKey)).size === 1 ? "" : "s"} linked` + (mentions.length ? ` · ${mentions.length} to link` : "") : mentions.length ? `${mentions.length} to link` : "No sources found yet";
      showFound();
      if (!sef.value && !ptags.length && !chags.length && !ths.length) {
        const g = guessOn(src);
        if (g.s && !bks.length) { sef.value = g.s; ptags = (g.ps || []).slice(); $("#dvPerek").value = g.c || ""; $(".dv-onnote").hidden = false; drawTags(); }
      }
    };
    /* after a change: the sources' places, directions and marks put right (at once when the page made the change; a
       moment after the last key while you type — the owner, 13 Dec 2026: "the edit page is very laggy"), sources looked
       for again after a pause, a step for undo, and saved (autoSoon) */
    let lightT = 0;
    const settle = () => {
      clearTimeout(lightT); lightT = 0; if (!ed.isConnected) return;
      fixIsoDirs(ed); upd();
      live = richText(ed); src = relocate(src, live.text); mentions = relocate(mentions, live.text); qspans = relocate(qspans, live.text); paint();
    };
    const fresh = () => { if (lightT) settle(); else live = richText(ed); };
    const changed = () => { dirty = true; clearTimeout(timer); timer = setTimeout(detect, 1400); settle(); commitSoon(); autoSoon(); };
    const typed = () => { dirty = true; clearTimeout(timer); timer = setTimeout(detect, 1400); clearTimeout(lightT); lightT = setTimeout(settle, 160); commitSoon(); autoSoon(); };
    /* back and forward (undo / redo): the editor keeps its own history — the browser's can't follow the changes the page
       makes itself (transliterations, a file, lines split) — a step per pause in typing, per button, per paste */
    let hist = [], fut = [], curSnap = null, histT = 0, lastRange = null, toolAt = 0;
    const caretAt = () => {
      const sl = getSelection(); if (!sl.rangeCount || !ed.contains(sl.anchorNode)) return null;
      const r = sl.getRangeAt(0), L = richText(ed), a = offsetOf(ed, L.nodes, r.startContainer, r.startOffset), b = offsetOf(ed, L.nodes, r.endContainer, r.endOffset);
      return a == null ? null : [a, b == null ? a : b];
    };
    const snapNow = () => ({ html: ed.innerHTML, src: src.slice(), mentions: mentions.slice(), qspans: qspans.slice(), caret: caretAt() });
    const histBtns = () => { if (!ed.isConnected) return; $(".dv-undo", app).disabled = !hist.length && !(curSnap && curSnap.html !== ed.innerHTML); $(".dv-redo", app).disabled = !fut.length; };
    const commit = () => {
      clearTimeout(histT); if (lightT) settle();
      if (!curSnap) { curSnap = snapNow(); histBtns(); return; }
      if (curSnap.html === ed.innerHTML) { curSnap.caret = caretAt() || curSnap.caret; return; }
      hist.push(curSnap); if (hist.length > 300) hist.shift(); fut = []; curSnap = snapNow(); histBtns();
    };
    function commitSoon() { clearTimeout(histT); histT = setTimeout(commit, 600); const u = $(".dv-undo", app); if (u && curSnap) u.disabled = false; }
    const restore = (sn) => {
      ed.innerHTML = sn.html; src = sn.src.slice(); mentions = sn.mentions.slice(); qspans = sn.qspans.slice(); fixIsoDirs(ed); live = richText(ed);
      if (sn.caret) { const r = rangeAt(ed, live.nodes, sn.caret[0], sn.caret[1]); if (r) { ed.focus(); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); } }
      dirty = true; upd(); clearTimeout(timer); timer = setTimeout(detect, 1400); showFound(); histBtns(); autoSoon();
    };
    const undo = () => { commit(); if (!hist.length) return; fut.push(curSnap); curSnap = hist.pop(); restore(curSnap); };
    const redo = () => { commit(); if (!fut.length) return; hist.push(curSnap); curSnap = fut.pop(); restore(curSnap); };
    /* a shortcut for every tool (the owner, 16 Dec 2026: "add shortcuts for all editing options"; each one is in its
       button's tooltip). ⌘ is Ctrl away from Apple keyboards; the keys are read by place (e.code), since ⌥ changes letters */
    const press = (sel) => { const b = $(sel, app); if (b && !b.disabled) b.click(); return true; };
    // what each shortcut does here (the keys themselves are in SC, top of the file)
    const ACT = {
      bold: () => press('[data-cmd="bold"]'), italic: () => press('[data-cmd="italic"]'), underline: () => press('[data-cmd="underline"]'),
      subh: () => press(".dv-subh"), quote: () => press('[data-q="sel"]'),
      "al-l": () => press('[data-al="l"]'), "al-c": () => press('[data-al="c"]'), "al-r": () => press('[data-al="r"]'),
      ul: () => press('[data-cmd="insertUnorderedList"]'), ol: () => press('[data-cmd="insertOrderedList"]'),
      ind: () => press('[data-ind="1"]'), outd: () => press('[data-ind="-1"]'),
      para: () => showTab(DV_TAB === "fmt" ? null : "fmt"), hebrew: () => showTab(DV_TAB === "he" ? null : "he"), keys: () => showTab(DV_TAB === "keys" ? null : "keys"),
      table: () => press('[data-tbl="new"]'), row: () => { if (!cellHere()) { toast("Put the cursor in a table first"); return; } press('[data-tbl="row"]'); }, col: () => { if (!cellHere()) { toast("Put the cursor in a table first"); return; } press('[data-tbl="col"]'); },
      link: () => { if ($(".dv-linksel", app).disabled) { toast("Select the words to link first"); return; } press(".dv-linksel"); }, unlink: () => unlinkSel(),
      openlink: () => { const x = linkHere(); if (x) openSrc(x); }, chlink: () => { const x = linkHere(); if (!x) return; if (document.activeElement === ed) ed.blur(); openPicker(x.a, x.b, x.k === "c" ? { k: "c", cid: x.cid, s: x.s, c: x.c, v: x.v } : x.k === "p" ? { s: x.s, c: x.c, v: x.v } : { k: x.k }); },
      tlit: () => press(".dv-tlit"), untl: () => press(".dv-untl"), dict: () => press(".dv-dict"), repl: () => press(".dv-repl"),
      file: () => { const i = $(".dv-file input", app); if (i) i.click(); },
      find: () => dvFind.open(), undo: () => undo(), redo: () => redo(), save: () => press(".dv-save-top"),
      undoall: () => { const b = $(".dv-undoall", app); if (!b || b.hidden || b.disabled) { toast("Nothing changed since you opened it"); return; } b.click(); if (b.dataset.armed) toast("Revert everything? Press again"); },
      split: () => scSplit(), search: () => $("#searchBtn").click(),
    };
    const KEYS = Object.fromEntries(SC.filter((x) => ACT[x[0]]).map(([id, k]) => [k, ACT[id]]));
    KEYS["M:KeyY"] = ACT.redo;                          // (redo, the other usual way)
    KEYS["MA:KeyF"] = ACT.repl;                         // (find and replace, the usual way on an Apple computer)
    scTitles(app);
    ed.addEventListener("keydown", (e) => {
      // (Tab in a table: the next cell — a new row after the last; ⇧Tab the one before)
      if (e.key === "Tab" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const td = cellHere(); if (!td) return;
        e.preventDefault();
        const cells = [...td.closest("table").querySelectorAll("td, th")], i = cells.indexOf(td);
        if (e.shiftKey) { if (i > 0) putIn(cells[i - 1]); }
        else if (i < cells.length - 1) putIn(cells[i + 1]);
        else { commit(); tableDo("row"); putIn(td.parentElement.nextElementSibling.firstElementChild); changed(); commit(); }
        return;
      }
      // (Enter at the end of a subheading: ordinary text on the next line)
      if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        const sl = getSelection(), b = sl.rangeCount && sl.isCollapsed ? blockOf(sl.anchorNode) : null;
        if (b && /^H[1-6]$/.test(b.tagName)) {
          const r = document.createRange(); r.selectNodeContents(b); r.setStart(sl.anchorNode, sl.anchorOffset);
          if (!r.toString().trim()) { e.preventDefault(); commit(); titleCase(b); const p2 = document.createElement("p"); p2.setAttribute("dir", "auto"); p2.innerHTML = "<br>"; b.after(p2); putIn(p2); changed(); commit(); caretSoon(true); return; }
        }
      }
    });
    const ANYWHERE = new Set(["save", "find", "keys", "para", "hebrew", "tlit", "untl", "dict", "repl", "file", "split", "search", "undoall"]);
    app.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      const k = keyOf(e); if (!/^[MA]/.test(k)) return;
      const f = KEYS[k]; if (!f) return;
      const inText = ed.contains(e.target) || e.target === ed, id = (SC.find((x) => x[1] === k) || [])[0];
      if (!inText && !ANYWHERE.has(id) && k !== "MA:KeyF") return;
      if ((id === "row" || id === "col") && !cellHere()) return;      // (out of a table ⌥↓ ⌥→ move the cursor as always)
      e.preventDefault(); e.stopPropagation(); SC_LAST = Date.now(); f();
    });
    ed.addEventListener("beforeinput", (e) => {
      if (e.inputType === "historyUndo") { e.preventDefault(); undo(); } else if (e.inputType === "historyRedo") { e.preventDefault(); redo(); }
    });
    /* the cursor (the owner, 13 Dec 2026, twice: "there's no cursor when typing (vertical line)"): the iPad shows none
       in this editor, so the editor draws its own — a line where the text cursor is, blinking, solid while you type — and
       the browser's is made clear (CSS), so there is only ever one, the same everywhere */
    const caretEl = document.createElement("div"); caretEl.className = "dv-caret"; caretEl.hidden = true; caretEl.setAttribute("aria-hidden", "true");
    $(".dvar-edit", app).append(caretEl);
    let caretRaf = 0;
    const caretBox = (r) => {
      const rs = r.getClientRects(); if (rs.length) { const x = rs[rs.length - 1]; if (x.height) return { x: x.left, y: x.top, h: x.height }; }
      const n = r.startContainer, o = r.startOffset;
      // (in text: the edge of the letter after it, or of the one before — the side that letter's way of writing puts it)
      if (n.nodeType === 3 && n.data.length) {
        const fwd = o < n.data.length, rr = document.createRange();
        let k = fwd ? o : o - 1;
        while (k > 0 && k < n.data.length - 1 && /[\u2066-\u2069\u200e\u200f]/.test(n.data[k])) k += fwd ? 1 : -1;
        rr.setStart(n, k); rr.setEnd(n, k + 1);
        const q = rr.getClientRects(), x = q.length ? q[fwd ? 0 : q.length - 1] : null;
        if (x && x.height) {
          const ch = n.data[k], rtl = /[\u0590-\u05FF\uFB1D-\uFB4F]/.test(ch) || (!/[A-Za-z0-9]/.test(ch) && getComputedStyle(n.parentElement).direction === "rtl");
          return { x: fwd !== rtl ? x.left : x.right, y: x.top, h: x.height };
        }
      }
      // (beside an element — a quote, a link: its edge)
      const el = n.nodeType === 1 ? n.childNodes[o] || n.childNodes[o - 1] : null;
      if (el && el.nodeType === 1 && el.nodeName !== "BR") {
        const b = el.getBoundingClientRect();
        if (b.height) { const before = el === n.childNodes[o], rtl = getComputedStyle(el).direction === "rtl"; return { x: before !== rtl ? b.left : b.right, y: b.top, h: b.height }; }
      }
      // (an empty line: where its text would start)
      const blk = (n.nodeType === 1 ? n : n.parentElement).closest("p, li, h1, h2, h3, h4, blockquote, div, td, th") || ed;
      const cs = getComputedStyle(blk), bb = blk.getBoundingClientRect(), fs = parseFloat(cs.fontSize) || 16, lh = parseFloat(cs.lineHeight) || fs * 1.5, rtl = cs.direction === "rtl";
      return { x: rtl ? bb.right - (parseFloat(cs.paddingRight) || 0) : bb.left + (parseFloat(cs.paddingLeft) || 0), y: bb.top + (parseFloat(cs.paddingTop) || 0) + Math.max(0, (lh - fs * 1.25) / 2), h: fs * 1.25 };
    };
    const placeCaret = () => {
      caretRaf = 0;
      if (!caretEl.isConnected) return;
      const sl = getSelection();
      if (document.activeElement !== ed || !sl.rangeCount || !sl.isCollapsed || !ed.contains(sl.anchorNode)) { caretEl.hidden = true; return; }
      let c = null; try { c = caretBox(sl.getRangeAt(0)); } catch {}
      if (!c) { caretEl.hidden = true; return; }
      const box = caretEl.parentElement.getBoundingClientRect();
      caretEl.style.transform = `translate(${Math.round((c.x - box.left - 1) * 2) / 2}px, ${Math.round(c.y - box.top)}px)`;
      caretEl.style.height = `${Math.max(12, Math.round(c.h))}px`;
      caretEl.hidden = false;
    };
    let blinkB = false;
    const caretSoon = (typing) => {
      if (typing) { blinkB = !blinkB; caretEl.classList.toggle("blink", !blinkB); caretEl.classList.toggle("blink2", blinkB); }
      if (!caretRaf) caretRaf = requestAnimationFrame(placeCaret);
    };
    ed.addEventListener("input", () => caretSoon(true));
    ed.addEventListener("keydown", () => caretSoon(true));
    ed.addEventListener("focus", () => caretSoon(true));
    ed.addEventListener("blur", () => { caretEl.hidden = true; });
    window.addEventListener("resize", function caretFit() { if (!caretEl.isConnected) { window.removeEventListener("resize", caretFit); return; } caretSoon(); });
    document.addEventListener("selectionchange", function keepRange() {
      if (!document.body.contains(ed)) { document.removeEventListener("selectionchange", keepRange); return; }
      caretSoon(true);
      const sl = getSelection(); if (!sl.rangeCount || !ed.contains(sl.anchorNode)) return;
      if (sl.isCollapsed && Date.now() - toolAt < 700 && lastRange && !lastRange.collapsed) return;   // (a tap on the toolbar took the selection away: the words stay chosen)
      lastRange = sl.getRangeAt(0).cloneRange();
    });
    const backToSel = () => {
      const sl = getSelection();
      const lost = !(sl.rangeCount && ed.contains(sl.anchorNode)) || (sl.isCollapsed && lastRange && !lastRange.collapsed && Date.now() - toolAt < 1500);
      if (lost && lastRange && ed.contains(lastRange.startContainer)) { ed.focus(); sl.removeAllRanges(); sl.addRange(lastRange); }
      else ed.focus();
    };
    /* the lines the cursor or the selection is in (the owner, 13 Dec 2026: "add word alignment (left to right, right to
       left or centre), add subheading option which puts things in bold and a bit larger than the rest of the text"):
       the innermost blocks it touches; words typed straight into the editor are made a paragraph first */
    const LEAF = "p, h1, h2, h3, h4, h5, h6, li, blockquote, div";
    const selBlocks = () => {
      const sl = getSelection();
      const r = sl.rangeCount && ed.contains(sl.anchorNode) ? sl.getRangeAt(0) : lastRange && ed.contains(lastRange.startContainer) ? lastRange : null;
      if (!r) return [];
      const loose = [...ed.childNodes].some((n) => (n.nodeType === 3 && n.data.trim()) || (n.nodeType === 1 && !n.matches(LEAF + ", ul, ol, table, br")));
      if (loose) {                                     // (a run of words and line breaks between blocks: a paragraph of its own)
        const was = caretAt(); let run = [];
        const wrapRun = () => { if (run.some((n) => n.textContent.trim())) { const p = document.createElement("p"); p.setAttribute("dir", "auto"); run[0].before(p); p.append(...run); } run = []; };
        for (const n of [...ed.childNodes]) { if (n.nodeType === 1 && n.matches(LEAF + ", ul, ol, table")) wrapRun(); else run.push(n); }
        wrapRun();
        if (was) reselect(ed, was[0], was[1]);
      }
      const r2 = sl.rangeCount && ed.contains(sl.anchorNode) ? sl.getRangeAt(0) : r;
      return [...ed.querySelectorAll(LEAF)].filter((el) => !el.querySelector(LEAF) && r2.intersectsNode(el));
    };
    const blockOf = (n) => { const el = n && (n.nodeType === 1 ? n : n.parentElement); const b = el && el.closest(LEAF); return b && ed.contains(b) && b !== ed ? b : null; };
    /* a subheading where the cursor is — also on an empty line, so what you type next is the subheading (the owner,
       16 Dec 2026: "when you select subheading you should be able to type and immediately it be in that format") */
    const newBlockHere = (tag) => {
      const sl = getSelection(); if (!sl.rangeCount || !ed.contains(sl.anchorNode)) return null;
      const r = sl.getRangeAt(0); r.collapse(true);
      const el = document.createElement(tag); el.setAttribute("dir", "auto"); el.innerHTML = "<br>";
      let n = r.startContainer;
      if (n === ed) { const ref = ed.childNodes[r.startOffset] || null; if (ref && ref.nodeName === "BR") ref.replaceWith(el); else ed.insertBefore(el, ref); }
      else {
        const b = blockOf(n);
        if (b && !b.textContent.trim()) b.replaceWith(el);
        else { while (n.parentNode && n.parentNode !== ed) n = n.parentNode; if (n.nextSibling && n.nextSibling.nodeName === "BR") n.nextSibling.replaceWith(el); else n.after(el); }
      }
      const r2 = document.createRange(); r2.setStart(el, 0); r2.collapse(true); sl.removeAllRanges(); sl.addRange(r2);
      return el;
    };
    const emptyHere = () => { const sl = getSelection(); if (!sl.rangeCount || !sl.isCollapsed || !ed.contains(sl.anchorNode)) return false; const b = blockOf(sl.anchorNode); return !b ? !(sl.anchorNode.nodeType === 3 && sl.anchorNode.data.trim()) : !b.textContent.trim(); };
    const toggleSub = () => {
      if (emptyHere()) {
        const b = blockOf(getSelection().anchorNode);
        if (b && /^H[1-6]$/.test(b.tagName)) { newBlockHere("p"); return true; }
        return !!newBlockHere("h3");
      }
      const bl = selBlocks().filter((el) => !el.closest("li, td, th"));
      if (!bl.length) { return !!newBlockHere("h3"); }
      const was = caretAt(), on = bl.every((el) => /^H[1-6]$/.test(el.tagName));
      for (const el of bl) {
        const n = document.createElement(on ? "p" : "h3");
        for (const at of el.attributes) n.setAttribute(at.name, at.value);
        if (!n.hasAttribute("dir")) n.setAttribute("dir", "auto");
        n.append(...el.childNodes); el.replaceWith(n);
      }
      if (was) reselect(ed, was[0], was[1]);
      return true;
    };
    /* tables (the owner, 16–17 Dec 2026: "add ability to create tables … that should copy well to GoodNotes, Word and
       Docs"): a 2 × 2 table where the cursor is (an empty paragraph after it, to go on writing); rows and columns added
       and taken out where the cursor is; Tab goes to the next cell (a new row after the last) */
    const cellHere = () => { const sl = getSelection(); const n = sl.rangeCount ? sl.anchorNode : lastRange && lastRange.startContainer; const el = n && (n.nodeType === 1 ? n : n.parentElement); const td = el && el.closest("td, th"); return td && ed.contains(td) ? td : null; };
    const putIn = (cell) => { const r = document.createRange(); r.selectNodeContents(cell); r.collapse(true); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); };
    const tableDo = (k) => {
      const td = cellHere(), tr = td && td.parentElement, table = td && td.closest("table");
      if (k === "new") {
        const t = document.createElement("table"); t.className = "dv-table";
        t.innerHTML = `<tbody>${"<tr><td dir=\"auto\"><br></td><td dir=\"auto\"><br></td></tr>".repeat(2)}</tbody>`;
        const after = document.createElement("p"); after.setAttribute("dir", "auto"); after.innerHTML = "<br>";
        if (table) { table.after(t); t.after(after); }
        else {
          const sl = getSelection(); const b = sl.rangeCount && ed.contains(sl.anchorNode) ? blockOf(sl.anchorNode) : null;
          if (b && !b.textContent.trim()) b.replaceWith(t); else if (b) { let top = b; while (top.parentElement && top.parentElement !== ed) top = top.parentElement; top.after(t); } else ed.append(t);
          t.after(after);
        }
        putIn(t.querySelector("td")); return true;
      }
      if (!table) { toast("Put the cursor in a table first"); return false; }
      const idx = [...tr.children].indexOf(td);
      if (k === "row") { const nr = document.createElement("tr"); for (let i = 0; i < tr.children.length; i++) nr.insertAdjacentHTML("beforeend", `<td dir="auto"><br></td>`); tr.after(nr); putIn(nr.children[Math.min(idx, nr.children.length - 1)]); return true; }
      if (k === "col") { for (const row of table.rows) { const c = document.createElement(row.parentElement.tagName === "THEAD" ? "th" : "td"); c.setAttribute("dir", "auto"); c.innerHTML = "<br>"; const ref = row.children[idx]; if (ref) ref.after(c); else row.append(c); } putIn(tr.children[idx + 1]); return true; }
      if (k === "delrow") { const next = tr.nextElementSibling || tr.previousElementSibling; tr.remove(); if (!table.rows.length) { table.remove(); return true; } putIn(next.children[Math.min(idx, next.children.length - 1)]); return true; }
      if (k === "delcol") { for (const row of [...table.rows]) { const c = row.children[idx]; if (c) c.remove(); if (!row.children.length) row.remove(); } if (!table.rows.length || !table.rows[0].children.length) { table.remove(); return true; } putIn(tr.children[Math.max(0, idx - 1)] || table.querySelector("td, th")); return true; }
      if (k === "del") { const p = document.createElement("p"); p.setAttribute("dir", "auto"); p.innerHTML = "<br>"; table.replaceWith(p); putIn(p); return true; }
      return false;
    };
    const alignTo = (k) => {
      const was = caretAt(), bl = selBlocks();
      if (!bl.length) { toast("Put the cursor in the line to align"); return false; }
      const all = bl.every((el) => el.classList.contains("al-" + k));
      for (const el of bl) { el.classList.remove("al-l", "al-c", "al-r"); if (!all) el.classList.add("al-" + k); if (!el.className) el.removeAttribute("class"); }
      if (was) reselect(ed, was[0], was[1]);
      return true;
    };
    // the toolbar shows what the cursor is in: bold, a subheading, centred …
    let toolRaf = 0;
    const toolState = () => { if (!toolRaf) toolRaf = requestAnimationFrame(toolNow); };
    const toolNow = () => {
      toolRaf = 0; if (!ed.isConnected) return;
      const sl = getSelection(); if (!sl.rangeCount || !ed.contains(sl.anchorNode)) return;
      const q = (c) => { try { return document.queryCommandState(c); } catch { return false; } };
      for (const b of $$("[data-cmd]", tools)) b.classList.toggle("on", q(b.dataset.cmd));
      const bl = blockOf(sl.anchorNode), al = bl && /(?:^|\s)al-([lcr])(?:\s|$)/.exec(bl.className || "");
      for (const b of $$("[data-al]", tools)) b.classList.toggle("on", !!al && al[1] === b.dataset.al);
      $(".dv-subh", tools).classList.toggle("on", !!bl && /^H[1-6]$/.test(bl.tagName));
      const an = sl.anchorNode.nodeType === 1 ? sl.anchorNode : sl.anchorNode.parentElement;
      $('[data-q="sel"]', tools).classList.toggle("on", !!(an && an.closest(".qt") && ed.contains(an.closest(".qt"))));
      tools.classList.toggle("in-table", !!(an && an.closest("td, th") && ed.contains(an.closest("td, th"))));
    };
    // a list item one level deeper or less deep
    const indent = (d) => {
      const sl = getSelection(), n = sl.rangeCount ? sl.anchorNode : null, li = n && (n.nodeType === 1 ? n : n.parentElement).closest("li");
      if (!li || !ed.contains(li)) { toast("Deeper and less deep work on a list's items — make a list first"); return; }
      document.execCommand(d > 0 ? "indent" : "outdent");
      ed.querySelectorAll("blockquote").forEach((q) => { if (!q.textContent.trim()) q.remove(); });
    };
    splitMixedLines(ed, true); fixIsoDirs(ed);
    try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch {}
    setTimeout(() => { if (document.body.contains(ed)) loadTranslit().catch(() => {}); }, 2500);
    upd(); if (d) detect(); else showFound();
    wireRichEditor(ed, typed, () => commit());
    commit();
    const keepSel = (e) => { if (e.target.closest("[data-cmd], [data-hist], [data-al], [data-blk], [data-ind], [data-q], [data-tbl], [data-sc], .dv-linksel, .dv-unlink, .dv-findb, .dv-repl, .dv-tab, .dv-untl, .dv-tlit")) e.preventDefault(); };
    // (the owner, 13 Dec 2026: "separate edit options on the top bar into categories so not all are always visible") —
    // Format · Quotes · Hebrew · File, one at a time, the last one used coming back; Link and undo always there
    /* two bars stuck at the top, not four (the owner, 14 Dec 2026: "four top bars are stuck when editing, make this two
       without losing any of the options"): the site's, and one editing row — Back · B I U · More ▾ Quotes ▾ Hebrew ▾ File ▾
       · Link · undo · redo · Done; each ▾ opens its tools in a small box under it, which closes when you write on, tap
       elsewhere or press Esc */
    const phoneBar = () => matchMedia("(max-width: 600px)").matches;
    const showTab = (k) => {
      DV_TAB = k || null;
      $$(".dv-tab", tools).forEach((b) => { const on = b.dataset.tab === k; b.classList.toggle("on", on); b.setAttribute("aria-expanded", String(on)); });
      // (on a phone the one ▾ opens all four kinds of tools in one box, so Link, undo, redo and Done keep their place)
      const all = !!k && phoneBar(); tools.classList.toggle("dv-all", all);
      $$(".dv-pane", tools).forEach((p) => { p.hidden = !all && p.dataset.pane !== k; });
      if (all) return;
      const pane = k && $(`.dv-pane[data-pane="${k}"]`, tools), tab = k && $(`.dv-tab[data-tab="${k}"]`, tools), bar = tools.closest(".dvar-top");
      if (pane && tab && bar) {
        const br = bar.getBoundingClientRect(), tr = tab.getBoundingClientRect();
        pane.style.left = "0px";
        const w = pane.offsetWidth;
        pane.style.left = Math.round(Math.max(0, Math.min(br.width - w, tr.left - br.left))) + "px";
      }
    };
    showTab(null);
    const closeTab = () => { if (DV_TAB) showTab(null); };
    document.addEventListener("pointerdown", (e) => { if (DV_TAB && tools.isConnected && !e.target.closest(".dv-tools, .dv-panel")) closeTab(); }, true);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && DV_TAB && tools.isConnected) closeTab(); });
    ed.addEventListener("keydown", closeTab);
    tools.addEventListener("mousedown", keepSel); tools.addEventListener("pointerdown", keepSel);
    ["touchstart", "pointerdown", "mousedown"].forEach((ev) => tools.addEventListener(ev, () => { toolAt = Date.now(); }, { capture: true, passive: true }));
    tools.addEventListener("click", (e) => {
      if (lightT) settle();
      const h = e.target.closest("[data-hist]"); if (h) { if (!h.disabled) (h.dataset.hist === "undo" ? undo : redo)(); return; }
      const qb = e.target.closest("[data-q]");
      if (qb) {                                   // (Quote: the selected words red and bold — again, as they were)
        commit(); const ab0 = selOffsets(ed); if (!ab0) backToSel();       // (focusing the editor can lose a selection it already has)
        const ab = ab0 || selOffsets(ed); if (!ab) { toast("Select the words to make a quote"); return; }
        const on = toggleQuote(ed, ab[0], ab[1]); if (on == null) return; reselect(ed, ab[0], ab[1]);
        changed(); commit(); toolState(); return;
      }
      const sk = e.target.closest("[data-sc]");
      if (sk && sk.closest(".dv-keys")) { const f = ACT[sk.dataset.sc]; showTab(null); if (f) f(); return; }
      const tq = e.target.closest("[data-tbl]");
      if (tq) { commit(); backToSel(); if (tableDo(tq.dataset.tbl)) { changed(); commit(); toolState(); } return; }
      const tb = e.target.closest(".dv-tab"); if (tb) { showTab(DV_TAB === tb.dataset.tab ? null : tb.dataset.tab); return; }
      if (e.target.closest('.dv-pane[data-pane="he"] button, .dv-file')) setTimeout(closeTab, 0);   // (its own sheet opens)
      const al = e.target.closest("[data-al]"), bk = e.target.closest("[data-blk]");
      if (al || bk) { commit(); backToSel(); if (al ? alignTo(al.dataset.al) : toggleSub()) { fixIsoDirs(ed); changed(); commit(); toolState(); } return; }
      const c = e.target.closest("[data-cmd]"), n = e.target.closest("[data-ind]");
      if (!c && !n) return;
      commit(); backToSel();
      try { document.execCommand("styleWithCSS", false, false); } catch {}
      const was = caretAt();
      if (c) document.execCommand(c.dataset.cmd); else indent(+n.dataset.ind);
      // (making a list can leave the caret at the item's start: back where it was, to go on typing)
      if (was) { const L = richText(ed), r = rangeAt(ed, L.nodes, was[0], was[1]); if (r) { const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); } }
      changed(); commit(); toolState();
    });
    // linking by hand: the words selected in the text, or a mention from the list
    let selAB = null;
    document.addEventListener("selectionchange", function onSel() {
      if (!document.body.contains(ed)) { document.removeEventListener("selectionchange", onSel); return; }
      const s = getSelection();
      if (s.rangeCount && !s.isCollapsed && ed.contains(s.getRangeAt(0).commonAncestorContainer)) {
        const r = s.getRangeAt(0); fresh();
        const a = offsetOf(ed, live.nodes, r.startContainer, r.startOffset), b = offsetOf(ed, live.nodes, r.endContainer, r.endOffset);
        if (a != null && b != null && b > a) {
          let x = a, y = b; while (x < y && /\s/.test(live.text[x])) x++; while (y > x && /\s/.test(live.text[y - 1])) y--;
          // (whole words: a selection that stops inside a word takes in the rest of it — the owner, "make highlighting easier")
          const W = /[\p{L}\p{M}"'״׳’]/u;
          while (x > 0 && W.test(live.text[x - 1]) && W.test(live.text[x])) x--;
          while (y < live.text.length && W.test(live.text[y]) && W.test(live.text[y - 1])) y++;
          selAB = [x, y];
        }
      } else if (s.rangeCount && ed.contains(s.getRangeAt(0).commonAncestorContainer) && Date.now() - toolAt > 700) selAB = null;   // a click elsewhere in the text (not a tap on the toolbar that took the selection away)
      $(".dv-linksel").disabled = !selAB;
      const ub = $(".dv-unlink", tools); if (ub) ub.hidden = !(selAB && src.some((y) => y.a < selAB[1] && selAB[0] < y.b));
      toolState();
    });
    /* the sheet at the foot of the screen (linking, transliterations, replacing, the dictionary): it opens with the
       keyboard down, so it is seen whole, and while it is open it is put at the foot of what is seen every frame — above
       the keyboard only while a box in it is being typed in — so scrolling never leaves it floating (the owner, 13 Dec
       2026: "when scrolling whilst linking words or transliterating the bottom bar becomes disconnected from the bottom
       of the screen") */
    const vv = window.visualViewport;
    let sheetRAF = 0, sheetTok = 0;
    /* (16 Dec 2026, the owner: "prevent bottom bar when linking or replacing becoming disconnected": the sheet now
       hangs from the editing bar at the top, part of it — nothing to keep in step while the page scrolls) */
    const fitSheet = () => {
      if (panel.hidden || !document.body.contains(panel)) { panel.style.bottom = panel.style.maxHeight = ""; return false; }
      if (panel.parentElement && panel.parentElement.classList.contains("dvar-top")) return true;
      const ae = document.activeElement;
      const typing = !!ae && panel.contains(ae) && (ae.isContentEditable || ae.tagName === "TEXTAREA" || (ae.tagName === "INPUT" && !/^(checkbox|radio|button|submit|file|range)$/.test(ae.type)));
      const kb = typing && vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      const bt = kb > 40 ? kb + "px" : "", mh = kb > 40 ? Math.max(180, Math.round(vv.height * 0.8)) + "px" : "";
      if (panel.style.bottom !== bt) panel.style.bottom = bt;
      if (panel.style.maxHeight !== mh) panel.style.maxHeight = mh;
      return true;
    };
    const trackSheet = () => {
      if (sheetRAF) return;
      document.documentElement.classList.add("dv-sheet-on");
      const step = () => { if (fitSheet()) sheetRAF = requestAnimationFrame(step); else { sheetRAF = 0; document.documentElement.classList.remove("dv-sheet-on"); } };
      step();
    };
    const showSheet = (html) => {
      panel.onclick = panel.onchange = panel.oninput = panel.onkeydown = null;
      if (html != null) panel.innerHTML = html;
      panel.hidden = false; panel.scrollTop = 0;
      if (document.activeElement === ed) ed.blur();               // the keyboard goes down: the sheet is seen whole
      trackSheet();
      return ++sheetTok;
    };
    const sheetLive = (tok) => tok === sheetTok && !panel.hidden && document.body.contains(panel);
    const closePanel = () => {
      sheetTok++; panel.hidden = true; panel.innerHTML = ""; panel.style.bottom = panel.style.maxHeight = "";
      panel.onclick = panel.onchange = panel.oninput = panel.onkeydown = null;
      if (window.CSS && CSS.highlights) { CSS.highlights.delete("dvpick"); CSS.highlights.delete("dvfind"); }
    };
    const revealPick = (a, b) => {
      const r = rangeAt(ed, live.nodes, a, b); if (!r) return;
      if (window.CSS && CSS.highlights && typeof Highlight !== "undefined") CSS.highlights.set("dvpick", new Highlight(r));
      requestAnimationFrame(() => {
        // (the sheet hangs from the editing bar: the words are kept in sight below it)
        const hang = panel.parentElement && panel.parentElement.classList.contains("dvar-top") && !panel.hidden;
        const rc = r.getBoundingClientRect(), top = hang ? panel.getBoundingClientRect().bottom + 14 : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--topbar-h")) || 56) + 12, bottom = hang ? window.innerHeight - 70 : window.innerHeight - panel.offsetHeight - 16;
        if (hang && rc.top < top) window.scrollBy({ top: rc.top - top, behavior: "smooth" });
        else if (rc.bottom > bottom) window.scrollBy({ top: rc.bottom - bottom, behavior: "smooth" });
        else if (rc.top < top) window.scrollBy({ top: rc.top - top, behavior: "smooth" });
      });
    };
    /* taking links off (the owner, 16 Dec 2026: "allow for the removal of a link entirely or removal of multiple links when
       highlighting a section of text"): the links the selection touches, or the one the cursor is in — not found again */
    const dropLinks = (list) => {
      fresh();
      for (const y of list) if (!y.m) rejected.add(`${srcKey(y)}|${live.text.slice(y.a, y.b)}`);
      src = src.filter((y) => !list.includes(y));
      showFound(); upd(); paint(); autoSoon();
      toast(list.length > 1 ? `${list.length} links taken off` : "Link taken off");
      const ub = $(".dv-unlink", tools); if (ub) ub.hidden = true;
    };
    // (the link the cursor or the selection is in)
    const linkHere = () => {
      fresh(); const c = caretAt(), ab = selAB || (c ? [c[0], c[1]] : null);
      const x = ab && src.find((y) => (ab[0] === ab[1] ? ab[0] >= y.a && ab[0] <= y.b : y.a < ab[1] && ab[0] < y.b));
      if (!x) toast("Put the cursor in a link first");
      return x || null;
    };
    const unlinkSel = () => {
      fresh();
      const c = caretAt(), ab = selAB || (c ? [c[0], c[0]] : null);
      if (!ab) { toast("Select the linked words first"); return; }
      const [a, b] = ab, hit = src.filter((y) => (a === b ? a > y.a && a < y.b : y.a < b && a < y.b));
      if (!hit.length) { toast("No link there"); return; }
      dropLinks(hit);
    };
    $(".dv-unlink", tools).addEventListener("click", unlinkSel);
    const openPicker = (a, b, pre = {}) => {
      // (the meforash the words are of — named in them, or just before them in the paragraph — is the one offered first)
      if (!pre.k && !pre.cid) {
        const t0 = live.text, from = Math.max(0, t0.lastIndexOf("\n", a - 1) + 1, a - 160), part = t0.slice(from, b);
        let best = null;
        for (const [cid, re] of MEF_NAMES) {
          if (cid === "midrash" || !COMMENTARIES.some((cm) => cm.id === cid)) continue;
          re.lastIndex = 0; let mm;
          while ((mm = re.exec(part))) { if (/[A-Za-z]/.test(mm[0]) || !mefWhole(part, mm.index, mm.index + mm[0].length)) continue; if (!best || mm.index > best.at) best = { cid, at: mm.index }; }
        }
        if (best) pre = Object.assign({}, pre, { cid: best.cid });
      }
      const t = live.text, near = src.filter((x) => x.b <= a && x.v).sort((x, y) => y.b - x.b)[0] || src.find((x) => x.v);
      const P = { k: pre.cid ? "c" : pre.k || "p", s: pre.s || (near && near.s) || sef.value || "genesis", c: pre.c || (near && near.c) || numOf($("#dvPerek").value) || 1, v: pre.v || (near && near.v) || numOf($("#dvPasuk").value) || 1, cid: pre.cid || "rashi", i: null, key: null, list: [] };
      const commsOf = (s) => COMMENTARIES.filter((cm) => (INDEX.comm[cm.id] || []).includes(s));
      const introsOf = (s) => COMMENTARIES.filter((cm) => cm.introDir && INDEX.intros && (INDEX.intros[cm.id] || []).includes(s));
      let seq = 0;
      showSheet();
      // the perek and pasuk boxes are read as they are typed; only what is shown under them is redrawn
      const readCV = () => { const ci = $(".dvp-c", panel), vi = $(".dvp-v", panel); if (ci) P.c = numOf(ci.value) || null; if (vi) P.v = numOf(vi.value) || null; };
      /* another dvar Torah (the owner, 13 Dec 2026: "add ability to link text in a dvar Torah to another dvar Torah, with
         all dvar Torah searches included in the linking process"): the Divrei Torah page's search and filters */
      const drawDv = () => {
        const F = LINK_DF, all = divrei.filter((y) => !d || y.id !== d.id).sort(byDv);
        const list = () => {
          const hits = all.filter((y) => onMatches(y, F) && dvTextMatch(y, F.q));
          return hits.length ? `<div class="sp-count">${hits.length} of ${all.length}</div>` + hits.slice(0, 120).map((y) => {
            const tags = [...dvThemes(y).map((id) => themeOf(id).name), ...dvChag(y).map((c) => (chagOf(c) || [])[1]), ...dvMef(y).map((m) => `Explains ${(mefOf(m) || [])[1]}`), (y.on || {}).intro ? "Introduction" : ""].filter(Boolean);
            return `<button type="button" class="she-pick dvp-dt${P.dt === y.id ? " on" : ""}" data-dt="${y.id}"><b dir="auto">${esc(dvTitle(y))}</b><small dir="auto">${esc([dvRabbisOf(y).join(" · "), onLabel(y.on)[0]].filter(Boolean).join(" · "))}</small>${tags.length ? `<span class="she-tags">${tags.map((x) => `<span class="dc-tag" dir="auto">${esc(x)}</span>`).join("")}</span>` : ""}<span>${P.dt === y.id ? "✓" : ""}</span></button>`;
          }).join("") : `<p class="dv-note" dir="ltr">${all.length ? "Nothing matches." : "There are no other divrei Torah yet."}</p>`;
        };
        const cms = commsOf(P.s), ics = introsOf(P.s);
        panel.innerHTML = `<div class="dv-pick dv-pick-dt">
            <div class="dv-pq" dir="auto">Link “${esc(t.slice(a, b).slice(0, 90))}” to…</div>
            ${chipsHTML(cms, ics)}
            <input type="search" class="dvp-q she-q" value="${esc(F.q)}" placeholder="Search — title, text, Rabbi, theme…  חיפוש" aria-label="Search your divrei Torah" autocomplete="off">
            ${dvFiltersHTML(F, all, true)}
            <div class="dvp-dts">${list()}</div>
            <div class="dv-btns"><button type="button" class="dvp-ok"${P.dt ? "" : " disabled"}>Link</button><button type="button" class="dvp-x">Cancel</button></div>
          </div>`;
        const redraw = () => { $(".dvp-dts", panel).innerHTML = list(); };
        dvFiltersWire(panel, F, redraw, drawDv);
        let tq = 0; $(".dvp-q", panel).addEventListener("input", (ev) => { F.q = ev.target.value; clearTimeout(tq); tq = setTimeout(redraw, 150); });
      };
      const chipsHTML = (cms, ics) => `<div class="sp-chips"><button type="button" data-k="p" class="${P.k === "p" ? "on" : ""}">A pasuk <span class="he">פסוק</span></button><button type="button" data-k="c" class="${P.k === "c" ? "on" : ""}" ${cms.length ? "" : "disabled"}>A meforash <span class="he">מפרש</span></button><button type="button" data-k="i" class="${P.k === "i" ? "on" : ""}" ${ics.length ? "" : "disabled"}>An introduction <span class="he">הקדמה</span></button><button type="button" data-k="d" class="${P.k === "d" ? "on" : ""}" title="Another of your divrei Torah">A dvar Torah <span class="he">דבר תורה</span></button></div>`;
      const drawAll = () => {
        if (P.k === "d") { drawDv(); return; }
        const cms = commsOf(P.s), ics = introsOf(P.s);
        if (P.k === "c" && !cms.some((cm) => cm.id === P.cid)) P.cid = cms[0] ? cms[0].id : "";
        if (P.k === "i" && !ics.some((cm) => cm.id === P.cid)) P.cid = ics[0] ? ics[0].id : "";
        const ms = P.k === "c" ? cms : P.k === "i" ? ics : [];
        panel.innerHTML = `<div class="dv-pick">
            <div class="dv-pq" dir="auto">Link “${esc(t.slice(a, b).slice(0, 90))}” to…</div>
            <div class="sp-chips"><button type="button" data-k="p" class="${P.k === "p" ? "on" : ""}">A pasuk <span class="he">פסוק</span></button><button type="button" data-k="c" class="${P.k === "c" ? "on" : ""}" ${cms.length ? "" : "disabled"}>A meforash <span class="he">מפרש</span></button><button type="button" data-k="i" class="${P.k === "i" ? "on" : ""}" ${ics.length ? "" : "disabled"} title="${ics.length ? "A meforash's introduction to the sefer or to a parsha" : "No introductions on this sefer"}">An introduction <span class="he">הקדמה</span></button><button type="button" data-k="d" class="${P.k === "d" ? "on" : ""}" title="Another of your divrei Torah">A dvar Torah <span class="he">דבר תורה</span></button></div>
            <div class="dv-prow"><select class="dvp-s" aria-label="Sefer">${seferOptions()}</select>${P.k !== "i" ? `<input class="dvp-c" inputmode="text" enterkeyhint="next" value="${P.c || ""}" aria-label="Perek" placeholder="Perek"><input class="dvp-v" inputmode="text" enterkeyhint="done" value="${P.v || ""}" aria-label="Pasuk" placeholder="Pasuk">` : ""}
              ${ms.length ? `<select class="dvp-m" aria-label="Meforash">${ms.map((cm) => `<option value="${cm.id}">${esc(cmHe(cm, P.s))}</option>`).join("")}</select>` : ""}</div>
            <div class="dvp-sugg"></div>
            <div class="dvp-show" dir="rtl"></div>
            <div class="dv-btns"><button type="button" class="dvp-ok" disabled>Link</button><button type="button" class="dvp-x">Cancel</button></div>
          </div>`;
        $(".dvp-s", panel).value = P.s; if ($(".dvp-m", panel)) $(".dvp-m", panel).value = P.cid;
        drawShow(); suggest();
      };
      /* suggestions (the owner, 17 Dec 2026: "improve systems for suggested link when linking by hand"): the pesukim with the
         words selected — this sefer first, near the dvar Torah's own sources; for a meforash, its comments with them in
         this sefer. Tap one to see it whole, then Confirm link. */
      let sugSeq = 0;
      const suggest = async () => {
        const box = $(".dvp-sugg", panel); if (!box || (P.k !== "p" && P.k !== "c")) { if (box) box.innerHTML = ""; return; }
        const my = ++sugSeq, words = heTokens(t.slice(a, b)).map((x) => x.w).filter((w) => w.length > 1);
        if (words.length < 2) { box.innerHTML = ""; return; }
        const q = " " + words.map(SKEL).join(" ") + " ", out = [];
        const ctx = src.filter((x) => x.s && x.c).map((x) => [x.s, x.c, x.v || 1]);
        const near = (s2, c2, v2) => ctx.reduce((m2, [s3, c3, v3]) => Math.min(m2, s3 === s2 ? Math.abs(c3 - c2) * 40 + Math.abs(v3 - v2) : 9999), 9999);
        if (P.k === "p") {
          const HE = await fetchJSON("data/search/he.json").catch(() => null); if (!HE || my !== sugSeq) return;
          const HS = heSkel(HE);
          for (const [s2, chs] of Object.entries(HS)) chs.forEach((vs, ci) => vs.forEach((w, vi) => { if ((" " + w.join(" ") + " ").includes(q)) out.push({ k: "p", s: s2, c: ci + 1, v: vi + 1, sc: (s2 === P.s ? 0 : 5000) + near(s2, ci + 1, vi + 1) }); }));
        } else {
          if (!(INDEX.comm[P.cid] || []).includes(P.s)) { box.innerHTML = ""; return; }
          const D = await loadComm(P.cid, P.s).catch(() => null); if (!D || my !== sugSeq) return;
          D.forEach((vs, ci) => (vs || []).forEach((list, vi) => (list || []).forEach((h, i) => { const sk = " " + heTokens(htmlToText(h)).map((x) => SKEL(x.w)).join(" ") + " "; if (sk.includes(q)) out.push({ k: "c", s: P.s, c: ci + 1, v: vi + 1, i, sc: near(P.s, ci + 1, vi + 1), dh: htmlToText(commParts(h, "").heDH).trim() }); })));
        }
        if (my !== sugSeq) return;
        out.sort((x, y) => x.sc - y.sc);
        box.innerHTML = out.length ? `<p class="dv-note" dir="ltr">${out.length > 1 ? "Have these words — tap one to see it" : "Has these words — tap to see it"}</p><div class="dvp-sugs">${out.slice(0, 8).map((x) => `<button type="button" class="dvp-sug" data-sug="${x.k}:${x.s}:${x.c}:${x.v}:${x.i || 0}"><b>${esc(refHe(x.s, x.c, x.v))}</b>${x.dh ? ` <span>${esc(x.dh.slice(0, 40))}</span>` : ""}</button>`).join("")}</div>` : "";
      };
      const drawShow = async () => {
        const my = ++seq, show = $(".dvp-show", panel), ok = $(".dvp-ok", panel); if (!show) return;
        ok.disabled = true;
        if (P.k === "i") {
          show.innerHTML = `<p class="dv-note">Loading…</p>`;
          const m = commMeta(P.cid), data = m && m.introDir ? await fetchJSON(m.introDir + P.s + ".json").catch(() => null) : null;
          if (my !== seq) return;
          const mine = new Set(ptags.map((x) => String(x).split(":")[0]));
          P.list = (data || []).map((x, n) => Object.assign({ n }, x)).sort((x, y) => (mine.has(y.parsha) ? 1 : 0) - (mine.has(x.parsha) ? 1 : 0) || x.n - y.n);
          if (!P.list.length) { show.innerHTML = `<p class="dv-note" dir="ltr">${esc(m ? m.en : "")} has no introduction on this sefer.</p>`; return; }
          show.innerHTML = `<p class="dv-note" dir="ltr">Which introduction?</p><div class="dvp-grid">` + P.list.map((x) => `<button type="button" class="dvp-c1${P.key === x.key ? " on" : ""}" data-key="${esc(x.key)}"><b>${esc(x.he || "")}</b><span class="en" dir="ltr">${esc(x.en || "")}</span></button>`).join("") + `</div>`;
          ok.disabled = !P.key; return;
        }
        const c = P.c, v = P.v, bk = book(P.s);
        if (!(c >= 1 && c <= bk.verses.length && v >= 1 && v <= bk.verses[c - 1])) { show.innerHTML = `<p class="dv-note" dir="ltr">${c >= 1 && c <= bk.verses.length ? `Perek ${c} has ${bk.verses[c - 1]} pesukim — choose a pasuk.` : `Choose a perek (1–${bk.verses.length}) and a pasuk.`}</p>`; return; }
        const HE = await fetchJSON("data/search/he.json").catch(() => null); if (my !== seq) return;
        const pw = HE && HE[P.s] && HE[P.s][c - 1] ? HE[P.s][c - 1][v - 1] : "";
        const head = `<div class="dvp-pasuk"><b>${esc(refHe(P.s, c, v))}</b> ${esc(pw)}</div>`;
        if (P.k === "p") { show.innerHTML = head; ok.disabled = false; return; }
        show.innerHTML = head + `<p class="dv-note">Loading…</p>`;
        const data = await loadComm(P.cid, P.s).catch(() => null); if (my !== seq) return;
        const list = data ? at(data, c, v) : [];
        if (!list.length) { show.innerHTML = head + `<p class="dv-note" dir="ltr">${esc(commMeta(P.cid).en)} has no comment on this pasuk.</p>`; return; }
        if (P.i == null || P.i >= list.length) P.i = list.length === 1 ? 0 : null;
        // only the dibbur hamatchil of each comment (its opening words where it has none), side by side
        show.innerHTML = head + `<p class="dv-note" dir="ltr">Which comment?</p><div class="dvp-grid">` + list.map((h, i) => {
          const { heDH, heRest } = commParts(h, ""); let dh = htmlToText(heDH).trim();
          if (!dh) { const w = htmlToText(heRest).trim().split(/\s+/); dh = w.slice(0, 5).join(" ") + (w.length > 5 ? "…" : ""); }
          return `<button type="button" class="dvp-c1${P.i === i ? " on" : ""}" data-i="${i}"><b>${esc(dh)}</b></button>`; }).join("") + `</div>`;
        ok.disabled = P.i == null;
      };
      drawAll();
      panel.onclick = (e) => {
        const k = e.target.closest("[data-k]"); if (k && !k.disabled) { readCV(); P.k = k.dataset.k; P.i = null; P.key = null; drawAll(); return; }
        const dt = e.target.closest(".dvp-dt");
        if (dt) { P.dt = dt.dataset.dt; $$(".dvp-dt", panel).forEach((x) => { x.classList.toggle("on", x === dt); const m = x.querySelector(":scope > span:last-child"); if (m) m.textContent = x === dt ? "✓" : ""; }); $(".dvp-ok", panel).disabled = false; return; }
        const c1 = e.target.closest(".dvp-c1");
        if (c1) {
          if (c1.dataset.key != null) { P.key = c1.dataset.key; $$(".dvp-c1", panel).forEach((x) => x.classList.toggle("on", x === c1)); $(".dvp-ok", panel).disabled = false; return; }
          // (a dibbur hamatchil: the whole comment, with its English, and Confirm link or Cancel — the owner, 16 Dec 2026)
          readCV(); const i = +c1.dataset.i;
          srcPopup({ k: "c", cid: P.cid, s: P.s, c: P.c, v: P.v, i }, { confirm: () => { P.i = i; doLink(); } });
          return;
        }
        const sg = e.target.closest("[data-sug]");
        if (sg) {
          const [k, s2, c2, v2, i2] = sg.dataset.sug.split(":"), y = k === "c" ? { k: "c", cid: P.cid, s: s2, c: +c2, v: +v2, i: +i2 } : { k: "p", s: s2, c: +c2, v: +v2 };
          srcPopup(y, { confirm: () => { Object.assign(P, { k: y.k, s: y.s, c: y.c, v: y.v }); if (y.k === "c") P.i = y.i; doLink(); } });
          return;
        }
        if (e.target.closest(".dvp-x")) { closePanel(); return; }
        if (e.target.closest(".dvp-ok")) doLink();
      };
      /* the link made (no "Done": it is kept as you go). Linking words that are part of a link changes only those words —
         the rest of the old link stays as it was (the owner, 16 Dec 2026: "changing part of a link should change only that part") */
      const doLink = () => {
        let x;
        if (P.k === "d") { if (!P.dt) return; x = { k: "d", id: P.dt, a, b, m: 1 }; }
        else if (P.k === "i") { const sec = P.list.find((y) => y.key === P.key); if (!sec) return; x = { k: "i", s: P.s, cid: P.cid, key: sec.key, parsha: sec.parsha || null, c: sec.c || null, t: [sec.en || "Introduction", sec.he || "הקדמה"], a, b, m: 1 }; }
        else { if ($(".dvp-c", panel)) readCV(); if (P.k === "c" && P.i == null) return; x = P.k === "c" ? { k: "c", s: P.s, c: P.c, v: P.v, cid: P.cid, i: P.i, a, b, m: 1 } : { k: "p", s: P.s, c: P.c, v: P.v, a, b, m: 1 }; }
        x.q = live.text.slice(a, b);
        const t = live.text, rest = [];
        for (const y of src) {
          if (!(y.a < b && a < y.b)) { rest.push(y); continue; }
          // what is left of it either side, if it is words (not a space or a bracket)
          for (const [p0, p1] of [[y.a, a], [b, y.b]]) {
            let p = p0, q = p1; while (p < q && /[\s,.;:()\[\]"“”״׳'־-]/.test(t[p])) p++; while (q > p && /[\s,.;:()\[\]"“”״׳'־-]/.test(t[q - 1])) q--;
            if (q > p && /[\p{L}\d]/u.test(t.slice(p, q))) rest.push(Object.assign({}, y, { a: p, b: q, q: t.slice(p, q), m: 1 }));
          }
        }
        src = rest.concat([x]).sort((p, q) => p.a - q.a);
        mentions = mentions.filter((y) => !(y.a < b && a < y.b));
        closePanel(); showFound(); upd(); paint(); autoSoon(); toast("Linked");
      };
      let typing = 0;
      panel.oninput = (e) => { if (e.target.matches(".dvp-c, .dvp-v")) { clearTimeout(typing); typing = setTimeout(() => { readCV(); P.i = null; drawShow(); }, 450); } };
      panel.onkeydown = (e) => {
        if (e.key !== "Enter" || !e.target.matches(".dvp-c, .dvp-v")) return;
        e.preventDefault(); clearTimeout(typing); readCV(); P.i = null; drawShow();
        if (e.target.matches(".dvp-c")) { const vi = $(".dvp-v", panel); vi.focus(); vi.select(); } else e.target.blur();
      };
      panel.onchange = (e) => {
        if (e.target.matches(".dvp-s")) { readCV(); P.s = e.target.value; P.c = 1; P.v = 1; P.i = null; P.key = null; drawAll(); return; }
        if (e.target.matches(".dvp-m")) { P.cid = e.target.value; P.i = null; P.key = null; drawShow(); suggest(); return; }
        if (e.target.matches(".dvp-c, .dvp-v")) { clearTimeout(typing); readCV(); P.i = null; drawShow(); }
      };
      revealPick(a, b);
    };
    // a name the finder marked to link ("Rashi", "the pasuk says") is linked by tapping it in the text: the tap
    // opens the picker straight away, without putting the caret there or bringing up the iPad's keyboard
    const mentionAt = (x, y) => {
      if (!mentions.length) return null;
      live = richText(ed);
      for (const m of mentions) {
        const r = rangeAt(ed, live.nodes, m.a, m.b); if (!r) continue;
        for (const rc of r.getClientRects()) if (x >= rc.left - 4 && x <= rc.right + 4 && y >= rc.top - 4 && y <= rc.bottom + 4) return m;
      }
      return null;
    };
    const linkMention = (m) => {
      if (document.activeElement === ed) ed.blur();                    // the keyboard goes down, the sheet is seen
      getSelection().removeAllRanges();
      openPicker(m.a, m.b, m.kind === "c" ? { cid: m.cid } : {});
    };
    let tap = null, downM = null;
    ed.addEventListener("touchstart", (e) => {
      const t = e.touches[0]; tap = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY, at: Date.now(), m: mentionAt(t.clientX, t.clientY) } : null;
    }, { passive: true });
    ed.addEventListener("touchend", (e) => {
      const t = e.changedTouches[0], k = tap; tap = null;
      if (!k || !k.m || !t || Math.hypot(t.clientX - k.x, t.clientY - k.y) > 10 || Date.now() - k.at > 700) return;
      e.preventDefault();                                              // no caret, no keyboard, no click after it
      linkMention(k.m);
    }, { passive: false });
    ed.addEventListener("mousedown", (e) => { if (lightT) settle(); downM = e.button === 0 ? mentionAt(e.clientX, e.clientY) : null; if (downM) e.preventDefault(); });
    /* links open while you write (the owner, 14 Dec 2026: "allow clicking on links even whilst editing"): a tap in a linked
       source puts the caret there as always and shows a small "Open" beside it — the pasuk's or meforash's popup, or the
       dvar Torah's; ⌘/Ctrl-click opens it at once */
    const openChip = document.createElement("div");
    openChip.className = "dv-openlink"; openChip.hidden = true; openChip.setAttribute("role", "toolbar");
    caretEl.parentElement.appendChild(openChip);
    let chipFor = null;
    const openSrc = (x) => { if (!x) return; if (x.k === "d") dvarPopup([x.id], true); else srcPopup(x); };
    const hideChip = () => { if (!openChip.hidden) openChip.hidden = true; chipFor = null; };
    /* (the owner, 20 Dec 2026: "when words are highlighted, unlinking should remove all links in that highlight"): the
       links in the words selected, when the link tapped is one of them */
    const linksInSel = (x) => { if (!selAB || selAB[0] >= selAB[1]) return [x]; const l = src.filter((y) => y.a < selAB[1] && selAB[0] < y.b); return l.includes(x) ? l : [x]; };
    const showChip = (x) => {
      const sl = getSelection(); let c = null; try { c = caretBox(sl.getRangeAt(0)); } catch {}
      if (!c) return hideChip();
      chipFor = x;
      openChip.innerHTML = `<button type="button" class="ol-open">↗ <span>${esc(x.k === "d" ? "The dvar Torah" : x.k === "c" ? cmEn(commMeta(x.cid), x.s) : refHe(x.s, x.c, x.v))}</span></button><button type="button" class="ol-edit" title="Link these words to something else (${esc(keyLabel(scKey("chlink")))})">Change</button><button type="button" class="ol-un" title="Take the link off (${esc(keyLabel(scKey("unlink")))})">Unlink</button>`;
      $(".ol-open", openChip).title = `Open it (${keyLabel(scKey("openlink"))})`;
      const many = linksInSel(x).length; if (many > 1) $(".ol-un", openChip).textContent = `Unlink all ${many}`;
      openChip.hidden = false;
      const box = openChip.parentElement.getBoundingClientRect(), w = openChip.offsetWidth;
      const left = Math.max(4, Math.min(box.width - w - 4, c.x - box.left - w / 2));
      openChip.style.transform = `translate(${Math.round(left)}px, ${Math.round(c.y - box.top - openChip.offsetHeight - 6)}px)`;
    };
    openChip.addEventListener("pointerdown", (e) => e.preventDefault());       // (the caret stays where it is)
    openChip.addEventListener("click", (e) => {
      const x = chipFor; hideChip(); if (!x) return;
      if (e.target.closest(".ol-un")) { dropLinks(linksInSel(x)); return; }
      if (e.target.closest(".ol-edit")) { if (document.activeElement === ed) ed.blur(); openPicker(x.a, x.b, x.k === "c" ? { k: "c", cid: x.cid, s: x.s, c: x.c, v: x.v } : x.k === "p" ? { s: x.s, c: x.c, v: x.v } : { k: x.k }); return; }
      openSrc(x);
    });
    ed.addEventListener("keydown", hideChip); ed.addEventListener("blur", () => setTimeout(() => { if (!openChip.contains(document.activeElement)) hideChip(); }, 150));
    window.addEventListener("scroll", () => { if (chipFor) hideChip(); }, { passive: true });
    ed.addEventListener("click", (e) => {
      if (downM) { const m = downM; downM = null; linkMention(m); return; }
      // (the caret put inside one with the keyboard)
      const sel = getSelection(); if (!sel.rangeCount || !sel.isCollapsed) { hideChip(); return; }
      fresh();
      const at = offsetOf(ed, live.nodes, sel.anchorNode, sel.anchorOffset); if (at == null) return;
      const m = mentions.find((x) => at >= x.a && at <= x.b);
      if (m) { hideChip(); openPicker(m.a, m.b, m.kind === "c" ? { cid: m.cid } : {}); return; }
      const x = src.find((y) => at > y.a && at < y.b);
      if (!x) { hideChip(); return; }
      if (e.metaKey || e.ctrlKey) { hideChip(); openSrc(x); return; }
      showChip(x);
    });
    $(".dv-linksel", app).addEventListener("click", () => { if (lightT) settle(); if (selAB) openPicker(selAB[0], selAB[1]); });
    box.addEventListener("click", (e) => {
      if (lightT) settle();
      const r = e.target.closest(".dv-rm");
      if (r) { const x = src[+r.dataset.n]; if (!x.m) rejected.add(`${srcKey(x)}|${live.text.slice(x.a, x.b)}`); src.splice(+r.dataset.n, 1); showFound(); upd(); return; }
      const l = e.target.closest(".dv-linkm");
      if (l) { const x = mentions[+l.dataset.n]; openPicker(x.a, x.b, x.kind === "c" ? { cid: x.cid } : {}); }
    });
    /* write Hebrew in place of stretches of the text — runs [{a, b, he}] in its plain text — each a right-to-left island
       (U+2067 … U+2069); the sources found, mentions and red quotations move with the text */
    const writeHebrew = (runs, noLog) => {
      live = richText(ed);
      if (!noLog) for (const r of runs) { const lat = live.text.slice(r.a, r.b); if (/[A-Za-z]/.test(lat) && r.he !== lat) { tlog = tlog.filter((x) => !(x.he === r.he && x.lat === lat)); tlog.push({ lat, he: r.he, plain: !!r.plain }); } }
      const edits = [];
      for (const r of runs.slice().reverse()) {
        const rep = r.plain ? r.he : "\u2067" + r.he + "\u2069"; let first = true;
        for (let k = live.nodes.length - 1; k >= 0; k--) {
          const [node, st] = live.nodes[k], en = st + node.data.length;
          if (en <= r.a || st >= r.b) continue;
          const ls = Math.max(0, r.a - st), le = Math.min(node.data.length, r.b - st);
          const isFirst = st <= r.a;
          node.data = node.data.slice(0, ls) + (isFirst ? rep : "") + node.data.slice(le);
          if (isFirst) first = false;
        }
        edits.push([r.a, r.b - r.a, rep.length]);
      }
      edits.sort((x, y) => x[0] - y[0]);
      const move = (x) => { let d = 0; for (const [p, o, nl] of edits) { if (p + o <= x) d += nl - o; else if (p < x) return p + d + nl; } return x + d; };
      const t2 = richText(ed).text;
      const shiftAll = (lst) => lst.map((x) => { const a = move(x.a), b = Math.max(move(x.b), a); return Object.assign({}, x, { a, b, q: t2.slice(a, b) }); });
      src = shiftAll(src); mentions = shiftAll(mentions); qspans = shiftAll(qspans);
      const joined = mergeIsoEd();
      fixIsoDirs(ed);
      return joined;                                      // (where two islands were joined: for the cursor after)
    };
    /* Hebrew words written in one at a time — "⁧פרשת⁩ ⁧ויחי⁩" — become one right-to-left phrase, as if written together:
       פרשת on the right (the owner, 18 Dec 2026: "phrases in Hebrew read right to left even if both are replaced
       independently"); with a comma or anything but spaces between, each stays its own */
    const mergeIsoEd = () => {
      const L = richText(ed), dels = isoJoins(L.text); if (!dels.length) return [];
      for (const p of dels.slice().reverse()) {
        const hit = L.nodes.find(([n, st]) => p >= st && p < st + n.data.length); if (!hit) continue;
        const [n, st] = hit, i = p - st; n.data = n.data.slice(0, i) + n.data.slice(i + 1);
      }
      const t3 = richText(ed).text, mv = (x) => x - dels.filter((q) => q < x).length;
      const sh = (lst) => lst.map((x) => { const a = mv(x.a), b = Math.max(mv(x.b), a); return Object.assign({}, x, { a, b, q: t3.slice(a, b) }); });
      src = sh(src); mentions = sh(mentions); qspans = sh(qspans);
      return dels;
    };
    /* replacing words everywhere in it (the owner, 13 Dec 2026: "add button to type in English word (or highlight) and
       replace all instances of it with another (Hebrew) word. Add option to add this to a personal dictionary where in
       the future this transliteration will automatically be turned to Hebrew"): what to find — typed, or the selected
       words — and what to write instead; Hebrew is written as Hebrew (a right-to-left island). Each place it stands as a
       word, not inside the English of a pasuk it quotes; the places are marked in the text as you type. For words in
       English letters, what the lists would write is offered, and "Add to my dictionary" keeps it (see dictRuns) */
    let tlog = (d && d.tl || []).slice();                // what was written in Hebrew, and its English letters before
    /* back to the English letters (the owner, 16 Dec 2026: "allow for removing of specific or all transliteration
       changes"): each word or phrase written in Hebrew here that was English letters, one by one or all at once */
    /* back to English letters (⌥Z) — the owner, 20 Dec 2026: "when you press alt z on highlighted text, the list for the
       whole document shouldn't pop up but rather just of those transliterations; ticked ones should be ones that are
       kept; there should be another option by each one to remove them from the dictionary". The list: the words selected
       (or, with nothing selected, all of them here), each word once; ticked stays in Hebrew, the rest go back; "Remove
       from dictionary" by each — yours taken out, and a word the automatic dictionary knows kept in English from now on. */
    const openUntl = () => {
      live = richText(ed);
      const t = live.text; const rows = [];
      const re = /\u2067([^\u2066-\u2069]+)\u2069/g; let m;
      while ((m = re.exec(t))) { const lg = [...tlog].reverse().find((x) => x.he === m[1] && !x.plain); if (lg) rows.push({ a: m.index, b: m.index + m[0].length, he: m[1], lat: lg.lat }); }
      for (const lg of tlog.filter((x) => x.plain)) { let i = 0; while ((i = t.indexOf(lg.he, i)) >= 0) { const b = i + lg.he.length; if (!rows.some((r) => i < r.b && r.a < b)) rows.push({ a: i, b, he: lg.he, lat: lg.lat }); i = b; } }
      rows.sort((x, y) => x.a - y.a);
      const sa = selAB && selAB[0] < selAB[1] ? selAB.slice() : null;
      const mine = sa ? rows.filter((r) => r.a < sa[1] && sa[0] < r.b) : rows;
      if (sa && !mine.length) { toast("Nothing in the words selected was written in Hebrew from English letters"); return; }
      const gm = new Map();
      for (const r of mine) { const k = r.lat.toLowerCase() + "\u0000" + r.he; const g = gm.get(k) || { lat: r.lat, he: r.he, at: [] }; g.at.push(r); gm.set(k, g); }
      const groups = [...gm.values()];
      showSheet(`<div class="dv-pick dvu"><div class="dv-pq">Back to English letters <span class="he">חזרה לאותיות לועזיות</span>${sa ? ` <span class="dv-note">— in the words selected</span>` : ""}</div>
          ${groups.length ? `<p class="dv-note">Ticked ones stay in Hebrew; the rest go back to English letters.</p>
            <div class="dvu-list">${groups.map((g, i) => `<div class="dvu-row"><label class="dvu-keepl"><input type="checkbox" class="dvu-keep" data-i="${i}"> <span class="he" dir="rtl">${esc(g.he)}</span></label> <span class="dvu-ar">←</span> <span dir="ltr">${esc(g.lat)}</span>${g.at.length > 1 ? ` <small class="dv-note">×${g.at.length}</small>` : ""}<label class="dvu-rml"><input type="checkbox" class="dvu-rm" data-i="${i}"> Remove from dictionary</label></div>`).join("")}</div>`
            : `<p class="dv-note">Nothing written in Hebrew here from English letters${tlog.length ? "" : " yet"}.</p>`}
          <div class="dv-btns">${groups.length ? `<button type="button" class="dvu-go"></button>` : ""}<button type="button" class="dvp-x">${groups.length ? "Cancel" : "Close"}</button></div></div>`);
      const label = () => {
        const b = $(".dvu-go", panel); if (!b) return;
        const keep = new Set($$(".dvu-keep:checked", panel).map((c) => +c.dataset.i)), rm = $$(".dvu-rm:checked", panel).length;
        const n = groups.filter((g, i) => !keep.has(i)).reduce((s2, g) => s2 + g.at.length, 0);
        b.textContent = n ? `${n === 1 ? "It" : n} back to English${rm ? ` · ${rm} out of the dictionary` : ""}` : rm ? `Take ${rm} out of the dictionary` : "Keep them all";
      };
      label();
      panel.onchange = label;
      panel.onclick = (e) => {
        if (e.target.closest(".dvp-x")) { closePanel(); return; }
        if (!e.target.closest(".dvu-go")) return;
        const keep = new Set($$(".dvu-keep:checked", panel).map((c) => +c.dataset.i)), rmI = new Set($$(".dvu-rm:checked", panel).map((c) => +c.dataset.i));
        const goBack = groups.filter((g, i) => !keep.has(i)), list = goBack.flatMap((g) => g.at);
        commit();
        if (list.length) {
          writeHebrew(list.map((r) => ({ a: r.a, b: r.b, he: r.lat, plain: true })), true);
          for (const g of goBack) tlog = tlog.filter((x) => !(x.he === g.he && x.lat === g.lat) || rows.some((o) => !list.includes(o) && o.he === g.he));
        }
        let out = 0;
        for (const i of rmI) {
          const g = groups[i], k = tlKey(g.lat); if (!k) continue;
          delete myTl[k]; if (TRANSLIT) TRANSLIT.mine = mineMap();
          const T = TRANSLIT, still = T ? findTranslit(g.lat, T, []).some((h) => h.a === 0) : true;
          if (still) myTl[k] = { lat: g.lat.replace(/\s+/g, " "), he: "", off: 1, t: Date.now() };   // (the automatic dictionary knows it: kept in English)
          out++;
        }
        if (out) saveMyTl();
        changed(); commit(); selAB = null; closePanel();
        toast([list.length ? `${list.length} back in English letters` : "", out ? `${out} out of your dictionary` : ""].filter(Boolean).join(" · ") || "Nothing changed");
      };
    };
    const HE_KEYS = ["קראטוןםפ", "שדגכעיחלךף", "זסבהנמצתץ"];
    const kbHTML = () => `<div class="dvm-kb" hidden dir="rtl">${HE_KEYS.map((r) => `<div>${[...r].map((c) => `<button type="button" data-k="${c}">${c}</button>`).join("")}</div>`).join("")}<div><button type="button" data-k="׳">׳</button><button type="button" data-k="״">״</button><button type="button" data-k="־">־</button><button type="button" data-k=" " class="dvm-sp">רווח</button><button type="button" data-k="⌫" aria-label="Delete">⌫</button></div></div>`;
    const kbTap = (e, inp) => {                                       // (Hebrew letters to tap, if the keyboard has none)
      const kt = e.target.closest(".dvm-kbt"); if (kt) { const kb = $(".dvm-kb", panel); kb.hidden = !kb.hidden; kt.setAttribute("aria-expanded", String(!kb.hidden)); return true; }
      const k = e.target.closest(".dvm-kb [data-k]"); if (!k) return false;
      const c = k.dataset.k, p = inp.selectionStart ?? inp.value.length, q = inp.selectionEnd ?? p;
      if (c === "⌫") { const p2 = p === q ? Math.max(0, p - 1) : p; inp.value = inp.value.slice(0, p2) + inp.value.slice(q); inp.setSelectionRange(p2, p2); }
      else { inp.value = inp.value.slice(0, p) + c + inp.value.slice(q); inp.setSelectionRange(p + c.length, p + c.length); }
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    };
    // what the lists would write for words in English letters: yours, the whole phrase, each word's spellings
    const tlSuggest = (lat, T) => {
      const sug = [], add = (h) => { h = (h || "").replace(/^[*!]/, "").trim(); if (h && HE_CHAR.test(h) && !sug.includes(h)) sug.push(h); };
      if (!T || !/[A-Za-z]/.test(lat)) return sug;
      const x = T.mine.get(tlKey(lat)); if (x && x.he) add(x.he);
      const hs = findTranslit(lat, T, []);
      if (hs.length) { let o = "", p = 0; for (const h of hs) { o += lat.slice(p, h.a) + h.he; p = h.b; } o += lat.slice(p); if (!/[A-Za-z]/.test(o)) add(o.replace(/\s+/g, " ")); }
      const ws = lat.match(/[A-Za-z'’`ʼ]+/g) || [];
      if (ws.length === 1) {
        const n = tlNorm(ws[0]), raw = ws[0].toLowerCase().replace(/['’`ʼ]/g, "");
        const ex = T.exm.get(raw); if (ex) add(ex.he);
        const mm = T.man.get(n); if (mm) add(mm.he);
        if (T.lt[raw]) add(T.lt[raw]);
        for (const h of (T.gen[n] || "").replace(/^[*!]/, "").split("|").slice(0, 6)) add(h);
      } else if (ws.length > 1) {
        const each = ws.map((w) => { const n = tlNorm(w), raw = w.toLowerCase().replace(/['’`ʼ]/g, ""); const ex = T.exm.get(raw), mm = T.man.get(n); return (ex && ex.he) || (mm && mm.he) || (T.gen[n] || "").replace(/^[*!]/, "").split("|")[0]; });
        if (each.every(Boolean)) add(each.join(" "));
      }
      return sug;
    };
    const reEsc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // each place the words stand as words: [a, b] in the text
    const placesOf = (find, cap) => {
      const ws = find.trim().split(/\s+/).filter(Boolean); if (!ws.length) return [];
      const L = "[\\p{L}\\p{M}\\p{N}]", re = new RegExp(`(?<!${L})${ws.map(reEsc).join("[\\s\\u00a0\\-־]+")}(?!${L})`, cap ? "gu" : "giu");
      live = richText(ed);
      return [...live.text.matchAll(re)].map((m) => [m.index, m.index + m[0].length]);
    };
    const openReplace = () => {
      live = richText(ed);
      const pre = selAB ? live.text.slice(selAB[0], selAB[1]).replace(/\s+/g, " ").trim().slice(0, 80) : "";
      const tok = showSheet(`<div class="dv-pick dvr">
          <div class="dv-pq">Replace words <span class="he">החלפת מילים</span></div>
          <label class="dvr-f"><span>Find</span><input type="text" class="dvr-find" dir="auto" value="${esc(pre)}" placeholder="A word — e.g. Shabbos" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="next" aria-label="The words to find"></label>
          <div class="dvr-n" aria-live="polite"></div>
          <label class="dvr-f"><span>With</span><span class="dvm-row"><input type="text" class="dvm-he dvr-to" dir="auto" lang="he" placeholder="עברית" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="What to write instead"><button type="button" class="dvm-kbt" aria-expanded="false" title="Hebrew letters to tap">⌨ א–ת</button></span></label>
          ${kbHTML()}
          <div class="dvm-sug"></div>
          <label class="dvm-opt dvr-keepl"><input type="checkbox" class="dvr-keep" checked> <span>Add to my dictionary — write it in Hebrew by itself from now on</span></label>
          <div class="dv-btns"><button type="button" class="dvr-ok" disabled>Replace</button><button type="button" class="dvr-one" hidden>Only this one</button><button type="button" class="dvp-x">Cancel</button><button type="button" class="dvr-dict">📖 Dictionary</button></div>
          <details class="dvr-reps" hidden><summary>Your replacements here <span class="he">ההחלפות כאן</span> <small class="dvr-repn"></small></summary>
            <p class="dv-note">Change one's Hebrew and every place it was written in it changes; ↺ puts it back in English letters.</p>
            <div class="dvr-list"></div>
            <label class="dvm-opt"><input type="checkbox" class="dvr-repdict" checked> Change my dictionary too</label></details>
        </div>`);
      const fIn = $(".dvr-find", panel), tIn = $(".dvr-to", panel), nEl = $(".dvr-n", panel), ok = $(".dvr-ok", panel), sugEl = $(".dvm-sug", panel), keepL = $(".dvr-keepl", panel);
      (pre ? tIn : fIn).focus();                     // (while the tap is still the user's: the iPad's keyboard comes up)
      let T = TRANSLIT, skip = null, hits = [], out = [], cap = false, tq = 0, autoTo = true;
      const findTxt = () => fIn.value.replace(/\s+/g, " ").trim();
      const mark = () => {
        if (!(window.CSS && CSS.highlights && typeof Highlight !== "undefined")) return;
        const rs = hits.map(([x, y]) => rangeAt(ed, live.nodes, x, y)).filter(Boolean);
        if (rs.length) CSS.highlights.set("dvfind", new Highlight(...rs)); else CSS.highlights.delete("dvfind");
      };
      const draw = () => {
        if (!sheetLive(tok)) return;
        const f = findTxt(), lat = /[A-Za-z]/.test(f) && !HE_CHAR.test(f);
        const sug = lat ? tlSuggest(f, T) : [];
        sugEl.innerHTML = sug.map((h) => `<button type="button" class="dvm-s" dir="rtl" lang="he">${esc(h)}</button>`).join("");
        if (autoTo) tIn.value = sug[0] || "";                  // (what the lists would write, until you type your own)
        const to = tIn.value.trim();
        cap = lat && T ? capOnly(f, T) : false;
        const all = f ? placesOf(f, cap) : [];
        hits = all.filter(([x, y]) => !(skip || []).some(([p, q]) => x < q && p < y)); out = all.filter((h) => !hits.includes(h));
        nEl.innerHTML = !f ? `<span class="dv-note">Type a word, or select it in the text first.</span>` : hits.length ? `Found <b>${hits.length}</b> time${hits.length === 1 ? "" : "s"}${out.length ? ` <span class="dv-note">· ${out.length} more in the English of a pasuk it quotes, left as ${out.length === 1 ? "it is" : "they are"}</span>` : ""}` : `<span class="dv-note">Not found${out.length ? " (only in the English of a pasuk it quotes)" : ""}.</span>`;
        ok.disabled = !hits.length || !to;
        ok.textContent = hits.length > 1 ? `Replace all ${hits.length}` : "Replace";
        const one = $(".dvr-one", panel); if (one) { one.hidden = hits.length < 2; one.disabled = ok.disabled; }
        keepL.hidden = !(lat && HE_CHAR.test(to) || lat && !to);
        $("span", keepL).textContent = `Add to my dictionary — write “${f.slice(0, 40) || "it"}” in Hebrew by itself from now on${cap ? " (with a capital)" : ""}`;
        mark();
      };
      draw();
      /* (the owner, 20 Dec 2026: "there should be the ability to edit all replacements in the dictionary page and the
         replace bar"): what was written in Hebrew from English letters here — each with its Hebrew to change, in
         every place at once (and in your dictionary), or ↺ back to English letters */
      let reps = [];
      const repsNow = () => {
        live = richText(ed); const t = live.text, rows = [], re = /\u2067([^\u2066-\u2069]+)\u2069/g; let m;
        while ((m = re.exec(t))) { const lg = [...tlog].reverse().find((x) => x.he === m[1] && !x.plain); if (lg) rows.push({ a: m.index, b: m.index + m[0].length, he: m[1], lat: lg.lat }); }
        const g = new Map();
        for (const r of rows) { const k = r.lat.toLowerCase() + "\u0000" + r.he; const x = g.get(k) || { lat: r.lat, he: r.he, at: [] }; x.at.push(r); g.set(k, x); }
        return [...g.values()].sort((x, y) => x.lat.localeCompare(y.lat));
      };
      const drawReps = () => {
        reps = repsNow(); const box = $(".dvr-reps", panel); if (!box) return;
        box.hidden = !reps.length; $(".dvr-repn", panel).textContent = reps.length ? String(reps.length) : "";
        $(".dvr-list", panel).innerHTML = reps.map((x, i) => `<div class="dvr-rep" data-i="${i}"><span dir="ltr" class="dvr-replat">${esc(x.lat)}</span><span class="dict-ar">→</span><input type="text" class="dvr-rephe dvm-he" dir="rtl" lang="he" value="${esc(x.he)}" aria-label="The Hebrew for ${esc(x.lat)}" autocomplete="off" spellcheck="false" enterkeyhint="done">${x.at.length > 1 ? `<small>×${x.at.length}</small>` : ""}<button type="button" class="dvr-repback" title="Back to English letters, everywhere here">↺</button></div>`).join("");
      };
      const repChange = (inp) => {
        const x = reps[+inp.closest(".dvr-rep").dataset.i]; if (!x) return;
        const to = inp.value.replace(/\s+/g, " ").trim();
        if (!to || to === x.he) { inp.value = x.he; return; }
        if (!HE_CHAR.test(to)) { toast("Type its Hebrew"); inp.value = x.he; return; }
        commit(); writeHebrew(x.at.map((r) => ({ a: r.a, b: r.b, he: to })), true);
        tlog = tlog.map((y) => (y.he === x.he && y.lat === x.lat ? Object.assign({}, y, { he: to }) : y));
        const dk = tlKey(x.lat);
        if ($(".dvr-repdict", panel).checked && dk) { myTl[dk] = { lat: x.lat.replace(/\s+/g, " "), he: to, cap: T ? capOnly(x.lat, T) : false, t: Date.now() }; saveMyTl(); }
        changed(); commit();
        toast(`${x.lat} → ${to}${x.at.length > 1 ? ` (${x.at.length} places)` : ""}`);
        drawReps();
      };
      drawReps();
      panel.onchange = (e) => { if (e.target.matches(".dvr-rephe")) repChange(e.target); };
      // (the lists and the pesukim's English, once: then counted again)
      (async () => {
        try {
          const sefs = src.filter((x) => x.k === "p").flatMap((x) => [x.s, ...(x.more || []).map((y) => y[0])]).concat([sef.value, onSefer({ ps: ptags })]);
          skip = await pasukEnSpans(live.text, src, qspans, sefs);
        } catch { skip = []; }
        T = await loadTranslit().catch(() => null);
        draw();
      })();
      panel.oninput = (e) => { if (e.target === tIn) autoTo = false; if (e.target === fIn || e.target === tIn) { clearTimeout(tq); tq = setTimeout(draw, e.target === fIn ? 180 : 60); } };
      panel.onkeydown = (e) => {
        if (e.key === "Escape") { closePanel(); return; }
        if (e.key !== "Enter") return;
        e.preventDefault();
        if (e.target.matches(".dvr-rephe")) { repChange(e.target); return; }
        if (e.target === fIn) { tIn.focus(); tIn.select(); } else if (e.target === tIn && !ok.disabled) ok.click();
      };
      panel.onclick = (e) => {
        if (kbTap(e, tIn)) return;
        if (e.target.closest(".dvp-x")) { closePanel(); return; }
        if (e.target.closest(".dvr-dict")) { openDict(); return; }
        const rb = e.target.closest(".dvr-repback");
        if (rb) {
          const x = reps[+rb.closest(".dvr-rep").dataset.i]; if (!x) return;
          commit(); writeHebrew(x.at.map((r) => ({ a: r.a, b: r.b, he: x.lat, plain: true })), true);
          tlog = tlog.filter((y) => !(y.he === x.he && y.lat === x.lat));
          changed(); commit(); toast(`“${x.lat}” back in English letters`); drawReps(); return;
        }
        const sg = e.target.closest(".dvm-s"); if (sg) { tIn.value = sg.textContent; autoTo = false; draw(); return; }
        if (e.target.closest(".dvr-one")) {
          // (the one selected, or the first from where the cursor is — the owner, 16 Dec 2026: "add options to replace only this one")
          clearTimeout(tq); draw();
          const to = tIn.value.trim().replace(/\s+/g, " "); if (!hits.length || !to) return;
          const c = caretAt(), at = selAB ? selAB[0] : c ? c[0] : 0;
          const h = hits.find(([x, y]) => selAB && x < selAB[1] && selAB[0] < y) || hits.find(([x]) => x >= at) || hits[0];
          commit(); writeHebrew([{ a: h[0], b: h[1], he: to, plain: !HE_CHAR.test(to) }]);
          closePanel(); selAB = null; $(".dv-linksel").disabled = true; toast("Replaced this one"); changed(); commit(); return;
        }
        if (!e.target.closest(".dvr-ok") || ok.disabled) return;
        clearTimeout(tq); draw();
        const f = findTxt(), to = tIn.value.trim().replace(/\s+/g, " "); if (!hits.length || !to) return;
        commit();
        const he = HE_CHAR.test(to);
        writeHebrew(hits.slice().sort((x, y) => x[0] - y[0]).map(([x, y]) => ({ a: x, b: y, he: to, plain: !he })));
        const keep = !keepL.hidden && $(".dvr-keep", panel).checked && he && /[A-Za-z]/.test(f);
        if (keep && tlKey(f)) { myTl[tlKey(f)] = { lat: f, he: to, cap, t: Date.now() }; saveMyTl(); }
        const n = hits.length; closePanel(); selAB = null; $(".dv-linksel").disabled = true;
        toast(`Replaced ${n === 1 ? "once" : `${n} times`}${keep ? " — and kept in your dictionary" : ""}`); changed(); commit();
      };
    };
    $(".dv-repl", app).addEventListener("click", openReplace);
    $(".dv-untl", app).addEventListener("click", openUntl);
    // your dictionary, in the sheet (the same as on its page — Account → My dictionary)
    const openDict = () => {
      showSheet(`<div class="dv-pick dvd"><div class="dvd-top"><div class="dv-pq">My dictionary <span class="he">המילון שלי</span></div><button type="button" class="dvp-x">Close</button></div><div class="dvd-box"></div></div>`);
      wireDict($(".dvd-box", panel), { sheet: true });
      panel.onclick = (e) => { if (e.target.closest(".dvd-top .dvp-x")) closePanel(); };
    };
    $(".dv-dict", app).addEventListener("click", openDict);
    // transliterated words → Hebrew (Shabbos → שבת, Bereishis → בראשית, Moshe → משה, vayomer Hashem el Moshe →
    // ויאמר ה' אל משה), after a look at the list
    // Hebrew words side by side (or with a comma between) are one run, in one right-to-left island: its words read in
    // order, and the English punctuation around it stays where it belongs
    const tlRuns = (chosen) => {
      const runs = [];
      for (const h of chosen) {
        const r = runs[runs.length - 1];
        // (only a space, a hyphen or a comma between — a stop, a colon or a semicolon ends a sentence or a clause, and the
        //  next Hebrew word starts an island of its own: "Eretz Yisroel. Rashi" stays two)
        if (r && /^[ \t\u00A0-]*,?[ \t\u00A0-]*$/.test(live.text.slice(r.b, h.a)) && !/\n/.test(live.text.slice(r.b, h.a))) { r.he += live.text.slice(r.b, h.a).replace(/-/g, " ").replace(/\s+/g, " ") + h.he; r.b = h.b; }
        else runs.push({ a: h.a, b: h.b, he: h.he });
      }
      return runs;
    };
    $(".dv-tlit", app).addEventListener("click", async () => {
      /* (the owner, 20 Dec 2026: "highlighting a block of text and clicking transliterate should replace all instances of
         words that are in the dictionary in that block"): with words selected, every one of them there the dictionaries
         know is written in Hebrew at once — no list to tick (⌥Z, with them selected, takes them back) */
      const sa = selAB && selAB[0] < selAB[1] ? selAB.slice() : null;
      const tok = showSheet(`<div class="dv-pick"><p class="dv-note dv-wait">Looking for words written in English letters…</p><div class="dv-btns"><button type="button" class="dvp-x">Cancel</button></div></div>`);
      panel.onclick = (e) => { if (e.target.closest(".dvp-x")) closePanel(); };
      let T, skip = [], hits;
      try {
        clearTimeout(timer); if (dirty) await detect();
        T = await loadTranslit();
        if (!sheetLive(tok)) return;
        if (!T) { panel.innerHTML = `<div class="dv-pick"><p class="dv-note">The list of transliterations couldn't be loaded — check the connection and try again.</p><div class="dv-btns"><button type="button" class="dvp-x">Close</button></div></div>`; return; }
        live = richText(ed);
        const sefs = src.filter((x) => x.k === "p").flatMap((x) => [x.s, ...(x.more || []).map((y) => y[0])]).concat([sef.value, onSefer({ ps: ptags })]);
        try { skip = await pasukEnSpans(live.text, src, qspans, sefs); } catch (e) { skip = []; }
        if (!sheetLive(tok)) return;
        live = richText(ed);
        hits = findTranslit(live.text, T, skip);
      } catch (err) {
        if (sheetLive(tok)) panel.innerHTML = `<div class="dv-pick"><p class="dv-note">Something went wrong looking for transliterations: ${esc(String((err && err.message) || err))}</p><div class="dv-btns"><button type="button" class="dvp-x">Close</button></div></div>`;
        return;
      }
      if (sa) {
        const inSel = hits.filter((h) => h.a >= sa[0] && h.b <= sa[1]);
        closePanel();
        if (!inSel.length) { toast("Nothing in the words selected is in the dictionary"); return; }
        commit(); writeHebrew(tlRuns(inSel)); selAB = null;
        toast(`Changed ${inSel.length} to Hebrew`); changed(); commit();
        return;
      }
      if (!hits.length) { panel.innerHTML = `<div class="dv-pick"><p class="dv-note">No transliterated words found. To change a word the lists don't know, use ⇄ Replace.</p><div class="dv-btns"><button type="button" class="dvp-x">Close</button></div></div>`; return; }
      const groups = new Map();
      for (const h of hits) { const k = `${h.lat.toLowerCase()}\u0000${h.he}`; const g = groups.get(k) || { lat: h.lat, he: h.he, n: 0, phrase: h.phrase, mine: h.mine }; g.n++; groups.set(k, g); }
      const list = [...groups.entries()].sort((a, b) => (b[1].phrase ? 1 : 0) - (a[1].phrase ? 1 : 0) || b[1].n - a[1].n || a[1].lat.localeCompare(b[1].lat));
      panel.innerHTML = `<div class="dv-pick"><div class="dv-pq">Write these in Hebrew? Untick any to keep as they are; tap the Hebrew to change it.</div>
          <div class="dvt-list">${list.map(([k, g], i) => `<div class="dvt-row"><label><input type="checkbox" checked data-i="${i}"> <span>${esc(g.lat)}</span></label> → <input type="text" class="dvt-he" dir="rtl" lang="he" data-i="${i}" value="${esc(g.he)}" size="${Math.max(4, g.he.length + 1)}" autocomplete="off" spellcheck="false" aria-label="Hebrew for ${esc(g.lat)}">${g.mine ? ` <span class="dv-tag">yours</span>` : ""}${g.phrase ? ` <span class="dv-tag">phrase</span>` : ""}${g.n > 1 ? ` <span class="dv-tag">×${g.n}</span>` : ""}</div>`).join("")}</div>
          <label class="dvm-opt"><input type="checkbox" class="dvt-keep" checked> Add the Hebrew I change to my dictionary — write those words that way from now on</label>
          <div class="dv-btns"><button type="button" class="dvt-ok">Change ${list.length === 1 ? "it" : `${list.length}`}</button><button type="button" class="dvp-x">Cancel</button></div></div>`;
      panel.onclick = (e) => {
        if (e.target.closest(".dvp-x")) { closePanel(); return; }
        if (!e.target.closest(".dvt-ok")) return;
        commit();
        const on2 = new Set(); $$(".dvt-row input[type=checkbox]", panel).forEach((c) => { if (c.checked) on2.add(list[+c.dataset.i][0]); });
        // the Hebrew changed by hand: used, and remembered if asked
        const typed = new Map(), keep = $(".dvt-keep", panel).checked;
        $$(".dvt-he", panel).forEach((x) => {
          const [k, g] = list[+x.dataset.i], v = x.value.trim().replace(/\s+/g, " ");
          if (!v || v === g.he || !HE_CHAR.test(v)) return;
          typed.set(k, v);
          if (keep && on2.has(k)) myTl[tlKey(g.lat)] = { lat: g.lat.replace(/\s+/g, " "), he: v, cap: capOnly(g.lat, T), t: Date.now() };
        });
        if (keep && typed.size) saveMyTl();
        live = richText(ed);
        const chosen = findTranslit(live.text, T, skip).filter((h) => on2.has(`${h.lat.toLowerCase()}\u0000${h.he}`)).map((h) => Object.assign({}, h, { he: typed.get(`${h.lat.toLowerCase()}\u0000${h.he}`) || h.he }));
        const runs = tlRuns(chosen);
        writeHebrew(runs);
        closePanel(); toast(runs.length ? `Changed ${chosen.length} to Hebrew` : "Nothing changed"); changed(); commit();
      };
    });
    // (no "Auto" switch: the Hebrew shown as quotes by itself is a pasuk's or a meforash's words — the sources found —
    //  marked faintly as you write; the owner, 17 Dec 2026)
    /* your dictionary as you write (the owner, 13 Dec 2026: "a personal dictionary where in the future this
       transliteration will automatically be turned to Hebrew"): words of yours written in English letters become their
       Hebrew as soon as they are finished (a space, a stop, a new line), and in what you paste or upload — a step of their
       own, so ↶ takes them back to English. Hebrew just before them, with only a space or a comma between, joins them in
       one right-to-left island, so the words read in order. (Account → My dictionary: on or off.) */
    const dictRuns = (lo, hi) => {
      live = richText(ed); const t = live.text, out = [];
      const nodeAt = (pos) => live.nodes.findIndex(([n, st]) => pos >= st && pos < st + n.data.length);
      for (const r of mineRuns(t, lo, hi)) {
        const prev = out[out.length - 1];
        if (prev && /^[ \t\u00A0]*[,;:]?[ \t\u00A0]*$/.test(t.slice(prev.b, r.a)) && nodeAt(prev.a) === nodeAt(r.a)) { prev.he += t.slice(prev.b, r.a).replace(/\s+/g, " ") + r.he; prev.b = r.b; continue; }
        const m = /\u2067([^\u2066-\u2069\n]*)\u2069([ \t\u00A0]*[,;:]?[ \t\u00A0]*)$/.exec(t.slice(0, r.a));
        if (m && (!prev || prev.b <= r.a - m[0].length) && nodeAt(r.a - m[0].length) === nodeAt(r.a)) out.push({ a: r.a - m[0].length, b: r.b, he: m[1] + m[2].replace(/\s+/g, " ") + r.he });
        else out.push(Object.assign({}, r));
      }
      return out;
    };
    const applyDict = (runs, caret) => {
      if (!runs.length) return false;
      commit();
      const shift = runs.filter((r) => caret != null && r.b <= caret).reduce((n, r) => n + r.he.length + 2 - (r.b - r.a), 0);
      const joined = writeHebrew(runs) || [];
      if (caret != null) { let c2 = caret + shift; c2 -= joined.filter((q) => q < c2).length; reselect(ed, c2, c2); }
      changed(); commit();
      return true;
    };
    // (nothing turns into Hebrew by itself as you type or paste — your dictionary is used when you tap Transliterations,
    //  for all of them at once: the owner, 18 Dec 2026)
    let pasteAt = null;
    $(".dvar-edit", app).addEventListener("paste", (e) => { if (ed.contains(e.target)) { const c = caretAt(); pasteAt = c ? Math.min(c[0], c[1]) : null; } }, true);
    // quoting the Hebrew by itself: after a paste (the paste handler has put it in by then), a file, and on saving
    const autoQ = () => false;                // (all the Hebrew isn't quoted by itself any more — only the sources' words, as they're found)
    /* Hebrew pasted into an English line — "(בראשית א, א) בראשית ברא…" — is a right-to-left island of its own, so its
       bracket stays at its right (the owner, 16 Dec 2026: "the reference bracket should be rightmost still") */
    const isolatePasted = (a, b) => {
      const L = richText(ed), t = L.text;
      const ls = t.lastIndexOf("\n", a - 1) + 1;
      if (!/[A-Za-z]/.test(t.slice(ls, a))) return false;                 // (nothing English before it on the line)
      const seg = t.slice(a, b), m = /[(\[]?\s*[\u05d0-\u05ea]/.exec(seg); if (!m) return false;
      const i = a + m.index;
      if (/[\u2066-\u2069]/.test(t.slice(Math.max(ls, i - 2), Math.min(b + 1, t.length)))) return false;   // (already one)
      let j = b; const nl = t.indexOf("\n", i); if (nl >= 0 && nl < j) j = nl;
      const lat = /[A-Za-z]/.exec(t.slice(i, j)); if (lat) j = i + lat.index;
      while (j > i && /\s/.test(t[j - 1])) j--;
      if (j <= i) return false;
      const r1 = rangeAt(ed, L.nodes, j, j), r0 = rangeAt(ed, L.nodes, i, i); if (!r0 || !r1) return false;
      r1.insertNode(document.createTextNode("\u2069")); r0.insertNode(document.createTextNode("\u2067"));
      ed.normalize(); fixIsoDirs(ed); return true;
    };
    ed.addEventListener("paste", () => setTimeout(() => {
      if (autoQ()) { changed(); commit(); }
      let c = caretAt();
      if (pasteAt != null && c && c[0] > pasteAt) { try { if (isolatePasted(pasteAt, c[0])) { const L = richText(ed), r = rangeAt(ed, L.nodes, c[0] + 2, c[0] + 2); if (r) { const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); } changed(); c = caretAt(); } } catch {} }
      // (what is pasted is kept as it was written — no transliterations put in by themselves; the owner, 18 Dec 2026)
      pasteAt = null;
    }, 0));
    $(".dv-file input", app).addEventListener("change", async (e) => {
      const file = e.target.files[0]; if (!file) return; e.target.value = "";
      const name = file.name.toLowerCase(); let html = "";
      try {
        if (name.endsWith(".docx")) html = await docxToHtml(await file.arrayBuffer());
        else if (name.endsWith(".rtf")) html = rtfToHtml(await file.text());
        else if (/\.html?$/.test(name)) html = sanitizeRich(await file.text());
        else { const t = await file.text(); html = /^\{\\rtf/.test(t) ? rtfToHtml(t) : looksHTML(t) ? sanitizeRich(t) : richFromText(t); }
      } catch { toast("That file couldn't be read — Word (.docx), RTF or text files work"); return; }
      if (!html) { toast("That file is empty"); return; }
      commit();
      const n0 = ed.textContent.trim() ? richText(ed).text.length : 0;
      if (n0) ed.insertAdjacentHTML("beforeend", html); else ed.innerHTML = html;
      if (!$("#dvTitle").value.trim()) { const h = richHolder(html).querySelector("h3"); $("#dvTitle").value = h ? h.textContent.trim() : file.name.replace(/\.[^.]+$/, ""); }
      autoQ(); changed(); commit();
      toast("File added");
    });
    /* saved as you write (the owner, 13 Dec 2026: "make an auto save for documents mid edit"): 2 s after you stop typing
       or change a detail, and when you leave the page or the app — quietly, into the dvar Torah itself (a new one as soon
       as it has a title, a Rabbi, a parsha or a sefer; before that, a draft kept on this device that comes back when you
       start a new one). "Undo all changes" puts back what it was when you opened it. Done finishes it: its sources looked
       for once more, its summary, its page. */
    /* one stuck bar: the editing tools (B I U, the tabs, Link, undo and redo) are part of the Back · Editing · Done bar at
       the top (the owner, 14 Dec 2026: "move to stuck top bar the editing stuck bar eg B I U, and undo and redo arrows")
       — always there, to the end of the page */
    const topBar = $(".dvar-edit .dvar-top", app);
    if (topBar) { topBar.insertBefore(tools, $(".dv-h", topBar)); topBar.appendChild(panel); }
    // (no moving of the bars with the iPad's keyboard: Safari keeps them itself, and moving them made them come loose
    //  and the page jump with each key — the owner, 14 and 16 Dec 2026)
    document.documentElement.style.removeProperty("--vv-top");
    if (topBar && window.ResizeObserver) new ResizeObserver(() => { if (topBar.isConnected) { $(".dvar-edit", app).style.setProperty("--dvtop-h", topBar.offsetHeight + "px"); syncScrollPad(); } }).observe(topBar);
    const titleEl = $("#dvTitle"), perekEl = $("#dvPerek"), pasukEl = $("#dvPasuk"), introEl = $("#dvIntro"), savedEl = $(".dv-saved", app), headEl = $(".dv-h", app), undoAllB = $(".dv-undoall", app);
    let saved = d, autoT = 0, lastSig = "", savedAt = 0, ready = false;
    const orig = d ? JSON.parse(JSON.stringify(d)) : null, openText = d ? d.text : null;
    const recNow = () => {
      live = richText(ed);
      const html = sanitizeRich(ed.innerHTML), text = textOfRich(html);
      const s2 = remapSrc(live.text, text, src).map((x) => { const o = Object.assign({}, x); delete o.q; return o; });
      const onv = { s: sef.value || "", ps: ptags.slice(), bk: bkTags(), c: numOf(perekEl.value), v: numOf(pasukEl.value), th: ths.slice(), chag: chags.slice(), mef: mefs.slice(), sf: sfs.map((x) => (x.at ? { id: x.id, at: x.at } : { id: x.id })), intro: introEl.checked };
      Object.keys(onv).forEach((k) => { if (!onv[k] || (Array.isArray(onv[k]) && !onv[k].length)) delete onv[k]; });
      const qs2 = remapSrc(live.text, text, qspans).map((x) => ({ a: x.a, b: x.b }));
      return { title: titleEl.value.trim(), rabbis: rabbis.slice(), on: onv, html, text, src: s2, qs: qs2, rej: [...rejected], fv: 7, hq: 1, tl: tlog.slice(-400) };
    };
    const sigOf = (r) => JSON.stringify([r.title, r.rabbis, r.on, r.html]);
    const hhmm = (t) => new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    // (the bar's own word for it is short — "Saved 23:40", "Not saved yet" — so it always fits and never moves the bar;
    //  the whole of it is at the end of the text)
    const showSaved = (txt, cls) => {
      if (savedEl) { savedEl.textContent = txt; savedEl.className = "dv-saved" + (cls ? " " + cls : ""); }
      if (headEl && ready) { headEl.textContent = cls === "ok" ? txt.replace(/^Saved · /, "Saved ") : cls === "busy" ? "Editing…" : cls === "draft" ? "Not saved yet" : txt.slice(0, 14); headEl.title = txt; headEl.className = "dv-h" + (cls ? " " + cls : ""); }
    };
    const write = (r) => {
      r.u = Date.now();
      if (saved) {
        Object.assign(saved, r);
        // (a sync brings in new copies of every dvar Torah: this one goes back in, as you have it now — else what you
        //  wrote after a sync was written to a copy no longer kept, and lost: "saving doesn't work sometimes")
        const k = divrei.findIndex((x) => x.id === saved.id);
        if (k < 0) divrei.push(saved); else if (divrei[k] !== saved) divrei[k] = saved;
      } else {
        saved = Object.assign({ id: r.u.toString(36) + Math.random().toString(36).slice(2, 6), t: r.u }, r); divrei.push(saved);
        if (ed.isConnected) history.replaceState(null, "", location.pathname + location.search + `#dvar-edit-${saved.id}`);
      }
      delete saved.rabbi; saveDivrei(); lastSig = sigOf(r); savedAt = r.u;
      try { localStorage.removeItem(DRAFT); localStorage.removeItem("tanach:dvdraft:new"); } catch {}
    };
    function autoSave(leaving) {
      clearTimeout(autoT); autoT = 0;
      if (!ready || (!ed.textContent.trim() && !titleEl.value.trim())) return;
      if (lightT) settle();
      let r; try { r = recNow(); } catch { return; }
      if (sigOf(r) === lastSig) { if (savedAt) showSaved(`Saved · ${hhmm(savedAt)}`, "ok"); return; }
      if (!canSave()) {
        try { localStorage.setItem(DRAFT, JSON.stringify(Object.assign({ t: Date.now() }, r))); } catch {}
        lastSig = sigOf(r); showSaved("Draft kept on this device — add a title to save it", "draft"); return;
      }
      write(r);
      if (leaving && openText !== r.text) { delete saved.summary; saveDivrei(); makeSummary(saved); }
      if (undoAllB) undoAllB.hidden = false;
      showSaved(`Saved · ${hhmm(savedAt)}`, "ok");
    }
    function autoSoon() { if (!ready) return; clearTimeout(autoT); autoT = setTimeout(() => autoSave(false), 2000); showSaved("Editing…", "busy"); }
    $(".dvar-edit", app).addEventListener("input", (e) => { if (!e.target.closest(".dv-panel, .sf-box") && e.target !== ed) autoSoon(); });
    $(".dvar-edit", app).addEventListener("change", (e) => { if (!e.target.closest(".dv-panel")) autoSoon(); });
    $(".dv-meta", app).addEventListener("click", (e) => { if (e.target.closest("button")) setTimeout(autoSoon, 0); });
    $("#dvSf").addEventListener("click", () => setTimeout(autoSoon, 0));
    // leaving — another page, the app put away, the tab closed: saved first
    const leave = () => { if (!ready) return; if (!document.body.contains(ed)) { window.removeEventListener("hashchange", leave); window.removeEventListener("pagehide", leave); document.removeEventListener("visibilitychange", hide); } autoSave(true); };
    const hide = () => { if (document.visibilityState === "hidden") autoSave(false); };
    window.addEventListener("hashchange", leave); window.addEventListener("pagehide", leave); document.addEventListener("visibilitychange", hide);
    if (undoAllB) undoAllB.addEventListener("click", () => {
      if (!confirmInline(undoAllB, "Undo all?")) return;
      clearTimeout(autoT); ready = false;
      if (orig) { Object.keys(saved).forEach((k) => delete saved[k]); Object.assign(saved, orig); { const k = divrei.findIndex((x) => x.id === saved.id); if (k < 0) divrei.push(saved); else divrei[k] = saved; } saveDivrei(); location.hash = `#dvar-${orig.id}`; }
      else if (saved) { divrei = divrei.filter((x) => x.id !== saved.id); saveDivrei(); location.hash = "#divrei-torah"; }
      toast(orig ? "Put back as it was" : "Discarded");
    });
    // (where you are: the cursor's line if it is on the screen, else the text at the top — for the page after Done)
    const hereNow = () => {
      const sl = getSelection(); let at = null;
      if (sl.rangeCount && ed.contains(sl.anchorNode)) { const r = sl.getRangeAt(0).cloneRange(); r.collapse(true); const b = rectOfRange(r), bar = topBar ? topBar.getBoundingClientRect().bottom : 0; if (b && b.top >= bar && b.bottom <= innerHeight) at = { pl: dvPlaceOf(ed, r.startContainer, r.startOffset), y: b.top }; }
      return at || dvTopPlace(ed);
    };
    let doneBusy = false;
    saves.forEach((b) => b.addEventListener("click", async () => {
      if (doneBusy) return; doneBusy = true;
      try {
      let here = null; try { here = hereNow(); } catch {}
      try { let tc = false; ed.querySelectorAll("h1, h2, h3, h4").forEach((h) => { if (titleCase(h)) tc = true; }); if (tc) changed(); const t2 = titleCaseStr(titleEl.value); if (t2 !== titleEl.value) titleEl.value = t2; } catch {}
      clearTimeout(timer); clearTimeout(autoT);
      // (finding the sources is given a few seconds — a slow connection never holds Done up)
      if (dirty) { try { await Promise.race([detect(), new Promise((res) => setTimeout(res, 4000))]); } catch {} }
      try { autoQ(); } catch {}
      if (rin.value.trim()) addRabbi(rin);
      if (!ed.textContent.trim() && !titleEl.value.trim() && !d && !saved) { ready = false; try { localStorage.removeItem(DRAFT); } catch {} location.hash = "#divrei-torah"; return; }   // (nothing written: nothing to keep)
      if (!ed.textContent.trim()) { toast("Write something first — or Delete it from its page"); ed.focus(); return; }
      const r = recNow(); write(r); ready = false;
      if (window.CSS && CSS.highlights) ["dvsrc", "dvman", "dvmention", "dvpick", "dvfind", "dvautoq", "dvsearch", "dvsearchcur"].forEach((k) => CSS.highlights.delete(k));
      if (openText !== r.text) { delete saved.summary; saveDivrei(); }
      // (the page, with the line you were at where it was on the screen)
      DV_GOTO = here && here.pl ? { id: saved.id, pl: here.pl, y: here.y, edit: false } : null;
      toast("Dvar Torah saved"); goNow(`#dvar-${saved.id}`);
      try { if (!saved.summary) makeSummary(saved); } catch {}        // an AI summary, where this site can ask Claude (inside Claude)
      } catch (err) {
        // (whatever went wrong, what you wrote is kept and you're taken to it)
        try { if (ed.textContent.trim() && canSave()) { write(recNow()); ready = false; toast("Dvar Torah saved"); goNow(`#dvar-${saved.id}`); return; } } catch {}
        toast("Couldn't finish — what you wrote is kept on this device"); console.error(err);
      } finally { doneBusy = false; }
    }));
    if (draft && !d) { toast("Your unsaved draft is back"); showSaved("Draft from before — kept on this device", "draft"); }
    try { if (mergeIsoEd().length) fixIsoDirs(ed); } catch {}
    /* Find (⌘F), the subheadings at the side and ↓ to the end (the owner, 16 Dec 2026) */
    const findHost = document.createElement("div"); findHost.hidden = true; if (topBar) topBar.appendChild(findHost);
    const dvFind = dvFindBar(findHost, () => ed);
    $(".dv-findb", app).addEventListener("click", () => dvFind.toggle());
    const aside = dvAside(app, ed, { onJump: (h) => { const r = document.createRange(); r.selectNodeContents(h); r.collapse(false); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); ed.focus({ preventScroll: true }); },
      toEnd: () => { const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); ed.focus({ preventScroll: true }); const b = ed.getBoundingClientRect(); window.scrollTo({ top: b.bottom + scrollY - innerHeight + 120, behavior: "smooth" }); } });
    let asideT = 0;
    ed.addEventListener("input", () => { clearTimeout(asideT); asideT = setTimeout(() => { aside.draw(); dvFind.refresh(); }, 400); });
    /* English typed is in the English face and size (the owner, 17 Dec 2026): a line's way of writing goes by its first
       letters — a line that was Hebrew and is now English is no longer held to right-to-left */
    ed.addEventListener("input", () => {
      const sl = getSelection(); if (!sl.rangeCount) return;
      const b = blockOf(sl.anchorNode); if (!b || b.hasAttribute("data-iso")) return;
      const dir = b.getAttribute("dir"); if (dir && dir !== "auto") b.setAttribute("dir", "auto");
    });
    // title case: the title when you leave it, a subheading when you leave it (or press Enter at its end)
    titleEl.addEventListener("blur", () => { const t = titleCaseStr(titleEl.value); if (t !== titleEl.value) { titleEl.value = t; autoSoon(); } });
    let inHead = null;
    document.addEventListener("selectionchange", function headLeft() {
      if (!document.body.contains(ed)) { document.removeEventListener("selectionchange", headLeft); return; }
      const sl = getSelection(), b = sl.rangeCount && ed.contains(sl.anchorNode) ? blockOf(sl.anchorNode) : null, h = b && /^H[1-6]$/.test(b.tagName) ? b : null;
      if (inHead && inHead !== h && inHead.isConnected && document.activeElement === ed) { const was = inHead; inHead = h; commit(); if (titleCase(was)) { changed(); commit(); } return; }
      inHead = h;
    });
    // ← Back: the page, at the same place
    $(".dvar-back", app).addEventListener("click", (e) => {
      if (!d) return;
      e.preventDefault(); autoSave(true);
      const tp = dvTopPlace(ed); DV_GOTO = tp ? { id: d.id, pl: tp.pl, y: tp.y, edit: false } : null; goNow(`#dvar-${d.id}`);
    });
    // from the page: the cursor where you tapped, that line where it was on the screen
    if (DV_GOTO && d && DV_GOTO.id === d.id && DV_GOTO.edit) {
      const g = DV_GOTO; DV_GOTO = null;
      if (g.title) { titleEl.focus({ preventScroll: true }); const r = titleEl.getBoundingClientRect(); window.scrollTo(0, Math.max(0, r.top + scrollY - g.y)); }
      else {
        const r = dvRangeAt(ed, g.pl);
        if (r) {
          ed.focus({ preventScroll: true });
          const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); lastRange = r.cloneRange();
          const put = () => { const b = rectOfRange(r); if (b) window.scrollTo(0, Math.max(0, b.top + scrollY - g.y)); };
          put(); requestAnimationFrame(() => { put(); caretSoon(false); });
        }
      }
    } else if (DV_GOTO && DV_GOTO.edit) DV_GOTO = null;
    setTimeout(() => { ready = true; lastSig = (() => { try { return sigOf(recNow()); } catch { return ""; } })(); }, 0);
    setTimeout(warmSkel, 400);
  }
  /* a pasuk you select in Scroll that a dvar Torah of yours quotes: a link to it, under the pasuk */
  function dtChip() {}                                   // (chips are now drawn with every pasuk: dtChipHTML)
  function dtChipHTML(s, c, v) {
    if (!divrei.length) return "";
    const ds = dtLinksFor([`p:${s}:${c}:${v}`]); if (!ds.length) return "";
    return `<div class="dt-chip no-copy">${ds.map((d) => `<button type="button" data-dt="${d.id}" title="A dvar Torah on this pasuk — tap for its summary">${iconScrollDoc}<span>${esc(dvTitle(d))}</span></button>`).join("")}</div>`;
  }
  /* ── AI summaries: written by Claude where this site can ask it (opened inside Claude: the artifact's "sample"
     capability), kept with the dvar Torah (d.summary) and shown on its page and in the popup from a pasuk ── */
  const SUM_BUSY = new Set();
  let SAMPLE = null;
  async function getSample() {
    if (SAMPLE !== null) return SAMPLE;
    try { SAMPLE = window.claude && typeof window.claude.use === "function" ? (await window.claude.use("sample")) || false : false; } catch { SAMPLE = false; }
    return SAMPLE;
  }
  async function makeSummary(d) {
    if (!d || SUM_BUSY.has(d.id) || !(d.text || "").trim()) return false;
    const sample = await getSample(); if (!sample) return false;
    SUM_BUSY.add(d.id); refreshSummary(d);
    const [oe] = onLabel(d.on), rb = rabbisOut(d);
    const prompt = `Summarise this dvar Torah for someone deciding whether to read it.
Write 2 to 4 sentences: the question or difficulty it starts from, the idea or answer it gives, and the main sources it brings (pesukim, meforshim, Chazal). Write in the language the dvar Torah is mostly written in (English or Hebrew), using names as it does. No heading, no preamble, no bullet points.

Title: ${dvTitleOut(d)}${rb.length ? `\nRabbi: ${rb.join(", ")}` : ""}${oe ? `\nOn: ${oe}` : ""}
--- the dvar Torah ---
${d.text.slice(0, 16000)}`;
    try {
      const r = await sample(prompt, { modelTier: "quick" });
      const t = (r && r.text || "").trim();
      if (t) { d.summary = { text: t, t: Date.now() }; saveDivrei(); }
    } catch (e) {
      if (e && e.code === "rate_limited") toast("Too many requests just now — try the summary again in a minute");
      else if (e && e.code === "not_granted") SAMPLE = false;
    } finally { SUM_BUSY.delete(d.id); refreshSummary(d); }
    return true;
  }
  function summaryHTML(d, can) {
    if (SUM_BUSY.has(d.id)) return `<div class="ds-h">Summary <span class="ai">AI</span></div><p class="ds-wait">Writing a summary…</p>`;
    if (d.summary && d.summary.text) return `<div class="ds-h">Summary <span class="ai">AI</span>${can ? `<button type="button" class="ds-make" data-id="${d.id}">Write again</button>` : ""}</div><p dir="auto">${esc(d.summary.text)}</p>`;
    if (can) return `<button type="button" class="ds-make ds-first" data-id="${d.id}">Write an AI summary</button>`;
    return "";
  }
  async function refreshSummary(d) {
    const can = !!(await getSample());
    for (const el of $$(`.dvar-sum[data-id="${d.id}"]`)) { el.innerHTML = summaryHTML(d, can); el.hidden = !el.innerHTML; }
  }
  document.addEventListener("click", (e) => { const b = e.target.closest(".ds-make"); if (!b) return; const d = divrei.find((x) => x.id === b.dataset.id); if (d) makeSummary(d); });
  /* the popup from a pasuk's chip: each dvar Torah on it — title, Rabbis, what it's on, its summary — and a way in */
  function dvarPopup(ids, full) {
    closeDvarPopup();
    const ds = ids.map((id) => divrei.find((x) => x.id === id)).filter(Boolean); if (!ds.length) return;
    // (from a link in another dvar Torah: every tag it has — what it's on (its parshiot, festival: the line above),
    // its themes, what it explains, an introduction — its date and how many sources it brings)
    const tags = (d) => {
      const on = d.on || {}, out = [];
      for (const id of [...dvTopics(d), ...dvMethods(d)]) out.push(`<a class="dc-tag dc-th${isTopic(themeOf(id)) ? " dc-tp" : ""}" href="#sheet-auto-theme-${id}" dir="auto" title="${isTopic(themeOf(id)) ? "Topic" : "Method"}">${esc(themeOf(id).name)}</a>`);
      for (const x of dvSf(d)) { const [le, lh] = sfLabel(x); out.push(`<a class="dc-tag dc-sf" href="#sheet-auto-sefer-${x.id}">📚 ${esc(le)}${lh !== le ? ` · <span class="he">${esc(lh)}</span>` : ""}</a>`); }
      for (const id of dvMef(d)) { const m = mefOf(id); if (m) out.push(`<a class="dc-tag" href="#sheet-auto-mef-${id}">Explains ${esc(m[1])} · <span class="he">${esc(m[2])}</span></a>`); }
      if (on.intro) out.push(`<span class="dc-tag">Introduction · <span class="he">פתיחה</span></span>`);
      return out.length ? `<div class="dc-tags dtp-tags">${out.join("")}</div>` : "";
    };
    const pop = document.createElement("div"); pop.className = "dt-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Dvar Torah");
    pop.innerHTML = `<div class="dtp-card">
        <button type="button" class="dtp-x" aria-label="Close">${iconX}</button>
        ${ds.map((d) => { const [oe, oh] = onLabel(full ? Object.assign({}, d.on, { sf: [] }) : d.on);
          return `<div class="dtp-one">
            <div class="dtp-t" dir="auto">${esc(dvTitle(d))}</div>
            ${dvRabbisOf(d).length && dvTitle(d) !== dvRabbisOf(d).join(" · ") ? `<div class="dtp-r" dir="auto">${dvRabbisOf(d).map(esc).join(" · ")}</div>` : ""}
            ${oe ? `<div class="dtp-on"><span class="en">${esc(oe)}</span> <span class="he">${esc(oh)}</span></div>` : ""}
            ${full ? tags(d) + `<div class="dtp-date">${esc(dvarDate(d.t))}${d.u && d.u !== d.t ? ` · edited ${esc(dvarDate(d.u))}` : ""}${(d.src || []).length ? ` · ${new Set((d.src || []).map(srcKey)).size} sources` : ""}</div>` : ""}
            <div class="dvar-sum" data-id="${d.id}"></div>
            ${d.summary ? "" : `<div class="dtp-open dv-prev">${dvPreviewHTML(d, 520)}</div>`}
            <a class="dtp-go" href="#dvar-${d.id}">Read the dvar Torah →</a>
          </div>`; }).join("")}
      </div>`;
    document.body.append(pop);
    ds.forEach((d) => refreshSummary(d));
    pop.addEventListener("click", (e) => { if (e.target === pop || e.target.closest(".dtp-x") || e.target.closest(".dtp-go") || e.target.closest(".dc-tag[href]")) closeDvarPopup(); });
  }
  /* a pasuk, a meforash or an introduction linked in a dvar Torah or a sheet: its words (Hebrew and English) in a popup,
     and from there beside what you're reading (the split pane) or full screen — which comes first is a setting */
  async function srcPopup(x, opts = {}) {
    closeDvarPopup();
    const more = x.k === "p" && x.more && x.more.length ? x.more[x.more.length - 1] : null;
    const it = x.k === "c" ? { k: "c", cid: x.cid, s: x.s, c: x.c, v: x.v, i: x.i } : x.k === "i" ? { k: "i", cid: x.cid, s: x.s, key: x.key, p: x.p || 0 }
      : Object.assign({ k: "p", s: x.s, c: x.c, v: x.v || 1 }, more && more[0] === x.s ? { c2: more[1], v2: more[2] } : {});
    const pop = document.createElement("div"); pop.className = "dt-pop src-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", srcLabel(x)[0]);
    pop.innerHTML = `<div class="dtp-card sp-card"><button type="button" class="dtp-x" aria-label="Close">${iconX}</button><p class="dv-note">טוען…</p></div>`;
    document.body.append(pop);
    const draw = () => {
      const d = sheetItemData(it, true), first = settings.linkOpen === "full" ? "full" : "split";
      const btn = (k) => k === "split" ? `<button type="button" class="sp-go sp-beside${first === "split" ? " sp-first" : ""}" data-open="split">${iconSplit}<span>Open beside</span></button>` : `<button type="button" class="sp-go sp-full${first === "full" ? " sp-first" : ""}" data-open="full">${iconFull}<span>Full screen</span></button>`;
      $(".sp-card", pop).innerHTML = `<button type="button" class="dtp-x" aria-label="Close">${iconX}</button>
        ${d ? `<div class="sp-head" dir="rtl"><span class="sh-badge">${esc(d.badge || "")}</span><span class="sp-loc">${esc(d.loc || d.ref || "")}</span>${d.refEn ? `<span class="sp-refen" dir="ltr">${esc(d.refEn)}</span>` : ""}</div>
          <div class="sp-body${it.k !== "p" ? " sp-comm" : ""}">${d.rows.map((r) => `<div class="sp-row">${r.n ? `<span class="sp-n">${esc(r.n)}</span>` : ""}<div class="sp-he" dir="rtl" lang="he">${r.he}</div>${r.en ? `<div class="sp-en" dir="ltr">${r.en}</div>` : ""}</div>`).join("")}</div>`
        : `<p class="dv-note">${esc(srcLabel(x)[0])} — couldn't be loaded.</p>`}
        ${opts.confirm ? `${opts.part ? `<p class="sp-parthint">To add only some of the words, select them first</p>` : ""}<div class="sp-acts sp-confirm"><button type="button" class="sp-go sp-first sp-ok">${opts.okLabel || "Confirm link"}</button><button type="button" class="sp-go sp-no">Cancel</button></div>`
          : `<div class="sp-acts">${d ? `<button type="button" class="sp-go sp-copy">${iconCopy}<span>Copy</span></button>` : ""}${first === "split" ? btn("split") + btn("full") : btn("full") + btn("split")}</div>`}
`;   // (which comes first is set in Settings — "Links in divrei Torah and sheets")
    };
    try { await sheetLoad([it]); } catch {}
    if (!pop.isConnected) return;
    draw();
    /* Copy: the whole of it, as the site copies — its reference, the Hebrew and (as Copying is set) the English (the owner,
       14 Dec 2026: "when tapping on a link opens a pasuk / meforash pop up it should allow you to copy the whole thing").
       What it needs is loaded now, so the copy itself happens inside the tap (iPhone). */
    const cm = it.k === "c" ? commMeta(it.cid) : null;
    const loads = Promise.allSettled([loadText(it.s), cm ? loadComm(it.cid, it.s) : null, cm && cm.enDir ? loadCommEn(it.cid, it.s) : null, cm && cm.midrash ? fetchJSON(msecUrl(it.s)) : null]);
    const units = () => {
      if (it.k === "c") return [{ kind: "comm", cid: it.cid, s: it.s, c: it.c, v: it.v, i: it.i, heSel: null, enSel: null }];
      if (it.k !== "p") return null;
      const b = INDEX.books[it.s], out = [], c2 = it.c2 || it.c, v2 = it.v2 || it.v;
      for (let c = it.c, v = it.v; (c < c2 || (c === c2 && v <= v2)) && out.length < 300;) {
        out.push({ kind: "verse", s: it.s, c, v, heSel: null, enSel: null });
        if (++v > ((b.verses || [])[c - 1] || 0)) { c++; v = 1; }
      }
      return out;
    };
    const copyAll = () => {
      const u = units();
      if (u) { try { copyBlocks(buildBlocks(u)); return; } catch {} }
      // (an introduction's paragraph: as shown)
      const card = $(".sp-card", pop), head = $(".sp-head", card), body = $(".sp-body", card); if (!body) return;
      const plain = [head ? head.innerText.trim() : "", ...$$(".sp-row", body).map((r) => r.innerText.trim())].filter(Boolean).join("\n\n");
      writeClipboard({ html: (head ? `<p dir="rtl"><b>${esc(head.innerText.trim())}</b></p>` : "") + body.innerHTML, plain }).then((ok) => toast(ok ? "Copied" : "Couldn't reach the clipboard"));
    };
    ["pointerdown", "mousedown"].forEach((ev) => pop.addEventListener(ev, (e) => { if (e.target.closest(".sp-ok")) e.preventDefault(); }));
    pop.addEventListener("click", (e) => {
      if (e.target === pop || e.target.closest(".dtp-x") || e.target.closest(".sp-no")) { closeDvarPopup(); if (opts.cancel) opts.cancel(); return; }
      if (e.target.closest(".sp-ok")) {
        let part = null;   // (the words selected in it, if any — kept through the tap: see the pointerdown below)
        if (opts.part) { const sl = getSelection(), he = sl.rangeCount && !sl.isCollapsed ? sl.anchorNode && (sl.anchorNode.nodeType === 1 ? sl.anchorNode : sl.anchorNode.parentElement).closest(".sp-he") : null; if (he && pop.contains(he)) part = sl.toString().replace(/\s+/g, " ").trim() || null; }
        closeDvarPopup(); opts.confirm(part); return;
      }
      if (e.target.closest(".sp-copy")) { copyAll(); return; }
      const lo = e.target.closest("[data-lo]"); if (lo) { settings.linkOpen = lo.dataset.lo; saveSettings(); draw(); return; }
      const go = e.target.closest("[data-open]"); if (!go) return;
      closeDvarPopup(); splitOpen(x, { full: go.dataset.open === "full" });
    });
  }
  function closeDvarPopup() { $$(".dt-pop").forEach((x) => x.remove()); }
  // (nothing behind a popup moves: a drag outside the popup's own scrolling text goes nowhere — iPad Safari passes it on)
  document.addEventListener("touchmove", (e) => {
    if (!document.querySelector(".dt-pop")) return;
    const sc = e.target.closest && e.target.closest(".sp-body, .dtp-card, .cmp-he, .cmp-en, .cmp-cols");
    if (!sc || sc.scrollHeight <= sc.clientHeight) e.preventDefault();
  }, { passive: false });
  document.addEventListener("wheel", (e) => {
    if (!document.querySelector(".dt-pop")) return;
    const sc = e.target.closest && e.target.closest(".sp-body, .dtp-card, .cmp-he, .cmp-en, .cmp-cols");
    if (!sc || sc.scrollHeight <= sc.clientHeight) e.preventDefault();
  }, { passive: false });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $(".dt-pop")) { closeDvarPopup(); e.stopImmediatePropagation(); } });
  document.addEventListener("click", (e) => { const b = e.target.closest(".dt-chip [data-dt], .pg-dt"); if (!b) return; e.preventDefault(); e.stopPropagation(); dvarPopup((b.dataset.dts || b.dataset.dt).split(",")); }, true);

  /* ── Find — the top bar's search box in Scroll (or Ctrl / ⌘ F). The owner: "search words in pesukim … should work
     across all of Nach and include Rashi and other Meforshim". What you type — Hebrew (vowels and cantillation don't
     matter) or English — is looked for in the pesukim of all of Tanach (data/search/he.json, en.json), in Rashi and in
     every other meforash (their Hebrew made plain, one file a sefer: data/search/c/<cid>/<slug>.json; their English
     in their own files), this sefer first; or in this sefer only. The results come in as they're found, in groups
     (Pesukim, then each meforash); a pasuk here is gone to in place, anything else opened where it is (Rashi in
     Scroll, other meforshim in Pages). Enter or ‹ › steps through this sefer's pesukim. ── */
  const FIND = { hits: [], i: -1, q: "", res: null, run: 0, scope: "all", pes: true, rashi: true, mef: true, show: {} };
  function findIndex(st) {
    if (st.findIdx) return st.findIdx;
    const t = st.text, rg = st.r.view === "parsha" ? st.r.p.range : null, out = [];
    t.he.forEach((ch, ci) => ch.forEach((h, vi) => {
      const c = ci + 1, v = vi + 1;
      if (rg && (c < rg[1] || (c === rg[1] && v < rg[2]) || c > rg[3] || (c === rg[3] && v > rg[4]))) return;
      const o = t.en === t.enM ? t.enJ : t.enM;          // (the other translation too, when it's loaded)
      out.push({ c, v, he: heNorm(htmlToText(h)), en: normEn(htmlToText((t.en[ci] || [])[vi] || "")), en2: o ? normEn(htmlToText((o[ci] || [])[vi] || "")) : "" });
    }));
    return (st.findIdx = out);
  }
  // a match starts a word — Hebrew allowing its prefix letters (ו, ש, then one of ה ב כ ל מ: "לך לך" finds ולך לך, not המלך לך)
  const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  /* English is matched without its punctuation and case (the owner, 12 Dec 2026: "typing in English in pasuk search
     doesn't work" — "said let there be light" missed 'said, “Let there'), and with the names people type (Moses,
     Egypt, God, the LORD) read as the site's English has them (Moshe, Mitzrayim, Elokim, Hashem): data/search/names.json
     = {JPS form: [site forms]}, from the names map the English was rewritten with, + the divine names. */
  const normEn = (t) => (t || "").toLowerCase().replace(/[’‘`´]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/(?<!\p{L})'|'(?!\p{L})/gu, " ").replace(/\s+/g, " ").trim();
  let EN_NAMES = null;
  const enNamesReady = () => (EN_NAMES ? Promise.resolve(EN_NAMES) : fetchJSON("data/search/names.json").then((d) => (EN_NAMES = d || {})).catch(() => (EN_NAMES = {})));
  /* English matching (the owner, 13 Dec 2026: "searching for English words in pesukim doesn't work very well" — it
     wanted the exact words of the translation, next to each other): enMatch(q) finds the words as typed next to each
     other (score 2), else every word somewhere in the pasuk or comment, in any order, little words (the, of, and…)
     left out (score 1). Each word in its forms — love finds loves, loved, loving; stop finds stopped; city cities;
     men man; honour honor — and the names as the site writes them (Moses → Moshe, the LORD → Hashem, Adonoy); the last
     word, still being typed, matches any word it starts. .test(s) on normEn text → 0 / 1 / 2. */
  const EN_STOPW = new Set("the a an of and to in on at by for with from that this these those is was are were be been as it its his her him he she they them their my your our i me we you us unto upon shall will would not all so then there which who whom what when thy thee thou ye hath doth art thine o".split(" "));
  // words that change their spelling (man men, went go, spoke speak), and a few that the translations say otherwise
  const EN_IRR = {};
  ["man men", "woman women", "child children", "brother brethren brothers", "foot feet", "tooth teeth", "ox oxen", "person people", "mouse mice",
    "say said says saith", "go went goes gone", "come came comes", "give gave given gives", "take took taken takes", "make made makes",
    "see saw seen sees", "bring brought brings", "send sent sends", "speak spoke spoken spake speaks", "weep wept weeps", "slay slew slain kill killed",
    "smite smote smitten strike struck", "beget begat begot fathered", "know knew known knows", "eat ate eaten eats", "flee fled flees", "sit sat sits",
    "stand stood stands", "rise rose arose risen", "fall fell fallen", "find found finds", "hear heard hears", "build built", "dwell dwelt dwelled lived",
    "neighbor neighbour fellow friend", "honor honour", "behold see", "spirit wind", "soul life", "covenant pact", "tabernacle mishkan", "sabbath shabbos shabbat",
  ].forEach((g) => { const w = g.split(" "); w.forEach((x) => (EN_IRR[x] = [...new Set([...(EN_IRR[x] || []), ...w.filter((y) => y !== x)])])); });
  // names people type for the people of Israel, as the site writes them
  const EN_MORE = { "children of israel": ["bnei yisrael", "israelites"], "sons of israel": ["bnei yisrael"], "people of israel": ["bnei yisrael", "people of yisrael"], "israelites": ["bnei yisrael"], "house of israel": ["house of yisrael", "beit yisrael"] };
  const EN_SUF = "(?:e|s|es|ed|d|ing|ings|er|ers|eth|est|ly|ness|ies|ied|y|'s|s')?";
  function stemEn(w) {
    if (w.length <= 3 || /'/.test(w)) return w;
    let t = w;
    if (/ies$/.test(t) && t.length > 4) t = t.slice(0, -3);
    else if (/ied$/.test(t) && t.length > 4) t = t.slice(0, -3);
    else if (/ing$/.test(t) && t.length > 5) t = t.slice(0, -3);
    else if (/eth$/.test(t) && t.length > 5) t = t.slice(0, -3);
    else if (/ed$/.test(t) && t.length > 4) t = t.slice(0, -2);
    else if (/(ss|us|is)$/.test(t)) return t;
    else if (/es$/.test(t) && t.length > 4) t = t.slice(0, -2);
    else if (/s$/.test(t)) t = t.slice(0, -1);
    else if (/ly$/.test(t) && t.length > 5) t = t.slice(0, -2);
    if (/([bdfgklmnprtvz])\1$/.test(t) && !/(ll|ss)$/.test(w.slice(0, t.length))) t = t.slice(0, -1);   // stopp → stop
    if (/[^aeiou]e$/.test(t) && t.length > 3) t = t.slice(0, -1);                                       // love → lov
    return t;
  }
  function enWordPat(w, last) {
    if (w.includes(" ")) return w.split(" ").map((x, i, a) => enWordPat(x, last && i === a.length - 1)).join(" ");
    const st = stemEn(w), d = st.slice(-1);
    let p = reEsc(st).replace(/ou?r$/, "ou?r").replace(/our(?=[a-z])/, "ou?r");
    return last ? `${p}[\\p{L}\\p{N}']*` : `${p}(?:${reEsc(d)})?${EN_SUF}(?![\\p{L}\\p{N}])`;
  }
  function enMatch(q) {
    const w = q.split(" ").filter(Boolean), toks = [];           // [{words, alts}] — a name of several words is one
    for (let i = 0; i < w.length; ) {
      let took = 0;
      if (EN_NAMES) for (let n = Math.min(4, w.length - i); n >= 1; n--) {
        const k = w.slice(i, i + n).join(" "), alt = EN_NAMES[k];
        if (alt && (n > 1 || alt.length)) { toks.push({ k, alts: [k, ...alt, ...(EN_MORE[k] || [])], name: true }); took = n; break; }
      }
      if (!took) for (let n = Math.min(4, w.length - i); n >= 2; n--) {
        const k = w.slice(i, i + n).join(" "), alt = EN_MORE[k];
        if (alt) { toks.push({ k, alts: [k, ...alt, ...((EN_NAMES && EN_NAMES[k]) || [])], name: true }); took = n; break; }
      }
      if (!took) { toks.push({ k: w[i], alts: [w[i], ...(EN_IRR[w[i]] || [])] }); took = 1; }
      i += took;
    }
    const pat = (t, last) => `(?:${[...new Set(t.alts)].map((a) => (t.name ? reEsc(a) + (last ? "[\\p{L}\\p{N}']*" : "(?:'s|s')?(?![\\p{L}\\p{N}])") : enWordPat(a, last))).join("|")})`;
    const B = "(?<![\\p{L}\\p{N}])";
    const phrase = new RegExp(`${B}(${toks.map((t, i) => pat(t, i === toks.length - 1)).join(" ")})`, "iu");
    const content0 = toks.filter((t) => t.name || !EN_STOPW.has(t.k)), content = content0.length ? content0 : toks, lastT = toks[toks.length - 1];
    const words = content.map((t) => new RegExp(`${B}(${pat(t, t === lastT)})`, "iu"));
    // the words in their order with at most three others between ("honour thy father" → "Honor your father")
    const nearRx = (k) => (content.length > 1 ? new RegExp(`${B}(${content.map((t) => pat(t, t === lastT)).join(`(?: [\\p{L}\\p{N}']+){0,${k}} `)})`, "iu") : null);
    const near = nearRx(3), near1 = nearRx(1);
    return {
      phrase, words,
      // 3: as typed · 2: in order, close together · 1–2: all of them somewhere (closer = higher) · 0: not there
      test(s) {
        if (phrase.test(s)) return 3;
        if (toks.length < 2) return 0;
        if (near && near.test(s)) return near1.test(s) ? 2.5 : 2;
        let lo = Infinity, hi = -1;
        for (const r of words) { const m = r.exec(s); if (!m) return 0; lo = Math.min(lo, m.index); hi = Math.max(hi, m.index + m[0].length); }
        return 1 + 1 / (2 + (hi - lo) / 40);
      },
      exec(s) { return phrase.exec(s) || (near && near.exec(s)) || (words.length && words[0].exec(s)); },
    };
  }
  const enRx = (q) => enMatch(q).phrase;
  const findRes = (he, en) => ({ he: he ? new RegExp(`(?:^| )ו?ש?[הבכלמ]?(${reEsc(he)})`) : null, en: en ? enMatch(en) : null });
  const findSplit = (q) => {
    const words = q.trim().split(/\s+/).filter(Boolean);
    return { he: heNorm(words.filter((w) => /[א-ת]/.test(w)).join(" ")), en: normEn(words.filter((w) => !/[א-ת]/.test(w)).join(" ")) };
  };
  // the English found, shown in its own words and punctuation with what matched marked
  function enNormMap(t) {
    let s = ""; const map = [], L = /[\p{L}\p{N}]/u;
    for (let i = 0; i < t.length; i++) {
      let ch = t[i].toLowerCase(); if ("’‘`´".includes(ch)) ch = "'";
      if (ch.length === 1 && (L.test(ch) || (ch === "'" && L.test(t[i - 1] || "") && L.test(t[i + 1] || "")))) { s += ch; map.push(i); }
      else if (s && s[s.length - 1] !== " ") { s += " "; map.push(i); }
    }
    return { s, map };
  }
  function enSnip(t, rx, n = 60) {
    t = t || ""; const { s: ns, map } = enNormMap(t);
    if (!rx) return esc(t.slice(0, n * 2)) + (t.length > n * 2 ? "…" : "");
    // the stretches to mark: the phrase, else each word wherever it is
    const spans = [], add = (re) => { const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"); let m; while ((m = g.exec(ns))) { const a0 = m.index + m[0].length - m[1].length; spans.push([a0, a0 + m[1].length]); if (!m[0].length) g.lastIndex++; } };
    if (rx.phrase) { if (rx.phrase.test(ns)) add(rx.phrase); else rx.words.forEach(add); } else add(rx);
    if (!spans.length) return esc(t.slice(0, n * 2)) + (t.length > n * 2 ? "…" : "");
    spans.sort((x, y) => x[0] - y[0]);
    const toT = ([a0, b0]) => [map[a0], map[Math.min(map.length - 1, b0 - 1)] + 1];
    const first = toT(spans[0]); let x = Math.max(0, first[0] - n), y = Math.min(t.length, first[1] + n * 1.6);
    if (x > 0) { const sp = t.indexOf(" ", x); if (sp > 0 && sp < first[0]) x = sp + 1; }
    if (y < t.length) { const sp = t.lastIndexOf(" ", y); if (sp > first[1]) y = sp; }
    let out = "", at = x;
    for (const sp of spans) {
      const [a, b] = toT(sp); if (a < at || b > y) continue;
      out += esc(t.slice(at, a)) + "<mark>" + esc(t.slice(a, b)) + "</mark>"; at = b;
    }
    return (x > 0 ? "… " : "") + out + esc(t.slice(at, y)) + (y < t.length ? " …" : "");
  }
  function findRun(q) {
    const st = readerState; if (!st || !st.text) return [];
    const { he, en } = findSplit(q); if (!he && !en) return [];
    const RX = findRes(he, en);
    const all = findIndex(st).filter((x) => !he || (x.he.includes(he) && RX.he.test(x.he)));
    if (!en) return all;
    const sc = (x) => Math.max(RX.en.test(x.en), x.en2 ? RX.en.test(x.en2) : 0);
    const scored = all.map((x) => [sc(x), x]), top = Math.max(0, ...scored.map((x) => x[0]));
    // (as typed if anywhere; else in order and close; else all of them anywhere) — in the order of the text
    return scored.filter(([v]) => v > 0 && (top >= 2 ? v >= Math.floor(top) : true)).map((x) => x[1]);
  }
  // the plain texts searched — kept while there's room (about 24 million letters), the oldest let go
  const SRCH = { mem: new Map(), size: 0 };
  /* the pesukim's English for searching: JPS, with Metsudah's in its sefarim when that is the translation chosen */
  async function srchEn() {
    const [E, M] = await Promise.all([srchGet("data/search/en.json"), settings.pasukEn !== "jps" ? srchGet("data/search/en-metsudah.json") : null]);
    return E && M ? Object.assign({}, E, M) : E;
  }
  /* both translations of the pesukim are searched (a pasuk is found in whichever has the words); the one chosen in
     Settings is tried first and shown when both have them */
  async function srchEnBoth() {
    const [J, M] = await Promise.all([srchGet("data/search/en.json"), srchGet("data/search/en-metsudah.json")]);
    const metsFirst = settings.pasukEn !== "jps";
    return (s, ci, vi) => {
      const j = J && J[s] ? ((J[s][ci] || [])[vi] || "") : "", m = M && M[s] ? ((M[s][ci] || [])[vi] || "") : "";
      return metsFirst ? [m, j].filter(Boolean) : [j, m].filter(Boolean);
    };
  }
  // the best of a pasuk's translations for the words: [score, text]
  function enBest(texts, RXen) {
    let best = [0, texts[0] || ""];
    for (const t of texts) { const sc = RXen.test(normEn(t)); if (sc > best[0]) best = [sc, t]; if (sc >= 3) break; }
    return best;
  }
  async function srchGet(url, plainEn) {
    if (SRCH.mem.has(url)) { const x = SRCH.mem.get(url); SRCH.mem.delete(url); SRCH.mem.set(url, x); return x.d; }
    let d;
    if (plainEn) {                                     // a meforash's English: its own file, made plain and lower case
      const raw = await fetchJSON(url).catch(() => null); if (!raw) return null;
      d = raw.map((ch) => (ch || []).map((v) => (v || []).map((x) => (x || "").replace(/<sup[^>]*>[\s\S]*?<\/sup>|<i class="footnote">[\s\S]*?<\/i>/g, "").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim())));
    } else {
      const r = await fetch(url).catch(() => null); if (!r || !r.ok) return null;
      d = await r.json();
    }
    const n = JSON.stringify(d).length;
    SRCH.mem.set(url, { d, n }); SRCH.size += n;
    for (const [k, x] of SRCH.mem) { if (SRCH.size < 24e6 || SRCH.mem.size <= 1) break; SRCH.mem.delete(k); SRCH.size -= x.n; }
    return d;
  }
  // a piece of text around what was found, the words found marked
  function findSnip(t, needle, n = 60, rx = null) {
    let at = t.indexOf(needle);
    if (rx) { const m = rx.exec(t); if (m) at = m.index + m[0].length - m[1].length; }
    if (at < 0) return esc(t.slice(0, n * 2));
    let a = Math.max(0, at - n), b = Math.min(t.length, at + needle.length + n);
    if (a > 0) { const sp = t.indexOf(" ", a); if (sp > 0 && sp < at) a = sp + 1; }
    if (b < t.length) { const sp = t.lastIndexOf(" ", b); if (sp > at + needle.length) b = sp; }
    return (a > 0 ? "… " : "") + esc(t.slice(a, at)) + "<mark>" + esc(t.slice(at, at + needle.length)) + "</mark>" + esc(t.slice(at + needle.length, b)) + (b < t.length ? " …" : "");
  }
  const FIND_CAP = 600;                                // (results kept a group — enough to look through)
  async function findAll(q) {
    const my = ++FIND.run, st = readerState, cur = st && st.slug;
    if (/[A-Za-z]/.test(q) && !EN_NAMES) { await enNamesReady(); if (my !== FIND.run) return; }
    const { he, en } = findSplit(q), RX = findRes(he, en);
    if ((!he || he.replace(/\s/g, "").length < 2) && (!en || en.length < 2)) { FIND.res = null; findPaint(); return; }
    const books = Object.keys(INDEX.books).filter((b) => !/maccabees/.test(b) || b === cur);
    const order = FIND.scope === "sefer" ? [cur].filter(Boolean) : [cur, ...books.filter((b) => b !== cur)].filter(Boolean);
    const res = FIND.res = { q, run: my, groups: [], busy: "", done: false };
    const stale = () => my !== FIND.run;
    let painted = 0; const paint = (force) => { if (force || Date.now() - painted > 300) { painted = Date.now(); findPaint(); } };
    /* the page stays smooth while more is found (the owner, 14 Dec 2026: "reduce lag when searching … you should still be
       able to scroll through those that have [been found]"): a break every 8 ms of work, and none of it while the list is
       being scrolled */
    let slice = performance.now();
    const breathe = async () => {
      if (performance.now() - slice < 12) return;
      await new Promise((r) => { const ch = new MessageChannel(); ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });   // (no timer's wait)
      while (Date.now() - (FIND.scrollAt || 0) < 220 && !stale()) await new Promise((r) => setTimeout(r, 120));
      slice = performance.now();
    };
    // the pesukim
    if (FIND.pes) {
      const g = { key: "p", en: "Pesukim", he: "פסוקים", items: [], n: 0 }; res.groups.push(g);
      res.busy = "Searching the pesukim…"; paint(true);
      const [HE, ENS, EN0] = await Promise.all([he ? fetchJSON("data/search/he.json").catch(() => null) : null, en ? srchEnBoth() : null, he && !en ? srchEn() : null]);
      if (stale()) return;
      const near = [];                                  // (the words next to each other come first, then all of them anywhere)
      for (const s of order) {
        await breathe(); if (stale()) return;
        const H = HE && HE[s]; if (he && !H) continue;
        const chs = H || INDEX.books[s].verses.map((n) => Array(n).fill(""));
        for (let ci = 0; ci < chs.length; ci++) { if (ci % 4 === 3) { await breathe(); if (stale()) return; } for (let vi = 0; vi < chs[ci].length; vi++) {
          const th = H ? H[ci][vi] || "" : "";
          if (he && !(th.includes(he) && RX.he.test(th))) continue;
          let sc = 3, te = EN0 && EN0[s] ? ((EN0[s][ci] || [])[vi] || "") : "";
          if (en) { [sc, te] = enBest(ENS(s, ci, vi), RX.en); if (!sc) continue; }
          g.n++; near.push([sc, { k: "p", s, c: ci + 1, v: vi + 1, he: th.replace(/ [פס]$/, ""), en: te }]);
        } }
      }
      g.items = near.sort((a, b) => b[0] - a[0]).slice(0, FIND_CAP).map((x) => x[1]);
      paint(true);
    }
    // the meforshim, Rashi first
    if (FIND.rashi || FIND.mef) {
      const idx = await fetchJSON("data/search/c/index.json").catch(() => null); if (stale()) return;
      const cids = COMMENTARIES.map((m) => m.id).filter((id) => idx && idx[id] && (id === "rashi" ? FIND.rashi : FIND.mef));
      // this sefer's meforshim first, then each meforash through the rest of Tanach
      const jobs = [];
      for (const cid of cids) if (cur && idx[cid].includes(cur) && order.includes(cur)) jobs.push([cid, cur]);
      for (const cid of cids) for (const s of order) if (s !== cur && idx[cid].includes(s)) jobs.push([cid, s]);
      const G = new Map();
      for (const cid of cids) { const m = commMeta(cid); const g = { key: cid, en: cmEn(m, cur), he: cmHe(m, cur), items: [], n: 0 }; G.set(cid, g); res.groups.push(g); }
      for (let k = 0; k < jobs.length; k++) {
        const [cid, s] = jobs[k], m = commMeta(cid);
        if (en && !m.enDir) continue;
        res.busy = `Searching ${cmEn(m, s)} — ${INDEX.books[s].en}… (${k + 1}/${jobs.length})`; paint();
        const [H, E] = await Promise.all([he ? srchGet(`data/search/c/${cid}/${s}.json`) : null, en ? srchGet(commEnUrl(cid, s), true) : null]);
        if (stale()) return;
        if ((he && !H) || (en && !E)) continue;
        const g = G.get(cid), chs = H || E;
        g.near = g.near || [];
        for (let ci = 0; ci < chs.length; ci++) { await breathe(); if (stale()) return; for (let vi = 0; vi < (chs[ci] || []).length; vi++) {
          const list = (chs[ci] || [])[vi] || [];
          for (let i = 0; i < list.length; i++) {
            const th = H ? ((H[ci] || [])[vi] || [])[i] || "" : "", te = E ? (((E[ci] || [])[vi] || [])[i] || "") : "";
            if (he && !(th.includes(he) && RX.he.test(th))) continue;
            const sc = en ? RX.en.test(normEn(te)) : 3; if (!sc) continue;
            g.n++; const it = { k: "c", cid, s, c: ci + 1, v: vi + 1, i, he: th, en: te };
            if (sc >= 3) { if (g.items.length < FIND_CAP) g.items.push(it); } else if (g.near.length < FIND_CAP * 4) g.near.push([sc, it]);
          }
        } }
        await breathe();
        if (stale()) return;
      }
    }
    for (const g of res.groups) if (g.near && g.near.length) { g.items = g.items.concat(g.near.sort((a, b) => b[0] - a[0]).map((x) => x[1])).slice(0, FIND_CAP); g.near = null; }
    res.busy = ""; res.done = true; paint(true);
  }
  function findItemHTML(g, x, k, he, en, RX, cur) {
    const work = x.k === "c" && x.cid === "midrash" && x.s !== cur ? ` <span class="fl-w">${esc(cmEn(commMeta("midrash"), x.s))}</span>` : "";
    const ref = `<span class="he">${esc(refHe(x.s, x.c, x.v))}</span> <span class="en">${esc(INDEX.books[x.s].en)} ${x.c}:${x.v}</span>${work}`;
    return `<button type="button" data-g="${esc(g.key)}" data-k="${k}"><span class="fl-ref">${ref}</span>${x.he ? `<span class="fl-he">${findSnip(x.he, he || "\u0000", 60, RX.he)}</span>` : ""}${x.en ? `<span class="fl-en">${en ? enSnip(x.en, RX.en, 60) : esc(x.en.slice(0, 120)) + (x.en.length > 120 ? "…" : "")}</span>` : ""}</button>`;
  }
  const findGrpHead = (g) => `<span class="en">${esc(g.en)}</span> <span class="he">${esc(g.he)}</span> <small>${g.n}${g.n > g.items.length ? ` (the first ${g.items.length})` : ""}</small>`;
  /* while the search goes on, what is new is added to the list as it stands — nothing redrawn under the reader's finger;
     the list is drawn whole when the words change and once at the end */
  function findPaintMore(list, res) {
    const bodyEl = list.querySelector(".fl-body");
    if (list.hidden || !bodyEl || bodyEl.dataset.run !== String(res.run) || res.done) return false;
    const { he, en } = findSplit(res.q), RX = findRes(he, en), cur = readerState && readerState.slug;
    let busy = bodyEl.querySelector(".fl-busy");
    if (!busy) { busy = document.createElement("div"); busy.className = "fl-more fl-busy"; bodyEl.appendChild(busy); }
    for (const g of res.groups) {
      if (!g.n || !g.items.length) continue;
      let el = bodyEl.querySelector(`.fl-grp[data-key="${g.key}"]`);
      if (!el) { el = document.createElement("div"); el.className = "fl-grp"; el.dataset.key = g.key; el.innerHTML = `<div class="fl-gh"></div>`; bodyEl.insertBefore(el, busy); }
      const gh = el.querySelector(".fl-gh"), h = findGrpHead(g); if (gh.innerHTML !== h) gh.innerHTML = h;
      const shown = FIND.show[g.key] || 12, have = el.querySelectorAll("button[data-k]").length, upto = Math.min(shown, g.items.length);
      let more = el.querySelector(".fl-showmore");
      if (upto > have) {
        let add = ""; for (let k = have; k < upto; k++) add += findItemHTML(g, g.items[k], k, he, en, RX, cur);
        if (more) more.insertAdjacentHTML("beforebegin", add); else el.insertAdjacentHTML("beforeend", add);
      }
      more = el.querySelector(".fl-showmore");
      if (g.items.length > shown) {
        if (!more) { el.insertAdjacentHTML("beforeend", `<button type="button" class="fl-showmore" data-more="${esc(g.key)}"></button>`); more = el.querySelector(".fl-showmore"); }
        const t = `Show ${Math.min(50, g.items.length - shown)} more`; if (more.textContent !== t) more.textContent = t;
      } else if (more) more.remove();
    }
    if (busy.textContent !== (res.busy || "")) busy.textContent = res.busy || "";
    const total = res.groups.reduce((t, g) => t + g.n, 0);
    $("#findN").textContent = FIND.i >= 0 && FIND.hits.length ? `${FIND.i + 1} / ${FIND.hits.length}` : total ? String(total) : "";
    return true;
  }
  function findPaint() {
    const list = $("#findList"); if (!list) return;
    const res = FIND.res, q = $("#findQ").value, cur = readerState && readerState.slug;
    if (res && q.trim() && res.q === q && findPaintMore(list, res)) return;
    const chip = (key, on, en, title) => `<button type="button" class="fl-chip${on ? " on" : ""}" data-opt="${key}" aria-pressed="${on}" title="${title}">${en}</button>`;
    const opts = `<div class="fl-opts">
        <span class="fl-seg">${chip("all", FIND.scope === "all", "All of Tanach", "Search all of Tanach")}${chip("sefer", FIND.scope === "sefer", "This sefer", "Search only this sefer")}</span>
        <span class="fl-seg">${chip("pes", FIND.pes, "Pesukim", "The pesukim")}${chip("rashi", FIND.rashi, "Rashi", "Rashi")}${chip("mef", FIND.mef, "Meforshim", "Every other meforash")}</span>
      </div>`;
    if (!q.trim()) { list.hidden = true; $("#findN").textContent = ""; return; }
    let body = "";
    if (!res) body = `<div class="fl-more">Type a little more…</div>`;
    else {
      const { he, en } = findSplit(res.q), RX = findRes(he, en);
      for (const g of res.groups) {
        if (!g.n && res.done) continue;
        if (!g.n) continue;
        const shown = FIND.show[g.key] || 12;
        body += `<div class="fl-grp" data-key="${esc(g.key)}"><div class="fl-gh">${findGrpHead(g)}</div>` +
          g.items.slice(0, shown).map((x, k) => findItemHTML(g, x, k, he, en, RX, cur)).join("") + (g.items.length > shown ? `<button type="button" class="fl-showmore" data-more="${esc(g.key)}">Show ${Math.min(50, g.items.length - shown)} more</button>` : "") + `</div>`;
      }
      const total = res.groups.reduce((t, g) => t + g.n, 0);
      if (!body && res.done) body = `<div class="fl-more">${FIND.scope === "sefer" ? "Nothing in this sefer has that." : "Nothing in Tanach or the meforshim has that."}</div>`;
      if (res.busy) body += `<div class="fl-more fl-busy">${esc(res.busy)}</div>`;
      $("#findN").textContent = FIND.i >= 0 && FIND.hits.length ? `${FIND.i + 1} / ${FIND.hits.length}` : total ? String(total) : res.done ? "0" : "";
    }
    const top = list.querySelector(".fl-body") ? list.querySelector(".fl-body").scrollTop : 0;
    list.innerHTML = opts + `<div class="fl-body" data-run="${res ? res.run : ""}">${body}</div>`;
    const fb = list.querySelector(".fl-body"); fb.scrollTop = top;
    fb.addEventListener("scroll", () => { FIND.scrollAt = Date.now(); }, { passive: true });
    fb.addEventListener("touchmove", () => { FIND.scrollAt = Date.now(); }, { passive: true });
    list.hidden = false;
  }
  // (English found without regard to capitals: marked in the text as written)
  function findSnipCI(t, needle, n = 60, rx = null) {
    const lo = t.toLowerCase(); let at = lo.indexOf(needle);
    if (rx) { const m = rx.exec(t); if (m) at = m.index + m[0].length - m[1].length; }
    if (at < 0) return esc(t.slice(0, n * 2));
    let a = Math.max(0, at - n), b = Math.min(t.length, at + needle.length + n);
    if (a > 0) { const sp = t.indexOf(" ", a); if (sp > 0 && sp < at) a = sp + 1; }
    if (b < t.length) { const sp = t.lastIndexOf(" ", b); if (sp > at + needle.length) b = sp; }
    return (a > 0 ? "… " : "") + esc(t.slice(a, at)) + "<mark>" + esc(t.slice(at, at + needle.length)) + "</mark>" + esc(t.slice(at + needle.length, b)) + (b < t.length ? " …" : "");
  }
  function openFind() {
    if (!document.body.classList.contains("scroll-reader")) return;
    const box = $("#findBox"); box.hidden = false; document.body.classList.add("finding");
    const q = $("#findQ"); q.focus(); q.select();
    if (q.value.trim() && FIND.res && FIND.res.q === q.value) findPaint();
  }
  function closeFind() {
    const box = $("#findBox"); if (!box) return;
    box.hidden = true; $("#findList").hidden = true; document.body.classList.remove("finding");
    if (window.CSS && CSS.highlights) CSS.highlights.delete("find");
  }
  // a pasuk of this sefer: there in place; the words marked, its highlight fading
  function findGo(k) {
    const st = readerState, x = FIND.hits[k]; if (!st || !x) return;
    FIND.i = k; $("#findN").textContent = `${k + 1} / ${FIND.hits.length}`; $("#findList").hidden = true;
    findHere(st.slug, x.c, x.v);
  }
  function findHere(s, c, v) {
    const st = readerState; if (!st) return false;
    let row = $(`#v-${s}-${c}-${v}`);
    if (!row && win.sefer() && st.slug === s) row = win.bring(c, () => $(`#v-${s}-${c}-${v}`));
    if (!row) return false;
    selectVerse(s, c, v, { scroll: true });
    if (win.sefer()) win.above();
    win.note(); trackPosition(true);
    row.classList.remove("flash"); void row.offsetWidth; row.classList.add("flash");
    markFind(row, $("#findQ").value);
    return true;
  }
  // a result: a pasuk here, or anywhere else (and a comment) opened where it is, the words marked when it's there
  function findOpen(x) {
    $("#findList").hidden = true;
    const q = $("#findQ").value, st = readerState;
    if (x.k === "p" && st && st.slug === x.s && !PG && findHere(x.s, x.c, x.v)) return;
    FIND.keep = x.k === "p" || x.cid === "rashi";
    openSource(x.k === "p" ? { s: x.s, c: x.c, v: x.v } : { s: x.s, c: x.c, v: x.v, cid: x.cid, i: x.i });
    const sel = x.k === "p" ? `#v-${x.s}-${x.c}-${x.v}` : `.cu[data-kind="comm"][data-cid="${x.cid}"][data-s="${x.s}"][data-c="${x.c}"][data-v="${x.v}"][data-i="${x.i}"]`;
    const t0 = Date.now();
    (function wait() {
      const el = $(sel);
      if (el) { setTimeout(() => markFind(el, q), 350); return; }
      if (Date.now() - t0 < 6000) setTimeout(wait, 150);
    })();
  }
  /* the words found, marked in the pasuk or the comment (Custom Highlight API; vowels and cantillation are skipped over) */
  function markFind(row, q) {
    if (!window.CSS || !CSS.highlights || typeof Highlight === "undefined") return;
    const ranges = [];
    const mark = (el, needle, heb) => {
      if (!el || !needle) return;
      const map = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let str = "", n;
      while ((n = walker.nextNode())) for (let i = 0; i < n.data.length; i++) {
        let ch = n.data[i];
        if (heb) { if (/[֑-ׇ]/.test(ch) && ch !== "־") continue; if (/[״"׳'`]/.test(ch)) continue; if (!/[א-ת]/.test(ch)) ch = " "; }
        else ch = ch.toLowerCase();
        if (ch === " " && str.endsWith(" ")) continue;
        str += ch; map.push([n, i]);
      }
      let at = str.indexOf(needle);
      while (at >= 0) {
        const r = document.createRange(), a = map[at], b = map[at + needle.length - 1];
        r.setStart(a[0], a[1]); r.setEnd(b[0], b[1] + 1); ranges.push(r);
        at = str.indexOf(needle, at + needle.length);
      }
    };
    const { he, en } = findSplit(q);
    const heEl = row.matches(".cu") ? row.querySelector(".cu-he, .c-he, .r-he, [lang=he]") || row : $(".v-he", row);
    const enEl = row.matches(".cu") ? row.querySelector(".cu-en, .c-en, .r-en") : $(".v-en", row);
    mark(heEl, he, true);
    mark(enEl, en, false);
    if (ranges.length) CSS.highlights.set("find", new Highlight(...ranges)); else CSS.highlights.delete("find");
  }
  function wireFind() {
    let t = 0, t2 = 0;
    $("#findOpen").addEventListener("click", () => ($("#findBox").hidden ? openFind() : closeFind()));
    $("#findClose").addEventListener("click", closeFind);
    const go = (v) => { FIND.hits = findRun(v); FIND.i = -1; FIND.show = {}; clearTimeout(t2); if (!v.trim()) { FIND.res = null; findPaint(); return; } findPaint(); t2 = setTimeout(() => findAll(v), 120); };
    $("#findQ").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => go(e.target.value), 260); });
    $("#findQ").addEventListener("focus", (e) => { if (e.target.value.trim() && FIND.res) findPaint(); });
    $("#findQ").addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); clearTimeout(t); if (FIND.i < 0) FIND.hits = findRun(e.target.value); if (FIND.hits.length) findGo((FIND.i + (e.shiftKey ? -1 : 1) + FIND.hits.length) % FIND.hits.length); else if (!FIND.res || FIND.res.q !== e.target.value) go(e.target.value); }
      if (e.key === "Escape") { e.preventDefault(); closeFind(); }
    });
    $("#findList").addEventListener("click", (e) => {
      const o = e.target.closest("[data-opt]");
      if (o) {
        const k = o.dataset.opt;
        if (k === "all" || k === "sefer") FIND.scope = k; else FIND[k] = !FIND[k];
        FIND.show = {}; findPaint(); findAll($("#findQ").value); return;
      }
      const m = e.target.closest("[data-more]"); if (m) { FIND.show[m.dataset.more] = (FIND.show[m.dataset.more] || 12) + 50; findPaint(); return; }
      const b = e.target.closest("[data-g]"); if (!b || !FIND.res) return;
      const g = FIND.res.groups.find((x) => x.key === b.dataset.g), x = g && g.items[+b.dataset.k];
      if (x) findOpen(x);
    });
    $$(".find-step").forEach((b) => b.addEventListener("click", () => { if (!FIND.hits.length) return; findGo((FIND.i + +b.dataset.d + FIND.hits.length) % FIND.hits.length); }));
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "f" || e.key === "F") && document.body.classList.contains("scroll-reader")) { e.preventDefault(); openFind(); }
    });
    // (a tap outside the box and its list folds the list away)
    document.addEventListener("pointerdown", (e) => { if (!$("#findList").hidden && !e.target.closest("#findBox")) $("#findList").hidden = true; });
  }

  /* ───────── Home ───────── */
  function renderHome() {
    leavePages();
    document.title = "Tanach Reader — Home";
    setPicker(null);
    const last = store.get("last", null);
    const app = $("#app");
    const parshaByBook = {};
    INDEX.parshiot.forEach((p) => (parshaByBook[p.range[0]] ||= []).push(p));
    const head = (en, he) => `<div class="section-head"><h2>${esc(en)}</h2><span class="he">${esc(he)}</span></div>`;

    app.innerHTML = `
      <div class="home">
        <div class="home-date heb-date" dir="rtl" aria-label="Today's Hebrew date"></div>
        <section class="hero">
          <h1>תנ״ך</h1>
          <p class="sub">Torah<span class="dot">·</span>Nevi'im<span class="dot">·</span>Ketuvim</p>
          <p class="intro">The whole Tanach — Hebrew with vowels and cantillation, next to the English and Rashi. Start anywhere below.</p>
          <div class="home-tools">
            <a href="#favourites">${iconStar}<span>Favourites</span></a>
            <a href="#divrei-torah">${iconScrollDoc}<span>Divrei Torah</span></a>
            <a href="#account">${iconUser}<span>${acct ? esc(acct.email) : "Account"}</span></a>
            <button type="button" data-hsearch><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>Find a sefer, parsha or pasuk</span></button>
            <button type="button" data-hsettings><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>Settings</span></button>
          </div>
          <a class="hero-link" href="#offline"><svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M10 3v9m0 0l-3.5-3.5M10 12l3.5-3.5M4 15.5h12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg> Download for offline reading · <span class="he">הורדה</span></a>
        </section>

        <section class="section" id="weekSec">${head("This week · Israel", "פרשת השבוע")}<div id="weekSlot" class="week-slot"></div></section>

        ${last && last.s ? `<section class="section">${head("Continue reading", "המשך קריאה")}<div id="continueSlot" class="pcards one"></div></section>` : ""}

        <section class="section">
          <div class="lib-links">
            <a class="lib-link" href="#favourites">${iconStar}<span class="en">Favourites</span><span class="he">מועדפים</span><small>${favourites.length}</small></a>
            <a class="lib-link" href="#divrei-torah">${iconScrollDoc}<span class="en">Divrei Torah</span><span class="he">דברי תורה</span><small>${divrei.length}</small></a>
          </div>
        </section>

        <section class="section">
          ${head("Bookmarks", "סימניות")}
          <div id="bmList"></div>
        </section>

        <section class="section">
          ${head("Torah", "תורה")}
          <div class="pgrid">
            ${Object.entries(parshaByBook).map(([slug, ps]) => `
              <div class="pcol">
                <button type="button" class="col-head as-btn" data-book="${slug}" title="Open ${esc(book(slug).en)}"><span class="en">${esc(book(slug).en)}</span><span class="he">${esc(book(slug).he)}</span></button>
                ${ps.map((p) => `<a class="lrow" href="#parsha-${p.id}"><span class="en">${esc(p.en)}</span><span class="he">${esc(p.he)}</span></a>`).join("")}
              </div>`).join("")}
          </div>
        </section>

        <div class="sgrid">
          ${INDEX.sections.filter((sec) => sec.id !== "torah").map((sec) => `
            <section class="section scol">
              ${head(sec.en, sec.he)}
              ${sec.groups.map((g) => `
                ${g.en ? `<div class="group-label"><span class="en">${esc(g.en)}</span><span class="he">${esc(g.he)}</span></div>` : `<div class="group-gap"></div>`}
                <div class="brows">
                  ${g.books.map((s) => `<button class="lrow" type="button" data-book="${s}"><span class="en">${esc(book(s).en)}</span><span class="he">${esc(book(s).he)}</span></button>`).join("")}
                </div>`).join("")}
            </section>`).join("")}
        </div>
      </div>`;
    renderWeek(); showHebDate();
    renderContinue(last);
    renderSaved();
    $$("[data-book]", app).forEach((b) => b.addEventListener("click", () => openPicker(b.dataset.book)));
    $("[data-hsearch]", app).addEventListener("click", () => $("#searchBtn").click());
    $("[data-hsettings]", app).addEventListener("click", () => openSettings());
    window.scrollTo(0, 0);
  }

  /* ── the Hebrew date as it is in Israel: a new day begins at nightfall (tzeit hakochavim) — the sun 8.5° below the
     horizon in Jerusalem (the owner, 6 Dec 2026; the usual almanac sunrise/sunset equation with that zenith). Shown
     beside the logo and at the top of Home, and it decides when "This week" moves on: once Shabbat goes out, the next
     week's parsha. ── */
  const IL_LAT = 31.778, IL_LON = 35.235;
  const ilYMD = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
  const addDay = (ymd, n) => { const d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  function sunsetUTC(ymd, zenith = 90.833) {
    const [y, m, dd] = ymd.split("-").map(Number), rad = Math.PI / 180;
    const N = Math.round((Date.UTC(y, m - 1, dd) - Date.UTC(y, 0, 0)) / 864e5), lngHour = IL_LON / 15, t = N + (18 - lngHour) / 24;
    const M = 0.9856 * t - 3.289;
    let L = (M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634 + 720) % 360;
    let RA = (Math.atan(0.91764 * Math.tan(L * rad)) / rad + 720) % 360;
    RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
    const sinDec = 0.39782 * Math.sin(L * rad), cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(zenith * rad) - sinDec * Math.sin(IL_LAT * rad)) / (cosDec * Math.cos(IL_LAT * rad));
    const H = Math.acos(Math.max(-1, Math.min(1, cosH))) / rad / 15;
    const UT = ((H + RA - 0.06571 * t - 6.622 - lngHour) % 24 + 24) % 24;
    return Date.UTC(y, m - 1, dd) + UT * 36e5;
  }
  const nightfall = (ymd) => sunsetUTC(ymd, 90 + 8.5);
  /* the civil date (in Israel) whose Hebrew day it is now: after nightfall, tomorrow's */
  function hebCivil(now = new Date()) { const ymd = ilYMD(now); return now.getTime() >= nightfall(ymd) ? addDay(ymd, 1) : ymd; }
  function hebDateText(ymd, withYear = true) {
    try {
      const parts = new Intl.DateTimeFormat("he-u-ca-hebrew", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).formatToParts(new Date(ymd + "T12:00:00Z"));
      const get = (t) => (parts.find((p) => p.type === t) || {}).value || "";
      const num = (v, mod) => (/^\d+$/.test(v) ? gematria(mod ? +v % mod : +v) : v);
      const month = get("month").replace(/^ב(?=[א-ת])/, "");
      if (!month || /^\d/.test(month)) return "";
      return `${num(get("day"))} ${month}${withYear ? " " + num(get("year"), 1000) : ""}`;
    } catch { return ""; }
  }
  let HEB_SHOWN = "";
  function showHebDate() {
    const ymd = hebCivil(), long = hebDateText(ymd), short = hebDateText(ymd, false);
    const night = ymd !== ilYMD(new Date());
    for (const el of $$(".heb-date")) { el.textContent = el.classList.contains("hd-short") ? short : long; el.title = night ? `${long} (from nightfall)` : long; }
    if (HEB_SHOWN && HEB_SHOWN !== ymd && current && current.view === "home") renderWeek();   // Shabbat went out: the next week's parsha
    HEB_SHOWN = ymd;
  }
  setInterval(showHebDate, 6e4); setTimeout(showHebDate, 0);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) showHebDate(); });

  /* this week's parsha, by the Israeli calendar (data/shabbat-il.json, built with Hebcal) */
  async function renderWeek() {
    const slot = $("#weekSlot"); if (!slot) return;
    let cal; try { cal = await fetchJSON("data/shabbat-il.json"); } catch { const s = $("#weekSec"); if (s) s.remove(); return; }
    if (!slot.isConnected) return;
    // the coming Shabbat by the Hebrew day: on Motzaei Shabbat (after nightfall) it is already next week's
    const today = ilYMD(new Date()), hday = hebCivil();
    const i = cal.findIndex((x) => x[0] >= hday); if (i < 0) { $("#weekSec").remove(); return; }
    const [date, hdate, ids, holEn, holHe] = cal[i];
    const civil = new Date(date + "T12:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    const hd = hdate.replace(RE_NIKKUD, "");
    const when = `<div class="wk-when"><span>${esc(civil)}${date === today ? " · today" : ""}</span><span class="he">שבת ${esc(hd)}</span></div>`;
    // today's aliyah: Sunday Rishon … Friday Shishi, Shabbat Shevi'i (to the end of the parsha); by the Hebrew day
    const dow = new Date(hday + "T12:00").getDay();
    const todays = (ps) => ps.filter((p) => p.al && p.al.s[dow]).map((p) => {
      const slug = p.range[0], [c, v] = p.al.s[dow], nx = p.al.s[dow + 1];
      let ec = p.range[3], ev = p.range[4];
      if (nx) { [ec, ev] = nx; if (--ev < 1) { ec -= 1; ev = book(slug).verses[ec - 1]; } }
      const rg = `${book(slug).en} ${c}:${v}–${ec === c ? ev : ec + ":" + ev}`;
      return `<a class="wk-today" href="#parsha-${p.id}-${c}-${v}" title="Open today's aliyah">
          <span class="wk-t-en"><span class="wk-t-lbl">Today's aliyah</span> <b>${esc(ALIYAH_EN[dow])}</b>${ps.length > 1 ? ` · ${esc(p.en)}` : ""}<span class="wk-t-rg">${esc(rg)}</span></span>
          <span class="wk-t-he he">עליית היום: <b>${esc(ALIYAH_HE[dow])}</b>${ps.length > 1 ? ` · ${esc(p.he)}` : ""}</span></a>`;
    }).join("");
    const pshow = (ps) => {
      const first = ps[0], last = ps[ps.length - 1], b = book(first.range[0]);
      const rg = `${b.en} ${first.range[1]}:${first.range[2]}–${last.range[3]}:${last.range[4]}`;
      const td = todays(ps);
      return `<div class="wk-box"><a class="wk-card${td ? " has-today" : ""}" href="#parsha-${first.id}">
          <div class="wk-name"><span class="he">פרשת ${ps.map((p) => esc(p.he)).join("־")}</span><span class="en">Parashat ${ps.map((p) => esc(p.en)).join("–")}</span></div>
          ${when}<div class="wk-range">${esc(rg)}</div></a>${td}</div>
        <div class="wk-links">${ps.length > 1 ? ps.map((p) => `<a class="chip" href="#parsha-${p.id}"><span class="he">${esc(p.he)}</span></a>`).join("") : ""}
          ${settings.haftarah ? `<a class="chip" href="#parsha-${last.id}-haftarah">Haftarah · <span class="he">הפטרה</span></a>` : ""}</div>`;
    };
    if (ids) slot.innerHTML = pshow(ids.map((id) => INDEX.parshiot.find((p) => p.id === id)).filter(Boolean));
    else {
      const n = cal.slice(i + 1).find((x) => x[2]);
      const np = n ? n[2].map((id) => INDEX.parshiot.find((p) => p.id === id)).filter(Boolean) : [];
      slot.innerHTML = `<div class="wk-card wk-hol"><div class="wk-name"><span class="he">${esc(holHe ? holHe.replace(RE_NIKKUD, "") : "שבת")}</span><span class="en">${esc(holEn || "Shabbat")}</span></div>${when}
        <div class="wk-range">A festival reading this Shabbat — no weekly parsha.</div></div>
        ${np.length ? `<div class="wk-links"><a class="chip" href="#parsha-${np[0].id}">Next: <span class="he">פרשת ${np.map((p) => esc(p.he)).join("־")}</span> · ${esc(new Date(n[0] + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" }))}</a></div>` : ""}`;
    }
  }

  const iconX = `<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;

  function pasukCard({ slug, c, v, text, href, label, removable }) {
    const he = heText(text.he[c - 1][v - 1] || "");
    const en = text.en[c - 1][v - 1] || "";
    return `<div class="pcard" data-href="${esc(href)}" tabindex="0" role="link">
      ${label ? `<div class="pc-label"><span>${esc(label[0])}</span><span class="he">${esc(label[1])}</span></div>` : ""}
      <div class="pc-ref"><span class="en">${esc(refEn(slug, c, v))}</span><span class="he">${esc(refHe(slug, c, v))}</span></div>
      <div class="pc-he">${he}</div>
      <div class="pc-en">${en}</div>
      ${removable === "fav" ? `<button class="icon-btn pc-rm" type="button" data-rmf="${slug}:${c}:${v}" aria-label="Remove from favourites" title="Remove from favourites">${iconX}</button>`
        : removable ? `<button class="icon-btn pc-rm" type="button" data-rm="${slug}:${c}:${v}" aria-label="Remove bookmark" title="Remove bookmark">${iconX}</button>` : ""}
    </div>`;
  }
  function wireCards(root) {
    $$(".pcard", root).forEach((el) => {
      const go = () => {
        if (el.dataset.cm) { const [cid, s, c, v, i] = el.dataset.cm.split(":"); pendingComment = { cid, s, c: +c, v: +v, i: +i }; }
        location.hash = el.dataset.href;
      };
      el.addEventListener("click", (e) => { if (e.target.closest("button, sup")) return; go(); });
      el.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    });
  }

  async function renderContinue(last) {
    const slot = $("#continueSlot"); if (!slot || !last || !last.s || !INDEX.books[last.s]) return;
    preloadPlaceFor(last.s, last.c, last.v, last.pid);   // so "Continue reading" opens instantly, Rashi and haftarah included
    let text; try { text = await loadText(last.s); } catch { return; }
    if (!$("#continueSlot")) return;
    const b = book(last.s);
    if (!text.he[last.c - 1] || !text.he[last.c - 1][last.v - 1]) return;
    slot.innerHTML = pasukCard({ slug: last.s, c: last.c, v: last.v, text, href: last.hash,
      label: last.pid ? [`Parashat ${last.pen}`, `פרשת ${last.phe}`] : null });
    wireCards(slot);
  }

  /* Favourites and bookmarks on the home page, each divided into Torah, Nevi'im, Ketuvim and Sefarim Chitzonim,
     in the order of the sefarim; a long group shows its first few with "Show all" */
  const SAVED_CAP = 6;
  const savedOpen = new Set();             // groups shown in full, e.g. "fav:torah"
  const commRank = (cid) => { const i = COMMENTARIES.findIndex((m) => m.id === cid); return i < 0 ? 99 : i; };
  const savedSort = (a, b) => ORDER.indexOf(a.b) - ORDER.indexOf(b.b) || a.c - b.c || a.v - b.v
    || (a.cid ? 1 : 0) - (b.cid ? 1 : 0) || commRank(a.cid) - commRank(b.cid) || (a.i || 0) - (b.i || 0);
  function savedCard(kind, bm, texts, comms) {
    if (!texts[bm.b]) return "";
    if (!bm.cid) return pasukCard({ slug: bm.b, c: bm.c, v: bm.v, text: texts[bm.b], href: chapterHash(bm.b, bm.c, bm.v), removable: kind });
    const d = comms[`${bm.cid}:${bm.b}`]; if (!d) return "";
    const he = at(d.he, bm.c, bm.v)[bm.i]; if (!he) return "";
    const en = d.en ? at(d.en, bm.c, bm.v)[bm.i] || "" : "";
    const m = commMeta(bm.cid);
    return `<div class="pcard ccard" data-href="${esc(chapterHash(bm.b, bm.c, bm.v))}" data-cm="${bm.cid}:${bm.b}:${bm.c}:${bm.v}:${bm.i}" tabindex="0" role="link">
        <div class="pc-label"><span>${esc(cmEn(m, bm.b))}</span><span class="he">${esc(cmHe(m, bm.b))}</span></div>
        <div class="pc-ref"><span class="en">${esc(refEn(bm.b, bm.c, bm.v))}</span><span class="he">${esc(refHe(bm.b, bm.c, bm.v))}</span></div>
        <div class="pc-he pc-comm">${heComm(he)}</div>
        ${en ? `<div class="pc-en pc-comm-en">${en}</div>` : ""}
        <button class="icon-btn pc-rm" type="button" data-rmc="${bm.cid}:${bm.b}:${bm.c}:${bm.v}:${bm.i}" aria-label="Remove bookmark" title="Remove bookmark">${iconX}</button>
      </div>`;
  }
  function savedGroups(kind, list, texts, comms) {
    const sorted = list.slice().sort(savedSort);
    return INDEX.sections.map((sec) => {
      const cards = sorted.filter((x) => book(x.b).section === sec.id).map((x) => savedCard(kind, x, texts, comms)).filter(Boolean);
      if (!cards.length) return "";
      const key = `${kind}:${sec.id}`, all = savedOpen.has(key);
      return `<div class="saved-group">
          <div class="group-label saved-label"><span class="en">${esc(sec.en)}<small>${cards.length}</small></span><span class="he">${esc(sec.he)}</span></div>
          <div class="pcards">${(all ? cards : cards.slice(0, SAVED_CAP)).join("")}</div>
          ${cards.length > SAVED_CAP ? `<button type="button" class="saved-more" data-more="${key}">${all ? "Show fewer" : `Show all ${cards.length}`}</button>` : ""}
        </div>`;
    }).join("");
  }
  const EMPTY_FAV = `<p class="empty">No favourites yet — tap the star beside any pasuk.</p>`;
  const EMPTY_BM = `<p class="empty">No saved pesukim yet — open the reader and tap the bookmark icon beside any pasuk.</p>`;
  async function renderSaved() {
    const bmEl = $("#bmList"); if (!bmEl) return;
    const favEl = document.createElement("div"), favs = [];          // favourites have a page of their own now
    const bms = bookmarks.filter((b) => INDEX.books[b.b] && !b.cid);
    if (!bms.length) { bmEl.innerHTML = EMPTY_BM; return; }
    const texts = {}, comms = {};
    await Promise.all([...new Set([...favs, ...bms].map((b) => b.b))].map((sl) => loadText(sl).then((t) => (texts[sl] = t)).catch(() => {})));
    await Promise.all(bms.filter((bm) => bm.cid && commMeta(bm.cid)).map(async (bm) => {
      const k = `${bm.cid}:${bm.b}`; if (comms[k]) return; comms[k] = null;
      try { comms[k] = { he: await loadComm(bm.cid, bm.b), en: commMeta(bm.cid).enDir ? await loadCommEn(bm.cid, bm.b).catch(() => null) : null }; } catch {}
    }));
    if (!bmEl.isConnected) return;
    bmEl.innerHTML = bms.length ? savedGroups("bm", bms, texts, comms) || EMPTY_BM : EMPTY_BM;
    for (const el of [bmEl]) {
      wireCards(el);
      el.onclick = (e) => {
        const b = e.target.closest("[data-rm], [data-rmc], [data-rmf], [data-more]"); if (!b) return;
        e.stopPropagation();
        if (b.dataset.more) { const k = b.dataset.more; if (savedOpen.has(k)) savedOpen.delete(k); else savedOpen.add(k); }
        else if (b.dataset.rmf) { const [sl, c, v] = b.dataset.rmf.split(":"); removeFav(sl, +c, +v); }
        else if (b.dataset.rm) { const [sl, c, v] = b.dataset.rm.split(":"); removeBookmark(sl, +c, +v); }
        else { const [cid, sl, c, v, i] = b.dataset.rmc.split(":"); removeCommBm(cid, sl, +c, +v, +i); }
        renderSaved();
      };
    }
  }

  /* ───────── Bookmarks ───────── */
  const isBookmarked = (s, c, v) => bookmarks.some((b) => !b.cid && b.b === s && b.c === c && b.v === v);
  function removeBookmark(s, c, v) { bookmarks = bookmarks.filter((b) => b.cid || !(b.b === s && b.c === c && b.v === v)); store.set("bookmarks", bookmarks); }
  /* a single comment (Rashi, or any meforash in Pages) can be saved too */
  const isCommBm = (cid, s, c, v, i) => bookmarks.some((b) => b.cid === cid && b.b === s && b.c === c && b.v === v && b.i === i);
  function removeCommBm(cid, s, c, v, i) { bookmarks = bookmarks.filter((b) => !(b.cid === cid && b.b === s && b.c === c && b.v === v && b.i === i)); store.set("bookmarks", bookmarks); }
  function toggleCommBm(cid, s, c, v, i, btn) {
    const name = commMeta(cid).en;
    if (isCommBm(cid, s, c, v, i)) { removeCommBm(cid, s, c, v, i); btn && btn.classList.remove("on"); toast("Bookmark removed"); return; }
    bookmarks.push({ b: s, c, v, cid, i, t: Date.now() });
    store.set("bookmarks", bookmarks);
    btn && btn.classList.add("on");
    toast(`Saved ${name} on ${refEn(s, c, v)}`);
  }
  // opening a saved comment: shown once the pasuk is drawn
  let pendingComment = null;
  function showPendingComment() {
    const pc = pendingComment; if (!pc) return; pendingComment = null;
    if (PG) {
      // (from the strip of meforshim under a pasuk in Scroll: that meforash's first comment, whatever its number)
      const el = (pc.first ? null : $(`#pgFlow .pg-c[data-cid="${pc.cid}"][data-i="${pc.i}"]`)) || $(`#pgFlow .pg-c[data-cid="${pc.cid}"]`); if (!el) return;
      pgShowBlock(el);
      // (the pages settle as the letters and the other meforshim come in: still at its start, unless you've moved on —
      //  the owner, 16 Dec 2026: "clicking on a meforash bubble should jump you to that meforash")
      let at = PG.page, moved = false;
      const vp = pgVert() ? $(".pg-viewport") : null, stop = () => { moved = true; };
      if (vp) ["wheel", "touchstart", "pointerdown", "keydown"].forEach((ev) => vp.addEventListener(ev, stop, { once: true, passive: true }));
      for (const ms of [300, 800, 1600, 3000]) setTimeout(() => { if (!PG || !el.isConnected || PG.page !== at || moved) return; pgShowBlock(el, true); at = PG.page; }, ms);
      return;
    }
    const row = $(`#v-${pc.s}-${pc.c}-${pc.v}`); if (!row) return;
    const cr = $(`.rrow[data-cid="${pc.cid}"][data-i="${pc.i}"]`, row);
    if (cr) { cr.classList.remove("flash"); void cr.offsetWidth; cr.classList.add("flash"); }
  }
  function toggleBookmark(s, c, v) {
    if (isBookmarked(s, c, v)) { removeBookmark(s, c, v); syncMarks(s, c, v); toast("Bookmark removed"); return; }
    bookmarks.push({ b: s, c, v, t: Date.now() });
    store.set("bookmarks", bookmarks);
    syncMarks(s, c, v);
    toast(`Saved ${refEn(s, c, v)}`);
  }

  /* ───────── Favourites (a star on each pasuk) ───────── */
  const isFav = (s, c, v) => favourites.some((f) => !f.cid && f.b === s && f.c === c && f.v === v);
  function removeFav(s, c, v) { favourites = favourites.filter((f) => f.cid || !(f.b === s && f.c === c && f.v === v)); store.set("favourites", favourites); }
  function toggleFav(s, c, v) {
    if (isFav(s, c, v)) { removeFav(s, c, v); syncMarks(s, c, v); toast("Removed from favourites"); return; }
    favourites.push({ b: s, c, v, t: Date.now() });
    store.set("favourites", favourites);
    syncMarks(s, c, v);
    toast(`★ ${refEn(s, c, v)} added to favourites`);
  }
  /* every button for this pasuk shows its state (Scroll rows and Pages are both kept in memory) */
  function syncMarks(s, c, v) {
    const sel = `[data-s="${s}"][data-c="${c}"][data-v="${v}"]`, bm = isBookmarked(s, c, v), fv = isFav(s, c, v);
    $$(`.verse${sel} .bm-btn, .pg-bm${sel}`).forEach((b) => b.classList.toggle("on", bm));
    $$(`.verse${sel} .fav-btn, .pg-fav${sel}`).forEach((b) => { b.classList.toggle("on", fv); b.setAttribute("aria-pressed", String(fv)); });
  }

  /* ───────── Reader ───────── */
  const iconBookmark = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
  const iconStar = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  const iconCopy = `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M15.5 5.5v-1a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 4.5V14A1.5 1.5 0 0 0 6 15.5h1" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`;
  const iconUser = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="8.6" r="3.7" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.6 20c.9-3.7 3.9-5.8 7.4-5.8s6.5 2.1 7.4 5.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;
  const iconPen = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4.5 19.5l1-4.2L15.8 5a2 2 0 0 1 2.9 0l.3.3a2 2 0 0 1 0 2.9L8.7 18.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.8 7l3.2 3.2" stroke="currentColor" stroke-width="1.6"/></svg>`;
  const iconSplit = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M13 4.5v15" stroke="currentColor" stroke-width="1.7"/><path d="M15.5 8.5h3M15.5 11.5h3M15.5 14.5h2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
  const iconFull = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4.5 9.5v-5h5M19.5 9.5v-5h-5M4.5 14.5v5h5M19.5 14.5v5h-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const iconShrink = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9.5 4.5v5h-5M14.5 4.5v5h5M9.5 19.5v-5h-5M14.5 19.5v-5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const svgLines = (d) => `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;
  // (the editor's signs: plain lines in the site's colours — the owner, 14/16 Dec 2026: "use less emojis … cleaner symbols")
  const svgI = (d, w = 18, extra = "") => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true"${extra}><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const iconHead = `<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M5 5v14M15 5v14M5 12h10" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M18.5 13.5h2.5v6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const iconQuote = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M4 17.5c0-4.6 1.9-8.2 5.6-10.5l1 1.4c-2.2 1.6-3.3 3.4-3.4 5.3h3.3V19H4zm9.4 0c0-4.6 1.9-8.2 5.6-10.5l1 1.4c-2.2 1.6-3.3 3.4-3.4 5.3H20V19h-6.6z"/></svg>`;
  const iconPara = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 6h16M4 10h10M4 14h16M4 18h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  const iconCaret = `<svg viewBox="0 0 12 12" width="9" height="9" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const iconUndo = svgI("M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11", 22);
  const iconRedo = svgI("M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13", 22);
  const iconTable = svgI("M4 5h16v14H4zM4 10h16M4 15h16M10 5v14", 18);
  const iconUpload = svgI("M12 15V4M7.5 8.5 12 4l4.5 4.5M5 15v4h14v-4", 18);
  const iconReplace = svgI("M4 8h13l-3-3M20 16H7l3 3", 18);
  const iconRevert = svgI("M4 7v5h5M5.5 15.5A7 7 0 1 0 6 8.5L4 12", 18);
  const iconInd = svgI("M4 6h16M10 10h10M10 14h10M4 18h16M4 9.5l3 2.5-3 2.5", 18);
  const iconOutd = svgI("M4 6h16M10 10h10M10 14h10M4 18h16M7 9.5 4 12l3 2.5", 18);
  const iconUnlink = svgI("M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7M4 4l16 16", 16);
  const iconDown = svgI("M12 5v14M6 13l6 6 6-6", 20);
  const iconKeys = svgI("M3 7h18v10H3zM7 10.5h.5M10.5 10.5h.5M14 10.5h.5M17.5 10.5h.5M8 14h8", 19);
  const iconSearch = svgI("M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.8-4.8", 17);
  const iconShare = svgI("M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v8h14v-8", 17);
  const iconPlus = svgI("M12 5v14M5 12h14", 17);
  const iconTrash = svgI("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6", 17);
  const iconUp = svgI("M6 15l6-6 6 6", 18);
  const iconDn = svgI("M6 9l6 6 6-6", 18);
  const iconAlL = svgLines("M3 5h14M3 9h9M3 13h14M3 17h9"), iconAlC = svgLines("M3 5h14M5.5 9h9M3 13h14M5.5 17h9"), iconAlR = svgLines("M3 5h14M8 9h9M3 13h14M8 17h9");
  const iconUl = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><g fill="currentColor"><circle cx="4" cy="5.5" r="1.4"/><circle cx="4" cy="10" r="1.4"/><circle cx="4" cy="14.5" r="1.4"/></g><path d="M8 5.5h9M8 10h9M8 14.5h9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;
  const iconOl = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><g fill="currentColor" font-size="5.6" font-family="system-ui, sans-serif" font-weight="700"><text x="1.6" y="7.4">1</text><text x="1.6" y="12">2</text><text x="1.6" y="16.6">3</text></g><path d="M8 5.5h9M8 10h9M8 14.5h9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`;
  const iconBook = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4.5 5.5c2.6-1.2 5.2-1.2 7.5.6 2.3-1.8 4.9-1.8 7.5-.6v13c-2.6-1.2-5.2-1.2-7.5.6-2.3-1.8-4.9-1.8-7.5-.6z M12 6.1v13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  const iconLinkP = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  const iconSliders = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`;

  function segmentsFor(r) {
    if (r.view === "chapter") return [{ slug: r.slug, c: r.c, from: 1, to: book(r.slug).verses[r.c - 1] }];
    const [slug, c1, v1, c2, v2] = r.p.range; const segs = [];
    for (let c = c1; c <= c2; c++) segs.push({ slug, c, from: c === c1 ? v1 : 1, to: c === c2 ? v2 : book(slug).verses[c - 1] });
    return segs;
  }

  function neighbors(r) {
    if (r.view === "parsha") {
      const i = r.p.index, P = INDEX.parshiot;
      const mk = (p) => p && { hash: `#parsha-${p.id}`, en: p.en, he: "פרשת " + p.he };
      return { prev: mk(P[i - 1]), next: mk(P[i + 1]) };
    }
    const bi = ORDER.indexOf(r.slug); const b = book(r.slug);
    let prev = null, next = null;
    if (r.c > 1) prev = [r.slug, r.c - 1]; else if (nbBook(r.slug, -1)) { const s = nbBook(r.slug, -1); prev = [s, book(s).verses.length]; }
    if (r.c < b.verses.length) next = [r.slug, r.c + 1]; else if (nbBook(r.slug, 1)) next = [nbBook(r.slug, 1), 1];
    const mk = (x) => x && { hash: chapterHash(x[0], x[1]), en: refEn(x[0], x[1]), he: refHe(x[0], x[1]) };
    return { prev: mk(prev), next: mk(next) };
  }

  let readerState = null; // { r, slug, text, sel:{s,c,v}, tab }

  /* ═════════ Pages layout: one pasuk per page (more pages if it needs them), turned by swiping ═════════
     The pasuk and its meforshim are shown in Hebrew only. Tapping a phrase — or stepping with the arrows in the
     strip underneath — shows that phrase's English, phrase by phrase. No vertical scrolling: the content of each
     pasuk flows into screen-sized columns, and each column is a page. */
  let PG = null;
  const PG_GAP = 48, PG_FOOT = 10;
  function leavePages() {
    if (!PG) return;
    PG = null; pgFrom = null;                      // (Back from Pages has used it by now; leaving another way forgets it)
    document.body.classList.remove("pages-mode");
  }
  /* pasuk phrases: split at the major disjunctive ta'amim (etnachta, segol, zakef) */
  const SPLIT_TAAM = /[֑֒֔֕]/;
  function pasukPhrases(rawHe, rawEn) {
    const t = document.createElement("template"); t.innerHTML = rawHe || "";
    const words = norm(cleanFrag(t.content).textContent).split(" ");
    const H = []; let cur = [];
    for (const w of words) { cur.push(w); if (SPLIT_TAAM.test(w)) { H.push(cur.join(" ")); cur = []; } }
    if (cur.length) H.push(cur.join(" "));
    const merged = []; for (const h of H) { if (merged.length && h.split(" ").length <= 1) merged[merged.length - 1] += " " + h; else merged.push(h); }
    return alignPhrases(merged, splitPhrases(htmlToText(rawEn || ""), "en"));
  }
  function phrasedPasuk(rawHe, rawEn, reg, src) {
    return pasukPhrases(rawHe, rawEn).map((rw) => {
      const i = reg.push({ en: rw.en.join(" "), src }) - 1;
      return `<span class="ph" data-p="${i}">${esc(heText(rw.he.join(" ")))}</span>`;
    }).join(" ");
  }
  /* a comment as the phrases Pages shows: its dibbur hamatchil (if any), then each highlight with its English */
  /* a comment cut into what is matched: the Hebrew dibbur hamatchil and the rest, the English ones likewise */
  function commParts(heHtml, enHtml) {
    const H = extractDH(heComm(heHtml)), E = extractDH(enHtml || "", true);
    let enRest = E.rest, enDH = E.dh;
    if (!enDH) { const m = enRest.match(/^([^a-z\uE000\uE001]{3,}?[.:])\s+(?=\S)/); if (m && /[A-Z]{2}/.test(m[1])) { enDH = m[1]; enRest = enRest.slice(m[0].length); } }  // capitals, if any are left
    if (!H.dh && enDH) { enRest = `${B0}${enDH}${B1} ${enRest}`; enDH = ""; }
    return { heDH: H.dh, heRest: H.rest, enDH, enRest };
  }
  /* the English of a comment word by word, with its bold (the English dibbur hamatchil is bold throughout) */
  function enWords(eu, edh) {
    let on = false;
    return eu.map((e, j) => e.split(" ").filter(Boolean).map((tok) => {
      let b = false;
      for (const ch of tok) { if (ch === B0) on = true; else if (ch === B1) on = false; else if (on) b = true; }
      return { t: unB(tok), b: b || (edh && j === 0) };
    }));
  }
  const boldWords = (ws) => { let h = "", on = false; ws.forEach((w, i) => { if (w.b && !on) { h += "<b>"; on = true; } if (!w.b && on) { h += "</b>"; on = false; } h += (i ? " " : "") + esc(w.t); }); return (on ? h + "</b>" : h).replace(/ <\/b>/g, "</b> "); };
  /* the matches made ahead of time for this comment, as highlights: each a run of Hebrew phrases and the English
     pieces that translate them (in the Hebrew's order — the English may come from anywhere in the translation;
     pieces that don't stand together in it are joined with " … ") */
  function unitsFromAlign(al, heDH, heRest, enDH, enRest) {
    const hu = (heDH ? [heDH] : []).concat(splitPhrases(heRest, "he"));
    const eu = (enDH ? [enDH] : []).concat(splitPhrases(enRest, "en"));
    if (al[0] !== hu.length || al[1] !== eu.length) return null;      // not cut the same way: match it here instead
    const W = enWords(eu, !!enDH);
    const out = []; let k = 0;
    for (const [size, pieces] of al[2]) {
      const he = hu.slice(k, k + size), dhIn = !!heDH && k === 0;
      let en = "", html = "", prev = null;
      for (const p of pieces) {
        const [j, a, b0] = typeof p === "number" ? [p, 0, -1] : p, ws = W[j] || [], b = b0 < 0 ? ws.length : b0;
        const w = ws.slice(a, b); if (!w.length) continue;
        const joined = prev && ((prev[0] === j && prev[1] === a) || (prev[0] + 1 === j && prev[1] === (W[prev[0]] || []).length && a === 0));
        const sep = prev ? (joined ? " " : " … ") : "";
        en += sep + w.map((x) => x.t).join(" "); html += sep + boldWords(w); prev = [j, b];
      }
      out.push(dhIn && size === 1 ? { dh: true, he: heDH, en, html }
        : { he: (dhIn ? he.slice(1) : he).join(" "), heDH: dhIn ? heDH : "", en, html });
      k += size;
    }
    return out;
  }
  function commUnits(heHtml, enHtml, al) {
    const { heDH, heRest, enDH, enRest } = commParts(heHtml, enHtml), H = { dh: heDH };
    if (al && al.cl) {                                    // Claude's translation: each Hebrew phrase has its own English
      const hu = (heDH ? [heDH] : []).concat(splitPhrases(heRest, "he"));
      if (hu.length === al.cl.length) return hu.map((h, k) => (k === 0 && heDH ? { dh: true, he: h, en: al.cl[k], html: `<b>${esc(al.cl[k])}</b>` } : { he: h, heDH: "", en: al.cl[k], html: esc(al.cl[k]) }));
    }
    if (al && enHtml) { const u = unitsFromAlign(al, heDH, heRest, enDH, enRest); if (u) return u; }
    const rows = alignComment(heRest, enRest);
    const ens = boldSeq(rows.map((rw) => rw.en.join(" ")));
    const out = [];
    if (H.dh) out.push({ dh: true, he: H.dh, en: enDH, html: enDH ? `<b>${esc(enDH)}</b>` : "" });
    rows.forEach((rw, k) => out.push({ he: rw.he.join(" "), en: unB(rw.en.join(" ")), html: ens[k] }));
    return out;
  }
  function phrasedComment(heHtml, enHtml, reg, src, al) {
    return commUnits(heHtml, enHtml, al).map((u) => {
      const i = reg.push({ en: u.en, html: u.html, src }) - 1;
      return u.dh ? `<b class="ph dh" data-p="${i}">${esc(u.he)}</b> `
        : `<span class="ph" data-p="${i}">${u.heDH ? `<b class="dh">${esc(u.heDH)}</b> ` : ""}${esc(u.he)}</span> `;
    }).join("");
  }

  async function renderPages(r, text) {
    const app = $("#app"), slug = r.slug, b = book(slug);
    const comms = pgComms(slug);
    if (!comms.every((c) => resolved.has(commUrl(c.id, slug)))) app.innerHTML = `<div class="loading">טוען…</div>`;
    // everything for this sefer is loaded before the first page shows
    const intros = {};
    await Promise.all([loadLex(), fontsReady("pages"), settings.redQuotes ? fetchJSON(pqUrl(slug)).catch(() => null) : null, ...comms.map(async (c) => {
      await Promise.allSettled([loadComm(c.id, slug), c.enDir ? loadCommEn(c.id, slug) : null, c.midrash ? fetchJSON(msecUrl(slug)).catch(() => null) : null]);
      if (c.introDir && INDEX.intros && (INDEX.intros[c.id] || []).includes(slug)) { try { intros[c.id] = await fetchJSON(c.introDir + slug + ".json"); } catch {} }
    })]);
    if (readerState === null || readerState.r !== r) return;
    document.title = `${b.en} — Tanach Reader`;
    PG = { slug, text, comms, intros, items: [], idx: 0, page: 0, pages: 1, phr: [], active: null, firstPasuk: 0 };
    const wantIntro = pendingPgIntro && pendingPgIntro.s === slug ? pendingPgIntro : null; pendingPgIntro = null;
    if (wantIntro && !r.pgIntro) r.pgIntro = { key: wantIntro.key, parsha: wantIntro.parsha };
    PG.wantAnchor = wantIntro ? wantIntro.anchor : null;
    buildPagerItems();
    const items = PG.items;
    let idx;
    if (r.pgHaft) {
      const at = r.pgHaftAt;
      idx = at ? items.findIndex((it) => it.type === "haft" && it.pid === r.pgHaft && it.s === at.s && it.c === at.c && it.v === at.v) : -1;
      if (idx < 0) idx = items.findIndex((it) => it.type === "haft" && it.pid === r.pgHaft);
    } else if (r.pgParsha) {
      idx = items.findIndex((it) => it.type === "pasuk" && it.c === r.c && it.v === r.v);
    } else if (r.pgIntro) {
      idx = r.pgIntro.key ? items.findIndex((it) => it.type === "intro" && it.key === r.pgIntro.key) : -1;
      if (idx < 0 && r.pgIntro.parsha) idx = items.findIndex((it) => (it.type === "intro" && it.parsha === r.pgIntro.parsha) || (it.type === "pasuk" && it.c === r.c && it.v === r.v));
      if (idx < 0) idx = 0;
    }
    else if (r.v) idx = items.findIndex((it) => it.type === "pasuk" && it.c === r.c && it.v === r.v);
    else idx = items.findIndex((it) => it.type === "pasuk" && it.c === (r.c || 1));
    PG.idx = Math.max(0, idx);
    setPicker(r);
    app.textContent = "";
    document.body.classList.remove("scroll-reader"); closeFind();
    document.body.classList.add("pages-mode");
    app.innerHTML = `
      <div class="pager" id="pager">
        <div class="pg-viewport"><div class="pg-stage" id="pgStage">
          <div class="pg-top" id="pgTop"></div>
          <div class="pg-clip"><div class="pg-flow" id="pgFlow"></div></div>
        </div></div>
        <nav class="pg-nav">
          <span class="pg-nav-end"></span>
          <div class="pg-nav-mid">
            <button type="button" class="pg-btn" data-go="1" aria-label="Next pasuk" title="Next pasuk (↓)" dir="rtl"><span class="pg-w">הפסוק </span>הבא<svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M6.5 2L3.5 5l3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            <label class="pg-where" title="Go to a pasuk"><span class="he" id="pgWhere"></span><span class="pg-count" id="pgCount"></span><select id="pgJump" aria-label="Go to a meforash on this pasuk"></select></label>
            <button type="button" class="pg-btn" data-go="-1" aria-label="Previous pasuk" title="Previous pasuk (↑)" dir="rtl"><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M3.5 2l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="pg-w">הפסוק </span>הקודם</button>
          </div>
          <span class="pg-nav-end"></span>
        </nav>
      </div>`;
    wirePager();
    pagerShow(PG.idx, 0);
    // back here (the back button), or the site reloaded when you came back to it: the very page you were on
    const keep = pendingPgSpot && pendingPgSpot.slug === slug ? pendingPgSpot.spot : takePgPlace(slug);
    pendingPgSpot = null;
    if (keep && !pendingComment) {
      const ki = PG.items.findIndex((it) => sameItem(it, keep.ident));
      if (ki >= 0) { quietShow = true; try { if (ki !== PG.idx) pagerShow(ki, 0); } finally { quietShow = false; } pagerReanchor(keep); }
    }
    showPendingComment();
    if (PG.wantAnchor) { const el = $(`#pgStage .pg-para[data-anchor="${PG.wantAnchor}"]`); PG.wantAnchor = null; if (el) pgShowBlock(el); }
    preloadForCopy();
  }

  /* the sequence of pages for a sefer: introductions, every pasuk, and each parsha's haftarah after its last pasuk */
  function buildPagerItems() {
    const b = book(PG.slug), items = [];
    // all the introductions before a pasuk flow on together as one run of pages, each under its commentator's name
    const seferParts = [], pIntro = new Map();   // "c:v" of a parsha's first pasuk → its introductions
    for (const c of PG.comms) {
      const secs = PG.intros[c.id] || [];
      const sefer = secs.filter((x) => !x.parsha);
      if (sefer.length) seferParts.push({ cid: c.id, secs: sefer });
      for (const x of secs.filter((y) => y.parsha)) {
        const k = `${x.c}:${x.v}`;
        if (!pIntro.has(k)) pIntro.set(k, { type: "intro", key: x.key, parsha: x.parsha, parts: [] });
        pIntro.get(k).parts.push({ cid: c.id, secs: [x] });
      }
    }
    if (seferParts.length) items.push({ type: "intro", key: "sefer", parts: seferParts });
    PG.firstPasuk = items.length;
    const ends = new Map();
    if (settings.haftarah && b.section === "torah") for (const p of INDEX.parshiot) if (p.range[0] === PG.slug) ends.set(`${p.range[3]}:${p.range[4]}`, p);
    b.verses.forEach((n, ci) => {
      for (let v = 1; v <= n; v++) {
        const pi = pIntro.get(`${ci + 1}:${v}`); if (pi) items.push(pi);
        items.push({ type: "pasuk", c: ci + 1, v });
        const p = ends.get(`${ci + 1}:${v}`);
        if (p) haftRanges(p).forEach(([s, c1, v1, c2, v2], k) => {
          for (let c = c1; c <= c2; c++) {
            const from = c === c1 ? v1 : 1, to = c === c2 ? v2 : book(s).verses[c - 1];
            for (let vv = from; vv <= to; vv++) items.push({ type: "haft", pid: p.id, k, s, c, v: vv, first: k === 0 && c === c1 && vv === from });
          }
        });
      }
    });
    PG.items = items;
  }
  function haftHeadHTML(p, it) {
    const opts = haftOptions(p), choice = haftChoice(p), opt = opts.find((o) => o.id === choice) || opts[0];
    const ranges = haftRanges(p);
    const links = ranges.map((rg) => `<a href="${chapterHash(rg[0], rg[1], rg[2])}" title="Open in ${esc(book(rg[0]).en)}"><span class="he">${esc(rangeHe(rg))}</span> ↗</a>`).join(`<span class="plus">+</span>`);
    const chips = opts.length > 1 ? `<div class="haft-opts" role="group">${opts.map((o) =>
      `<button type="button" class="haft-opt ${o.id === choice ? "on" : ""}" data-opt="${o.id}" data-pid="${p.id}"><span class="he">${esc(o.he)}</span></button>`).join("")}</div>` : "";
    return `<div class="pg-haft-head">
        <div class="haft-title"><span class="he">הפטרת ${esc(p.he)}${opt.id !== "reg" ? ` · ${esc(opt.he)}` : ""}</span></div>
        ${it.first ? chips : ""}
        <div class="haft-src">${links}</div>
      </div>`;
  }

  /* Each page, like a page of Mikraot Gedolot: the pasuk set at the top, the meforshim flowing beneath it in columns.
     Returns { top, body } — the top repeats on every page of the pasuk, the body is paginated. */
  function pagerItemHTML(it) {
    const b = book(PG.slug);
    if (it.type === "intro") {
      const pp = it.parsha && INDEX.parshiot.find((x) => x.id === it.parsha);
      const one = it.parts.length === 1 ? commMeta(it.parts[0].cid) : null;
      const he = one ? `${introName(one)} ל${pp ? `פרשת ${pp.he}` : b.he}` : `הקדמות ל${pp ? `פרשת ${pp.he}` : `ספר ${b.he}`}`;
      return {
        top: `<h2 class="pg-title"><span class="he">${esc(he)}</span></h2>`,
        body: it.parts.map(({ cid, secs }) => {
          const c = commMeta(cid);
          return `<h3 class="pg-cname"><span class="he">${esc(cmHe(c, it.s || PG.slug))}</span></h3>` + secs.map((sc) =>
            `${secs.length > 1 ? `<h4 class="pg-subname"><span class="he">${esc(sc.he)}</span></h4>` : ""}
            ${sc.he_p.map((p, i) => `<p class="pg-para${c.enDir && sc.en_p && sc.en_p[i] ? " has-en" : ""}" data-anchor="i:${cid}:${esc(sc.key)}:${i}" data-cid="${cid}" data-key="${esc(sc.key)}" data-p="${i}">${(() => { const k = `i:${cid}:${PG.slug}:${sc.key}:${i}`, mh = myHeOf(k); return markMine(k, firstWordTrigger(pgHebHTML(mh || p, false, !!mh)), !!(c.enDir && sc.en_p && sc.en_p[i])); })()}</p>`).join("")}`).join("");
        }).join(""),
      };
    }
    if (it.type === "haft") {
      const p = INDEX.parshiot.find((x) => x.id === it.pid), hb = book(it.s);
      const text = resolved.get(textUrl(it.s));
      if (!text || !copyReady(it.s)) {
        loadPlace(it.s).then(() => { if (PG && PG.items[PG.idx] === it) pagerShow(PG.idx, PG.page); });
        return { top: haftHeadHTML(p, it), body: `<div class="loading" style="padding:30px 0;font-size:1rem">טוען…</div>` };
      }
      const hk = `${it.s}:${it.c}:${it.v}`, hseder = settings.sedarim && SEDER.has(hk) ? ` <small>· סדר ${esc(SEDER.get(hk))}</small>` : "";
      const top = haftHeadHTML(p, it) + `<div class="pg-head"><span class="he"><a href="${chapterHash(it.s, it.c, it.v)}" title="Open in ${esc(hb.en)}">${esc(hb.he)} ${plainGem(it.c)}:${plainGem(it.v)}</a>${hseder}</span>${pgTools(it.s, it.c, it.v)}</div>
        <div class="pg-pasuk cu${picks.has(pickKey(it.s, it.c, it.v)) ? " picked" : ""}" data-kind="verse" data-s="${it.s}" data-c="${it.c}" data-v="${it.v}"><div class="cu-he">${markMine(`p:${it.s}:${it.c}:${it.v}`, pasukHeMine(it.s, it.c, it.v) || pasukPlainHTML(text.he[it.c - 1][it.v - 1]), true)}</div></div>`;
      return { top, body: commentaryBody(it.s, it.c, it.v) };
    }
    const { c, v } = it, s = PG.slug;
    const key = `${s}:${c}:${v}`;
    const tags = [];
    const mk = b.section === "torah" ? MARKS.get(key) : null;
    if (mk && mk.parsha) tags.push(`פרשת ${esc(mk.parsha.he)}`);
    if (b.section === "torah") for (const p of INDEX.parshiot.filter((x) => x.range[0] === s)) for (const stp of aliyahStops(p)) if (stp.c === c && stp.v === v) tags.push(esc(stp.he));
    if (settings.sedarim && SEDER.has(key)) tags.push(`סדר ${esc(SEDER.get(key))}`);
    const top = `<div class="pg-head"><span class="he">${esc(b.he)} ${plainGem(c)}:${plainGem(v)}${tags.length ? ` <small>· ${tags.join(" · ")}</small>` : ""}</span>${pgTools(s, c, v)}</div>
      <div class="pg-pasuk cu${picks.has(pickKey(s, c, v)) ? " picked" : ""}" data-kind="verse" data-s="${s}" data-c="${c}" data-v="${v}"><div class="cu-he">${markMine(`p:${s}:${c}:${v}`, pasukHeMine(s, c, v) || pasukPlainHTML(PG.text.he[c - 1][v - 1]), true)}</div></div>`;
    return { top, body: commentaryBody(s, c, v) };
  }
  function pgTools(s, c, v) {
    return `<span class="pg-tools"><button type="button" class="pg-bm ${isBookmarked(s, c, v) ? "on" : ""}" data-s="${s}" data-c="${c}" data-v="${v}" aria-label="Bookmark" title="Bookmark">${iconBookmark}</button><button type="button" class="pg-fav ${isFav(s, c, v) ? "on" : ""}" data-s="${s}" data-c="${c}" data-v="${v}" aria-pressed="${isFav(s, c, v)}" aria-label="Favourite" title="Favourite">${iconStar}</button>${(() => { const ds = divrei.length ? dtLinksFor([`p:${s}:${c}:${v}`]) : []; return ds.length ? `<button type="button" class="pg-dt" data-dts="${ds.map((d) => d.id).join(",")}" title="${ds.length === 1 ? "A dvar Torah" : ds.length + " divrei Torah"} on this pasuk" aria-label="Divrei Torah on this pasuk">${iconScrollDoc}${ds.length > 1 ? `<span>${ds.length}</span>` : ""}</button>` : ""; })()}<button type="button" class="pg-copy" aria-label="Copy this pasuk" title="Copy this pasuk">${iconCopy}</button></span>`;
  }
  function commentaryBody(s, c, v) {
    let body = "";
    for (const cm of pgComms(s)) {
      const list = at(resolved.get(commUrl(cm.id, s)), c, v); if (!list.length) continue;
      body += `<h3 class="pg-cname"><span class="he">${esc(cmHe(cm, s))}</span></h3>
        ${list.map((x, i) => `<div class="pg-c cu${commPicks.has(cpKey(cm.id, s, c, v, i)) ? " picked" : ""}" data-anchor="c:${cm.id}:${i}" data-kind="comm" data-cid="${cm.id}" data-s="${s}" data-c="${c}" data-v="${v}" data-i="${i}"><button type="button" class="pg-ccopy" aria-label="Copy this comment" title="Copy this comment">${iconCopy}</button>${pgCFav(cm.id, s, c, v, i)}${commDtBtn(cm.id, s, c, v, i)}<div class="cu-he">${(() => { const k = `c:${cm.id}:${s}:${c}:${v}:${i}`, mh = myHeOf(k); return markMine(k, markQuotes(firstWordTrigger(pgHebHTML(mh || x, true, !!mh)), pqOf(cm.id, s, c, v, i)), !!cm.enDir); })()}</div></div>`).join("")}`;
    }
    return body || `<p class="pg-none">אין פירוש על פסוק זה</p>`;
  }
  /* the pasuk as Pages sets it: its letters (nikkud / ta'amim as set), without the marks of the Scroll text */
  /* the star before each dibbur hamatchil: this comment in the favourites */
  function pgCFav(cid, s, c, v, i) {
    const on = isCommFav(cid, s, c, v, i);
    return `<button type="button" class="pg-cfav${on ? " on" : ""}" aria-pressed="${on}" aria-label="Favourite this comment" title="Add this comment to your favourites">${iconStar}</button>`;
  }
  function pasukPlainHTML(raw) {
    const t = document.createElement("template"); t.innerHTML = raw || "";
    return esc(heText(norm(cleanFrag(t.content).textContent)));
  }
  /* a comment (or an introduction's paragraph) as Pages sets it: its dibbur hamatchil in bold — tap it for the
     translation — then the rest */
  /* a comment's Hebrew as Pages shows it: its dibbur hamatchil, then the text — in the paragraphs the source has
     (its <br>s; a later paragraph's own opening words, in bold in the source, stay bold) — nothing split that isn't */
  const PP = `<span class="pp" aria-hidden="true"></span>`;
  const RE_BR = /(?:\s*<br\s*\/?>\s*)+/i;
  // (your own Hebrew for a pasuk — its punctuation, paragraphs, bold and vowels as you set them: 20 Dec 2026)
  function pasukHeMine(s, c, v) { const h = myHeOf(`p:${s}:${c}:${v}`); return h ? pgHebHTML(h, false, true) : ""; }
  function pgHebHTML(heHtml, comm, keepBold) {
    const parts = String(heHtml || "").split(RE_BR).filter((x) => x.replace(/<[^>]+>/g, "").trim());
    // (your own layout of the Hebrew: bold anywhere in it is shown, not only at the start)
    const R = (X) => (keepBold ? esc(X.rest).replace(/\uE000/g, "<b>").replace(/\uE001/g, "</b>") : esc(X.rest));
    const H = extractDH(heComm(parts[0] || ""), keepBold);
    const head = `${H.dh ? `<b class="dh"${comm ? ` role="button" tabindex="0" title="Translation"` : ""}>${esc(H.dh)}</b> ` : ""}${R(H)}`;
    return [head, ...parts.slice(1).map((x) => { const X = extractDH(heComm(x), keepBold); return `${X.dh ? `<b class="sdh">${esc(X.dh)}</b> ` : ""}${R(X)}`; })].join(PP);
  }
  /* turn to the page a block of the page is on, and flash it */
  /* a block shown from its beginning: the page its first line is on (a long one runs on over pages — its middle was
     used, and you landed past its start; the owner, 13 Dec 2026: "always jump to the beginning of that meforash"). A
     meforash's first comment is shown with its name above it. */
  function pgShowBlock(el, quiet) {
    if (!PG || !el) return;
    const hd = el.previousElementSibling, from = hd && hd.matches(".pg-cname, .pg-subname") ? hd : el;
    if (pgVert()) {
      // (beside, in the split screen, the pages are one long column that scrolls: scrolled to it — the owner, 17 Dec 2026:
      //  "the dropdown between next and previous pasuk arrows doesn't do anything in split screen")
      const vp = $(".pg-viewport");
      if (vp) vp.scrollTo({ top: vp.scrollTop + from.getBoundingClientRect().top - vp.getBoundingClientRect().top - 8, behavior: quiet ? "auto" : "smooth" });
    } else { const pg = pageOfStart(from); if (pg !== PG.page) { PG.page = pg; pagerMove(); } }
    if (quiet) return;
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  }
  function pageOfStart(el) {
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.data.trim() && !n.parentElement.closest("button") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
    const t = tw.nextNode(); if (!t) return pageOf(el);
    const r = document.createRange(), i = t.data.search(/\S/); r.setStart(t, i); r.setEnd(t, i + 1);
    const q = r.getClientRects()[0]; if (!q) return pageOf(el);
    const fr = $("#pgFlow").getBoundingClientRect(), x = (q.left + q.right) / 2 - fr.left;
    return Math.max(0, Math.min(PG.pages - 1, Math.floor((PG.W - x) / (PG.W + PG_GAP))));
  }

  /* beside (the pane, not full screen): a pasuk and its meforshim read downwards, like a scroll of meforshim — one
     page a pasuk, the next pasuk at the foot (the owner, 13 Dec 2026) */
  const pgVert = () => PANE && !PANE_FULL;
  function pagerLayout() {
    if (!PG) return;
    const flow = $("#pgFlow"), clip = flow && flow.parentElement; if (!flow) return;
    const W = clip.clientWidth;
    if (pgVert()) {
      flow.style.columnWidth = flow.style.columnGap = flow.style.height = "";
      PG.W = W; PG.cols = 1; PG.clipH = clip.clientHeight; PG.pages = 1; PG.page = 0;
      pagerMove(false); return;
    }
    const cols = W >= 1080 ? 3 : W >= 620 ? 2 : 1;
    const colW = (W - (cols - 1) * PG_GAP) / cols;
    // the columns stop a little above the page's foot, so the nikkud and ta'amim under the last line are never cut
    flow.style.columnWidth = colW + "px"; flow.style.columnGap = PG_GAP + "px"; flow.style.height = Math.max(0, clip.clientHeight - PG_FOOT) + "px";
    PG.W = W; PG.cols = cols; PG.clipH = clip.clientHeight;
    pgKeepHeads(flow, colW);
    PG.pages = lastPage(flow) + 1;
    PG.page = Math.min(PG.page, PG.pages - 1);
    pagerMove(false);
  }
  /* a meforash's name (or an introduction's sub-heading) never stands alone at the foot of a column: when the first
     line of what it heads falls in the next column, the heading starts that column too */
  function pgKeepHeads(flow, colW) {
    const hs = [...flow.querySelectorAll(".pg-cname, .pg-subname")];
    hs.forEach((h) => { if (h.style.breakBefore) { h.style.breakBefore = ""; h.style.webkitColumnBreakBefore = ""; } });
    const colOf = (r) => Math.floor((flow.getBoundingClientRect().right - (r.left + r.right) / 2) / (colW + PG_GAP));   // RTL: 0 = rightmost
    for (const h of hs) {
      const nx = h.nextElementSibling; if (!nx) continue;
      const hr = h.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(nx);
      const first = [...rg.getClientRects()].find((q) => q.width > 0 && q.height > 0);
      if (!first) continue;
      if (colOf(first) !== colOf(hr)) {
        h.style.breakBefore = "column"; h.style.webkitColumnBreakBefore = "always";
      }
    }
  }
  function lastPage(flow) {
    let el = flow.lastElementChild;
    while (el && el.classList.contains("pg-end")) el = el.previousElementSibling;
    if (!el) return 0;
    const rs = el.getClientRects(); if (!rs.length) return 0;
    const fr = flow.getBoundingClientRect(), r = rs[rs.length - 1];
    let lo = r, x = (r.left + r.right) / 2 - fr.left;
    for (const q of rs) { const qx = (q.left + q.right) / 2 - fr.left; if (qx < x) { x = qx; lo = q; } }   // leftmost fragment = last page
    return Math.max(0, Math.floor((PG.W - x) / (PG.W + PG_GAP)));
  }
  /* right-to-left pages: page 0 is the flow's own box; page k lies k page-widths to its left */
  function pageOf(el) {
    const flow = $("#pgFlow"), fr = flow.getBoundingClientRect(), r = el.getBoundingClientRect();
    const x = (r.left + r.right) / 2 - fr.left;
    return Math.max(0, Math.floor((PG.W - x) / (PG.W + PG_GAP)));
  }
  function pagerMove(animate = true) {
    const flow = $("#pgFlow"); if (!flow) return;
    flow.style.transition = animate ? "" : "none";
    flow.style.transform = pgVert() ? "" : `translateX(${PG.page * (PG.W + PG_GAP)}px)`;
    if (!animate) { void flow.offsetWidth; flow.style.transition = ""; }
    const it = PG.items[PG.idx], b = book(PG.slug);
    $("#pgWhere").textContent = it.type === "intro" ? (it.parts.length === 1 ? introName(commMeta(it.parts[0].cid)) : "הקדמות") + (it.parsha ? ` · פרשת ${(INDEX.parshiot.find((x) => x.id === it.parsha) || {}).he || ""}` : "")
      : it.type === "haft" ? `הפטרה · ${book(it.s).he} ${plainGem(it.c)}:${plainGem(it.v)}`
      : `${b.he} ${plainGem(it.c)}:${plainGem(it.v)}`;
    $("#pgCount").textContent = PG.pages > 1 ? `${PG.page + 1} / ${PG.pages}` : "";
    clearTimeout(PG.saveT); PG.saveT = setTimeout(savePgPlace, 250);
    $$(".pg-btn[data-go='-1']").forEach((x) => (x.disabled = pgNextIdx(-1) < 0 && !nbBook(PG.slug, -1)));
    const np = pgParshaEnd();
    $$(".pg-btn[data-go='1']").forEach((x) => {
      x.disabled = pgNextIdx(1) < 0 && !nbBook(PG.slug, 1);
      x.classList.toggle("np", !!np);
      const lbl = np ? `<span class="pg-w">לפרשת </span>${esc(np.he)}` : `<span class="pg-w">הפסוק </span>הבא`;
      if (x.dataset.lbl !== lbl) { x.dataset.lbl = lbl; x.innerHTML = lbl + `<svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M6.5 2L3.5 5l3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`; x.title = np ? `On to Parashat ${np.en}` : "Next pasuk (↓)"; }
    });
  }
  /* in the Torah, the last page of a parsha (its haftarah's, when it's shown): the parsha that comes next — Pages
     doesn't run on into it by itself; the bottom button takes you there */
  function pgParshaEnd() {
    if (!PG || book(PG.slug).section !== "torah" || PG.page < PG.pages - 1) return null;
    const here = pgParshaOf(PG.items[PG.idx]); if (!here) return null;
    const i = pgNextIdx(1);
    if (i >= 0 && pgParshaOf(PG.items[i]) === here) return null;
    const P = INDEX.parshiot, k = P.findIndex((x) => x.id === here);
    return P[k + 1] || null;
  }
  /* the next (or previous) pasuk's place in the list — introductions are left out (they open from their button) */
  function pgNextIdx(dir, from = PG.idx) {
    if (dir < 0 && from > 0 && PG.items[from].type !== "intro" && PG.items[from - 1].type === "intro") return from - 1;
    // going back never lands in the previous parsha's haftarah: from a parsha's start it's that parsha's last pasuk
    const here = dir < 0 ? pgParshaOf(PG.items[from]) : null;
    for (let i = from + dir; i >= 0 && i < PG.items.length; i += dir) {
      const x = PG.items[i];
      if (x.type === "intro" || (dir < 0 && x.type === "haft" && x.pid !== here)) continue;
      return i;
    }
    return -1;
  }
  /* the pasuk list under where you are: every pasuk of the sefer, perek by perek (and each haftarah where it's read),
     opened at the pasuk you're on */
  /* the list between ‹ the next and the previous pasuk › : the meforshim you have on, that say something on this pasuk —
     pick one and the pages go to it (the owner, 16 Dec 2026) */
  function fillJump() {
    const sel = $("#pgJump"); if (!sel) return;
    const hs = $$("#pgFlow h3.pg-cname").map((h) => { const c = h.nextElementSibling; return c && c.classList.contains("pg-c") ? [c.dataset.cid, h.textContent.trim()] : null; }).filter(Boolean);
    const seen = new Set(), list = hs.filter(([cid]) => (seen.has(cid) ? false : seen.add(cid)));
    const sig = list.map((x) => x[0]).join(",");
    if (sel.dataset.sig !== sig || !sel.options.length) {
      sel.dataset.sig = sig;
      sel.innerHTML = `<option value="">הפסוק</option>` + (list.length ? `<optgroup label="${list.length} מפרשים על הפסוק">${list.map(([cid, he]) => `<option value="${esc(cid)}">${esc(he)}</option>`).join("")}</optgroup>` : `<option value="" disabled>אין פירוש על פסוק זה</option>`);
    }
    sel.value = "";
    sel.title = list.length ? "Go to one of the meforshim on this pasuk" : "No meforash you have on says anything on this pasuk";
  }
  function pasukStep(dir) {
    if (!PG) return;
    const i = pgNextIdx(dir);
    if (i >= 0) { pagerShow(i, 0, dir); return; }
    if (dir > 0 && nbBook(PG.slug, 1)) location.hash = chapterHash(nbBook(PG.slug, 1), 1, 1);
    else if (dir < 0 && nbBook(PG.slug, -1)) { const ps = nbBook(PG.slug, -1), pb = book(ps), lc = pb.verses.length; location.hash = chapterHash(ps, lc, pb.verses[lc - 1]); }
  }
  function pagerShow(idx, page, dir = 1) {
    const animate = PG.shown && !quietShow && idx !== PG.idx && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    PG.idx = idx; PG.shown = true;
    const flow = $("#pgFlow"), stage = $("#pgStage");
    const ghost = animate ? pgGhost(stage) : null;
    hideMinePhrase();
    const { top, body } = pagerItemHTML(PG.items[idx]);
    $("#pgTop").innerHTML = top;
    flow.innerHTML = body + `<span class="pg-end"></span>`;
    PG.page = 0; pagerLayout(false);
    PG.page = page === "last" ? PG.pages - 1 : Math.min(page || 0, PG.pages - 1);
    pagerMove(false);
    if (pgVert()) { const vp0 = $(".pg-viewport"); if (vp0) vp0.scrollTop = 0; }
    fillJump();
    if (ghost) pgSlide(stage, ghost, dir);
    // where we are: address, picker, aliyah button, Continue reading
    const it = PG.items[idx];
    let pos;
    if (it.type === "haft") {
      const p = INDEX.parshiot.find((x) => x.id === it.pid);
      pos = { s: PG.slug, c: p.range[3], v: p.range[4], haft: true, pid: it.pid, at: { s: it.s, c: it.c, v: it.v } };
      history.replaceState(null, "", `#parsha-${it.pid}-haftarah`);
    } else if (it.type === "intro" && it.parsha) {
      const p = INDEX.parshiot.find((x) => x.id === it.parsha);
      pos = { s: PG.slug, c: p.range[1], v: p.range[2] };
      history.replaceState(null, "", `#parsha-${p.id}`);
    } else {
      pos = it.type === "pasuk" ? { s: PG.slug, c: it.c, v: it.v } : { s: PG.slug, c: 1, v: 1 };
      history.replaceState(null, "", it.type === "pasuk" ? chapterHash(PG.slug, it.c, it.v) : chapterHash(PG.slug, 1));
    }
    readerState.lastPos = pos; current.c = pos.c; current.v = it.type === "pasuk" ? it.v : null;
    setPicker({ view: "chapter", slug: PG.slug, c: pos.c });
    if (it.type === "pasuk") saveLast(pos);
    updateAliyahBtn(pos);
    // get this parsha's haftarah (text, Rashi, translation) ready before it's reached
    if (settings.haftarah && book(PG.slug).section === "torah" && it.type === "pasuk") {
      const p = INDEX.parshiot.find((x) => inParsha(x, pos)); if (p) preloadParshaHaftarot(p);
    }
  }
  /* swipe, wheel and the arrow keys: page by page, then on to the next (previous) pasuk */
  /* which parsha a page belongs to (a haftarah to its own parsha; the sefer's introductions to its first) */
  function pgParshaOf(it) {
    if (!it) return null;
    if (it.type === "haft") return it.pid;
    if (it.type === "intro") { if (it.parsha) return it.parsha; const f = INDEX.parshiot.find((p) => p.range[0] === PG.slug); return f ? f.id : null; }
    const p = parshiotAt(PG.slug, it.c, it.v)[0]; return p ? p.id : null;
  }
  function pagerStep(dir, swipe) {
    if (!PG) return;
    if (dir > 0 && PG.page < PG.pages - 1) { PG.page++; pagerMove(); return; }
    if (dir > 0) { const np = pgParshaEnd(); if (np) { pagerMove(); toast(`סוף הפרשה · לפרשת ${np.he} בכפתור למטה`); return; } }
    if (dir < 0 && PG.page > 0) { PG.page--; pagerMove(); return; }
    // a swipe back stops at the start of the parsha (the buttons still go on back)
    if (swipe && dir < 0 && book(PG.slug).section === "torah") {
      const i = pgNextIdx(-1), here = pgParshaOf(PG.items[PG.idx]);
      if (i < 0 || pgParshaOf(PG.items[i]) !== here) {
        pagerMove();
        const p = INDEX.parshiot.find((x) => x.id === here); toast(p ? `תחילת פרשת ${p.he}` : "תחילת הפרשה");
        return;
      }
    }
    const i = pgNextIdx(dir);
    if (i >= 0) { pagerShow(i, dir > 0 ? 0 : "last", dir); return; }
    pasukStep(dir);                                                     // on into the next (previous) sefer
  }
  /* the page as it is now, laid over the stage while the new one is put in its place */
  function pgGhost(stage) {
    const g = stage.cloneNode(true);
    g.removeAttribute("id"); g.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
    g.classList.add("pg-ghost"); g.setAttribute("aria-hidden", "true");
    g.style.top = stage.offsetTop + "px"; g.style.left = stage.offsetLeft + "px";
    g.style.width = stage.offsetWidth + "px"; g.style.height = stage.offsetHeight + "px";
    stage.parentElement.append(g);
    return g;
  }
  /* the old page goes one way and fades as the new one comes in from the other (next: from the left, like a sefer) */
  function pgSlide(stage, ghost, dir) {
    const d = dir >= 0 ? 1 : -1, ease = "cubic-bezier(.22,.61,.36,1)", ms = 340;
    const go = (el, kf, done) => { const a = el.animate(kf, { duration: ms, easing: ease }); if (done) a.onfinish = a.oncancel = done; };
    go(ghost, [{ transform: "none", opacity: 1 }, { transform: `translateX(${d * 70}px)`, opacity: 0 }], () => ghost.remove());
    go(stage, [{ transform: `translateX(${-d * 70}px)`, opacity: 0 }, { transform: "none", opacity: 1 }]);
    setTimeout(() => ghost.isConnected && ghost.remove(), ms + 200);
  }
  function pagerGoTo(c, v) {
    if (!PG) return;
    let i = v ? PG.items.findIndex((it) => it.type === "pasuk" && it.c === c && it.v === v)
              : PG.items.findIndex((it) => it.type === "pasuk" && it.c === c);
    if (i < 0) i = PG.firstPasuk;
    closeAllDialogs();
    pagerShow(i, 0, i >= PG.idx ? 1 : -1);
  }
  /* ── the translation of a comment: tap its dibbur hamatchil (or an introduction's paragraph) — published English
     only (Rashi: Metsudah / Judaica Press; Ramban: Chavel); the other meforshim are in Hebrew only ── */
  /* where each meforash's English comes from (shown under it in the translation window) */
  const EN_SRC = {
    rashi: "Metsudah · Judaica Press", ramban: "Charles B. Chavel", rashbam: "Eliyahu Munk", bachya: "Eliyahu Munk", sforno: "Eliyahu Munk",
    orhachaim: "Eliyahu Munk (Sefaria Community Translation or Metsudah where Munk has none)",
    ibnezra: "Strickman & Silver (Torah) · Friedländer (Yeshayahu) · elsewhere Sefaria Community Translation, Metsudah, Feuer, Wikisource",
    kliyakar: "Sefaria Community Translation · Metsudah · Mike Feuer",
    malbim: "Sefaria Community Translation · Metsudah", guraryeh: "Sefaria Community Translation · Metsudah",
    chizkuni: "Eliyahu Munk (Metsudah or Sefaria Community Translation where Munk has none)",
    baalhaturim: "Metsudah · Mike Feuer · Sefaria Community Translation",
    radak: "Eliyahu Munk (Bereshit) · Yitzhak Berger (Divrei Hayamim) · R. G. Finch (Tehillim 1–41) · Mike Feuer · McCaul · Sefaria Community Translation",
    ralbag: "Mike Feuer · Sefaria Community Translation", abarbanel: "Sefaria Community Translation · Metsudah · D. E. Cohen",
  };
  const enSrcFor = (cid, s) => cid === "midrash" ? (/רבה$/.test((midT(s) || [""])[0]) ? "The Sefaria Midrash Rabbah, 2022 (CC-BY)" : "Sefaria Community Translation · Mike Feuer")
    : cid !== "ibnezra" ? EN_SRC[cid]
    : book(s).section === "torah" ? "H. Norman Strickman & Arthur M. Silver (some comments Jay F. Shachter)"
    : s === "isaiah" ? "M. Friedländer" : "Sefaria Community Translation · Metsudah · Mike Feuer · Wikisource";
  function enClean(html) {
    const t = document.createElement("template"); t.innerHTML = html || "";
    t.content.querySelectorAll("sup.footnote-marker, i.footnote, .footnote").forEach((n) => n.remove());
    return t.innerHTML.trim().split(RE_BR).filter((x) => x.replace(/<[^>]+>/g, "").trim()).join(PP);   // the translation's own paragraphs
  }
  /* ── Your own translations and linked phrases ──
     myTx:    key → { en, t }  — your English for a whole comment / introduction paragraph (shown instead of the
              published one in the window, and used when copying)
     myPairs: key → [{ id, hn, hk, ht, en, ek, et, own, t }] — a Hebrew phrase you linked to its English: found again by
              its letters (hn, nikkud and punctuation ignored, the hk-th time they occur), the English likewise (en/ek)
              or typed by you (own). In Pages (Settings › Pages, on by default) these phrases are marked; tap one for
              its English in a strip at the foot of the page — the phrase-by-phrase translation, for what you linked.
     key: "c:cid:s:c:v:i" for a comment, "i:cid:s:key:p" for an introduction paragraph. Kept with your account. */
  let myTx = store.get("mytx", {}), myPairs = store.get("pairs", {});
  const saveMyTx = () => store.set("mytx", myTx), saveMyPairs = () => store.set("pairs", myPairs);
  /* your layout of a comment's Hebrew (store "myhe", key → {he, t}): its paragraph breaks, punctuation and bold can
     differ from the source, and vowels can be added — the letters, and the vowels the source has, stay (heCheck) */
  let myHe = store.get("myhe", {});
  const saveMyHe = () => store.set("myhe", myHe);
  const myHeOf = (key) => (myHe[key] && myHe[key].he) || null;
  const heSig = (t) => String(t || "").replace(/[^\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7\u05D0-\u05EAa-zA-Z0-9]/g, "");
  /* (the owner, 19 Dec 2026: "allow adding vowels, and removing existing punctuation, but not removing existing
     vowels"): the text as letters, each with the marks on it (vowels, dagesh, shin dots, cantillation) and the
     punctuation after it (g). Your Hebrew must have the same letters in the same order, and on each letter every
     mark the source has there; you may add marks, and add or take off punctuation. */
  const HE_MARK = /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/, HE_BASE = /[\u05D0-\u05EAa-zA-Z0-9]/, HE_FMT = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/;
  const HE_VOWEL = /[\u05B0-\u05BB\u05C7]/;
  function heClusters(t) {
    const out = []; let lead = "", loose = 0, prev = false;
    for (const c0 of String(t || "")) for (const ch of c0.normalize("NFD")) {
      if (HE_FMT.test(ch)) continue;
      if (HE_BASE.test(ch)) { out.push({ b: ch, m: [], g: "" }); prev = true; }
      else if (HE_MARK.test(ch)) { if (prev) out[out.length - 1].m.push(ch); else loose++; }
      else { prev = false; if (!/\s/.test(ch)) { if (out.length) out[out.length - 1].g += ch; else lead += ch; } }
    }
    return { out, lead, loose };
  }
  // the marks on a letter that the source doesn't have there
  const heExtra = (orig, now) => { const have = now.slice(); for (const m of orig) { const j = have.indexOf(m); if (j < 0) return null; have.splice(j, 1); } return have; };
  /* "" when b keeps a's letters and their marks; otherwise why not */
  function heCheck(a, b) {
    const A = typeof a === "string" ? heClusters(a) : a, B = heClusters(b);
    if (A.out.length !== B.out.length || A.out.some((x, k) => x.b !== B.out[k].b)) return "words";
    for (let k = 0; k < A.out.length; k++) {
      const ex = heExtra(A.out[k].m, B.out[k].m); if (!ex) return "vowels";
      if (ex.some((m) => B.out[k].m.filter((x) => x === m).length > 1)) return "twice";
      if (ex.some((m) => HE_VOWEL.test(m)) && B.out[k].m.filter((x) => HE_VOWEL.test(x)).length > 1 && B.out[k].b !== "\u05D5") return "two";
    }
    if (B.loose !== A.loose) return B.loose > A.loose ? "loose" : "vowels";
    return "";
  }
  /* the source HTML as the editor shows it: text, bold and paragraph breaks only */
  function heEditHTML(html) {
    const t = document.createElement("template"); t.innerHTML = html || "";
    t.content.querySelectorAll("sup, i.footnote, .footnote").forEach((n) => n.remove());
    const walk = (node) => [...node.childNodes].map((n) => n.nodeType === 3 ? esc(n.data) : n.nodeName === "BR" ? "<br>" : /^(B|STRONG)$/.test(n.nodeName) ? `<b>${walk(n)}</b>` : walk(n)).join("");
    return walk(t.content).replace(/(\s*<br>\s*)+/g, "<br>").replace(/^(<br>)+|(<br>)+$/g, "");
  }
  /* what's in the editor, back to the stored form: bold as the page shows it, a <br> between paragraphs */
  function heEditSerialize(ed) {
    const toks = [];
    const blockish = (n) => n.nodeType === 1 && /^(DIV|P)$/.test(n.nodeName);
    const walk = (node) => {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { if (n.data) toks.push({ t: n.data, b: parseInt(getComputedStyle(n.parentElement).fontWeight, 10) >= 600 }); }
        else if (n.nodeName === "BR") toks.push({ br: true });
        else if (blockish(n)) { if (toks.length) toks.push({ br: true }); walk(n); }
        else if (n.nodeType === 1) walk(n);
      }
    };
    walk(ed);
    let out = "", inB = false;
    for (const k of toks) {
      if (k.br) { if (inB) { out += "</b>"; inB = false; } out += "<br>"; continue; }
      const bold = k.b && k.t.trim() ? true : k.t.trim() ? false : inB;
      if (bold && !inB) { out += "<b>"; inB = true; } else if (!bold && inB) { out += "</b>"; inB = false; }
      out += esc(k.t);
    }
    if (inB) out += "</b>";
    return out.replace(/\u00A0/g, " ").replace(/(\s*<br>\s*)+/g, "<br>").replace(/^(<br>)+|(<br>)+$/g, "").replace(/<b>(\s*)<\/b>/g, "$1").replace(/<\/b>(\s*)<b>/g, "$1");
  }
  const txKeyOf = (comm, d, s) => (comm ? `c:${d.cid}:${s}:${+d.c}:${+d.v}:${+d.i}` : `i:${d.cid}:${s}:${d.key}:${+d.p}`);
  const mineHTML = (t) => esc(String(t || "").trim()).split(/\n\s*\n/).map((x) => x.replace(/\n/g, "<br>")).join(PP);
  /* your translation of a whole comment: kept as HTML since Dec 2026 (m.h) — bold, italics, paragraphs — older ones as text */
  function myTxHTML(m) {
    if (!m || !m.en) return "";
    if (!m.h) return mineHTML(m.en);
    const t = document.createElement("template"); t.innerHTML = m.en;
    const walk = (node) => [...node.childNodes].map((n) => n.nodeType === 3 ? esc(n.data) : n.nodeName === "BR" ? "<br>" : n.nodeName === "SPAN" && n.classList.contains("pp") ? PP
      : /^(B|STRONG)$/.test(n.nodeName) ? `<b>${walk(n)}</b>` : /^(I|EM)$/.test(n.nodeName) ? `<i>${walk(n)}</i>` : walk(n)).join("");
    return walk(t.content);
  }
  /* what's in a rich editor (your translation), back to stored HTML: text, bold, italics, line and paragraph breaks */
  function richSerialize(ed) {
    let out = "";
    const walk = (node, first) => {
      let k = 0;
      for (const n of node.childNodes) {
        if (n.nodeType === 3) out += esc(n.data);
        else if (n.nodeName === "BR") out += "<br>";
        else if (n.nodeName === "SPAN" && n.classList.contains("pp")) out += PP;
        else if (/^(DIV|P)$/.test(n.nodeName)) { if (out) out += PP; walk(n); }
        else if (/^(B|STRONG)$/.test(n.nodeName) || (n.nodeType === 1 && parseInt(getComputedStyle(n).fontWeight, 10) >= 600 && n.nodeName === "SPAN")) { out += "<b>"; walk(n); out += "</b>"; }
        else if (/^(I|EM)$/.test(n.nodeName)) { out += "<i>"; walk(n); out += "</i>"; }
        else if (n.nodeType === 1) walk(n);
        k++;
      }
    };
    walk(ed);
    const P = PP.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return out.replace(/\u00A0/g, " ").replace(new RegExp(`(\\s*(${P}|<br>)\\s*){2,}`, "g"), PP).replace(new RegExp(`^(\\s*(${P}|<br>))+|((${P}|<br>)\\s*)+$`, "g"), "")
      .replace(/<b>(\s*)<\/b>/g, "$1").replace(/<i>(\s*)<\/i>/g, "$1").trim();
  }
  /* [a, b) of an element's text as HTML, bold kept (the English of a piece in the My Translation bar) */
  function htmlSlice(root, a, b) {
    const { list } = textNodes(root); let out = "", bold = false;
    for (const { n, a: s0 } of list) {
      const s1 = s0 + n.data.length; if (s1 <= a || s0 >= b) continue;
      const t = n.data.slice(Math.max(0, a - s0), Math.min(n.data.length, b - s0));
      const bb = n.parentElement && n.parentElement.closest("b, strong"), isB = !!(bb && root.contains(bb));
      if (isB && !bold) { out += "<b>"; bold = true; } else if (!isB && bold) { out += "</b>"; bold = false; }
      out += esc(t);
    }
    if (bold) out += "</b>";
    return out.replace(/\s+/g, " ").trim();
  }
  /* is all of [a, b) of an element's text bold? */
  function rangeBold(root, a, b) {
    const { list } = textNodes(root); let any = false;
    for (const { n, a: s0 } of list) {
      const s1 = s0 + n.data.length; if (s1 <= a || s0 >= b) continue;
      if (!n.data.slice(Math.max(0, a - s0), Math.min(n.data.length, b - s0)).trim()) continue;
      const bb = n.parentElement && n.parentElement.closest("b, strong"); if (!(bb && root.contains(bb))) return false; any = true;
    }
    return any;
  }
  /* a highlight rounded out the way a reader means it: whole words; an opening bracket or quote right before it;
     a closing one that closes one inside it; and a comma, semicolon, colon or full stop right after it */
  function roundSel(text, a, b) {
    const inWord = (ch) => !!ch && !/[\s\u05BE\u05C0\u05C3.,;:!?()[\]{}"“”«»—–\-/]/.test(ch);
    while (a < b && !inWord(text[a])) a++;
    while (b > a && !inWord(text[b - 1])) b--;
    if (a >= b) return null;
    while (a > 0 && inWord(text[a - 1])) a--;
    while (b < text.length && inWord(text[b])) b++;
    while (a > 0 && "([{“«\"".includes(text[a - 1])) a--;
    const PAIR = { ")": "(", "]": "[", "}": "{", "”": "“", "»": "«" };
    const count = (ch) => text.slice(a, b).split(ch).length - 1;
    for (;;) {
      const ch = text[b]; if (!ch) break;
      if (PAIR[ch]) { if (count(PAIR[ch]) > count(ch)) { b++; continue; } break; }
      if (ch === '"') { if (count('"') % 2 === 1) { b++; continue; } break; }
      if (",;:.׃".includes(ch)) { b++; continue; }
      break;
    }
    return [a, b];
  }
  /* the Hebrew of a phrase with only its punctuation changed: the source's letters and vowels, your punctuation and spaces */
  function mergePunct(seg, edited) {
    const isMark = (ch) => /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/.test(ch), isLetter = (ch) => /[\u05D0-\u05EAa-zA-Z0-9]/.test(ch);
    const cl = []; for (let i = 0; i < seg.length;) { if (isLetter(seg[i])) { let j = i + 1; while (j < seg.length && isMark(seg[j])) j++; cl.push(seg.slice(i, j)); i = j; } else i++; }
    let out = "", k = 0;
    for (let i = 0; i < edited.length;) {
      const ch = edited[i];
      if (isLetter(ch)) { if (k >= cl.length) return null; out += cl[k++]; i++; while (i < edited.length && isMark(edited[i])) i++; }
      else if (isMark(ch)) i++;
      else { out += ch; i++; }
    }
    return k === cl.length ? out : null;
  }
  const NH = (ch) => (/[\u05D0-\u05EA]/.test(ch) ? ch : ""), NE = (ch) => (/[a-z0-9\u00C0-\u024F]/i.test(ch) ? ch.toLowerCase() : "");
  function normMap(text, f) { let n = "", map = []; for (let k = 0; k < text.length; k++) { const x = f(text[k]); if (x) { n += x; map.push(k); } } return { n, map }; }
  /* the text nodes of an element (leaving out what isn't the text: buttons, the source line), with their offsets */
  function textNodes(root) {
    const out = []; let pos = 0;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest("button, .cmp-src, .no-tx") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    let n; while ((n = w.nextNode())) { out.push({ n, a: pos }); pos += n.data.length; }
    return { list: out, text: out.map((x) => x.n.data).join("") };
  }
  /* a phrase found by its letters, stretched over the punctuation it was picked with (an opening bracket or quote
     before it, a closing one and a full stop after it), where the text has it */
  function withPunct(text, r, t) {
    if (!r || !t) return r;
    let [a, b] = r;
    const lead = ((String(t).match(/^[^\p{L}\p{N}\p{M}]*/u) || [""])[0]).replace(/\s+/g, ""), trail = ((String(t).match(/[^\p{L}\p{N}\p{M}]*$/u) || [""])[0]).replace(/\s+/g, "");
    if (lead && text.slice(a - lead.length, a) === lead) a -= lead.length;
    if (trail && text.slice(b, b + trail.length) === trail) b += trail.length;
    return [a, b];
  }
  /* where a phrase is: its letters, the k-th time they occur → [start, end) in the element's text */
  function findPhrase(text, needle, k, f) {
    if (!needle) return null;
    const { n, map } = normMap(text, f);
    let at = -1; for (let j = 0; j <= (k || 0); j++) { at = n.indexOf(needle, at + 1); if (at < 0) return null; }
    return [map[at], map[at + needle.length - 1] + 1];
  }
  function phraseOf(text, a, b, f) {          // a selection → { n: its letters, k: which time they occur, t: as shown }
    const pre = normMap(text.slice(0, a), f).n, sel = normMap(text.slice(a, b), f).n;
    if (!sel) return null;
    const all = normMap(text, f).n; let k = 0, at = -1;
    while ((at = all.indexOf(sel, at + 1)) >= 0 && at < pre.length) k++;
    return { n: sel, k, t: text.slice(a, b).trim() };
  }
  /* wrap [a, b) of an element's text in <mark>/<span>s, one per text node it crosses */
  function wrapRange(root, a, b, make) {
    for (const { n, a: off } of textNodes(root).list) {
      const L = n.data.length, s0 = Math.max(a, off), e0 = Math.min(b, off + L);
      if (s0 >= e0) continue;
      let node = n;
      if (s0 > off) node = node.splitText(s0 - off);
      if (e0 < off + L) node.splitText(e0 - s0);
      const w = make(); node.parentNode.insertBefore(w, node); w.append(node);
    }
  }
  /* a comment's Hebrew HTML with your linked phrases marked (Pages) */
  /* your English for a linked phrase: typed over the published words (pr.my; the published words stay in pr.et, so
     you can go back to them), or typed for Hebrew words with no English picked (pr.own; your words in pr.et) */
  const pairMine = (pr) => (pr.my != null ? pr.my : pr.own ? pr.et : null);
  const pairOrig = (pr) => (pr.my != null ? pr.et : pr.own ? "" : pr.et);
  const pairEdited = (pr) => pr.my != null || !!pr.own;
  /* a comment's English with your linked phrases: each one's English found by its letters and wrapped (mark: the
     popup's coloured marks), and the ones you typed over replaced by your words — right to left, so the offsets
     still hold after a replacement; without mark only the replacements are made (copying) */
  function paintEnPairs(root, list, mark) {
    const { text } = textNodes(root), found = [];
    list.forEach((pr, k) => {
      if (pr.own || !pr.en || (!mark && pr.my == null)) return;
      const r = withPunct(text, findPhrase(text, pr.en, pr.ek, NE), pr.et); if (r) found.push([r[0], r[1], pr, k]);
    });
    found.sort((x, y) => y[0] - x[0]);
    let lastStart = Infinity;
    for (const [a, b, pr, k] of found) {
      if (b > lastStart) continue;                       // overlaps one already done
      lastStart = a;
      const mks = [];
      wrapRange(root, a, b, () => { const m = document.createElement(mark ? "mark" : "span"); if (mark) { m.className = `pair p${k % 6}${pr.my != null ? " ed" : ""}`; m.dataset.pid = pr.id; } mks.push(m); return m; });
      if (pr.my != null && mks.length) {
        mks.slice(1).forEach((x) => x.remove());
        if (mark) mks[0].innerHTML = pr.myB ? `<b>${esc(pr.my)}</b>` : esc(pr.my);
        else { const t = document.createElement("template"); t.innerHTML = pr.myB ? `<b>${esc(pr.my)}</b>` : esc(pr.my); mks[0].replaceWith(t.content); }
      }
    }
  }
  /* My Translation (Settings › Pages, settings.myPhrases): a comment or paragraph you've linked phrases in is read like
     the Gemara on Mercava — every part of it can be tapped for its English in the strip under the page, and ‹ › go
     on piece by piece. The pieces are your linked phrases and, between them, whatever is left, in one piece each */
  /* a comment's quotations of pesukim, red: their places are in letters of the comment, so nikkud or your own layout
     of the Hebrew don't move them */
  function markQuotes(html, ranges) {
    if (!ranges || !ranges.length) return html;
    const t = document.createElement("div"); t.innerHTML = html;
    const { text } = textNodes(t), { map } = normMap(text, NH);
    for (const [a, b] of ranges.slice().reverse()) {
      if (a >= map.length || b - 1 >= map.length || b <= a) continue;
      wrapRange(t, map[a], map[b - 1] + 1, () => { const sp = document.createElement("span"); sp.className = "pq"; return sp; });
    }
    return t.innerHTML;
  }
  /* a section with no dibbur hamatchil (an introduction's paragraph, say): its first word, in red, is what opens the popup */
  function firstWordTrigger(html) {
    if (/<b class="dh"/.test(html)) return html;
    const t = document.createElement("div"); t.innerHTML = html;
    const w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const m = /\S+/.exec(n.data); if (!m) continue;
      const word = n.splitText(m.index); word.splitText(m[0].length);
      const sp = document.createElement("span"); sp.className = "dh dh-w"; sp.setAttribute("role", "button"); sp.tabIndex = 0; sp.title = "Translation";
      word.replaceWith(sp); sp.append(word);
      return t.innerHTML;
    }
    return html;
  }
  function markMine(key, html, hasEn) {
    if (!settings.myPhrases) return html;
    const ps = myPairs[key] || [];
    if (!ps.length) return html;                                       // nothing linked: the comment is one, and opens the popup
    const t = document.createElement("div"); t.innerHTML = html;
    const { text } = textNodes(t), HEB = /[\u05D0-\u05EA]/;
    const rs = []; for (const pr of ps) { const r = withPunct(text, findPhrase(text, pr.hn, pr.hk, NH), pr.ht); if (r) rs.push([r[0], r[1], pr]); }
    if (!rs.length) return html;
    rs.sort((a, b) => a[0] - b[0]);
    const segs = []; let at = 0;
    const gap = (a, b) => { while (a < b && /\s/.test(text[a])) a++; while (b > a && /\s/.test(text[b - 1])) b--; if (HEB.test(text.slice(a, b))) segs.push([a, b, null]); };
    for (const [a, b, pr] of rs) { if (a < at) continue; gap(at, a); segs.push([a, b, pr]); at = b; }
    gap(at, text.length);
    segs.forEach(([a, b, pr], n) => wrapRange(t, a, b, () => {
      const sp = document.createElement("span");
      sp.className = "ph-mine " + (!pr ? "gap" : pairEdited(pr) ? "ed" : "ln"); sp.dataset.key = key; sp.dataset.n = n; if (pr) sp.dataset.pid = pr.id;
      return sp;
    }));
    return t.innerHTML;
  }
  /* the English a comment's pieces are read against: your translation of the whole comment if you wrote one, else the published */
  function mineEnHtml(host, key) {
    if (host.classList.contains("pg-pasuk")) { const mt = myTx[key]; if (mt && mt.en) return { html: myTxHTML(mt), yours: true }; const t = resolved.get(textUrl(host.dataset.s)); return { html: t ? enClean(((t.en || [])[+host.dataset.c - 1] || [])[+host.dataset.v - 1] || "") : "" }; }
    const m = myTx[key]; if (m && m.en) return { html: myTxHTML(m), yours: true };
    const d = host.dataset, cm = commMeta(d.cid); if (!cm || !cm.enDir) return { html: "" };
    if (host.classList.contains("pg-c")) {
      const url = commEnUrl(d.cid, d.s); if (!resolved.has(url) && !MISSING.has(url)) return null;   // not loaded yet
      return { html: enClean(at(resolved.get(url), +d.c, +d.v)[+d.i] || "") };
    }
    const sec = ((PG.intros[d.cid] || []).find((x) => x.key === d.key)) || {};
    return { html: enClean((sec.en_p || [])[+d.p] || "") };
  }
  /* each piece's English: a linked phrase — its English (yours, if you typed it); between them — the English between
     theirs, in one stretch */
  function minePieces(host) {
    const els = $$(".ph-mine", host); if (!els.length) return null;
    const key = els[0].dataset.key, list = myPairs[key] || [], segs = [], byN = new Map();
    for (const x of els) {
      const n = +x.dataset.n;
      if (!byN.has(n)) { byN.set(n, segs.length); segs.push({ n, key, pr: x.dataset.pid ? list.find((p) => p.id === x.dataset.pid) || null : null, els: [] }); }
      segs[byN.get(n)].els.push(x);
    }
    const src = mineEnHtml(host, key); if (!src) return { key, segs, loading: true };
    const div = document.createElement("div"); div.innerHTML = src.html; $$(".pp", div).forEach((x) => x.replaceWith(" "));
    const { text } = textNodes(div), rng = new Map();
    for (const sg of segs) if (sg.pr && !sg.pr.own && sg.pr.en) { const r = withPunct(text, findPhrase(text, sg.pr.en, sg.pr.ek, NE), sg.pr.et); if (r) rng.set(sg.n, r); }
    segs.forEach((sg, k) => {
      if (sg.pr) {
        const m = pairMine(sg.pr), r = rng.get(sg.n);
        sg.en = m != null ? m : sg.pr.et || ""; sg.yours = pairEdited(sg.pr) || src.yours;
        sg.enHtml = sg.pr.my != null ? (sg.pr.myB ? `<b>${esc(m)}</b>` : esc(m)) : sg.pr.own ? esc(m || "") : r ? htmlSlice(div, r[0], r[1]) : esc(sg.en);
        return;
      }
      let a = 0, b = text.length;
      for (let j = k - 1; j >= 0; j--) { const r = rng.get(segs[j].n); if (r) { a = r[1]; break; } }
      for (let j = k + 1; j < segs.length; j++) { const r = rng.get(segs[j].n); if (r) { b = r[0]; break; } }
      sg.span = `${a}:${b}`;
      while (a < b && /[\s.,;:)\]—–-]/.test(text[a])) a++;
      while (b > a && /\s/.test(text[b - 1])) b--;
      sg.en = b > a ? text.slice(a, b).replace(/\s+/g, " ").trim() : ""; sg.enHtml = b > a ? htmlSlice(div, a, b) : ""; sg.yours = src.yours;
    });
    // the English in another order than the Hebrew can leave a stretch with nothing between its neighbours' English:
    // it then reads with the next stretch that has English (or the one before) — the two light up together
    const gaps = segs.filter((x) => !x.pr);
    // a comment divided only into stages (no English linked): the stretches between have no English either
    if (!rng.size && segs.some((x) => x.pr && x.pr.stage)) gaps.forEach((g) => { g.en = ""; g.enHtml = ""; g.span = `g${g.n}`; });
    gaps.forEach((g, k) => {
      if (/[a-z0-9]/i.test(g.en)) return;
      const o = gaps.slice(k + 1).find((x) => /[a-z0-9]/i.test(x.en)) || gaps.slice(0, k).reverse().find((x) => /[a-z0-9]/i.test(x.en));
      if (o) { g.span = o.span; g.en = o.en; g.enHtml = o.enHtml; }
    });
    return { key, segs };
  }
  let MINE_AT = null;                                  // the piece shown: {key, n}
  function showMinePhrase(sp) {
    if (!PG) return;
    const host = sp.closest(".pg-c, .pg-para, .pg-pasuk"); if (!host) return;
    const P = minePieces(host); if (!P) return;
    const n = +sp.dataset.n, sg = P.segs.find((x) => x.n === n); if (!sg) return;
    if (P.loading) { const d = host.dataset; loadCommEn(d.cid, d.s).then(() => { if (sp.isConnected) showMinePhrase(sp); }, () => {}); }
    MINE_AT = { key: P.key, n };
    $$(".ph-mine.on").forEach((x) => x.classList.remove("on"));
    // a stretch between your phrases that another of yours (with no English picked) splits in two reads as one: both light up
    const lit = sg.pr ? sg.els : P.segs.filter((x) => !x.pr && x.span === sg.span).flatMap((x) => x.els);
    lit.forEach((x) => x.classList.add("on"));
    const pas = host.classList.contains("pg-pasuk"), cm = commMeta(host.dataset.cid) || {}, s = host.dataset.s || PG.slug;
    const label = sg.yours ? "Your translation" : pas ? pasukEnName(s) : [cmEn(cm, s), enSrcFor(host.dataset.cid, s) || cm.enSrc].filter(Boolean).join(" · ");
    const parts = []; for (const x of (sg.pr ? sg.els : lit)) { const k = x.dataset.n; if (parts.length && parts[parts.length - 1][0] === k) parts[parts.length - 1][1] += x.textContent; else parts.push([k, x.textContent]); }
    const heTxt = parts.map((x) => x[1].replace(/\s+/g, " ").trim()).join(" … ");
    let st = $("#pgPhrase");
    if (!st) {
      st = document.createElement("div"); st.id = "pgPhrase"; st.className = "pg-phrase"; st.setAttribute("aria-live", "polite"); $("#pager").append(st);
      st.addEventListener("click", (e) => {
        if (e.target.closest(".pgp-x")) { hideMinePhrase(); return; }
        if (e.target.closest(".pgp-copy")) { st._copy && st._copy(); return; }
        const step = e.target.closest(".pgp-step"); if (step) { stepMine(+step.dataset.d); return; }
        if (e.target.closest(".pgp-open")) { const el = MINE_AT && [...$$("#pgTop .ph-mine, #pgFlow .ph-mine")].find((x) => x.dataset.key === MINE_AT.key); const h = el && el.closest(".pg-c, .pg-para, .pg-pasuk"); hideMinePhrase(); if (h) commPopup(h); }
      });
    }
    const seq = mineSeq(), i = seq.findIndex((x) => x.key === P.key && x.n === n);
    // the bar holds only the English (its ‹ › at the two ends); English that doesn't fit in it comfortably isn't
    // squeezed in — the bar offers the popup instead
    st.innerHTML = `<button type="button" class="pgp-step" data-d="1" aria-label="Next phrase" title="${i < seq.length - 1 ? "Next phrase (←)" : "On to the next pasuk (←)"}">‹</button>
      <div class="pgp-en${!P.loading && !sg.en ? " pgp-heonly" : ""}" dir="${!P.loading && !sg.en ? "rtl" : "ltr"}" title="${esc(label)}">${P.loading ? `<span class="pgp-none">…</span>` : sg.en ? sg.enHtml || esc(sg.en) : `<span class="pgp-he">${esc(heTxt)}</span><button type="button" class="pgp-open pgp-link" title="No English for these words — open the popup to link some">⇄</button>`}</div>
      ${true ? `<button type="button" class="pgp-copy" aria-label="Copy this phrase${sg.en ? " and its English" : ""}" title="Copy this phrase${sg.en ? " (with its English when copying is set to Hebrew + English)" : ""}"${P.loading ? " disabled" : ""}>${iconCopy}</button>` : ""}
      <button type="button" class="pgp-step" data-d="-1" aria-label="Previous phrase" title="${i > 0 ? "Previous phrase (→)" : "Back to the previous pasuk (→)"}">›</button>`;
    st.setAttribute("aria-label", heTxt);
    st._copy = () => {
      if (host.classList.contains("pg-c") || pas) { const u = unitInfo(host); u.heSel = { txt: heTxt }; u.enSel = sg.en; u.phrase = true; copyBlocks(buildBlocks([u])); return; }
      // (an introduction's phrase: its Hebrew, and its English)
      const en = settings.copyFmt === "both" && sg.en ? sg.en : "";
      writeClipboard({ html: `<p dir="rtl">${esc(heTxt)}</p>${en ? `<p dir="ltr">${esc(en)}</p>` : ""}`, plain: heTxt + (en ? "\n" + en : "") }).then((ok) => toast(ok ? "Copied" : "Couldn't reach the clipboard"));
    };
    st.hidden = false;
    const enBox = $(".pgp-en", st);
    if (!P.loading && enBox.scrollHeight > enBox.clientHeight + 2)
      enBox.innerHTML = `<button type="button" class="pgp-open pgp-msg">Too long for the bar — open it in the popup</button>`;
    // out from under the strip: if the piece is behind it, the strip goes to the top of the page
    st.classList.remove("top");
    const sr = st.getBoundingClientRect();
    if (lit.some((x) => { const r = x.getBoundingClientRect(); return r.width && r.bottom > sr.top && r.top < sr.bottom; })) st.classList.add("top");
  }
  /* every piece on this pasuk's pages, in reading order */
  function mineSeq() {
    const out = [], seen = new Set();
    for (const x of $$("#pgTop .ph-mine, #pgFlow .ph-mine")) { const id = x.dataset.key + "|" + x.dataset.n; if (!seen.has(id)) { seen.add(id); out.push({ key: x.dataset.key, n: +x.dataset.n, el: x }); } }
    return out;
  }
  function stepMine(d) {
    const seq = mineSeq(); if (!MINE_AT || !seq.length) return;
    const i = seq.findIndex((x) => x.key === MINE_AT.key && x.n === MINE_AT.n), nx = seq[i + d];
    if (!nx) {                                                          // past the pasuk's last (first) piece: on into the next (previous) pasuk
      const from = PG.idx; pasukStep(d);
      let tries = 0;
      const go = () => {
        if (!PG) return;
        if (PG.idx === from) { if (++tries < 40) setTimeout(go, 50); return; }
        const q = mineSeq(); const t = q.length ? (d > 0 ? q[0] : q[q.length - 1]) : null;
        if (!t) return;
        if (!t.el.closest("#pgTop")) { const pg = pageOf(t.el); if (pg !== PG.page) { PG.page = pg; pagerMove(); } }
        showMinePhrase(t.el);
      };
      setTimeout(go, 30);
      return;
    }
    if (!nx.el.closest("#pgTop")) { const pg = pageOf(nx.el); if (pg !== PG.page) { PG.page = pg; pagerMove(); } }
    showMinePhrase(nx.el);
  }
  function hideMinePhrase() { const st = $("#pgPhrase"); if (st) st.hidden = true; MINE_AT = null; $$(".ph-mine.on").forEach((x) => x.classList.remove("on")); }

  function commPopup(el, opts = {}) {
    closeDvarPopup(); hideMinePhrase();
    const d = el.dataset, pas = el.classList.contains("pg-pasuk"), cm = pas ? { en: "", he: "" } : commMeta(d.cid) || {}, comm = el.classList.contains("pg-c");
    const s = comm || pas ? d.s : PG.slug, c = +d.c, v = +d.v, i = +d.i, key = pas ? `p:${s}:${c}:${v}` : txKeyOf(comm, d, s);
    let heHtml = "", en = "", ref = "", on = false;
    if (pas) {
      const t = resolved.get(textUrl(s)) || {};
      heHtml = pasukPlainHTML(((t.he || [])[c - 1] || [])[v - 1] || ""); en = ((t.en || [])[c - 1] || [])[v - 1] || "";
      ref = `${book(s).he} ${plainGem(c)}:${plainGem(v)}`; on = isFav(s, c, v);
    } else if (comm) {
      heHtml = at(resolved.get(commUrl(d.cid, s)), c, v)[i] || "";
      en = cm.enDir ? at(resolved.get(commEnUrl(d.cid, s)), c, v)[i] || "" : "";
      ref = cm.midrash ? `${cmHe(cm, s)} ${msecOf(s, c, v, i) || extractDH(heComm(heHtml)).dh} · על ${book(s).he} ${plainGem(c)}:${plainGem(v)}` : `${cm.he} על ${book(s).he} ${plainGem(c)}:${plainGem(v)}`;
      on = isCommFav(d.cid, s, c, v, i);
    } else {
      const sec = ((PG.intros[d.cid] || []).find((x) => x.key === d.key)) || {};
      heHtml = (sec.he_p || [])[+d.p] || ""; en = cm.enDir ? (sec.en_p || [])[+d.p] || "" : "";
      ref = `${introName(cm)} · ${sec.he || ""}`;
      on = isIntroFav(d.cid, s, d.key, +d.p);
    }
    en = enClean(en);
    const src = pas ? pasukEnName(s) : comm && clOf(d.cid, s, c, v, i) ? "Claude (AI), from the Hebrew" : enSrcFor(d.cid, s) || cm.enSrc || "";
    const noneMsg = pas ? "No English for this pasuk." : cm.enDir ? `No English translation of this ${comm ? "comment" : "paragraph"}.` : `${cm.en || "This meforash"} is in Hebrew only.`;
    let showPub = false, editing = false, linking = false, pend = { h: null, e: null }, vals = { h: "", e: "" };
    const pop = document.createElement("div"); pop.className = "dt-pop cm-pop" + (pas ? " cm-pas" : ""); pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", `${pas ? ref : cm.en || ""} — translation`);
    pop.innerHTML = `<div class="dtp-card cmp-card two">
        <button type="button" class="dtp-x" aria-label="Close">${iconX}</button>
        <div class="cmp-ref"><span class="he">${esc(ref)}</span><span class="en">${pas ? `${esc(book(s).en)} ${c}:${v}` : `${esc(cmEn(cm, s) || "")}${comm ? ` · ${esc(book(s).en)} ${c}:${v}` : ""}`}</span></div>
        ${opts.sheet ? `<div class="cmp-scope no-tx" role="radiogroup" aria-label="Where your changes go"><span>Your changes:</span><button type="button" role="radio" data-sc="sheet">This sheet only</button><button type="button" role="radio" data-sc="all">Everywhere</button></div>` : ""}
        <div class="cmp-pend" hidden aria-live="polite"></div>
        <div class="cmp-edbar no-tx" hidden role="toolbar" aria-label="Editing"></div>
        <div class="cmp-cols${comm || pas ? " cu" : ""}"${pas ? ` data-kind="verse" data-s="${s}" data-c="${c}" data-v="${v}"` : comm ? ` data-kind="comm" data-cid="${esc(d.cid)}" data-s="${s}" data-c="${c}" data-v="${v}" data-i="${i}"` : ""}><div class="cmp-he${comm || pas ? " cu-he" : ""}${pas ? " cmp-pasuk" : ""}" dir="rtl"></div><div class="cmp-en" dir="ltr"></div></div>
        <div class="cmp-link" hidden></div>
        <div class="cmp-acts">
          ${comm || pas ? `<button type="button" class="cmp-copy">${iconCopy}<span>Copy</span></button>` : ""}
          <button type="button" class="cmp-copyph" hidden title="Each linked phrase, then its English — in the order of the Hebrew">${iconCopy}<span>Copy by phrases</span></button>
          <button type="button" class="cmp-fav ${on ? "on" : ""}" aria-pressed="${on}">${iconStar}<span>${on ? "Favourite" : "Add to favourites"}</span></button>
          <button type="button" class="cmp-linkbtn" title="Link phrases (${esc(keyLabel("A:KeyL"))})"><span>⇄ Link phrases</span></button>
          <button type="button" class="cmp-revall" hidden><span>↺ Revert all</span></button>
          <button type="button" class="cmp-herev" hidden><span>↺ Revert Hebrew</span></button>
        </div>
      </div>`;
    document.body.append(pop);
    const heCol = $(".cmp-he", pop), enCol = $(".cmp-en", pop), bar = $(".cmp-link", pop);
    /* the editing buttons — bold, italic, ¶, the vowels, Done — in one line above where the text starts, not taking room
       in the column (the owner, 20 Dec 2026: "the bold, italic and vowel bar takes up way too much space") */
    const edbar = $(".cmp-edbar", pop);
    const edbarFor = (side, html) => { edbar.innerHTML = html; edbar.hidden = false; edbar.dataset.side = side; };
    const edbarOff = (side) => { if (edbar.dataset.side === side) { edbar.hidden = true; edbar.innerHTML = ""; edbar.dataset.side = ""; } };
    const pairs = () => myPairs[key] || [];
    /* where your English and your Hebrew for this are kept: yours, everywhere — or, opened from a sheet with "This sheet
       only", the sheet's own (its item's ov[key]), the rest of the site as it was (the owner, 20 Dec 2026: "allow the
       editing of dibbur hamatchils and pesukim on sheets in the same way you can edit them in their pop ups, and those
       changes can either transfer to the main one or not") */
    const SHX = opts.sheet || null;
    let scope = SHX && settings.shScope === "sheet" ? "sheet" : "all";
    const ovOf = () => (SHX && SHX.x.ov && SHX.x.ov[key]) || null;
    const ovW = () => { const x = SHX.x; x.ov = x.ov || {}; return (x.ov[key] = x.ov[key] || {}); };
    const ovTidy = () => { const x = SHX.x; if (x.ov && x.ov[key] && !Object.keys(x.ov[key]).length) delete x.ov[key]; if (x.ov && !Object.keys(x.ov).length) delete x.ov; SHX.save(); };
    const gTx = () => (myTx[key] && myTx[key].en ? myTx[key] : null);
    const mine = () => { const o = scope === "sheet" && ovOf(); return o && o.en ? { en: o.en, h: 1 } : gTx(); };
    const heMineNow = () => { const o = scope === "sheet" && ovOf(); return (o && o.he) || myHeOf(key) || ""; };
    const curHe = () => heMineNow() || heHtml;
    // (t: your English as HTML, or null — back to the one it starts from)
    const txSet = (t) => {
      if (scope === "sheet") { const o = ovW(), g = gTx(); if (t && !(g && g.en === t)) o.en = t; else delete o.en; ovTidy(); }
      else { if (t) myTx[key] = { en: t, h: 1, t: Date.now() }; else delete myTx[key]; saveMyTx(); }
    };
    // (out: your Hebrew in the editor's form, or null)
    const heSet = (out) => {
      if (scope === "sheet") { const o = ovW(), base = heEditHTML(myHeOf(key) || heHtml); if (out && out !== base) o.he = out; else delete o.he; ovTidy(); }
      else { if (out && out !== heEditHTML(heHtml)) myHe[key] = { he: out, t: Date.now() }; else delete myHe[key]; saveMyHe(); }
    };
    let heEditing = false, heGood = "", heT = 0;
    // (the Hebrew's layout kept as you change it — only when its words are the same)
    const saveHe = () => {
      clearTimeout(heT);
      const ed = $(".he-ed", heCol); if (!ed) return;
      const out = heEditSerialize(ed);
      if (heCheck(ORIG, textOfHTML(out))) return;
      const was = heMineNow(); heSet(out);
      if (heMineNow() !== was) pop._changed = true;
    };
    function drawHe() {
      if (heEditing) { drawHeEditor(); return; }
      if (HLP) CSS.highlights.delete("heedit");
      edbarOff("he");          // (your changes are green only while you're editing)
      heCol.innerHTML = pas ? (heMineNow() ? pgHebHTML(curHe(), false, true) : heHtml) : comm ? markQuotes(pgHebHTML(curHe(), false, !!heMineNow()), pqOf(d.cid, s, c, v, i)) : pgHebHTML(curHe(), false, !!heMineNow());
      pairs().forEach((pr, k) => { const tx = textNodes(heCol).text, r = withPunct(tx, findPhrase(tx, pr.hn, pr.hk, NH), pr.ht); if (r) wrapRange(heCol, r[0], r[1], () => { const m = document.createElement("mark"); m.className = `pair p${k % 6}${pairEdited(pr) ? " ed" : ""}`; m.dataset.pid = pr.id; return m; }); });
    }
    /* (the owner, 19 Dec 2026: "make editing meforshim like divrei Torah — you just have to click the cursor on them in
       the pop up"): tap the English and you're writing it, the cursor where you tapped; it's kept as you type; Done
       (or closing) leaves it. It starts from the published English — its bold and punctuation as they are. */
    let enT = 0;
    const saveEn = () => {
      clearTimeout(enT);
      const ta = $(".cmp-ta", enCol); if (!ta) return;
      const t = richSerialize(ta), flat = (h) => htmlToText(h || "").replace(/\s+/g, " ").trim();
      if (!mine() && flat(t) === flat(en)) return;                 // (nothing changed from the published one)
      if (mine() && t === mine().en) return;
      txSet(flat(t) ? t : null); pop._changed = true; paintRevAll();
    };
    function drawEn(at) {
      if (editing) {
        edbarFor("en", `<div class="cmp-ta-tools"><button type="button" class="cmp-b" title="Bold — select words first (${esc(keyLabel("M:KeyB"))})"><b>B</b></button><button type="button" class="cmp-i" title="Italic (${esc(keyLabel("M:KeyI"))})"><i>I</i></button><span class="cmp-ta-st">Writing — kept as you type</span><button type="button" class="cmp-done">Done</button>${mine() ? `<button type="button" class="cmp-del" title="Back to the published English">Remove mine</button>` : ""}</div>`);
        enCol.innerHTML = `          <div class="cmp-ta" contenteditable="true" dir="ltr" data-ph="Type your English for this ${pas ? "pasuk" : comm ? "comment" : "paragraph"}…">${mine() ? myTxHTML(mine()) : en}</div>`;
        const ta = $(".cmp-ta", enCol);
        const keep = (e) => { if (e.target.closest(".cmp-b, .cmp-i")) e.preventDefault(); };
        $(".cmp-ta-tools", edbar).addEventListener("pointerdown", keep); $(".cmp-ta-tools", edbar).addEventListener("mousedown", keep);
        ta.addEventListener("input", () => { clearTimeout(enT); enT = setTimeout(saveEn, 500); clearTimeout(ta._g); ta._g = setTimeout(paintEnEd, 150); });
        ta.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); saveEn(); editing = false; drawEn(); } });
        ta.focus({ preventScroll: true });
        const r = at ? dvRangeAt(ta, at) : null;
        if (r) { const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r); }
        paintEnEd(); setTimeout(paintEnEd, 350);
        return;
      }
      if (HLP) CSS.highlights.delete("enedit");
      edbarOff("en");
      const m = mine(), usePub = !m || showPub;
      enCol.innerHTML = usePub
        ? (en ? `${enLeadHTML(en, "iso")}<div class="cmp-src">Translation: ${esc(src)}${m ? ` · <button type="button" class="cmp-swap">show mine</button>` : ""}${` · <span class="cmp-tap">tap the English to edit it</span>`}</div>` : `<p class="cmp-none no-tx">${esc(noneMsg)} Tap here to write your own.</p>`)
        : `${myTxHTML(m)}<div class="cmp-src">Your translation${en ? ` · <button type="button" class="cmp-swap">show the published one</button>` : ""} · <span class="cmp-tap">tap it to edit</span></div>`;
      paintEnPairs(enCol, pairs(), true);              // your linked phrases, and your words in place of the ones you retyped
    }
    /* your changes to the English, green while you're editing (the owner, 19 Dec 2026: "edited text should show as green
       (dark) whilst editing, but only whilst editing"): the words that aren't the published translation's, word by word */
    const enWords = (root) => {
      const out = []; let gap = true;
      const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) {
        if (n.nodeType === 1) { if (/^(BR|DIV|P|LI|H\d)$/.test(n.nodeName) || n.classList.contains("pp")) gap = true; continue; }
        const re = /\S+/g; let m, at = 0;
        while ((m = re.exec(n.data))) {
          const glued = !gap && m.index === 0 && at === 0 && out.length;        // (a word split by bold or italics)
          if (glued) { const l = out[out.length - 1]; l.w += m[0]; l.n2 = n; l.b = m.index + m[0].length; }
          else out.push({ w: m[0], n, a: m.index, n2: n, b: m.index + m[0].length });
          at = m.index + m[0].length; gap = false;
        }
        if (n.data.length && /\s$/.test(n.data)) gap = true;
      }
      return out;
    };
    let enPubW = null;
    const paintEnEd = () => {
      if (!HLP) return;
      const ta = $(".cmp-ta", enCol); if (!ta || !en) { CSS.highlights.delete("enedit"); return; }
      if (!enPubW) { const d2 = document.createElement("div"); d2.innerHTML = en; enPubW = enWords(d2).map((x) => x.w); }
      const A = enPubW, B = enWords(ta);
      let p0 = 0; while (p0 < A.length && p0 < B.length && A[p0] === B[p0].w) p0++;
      let s0 = 0; while (s0 < A.length - p0 && s0 < B.length - p0 && A[A.length - 1 - s0] === B[B.length - 1 - s0].w) s0++;
      const a = A.slice(p0, A.length - s0), b = B.slice(p0, B.length - s0), mark = new Array(b.length).fill(true);
      if (a.length && b.length && a.length * b.length <= 2.5e6) {        // what's the same in the middle: the longest common run
        const W = b.length + 1, L = new Uint16Array((a.length + 1) * W);
        for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i * W + j] = a[i] === b[j].w ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
        let i = 0, j = 0;
        while (i < a.length && j < b.length) { if (a[i] === b[j].w) { mark[j] = false; i++; j++; } else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) i++; else j++; }
      }
      const rs = [];
      b.forEach((x, j) => { if (!mark[j]) return; const r = document.createRange(); try { r.setStart(x.n, x.a); r.setEnd(x.n2, x.b); rs.push(r); } catch {} });
      if (rs.length) CSS.highlights.set("enedit", new Highlight(...rs)); else CSS.highlights.delete("enedit");
    };
    /* linking (the owner, 19 Dec 2026: "linking phrases doesn't need to open a thing at the bottom — when you do one
       side, the highlight should stay visible, and when you do the other side the link is confirmed automatically") */
    const HLP = !!(window.CSS && CSS.highlights && typeof Highlight !== "undefined");
    const colRange = (col, a, b) => {
      const { list } = textNodes(col), r = document.createRange(); let s0 = null;
      for (const { n, a: st } of list) { const en2 = st + n.data.length; if (s0 == null && a < en2) { r.setStart(n, Math.max(0, a - st)); s0 = 1; } if (s0 && b <= en2) { r.setEnd(n, Math.max(0, b - st)); return r; } }
      return null;
    };
    const paintPend = () => {
      if (!HLP) return;
      const rs = [];
      if (linking && pend.h) { const tx = textNodes(heCol).text, r = findPhrase(tx, pend.h.n, pend.h.k, NH); const rr = r && colRange(heCol, r[0], r[1]); if (rr) rs.push(rr); }
      if (linking && pend.e) { const tx = textNodes(enCol).text, r = findPhrase(tx, pend.e.n, pend.e.k, NE); const rr = r && colRange(enCol, r[0], r[1]); if (rr) rs.push(rr); }
      if (rs.length) CSS.highlights.set("mtpend", new Highlight(...rs)); else CSS.highlights.delete("mtpend");
    };
    const drawPend = () => {
      const box = $(".cmp-pend", pop); if (!box) return;
      pop.classList.toggle("cm-linking", linking);
      if (!linking) { box.hidden = true; paintPend(); return; }
      box.hidden = false;
      const h = pend.h, e = pend.e;
      box.innerHTML = !h && !e ? `<span class="cp-t">Select Hebrew words, then the English for them — they're linked as soon as you've picked both. Tap a coloured phrase to change or unlink it.</span>`
        : h && !e ? `<span class="cp-t"><span class="he">${esc(h.t)}</span> — now select its English</span><button type="button" class="cp-stage" title="These words have no English: read them as a stage of their own">No English (a stage)</button><button type="button" class="cp-x" aria-label="Clear">×</button>`
        : `<span class="cp-t">“${esc(e.t)}” — now select its Hebrew</span><button type="button" class="cp-x" aria-label="Clear">×</button>`;
      paintPend();
    };
    // the link made — once both sides are picked
    const linkNow = () => {
      const h = pend.h, ep = pend.e; if (!linking || !h || !ep) return false;
      if (editPid) { myPairs[key] = pairs().filter((x) => x.id !== editPid); editPid = null; }
      addPair({ hn: h.n, hk: h.k, ht: h.t, en: ep.n, ek: ep.k, et: ep.t });
      toast("Linked"); return true;
    };
    let pressing = false, lnT = 0;
    const settle = (ms) => { clearTimeout(lnT); lnT = setTimeout(() => { if (pressing) return; if (!linkNow()) drawPend(); }, ms); };
    pop.addEventListener("pointerdown", () => { pressing = true; });
    ["pointerup", "pointercancel", "touchend", "keyup"].forEach((ev) => pop.addEventListener(ev, () => { pressing = false; if (linking) settle(60); }));
    function drawBar() {
      bar.hidden = true;
      $(".cmp-linkbtn span", pop).textContent = linking ? "✕ Stop linking" : "⇄ Link phrases";   // (each link is kept as it is made — nothing waits for this)
      drawPend();
      if (true) return;
      bar.innerHTML = `<div class="cl-hint">Highlight Hebrew words, and the English that translates them — they go into the boxes. Change the English as you like (the Hebrew: its punctuation only), then tap <b>Link</b>. Tap a coloured phrase to unlink it.</div>
        <div class="cl-sel">
          <div class="cl-slot cl-slot-e"><textarea class="cl-box" data-side="e" dir="ltr" rows="1" placeholder="English"></textarea><button type="button" class="cl-clear" data-side="e" aria-label="Clear the English">×</button></div>
          <span class="cl-arrow">⇄</span>
          <div class="cl-slot cl-slot-h"><textarea class="cl-box he" data-side="h" dir="rtl" rows="1" placeholder="Hebrew"></textarea><button type="button" class="cl-clear" data-side="h" aria-label="Clear the Hebrew">×</button></div>
        </div>
        <div class="cl-acts"><button type="button" class="cl-link" disabled>Link</button><span class="cl-note"></span></div>`;
      $$(".cl-box", bar).forEach((t) => {
        t.addEventListener("input", () => { vals[t.dataset.side] = t.value; syncBar(true); });
        t.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); const l = $(".cl-link", bar); if (!l.disabled) l.click(); } });
      });
      syncBar();
    }
    /* the boxes and the Link button as things stand (typing: the boxes aren't rewritten) */
    function syncBar(typingNow) {
      if (!linking) return;
      for (const t of $$(".cl-box", bar)) {
        const side = t.dataset.side;
        if (!typingNow && t.value !== vals[side]) t.value = vals[side];
        t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 120) + "px";
        $(`.cl-clear[data-side="${side}"]`, bar).hidden = !vals[side];
      }
      const hp = pend.h, ep = pend.e, et = vals.e.trim(), ht = vals.h.trim();
      const l = $(".cl-link", bar); l.disabled = !hp; l.textContent = hp && !et ? "Mark as a stage" : "Link";
      const notes = [];
      if (!hp && (et || ht)) notes.push("Highlight the Hebrew words too.");
      if (hp && ht && ht !== hp.t.trim()) notes.push(heSig(ht) === heSig(hp.t) ? "The Hebrew's punctuation will change too." : "Only the punctuation of the Hebrew can be changed — the words stay.");
      if (ep && et && norm(et) !== norm(ep.t)) notes.push(`Your words will show in place of “${ep.t}” — the published translation is kept, and you can go back to it.`);
      else if (!ep && hp && et) notes.push("Your own English for these Hebrew words.");
      else if (hp && !et) notes.push("With no English, these words become a stage of their own — read one by one in the bar under the page.");
      $(".cl-note", bar).textContent = notes.join(" ");
    }
    // the Revert all button, while this comment has any of your own English
    const edCount = () => pairs().filter(pairEdited).length;
    const paintRevAll = () => { const b = $(".cmp-revall", pop); if (b) b.hidden = !(edCount() || mine()); };
    const redraw = () => { drawHe(); drawEn(); drawBar(); paintRevAll(); paintHeBtns(); const cp = $(".cmp-copyph", pop); if (cp) cp.hidden = !pairs().length; };
    /* phrase by phrase, as you linked them (the owner, 16 Dec 2026: "add option to copy a dibbur hamatchil in order of
       linked phrases"): the reference, then each Hebrew phrase with its English under it, in the Hebrew's order */
    const copyPhrases = () => {
      const tx = textNodes(heCol).text;
      const list = pairs().map((pr) => { const r = findPhrase(tx, pr.hn, pr.hk, NH); return { pr, at: r ? r[0] : 1e9 }; }).sort((a, b) => a.at - b.at);
      const en = (pr) => htmlToText(pairMine(pr) || pr.et || "").trim();
      const html = `<p dir="rtl" style="direction:rtl;text-align:right;font-weight:bold">(${esc(ref)})</p>` + list.map(({ pr }) => `<p dir="rtl" style="direction:rtl;text-align:right;margin:6px 0 0">${esc(htmlToText(pr.ht))}</p>${en(pr) ? `<p dir="ltr" style="direction:ltr;text-align:left;margin:0 0 4px">${esc(en(pr))}</p>` : ""}`).join("");
      const plain = `‏(${ref})\n` + list.map(({ pr }) => `‏${htmlToText(pr.ht)}` + (en(pr) ? `\n‎${en(pr)}` : "")).join("\n\n");
      writeClipboard({ html, plain }).then((ok) => toast(ok ? `Copied — ${list.length} phrase${list.length === 1 ? "" : "s"}` : "Couldn't reach the clipboard"));
    };
    const paintHeBtns = () => {
      const r = $(".cmp-herev", pop); if (r) r.hidden = !heMineNow() || heEditing;
      const e = $(".cmp-heedit span", pop); if (e) e.textContent = heEditing ? "✕ Close Hebrew layout" : "✎ Hebrew layout";
    };
    /* the Hebrew editor: paragraph breaks (Enter or ¶), punctuation, bold (B) and vowels (the ניקוד buttons, or typed) —
       anything that would change a letter, or take off a vowel the source has, is refused */
    const HE_OK_CH = /^[\s.,:;!?"'״׳()[\]{}\-–—…־׀׃·\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]*$/;
    const textOfHTML = (h) => { const d2 = document.createElement("div"); d2.innerHTML = h; return d2.textContent; };
    const ORIG = heClusters(textOfHTML(heEditHTML(heHtml)));
    const HE_V = [["\u05B0", "שווא"], ["\u05B1", "חטף סגול"], ["\u05B2", "חטף פתח"], ["\u05B3", "חטף קמץ"], ["\u05B4", "חיריק"], ["\u05B5", "צירה"], ["\u05B6", "סגול"],
      ["\u05B7", "פתח"], ["\u05B8", "קמץ"], ["\u05B9", "חולם"], ["\u05BB", "קובוץ"], ["\u05BC", "דגש"], ["\u05C1", "שין ימנית"], ["\u05C2", "שין שמאלית"]];
    const HE_HINT = "Vowels, punctuation, paragraphs and bold — the letters stay as they are.";
    /* each letter of the Hebrew as the page has it: its marks, the punctuation after it, bold or not, at the start of a
       paragraph or not, which word it's in — and where it is (s, e) */
    const heLetters = (root, live) => {
      const cur = [], lead = []; let prev = false, brk = false, sp = true, word = 0;
      const boldOf = new Map(), isBold = (el) => {
        if (!boldOf.has(el)) boldOf.set(el, live ? parseInt(getComputedStyle(el).fontWeight, 10) >= 600 : !!el.closest("b, strong"));
        return boldOf.get(el);
      };
      const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) {
        if (n.nodeType === 1) { if (/^(BR|DIV|P|LI|BLOCKQUOTE)$/.test(n.nodeName)) { brk = cur.length > 0; prev = false; sp = true; } continue; }
        const d = n.data, bold = n.parentElement ? isBold(n.parentElement) : false;
        for (let i = 0; i < d.length; i++) for (const ch of d[i].normalize("NFD")) {
          if (HE_FMT.test(ch)) continue;
          if (HE_BASE.test(ch)) { if (sp) word++; sp = false; cur.push({ b: ch, m: [], g: [], s: [n, i], e: [n, i + 1], bold, brk, word }); brk = false; prev = true; }
          else if (HE_MARK.test(ch)) { if (prev) { const c2 = cur[cur.length - 1]; c2.m.push(ch); c2.e = [n, i + 1]; } }
          else { prev = false; if (/\s/.test(ch)) sp = true; else (cur.length ? cur[cur.length - 1].g : lead).push({ ch, n, i }); }
        }
      }
      return { cur, lead };
    };
    let ORIG_L = null;
    /* (the owner, 19 Dec 2026: "edited text should show as green (dark) whilst editing, but only whilst editing … when you
       go back to editing you should be able to see the green again"): letters you put vowels on or made bold (or not),
       punctuation you added, and the word where you took punctuation off or made or joined a paragraph */
    const paintHeEd = () => {
      if (!HLP) return;
      const ed = $(".he-ed", heCol); if (!ed) { CSS.highlights.delete("heedit"); return; }
      if (!ORIG_L) { const d0 = document.createElement("div"); d0.innerHTML = heEditHTML(heHtml); ORIG_L = heLetters(d0, false); }
      const O = ORIG_L, { cur, lead } = heLetters(ed, true);
      if (cur.length !== O.cur.length) { CSS.highlights.delete("heedit"); return; }
      const rs = [], words = new Set(), rg = (a, b) => { const r = document.createRange(); try { r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]); rs.push(r); } catch {} };
      const gaps = (was, now, k) => {
        const ws = was.map((x) => x.ch).join("");
        if (now.map((x) => x.ch).join("") === ws) return;
        let j = 0;
        for (const x of now) { if (j < ws.length && x.ch === ws[j]) j++; else rg([x.n, x.i], [x.n, x.i + 1]); }
        if (j < ws.length && cur[k]) words.add(cur[k].word);
      };
      gaps(O.lead, lead, 0);
      cur.forEach((c2, k) => {
        const o = O.cur[k], ex = heExtra(o.m, c2.m);
        if ((ex && ex.length) || c2.bold !== o.bold) rg(c2.s, c2.e);
        if (c2.brk !== o.brk) words.add(c2.word);
        gaps(o.g, c2.g, k);
      });
      if (words.size) cur.forEach((c2) => { if (words.has(c2.word)) rg(c2.s, c2.e); });
      if (rs.length) CSS.highlights.set("heedit", new Highlight(...rs)); else CSS.highlights.delete("heedit");
    };
    function drawHeEditor() {
      edbarFor("he", `<div class="he-tools" title="${esc(HE_HINT)}"><button type="button" class="he-b" title="Bold — select words first"><b>B</b></button><button type="button" class="he-para" title="A new paragraph where the cursor is">¶</button><span class="he-vs" role="group" aria-label="ניקוד" dir="rtl">${HE_V.map(([m, nm]) => `<button type="button" class="he-v" data-m="${m}" title="${nm} — on the letter before the cursor">${m === "\u05C1" || m === "\u05C2" ? "ש" : "ב"}${m}</button>`).join("")}<button type="button" class="he-v he-v0" data-m="" title="Take off the vowels you added — on the letter before the cursor">✕</button></span><span class="cmp-ta-st">Kept as you go · changes in green</span><button type="button" class="he-done">Done</button></div>`);
      heCol.innerHTML = `<div class="he-ed" contenteditable="true" dir="rtl" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off">${heEditHTML(curHe())}</div>`;
      const ed = $(".he-ed", heCol); heGood = ed.innerHTML;
      // (the owner, 19 Dec 2026: "remove the refusal note" — what can't be done just doesn't happen)
      const kept = () => { heGood = ed.innerHTML; clearTimeout(heT); heT = setTimeout(saveHe, 600); paintHeEd(); };
      // the whole text if this input goes ahead (null when that can't be told beforehand — it's checked once done)
      const would = (e, data) => {
        const rs = e.getTargetRanges ? e.getTargetRanges() : [];
        let r;
        if (rs.length === 1) { r = document.createRange(); try { r.setStart(rs[0].startContainer, rs[0].startOffset); r.setEnd(rs[0].endContainer, rs[0].endOffset); } catch { return null; } }
        else if (rs.length) return null;
        else { const sel = getSelection(); if (!sel.rangeCount) return null; r = sel.getRangeAt(0); if (r.collapsed && !data) return null; }
        if (!ed.contains(r.startContainer) || !ed.contains(r.endContainer)) return null;
        const pre = document.createRange(); pre.selectNodeContents(ed); pre.setEnd(r.startContainer, r.startOffset);
        const post = document.createRange(); post.selectNodeContents(ed); post.setStart(r.endContainer, r.endOffset);
        return pre.toString() + (data || "") + post.toString();
      };
      ed.addEventListener("beforeinput", (e) => {
        const t = e.inputType || "";
        if (t === "historyUndo" || t === "historyRedo" || t === "formatBold" || t === "insertCompositionText") return;
        if (t.startsWith("format")) { e.preventDefault(); return; }
        if (!t.startsWith("insert") && !t.startsWith("delete")) return;
        let data = "";
        if (t !== "insertParagraph" && t !== "insertLineBreak" && t.startsWith("insert")) {
          data = e.data != null ? e.data : e.dataTransfer ? e.dataTransfer.getData("text/plain") : "";
          if (!HE_OK_CH.test(data || "")) { e.preventDefault(); return; }
        }
        const nx = would(e, data); if (nx == null) return;
        const why = heCheck(ORIG, nx); if (!why) return;
        e.preventDefault();
        /* (Safari deletes a letter with its vowels in one go): Backspace on a letter with vowels you added takes those off */
        const rs = e.getTargetRanges ? e.getTargetRanges() : [];
        if (why === "words" && t.startsWith("delete") && rs.length === 1) {
          const r = document.createRange(); try { r.setStart(rs[0].startContainer, rs[0].startOffset); r.setEnd(rs[0].endContainer, rs[0].endOffset); } catch { return; }
          const cl = heClusters(r.toString());
          if (cl.out.length === 1 && !cl.out[0].g && !cl.lead && cl.out[0].m.length) {
            const sl = getSelection(); sl.removeAllRanges(); const at = document.createRange(); at.setStart(r.endContainer, r.endOffset); at.collapse(true); sl.addRange(at);
            putMark(""); return;
          }
        }
      });
      // anything that got past (a keyboard's own correction, say) is undone, the cursor kept where it was
      ed.addEventListener("input", () => {
        const why = heCheck(ORIG, ed.textContent);
        if (!why) { kept(); return; }
        const sl = getSelection(), at = sl.rangeCount ? dvPlaceOf(ed, sl.focusNode, sl.focusOffset) : null;
        ed.innerHTML = heGood;
        const r = at ? dvRangeAt(ed, at) : null; if (r) { sl.removeAllRanges(); sl.addRange(r); }
        paintHeEd();
      });
      ed.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); saveHe(); heEditing = false; drawHe(); paintHeBtns(); } });
      ed.addEventListener("paste", (e) => { const t = (e.clipboardData && e.clipboardData.getData("text/plain")) || ""; if (!HE_OK_CH.test(t)) { e.preventDefault(); } });
      /* a vowel on the letter before the cursor: another vowel there of yours is swapped for it; tap the same one again,
         or ✕, and the one you added comes off. The vowels the source has stay. */
      const putMark = (m) => {
        const sel = getSelection();
        if (!sel.rangeCount || !ed.contains(sel.focusNode)) { return; }
        if (!sel.isCollapsed) sel.collapseToEnd();
        let node = sel.focusNode, off = sel.focusOffset;
        if (node.nodeType !== 3) {               // (between elements: the end of the text before the cursor)
          const pt = document.createRange(); pt.setStart(node, off);
          const tw = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT); let t2, last = null;
          while ((t2 = tw.nextNode())) { if (pt.comparePoint(t2, t2.data.length) <= 0) last = t2; else break; }
          if (!last) { return; }
          node = last; off = last.data.length;
        }
        const d = node.data; let a = off, b = off;
        while (b < d.length && HE_MARK.test(d[b])) b++;
        while (a > 0 && HE_MARK.test(d[a - 1])) a--;
        if (a === 0 || !/[\u05D0-\u05EA]/.test(d[a - 1])) { return; }
        a--;
        const pre = document.createRange(); pre.selectNodeContents(ed); pre.setEnd(node, a);
        const k = heClusters(pre.toString()).out.length, was = ORIG.out[k] ? ORIG.out[k].m : [];
        const base = d[a]; let marks = [...d.slice(a + 1, b)];
        const ex = heExtra(was, marks) || [];
        const drop = (x) => { const j = marks.lastIndexOf(x); if (j >= 0) marks.splice(j, 1); };
        if (!m) { if (!ex.length) { return; } ex.forEach(drop); }
        else if (marks.includes(m)) { if (ex.includes(m)) drop(m); else { return; } }
        else if (HE_VOWEL.test(m)) {
          if (was.some((x) => HE_VOWEL.test(x))) { return; }
          ex.filter((x) => HE_VOWEL.test(x)).forEach(drop); marks.push(m);
        } else if (m === "\u05C1" || m === "\u05C2") {
          if (base !== "ש") { return; }
          const other = m === "\u05C1" ? "\u05C2" : "\u05C1";
          if (was.includes(other)) { return; }
          drop(other); marks.push(m);
        } else marks.push(m);
        const cl = (base + marks.join("")).normalize("NFC");
        const nx = d.slice(0, a) + cl + d.slice(b);
        const whole = (() => { const r1 = document.createRange(); r1.selectNodeContents(ed); r1.setEnd(node, a); const r2 = document.createRange(); r2.selectNodeContents(ed); r2.setStart(node, b); return r1.toString() + cl + r2.toString(); })();
        const why = heCheck(ORIG, whole); if (why) { return; }
        node.data = nx;
        const r = document.createRange(); r.setStart(node, a + cl.length); r.collapse(true); sel.removeAllRanges(); sel.addRange(r);
        kept();
      };
      $$(".he-v", edbar).forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); putMark(b.dataset.m || ""); }));
      const keep = (e) => { if (e.target.closest(".he-b, .he-para, .he-v")) e.preventDefault(); };   // the buttons mustn't take the cursor away
      $(".he-tools", edbar).addEventListener("pointerdown", keep); $(".he-tools", edbar).addEventListener("mousedown", keep);
      ed.focus();
      paintHeEd(); setTimeout(paintHeEd, 350);       // (again once the keyboard's up and the page has settled)
    }
    redraw();
    /* (from a sheet) This sheet only · Everywhere: what you changed while it was open goes with the choice — to the sheet,
       the rest as it was; or from the sheet to everywhere */
    const G0 = { tx: myTx[key] ? JSON.stringify(myTx[key]) : null, he: myHe[key] ? JSON.stringify(myHe[key]) : null };
    const paintScope = () => $$(".cmp-scope [data-sc]", pop).forEach((b) => { const on = b.dataset.sc === scope; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
    const setScope = (to) => {
      if (!SHX || to === scope) return;
      if (editing) saveEn(); if (heEditing) saveHe();
      if (to === "sheet") {
        const o = ovW();
        if ((myTx[key] ? JSON.stringify(myTx[key]) : null) !== G0.tx) { if (myTx[key] && myTx[key].en) o.en = myTx[key].en; if (G0.tx) myTx[key] = JSON.parse(G0.tx); else delete myTx[key]; saveMyTx(); }
        if ((myHe[key] ? JSON.stringify(myHe[key]) : null) !== G0.he) { if (myHe[key] && myHe[key].he) o.he = myHe[key].he; if (G0.he) myHe[key] = JSON.parse(G0.he); else delete myHe[key]; saveMyHe(); }
        ovTidy();
      } else {
        const o = ovOf();
        if (o) {
          if (o.en) { myTx[key] = { en: o.en, h: 1, t: Date.now() }; saveMyTx(); }
          if (o.he) { myHe[key] = { he: o.he, t: Date.now() }; saveMyHe(); }
          delete SHX.x.ov[key]; ovTidy();
          toast("Your changes are everywhere now");
        }
      }
      scope = to; settings.shScope = to; saveSettings(); pop._changed = true;
      editing = false; heEditing = false; paintScope(); redraw();
    };
    paintScope();
    // (opened by a tap on a sheet's text: editing it straight away, the cursor where you tapped)
    if (opts.at) {
      if (opts.at.side === "en") { editing = true; drawEn(opts.at.pl); }
      else { heEditing = true; drawHe(); paintHeBtns(); const ed = $(".he-ed", heCol), r = ed && opts.at.pl ? dvRangeAt(ed, opts.at.pl) : null; if (r) { const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(r); } }
    }
    // while linking, what you highlight in either column goes into that column's box
    const onSel = () => {
      if (!linking || !document.body.contains(pop)) return;
      const sel = window.getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const r = sel.getRangeAt(0), col = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer.closest(".cmp-he, .cmp-en") : r.commonAncestorContainer.parentElement.closest(".cmp-he, .cmp-en");
      if (!col) return;
      const { list, text } = textNodes(col);
      const off = (node, o) => { const x = list.find((q) => q.n === node); return x ? x.a + o : null; };
      const a0 = off(r.startContainer, r.startOffset), b0 = off(r.endContainer, r.endOffset);
      if (a0 == null || b0 == null || b0 <= a0) return;
      // whole words, with the bracket or quote that opens it and the punctuation that follows it
      const ab = roundSel(text, a0, b0); if (!ab) return;
      const ph = phraseOf(text, ab[0], ab[1], col === heCol ? NH : NE); if (!ph) return;
      const side = col === heCol ? "h" : "e";
      if (side === "e") ph.b = rangeBold(enCol, ab[0], ab[1]);
      pend[side] = ph; vals[side] = ph.t;
      settle(900);                                       // (the handles still: it's chosen)
    };
    document.addEventListener("selectionchange", onSel);
    const obs = new MutationObserver(() => {
      if (!document.body.contains(pop)) {
        try { if (editing) saveEn(); if (heEditing) saveHe(); } catch {}            // (closed while writing: what you wrote is kept)
        if (HLP) ["mtpend", "heedit", "enedit"].forEach((h) => CSS.highlights.delete(h));
        document.removeEventListener("selectionchange", onSel); obs.disconnect(); if (PG && pop._changed && !SHX) pagerRefresh(pagerSpot());
        if (SHX && pop._changed) SHX.done();
      }
    });
    obs.observe(document.body, { childList: true });
    const addPair = (pr) => {
      // a new link for words already linked takes the old one's place
      const same = (x) => (x.hn === pr.hn && x.hk === pr.hk) || (!!pr.en && x.en === pr.en && x.ek === pr.ek);
      if (myPairs[key]) { myPairs[key] = myPairs[key].filter((x) => !same(x)); }
      (myPairs[key] = myPairs[key] || []).push(Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: Date.now() }, pr)); saveMyPairs(); pop._changed = true; pend = { h: null, e: null }; vals = { h: "", e: "" }; window.getSelection().removeAllRanges(); redraw(); };
    /* the Hebrew box changed in its punctuation only: your Hebrew layout takes the change (letters and vowels from the source) */
    const applyHePunct = (h, edited) => {
      const div = document.createElement("div"); div.innerHTML = curHe();
      const { list, text } = textNodes(div), r = findPhrase(text, h.n, h.k, NH); if (!r) return false;
      const merged = mergePunct(text.slice(r[0], r[1]), edited); if (merged == null) return false;
      let first = true;
      for (const { n, a: s0 } of list) {
        const s1 = s0 + n.data.length; if (s1 <= r[0] || s0 >= r[1]) continue;
        const ls = Math.max(0, r[0] - s0), le = Math.min(n.data.length, r[1] - s0);
        n.data = n.data.slice(0, ls) + (first ? merged : "") + n.data.slice(le); first = false;
      }
      const out = heEditHTML(div.innerHTML);
      if (heCheck(ORIG, textOfHTML(out))) return false;
      heSet(out); return true;
    };
    // going back to the published words for one phrase (one you gave your own English with nothing picked is removed)
    const revertPair = (id) => {
      const l = pairs(), pr = l.find((x) => x.id === id); if (!pr) return;
      if (pr.my != null) myPairs[key] = l.map((x) => { if (x.id !== id) return x; const y = Object.assign({}, x); delete y.my; y.t = Date.now(); return y; });
      else myPairs[key] = l.filter((x) => x.id !== id);
      if (!myPairs[key].length) delete myPairs[key];
      saveMyPairs(); pop._changed = true; redraw();
    };
    /* a linked phrase tapped while linking: what it links, in words (no code), and Edit link · Unlink · Close (the owner,
       16 Dec 2026: "the unlinking phrase pop up looks very ugly with visible code — create option to edit link, even if
       just marked as stage") */
    document.addEventListener("keydown", function mtKey(e) {
      if (!pop.isConnected) { document.removeEventListener("keydown", mtKey, true); return; }
      if (keyOf(e) !== "A:KeyL") return;              // (⌥L — the owner, 20 Dec 2026: "change link shortcut to alt L")
      e.preventDefault(); e.stopPropagation(); SC_LAST = Date.now();
      const lb = $(".cmp-linkbtn", pop); if (lb) lb.click();
    }, true);
    function showPair(pr) {
      $(".cmp-sub", pop)?.remove();
      $$("mark.pair.on", pop).forEach((x) => x.classList.remove("on"));
      $$(`mark.pair[data-pid="${pr.id}"]`, pop).forEach((x) => x.classList.add("on"));
      const enT = htmlToText(pairMine(pr) || pr.et || "").trim(), sub = document.createElement("div");
      sub.className = "cmp-sub"; sub.setAttribute("role", "dialog"); sub.setAttribute("aria-label", "This link");
      sub.innerHTML = `<div class="cs-card">
          <div class="cs-he he" dir="rtl">${esc(htmlToText(pr.ht))}</div>
          <div class="cs-row"><span class="cs-l">${pr.stage ? "A stage" : "Linked to"}</span><span class="cs-t${enT ? "" : " cs-none"}" dir="ltr">${enT ? esc(enT) : "No English — read as a stage of its own"}</span></div>
          <div class="cs-acts"><button type="button" class="cs-editlink" data-pid="${pr.id}">✎ Edit link</button><button type="button" class="cs-unlink" data-pid="${pr.id}">Unlink</button><button type="button" class="cs-close">Close</button></div>
        </div>`;
      $(".cmp-card", pop).append(sub);
    }
    let editPid = null;
    function showEdited(pr) {
      $(".cmp-sub", pop)?.remove();
      $$("mark.pair.on", pop).forEach((x) => x.classList.remove("on"));
      $$(`mark.pair[data-pid="${pr.id}"]`, pop).forEach((x) => x.classList.add("on"));
      const orig = pairOrig(pr), sub = document.createElement("div");
      sub.className = "cmp-sub"; sub.setAttribute("role", "dialog"); sub.setAttribute("aria-label", "Your translation of these words");
      sub.innerHTML = `<div class="cs-card">
          <div class="cs-he he" dir="rtl">${esc(pr.ht)}</div>
          <div class="cs-row"><span class="cs-l">Your translation</span><span class="cs-t" dir="ltr">${esc(pairMine(pr) || "")}</span></div>
          <div class="cs-row"><span class="cs-l">Original</span><span class="cs-t${orig ? "" : " cs-none"}" dir="ltr">${orig ? esc(orig) : "No published English was picked for these words."}</span></div>
          <div class="cs-acts"><button type="button" class="cs-revert" data-pid="${pr.id}">↺ ${orig ? "Revert to the original" : "Remove mine"}</button><button type="button" class="cs-close">Close</button></div>
        </div>`;
      $(".cmp-card", pop).append(sub);
      $(".cs-revert", sub).focus();
    }
    pop.addEventListener("click", (e) => {
      if (e.target === pop || e.target.closest(".dtp-x")) { closeDvarPopup(); return; }
      const scb = e.target.closest(".cmp-scope [data-sc]"); if (scb) { setScope(scb.dataset.sc); return; }
      if (e.target.closest(".cmp-scope")) return;
      if (e.target.closest(".cp-x")) { pend = { h: null, e: null }; vals = { h: "", e: "" }; editPid = null; try { getSelection().removeAllRanges(); } catch {} drawPend(); return; }
      if (e.target.closest(".cp-stage")) { const h = pend.h; if (!h) return; if (editPid) { myPairs[key] = pairs().filter((x) => x.id !== editPid); editPid = null; } addPair({ hn: h.n, hk: h.k, ht: h.t, en: "", ek: 0, et: "", stage: 1 }); toast("Marked as a stage"); return; }
      if (e.target.closest(".cmp-done")) { saveEn(); editing = false; showPub = false; drawEn(); return; }
      if (e.target.closest(".he-done")) { saveHe(); heEditing = false; redraw(); return; }
      // tap the English, or the Hebrew (its layout), and you're editing it there — as in a dvar Torah
      if (!linking) {                                 // (a pasuk too — the owner, 20 Dec 2026)
        const inEn = e.target.closest(".cmp-en"), inHe = e.target.closest(".cmp-he");
        const writeEn = inEn && !editing && !e.target.closest("button, a, .cmp-src, .cmp-ta-tools");
        const writeHe = inHe && !heEditing && !e.target.closest("button, a, .he-tools, .he-acts");
        if (writeEn || writeHe) {
          const sl = getSelection(); if (sl && !sl.isCollapsed && (inEn || inHe).contains(sl.anchorNode)) return;   // (words being selected, to copy)
          const col = writeEn ? enCol : heCol;
          let node = null, off = 0;
          if (document.caretPositionFromPoint) { const cp = document.caretPositionFromPoint(e.clientX, e.clientY); if (cp) { node = cp.offsetNode; off = cp.offset; } }
          else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(e.clientX, e.clientY); if (r) { node = r.startContainer; off = r.startOffset; } }
          const at = node && col.contains(node) ? dvPlaceOf(col, node, off) : null;
          if (writeEn) { if (heEditing) { saveHe(); heEditing = false; drawHe(); paintHeBtns(); } editing = true; drawEn(at); }
          else { if (editing) { saveEn(); editing = false; drawEn(); } heEditing = true; drawHe(); paintHeBtns(); const ed = $(".he-ed", heCol), r = ed && at ? dvRangeAt(ed, at) : null; if (r) { const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(r); } }
          return;
        }
      }
      if (e.target.closest(".cmp-heedit")) { heEditing = !heEditing; if (heEditing) { linking = false; editing = false; drawEn(); drawBar(); } drawHe(); paintHeBtns(); return; }
      if (e.target.closest(".he-cancel")) { heEditing = false; drawHe(); paintHeBtns(); return; }
      if (e.target.closest(".he-b")) { try { document.execCommand("styleWithCSS", false, false); } catch {} document.execCommand("bold"); return; }
      if (e.target.closest(".he-para")) { const ed = $(".he-ed", heCol); if (ed && ed.contains(getSelection().anchorNode)) document.execCommand("insertParagraph"); return; }
      if (e.target.closest(".he-save")) {
        const ed = $(".he-ed", heCol); if (!ed) return;
        const out = heEditSerialize(ed);
        if (heCheck(ORIG, textOfHTML(out))) { toast("The words changed — not saved"); return; }
        heSet(out); heEditing = false; pop._changed = true; redraw(); toast(heMineNow() ? "Your Hebrew layout is saved" : "Back to the original Hebrew"); return;
      }
      if (e.target.closest(".cmp-herev")) {
        if (!confirm(`Go back to the original Hebrew of this ${comm ? "dibbur hamatchil" : "paragraph"} — its paragraphs, punctuation, vowels and bold as in the source?`)) return;
        heSet(null); pop._changed = true; redraw(); toast(scope === "sheet" ? "Back to the Hebrew as it is everywhere" : "Back to the original Hebrew"); return;
      }
      if (e.target.closest(".cmp-copy")) { copyUnit(el); return; }
      if (e.target.closest(".cmp-copyph")) { copyPhrases(); return; }
      if (e.target.closest(".cmp-swap")) { showPub = !showPub; drawEn(); return; }
      if (e.target.closest(".cmp-edit")) { editing = true; linking = false; drawEn(); drawBar(); return; }
      if (e.target.closest(".cmp-cancel")) { editing = false; drawEn(); return; }
      if (e.target.closest(".cmp-b")) { try { document.execCommand("styleWithCSS", false, false); } catch {} document.execCommand("bold"); return; }
      if (e.target.closest(".cmp-i")) { try { document.execCommand("styleWithCSS", false, false); } catch {} document.execCommand("italic"); return; }
      if (e.target.closest(".cmp-save")) {
        const t = richSerialize($(".cmp-ta", enCol));
        txSet(t.replace(/<[^>]+>/g, "").trim() ? t : null); pop._changed = true; editing = false; showPub = false; drawEn(); toast(t ? "Your translation is saved" : "Your translation is removed"); return;
      }
      if (e.target.closest(".cmp-del")) { txSet(null); pop._changed = true; editing = false; drawEn(); toast("Your translation is removed"); return; }
      if (e.target.closest(".cmp-linkbtn")) { if (heEditing) { saveHe(); heEditing = false; drawHe(); paintHeBtns(); } if (editing) saveEn(); linking = !linking; editing = false; editPid = null; pend = { h: null, e: null }; vals = { h: "", e: "" }; drawEn(); drawBar(); return; }
      const cl = e.target.closest(".cl-clear");
      if (cl) { pend[cl.dataset.side] = null; vals[cl.dataset.side] = ""; syncBar(); return; }
      if (e.target.closest(".cl-link")) {
        const h = pend.h, ep = pend.e, et = vals.e.trim(), hv = vals.h.trim(); if (!h) return;
        if (editPid) { myPairs[key] = pairs().filter((x) => x.id !== editPid); editPid = null; }
        let ht = h.t;
        if (hv && hv !== h.t.trim()) {
          if (heSig(hv) !== heSig(h.t) || !applyHePunct(h, hv)) { toast("Only the punctuation of the Hebrew can be changed"); return; }
          ht = hv;
        }
        if (!et) { addPair({ hn: h.n, hk: h.k, ht, en: "", ek: 0, et: "", stage: 1 }); toast("Marked as a stage"); return; }
        if (ep && norm(et) === norm(ep.t)) addPair({ hn: h.n, hk: h.k, ht, en: ep.n, ek: ep.k, et: ep.t });
        else if (ep) addPair({ hn: h.n, hk: h.k, ht, en: ep.n, ek: ep.k, et: ep.t, my: et, myB: !!ep.b });
        else addPair({ hn: h.n, hk: h.k, ht, en: "", ek: 0, et, own: true });
        toast(ep && norm(et) === norm(ep.t) ? "Linked" : "Linked, with your English"); return;
      }
      // your edited phrase: its window — the original, and Revert
      if (e.target.closest(".cs-close") || e.target.classList.contains("cmp-sub")) { $(".cmp-sub", pop)?.remove(); return; }
      const ul = e.target.closest(".cs-unlink");
      if (ul) { myPairs[key] = pairs().filter((x) => x.id !== ul.dataset.pid); if (!myPairs[key].length) delete myPairs[key]; saveMyPairs(); pop._changed = true; $(".cmp-sub", pop)?.remove(); redraw(); toast("Unlinked"); return; }
      const el2 = e.target.closest(".cs-editlink");
      if (el2) {
        const pr = pairs().find((x) => x.id === el2.dataset.pid); $(".cmp-sub", pop)?.remove(); if (!pr) return;
        editPid = pr.id; linking = true; editing = false;
        pend = { h: { n: pr.hn, k: pr.hk, t: pr.ht }, e: null };
        vals = { h: htmlToText(pr.ht), e: "" };
        drawEn(); drawBar(); toast("Select the English for it — or other Hebrew words first"); return;
      }
      const rv = e.target.closest(".cs-revert");
      if (rv) { revertPair(rv.dataset.pid); $(".cmp-sub", pop)?.remove(); toast("Back to the original"); return; }
      if (e.target.closest(".cmp-revall")) {
        const n = edCount(), whole = !!mine();
        const what = [n ? `your own English for ${n} phrase${n > 1 ? "s" : ""}` : "", whole ? "your own translation of the whole " + (comm ? "comment" : "paragraph") : ""].filter(Boolean).join(" and ");
        if (!confirm(`Go back to the original translation? This removes ${what}. Your plain links between Hebrew and English stay.`)) return;
        const l = pairs().filter((x) => !x.own).map((x) => { if (x.my != null) { const y = Object.assign({}, x); delete y.my; y.t = Date.now(); return y; } return x; });
        if (l.length) myPairs[key] = l; else delete myPairs[key];
        saveMyPairs(); if (whole) txSet(null);
        pop._changed = true; showPub = false; redraw(); toast("Back to the original translation"); return;
      }
      const mk = e.target.closest("mark.pair");
      if (mk) {
        const pr = pairs().find((x) => x.id === mk.dataset.pid); if (!pr) return;
        if (pairEdited(pr)) { showEdited(pr); return; }
        if (linking) { showPair(pr); } else {
          // tap a linked phrase: its partner lights up (and the English for a typed one shows in the bar)
          $$("mark.pair.on", pop).forEach((x) => x.classList.remove("on"));
          $$(`mark.pair[data-pid="${pr.id}"]`, pop).forEach((x) => x.classList.add("on"));
          const other = $$(`mark.pair[data-pid="${pr.id}"]`, mk.closest(".cmp-he") ? enCol : heCol)[0];
          if (other) other.scrollIntoView({ block: "nearest", behavior: "smooth" });
          else if (pr.own) { bar.hidden = false; bar.innerHTML = `<div class="cl-sel"><span class="cl-h he" dir="rtl">${esc(pr.ht)}</span><span class="cl-arrow">⇄</span><span class="cl-e" dir="ltr">${esc(pr.et)}</span></div>`; }
        }
        return;
      }
      const fb = e.target.closest(".cmp-fav"); if (!fb) return;
      if (pas) { toggleFav(s, c, v); const now = isFav(s, c, v); fb.classList.toggle("on", now); fb.setAttribute("aria-pressed", String(now)); $("span", fb).textContent = now ? "Favourite" : "Add to favourites"; return; }
      if (comm) toggleCommFav(d.cid, s, c, v, i);
      else { const it = PG.items[PG.idx]; toggleIntroFav(d.cid, s, d.key, +d.p, it && it.c, it && it.v); }
      const now = comm ? isCommFav(d.cid, s, c, v, i) : isIntroFav(d.cid, s, d.key, +d.p);
      fb.classList.toggle("on", now); fb.setAttribute("aria-pressed", String(now)); $("span", fb).textContent = now ? "Favourite" : "Add to favourites";
    });
  }
  function closePages() { if (!PG) return; closeDvarPopup(); settings.view = "scroll"; saveSettings(); afterSettingChange("view"); }
  function wirePager() {
    const pager = $("#pager"), vp = $(".pg-viewport", pager);
    // the page's height can change after it is laid out (a web font arriving and the pasuk above taking more or fewer
    // lines, the iPad turned, the bars): lay the columns out again for the new height, keeping your place — otherwise
    // the last lines of each column would hang below the page, cut off
    if (window.ResizeObserver) {
      let raf = 0;
      new ResizeObserver(() => {
        if (!PG || raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const clip = $(".pg-clip"); if (!PG || !clip || !$("#pgFlow") || pgVert()) return;
          if (Math.abs(clip.clientHeight - (PG.clipH || 0)) < 1 && Math.abs(clip.clientWidth - (PG.W || 0)) < 1) return;
          pagerReanchor(pagerSpot());
        });
      }).observe($(".pg-clip", pager));
    }
    $$(".pg-btn", pager).forEach((b) => b.addEventListener("click", () => pasukStep(+b.dataset.go)));
    $("#pgJump").addEventListener("pointerdown", fillJump);                 // (meforshim that came in since)
    $("#pgJump").addEventListener("focus", fillJump);
    $("#pgJump").addEventListener("change", (e) => {
      const cid = e.target.value; e.target.value = "";
      if (!PG) return;
      if (!cid) { if (pgVert()) { const vp = $(".pg-viewport"); if (vp) vp.scrollTo({ top: 0, behavior: "smooth" }); } else if (PG.page) { PG.page = 0; pagerMove(); } return; }
      const el = $(`#pgFlow .pg-c[data-cid="${CSS.escape(cid)}"]`); if (el) pgShowBlock(el);
    });
    $("#pgStage").addEventListener("click", (e) => {
      if (PG.swiped) return;
      const bm = e.target.closest(".pg-bm");
      if (bm) { toggleBookmark(bm.dataset.s, +bm.dataset.c, +bm.dataset.v); return; }
      const fv = e.target.closest(".pg-fav");
      if (fv) { toggleFav(fv.dataset.s, +fv.dataset.c, +fv.dataset.v); return; }
      const cp = e.target.closest(".pg-copy");
      if (cp) { const u = $("#pgTop .pg-pasuk.cu"); if (u) copyUnit(u); return; }
      const cc = e.target.closest(".pg-ccopy");
      if (cc) { copyUnit(cc.closest(".cu")); return; }
      const cf = e.target.closest(".pg-cfav");
      if (cf) { const d = cf.closest(".pg-c").dataset; toggleCommFav(d.cid, d.s, +d.c, +d.v, +d.i); return; }
      const ho = e.target.closest(".haft-opt");
      if (ho) {
        const pid = ho.dataset.pid;
        readerState.haftChoice = readerState.haftChoice || {}; readerState.haftChoice[pid] = ho.dataset.opt;
        buildPagerItems();
        const i = PG.items.findIndex((it) => it.type === "haft" && it.pid === pid);
        const p = INDEX.parshiot.find((x) => x.id === pid); preloadParshaHaftarot(p);
        pagerShow(Math.max(0, i), 0);
        return;
      }
      if (window.getSelection && String(window.getSelection()).length > 1) return;
      const cu = e.target.closest(".pg-c"), pp = e.target.closest(".pg-pasuk.cu");
      if (copyMode) {                                                  // copy mode: a tap picks (nothing moves)
        if (cu) toggleCommPick(cu.dataset.cid, cu.dataset.s, +cu.dataset.c, +cu.dataset.v, +cu.dataset.i);
        else if (pp) togglePick(pp.dataset.s, +pp.dataset.c, +pp.dataset.v);
        return;
      }
      const unit = cu || e.target.closest(".pg-para");
      // the dibbur hamatchil (red) — or, where there is none, the first word (red) — always opens the popup
      if (unit && e.target.closest(".dh")) { hideMinePhrase(); commPopup(unit); return; }
      // where you've linked phrases, the body is read piece by piece in the strip (tapped again: the strip goes)
      const ph = e.target.closest(".ph-mine");
      if (ph) { if (ph.classList.contains("on")) hideMinePhrase(); else showMinePhrase(ph); return; }
      hideMinePhrase();
      // the pasuk: its translation, in a popup like a comment's (the owner, 13 Dec 2026: "create translation pop up for
      // pesukim in pages — allow linking for them as well")
      if (pp && !unit) { commPopup(pp); return; }
      // nothing linked: a tap anywhere on a comment with a dibbur hamatchil opens the popup (with none: only its first word does)
      if (unit && !$(".ph-mine", unit) && $("b.dh", unit)) commPopup(unit);
    });
    $("#pgStage").addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches(".dh")) { e.preventDefault(); const cu = e.target.closest(".pg-c, .pg-para"); if (cu) commPopup(cu); } });
    // swipe: like turning the pages of a Hebrew book — drag to the right for the next page
    let x0 = null, y0 = 0, dx = 0, horiz = null;
    vp.addEventListener("touchstart", (e) => { if (e.touches.length !== 1) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; horiz = null; PG.swiped = false; }, { passive: true });
    vp.addEventListener("touchmove", (e) => {
      if (x0 == null) return;
      const ddx = e.touches[0].clientX - x0, ddy = e.touches[0].clientY - y0;
      if (horiz == null && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) horiz = Math.abs(ddx) > Math.abs(ddy);
      if (!horiz) return;
      if (String(window.getSelection()).length > 1) return;
      e.preventDefault(); dx = ddx;
      const flow = $("#pgFlow"); flow.style.transition = "none";
      flow.style.transform = `translateX(${PG.page * (PG.W + PG_GAP) + dx * 0.9}px)`;
    }, { passive: false });
    vp.addEventListener("touchend", () => {
      if (x0 == null) return;
      x0 = null;
      if (horiz && Math.abs(dx) > 45) { PG.swiped = true; setTimeout(() => PG && (PG.swiped = false), 60); pagerStep(dx > 0 ? 1 : -1, true); }
      else pagerMove();
    });
    // desktop: wheel / trackpad turn pages too
    let wheelAt = 0;
    vp.addEventListener("wheel", (e) => {
      if (pgVert()) return;                                     // (beside: the page scrolls)
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? -e.deltaX : e.deltaY;
      if (Math.abs(d) < 12 || Date.now() - wheelAt < 380) return;
      wheelAt = Date.now(); pagerStep(d > 0 ? 1 : -1);
    }, { passive: false });
  }
  window.addEventListener("resize", () => { if (PG) pagerLayout(true); });
  document.addEventListener("keydown", (e) => {
    if (!PG || /input|textarea|select/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable || !$$(".overlay").every((o) => o.hidden)) return;
    if ($(".dt-pop") && (e.key.startsWith("Arrow") || e.key === " " || e.key.startsWith("Page"))) return;   // (a popup is open)
    const strip = $("#pgPhrase");
    if (strip && !strip.hidden && MINE_AT) {                          // My Translation strip open: the arrows go piece by piece
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); stepMine(e.key === "ArrowLeft" ? 1 : -1); return; }
      if (e.key === "Escape") { e.preventDefault(); hideMinePhrase(); return; }
    }
    if (e.key === "ArrowLeft" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); pagerStep(1); }
    else if (e.key === "ArrowRight" || e.key === "PageUp") { e.preventDefault(); pagerStep(-1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); pasukStep(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); pasukStep(-1); }
    else if (e.key === "Escape" && !$(".dt-pop")) { e.preventDefault(); closePages(); }
  });

  /* Masoretic sedarim keyed "slug:c:v" → label (e.g. "ג", "א*") */
  const SEDER = new Map();
  function buildSedarim() { for (const [s, b] of Object.entries(INDEX.books)) for (const [c, v, l] of b.sedarim || []) SEDER.set(`${s}:${c}:${v}`, l); }
  /* parasha petucha / setuma at the end of a pasuk (the gaps in a Sefer Torah) */
  const psOf = (html) => { const m = /<span class="mam-spi-(pe|samekh)">[^<]*<\/span>\s*$/.exec(html || ""); return m ? m[1] : null; };

  /* the buttons to the introductions (hakdamot) of the meforshim shown in Pages, under a heading: the parsha's own
     (pid) and the sefer's (sefer) — every hakdama there is can be reached from any parsha */
  const IB_ICON = `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 6.5c-2-1.6-4.8-2-8-1.5v13c3.2-.5 6 0 8 1.5 2-1.5 4.8-2 8-1.5V5c-3.2-.5-6-.1-8 1.5zM12 6.5v13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
  function introBtns(slug, pid, sefer) {
    const cs = pgComms(slug).filter((c) => c.introDir);
    const names = (who) => (who.length <= 3 ? who.map((c) => cmHe(c, slug)).join(", ") : `${who.length} מפרשים`);
    let out = "";
    const pw = pid ? cs.filter((c) => ((INDEX.introParsha || {})[pid] || []).includes(c.id)) : [];
    if (pw.length) out += `<button type="button" class="intro-btn" data-intro-p="${pid}" title="The hakdamot to this parsha, in Pages">${IB_ICON}<span class="he">${esc(pw.length === 1 ? `${introName(pw[0])} לפרשה` : `הקדמות לפרשה · ${names(pw)}`)}</span></button>`;
    const sw = sefer ? cs.filter((c) => INDEX.intros && (INDEX.intros[c.id] || []).includes(slug)) : [];
    if (sw.length) out += `<button type="button" class="intro-btn" data-intro="sefer" title="The hakdamot to the sefer, in Pages">${IB_ICON}<span class="he">${esc(sw.length === 1 ? `${introName(sw[0])} לספר ${book(slug).he}` : `הקדמות לספר ${book(slug).he} · ${names(sw)}`)}</span></button>`;
    return out ? `<div class="intro-btns">${out}</div>` : "";
  }
  function rowsHTML(slug, c, from, to, text, r) {
    const b = book(slug), isParsha = r.view === "parsha";
    let rows = "";
    for (let v = from; v <= to; v++) {
      const key = `${slug}:${c}:${v}`;
      const mk = b.section === "torah" ? MARKS.get(key) : null;
      if (mk && mk.parsha && !isParsha) { rows += `<div class="marker parsha"><span class="en">Parashat ${esc(mk.parsha.en)} · <a href="#parsha-${mk.parsha.id}">Read the parsha →</a></span><span class="he">פרשת ${esc(mk.parsha.he)}</span></div>`; const ib = introBtns(slug, mk.parsha.id, c === 1 && v === 1) /* the sefer's hakdamot only at its first parsha */; if (ib) rows += `<div class="intro-row">${ib}</div>`; }
      if (settings.sedarim && SEDER.has(key)) {
        const l = SEDER.get(key), star = l.endsWith("*") ? "*" : "";
        rows += `<div class="seder-tag"><span class="en">Seder ${parseGematria(l.replace("*", ""))}${star}</span><span class="he">סדר ${esc(l)}</span></div>`;
      }
      rows += verseRow(slug, c, v, text);
      if (settings.petuchot) {
        const ps = psOf(text.he[c - 1][v - 1]);
        if (ps) rows += `<div class="ps-break ${ps}" title="${ps === "pe" ? "Parasha petucha (open)" : "Parasha setuma (closed)"}"><span class="he">${ps === "pe" ? "פ" : "ס"}</span></div>`;
      }
      if (settings.haftarah && b.section === "torah") {
        // a parsha ends here → its haftarah follows (full in parsha view, a card in the sefer)
        const ending = INDEX.parshiot.find((p) => p.range[0] === slug && p.range[3] === c && p.range[4] === v);
        const full = !!ending && !haftClosed.has(ending.id);   // shown unless you folded it
        if (ending && (!isParsha || ending === r.p)) rows += `<section class="haftarah ${full ? "full" : "card"}" id="haft-${ending.id}" data-p="${ending.id}"></section>`;
      }
    }
    return rows;
  }

  /* Scroll reads the Torah parsha by parsha: a perek or pasuk of a chumash opens the parsha it's in (the parsha view),
     which ends with its haftarah and a button to the next parsha — the next parsha isn't run on into */
  function torahParshaOf(r) {
    let p = null;
    if (pendingHaftOpen) p = INDEX.parshiot.find((x) => x.id === pendingHaftOpen);
    if (!p && pendingAnchor && pendingAnchor.s === r.slug) p = INDEX.parshiot.find((x) => inParsha(x, pendingAnchor));
    if (!p) p = INDEX.parshiot.find((x) => inParsha(x, { s: r.slug, c: r.c || 1, v: r.v || 1 }));
    return p || INDEX.parshiot.find((x) => x.range[0] === r.slug) || null;
  }
  async function renderReader(r) {
    if (r.view === "chapter" && settings.view !== "pages" && book(r.slug).section === "torah") {
      const p = torahParshaOf(r);
      if (p) {
        const toHaft = !!pendingHaftOpen && !pendingAnchor; pendingHaftOpen = null;
        const perek = !r.v && r.c && !(r.c === p.range[1] && p.range[2] === 1) ? r.c : null;
        const nr = { view: "parsha", p, c: r.v ? r.c : null, v: r.v || null, haft: toHaft, perek: toHaft ? null : perek };
        const h = r.v ? `#parsha-${p.id}-${r.c}-${r.v}` : `#parsha-${p.id}`;
        if (location.hash !== h) history.replaceState(null, "", h);
        if (current === r) current = nr;
        r = nr;
      }
    }
    const app = $("#app");
    const slug = r.view === "parsha" ? r.p.range[0] : r.slug, b = book(slug);
    // the page you're on stays as it is until the new one is drawn, in one go — nothing in between is seen
    if (!resolved.has(textUrl(slug))) { leavePages(); setPicker(r); app.innerHTML = `<div class="loading">טוען…</div>`; }
    let text;
    try { text = await loadText(slug); }
    catch (e) {
      leavePages(); setPicker(r);
      app.innerHTML = navigator.onLine === false
        ? `<div class="error-box"><p>${esc(b.he)} · ${esc(b.en)} isn't downloaded, and there's no internet connection.</p><p><a href="#offline">Download sefarim for offline reading</a></p></div>`
        : `<div class="error-box"><p>Couldn't load ${esc(b.en)}.</p><p><a href="">Try again</a></p></div>`;
      return;
    }
    if (current !== r) return;
    readerState = { r, slug, text, sel: null, open: pendingOpen || new Set(), tab: store.get("tab", "rashi"), haftChoice: pendingHaftChoice || {},
      haftFull: pendingHaftFull || new Set(), rowsDirty: true };
    pendingHaftChoice = null; pendingOpen = null; pendingHaftFull = null;
    if (!commMeta(readerState.tab)) readerState.tab = COMMENTARIES[0].id;
    if (r.v && !suppressOpen) readerState.open.add(`${slug}:${r.c}:${r.v}`);
    suppressOpen = false;
    if (r.view === "chapter" && settings.view === "pages") return renderPages(r, text);
    if (r.view === "chapter") return renderSefer(r, text);
    return renderParsha(r, text);
  }
  const haftBooks = (p) => [...new Set(haftRanges(p).map((rg) => rg[0]))];
  /* what a Scroll page needs before it is drawn — its fonts, and the commentary of the open tab (with the word list
     for line by line) — so it is drawn once, complete, and nothing that arrives later changes its size */
  function scrollReady(slugs) {
    const jobs = [loadCommFor([...new Set(slugs)])];
    if (!fontsLoaded("scroll")) jobs.push(fontsReady("scroll"));
    return Promise.all(jobs);
  }

  /* ── parsha view: one parsha across its perakim, its haftarah after it ── */
  async function renderParsha(r, text) {
    const app = $("#app"), st = readerState, slug = r.p.range[0], b = book(slug);
    const hb = settings.haftarah && r.p.haft ? haftBooks(r.p) : [];
    await Promise.all([scrollReady([slug, ...hb]), ...hb.map(loadPlace)]);
    if (readerState !== st || current !== r) return;
    const segs = segmentsFor(r);
    const sec = INDEX.sections.find((s) => s.id === b.section);
    const pr = r.p.range;
    const nb = neighbors(r);
    let rows = "";
    for (const sg of segs) {
      rows += `<div class="chapter-head" data-c="${sg.c}"><span>פרק ${gematria(sg.c)}</span><small>${esc(b.en)} ${sg.c}</small></div>`;
      rows += rowsHTML(slug, sg.c, sg.from, sg.to, text, r);
    }
    leavePages(); setPicker(r);
    document.title = `Parashat ${r.p.en} — Tanach Reader`;
    app.innerHTML = `
      <div class="reader-wrap">
        <article class="reader">
          <header class="reader-head">
            ${nb.prev ? `<a class="prev-top" href="${nb.prev.hash}" aria-label="The previous parsha: ${esc(nb.prev.en)}"><span class="k">← Previous parsha</span> <span class="v">${esc(nb.prev.en)} · <span class="he">${esc(nb.prev.he)}</span></span></a>` : ""}
            <div class="crumb"><a href="#">Tanach</a> · ${esc(sec.en)} · <a href="${chapterHash(slug, pr[1])}">${esc(b.en)}</a></div>
            <h1>פרשת ${esc(r.p.he)}</h1>
            <div class="en-title">Parashat ${esc(r.p.en)}</div>
            <div class="meta">${esc(b.en)} ${pr[1]}:${pr[2]} – ${pr[3]}:${pr[4]}</div>
            ${introBtns(slug, r.p.id, pr[1] === 1 && pr[2] === 1)}
            <div class="reader-tools" id="readerTools"></div>
          </header>
          <div class="verses">${rows}</div>
          <nav class="chapter-nav">
            ${nb.prev ? `<a class="prev" href="${nb.prev.hash}"><span class="k">← Previous</span><span class="v">${esc(nb.prev.en)} · <span class="he">${esc(nb.prev.he)}</span></span></a>` : `<span class="spacer"></span>`}
            ${nb.next ? `<a class="next" href="${nb.next.hash}"><span class="k">Next →</span><span class="v">${esc(nb.next.en)} · <span class="he">${esc(nb.next.he)}</span></span></a>` : `<span class="spacer"></span>`}
          </nav>
        </article>
      </div>`;
    renderReaderTools();
    document.body.classList.add("scroll-reader");
    const verses = $(".verses", app);
    afterInsert([verses]);                 // aliyah headings, the haftarah and Rashi go in with the text, before it is seen
    preloadHaftarot();
    verses.addEventListener("click", onVerseClick);
    win.watch(verses);
    // and the page is put in its place in the same moment
    const target = r.v ? $(`#v-${slug}-${r.c}-${r.v}`) : null;
    if (pendingAnchor) restoreAnchor();
    else if (r.haft) { const h = $(`#haft-${r.p.id}`); if (h) h.scrollIntoView({ block: "start" }); }
    else if (target) { selectVerse(slug, r.c, r.v, { scroll: true }); target.classList.add("flash"); }
    else if (r.perek) perekToTop(r.perek, true);
    else window.scrollTo(0, 0);
    win.note();
    showPendingComment();
    trackPosition(true);
    preloadForCopy();
  }

  /* a perek's heading in the parsha view, under the bars */
  function perekToTop(c, instant) {
    const h = $(`.reader .chapter-head[data-c="${c}"]`) || $(`#v-${readerState && readerState.slug}-${c}-1`); if (!h) return;
    const y = h.getBoundingClientRect().top + window.scrollY - $(".topbar").offsetHeight - 10;
    window.scrollTo({ top: Math.max(0, y), behavior: instant ? "auto" : "smooth" });
    if (!instant) setTimeout(() => { win.note(); trackPosition(true); }, 400);
  }
  /* ── sefer view: a sefer as one continuous scroll, with a break between perakim. Only the perakim around where
     you're reading are on the page, drawn in full (see win, below) ── */
  function perekHTML(slug, c, text, r) {
    const b = book(slug);
    return `<section class="perek" id="perek-${slug}-${c}" data-c="${c}">
      <div class="chapter-head"><span>פרק ${gematria(c)}</span><small>${esc(b.en)} ${c}</small></div>
      ${c === 1 && !(b.section === "torah" && MARKS.get(`${slug}:1:1`)?.parsha) ? (() => { const ib = introBtns(slug, null, true); return ib ? `<div class="intro-row">${ib}</div>` : ""; })() : ""}
      ${rowsHTML(slug, c, 1, b.verses[c - 1], text, r)}
    </section>`;
  }
  async function renderSefer(r, text) {
    const app = $("#app"), st = readerState, slug = r.slug, b = book(slug), n = b.verses.length;
    const hp = pendingHaftOpen && INDEX.parshiot.find((x) => x.id === pendingHaftOpen); pendingHaftOpen = null;
    if (hp && settings.haftarah) st.haftFull.add(hp.id);
    const a0 = pendingAnchor;
    // the haftarah being opened (or that you're reading in) is loaded with everything else, before anything is drawn
    const hb = [...new Set([...(hp && settings.haftarah ? haftBooks(hp) : []), ...(a0 && a0.s !== slug ? [a0.s] : [])])];
    await Promise.all([scrollReady([slug, ...hb]), ...hb.map(loadPlace)]);
    if (readerState !== st || current !== r) return;
    const sec = INDEX.sections.find((s) => s.id === b.section);
    const prevB = nbBook(slug, -1), nextB = nbBook(slug, 1);
    const total = b.verses.reduce((x, y) => x + y, 0);
    leavePages(); setPicker(r);
    document.title = `${b.en} — Tanach Reader`;
    app.innerHTML = `
      <div class="reader-wrap">
        <article class="reader sefer-reader">
          <header class="reader-head">
            <div class="crumb"><a href="#">Tanach</a> · ${esc(sec.en)}</div>
            <h1>${esc(b.he)}</h1>
            <div class="en-title">${esc(b.en)}</div>
            <div class="meta">${n} perakim · ${total} pesukim</div>
            <div class="reader-tools" id="readerTools"></div>
          </header>
          <div class="verses sefer" id="seferBody"></div>
          <nav class="chapter-nav">
            ${prevB ? `<a class="prev" href="${chapterHash(prevB, book(prevB).verses.length)}"><span class="k">← Previous sefer</span><span class="v">${esc(book(prevB).en)} · <span class="he">${esc(book(prevB).he)}</span></span></a>` : `<span class="spacer"></span>`}
            ${nextB ? `<a class="next" href="${chapterHash(nextB, 1)}"><span class="k">Next sefer →</span><span class="v">${esc(book(nextB).en)} · <span class="he">${esc(book(nextB).he)}</span></span></a>` : `<span class="spacer"></span>`}
          </nav>
        </article>
      </div>`;
    const body = $("#seferBody");
    body.addEventListener("click", onVerseClick);
    renderReaderTools();
    const a = pendingAnchor; pendingAnchor = null;
    const c0 = a && a.s === slug && a.c >= 1 && a.c <= n ? a.c : Math.min(Math.max(1, r.c || 1), n);
    st.win = true;
    document.body.classList.add("scroll-reader");
    win.rebuildAt(c0);
    win.watch(body);
    // What will be on the screen is drawn (with what's below it), the page is put in its place, then the perakim
    // above are added with the page kept exactly where it is — all in this one moment, before the screen is drawn,
    // so the sefer is first seen where it belongs, complete: the pasuk asked for, the place being kept (coming back
    // to the site, switching from Pages, a setting), or the haftarah being opened
    const row = a && $(`#v-${a.s}-${a.c}-${a.v}`), card = !row && hp && $(`#haft-${hp.id}`);
    const target = !row && !card && r.v ? $(`#v-${slug}-${r.c}-${r.v}`) : null;
    const el = row || card || target || $(`#perek-${slug}-${c0}`);
    win.below(el.getBoundingClientRect().top);
    if (row) { selfScrollAt = Date.now(); window.scrollTo(0, row.getBoundingClientRect().top + window.scrollY - a.top); }
    else if (card) card.scrollIntoView({ block: "start" });
    else if (target) { selectVerse(slug, r.c, r.v, { scroll: true }); target.classList.add("flash"); }
    else if (c0 > 1) el.scrollIntoView({ block: "start" });
    else window.scrollTo(0, 0);
    win.above();
    if (restoreSel) { const q = restoreSel; restoreSel = null; markSelected(q.s, q.c, q.v); }
    win.note();
    if (row && a.back) guardPlace(5000);              // (put back after Safari reloaded the page: keep it there)
    showPendingComment();
    trackPosition(true);
    preloadForCopy();
    preloadPagesData(slug);
  }
  /* while reading in Scroll, quietly fetch what Pages needs for this sefer, so switching never waits:
     soon after the sefer opens, one file at a time in idle moments — the Hebrew of each commentary first
     (what a page shows), then the English and the introductions */
  const idle = (fn, timeout = 1500) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 60));
  function preloadPagesData(slug) {
    const c = navigator.connection; if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) return;
    setTimeout(() => {
      if (!readerState || readerState.slug !== slug) return;
      fontsReady("pages");
      const comms = pgComms(slug);
      const jobs = [() => loadLex(), ...comms.map((cm) => () => loadComm(cm.id, slug)),
        ...comms.filter((cm) => cm.enDir).map((cm) => () => loadCommEn(cm.id, slug)),
        ...comms.filter((cm) => cm.introDir && INDEX.intros && (INDEX.intros[cm.id] || []).includes(slug)).map((cm) => () => fetchJSON(cm.introDir + slug + ".json"))];
      const next = () => {
        if (!jobs.length || !readerState || readerState.slug !== slug) { warmTop(); return; }
        const job = jobs.shift();
        idle(() => Promise.resolve(job()).catch(() => {}).then(next));
      };
      next();
    }, 700);
  }
  function warmTop() {}                          // (Pages no longer matches phrases: nothing to get ready ahead)
  /* a part just added to the page (a perek, or a parsha's pesukim) gets its aliyah headings, its haftarah and its
     Rashi in the same moment, so it goes in at its full size and never changes size after */
  function afterInsert(sections) {
    const st = readerState; if (!st) return;
    st.rowsDirty = true;
    for (const sec of sections) {
      paintAliyot(sec);
      $$(".haftarah", sec).forEach((el) => fillHaftarah(el, el.classList.contains("full")));
      paintRows($$(":scope > .verse", sec));
      if (st.sel) { const row = $(`#v-${st.sel.s}-${st.sel.c}-${st.sel.v}`, sec); if (row) row.classList.add("selected"); }
    }
  }
  let lastScrollAt = 0, touching = false;
  let selfScrollAt = 0;   // our own position corrections are not the reader scrolling
  window.addEventListener("scroll", () => { if (Date.now() - selfScrollAt > 120) lastScrollAt = Date.now(); }, { passive: true });
  window.addEventListener("touchstart", () => { touching = true; }, { passive: true });
  window.addEventListener("touchend", () => { touching = false; lastScrollAt = Date.now(); }, { passive: true });
  /* your place, guarded (the owner, 13 Dec 2026: "sometimes when you go off and back on to the site, the scroll jumps to a
     different pasuk a bit later"): for a few seconds after the page comes back — reloaded by Safari and put back on
     your pasuk, or only shown again — a scroll you didn't make (Safari putting back an old scroll position of its
     own, in a page now laid out differently) is undone: the pasuk you were on goes back to its height on the screen.
     Any touch, wheel, key or click of yours ends the guard. */
  const GUARD = { until: 0, s: null, c: 0, v: 0, top: 0 };
  function guardPlace(ms) {
    if (PG || !readerState || !$(".reader")) return;
    const a = win.anchorAt(); if (!a || !a.row) return;
    const d = a.row.dataset; Object.assign(GUARD, { until: Date.now() + ms, s: d.s, c: +d.c, v: +d.v, top: a.row.getBoundingClientRect().top });
  }
  const unguard = () => { GUARD.until = 0; };
  ["touchstart", "wheel", "keydown", "pointerdown", "mousedown"].forEach((ev) => window.addEventListener(ev, unguard, { passive: true, capture: true }));
  window.addEventListener("hashchange", unguard);
  window.addEventListener("scroll", () => {
    if (!GUARD.until || Date.now() > GUARD.until || Date.now() - selfScrollAt < 150 || PG) return;
    const row = $(`#v-${GUARD.s}-${GUARD.c}-${GUARD.v}`); if (!row) return;
    const d = row.getBoundingClientRect().top - GUARD.top;
    if (Math.abs(d) > 3) { selfScrollAt = Date.now(); window.scrollTo(0, window.scrollY + d); }
  }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") guardPlace(4000); else unguard(); });
  window.addEventListener("pageshow", () => setTimeout(() => guardPlace(4000), 0));

  /* ── Scroll: keeping your place ──
     A sefer is not put on the page whole. Only the perakim around where you're reading are there — a few screens
     above and below — and they are drawn in full: no part of the page is skipped by the browser or held at a
     guessed size, so nothing on it ever changes size by itself.
       • As you read on, the next perakim are added below (that never moves what you see).
       • When you're near the top of what's there and not scrolling, the perakim before are added above, and the
         page is moved by exactly their height in the same moment — before the screen is drawn again.
       • Perakim far from you are let go in quiet moments (the page stays light; the same way, in reverse).
       • Anything else that changes size above you — a setting, Rashi opened or closed, a font arriving, the
         iPad turned — is put right in the same moment too (keep), or, if it came by itself, before the frame it
         happened in is drawn (a ResizeObserver: hold).
     The browser's own scroll anchoring is off (overflow-anchor: none in styles.css): one thing keeps your place, so
     it is never done twice, and the first frame drawn after any change is the final one. */
  const win = (() => {
    const AHEAD = 3.5, BEHIND = 3.5, FAR = 10, KEEP = 5;     // screens
    const sefer = () => { const st = readerState; return st && st.win && !PG ? $("#seferBody") : null; };
    /* the anchor: the pasuk at the reading line — or, if you're reading in its Rashi, the comment there */
    function anchorAt() {
      if (!readerState || PG || !$(".reader")) return null;
      const row = topRow(); if (!row) return null;
      const L = readLine();
      let el = row;
      const dd = row.querySelector(".rdrop"), he = row.querySelector(".v-he"), en = row.querySelector(".v-en");
      const textEnd = Math.max(he ? he.getBoundingClientRect().bottom : 0, en ? en.getBoundingClientRect().bottom : 0);
      if (dd && textEnd < L) { for (const rr of dd.querySelectorAll(".rrow")) if (rr.getBoundingClientRect().bottom > L) { el = rr; break; } }
      return { el, row, top: el.getBoundingClientRect().top, rowTop: row.getBoundingClientRect().top, ri: el === row ? null : el.dataset.i };
    }
    function scrollFix(d) { if (!(Math.abs(d) >= .5)) return; selfScrollAt = Date.now(); window.scrollTo(0, window.scrollY + d); }
    /* put the page back so the anchor is where it was on the screen */
    function restore(a, pasuk) {
      if (a) {
        let el = a.el.isConnected ? a.el : null, top = a.top;
        if (!el && a.ri != null && a.row.isConnected) { el = a.row.querySelector(`.rrow[data-i="${a.ri}"]`); }
        if (el) scrollFix(el.getBoundingClientRect().top - top);
        else if (a.row.isConnected) scrollFix(a.row.getBoundingClientRect().top - a.rowTop);
        // the pasuk you were on gone up above the screen (its Rashi, which you were in, closed): back to the top
        if (pasuk && a.row.isConnected && (!el || el === a.row)) {
          const he = a.row.querySelector(".v-he"), L = topLine();
          if (he && he.getBoundingClientRect().bottom < L + 4) scrollFix(a.row.getBoundingClientRect().top - (L + 2));
        }
      }
      if (readerState) readerState.rowsDirty = true;
      note();
    }
    /* change something above you, keeping your place: done and put right in the same moment */
    function keep(fn, pasuk) { const a = anchorAt(); fn(); restore(a, pasuk); }
    /* where the anchor is in the page — so a change of size that comes by itself can be made up for */
    let anc = null;
    function note() { const a = anchorAt(); anc = a ? { el: a.el, doc: a.top + window.scrollY } : null; }
    function hold() {
      if (!anc || !anc.el.isConnected || PG) { note(); return; }
      const doc = anc.el.getBoundingClientRect().top + window.scrollY, d = doc - anc.doc;
      anc.doc = doc;
      scrollFix(d);
    }
    const ro = window.ResizeObserver ? new ResizeObserver(() => hold()) : null;
    let watched = null;
    function watch(el) { if (!ro) return; if (watched) ro.unobserve(watched); watched = el; ro.observe(el); }
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => hold());

    /* perakim in and out */
    function ins(b, where, c) {
      const st = readerState, tpl = document.createElement("template");
      tpl.innerHTML = perekHTML(st.slug, c, st.text, st.r);
      const secs = [...tpl.content.children];
      if (where === "after") b.append(tpl.content); else b.prepend(tpl.content);
      afterInsert(secs);
    }
    function rebuildAt(c) {
      const b = sefer(), st = readerState; if (!b) return;
      st.lo = st.hi = c; b.textContent = ""; ins(b, "after", c);
    }
    /* below: enough to read on for a few screens from `from` (a point on the screen; by default its top) */
    function below(from = 0) {
      const b = sefer(), st = readerState; if (!b) return;
      const n = book(st.slug).verses.length, want = from + (AHEAD + 1) * innerHeight;
      let k = 0;
      while (st.hi < n && k++ < 16 && b.getBoundingClientRect().bottom < want) { st.hi++; ins(b, "after", st.hi); }
    }
    /* above: a few screens to scroll back into, added with the page kept where it is */
    function above() {
      const b = sefer(), st = readerState; if (!b || st.lo <= 1) return;
      const have = topLine() - b.getBoundingClientRect().top, H = innerHeight;
      if (have >= BEHIND * H) return;
      keep(() => {
        const h0 = b.offsetHeight; let k = 0;
        while (st.lo > 1 && k++ < 16 && have + (b.offsetHeight - h0) < BEHIND * H) { st.lo--; ins(b, "before", st.lo); }
      });
    }
    /* far away: let go (below freely; above with the page kept where it is) */
    function trim() {
      const b = sefer(), st = readerState; if (!b) return;
      const H = innerHeight;
      let extra = b.getBoundingClientRect().bottom - H;
      if (extra > FAR * H) {
        while (b.children.length > 2) {
          const P = b.lastElementChild, h = P.getBoundingClientRect().height;
          if (extra - h < KEEP * H) break;
          P.remove(); st.hi--; extra -= h; st.rowsDirty = true;
        }
      }
      const have = topLine() - b.getBoundingClientRect().top;
      if (have > FAR * H) keep(() => {
        let left = have;
        while (b.children.length > 2) {
          const P = b.firstElementChild, h = P.getBoundingClientRect().height;
          if (left - h < KEEP * H) break;
          P.remove(); st.lo++; left -= h;
        }
      });
    }
    /* a perek that may be far from here: the window is made around it if it isn't on the page; returns el() */
    function bring(c, el) {
      const st = readerState; if (!sefer()) return null;
      if (c < st.lo || c > st.hi) rebuildAt(c);
      const e = el(); if (e) below(e.getBoundingClientRect().top);
      return e;
    }
    /* quiet moments: the perakim above are added, far ones let go */
    let settleT = 0;
    function settle() {
      clearTimeout(settleT);
      settleT = setTimeout(() => {
        if (!sefer()) return;
        if (touching || Date.now() - lastScrollAt < 200) { settle(); return; }
        idle(() => {
          if (!sefer()) return;
          if (touching || Date.now() - lastScrollAt < 200) { settle(); return; }
          below(); above(); trim();
        }, 400);
      }, 220);
    }
    window.addEventListener("scroll", () => {
      const b = sefer();
      if (b) {
        const r = b.getBoundingClientRect();
        if (r.bottom < innerHeight * 1.6) below();                                   // nearly at the end of what's here
        if (!touching && readerState.lo > 1 && topLine() - r.top < innerHeight * .6) above();   // nearly at its top
        settle();
      }
      note();
    }, { passive: true });
    window.addEventListener("touchend", () => { if (sefer()) settle(); }, { passive: true });
    return { sefer, anchorAt, restore, keep, note, hold, watch, rebuildAt, below, above, trim, bring };
  })();
  /* opening a pasuk or a perek in the sefer you're reading */
  function jumpWithinSefer(c, v) {
    const st = readerState;
    const el = win.bring(c, () => (v ? $(`#v-${st.slug}-${c}-${v}`) : $(`#perek-${st.slug}-${c}`)));
    if (!el) return;
    if (v) {
      st.open.add(`${st.slug}:${c}:${v}`); paintRow(el);
      selectVerse(st.slug, c, v, { scroll: true });
      el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    } else {
      el.scrollIntoView({ block: "start" });
      history.replaceState(null, "", chapterHash(st.slug, c));
    }
    win.above(); win.note();
    trackPosition(true);
  }

  /* the reading line: just below the top bar (and the copy bar) */
  function topLine() { return $(".topbar").getBoundingClientRect().bottom + ($("#copybar").hidden ? 0 : $("#copybar").offsetHeight) + 8; }
  /* the line you read at: a little above the middle of what shows under the bars — the pasuk there is the one you're on */
  function readLine(raw) {
    const t = topLine(), base = t + (innerHeight - t) * 0.4;
    if (raw) return base;
    // at the very top (or end) of the page the pesukim there can't be scrolled to the line: the line starts at the top
    // bar and comes down to its place as you scroll (and goes on to the bottom at the end), so each pasuk has its turn
    const above = window.scrollY, below = document.documentElement.scrollHeight - innerHeight - window.scrollY;
    if (above < base - t) return t + above;
    if (below < innerHeight - base) return base + (innerHeight - base - below);
    return base;
  }
  /* where the reader is: the pasuk across the reading line (binary search) */
  function topRow() {
    const st = readerState; if (!st) return null;
    if (!st.rows || st.rowsDirty) { st.rows = $$(".reader .verse"); st.rowsDirty = false; }
    const rows = st.rows; if (!rows.length) return null;
    const top = readLine() - 14;
    const sb = st.r.view === "chapter" && $("#seferBody");
    if (sb && sb.children.length > 1) {
      // a whole sefer: find the perek at the line first, then the pasuk in it
      const ps = sb.children;
      let lo = 0, hi = ps.length - 1, k = ps.length - 1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (ps[mid].getBoundingClientRect().bottom > top + 14) { k = mid; hi = mid - 1; } else lo = mid + 1; }
      for (; k < ps.length; k++) {
        const rs = ps[k].querySelectorAll(".verse"); if (!rs.length) continue;
        let a = 0, b = rs.length - 1, ans = -1;
        while (a <= b) { const mid = (a + b) >> 1; if (rs[mid].getBoundingClientRect().bottom > top + 14) { ans = mid; b = mid - 1; } else a = mid + 1; }
        if (ans >= 0) return rs[ans];
      }
      return rows[rows.length - 1];
    }
    let lo = 0, hi = rows.length - 1, ans = rows.length - 1;
    // the first row reaching below the reading line
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (rows[mid].getBoundingClientRect().bottom > top + 14) { ans = mid; hi = mid - 1; } else lo = mid + 1; }
    return rows[ans];
  }
  function trackPosition(force) {
    const st = readerState; if (!st) return;
    // the top bar follows you — not the page's own corrections of its place (only a scroll of yours, or a jump,
    // can change what it shows)
    if (!force && st.trackedAt && lastScrollAt <= st.trackedAt) return;
    st.trackedAt = Date.now();
    const row = topRow(); if (!row) return;
    const hs = row.closest(".haftarah");
    const pos = { s: row.dataset.s, c: +row.dataset.c, v: +row.dataset.v, haft: !!hs };
    if (hs) pos.pid = hs.dataset.p;
    st.lastPos = pos; saveLast(pos); updateAliyahBtn(pos);
    savePlace(row);
    warmTop();
    if (st.r.view === "parsha" && !pos.haft && pos.s === st.slug && (force || pos.c !== st.curC)) { st.curC = pos.c; setPicker({ view: "chapter", slug: st.slug, c: pos.c }); }
    if (st.r.view === "chapter" && !pos.haft && (force || pos.c !== st.curC)) {
      st.curC = pos.c; current.c = pos.c;
      setPicker({ view: "chapter", slug: st.slug, c: pos.c });
      if (!st.sel || st.sel.c !== pos.c) history.replaceState(null, "", chapterHash(st.slug, pos.c));
      // get this parsha's haftarah (text + Rashi) ready before its card is reached
      if (settings.haftarah && book(st.slug).section === "torah") {
        const p = INDEX.parshiot.find((x) => inParsha(x, pos)); if (p) preloadParshaHaftarot(p);
      }
    }
  }
  /* after a re-render (settings change), put the same pasuk back at the same height on screen */
  let pendingAnchor = null, pendingOpen = null, pendingHaftOpen = null, pendingHaftFull = null, restoreSel = null;
  function restoreAnchor() {
    const a = pendingAnchor; pendingAnchor = null;
    const row = a && $(`#v-${a.s}-${a.c}-${a.v}`);
    if (row) { selfScrollAt = Date.now(); window.scrollTo(0, row.getBoundingClientRect().top + window.scrollY - a.top); }
    win.note();
    if (row && a.back) guardPlace(5000);              // (put back after Safari reloaded the page: keep it there)
    if (restoreSel) { const r = restoreSel; restoreSel = null; markSelected(r.s, r.c, r.v); }
  }
  let suppressOpen = false;
  let pendingHaftChoice = null;

  /* ───── Haftarah ─────
     Every parsha has its regular haftarah plus, where the calendar can replace it, irregular ones
     (Rosh Chodesh, Machar Chodesh, Chanukah, the four parshiot, HaGadol, Shuva, after 17 Tammuz, joined parshiot). */
  const haftOptions = (p) => [{ id: "reg", en: "Regular", he: "רגילה", a: p.haft.a, s: p.haft.s }, ...(p.haftSpec || [])];
  const haftChoice = (p) => (readerState && readerState.haftChoice && readerState.haftChoice[p.id]) || "reg";
  function haftRanges(p, optId) {
    const o = haftOptions(p).find((x) => x.id === (optId || haftChoice(p))) || haftOptions(p)[0];
    return (settings.haftCustom === "s" && o.s) || o.a || [];
  }
  const rangeEn = ([s, c1, v1, c2, v2]) => `${book(s).en} ${c1}:${v1}${c2 !== c1 ? `–${c2}:${v2}` : v2 !== v1 ? `–${v2}` : ""}`;
  const rangeHe = ([s, c1, v1, c2, v2]) => `${book(s).he} ${plainGem(c1)}:${plainGem(v1)}${c2 !== c1 ? `–${plainGem(c2)}:${plainGem(v2)}` : v2 !== v1 ? `–${plainGem(v2)}` : ""}`;

  /* load the text, Rashi and English Rashi of a sefer (the haftarah's "place") */
  function loadPlace(s) {
    const jobs = [loadText(s)];
    if (!pqIn(s)) jobs.push(fetchJSON(pqUrl(s)).catch(() => null));
    for (const c of activeComms(s)) { jobs.push(loadComm(c.id, s)); if (c.enDir) jobs.push(loadCommEn(c.id, s)); if (c.midrash) jobs.push(fetchJSON(msecUrl(s)).catch(() => null)); }
    return Promise.allSettled(jobs);
  }
  /* preload every haftarah option of a parsha in the background, so opening or switching is instant */
  function preloadParshaHaftarot(p, done = new Set()) {
    if (!p || !p.haft) return;
    const opts = haftOptions(p);
    const cur = opts.find((o) => o.id === haftChoice(p)) || opts[0];
    for (const o of [cur, ...opts.filter((x) => x !== cur)]) for (const rg of (settings.haftCustom === "s" && o.s) || o.a || []) {
      if (!done.has(rg[0])) { done.add(rg[0]); loadPlace(rg[0]); }
    }
  }
  function preloadHaftarot() {
    const done = new Set();
    for (const el of $$(".reader .haftarah")) preloadParshaHaftarot(INDEX.parshiot.find((x) => x.id === el.dataset.p), done);
  }
  /* preload everything a reader page will need (text, Rashi, English Rashi, its haftarot) */
  function preloadPlaceFor(s, c, v, pid) {
    loadPlace(s);
    if (!settings.haftarah || book(s).section !== "torah") return;
    const pos = { s, c, v };
    const ps = pid ? INDEX.parshiot.filter((p) => p.id === pid)
                   : INDEX.parshiot.filter((p) => p.range[0] === s && (inParsha(p, pos) || p.range[3] === c));
    const done = new Set([s]);
    ps.forEach((p) => preloadParshaHaftarot(p, done));
  }

  const haftClosed = new Set();            // haftarot you folded (this visit)
  function fillHaftarah(el, expanded) {
    const p = INDEX.parshiot.find((x) => x.id === el.dataset.p); if (!p) return Promise.resolve();
    const opts = haftOptions(p), choice = haftChoice(p), opt = opts.find((o) => o.id === choice) || opts[0];
    const ranges = haftRanges(p);
    const sefard = settings.haftCustom === "s" && opt.s;
    const links = ranges.map((rg) => `<a href="${chapterHash(rg[0], rg[1], rg[2])}" title="Open in ${esc(book(rg[0]).en)}"><span>${esc(rangeEn(rg))}</span> · <span class="he">${esc(rangeHe(rg))}</span> ↗</a>`).join(`<span class="plus">+</span>`);
    const chips = opts.length > 1 ? `<div class="haft-opts" role="group" aria-label="Which haftarah">${opts.map((o) =>
      `<button type="button" class="haft-opt ${o.id === choice ? "on" : ""}" data-opt="${o.id}" title="${esc(o.en)}"><span class="he">${esc(o.he)}</span><small>${esc(o.en)}</small></button>`).join("")}</div>` : "";
    const head = `<div class="haft-head">
        <div class="haft-title"><span class="en">Haftarah · ${esc(p.en)}${opt.id !== "reg" ? ` · ${esc(opt.en)}` : ""}${sefard ? " (Sephardi)" : ""}</span><span class="he">הפטרת ${esc(p.he)}${opt.id !== "reg" ? ` · ${esc(opt.he)}` : ""}</span></div>
        ${chips}
        <div class="haft-src">${links}</div>
      </div>`;
    const wire = () => $$(".haft-opt", el).forEach((b) => b.addEventListener("click", () => {
      readerState.haftChoice = readerState.haftChoice || {};
      readerState.haftChoice[p.id] = b.dataset.opt;
      fillHaftarah(el, el.classList.contains("full"));
      renderAliyahMenu && $("#aliyahOverlay").hidden === false && renderAliyahMenu();
    }));
    if (!expanded) {
      el.innerHTML = head + `<button type="button" class="haft-open">Show the haftarah ▾</button>`;
      wire();
      $(".haft-open", el).addEventListener("click", () => {
        haftClosed.delete(p.id); if (readerState) readerState.haftFull.add(p.id);
        el.classList.add("full"); el.classList.remove("card");
        // opened again: its start just under its buttons
        Promise.resolve(fillHaftarah(el, true)).then(() => {
          const hd = $(".haft-head", el); if (!hd) return;
          const y = hd.getBoundingClientRect().bottom + window.scrollY - $(".topbar").offsetHeight - ($("#copybar").hidden ? 0 : $("#copybar").offsetHeight) - hd.offsetHeight - 8;
          window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
          setTimeout(() => { win.note(); trackPosition(true); }, 450);
        });
      });
      return Promise.resolve();
    }
    const fold = () => {
      const b = document.createElement("button"); b.type = "button"; b.className = "haft-fold"; b.textContent = "Hide the haftarah ▴";
      b.addEventListener("click", () => { haftClosed.add(p.id); if (readerState) readerState.haftFull.delete(p.id); el.classList.remove("full"); el.classList.add("card"); win.keep(() => fillHaftarah(el, false)); });
      const hd = $(".haft-head", el); if (hd) hd.append(b);
    };
    const books = [...new Set(ranges.map((rg) => rg[0]))];
    const draw = () => {
      const texts = {};
      for (const s of books) texts[s] = resolved.get(textUrl(s));
      if (books.some((s) => !texts[s])) { el.innerHTML = head + `<p class="empty">Couldn't load the haftarah.</p>`; wire(); return; }
      let rows = "";
      ranges.forEach((rg) => {
        const [s, c1, v1, c2, v2] = rg, bk = book(s);
        for (let c = c1; c <= c2; c++) {
          // each perek (and each part of a haftarah from elsewhere) is headed by its sefer and perek
          rows += `<div class="chapter-head haft-perek"><span>${esc(bk.he)} · פרק ${gematria(c)}</span><small>${esc(bk.en)} ${c}</small></div>`;
          const from = c === c1 ? v1 : 1, to = c === c2 ? v2 : bk.verses[c - 1];
          for (let v = from; v <= to; v++) {
            const sk = `${s}:${c}:${v}`;
            if (settings.sedarim && SEDER.has(sk)) { const l = SEDER.get(sk), star = l.endsWith("*") ? "*" : ""; rows += `<div class="seder-tag"><span class="en">Seder ${parseGematria(l.replace("*", ""))}${star} · ${esc(bk.en)}</span><span class="he">סדר ${esc(l)} · ${esc(bk.he)}</span></div>`; }
            rows += verseRow(s, c, v, texts[s]);
          }
        }
      });
      el.innerHTML = head + `<div class="verses haft-verses">${rows}</div>`;
      wire(); fold();
      paintRows($$(".verse", el));          // clicks bubble up to the reader's .verses listener
      if (readerState) readerState.rowsDirty = true;
    };
    // with its text and Rashi in memory it is drawn in the same moment; otherwise when they're loaded, all at once
    if (books.every((s) => resolved.has(textUrl(s))) && commSync(books)) { draw(); return Promise.resolve(); }
    el.innerHTML = head + `<div class="loading" style="padding:20px 0;font-size:1rem">טוען…</div>`; wire();
    const st = readerState;
    return Promise.all(books.map(loadPlace)).then(() => loadCommFor(books)).then(() => { if (el.isConnected && readerState === st) win.keep(draw); });
  }
  function rerenderKeepingPlace() {
    if (!readerState || !current) return Promise.resolve();
    const st = readerState, pos = st.lastPos;
    const row = pos && $(`#v-${pos.s}-${pos.c}-${pos.v}`);
    pendingAnchor = row ? { s: pos.s, c: pos.c, v: pos.v, top: row.getBoundingClientRect().top } : null;
    pendingHaftChoice = st.haftChoice; pendingOpen = new Set(st.open); pendingHaftFull = new Set(st.haftFull || []);
    if (PG && pos) {
      pendingAnchor = null;
      const it = PG.items[PG.idx];
      current = Object.assign({}, current, { c: pos.c, v: pos.v, pgParsha: null,
        pgIntro: it && it.type === "intro" ? { key: it.key, parsha: it.parsha } : null,
        pgHaft: it && it.type === "haft" ? it.pid : null, pgHaftAt: it && it.type === "haft" ? { s: it.s, c: it.c, v: it.v } : null });
      return renderReader(current);
    }
    if (current.view === "chapter" && pos && pos.s === current.slug) current = Object.assign({}, current, { c: pos.c, v: null });
    return renderReader(current);
  }

  /* ───── Aliyah breaks ───── */
  function paintAliyot(root) {
    root = root || $(".reader"); if (!root) return;
    $$(".aliyah-tag", root).forEach((el) => el.remove());
    if (!readerState) return;
    const chapterView = readerState.r.view === "chapter";
    for (const p of relevantParshiot()) {
      for (const st of aliyahStops(p)) {
        const row = root.querySelector(`#v-${st.slug}-${st.c}-${st.v}`); if (!row) continue;
        const sub = st.kind === "w" ? ` <small>Mon/Thu</small>` : "";
        const subHe = st.kind === "w" ? ` <small>קריאת חול</small>` : "";
        row.insertAdjacentHTML("beforebegin", `<div class="aliyah-tag k-${st.kind}" id="al-${p.id}-${st.kind}-${st.n}">
          <span class="en">${esc(st.en)}${sub}${chapterView ? ` · ${esc(p.en)}` : ""}</span>
          <span class="he">${esc(st.he)}${subHe}${chapterView ? ` · ${esc(p.he)}` : ""}</span></div>`);
      }
    }
  }
  function currentStop(pos) {
    for (const p of relevantParshiot()) {
      if (!inParsha(p, pos)) continue;
      let cur = null;
      for (const st of aliyahStops(p)) if (cmpPos(st, pos) <= 0) cur = st;
      return cur || { p, he: "", en: "" };
    }
    return null;
  }
  /* ── the parsha and sedarim lists on the top bar (Settings › Display can switch each off): the parsha / seder you're
     in, and a tap opens the list to go to another. Shown for the sefer on the page — set with the page itself
     (setPicker), so the bar's height never changes under a page already placed ── */
  let listsSlug = null;
  function syncTopLists(slug) {
    const b = slug && INDEX && INDEX.books[slug] ? book(slug) : null;
    const showP = !!(b && settings.listParsha && b.section === "torah");
    const showS = !!(b && settings.listSeder && (b.sedarim || []).length);
    const showV = !!(b && settings.listPasuk);
    // (a sefer list in Scroll's bar too — the owner, 16–17 Dec 2026: "add sefer toggle to scroll")
    const showB = !!(b && settings.listSefer !== false && !PG);
    const box = $("#topLists"); if (!box) return;
    const sw = $("#seferSelWrap");
    if (sw) {
      if (sw.hidden !== !showB) sw.hidden = !showB;
      const ss = $("#seferSel");
      if (showB && ss.options.length < 2) ss.innerHTML = INDEX.sections.map((sec) => `<optgroup label="${esc(sec.he)}">${ORDER.filter((sl) => book(sl).section === sec.id).map((sl) => `<option value="${sl}">${esc(book(sl).he)}</option>`).join("")}</optgroup>`).join("");
      if (showB) { if (ss.value !== slug) ss.value = slug; if ($("#seferSelV").textContent !== b.he) $("#seferSelV").textContent = b.he; }
    }
    if ($("#pasukSelWrap").hidden !== !showV) $("#pasukSelWrap").hidden = !showV;
    if ($("#parshaSelWrap").hidden !== !showP) $("#parshaSelWrap").hidden = !showP;
    if ($("#sederSelWrap").hidden !== !showS) $("#sederSelWrap").hidden = !showS;
    const any = showP || showS || showV || showB;
    if (box.hidden !== !any) box.hidden = !any;
    if (document.body.classList.contains("has-lists") !== any) document.body.classList.toggle("has-lists", any);
    if (document.body.classList.contains("list-parsha") !== showP) document.body.classList.toggle("list-parsha", showP);
    if (showP && $("#parshaSel").options.length < 2) {
      const torah = INDEX.sections.find((x) => x.id === "torah").groups.flatMap((g) => g.books);
      $("#parshaSel").innerHTML = `<option value="" disabled>פרשה</option>` + torah.map((bs) => `<optgroup label="${esc(book(bs).he)}">${INDEX.parshiot.filter((p) => p.range[0] === bs)
        .map((p) => `<option value="${p.id}">${esc(p.he)}</option>`).join("")}</optgroup>`).join("");
    }
    if (showS && $("#sederSel").dataset.slug !== slug) {
      $("#sederSel").dataset.slug = slug;
      $("#sederSel").innerHTML = `<option value="" disabled>סדר</option>` + b.sedarim.map(([c, v, l]) => `<option value="${c}:${v}">סדר ${esc(l)} · ${plainGem(c)}:${plainGem(v)}</option>`).join("");
    }
    if (slug !== listsSlug) { listsSlug = slug; updateTopLists(null); }
  }
  let HERE_POS = null;                          // where the reader is now (Scroll's reading line, Pages' pasuk)
  function updateTopLists(pos) {
    HERE_POS = pos || null;
    if (PANE) paneSync(pos);
    const box = $("#topLists"); if (!box || box.hidden) return;
    const set = (sel, lbl, val, text) => { if (sel.value !== val) sel.value = val; if (lbl.textContent !== text) lbl.textContent = text; };
    if (!$("#parshaSelWrap").hidden) {
      const p = pos ? (pos.pid ? INDEX.parshiot.find((x) => x.id === pos.pid) : INDEX.parshiot.find((x) => inParsha(x, pos))) : null;
      set($("#parshaSel"), $("#parshaSelV"), p ? p.id : "", p ? `פרשת ${p.he}` : "פרשה");
    }
    if (!$("#pasukSelWrap").hidden) {
      // the perek you're in (in a haftarah, the haftarah's), its pesukim in the list
      const at = pos && (pos.at || pos), sel = $("#pasukSel");
      const key = at && INDEX.books[at.s] ? `${at.s}:${at.c}` : "";
      if (sel.dataset.key !== key) {
        sel.dataset.key = key;
        const n = key ? book(at.s).verses[at.c - 1] : 0;
        sel.innerHTML = `<option value="" disabled>פסוק</option>` + Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${plainGem(i + 1)}</option>`).join("");
      }
      set(sel, $("#pasukSelV"), key ? String(at.v) : "", key ? plainGem(at.v) : "");
    }
    if (!$("#sederSelWrap").hidden) {
      let cur = null;
      if (pos && !pos.haft && pos.s === listsSlug) for (const x of book(listsSlug).sedarim) if (!String(x[2]).endsWith("*") && cmpPos({ c: x[0], v: x[1] }, pos) <= 0) cur = x;
      set($("#sederSel"), $("#sederSelV"), cur ? `${cur[0]}:${cur[1]}` : "", cur ? `סדר ${cur[2]}` : "סדר");
    }
  }
  /* a parsha or seder picked from the lists: in Pages its page; in Scroll the same view (a parsha in the parsha view
     opens that parsha), brought to the reading line and highlighted — nothing opened */
  function goToPlace(s, c, v, p) {
    const st = readerState; if (!st) return;
    const go = (h) => { if (location.hash === h) route(); else location.hash = h; };
    if (PG) {
      if (p) { go(`#parsha-${p.id}`); return; }
      const it0 = PG.items[PG.idx], inHaft = it0 && it0.type === "haft" ? it0.pid : null;
      let i = PG.items.findIndex((it) => it.c === c && it.v === v && (it.type === "pasuk" ? PG.slug === s : it.type === "haft" && it.s === s && it.pid === inHaft));
      if (i < 0) i = PG.items.findIndex((it) => it.c === c && it.v === v && (it.type === "pasuk" ? PG.slug === s : it.type === "haft" && it.s === s));
      if (i >= 0) { if (i !== PG.idx) pagerShow(i, 0, i > PG.idx ? 1 : -1); return; }
      go(chapterHash(s, c, v)); return;
    }
    const here = $(`#v-${s}-${c}-${v}`);
    if (st.r.view === "parsha") {
      if (p && p.id !== st.r.p.id) { go(`#parsha-${p.id}`); return; }
      if (!here) { const q = INDEX.parshiot.find((x) => inParsha(x, { s, c, v })); go(q ? `#parsha-${q.id}-${c}-${v}` : chapterHash(s, c, v)); return; }
    } else if (s !== st.slug && !here) { go(chapterHash(s, c, v)); return; }
    const el = here || win.bring(c, () => $(`#v-${s}-${c}-${v}`));
    if (!el) { go(chapterHash(s, c, v)); return; }
    selectVerse(s, c, v, { scroll: true });
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    win.above(); win.note(); trackPosition(true);
  }
  function updateAliyahBtn(pos) {
    updateTopLists(pos);
    const btn = $("#aliyahBtn"); if (!btn) return;
    const isTorah = readerState && book(readerState.slug).section === "torah";
    if (btn.hidden !== !isTorah) btn.hidden = !isTorah;
    if (!isTorah) { $("#topParsha").hidden = true; document.body.classList.remove("has-parsha"); return; }
    const lbl = $("#aliyahLabel");
    const st = pos && !pos.haft ? currentStop(pos) : null;
    const p = pos && pos.pid ? INDEX.parshiot.find((x) => x.id === pos.pid) : st ? st.p : null;
    const al = pos && pos.haft ? "הפטרה" : st && st.he ? st.he : "עליה";
    // only what changed is written: the bar is not redrawn on every scroll
    if (lbl.textContent !== al) lbl.textContent = al;
    // the parsha you're in is shown by the parsha list (Settings › Display); switched off, there's no parsha on the
    // top bar (the old separate parsha label, #topParsha, isn't used any more)
    if (!$("#topParsha").hidden) $("#topParsha").hidden = true;
    if (document.body.classList.contains("has-parsha")) document.body.classList.remove("has-parsha");
    const title = p ? `${pos && pos.haft ? "Haftarah" : st && st.en ? st.en : ""} · Parashat ${p.en} — jump to an aliyah` : "Jump to an aliyah";
    if (btn.title !== title) btn.title = title;
  }
  function openAliyahMenu() {
    renderAliyahMenu();
    openDialog("#aliyahOverlay");
  }
  function renderAliyahMenu() {
    const pos = readerState && readerState.lastPos;
    const cur = pos ? currentStop(pos) : null;
    const tog = (key, label) => `<label class="toggle"><span>${label}</span><input type="checkbox" data-key="${key}" ${settings[key] ? "checked" : ""}></label>`;
    const lists = menuParshiot().map((p) => `
      <div class="al-group">
        <div class="col-head"><span class="en">Parashat ${esc(p.en)}${settings.weekday ? " · weekday" : ""}</span><span class="he">פרשת ${esc(p.he)}</span></div>
        ${aliyahStops(p).map((st) => `<button type="button" class="lrow al-item ${cur && cur.p === p && cur.kind === st.kind && cur.n === st.n ? "current" : ""}" data-p="${p.id}" data-kind="${st.kind}" data-n="${st.n}">
            <span class="en">${esc(st.en)} <small>${st.c}:${st.v}</small></span><span class="he">${esc(st.he)} <small>${plainGem(st.c)}:${plainGem(st.v)}</small></span></button>`).join("")}
        ${settings.haftarah && p.haft ? (() => { const hr = haftRanges(p); const o = haftOptions(p).find((x) => x.id === haftChoice(p)); return `<button type="button" class="lrow al-item al-haft ${pos && pos.haft ? "current" : ""}" data-haft="${p.id}"><span class="en">Haftarah${o && o.id !== "reg" ? ` · ${esc(o.en)}` : ""} <small>${esc(hr.map(rangeEn).join(" + "))}</small></span><span class="he">הפטרה${o && o.id !== "reg" ? ` · ${esc(o.he)}` : ""}</span></button>`; })() : ""}
      </div>`).join("");
    $("#aliyahBody").innerHTML = `
      <div class="al-toggles">
        ${tog("weekday", "Weekday reading (Mon/Thu)")}
        ${tog("maftir", "Maftir")}
        ${tog("haftarah", "Haftarah")}
      </div>
      <div class="al-lists">${lists || `<p class="empty">Aliyot are only in the Torah.</p>`}</div>`;
    $$("#aliyahBody input[type=checkbox]").forEach((i) => i.addEventListener("change", () => {
      settings[i.dataset.key] = i.checked; saveSettings();
      if (i.dataset.key === "haftarah") {
        if (PG) { const cur = PG.items[PG.idx]; buildPagerItems(); let k = PG.items.indexOf(cur); if (k < 0) k = PG.items.findIndex((it) => it.type === "pasuk" && cur && it.c === (cur.type === "haft" ? 0 : cur.c) && it.v === cur.v); pagerShow(Math.max(0, k), 0); renderAliyahMenu(); return; }
        rerenderKeepingPlace().then(renderAliyahMenu); return;
      }
      paintAliyot(); updateAliyahBtn(readerState && readerState.lastPos); renderAliyahMenu();
    }));
    $$("#aliyahBody .al-haft").forEach((b) => b.addEventListener("click", () => {
      closeAllDialogs();
      if (PG) { const i = PG.items.findIndex((it) => it.type === "haft" && it.pid === b.dataset.haft); if (i >= 0) { pagerShow(i, 0); return; } }
      const el = $(`#haft-${b.dataset.haft}`);
      if (el) { el.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
      const hp = INDEX.parshiot.find((x) => x.id === b.dataset.haft);
      if (hp && win.sefer() && hp.range[0] === readerState.slug) {
        const card = win.bring(hp.range[3], () => $(`#haft-${hp.id}`));
        if (card) { card.scrollIntoView({ block: "start" }); win.above(); win.note(); trackPosition(true); return; }
      }
      location.hash = `#parsha-${b.dataset.haft}-haftarah`;
    }));
    $$("#aliyahBody .al-item:not(.al-haft)").forEach((b) => b.addEventListener("click", () => {
      const p = INDEX.parshiot.find((x) => x.id === b.dataset.p);
      const st = aliyahStops(p).find((x) => x.kind === b.dataset.kind && x.n === +b.dataset.n);
      closeAllDialogs(); jumpToStop(st);
    }));
  }
  function jumpToStop(st) {
    const tag = $(`#al-${st.p.id}-${st.kind}-${st.n}`);
    const row = $(`#v-${st.slug}-${st.c}-${st.v}`);
    if (tag && row) {
      const y = tag.getBoundingClientRect().top + window.scrollY - $(".topbar").offsetHeight - ($("#copybar").hidden ? 0 : $("#copybar").offsetHeight) - 8;
      window.scrollTo({ top: y, behavior: "smooth" });
      row.classList.remove("flash"); void row.offsetWidth; row.classList.add("flash");
      return;
    }
    const r = readerState && readerState.r;
    if (PG && PG.slug === st.slug) { pagerGoTo(st.c, st.v); return; }
    if (r && r.view === "chapter" && r.slug === st.slug && win.sefer()) {
      const t2 = win.bring(st.c, () => $(`#al-${st.p.id}-${st.kind}-${st.n}`));
      if (t2) { t2.scrollIntoView({ block: "start" }); win.above(); win.note(); trackPosition(true); }
      return;
    }
    suppressOpen = true;
    location.hash = r && r.view === "parsha" ? `#parsha-${st.p.id}-${st.c}-${st.v}` : chapterHash(st.slug, st.c, st.v);
  }

  /* where you are on the screen, kept for this tab: if Safari reloads the page when you come back to it,
     you're put back on the same pasuk at the same height */
  function savePlace(row) {
    if (PANE && innerHeight < 80) return;          // (the pane put away: its size is nothing, its "place" the sefer's end)
    try {
      if (!row) { sessionStorage.removeItem(SS + "place"); return; }
      // (not while the address already names another page — the moment between leaving the reader and the next page)
      if (!/^(chapter|parsha)$/.test(parseRoute(location.hash).view)) return;
      const top = Math.round(row.getBoundingClientRect().top);
      sessionStorage.setItem(SS + "place", JSON.stringify({ hash: location.hash, view: settings.view, s: row.dataset.s, c: +row.dataset.c, v: +row.dataset.v, top, sel: readerState && readerState.sel, t: Date.now() }));
    } catch {}
  }
  function takePlace() {
    try {
      const p = JSON.parse(sessionStorage.getItem(SS + "place") || "null");
      if (!p || p.view !== settings.view || p.view !== "scroll" || p.hash !== location.hash) return null;
      return p;
    } catch { return null; }
  }
  /* Pages: the exact page (the item and the first block on it), kept for this tab — so a reload when you come back to
     the site, or the back button, opens that very page */
  let pendingPgSpot = null;
  function savePgPlace() {
    if (!PG || !$(".pager")) return;
    try { sessionStorage.setItem(SS + "pgplace", JSON.stringify({ hash: location.hash, slug: PG.slug, spot: pagerSpot(), t: Date.now() })); } catch {}
  }
  function takePgPlace(slug) {
    try { const p = JSON.parse(sessionStorage.getItem(SS + "pgplace") || "null"); return p && p.slug === slug && p.hash === location.hash ? p.spot : null; } catch { return null; }
  }
  const savePlaceNow = () => { if (PG) { savePgPlace(); return; } if (readerState && settings.view === "scroll") { const r = topRow(); if (r) savePlace(r); } };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") savePlaceNow(); });
  window.addEventListener("pagehide", savePlaceNow);

  /* remember the pasuk at the top of the screen for "Continue reading" */
  function saveLast(pos) {
    if (!readerState || !pos || (PANE && innerHeight < 80)) return;
    const r = readerState.r;
    const rec = { s: pos.s, c: pos.c, v: pos.v };
    if (r.view === "parsha" && pos.s === r.p.range[0]) Object.assign(rec, { pid: r.p.id, pen: r.p.en, phe: r.p.he, hash: `#parsha-${r.p.id}-${pos.c}-${pos.v}` });
    else rec.hash = chapterHash(pos.s, pos.c, pos.v);
    store.set("last", rec);
  }
  let scrollTimer = null;
  window.addEventListener("scroll", () => {
    if (!readerState || scrollTimer) return;
    scrollTimer = setTimeout(() => { scrollTimer = null; trackPosition(false); }, 200);
  }, { passive: true });

  function parshaOfChapter(slug, c) {
    if (book(slug).section !== "torah") return "";
    const ps = INDEX.parshiot.filter((p) => { const [, c1, , c2] = p.range; return p.range[0] === slug && c >= c1 && c <= c2; });
    return ps.length ? " · " + ps.map((p) => `<a href="#parsha-${p.id}">פרשת ${esc(p.he)}</a>`).join(" · ") : "";
  }

  function verseRow(slug, c, v, text) {
    const pk = `p:${slug}:${c}:${v}`, mt = myTx[pk];
    const he = pasukHeMine(slug, c, v) || heText(text.he[c - 1][v - 1] || "");
    const en = mt && mt.en ? myTxHTML(mt) : text.en[c - 1][v - 1] || "";
    const on = isBookmarked(slug, c, v), fv = isFav(slug, c, v);
    return `<div class="verse cu${picks.has(pickKey(slug, c, v)) ? " picked" : ""}" data-kind="verse" id="v-${slug}-${c}-${v}" data-s="${slug}" data-c="${c}" data-v="${v}">
      <div class="v-he cu-he">${he}</div>
      <div class="v-num no-copy">
        <span class="n-he">${gematria(v)}</span><span class="n-en">${v}</span>
        <span class="v-tools">
          <button class="v-btn bm-btn ${on ? "on" : ""}" type="button" aria-label="Bookmark ${esc(refEn(slug, c, v))}" title="Bookmark">${iconBookmark}</button>
          <button class="v-btn fav-btn ${fv ? "on" : ""}" type="button" aria-pressed="${fv}" aria-label="Favourite ${esc(refEn(slug, c, v))}" title="Favourite">${iconStar}</button>
          <button class="v-btn unit-copy" type="button" aria-label="Copy ${esc(refEn(slug, c, v))}" title="Copy this pasuk">${iconCopy}</button>
        </span>
      </div>
      <div class="v-en cu-en">${en}</div>
      ${dtChipHTML(slug, c, v)}
    </div>`;
  }

  /* ───── Rashi dropdown under each pasuk ───── */
  function renderReaderTools() {
    const el = $("#readerTools"); if (!el) return;
    const meta = commMeta(readerState ? readerState.tab : COMMENTARIES[0].id);
    el.innerHTML = `
      <span class="rt-lbl"><span class="he">${meta.he}</span></span>
      <button type="button" class="pill ${settings.rashiOpen ? "on" : ""}" data-tool="rashiOpen" aria-pressed="${settings.rashiOpen}">Always open</button>
      ${meta.enDir ? `<button type="button" class="pill ${settings.rashiEn ? "on" : ""}" data-tool="rashiEn" aria-pressed="${settings.rashiEn}">English</button>` : ""}
      ${meta.enDir && settings.rashiEn ? `<button type="button" class="pill ${settings.rashiLines ? "on" : ""}" data-tool="rashiLines" aria-pressed="${settings.rashiLines}">Line by line</button>` : ""}`;
    $$("[data-tool]", el).forEach((b) => b.addEventListener("click", () => {
      const spot = captureSpot();
      const k = b.dataset.tool; settings[k] = !settings[k]; saveSettings(); renderReaderTools();
      if (k === "rashiOpen" && !settings.rashiOpen) readerState.open.clear();
      repaintComm(spot);
      if (k === "rashiLines") return;
      toast(k === "rashiOpen" ? (settings.rashiOpen ? `${meta.en} open under every pasuk` : `${meta.en} closed — tap a pasuk to open`) : (settings.rashiEn ? `English ${meta.en} on` : `English ${meta.en} off`));
    }));
  }

  /* ───── Rashi line by line: each Hebrew phrase with its translation beside it ───── */
  const NO_BREAK = new Set(["r", "rav", "heb", "cf", "v", "vs", "ch", "etc", "viz", "lit", "ibid", "no", "pp", "p", "ff", "dr", "mr", "st", "comp", "ex", "esp", "ed", "trans", "vol", "fol", "loc", "op", "cit", "b", "ben", "lat", "fr", "gr", "ger", "aram", "o", "mt", "rab", "sec"]);
  /* Bold survives the trip to plain phrase text as two private-use markers, turned back into <b> by boldSeq */
  const B0 = "\uE000", B1 = "\uE001", RE_BMARK = /[\uE000\uE001]/g;
  const unB = (s) => (s || "").replace(RE_BMARK, "");
  function boldSeq(list) {            // phrase texts in reading order → HTML, bold carried across phrase breaks
    let on = false;
    return list.map((s) => {
      let h = on ? "<b>" : "";
      for (const part of (s || "").split(/([\uE000\uE001])/)) {
        if (part === B0) { if (!on) { h += "<b>"; on = true; } }
        else if (part === B1) { if (on) { h += "</b>"; on = false; } }
        else h += esc(part);
      }
      if (on) h += "</b>";
      return h.replace(/<b>(\s*)<\/b>/g, "$1");
    });
  }
  function extractDH(html, keepBold) {
    const t = document.createElement("template"); t.innerHTML = html || "";
    t.content.querySelectorAll("sup, i.footnote, .footnote").forEach((n) => n.remove());
    t.content.querySelectorAll("br").forEach((n) => n.replaceWith(" "));  // paragraph breaks keep a space between sentences
    let dh = "";
    const first = [...t.content.childNodes].find((n) => !(n.nodeType === 3 && !n.data.trim()));
    if (first && first.nodeName === "B") { dh = norm(first.textContent); first.remove(); }
    if (keepBold) t.content.querySelectorAll("b, strong").forEach((n) => n.replaceWith(B0 + n.textContent + B1));
    return { dh, rest: norm(t.content.textContent) };
  }
  function splitPhrases(text, lang) {
    // brackets keep what is inside them together — when they close within 150 characters; an unclosed bracket, or a
    // translator's long note in brackets, is cut like the rest of the text
    const inside = new Uint8Array(text.length), opens = [];
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === "(" || ch === "[") opens.push(i);
      else if ((ch === ")" || ch === "]") && opens.length) { const o = opens.pop(); if (i - o <= 150) inside.fill(1, o, i + 1); }
    }
    const out = []; let start = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (!inside[i] && /[,.:;?!]/.test(ch)) {
        let j = i + 1; while (j < text.length && /[\]\)"”’'״\uE001]/.test(text[j])) j++;
        if (j >= text.length || !/\s/.test(text[j])) continue;
        if (lang === "en") {
          const before = text.slice(0, i);
          if (ch === "." ) { const w = unB((before.match(/([^\s(\[“"]+)$/) || ["", ""])[1]).toLowerCase(); if (w.length <= 1 || w.includes(".") || NO_BREAK.has(w)) continue; }
          if (ch === "," && /(^|\s|\[)(i\.e|e\.g)\.$/i.test(before)) continue;
        }
        out.push(text.slice(start, j).trim()); start = j;
      }
    }
    const last = text.slice(start).trim(); if (last) out.push(last);
    const merged = [];
    for (const s of out) { if (merged.length && s.split(/\s+/).length <= 1) merged[merged.length - 1] += " " + s; else merged.push(s); }
    return merged;
  }
  const heLen = (s) => s.replace(/\([^)]*\)/g, "").replace(RE_TAAMIM, "").replace(RE_NIKKUD, "").length;  // citations have no English counterpart
  const heWords = (s) => new Set((s.replace(RE_TAAMIM, "").replace(RE_NIKKUD, "").match(/[א-ת"״׳']{2,}/g) || []));
  /* ── a Hebrew→English word dictionary learned from the matched texts (scripts/build_lexicon.py) ──
     Normalisation here must match the script. */
  let LEX = null;
  function loadLex() { return LEX ? Promise.resolve(LEX) : fetchJSON("data/lex.json").then((d) => (LEX = d.h)).catch(() => null); }
  const HE_PFX = "והבכלמש";
  const EN_STOP = new Set(("a an the and or but of to in on at by for from with as is are was were be been being it its this that these those he she they them his her " +
    "their him i you your we us our my me not no so if then than there here which who whom whose what when where why how all any some such " +
    "also very more most much many one two three each other into upon unto out up down over under again further only own same too can will " +
    "shall should would could may might must do does did done have has had having thee thou thy thine ye yea hath doth unto said say says saying " +
    "s t just even about after before because while being both either neither nor whether").split(" "));
  const lexHeWords = (t) => unB(t).replace(RE_TAAMIM, "").replace(RE_NIKKUD, "").replace(/[״"׳']/g, "").match(/[\u05d0-\u05ea]{2,}/g) || [];
  const lexHeFeats = (w) => { const f = [w]; if (w.length > 3 && HE_PFX.includes(w[0])) { f.push(w.slice(1)); if (w.length > 4 && HE_PFX.includes(w[1])) f.push(w.slice(2)); } return f; };
  function lexEnStem(w) {
    w = w.toLowerCase();
    if (w.endsWith("’s") || w.endsWith("'s")) w = w.slice(0, -2);
    for (const suf of ["ings", "ing", "edly", "ed", "es", "s"]) if (w.length > suf.length + 3 && w.endsWith(suf)) return w.slice(0, -suf.length);
    return w;
  }
  const lexEnSet = (t) => { const o = new Set(); for (const w of unB(t).match(/[A-Za-z’']+/g) || []) if (w.length > 2 && !EN_STOP.has(w.toLowerCase())) o.add(lexEnStem(w)); return o; };
  /* how much each Hebrew phrase's words are translated in each English phrase */
  function lexMatrix(H, E) {
    if (!LEX) return null;
    const hw = H.map((h) => lexHeWords(h).map(lexHeFeats)), es = E.map(lexEnSet);
    return H.map((_, k) => E.map((_, l) => {
      let sum = 0;
      for (const feats of hw[k]) { let best = 0; for (const f of feats) { const ent = LEX[f]; if (ent) for (const [e, sc] of ent) if (sc > best && es[l].has(e)) best = sc; } sum += best; }
      return sum / 100;
    }));
  }
  let LEX_W = 2;
  /* dynamic-programming alignment (Gale–Church style: lengths, quoted Hebrew, and the word dictionary) */
  function alignPhrases(H, E) {
    const n = H.length, m = E.length;
    if (!n) return [];
    if (!m) return H.map((h) => ({ he: [h], en: [] }));
    const hl = H.map(heLen), el = E.map((e) => e.length);
    const TH = hl.reduce((x, y) => x + y, 0) || 1, TE = el.reduce((x, y) => x + y, 0) || 1, r = TE / TH;
    const pH = [0], pE = [0]; hl.forEach((x) => pH.push(pH[pH.length - 1] + x)); el.forEach((x) => pE.push(pE[pE.length - 1] + x));
    // everything about a phrase that the cost needs is worked out once, not in the inner loop
    const hw = H.map(heWords);
    const ew = E.map((e) => unB(e).replace(RE_TAAMIM, "").replace(RE_NIKKUD, "").match(/[א-ת"״׳']{2,}/g) || []);
    const hq = H.map((h) => /\?\W*$/.test(h)), eq = E.map((e) => /\?\W*$/.test(unB(e)));
    // Hebrew the translator quotes (two or more words running together) that occurs in only one Hebrew phrase
    // pins that English phrase to that Hebrew phrase
    const bare = (x) => unB(x).replace(RE_TAAMIM, "").replace(RE_NIKKUD, "").replace(/[״"׳'`]/g, "");
    const hWords = H.map((h) => " " + bare(h).replace(/[^\u05d0-\u05ea]+/g, " ").trim() + " ");
    const anc = E.map((e) => {
      for (const run of bare(e).match(/[\u05d0-\u05ea]+(?:[\s\-־,.:;]+[\u05d0-\u05ea]+)+/g) || []) {
        const w = run.replace(/[^\u05d0-\u05ea]+/g, " ").trim().split(" ");
        for (let a = 0; a + 1 < w.length; a++) {
          const pair = " " + w[a] + " " + w[a + 1] + " ";
          const hits = []; hWords.forEach((h, k) => { if (h.includes(pair)) hits.push(k); });
          if (hits.length === 1) return hits[0];
        }
      }
      return -1;
    });
    const moves = [[1, 1, 0], [1, 2, .6], [2, 1, .6], [1, 3, 1.2], [3, 1, 1.2], [2, 2, 1.2], [2, 3, 1.6], [3, 2, 1.6], [1, 4, 1.8], [4, 1, 1.8], [1, 5, 2.4], [5, 1, 2.4], [1, 0, 3]];
    // word-dictionary support for putting Hebrew i..ni with English j..nj together (2-D prefix sums)
    // each English phrase: what share of its dictionary matches lies in each Hebrew phrase; and each Hebrew
    // phrase: what share of its words' matches lies in each English phrase — so every phrase counts the same
    const S = lexMatrix(H, E), P = S ? Array.from({ length: n + 1 }, () => new Float64Array(m + 1)) : null;
    if (S) {
      const colT = E.map((_, l) => H.reduce((t, __, k) => t + S[k][l], 0)), rowT = S.map((r) => r.reduce((t, x) => t + x, 0));
      for (let a = 1; a <= n; a++) for (let b = 1; b <= m; b++) {
        const x = S[a - 1][b - 1], share = (colT[b - 1] > .15 ? x / colT[b - 1] : 0) + (rowT[a - 1] > .15 ? x / rowT[a - 1] : 0);
        P[a][b] = share + P[a - 1][b] + P[a][b - 1] - P[a - 1][b - 1];
      }
    }
    const W = m + 1, INF = 1e9;
    const D = new Float64Array((n + 1) * W).fill(INF), Bi = new Int32Array((n + 1) * W), Bj = new Int32Array((n + 1) * W);
    D[0] = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const d0 = D[i * W + j]; if (d0 >= INF) continue;
      for (let t = 0; t < moves.length; t++) {
        const di = moves[t][0], dj = moves[t][1];
        const ni = i + di, nj = j + dj; if (ni > n || nj > m) continue;
        const hL = pH[ni] - pH[i], eL = pE[nj] - pE[j];
        let cost = moves[t][2] + Math.abs(Math.log((eL + 8) / (r * hL + 8))) * 4
          + Math.abs(pH[ni] / TH - pE[nj] / TE) * 4;                 // stay near the diagonal: no drift
        if (dj) {
          let bonus = 0;
          for (let l = j; l < nj && bonus < 2.4; l++) for (const w of ew[l]) {
            for (let k = i; k < ni; k++) if (hw[k].has(w)) { bonus += .8; break; }
            if (bonus >= 2.4) break;
          }
          cost -= Math.min(bonus, 2.4);
          if (eq[nj - 1] && hq[ni - 1]) cost -= .5;
          for (let l = j; l < nj; l++) if (anc[l] >= 0) cost += anc[l] >= i && anc[l] < ni ? -3 : 5;
          if (P) cost -= LEX_W * (P[ni][nj] - P[i][nj] - P[ni][j] + P[i][j]);
        }
        const x = ni * W + nj;
        if (d0 + cost < D[x]) { D[x] = d0 + cost; Bi[x] = i; Bj[x] = j; }
      }
    }
    if (D[n * W + m] >= INF) return [{ he: H, en: [E.join(" ")] }];
    const rows = []; let i = n, j = m;
    while (i > 0 || j > 0) { const x = i * W + j, pi = Bi[x], pj = Bj[x]; rows.unshift({ he: H.slice(pi, i), en: E.slice(pj, j) }); i = pi; j = pj; }
    return rows;
  }
  /* A commentary's Hebrew and English are matched sentence by sentence first (sentence ends, questions,
     references and the Hebrew words the translator quotes are strong clues), and a sentence is split further
     only where both sides break into phrases the same way. Where that isn't certain, the whole sentence is
     one highlight with its whole translation — a bigger highlight rather than a wrong one. */
  function sentencesOf(text, lang) {
    const out = []; let depth = 0, start = 0;
    const END = lang === "he" ? /[.:?!׃]/ : /[.?!]/;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === "(" || ch === "[") depth++;
      else if ((ch === ")" || ch === "]") && depth > 0) depth--;
      else if (depth === 0 && END.test(ch)) {
        let j = i + 1; while (j < text.length && /[\]\)"”’'״\uE001]/.test(text[j])) j++;
        if (j < text.length && !/\s/.test(text[j])) continue;
        if (lang === "en" && ch === ".") { const w = unB((text.slice(0, i).match(/([^\s(\[“"]+)$/) || ["", ""])[1]).toLowerCase(); if (w.length <= 1 || w.includes(".") || NO_BREAK.has(w)) continue; }
        if (lang === "he" && ch === "." && /(^|\s)[א-ת]$/.test(text.slice(0, i))) continue;   // an abbreviation like ר.
        const seg = text.slice(start, j).trim(); if (seg) out.push(seg); start = j;
      }
    }
    const last = text.slice(start).trim(); if (last) out.push(last);
    return out;
  }
  const lenOk = (hp, ep, r, tol) => { const hL = hp.reduce((t, x) => t + heLen(x), 0), eL = ep.reduce((t, x) => t + unB(x).length, 0); return Math.abs(Math.log((eL + 6) / (r * hL + 6))) < tol; };
  const ALIGN_MEMO = new Map();
  function alignComment(heText, enText) {
    const key = `${LEX_W}|${LEX ? 1 : 0}|${heText}\u0001${enText || ""}`;
    let rows = ALIGN_MEMO.get(key);
    if (!rows) {
      rows = alignCommentNow(heText, enText);
      ALIGN_MEMO.set(key, rows);
      if (ALIGN_MEMO.size > 3000) ALIGN_MEMO.delete(ALIGN_MEMO.keys().next().value);
    }
    return rows.map((r) => ({ he: r.he.slice(), en: r.en.slice() }));
  }
  function alignCommentNow(heText, enText) {
    const hp = splitPhrases(heText, "he");
    if (!enText) return hp.map((h) => ({ he: [h], en: [] }));
    const ep = splitPhrases(enText, "en");
    let rows = alignPhrases(hp, ep);
    const TH = hp.reduce((t, x) => t + heLen(x), 0) || 1, TE = ep.reduce((t, x) => t + unB(x).length, 0) || 1, r = TE / TH;
    const bare = (x) => unB(x).replace(RE_TAAMIM, "").replace(RE_NIKKUD, "").replace(/[״"׳'`]/g, "").replace(/[^\u05d0-\u05ea]+/g, " ").trim();
    const pinned = (row) => {   // the English quotes two words running together that are in this row's Hebrew
      const hw = " " + bare(row.he.join(" ")) + " ";
      for (const run of row.en.map((e) => bare(e)).join(" | ").split(" | ")) { const w = run.split(" "); for (let a = 0; a + 1 < w.length; a++) if (w[a] && hw.includes(" " + w[a] + " " + w[a + 1] + " ")) return true; }
      return false;
    };
    const sure = (row) => row.en.length > 0 && (pinned(row) || lenOk(row.he, row.en, r, .55));
    // boundaries where an English clause at the edge matches the neighbouring Hebrew about as well as its own
    // are uncertain: those two highlights become one
    const S = lexMatrix(hp, ep);
    if (S && rows.length > 1) {
      let hi = 0, ei = 0; const span = rows.map((x) => { const o = { h0: hi, h1: hi + x.he.length, e0: ei, e1: ei + x.en.length }; hi = o.h1; ei = o.e1; return o; });
      const aff = (l, sp) => { let t = 0; for (let k = sp.h0; k < sp.h1; k++) t += S[k][l]; return t; };
      const unsure = (a, b) => {   // the boundary between rows a and b
        const A = span[a], Bs = span[b];
        // the two clauses on each side of the boundary: any that leans (even slightly) to the other side
        const edge = [A.e1 - 2, A.e1 - 1, Bs.e0, Bs.e0 + 1].filter((l) => l >= A.e0 && l < Bs.e1);
        return edge.some((l) => { const own = l < A.e1 ? aff(l, A) : aff(l, Bs), other = l < A.e1 ? aff(l, Bs) : aff(l, A); return other > .05 && other >= own * .8; });
      };
      const out = [rows[0]];
      for (let k = 1; k < rows.length; k++) {
        if (unsure(k - 1, k) && !(pinned(rows[k - 1]) && pinned(rows[k]))) { const last = out[out.length - 1]; out[out.length - 1] = { he: [...last.he, ...rows[k].he], en: [...last.en, ...rows[k].en] }; }
        else out.push(rows[k]);
      }
      rows = out;
    }
    // merge each doubtful pair into the neighbour that suits it best, until every highlight is sure
    let guard = 0;
    while (rows.length > 1 && guard++ < 400) {
      const k = rows.findIndex((x) => !sure(x)); if (k < 0) break;
      const join = (a, b) => ({ he: [...a.he, ...b.he], en: [...a.en, ...b.en] });
      const left = k > 0 ? join(rows[k - 1], rows[k]) : null, right = k < rows.length - 1 ? join(rows[k], rows[k + 1]) : null;
      const score = (x) => (x ? (sure(x) ? 0 : 1) + Math.abs(Math.log((x.en.join(" ").length + 6) / (r * x.he.reduce((t, y) => t + heLen(y), 0) + 6))) : 99);
      if (score(left) <= score(right)) rows.splice(k - 1, 2, left); else rows.splice(k, 2, right);
    }
    return rows;
  }
  function linesHTML(heHtml, enHtml, al) {
    if (al) {
      const p = commParts(heHtml, enHtml), u = unitsFromAlign(al, p.heDH, p.heRest, p.enDH, p.enRest);
      if (u) return u.map((x) => x.dh
        ? `<div class="rline dh"><div class="r-en cu-en">${x.html}</div><div class="r-he cu-he dh-line"><b>${esc(x.he)}</b></div></div>`
        : `<div class="rline"><div class="r-en cu-en">${x.html}</div><div class="r-he cu-he">${x.heDH ? `<b>${esc(x.heDH)}</b> ` : ""}${esc(x.he)}</div></div>`).join("");
    }
    const H = extractDH(heComm(heHtml)), E = extractDH(enHtml, true);
    let enRest = E.rest, enDH = E.dh;
    if (!H.dh && enDH) { enRest = `${B0}${enDH}${B1} ${enRest}`.trim(); enDH = ""; }
    const rows = alignComment(H.rest, enRest);
    const ens = boldSeq(rows.map((rw) => rw.en.join(" ")));
    return (H.dh ? `<div class="rline dh"><div class="r-en cu-en">${enDH ? `<b>${esc(enDH)}</b>` : ""}</div><div class="r-he cu-he dh-line"><b>${esc(H.dh)}</b></div></div>` : "") +
      rows.map((rw, k) => `<div class="rline"><div class="r-en cu-en">${ens[k]}</div><div class="r-he cu-he">${rw.he.map(esc).join("<br>")}</div></div>`).join("");
  }

  const commBmBtn = (cid, s, c, v, i) => { const on = isCommFav(cid, s, c, v, i); return `<button class="c-bm c-fav ${on ? "on" : ""}" type="button" aria-pressed="${on}" aria-label="Favourite this ${esc(commMeta(cid).en)}" title="Add this comment to your favourites">${iconStar}</button>`; };
  const commTools = (cid, s, c, v, i) => `<span class="c-tools"><button class="unit-copy c-copy" type="button" aria-label="Copy this comment" title="Copy this comment">${iconCopy}</button>${commBmBtn(cid, s, c, v, i)}${commDtBtn(cid, s, c, v, i)}</span>`;
  /* the divrei Torah that quote this comment: a scroll beside its dibbur hamatchil (tap: their summaries) */
  function commDtBtn(cid, s, c, v, i) {
    if (!divrei.length) return "";
    const ids = dtIndex().get(`c:${cid}:${s}:${c}:${v}:${i}`) || []; if (!ids.length) return "";
    return `<button type="button" class="pg-dt pg-cdt" data-dts="${ids.join(",")}" title="${ids.length === 1 ? "A dvar Torah quotes" : ids.length + " divrei Torah quote"} this comment" aria-label="Divrei Torah on this comment">${iconScrollDoc}${ids.length > 1 ? `<span>${ids.length}</span>` : ""}</button>`;
  }
  function commentRow(cid, s, c, v, i, he, en) {
    const showEn = settings.rashiEn && en;
    if (showEn && settings.rashiLines) {
      return `<div class="rrow lines cu has-en${commPicks.has(cpKey(cid, s, c, v, i)) ? " picked" : ""}" data-kind="comm" data-cid="${cid}" data-s="${s}" data-c="${c}" data-v="${v}" data-i="${i}">
        ${commTools(cid, s, c, v, i)}
        ${linesHTML(he, en, alignOf(cid, s, c, v, i))}
      </div>`;
    }
    return `<div class="rrow cu ${showEn ? "has-en" : "no-en"}${commPicks.has(cpKey(cid, s, c, v, i)) ? " picked" : ""}" data-kind="comm" data-cid="${cid}" data-s="${s}" data-c="${c}" data-v="${v}" data-i="${i}">
      ${commTools(cid, s, c, v, i)}
      ${showEn ? `<div class="r-en cu-en" dir="ltr">${enLeadHTML(en, "iso")}</div>` : ""}
      <div class="r-he cu-he">${markQuotes(heComm(he), pqOf(cid, s, c, v, i))}</div>
    </div>`;
  }
  function dropdownHTML(cid, s, c, v, list, enl) {
    const meta = commMeta(cid);
    return `<div class="rdrop">
      <div class="rdrop-head no-copy"><span class="en">${esc(meta.en)}</span><span class="he">${meta.he}</span></div>
      ${list.map((x, i) => commentRow(cid, s, c, v, i, myHeOf(`c:${cid}:${s}:${c}:${v}:${i}`) || x, enl[i])).join("")}
    </div>`;
  }

  const isOpen = (s, c, v) => settings.rashiOpen || (readerState && readerState.open.has(`${s}:${c}:${v}`));

  /* the commentary of the open tab for these sefarim, from memory: true when everything needed is there
     (force: whatever is there, what couldn't be loaded counts as none) */
  function commSync(slugs, force) {
    const st = readerState; if (!st) return false;
    const cid = st.tab, meta = commMeta(cid);
    if (settings.rashiLines && settings.rashiEn && !LEX && !force) return false;
    if (!force && !slugs.every(countsIn)) return false;
    if (!force && !slugs.every(pqIn)) return false;
    const out = {};
    for (const s of slugs) {
      if (!avail(meta, s)) { out[s] = { data: null, enData: null }; continue; }
      const he = resolved.get(commUrl(cid, s));
      const wantEn = settings.rashiEn && meta.enDir, en = wantEn ? resolved.get(commEnUrl(cid, s)) : null;
      if (!force && (!he || (wantEn && !en && !MISSING.has(commEnUrl(cid, s))))) return false;
      out[s] = { data: he || null, enData: en || null };
    }
    st.comm = Object.assign(st.comm || {}, out);
    return true;
  }
  async function loadCommFor(slugs) {
    const st = readerState; if (!st) return;
    if (commSync(slugs)) return;
    const cid = st.tab, meta = commMeta(cid);
    await Promise.all([settings.rashiLines && settings.rashiEn ? loadLex() : null, ...slugs.map((s) => countsIn(s) ? null : fetchJSON(countsUrl(s)).catch(() => null)), ...slugs.map((s) => pqIn(s) ? null : fetchJSON(pqUrl(s)).catch(() => null)), ...slugs.map((s) => avail(meta, s)
      ? Promise.allSettled([loadComm(cid, s), settings.rashiEn && meta.enDir ? loadCommEn(cid, s) : null]) : null)]);
    if (readerState === st) commSync(slugs, true);
  }
  function paintRows(rows) { for (const row of rows) paintRow(row); }
  /* Rashi on these pesukim (all on the page, by default), loading it first if it isn't in memory */
  async function decorateCommentary(rows) {
    const st = readerState; if (!st) return;
    rows = rows || $$(".reader .verse");
    await loadCommFor([...new Set(rows.map((r) => r.dataset.s))]);
    if (readerState !== st) return;
    win.keep(() => paintRows(rows.filter((r) => r.isConnected)));
  }
  /* a Rashi setting changed: every pasuk on the page painted again, your place kept */
  function repaintComm(spot) {
    const st = readerState; if (!st) return;
    const rows = () => $$(".reader .verse");
    const slugs = [...new Set(rows().map((r) => r.dataset.s))];
    if (commSync(slugs)) { paintRows(rows()); restoreSpot(spot); return; }
    restoreSpot(spot);
    loadCommFor(slugs).then(() => { if (readerState === st) win.keep(() => paintRows(rows()), true); });
  }

  function paintRow(row) {
    const st = readerState; if (!st || !st.comm) return;
    const s = row.dataset.s, c = +row.dataset.c, v = +row.dataset.v;
    const cm = st.comm[s]; if (!cm) return;
    const list = at(cm.data, c, v), enl = at(cm.enData, c, v);
    $(".rashi-pill", row)?.remove(); $(".rdrop", row)?.remove(); $(".mf-strip", row)?.remove();
    const mf = mfStripHTML(s, c, v); if (mf) $(".v-en", row).insertAdjacentHTML("afterend", mf);
    row.classList.toggle("has-rashi", list.length > 0);
    const open = list.length > 0 && isOpen(s, c, v);
    row.classList.toggle("open", open);
    if (!list.length) return;
    $(".v-tools", row).insertAdjacentHTML("beforeend",
      `<button type="button" class="rashi-pill" aria-expanded="${open}" title="${list.length} ${commMeta(st.tab).en} comment${list.length > 1 ? "s" : ""}"><span class="he">${commMeta(st.tab).he}</span><span class="n">${list.length}</span><svg class="chev" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M2 3.6l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`);
    if (open) {
      row.insertAdjacentHTML("beforeend", dropdownHTML(st.tab, s, c, v, list, enl));
    }
  }

  /* Scroll: under each pasuk, the meforshim switched on for Pages that comment on it, each with how many dibburei
     hamatchil it has there (Settings › Scroll mode › Meforshim, settings.mfStrip); a tap opens the pasuk in Pages at
     that meforash */
  function mfStripHTML(s, c, v) {
    if (!settings.mfStrip) return "";
    const n = resolved.get(countsUrl(s)); if (!n) return "";
    const on = pgComms(s).map((cm) => [cm, (n[cm.id] && n[cm.id][c - 1] && n[cm.id][c - 1][v - 1]) || 0]).filter((x) => x[1] > 0);
    if (!on.length) return "";
    return `<div class="mf-strip no-copy" dir="rtl">${on.map(([cm, k]) => `<button type="button" class="mf" data-cid="${cm.id}" title="${esc(cmEn(cm, s))}: ${k} comment${k > 1 ? "s" : ""} — open in Pages"><span class="he">${esc(cmHe(cm, s))}</span><span class="n">${k}</span></button>`).join("")}</div>`;
  }
  function toggleRashi(row, force) {
    const st = readerState; if (!st || !row.classList.contains("has-rashi")) return;
    const key = `${row.dataset.s}:${row.dataset.c}:${row.dataset.v}`;
    if (settings.rashiOpen) { return; }
    const willOpen = force != null ? force : !st.open.has(key);
    if (willOpen) st.open.add(key); else st.open.delete(key);
    paintRow(row); win.note();
  }

  function onVerseClick(e) {
    const fnm = e.target.closest("sup.footnote-marker");
    if (fnm) {
      const fn = fnm.nextElementSibling;
      if (fn && fn.classList.contains("footnote")) fn.classList.toggle("open");
      e.stopPropagation(); return;
    }
    const unitBtn = e.target.closest(".unit-copy");
    if (unitBtn) { e.stopPropagation(); copyUnit(unitBtn.closest(".cu")); return; }
    const row = e.target.closest(".verse"); if (!row) return;
    const s = row.dataset.s, c = +row.dataset.c, v = +row.dataset.v;
    const bm = e.target.closest(".bm-btn");
    if (bm) { e.stopPropagation(); toggleBookmark(s, c, v); return; }
    const fv = e.target.closest(".fav-btn");
    if (fv) { e.stopPropagation(); toggleFav(s, c, v); return; }
    const cbm = e.target.closest(".c-bm");
    if (cbm) { e.stopPropagation(); const cr = cbm.closest(".rrow"); toggleCommFav(cr.dataset.cid, cr.dataset.s, +cr.dataset.c, +cr.dataset.v, +cr.dataset.i); return; }
    const mfb = e.target.closest(".mf-strip .mf");
    if (mfb && !copyMode) { e.stopPropagation(); pendingComment = { cid: mfb.dataset.cid, s, c, v, i: 0, first: true }; openPagesAt(row); return; }
    if (e.target.closest(".dt-chip, a")) return;                   // a link (a dvar Torah, …)
    if (e.target.closest(".rashi-pill")) { toggleRashi(row); return; }
    if (window.getSelection && String(window.getSelection()).length > 1) return; // selecting text
    const cr = e.target.closest(".rdrop .rrow");
    if (cr) { if (copyMode) toggleCommPick(cr.dataset.cid, cr.dataset.s, +cr.dataset.c, +cr.dataset.v, +cr.dataset.i); return; }
    if (e.target.closest(".rdrop")) return;                        // reading inside the meforash
    if (copyMode) { togglePick(s, c, v); return; }                 // copy mode: a tap picks the pasuk (or lets it go)
    if (e.target.closest(".v-num")) return;
    openPagesAt(row);                                              // one tap: the pasuk on its own page, with its meforshim
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".intro-btn"); if (!b) return;
    e.preventDefault(); e.stopPropagation(); openIntro(b.dataset.introP || null);
  });
  /* Scroll → Pages on this pasuk (Pages is opened from a pasuk, and closed back to the same place) */
  /* where in Scroll Pages was opened from: Back returns to exactly that place (the same view — parsha or sefer —, the
     same pasuk at the same height, the same meforshim open), unless you've gone on to another pasuk in Pages */
  let pgFrom = null;
  function notePgFrom(at) {
    const st = readerState, row = topRow();
    const hs = row && row.closest(".haftarah");
    pgFrom = { slug: st.slug, r: st.r, hash: location.hash, at,
      anchor: row ? { s: row.dataset.s, c: +row.dataset.c, v: +row.dataset.v, hp: hs ? hs.dataset.p : null, top: Math.round(row.getBoundingClientRect().top) } : null,
      open: new Set(st.open), haftFull: new Set(st.haftFull || []), haftChoice: Object.assign({}, st.haftChoice) };
  }
  function openPagesAt(row) {
    if (!readerState || PG || layoutSwitch) return;
    const s = row.dataset.s, c = +row.dataset.c, v = +row.dataset.v, hs = row.closest(".haftarah");
    notePgFrom({ s, c, v, pid: hs ? hs.dataset.p : null });
    switchPos = hs ? { s, c, v, haft: true, pid: hs.dataset.p, at: { s, c, v } } : { s, c, v };
    settings.view = "pages"; saveSettings(); afterSettingChange("view");
  }
  /* an introduction's button (under the sefer's or the parsha's heading) → it, in Pages */
  function openIntro(parsha) {
    if (!readerState || PG || layoutSwitch) return;
    notePgFrom(null);
    switchPos = { intro: true, parsha: parsha || null };
    settings.view = "pages"; saveSettings(); afterSettingChange("view");
  }
  function clearSelected() {
    $$(".verse.selected").forEach((x) => x.classList.remove("selected"));
    dtChip(null);
    const st = readerState; if (!st) return;
    const was = st.sel; st.sel = null;
    if (was && st.r.view === "chapter") history.replaceState(null, "", chapterHash(st.slug, was.c));
  }

  /* a pasuk opened (a link, a search, Continue reading, a bookmark) is highlighted, and the highlight fades away
     (the owner: "highlighted possukim should fade") */
  let selFadeT = 0;
  function markSelected(s, c, v) {
    $$(".verse.selected, .verse.sel-fade").forEach((x) => x.classList.remove("selected", "sel-fade"));
    const row = $(`#v-${s}-${c}-${v}`); if (!row) return null;
    row.classList.add("selected");
    clearTimeout(selFadeT);
    selFadeT = setTimeout(() => {
      if (!row.classList.contains("selected")) return;
      row.classList.add("sel-fade");
      selFadeT = setTimeout(() => { if (row.classList.contains("sel-fade")) { row.classList.remove("selected", "sel-fade"); if (readerState && readerState.sel && readerState.sel.c === c && readerState.sel.v === v) readerState.sel = null; } }, 1700);
    }, 1900);
    dtChip(row);
    if (readerState) readerState.sel = { s, c, v };
    if (readerState && readerState.r.view === "chapter") history.replaceState(null, "", chapterHash(s, c, v));
    return row;
  }
  /* opening a pasuk (a link, search, Continue reading, a bookmark): selected, at the top of the screen */
  function selectVerse(s, c, v, { scroll = false } = {}) {
    const row = markSelected(s, c, v); if (!row) return;
    if (scroll) pasukToTop(row);
  }
  function pasukToTop(row) {
    const top = readLine(true) - 28;                   // at the reading line, the pesukim before it above
    window.scrollTo(0, Math.max(0, Math.round(row.getBoundingClientRect().top + window.scrollY - top)));
    win.note();
  }

  function renderNotFound() {
    setPicker(null);
    $("#app").innerHTML = `<div class="error-box"><h2 class="he-display" style="font-size:2rem;margin:0">לא נמצא</h2><p>That reference wasn't found.</p><p><a href="#">Back to the Tanach</a></p></div>`;
  }

  /* ───────── Copy mode ─────────
     Every copy starts with the source in Hebrew in brackets:
       pasuk:     (בראשית, א:ג)
       meforash:  (רש״י על בראשית, א:א, <b>בראשית</b>)
     followed by the Hebrew (RTL) and, in "both" format, the English (LTR). */
  function unitInfo(el) {
    const d = el.dataset;
    return { el, kind: d.kind, s: d.s, c: +d.c, v: +d.v, cid: d.cid, i: d.i != null ? +d.i : null, heSel: null, enSel: null };
  }

  function partSelection(el, range) {
    const r = document.createRange(); r.selectNodeContents(el);
    let atStart = true;
    if (range.compareBoundaryPoints(Range.START_TO_START, r) > 0) {
      r.setStart(range.startContainer, range.startOffset);
      const pre = document.createRange(); pre.setStart(el, 0); pre.setEnd(range.startContainer, range.startOffset);
      atStart = norm(pre.toString()) === "";
    }
    if (range.compareBoundaryPoints(Range.END_TO_END, r) < 0) r.setEnd(range.endContainer, range.endOffset);
    const frag = cleanFrag(r.cloneContents());
    return { frag, atStart };
  }

  function unitsFromRange(range) {
    const units = new Map();
    for (const part of $$(".cu-he, .cu-en")) {
      if (!range.intersectsNode(part) || !part.getClientRects().length) continue;
      const { frag, atStart } = partSelection(part, range);
      const txt = norm(frag.textContent);
      if (!txt) continue;
      const el = part.closest(".cu"); if (!el) continue;
      if (!units.has(el)) units.set(el, unitInfo(el));
      const u = units.get(el);
      if (part.classList.contains("cu-he")) {
        if (part.classList.contains("dh-line")) continue;          // the dibbur hamatchil goes in the reference
        const t2 = u.kind === "comm" && atStart && !el.classList.contains("lines") ? stripDH(frag) : txt;
        (u.heParts ||= []).push(t2);
      } else (u.enParts ||= []).push(txt);
    }
    for (const u of units.values()) {
      if (u.heParts) u.heSel = { txt: u.heParts.filter(Boolean).join(" ") };
      if (u.enParts) u.enSel = u.enParts.join(" ");
    }
    return [...units.values()];
  }

  const dhOf = (heHtml) => {
    const t = document.createElement("template"); t.innerHTML = heHtml || "";
    const b = t.content.querySelector("b");
    return b ? norm(b.textContent).replace(/[.:׃,]+$/, "").trim() : "";
  };
  function stripDH(frag) {
    const b = frag.querySelector("b");
    if (b && norm(frag.textContent).startsWith(norm(b.textContent))) b.remove();
    return norm(frag.textContent).replace(/^[.:,\s]+/, "");
  }

  function commData(u) {
    const he = myHeOf(`c:${u.cid}:${u.s}:${u.c}:${u.v}:${u.i}`) || at(resolved.get(commUrl(u.cid, u.s)), u.c, u.v)[u.i] || "";
    const mine = myTx[`c:${u.cid}:${u.s}:${u.c}:${u.v}:${u.i}`];
    let en = mine && mine.en ? myTxHTML(mine) : at(resolved.get(commEnUrl(u.cid, u.s)), u.c, u.v)[u.i] || "";
    const eds = (myPairs[`c:${u.cid}:${u.s}:${u.c}:${u.v}:${u.i}`] || []).filter((p) => p.my != null);
    if (eds.length && en) { const t = document.createElement("div"); t.innerHTML = en; paintEnPairs(t, eds, false); en = t.innerHTML; }   // your edited phrases in place
    return { he, en };
  }

  /* the Hebrew a meforash's English opens with — its dibbur hamatchil (בראשית, … · <b>ויכל אלהים "And all …"</b> ·
     וישקל אברהם לעפרן: …) — taken off: when it is the English's bold opening, or is followed by a comma, stop, colon or
     dash; a Hebrew word the English sentence starts with (תהו signifies …) stays */
  /* a meforash's English that opens with its dibbur hamatchil in Hebrew again (Chizkuni, Sforno, Radak, Bachya, Or
     HaChaim…) — the owner, 20 Dec 2026: "the translation should always go left to right; if the dibbur hamatchil is
     quoted at the beginning again, don't include it in the copy, and it shouldn't ruin the format of the rest of the
     translation". enLeadHTML(html, "iso"): kept, as a right-to-left island of its own in the left-to-right English;
     enLeadHTML(html, "drop"): taken off (what's copied or exported). Only what dropHeLead takes as the repeated
     dibbur hamatchil; a Hebrew word the English sentence starts with stays as it is. */
  function enLeadHTML(html, mode) {
    if (!html || !HE_CHAR.test(html)) return html;
    const box = document.createElement("div"); box.innerHTML = html;
    const text = box.textContent, t0 = text.replace(/^\s+/, ""), skip = text.length - t0.length;
    if (!HE_CHAR.test(t0.slice(0, 3))) return html;
    const b0 = box.querySelector("b, strong"), boldLead = b0 && t0.startsWith(b0.textContent.trim().slice(0, 4)) ? b0.textContent : "";
    const rest = dropHeLead(t0, boldLead); if (rest === t0) return html;
    const cut = text.length - rest.length;
    const at = (idx) => { const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let n, o = 0, last = null; while ((n = w.nextNode())) { last = n; if (idx <= o + n.data.length) return [n, idx - o]; o += n.data.length; } return last ? [last, last.data.length] : [box, 0]; };
    if (mode === "drop") {
      const r = document.createRange(), [n1, o1] = at(cut); r.setStart(box, 0); r.setEnd(n1, o1); r.deleteContents();
      box.querySelectorAll("b, strong, i, em, span, u").forEach((el) => { if (!el.textContent.trim()) el.remove(); });
      const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { const k = n.data.search(/\S/); if (k < 0) { n.data = ""; continue; } n.data = n.data.slice(0, k) + n.data[k].toUpperCase() + n.data.slice(k + 1); break; }
      return box.innerHTML.replace(/^(\s|&nbsp;|<br\s*\/?>)+/, "");
    }
    // (the Hebrew of it, up to its last Hebrew letter — the comma or stop after it stays with the English)
    let end = cut; while (end > skip && !HE_CHAR.test(text[end - 1])) end--;
    if (end <= skip) return html;
    const r = document.createRange(), [na, oa] = at(skip), [nb, ob] = at(end); r.setStart(na, oa); r.setEnd(nb, ob);
    const sp = document.createElement("span"); sp.className = "en-dh"; sp.dir = "rtl"; sp.lang = "he";
    sp.appendChild(r.extractContents()); r.insertNode(sp);
    box.querySelectorAll("b, strong").forEach((el) => { if (!el.textContent.trim() && !el.querySelector("span")) el.remove(); });
    return box.innerHTML;
  }
  function dropHeLead(t, boldLead) {
    const m = /^[\s"“'(]*[\u0590-\u05FF][\u0590-\u05FF\s"״׳'’`.,:;־\-–—()\[\]]*?(?=[A-Za-z0-9“"‘(]|$)/.exec(t || "");
    if (!m) return t;
    const lead = m[0], heOnly = lead.replace(/[^\u0590-\u05FF\s]/g, "").trim();
    const fromBold = !!boldLead && !!heOnly && norm(boldLead).replace(/[^\u0590-\u05FF\s]/g, "").trim().startsWith(heOnly);
    if (!heOnly || heOnly.split(/\s+/).length > (fromBold ? 60 : 16)) return t;    // (a whole pasuk quoted in bold — Rabbeinu Bachya — too)
    if (!fromBold && !/[,.:;–—-]\s*$/.test(lead)) return t;
    let rest = t.slice(lead.length).replace(/^[\s,.:;–—-]+/, "");
    if (!rest || !/[A-Za-z]/.test(rest)) return t;
    if (/^[a-z]/.test(rest)) rest = rest[0].toUpperCase() + rest.slice(1);
    return rest;
  }
  function buildBlocks(units) {
    const blocks = [];
    for (const u of units) {
      if (u.kind === "verse") {
        const text = resolved.get(textUrl(u.s));
        const fullHe = htmlToText(heText(text.he[u.c - 1][u.v - 1]));
        const he = u.heSel && u.heSel.txt ? u.heSel.txt : fullHe;
        // (the owner, 13 Dec 2026: "English should only be copied when the entire pasuk or dibbur hamatchil is copied" —
        // or with a phrase from the bar under the page, or English you selected yourself)
        const whole = !(u.heSel && u.heSel.txt) || norm(he).replace(/[\s׃:.,;־-]+/g, "") === norm(fullHe).replace(/[\s׃:.,;־-]+/g, "");
        const en = u.phrase ? u.enSel || "" : u.enSel != null ? u.enSel : whole ? htmlToText(text.en[u.c - 1][u.v - 1]) : "";
        const prev = blocks[blocks.length - 1];
        if (prev && prev.kind === "verse" && prev.s === u.s) {
          if (prev.items.some((x) => x.c === u.c && x.v === u.v)) continue; // same pasuk shown twice (text + panel)
          prev.items.push({ c: u.c, v: u.v, he, en }); prev.he.push(he); prev.en.push(en); prev.last = { c: u.c, v: u.v };
        } else {
          blocks.push({ kind: "verse", s: u.s, first: { c: u.c, v: u.v }, last: { c: u.c, v: u.v }, he: [he], en: [en], items: [{ c: u.c, v: u.v, he, en }] });
        }
      } else {
        const d = commData(u);
        const dh = dhOf(d.he);
        const fullHe = (() => { const t = document.createElement("template"); t.innerHTML = heComm(d.he); return stripDH(cleanFrag(t.content)); })();
        if (!u.phrase && !(u.heSel && u.heSel.txt) && u.enSel != null) { blocks.enRefused = true; continue; }   // English alone isn't copied
        const he = u.heSel && u.heSel.txt ? u.heSel.txt : fullHe;
        const whole = norm(he) === norm(fullHe);
        // a meforash's English goes only with the whole comment — or with a phrase copied from the My Translation bar
        let en = u.phrase ? u.enSel || "" : whole ? htmlToText(d.en) : "";
        if (!en && whole && !u.phrase) { const domEn = u.el && u.el.querySelector(".cu-en"); if (domEn) en = htmlToText(domEn.innerHTML); }
        // (the owner, 13 Dec 2026: "the Hebrew dibbur hamatchil is not included in the English of the copy, as it is
        // already in the reference") — בראשית, at the beginning … → At the beginning …
        let enDH = extractDH(d.en).dh;
        const bare = dropHeLead(en, enDH);
        if (bare !== en) { en = bare; enDH = HE_CHAR.test(enDH) ? dropHeLead(enDH, enDH) : enDH; if (HE_CHAR.test(enDH) || !en.startsWith(enDH)) enDH = ""; }
        blocks.push({ kind: "comm", s: u.s, c: u.c, v: u.v, cid: u.cid, dh, enDH, he: [he], en: [en], sec: u.cid === "midrash" ? msecOf(u.s, u.c, u.v, u.i) : null });
      }
    }
    return blocks;
  }

  /* the pesukim of a block as runs: כד:י-יב, טו · כד:סה-כה:ב */
  function versesLoc(s, items) {
    const sorted = [...items].sort((a, b) => a.c - b.c || a.v - b.v), runs = [];
    const next = (x) => (x.v < book(s).verses[x.c - 1] ? { c: x.c, v: x.v + 1 } : { c: x.c + 1, v: 1 });
    for (const x of sorted) {
      const r = runs[runs.length - 1];
      if (r) { const n = next(r.l); if (n.c === x.c && n.v === x.v) { r.l = x; continue; } }
      runs.push({ f: x, l: x });
    }
    let lastC = null;
    return runs.map(({ f, l }) => {
      let t = f.c === lastC ? plainGem(f.v) : `${plainGem(f.c)}:${plainGem(f.v)}`;
      if (l.c !== f.c) t += `-${plainGem(l.c)}:${plainGem(l.v)}`;
      else if (l.v !== f.v) t += `-${plainGem(l.v)}`;
      lastC = l.c;
      return t;
    }).join(", ");
  }
  function blockRef(b) {
    const B = book(b.s).he;
    if (b.kind === "verse") {
      const loc = versesLoc(b.s, b.items || [b.first, b.last]);
      return { html: esc(`(${B}, ${loc})`), plain: `(${B}, ${loc})` };
    }
    const cmb = commMeta(b.cid);
    if (cmb && cmb.midrash) {
      const nm = cmHe(cmb, b.s), sec = b.sec && b.sec !== b.dh ? b.sec : null;
      if (sec) return { html: `(${esc(nm)} ${esc(sec)}${b.dh ? `, <b>${esc(b.dh)}</b>` : ""})`, plain: `(${nm} ${sec}${b.dh ? `, ${b.dh}` : ""})` };
      return { html: `(${esc(nm)}${b.dh ? ` <b>${esc(b.dh)}</b>` : ""})`, plain: `(${nm}${b.dh ? ` ${b.dh}` : ""})` };
    }
    const name = `${cmb.he} על ${B}`;
    const loc = `${plainGem(b.c)}:${plainGem(b.v)}`;
    return {
      html: `(${esc(name)}, ${esc(loc)}${b.dh ? `, <b>${esc(b.dh)}</b>` : ""})`,
      plain: `(${name}, ${loc}${b.dh ? `, ${b.dh}` : ""})`,
    };
  }

  function formatCopy(blocks) {
    const both = settings.copyFmt === "both";
    const html = [], plain = [];
    for (const b of blocks) {
      const ref = blockRef(b);
      if (b.kind === "verse" && b.items && b.items.length > 1) {
        // several pesukim: the reference, then each pasuk — its number in Hebrew, its Hebrew, then its English
        const items = [...b.items].sort((a, c) => a.c - c.c || a.v - c.v);
        const oneC = items.every((x) => x.c === items[0].c);
        const num = (x) => `${oneC ? "" : plainGem(x.c) + ":"}${plainGem(x.v)}.`;
        let h = `<p dir="rtl" style="direction:rtl;text-align:right;margin:0 0 6px">${ref.html}</p>`, t = `‏${ref.plain}`;
        for (const x of items) {
          h += `<p dir="rtl" style="direction:rtl;text-align:right;margin:0 0 2px">${esc(num(x))} ${esc(x.he)}</p>`;
          t += `\n‏${num(x)} ${x.he}`;
          if (both && x.en) { h += `<p dir="ltr" style="direction:ltr;text-align:left;margin:0 0 8px">${esc(x.en)}</p>`; t += `\n‎${x.en}`; }
        }
        html.push(h); plain.push(t);
        continue;
      }
      const he = b.he.filter(Boolean).join(" ");
      const en = both ? b.en.filter(Boolean).join(" ") : "";
      const enH = b.enDH && en.startsWith(b.enDH) ? `<b>${esc(b.enDH)}</b>${esc(en.slice(b.enDH.length))}` : esc(en);
      html.push(`<p dir="rtl" style="direction:rtl;text-align:right;margin:0 0 4px">${ref.html} ${esc(he)}</p>` +
        (en ? `<p dir="ltr" style="direction:ltr;text-align:left;margin:0 0 4px">${enH}</p>` : ""));
      plain.push(`‏${ref.plain} ${he}` + (en ? `\n‎${en}` : ""));
    }
    return {
      html: `<div>${html.join('<p style="margin:0">&nbsp;</p>')}</div>`,
      plain: plain.join("\n\n"),
      label: blocks.length ? blockRef(blocks[0]).plain + (blocks.length > 1 ? ` +${blocks.length - 1}` : "") : "",
    };
  }

  /* ── several pesukim picked for copying (copy mode: tap pesukim; in Pages, "Select" on the page) ── */
  const picks = new Map();                       // "s:c:v" → {s, c, v}
  const pickKey = (s, c, v) => `${s}:${c}:${v}`;
  const commPicks = new Map();                   // "cid:s:c:v:i" → {cid, s, c, v, i} — comments (dibburei hamatchil)
  const cpKey = (cid, s, c, v, i) => `${cid}:${s}:${c}:${v}:${i}`;
  function toggleCommPick(cid, s, c, v, i) {
    const k = cpKey(cid, s, c, v, i);
    if (commPicks.has(k)) commPicks.delete(k); else commPicks.set(k, { cid, s, c, v, i });
    paintPicks(); updateCopyBar();
  }
  function togglePick(s, c, v) {
    const k = pickKey(s, c, v);
    if (picks.has(k)) picks.delete(k); else picks.set(k, { s, c, v });
    paintPicks(); updateCopyBar();
  }
  function paintPicks() {
    $$(".verse.picked").forEach((x) => { if (!picks.has(pickKey(x.dataset.s, +x.dataset.c, +x.dataset.v))) x.classList.remove("picked"); });
    for (const p of picks.values()) { const row = $(`#v-${p.s}-${p.c}-${p.v}`); if (row) row.classList.add("picked"); }
    $$(".rrow.cu, .pg-c.cu").forEach((x) => { const d = x.dataset; x.classList.toggle("picked", commPicks.has(cpKey(d.cid, d.s, +d.c, +d.v, +d.i))); });
    const pp = $("#pgTop .pg-pasuk.cu");
    if (pp) {
      const on = picks.has(pickKey(pp.dataset.s, +pp.dataset.c, +pp.dataset.v));
      pp.classList.toggle("picked", on);
    }
  }
  function clearPicks() { picks.clear(); commPicks.clear(); partPicks.length = 0; paintPicks(); updateCopyBar(); }
  /* the picked pesukim between the first and the last picked one of each sefer, all of them */
  function fillPicks() {
    const bySefer = new Map();
    for (const p of picks.values()) (bySefer.get(p.s) || bySefer.set(p.s, []).get(p.s)).push(p);
    for (const [s, ps] of bySefer) {
      ps.sort((a, b) => a.c - b.c || a.v - b.v);
      let { c, v } = ps[0]; const L = ps[ps.length - 1], V = book(s).verses;
      while (c < L.c || (c === L.c && v <= L.v)) { picks.set(pickKey(s, c, v), { s, c, v }); if (++v > V[c - 1]) { c++; v = 1; } }
    }
    paintPicks(); updateCopyBar();
  }
  const picksGaps = () => {
    const bySefer = new Map();
    for (const p of picks.values()) (bySefer.get(p.s) || bySefer.set(p.s, []).get(p.s)).push(p);
    for (const [s, ps] of bySefer) {
      ps.sort((a, b) => a.c - b.c || a.v - b.v);
      const V = book(s).verses; let n = 0;
      for (let c = ps[0].c; c <= ps[ps.length - 1].c; c++) n += (c === ps[ps.length - 1].c ? ps[ps.length - 1].v : V[c - 1]) - (c === ps[0].c ? ps[0].v - 1 : 0);
      if (n > ps.length) return true;
    }
    return false;
  };
  /* the picked pesukim and comments in the order of the Tanach: a pasuk, then its comments (meforshim in order) */
  /* parts of pesukim and of comments added to the copy (the owner, 16 Dec 2026: "add button to add partial pasuk or
     dibbur hamatchil to larger copy"): select the words, ＋ Add — they go in with the rest, in their place */
  const partPicks = [];
  function addPartPick(range) {
    let us = []; try { us = unitsFromRange(range); } catch { us = []; }
    let n = 0;
    for (const u of us) {
      if (!u || !(u.heSel && u.heSel.txt)) continue;
      const k = u.kind === "verse" ? pickKey(u.s, u.c, u.v) : cpKey(u.cid, u.s, u.c, u.v, u.i);
      for (let i = partPicks.length - 1; i >= 0; i--) if (partPicks[i]._k === k) partPicks.splice(i, 1);
      partPicks.push(Object.assign({}, u, { _k: k, el: null })); n++;
    }
    return n;
  }
  /* each pasuk with its own bracket (the owner, 14 Dec 2026: "a copy separately option where with multiple pesukim
     selected the bracket will appear before each pasuk") */
  const splitBlocks = (bl) => bl.flatMap((b) => (b.kind === "verse" && b.items && b.items.length > 1
    ? b.items.map((x) => ({ kind: "verse", s: b.s, first: { c: x.c, v: x.v }, last: { c: x.c, v: x.v }, he: [x.he], en: [x.en], items: [x] })) : [b]));
  function picksBlocks() {
    const order = Object.keys(INDEX.books), co = COMMENTARIES.map((x) => x.id);
    const whole = new Set([...picks.keys(), ...commPicks.keys()]);
    const units = [...[...picks.values()].map((p) => ({ kind: "verse", s: p.s, c: p.c, v: p.v, heSel: null, enSel: null })),
      ...[...commPicks.values()].map((p) => ({ kind: "comm", cid: p.cid, s: p.s, c: p.c, v: p.v, i: p.i, heSel: null, enSel: null })),
      ...partPicks.filter((u) => !whole.has(u._k))]
      .sort((a, b) => order.indexOf(a.s) - order.indexOf(b.s) || a.c - b.c || a.v - b.v
        || (a.kind === b.kind ? (a.kind === "comm" ? co.indexOf(a.cid) - co.indexOf(b.cid) || a.i - b.i : 0) : a.kind === "verse" ? -1 : 1));
    return buildBlocks(units);
  }
  const picksCount = () => picks.size + commPicks.size + partPicks.length;
  function copyPicks() {
    const slugs = [...new Set([...picks.values(), ...commPicks.values(), ...partPicks].map((p) => p.s))];
    const ready = () => slugs.every((x) => resolved.has(textUrl(x))) && [...commPicks.values()].every((p) => resolved.has(commUrl(p.cid, p.s)) && (!commMeta(p.cid).enDir || resolved.has(commEnUrl(p.cid, p.s))));
    if (ready()) { copyBlocks(picksBlocks()); return; }
    Promise.allSettled([...slugs.map((x) => loadText(x)), ...[...commPicks.values()].flatMap((p) => [loadComm(p.cid, p.s), commMeta(p.cid).enDir ? loadCommEn(p.cid, p.s) : null])]).then(() => copyBlocks(picksBlocks()));
  }

  let pendingCopy = null;
  /* Copy synchronously inside the tap (needed on iPhone), falling back to the async clipboard API */
  async function writeClipboard(out) {
    pendingCopy = out;
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    pendingCopy = null;
    if (ok) return true;
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({
          "text/html": new Blob([out.html], { type: "text/html" }),
          "text/plain": new Blob([out.plain], { type: "text/plain" }),
        })]);
        return true;
      }
    } catch {}
    try { await navigator.clipboard.writeText(out.plain); return true; } catch {}
    return false;
  }
  function copyReady(slug) {
    if (!resolved.has(textUrl(slug))) return false;
    return activeComms(slug).every((c) => resolved.has(commUrl(c.id, slug)) && (!c.enDir || resolved.has(commEnUrl(c.id, slug))));
  }

  async function copyBlocks(blocks) {
    if (!blocks.length) { toast("Select some text first"); return; }
    const out = formatCopy(blocks);
    const ok = await writeClipboard(out);
    toast(ok ? (PG ? `הועתק · ${out.label}` : `Copied ${out.label}`) : PG ? "ההעתקה לא הצליחה" : "Couldn't reach the clipboard — try the Copy key or menu");
  }

  function copyUnit(el) {
    if (!el) return;
    if (copyReady(el.dataset.s)) { copyBlocks(buildBlocks([unitInfo(el)])); return; }
    preloadForCopy(el.dataset.s).then(() => copyBlocks(buildBlocks([unitInfo(el)])));
  }

  async function preloadForCopy(slug) {
    const s = slug || (readerState && readerState.slug); if (!s) return;
    const jobs = [loadText(s)];
    for (const c of activeComms(s)) { jobs.push(loadComm(c.id, s)); if (c.enDir) jobs.push(loadCommEn(c.id, s)); if (c.midrash) jobs.push(fetchJSON(msecUrl(s)).catch(() => null)); }
    await Promise.allSettled(jobs);
  }

  /* selection tracking (so the Copy button works even if a tap collapses the selection) */
  let savedRange = null, clearTimer = null, copyBtnDownAt = 0;
  function selectionInContent(sel) {
    if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
    const r = sel.getRangeAt(0);
    return $$(".cu-he, .cu-en").some((p) => r.intersectsNode(p)) ? r : null;
  }
  document.addEventListener("selectionchange", () => {
    if (!copyMode) return;
    const r = selectionInContent(window.getSelection());
    if (r) { clearTimeout(clearTimer); savedRange = r.cloneRange(); updateCopyBar(); }
    else {
      clearTimeout(clearTimer);
      clearTimer = setTimeout(() => { if (Date.now() - copyBtnDownAt > 800) { savedRange = null; updateCopyBar(); } }, 350);
    }
  });
  document.addEventListener("copy", (e) => {
    if (pendingCopy) {
      e.clipboardData.setData("text/html", pendingCopy.html);
      e.clipboardData.setData("text/plain", pendingCopy.plain);
      e.preventDefault(); return;
    }
    const sel = window.getSelection();
    // the English of a meforash (the popup's, the My Translation bar's) isn't copied in pieces
    const an = sel && sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
    if (an && an.closest && an.closest(".cm-pop .cmp-en, #pgPhrase")) {
      e.preventDefault(); toast(PG ? "האנגלית מועתקת רק עם כל הדיבור המתחיל, או ביטוי מהסרגל" : "A meforash's English is copied only with the whole comment, or a phrase from the bar"); return;
    }
    const r = selectionInContent(sel); if (!r) return;   // every copy from the text gets its reference
    const blocks = buildBlocks(unitsFromRange(r));
    if (!blocks.length) { if (blocks.enRefused) { e.preventDefault(); toast(PG ? "האנגלית מועתקת רק עם כל הדיבור המתחיל" : "A meforash's English is copied only with the whole comment"); } return; }
    const out = formatCopy(blocks);
    e.clipboardData.setData("text/html", out.html);
    e.clipboardData.setData("text/plain", out.plain);
    e.preventDefault();
    toast(`Copied ${out.label}`);
  });

  function updateCopyBar() {
    const bar = $("#copybar"); if (!bar) return;
    const btn = $("#copySelBtn");
    let label = "";
    if (savedRange) { try { const bl = buildBlocks(unitsFromRange(savedRange)); if (bl.length) label = formatCopy(bl).label; } catch {} }
    const n = picksCount(), usePicks = !label && n > 0;
    if (usePicks) { try { const bl = picksBlocks(); label = bl.map((b) => blockRef(b).plain).join(" · "); } catch { label = ""; } }
    btn.disabled = !label;
    const he = !!PG;                                   // Pages is all Hebrew
    if (he) btn.innerHTML = `העתק${usePicks && n > 1 ? ` ${n}` : ""}`;
    else {
      const what = !commPicks.size ? (n > 1 ? " pesukim" : " pasuk") : !picks.size ? (n > 1 ? " comments" : " comment") : "";
      btn.innerHTML = usePicks ? (n > 1 ? `Copy ${n}<span class="cb-l">${what}</span>` : `Copy<span class="cb-l">${what}</span>`) : "Copy";
    }
    $("#copyFill").textContent = he ? "השלם" : "Fill in"; $("#copyClear").textContent = he ? "נקה" : "Clear";
    $("#copyFill").hidden = !(usePicks && picks.size > 1 && picksGaps());
    $("#copyClear").hidden = !n;
    const shb = $("#copySheet"); if (shb) { shb.disabled = !label; shb.textContent = he ? "＋ דף" : "＋ Sheet"; }
    // ＋ Add: the words selected join the copy; Separately: each pasuk with its own bracket
    const ab = $("#copyAdd"); if (ab) { ab.hidden = !savedRange; ab.textContent = he ? "＋ הוסף" : "＋ Add"; ab.title = he ? "הוסף את המילים המסומנות להעתקה" : "Add the selected words to the copy — with what you've picked"; }
    const sb = $("#copySep");
    if (sb) { let many = false; try { const bl = savedRange && !usePicks ? buildBlocks(unitsFromRange(savedRange)) : usePicks ? picksBlocks() : []; many = bl.some((b) => b.kind === "verse" && b.items && b.items.length > 1); } catch {} sb.hidden = !many; sb.textContent = he ? "כל פסוק לחוד" : "Separately"; }
    const hint = he ? "הקש על פסוק או על דיבור המתחיל לבחירה" : "Tap pesukim or comments to select them, or select text";
    const pv = $("#copyPreview"); pv.textContent = label || hint; pv.dir = label || he ? "rtl" : "ltr";
    $$("#copybar .seg button").forEach((b) => b.classList.toggle("on", b.dataset.v === settings.copyFmt));
  }

  function setCopyMode(on) {
    copyMode = on;
    document.body.classList.toggle("copy-mode", on);
    $("#copybar").hidden = !on;
    $("#copyModeBtn").classList.toggle("active", on);
    $("#copyModeBtn").setAttribute("aria-pressed", String(on));
    savedRange = null;
    if (!on) { picks.clear(); commPicks.clear(); partPicks.length = 0; paintPicks(); }
    updateCopyBar();
    if (on) { preloadForCopy(); toast(PG ? "מצב העתקה — הקש על פסוקים ודיבורי המתחיל" : "Copy mode on — tap pesukim or comments to select them"); }
  }

  /* ───────── Picker ───────── */
  function setPicker(r) {
    syncTopLists(r ? (r.view === "parsha" ? r.p.range[0] : r.slug) : null);
    const el = $("#pickerLabel");
    const html = !r ? `Choose a sefer` : r.view === "chapter" ? `<span class="he">${esc(book(r.slug).he)} ${gematria(r.c)}</span>`
      : `<span class="he">${esc(book(r.p.range[0]).he)} ${gematria(r.c || r.p.range[1])}</span>`;   // a parsha: the perek you're in (the parsha list shows the parsha)
    if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
  }
  function openPicker(slug) { openDialog("#pickerOverlay"); if (slug) showChapters(slug); else showBooks(); }
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("#pickerBody a[href^='#']"); if (!a || !splitFirst()) return;
    e.preventDefault(); closeAllDialogs(); splitOpen(a.getAttribute("href"));
  }, true);
  function showBooks() {
    $("#pickerTitle").textContent = "Choose a sefer";
    $("#pickerBack").hidden = true;
    const cur = current && (current.slug || (current.p && current.p.range[0]));
    // Torah, Nevi'im, Ketuvim side by side; the short Sefarim Chitzonim list sits under Torah (on a phone, last)
    const secHTML = (sec, order) => `<div class="pk-sec" style="order:${order}"><div class="col-head"><span class="en">${esc(sec.en)}</span><span class="he">${esc(sec.he)}</span></div>
        ${sec.groups.flatMap((g) => g.books).map((s) => `<button type="button" class="lrow ${s === cur ? "current" : ""}" data-book="${s}">
          <span class="en">${esc(book(s).en)}</span><span class="he">${esc(book(s).he)}</span></button>`).join("")}
      </div>`;
    const secs = INDEX.sections, byId = (id) => secs.find((x) => x.id === id);
    const extra = secs.filter((x) => !["torah", "neviim", "ketuvim"].includes(x.id));
    const cols = [[byId("torah"), ...extra], [byId("neviim")], [byId("ketuvim")]].map((col) => col.filter(Boolean));
    $("#pickerBody").innerHTML = `<div class="picker-sections">${cols.map((col) =>
      `<div class="pk-col">${col.map((sec) => secHTML(sec, 0)).join("")}</div>`).join("")}</div>`;
    $$("#pickerBody [data-book]").forEach((b) => b.addEventListener("click", () => showChapters(b.dataset.book)));
  }
  function showChapters(slug) {
    const b = book(slug);
    $("#pickerTitle").innerHTML = `${esc(b.en)} <span class="he">${esc(b.he)}</span>`;
    $("#pickerBack").hidden = false;
    // the perek you're in now (where you've scrolled or paged to; in a haftarah, its own perek in its sefer) — the
    // owner, 13 Dec 2026: "on the perek dropdown, highlight the current perek you are in"
    const here = HERE_POS ? [HERE_POS.at, HERE_POS].filter(Boolean).find((x) => x.s === slug && x.c) : null;
    const curC = here ? here.c : current && current.view === "chapter" && current.slug === slug ? current.c : 0;
    const ps = INDEX.parshiot.filter((p) => p.range[0] === slug);
    const showCur = () => {                     // (the highlighted perek scrolled into the list's view)
      const a = $("#pickerBody a.current"), bd = $("#pickerBody"); if (!a || !bd) return;
      const r = a.getBoundingClientRect(), rb = bd.getBoundingClientRect();
      if (r.top < rb.top + 8 || r.bottom > rb.bottom - 8) bd.scrollTop += r.top - rb.top - (rb.height - r.height) / 2;
    };
    requestAnimationFrame(showCur);
    const box = (c) => `<a href="${chapterHash(slug, c)}" class="${c === curC ? "current" : ""}" title="${esc(b.en)} ${c}"><span>${plainGem(c)}</span></a>`;
    if (!ps.length) { $("#pickerBody").innerHTML = `<div class="ch-grid">${b.verses.map((_, i) => box(i + 1)).join("")}</div>`; return; }

    // Torah: rows of perek boxes, each with a lane of brackets above showing which perakim every parsha covers.
    // A parsha that starts or ends mid-perek covers half of that box.
    const body = $("#pickerBody");
    const usable = Math.max(240, body.clientWidth - 36);
    const N = Math.max(5, Math.min(12, Math.floor(usable / 52)));
    const n = b.verses.length;
    let html = `<div class="ch-rows">`;
    for (let r0 = 1; r0 <= n; r0 += N) {
      const r1 = Math.min(n, r0 + N - 1), cols = r1 - r0 + 1;
      let brk = "";
      ps.forEach((p) => {
        const [, c1, v1, c2, v2] = p.range;
        if (c2 < r0 || c1 > r1) return;
        const contS = c1 < r0, contE = c2 > r1;
        const s = contS ? 0 : (c1 - r0) * 2 + (v1 > 1 ? 1 : 0);
        const e = contE ? cols * 2 : (c2 - r0) * 2 + (v2 < b.verses[c2 - 1] ? 1 : 2);
        const cur = current && current.p === p;
        const wide = e - s >= 3;
        brk += `<a class="brk ${p.index % 2 ? "alt" : ""} ${contS ? "cs" : ""} ${contE ? "ce" : ""} ${cur ? "current" : ""}" href="#parsha-${p.id}"
                  style="grid-column:${s + 1} / ${e + 1}" title="Parashat ${esc(p.en)} · ${c1}:${v1}–${c2}:${v2}">
                  ${wide ? `<span class="lbl he">${esc(p.he)}</span>` : ""}</a>`;
      });
      html += `<div class="ch-row">
          <div class="ch-brk" style="grid-template-columns:repeat(${N * 2}, minmax(0, 1fr))">${brk}</div>
          <div class="ch-cells" style="grid-template-columns:repeat(${N}, minmax(0, 1fr))">${Array.from({ length: cols }, (_, i) => box(r0 + i)).join("")}</div>
        </div>`;
    }
    html += `</div>`;
    body.innerHTML = html;
  }

  /* ───────── Search / jump ───────── */
  const ABBR = {
    gen: "genesis", gn: "genesis", ex: "exodus", exod: "exodus", lev: "leviticus", lv: "leviticus", num: "numbers", nm: "numbers",
    deut: "deuteronomy", dt: "deuteronomy", deu: "deuteronomy", josh: "joshua", jos: "joshua", judg: "judges", jdg: "judges",
    isa: "isaiah", is: "isaiah", jer: "jeremiah", ezek: "ezekiel", eze: "ezekiel", hos: "hosea", ob: "obadiah", obad: "obadiah",
    jon: "jonah", mic: "micah", nah: "nahum", hab: "habakkuk", zeph: "zephaniah", hag: "haggai", zech: "zechariah", zec: "zechariah",
    mal: "malachi", ps: "psalms", psa: "psalms", psalm: "psalms", tehillim: "psalms", prov: "proverbs", pr: "proverbs", mishlei: "proverbs",
    song: "song-of-songs", sos: "song-of-songs", shir: "song-of-songs", "shir-hashirim": "song-of-songs", lam: "lamentations", eicha: "lamentations", eichah: "lamentations",
    eccl: "ecclesiastes", ecc: "ecclesiastes", kohelet: "ecclesiastes", koheles: "ecclesiastes", qoh: "ecclesiastes", est: "esther", esth: "esther",
    dan: "daniel", neh: "nehemiah", bereshit: "genesis", bereishit: "genesis", shemot: "exodus", vayikra: "leviticus", bamidbar: "numbers", devarim: "deuteronomy",
    yehoshua: "joshua", shoftim: "judges", yeshayahu: "isaiah", yirmiyahu: "jeremiah", yechezkel: "ezekiel", iyov: "job", rut: "ruth",
  };
  const HE_ALIASES = { "שמואל א": "i-samuel", "שמואל ב": "ii-samuel", "מלכים א": "i-kings", "מלכים ב": "ii-kings", "דברי הימים א": "i-chronicles", "דברי הימים ב": "ii-chronicles", "תהלים": "psalms", "קהלת": "ecclesiastes", "שיר השירים": "song-of-songs",
    // (as people write them — the long and short spellings, and the usual abbreviations with a geresh)
    "ישעיה": "isaiah", "ירמיה": "jeremiah", "עבדיה": "obadiah", "צפניה": "zephaniah", "זכריה": "zechariah", "שה\"ש": "song-of-songs", "שה״ש": "song-of-songs", "דה\"י א": "i-chronicles", "דה״י א": "i-chronicles", "דה\"י ב": "ii-chronicles", "דה״י ב": "ii-chronicles",
    "שמואל-א": "i-samuel", "שמואל-ב": "ii-samuel", "מלכים-א": "i-kings", "מלכים-ב": "ii-kings", "ש\"א": "i-samuel", "ש״א": "i-samuel", "ש\"ב": "ii-samuel", "ש״ב": "ii-samuel", "מ\"א": "i-kings", "מ״א": "i-kings", "מ\"ב": "ii-kings", "מ״ב": "ii-kings",
    ...Object.fromEntries([["בר", "genesis"], ["בראש", "genesis"], ["שמ", "exodus"], ["ויק", "leviticus"], ["במ", "numbers"], ["במד", "numbers"], ["דב", "deuteronomy"], ["דבר", "deuteronomy"], ["יהו", "joshua"], ["שופ", "judges"], ["ישע", "isaiah"], ["ירמ", "jeremiah"], ["יחז", "ezekiel"], ["תה", "psalms"], ["תהל", "psalms"], ["משל", "proverbs"], ["איו", "job"], ["קה", "ecclesiastes"], ["דנ", "daniel"], ["נחמ", "nehemiah"], ["אס", "esther"]].flatMap(([a, sl]) => [[a + "'", sl], [a + "׳", sl]])) };

  const BOOK_KEYS = {};
  function bookKeys(s) {
    if (BOOK_KEYS[s]) return BOOK_KEYS[s];
    const out = [];
    for (const name of [book(s).en, book(s).enOld].filter(Boolean)) {
      const w = name.toLowerCase().replace(/[^a-z ]/g, "").split(/\s+/).filter(Boolean);
      const num = { i: "1", ii: "2" };
      const last = w[w.length - 1], first = w[0];
      if (num[last]) { const base = w.slice(0, -1).join(""); out.push(base + last, base + num[last], last + base, num[last] + base); }
      else if (num[first]) { const base = w.slice(1).join(""); out.push(first + base, num[first] + base, base + first, base + num[first]); }
      else out.push(w.join(""));
    }
    return (BOOK_KEYS[s] = out);
  }
  function normEnBook(s) {
    s = s.toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
    s = s.replace(/^(2|ii|second)\s*(?=[a-z])/, "ii ").replace(/^(?:(?:1|i|first)\s+|1)(?=[a-z])/, "i ");
    return s.replace(/ /g, "-");
  }
  function findBooks(q) {
    const out = [];
    if (/[א-ת]/.test(q)) {
      const nq = q.replace(/["״׳']/g, "").trim();
      for (const [s, b] of Object.entries(INDEX.books)) if (b.he.replace(/["״׳']/g, "").startsWith(nq) || nq.startsWith(b.he.replace(/["״׳']/g, ""))) out.push(s);
      for (const [a, s] of Object.entries(HE_ALIASES)) if (a.startsWith(nq) && !out.includes(s)) out.push(s);
      return out;
    }
    const n = normEnBook(q);
    if (ABBR[n]) out.push(ABBR[n]);
    const m = n.match(/^(i|ii)-(.*)$/);
    if (m && ABBR[m[2]] == null) for (const s of ORDER) if (s.startsWith(m[1] + "-") && s.slice(m[1].length + 1).startsWith(m[2])) out.push(s);
    for (const s of ORDER) if (s.startsWith(n) && !out.includes(s)) out.push(s);
    // the site's names (Bereshit, Shmuel I, Divrei Hayamim II) and the older English (Genesis, I Samuel)
    const k = q.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (k.length >= 3) for (const s of ORDER) if (!out.includes(s) && bookKeys(s).some((f) => f.startsWith(k))) out.push(s);
    if (!out.length && n.length >= 3) for (const s of ORDER) if (s.includes(n)) out.push(s);
    return [...new Set(out)];
  }
  function searchQuery(raw) {
    const q = raw.trim(); if (!q) return [];
    const res = [];
    const qn = q.toLowerCase().replace(/['’\s-]/g, "");
    for (const p of INDEX.parshiot) {
      const en = p.en.toLowerCase().replace(/['’\s-]/g, "");
      if ((qn.length >= 2 && en.startsWith(qn)) || (/[א-ת]/.test(q) && p.he.startsWith(q.replace(/^פרשת\s*/, ""))))
        res.push({ hash: `#parsha-${p.id}`, en: `Parashat ${p.en}`, he: `פרשת ${p.he}`, t: "Parsha" });
    }
    const m = q.match(/^(.*?)[\s,]*(\d+|[א-ת]{1,4}["״׳']?[א-ת]?)?(?:\s*[:., ]\s*(\d+|[א-ת]{1,4}["״׳']?[א-ת]?))?\s*$/);
    let bq = q, cq = null, vq = null;
    if (m && m[1] && m[2]) { bq = m[1]; cq = m[2]; vq = m[3] || null; }
    const num = (x) => (x == null ? null : /^\d+$/.test(x) ? +x : parseGematria(x));
    let books = findBooks(bq);
    let c = num(cq), v = num(vq);
    if (!books.length && cq) { books = findBooks(q); c = null; v = null; }
    for (const s of books.slice(0, 6)) {
      const b = book(s);
      if (c && c <= b.verses.length) {
        const vv = v && v <= b.verses[c - 1] ? v : null;
        res.unshift({ hash: chapterHash(s, c, vv), en: refEn(s, c, vv), he: refHe(s, c, vv), t: vv ? "Pasuk" : "Perek" });
      } else res.push({ hash: chapterHash(s, 1), en: b.en, he: b.he, t: "Sefer", book: s });
    }
    // a Hebrew name that ends in its number (שמואל א, מקבים ב, דברי הימים א) followed by a perek: that sefer first
    if (/[א-ת]/.test(q)) {
      const nq = q.replace(/["״׳']/g, "").replace(/\s+/g, " ").trim();
      for (const [s, b] of Object.entries(INDEX.books)) {
        const bh = b.he.replace(/["״׳']/g, "");
        if (!/ [אב]$/.test(bh) || !nq.startsWith(bh + " ")) continue;
        const mm = nq.slice(bh.length + 1).match(/^(\d+|[א-ת]{1,4})(?:\s*[:., ]\s*(\d+|[א-ת]{1,4}))?$/);
        if (!mm) continue;
        const cc = num(mm[1]), vv0 = num(mm[2]);
        if (!cc || cc > b.verses.length) continue;
        const vv = vv0 && vv0 <= b.verses[cc - 1] ? vv0 : null;
        const hash = chapterHash(s, cc, vv);
        for (let i = res.length - 1; i >= 0; i--) if (res[i].hash === hash) res.splice(i, 1);
        res.unshift({ hash, en: refEn(s, cc, vv), he: refHe(s, cc, vv), t: vv ? "Pasuk" : "Perek" });
      }
    }
    return res.slice(0, 10);
  }
  let searchSel = 0, searchRes = [], searchSeq = 0, searchTq = 0;
  function renderSearch() {
    const q = $("#searchInput").value;
    searchRes = searchQuery(q);
    searchSel = 0;
    $("#searchResults").innerHTML = searchRes.map((r, i) => `<a href="${r.hash}" class="${i === 0 ? "active" : ""}" ${r.book ? `data-book="${r.book}"` : ""}><span><span class="t">${r.t}</span><br>${esc(r.en)}</span><span class="he">${esc(r.he)}</span></a>`).join("");
    $$("#searchResults [data-book]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); closeAllDialogs(); openPicker(a.dataset.book); }));
    clearTimeout(searchTq); const my = ++searchSeq;
    const mq = mefQuery(q);
    if (mq) searchTq = setTimeout(() => searchMef(mq, my), 280);
    else if (q.trim().replace(/[^\p{L}]/gu, "").length >= 3) searchTq = setTimeout(() => searchWords(q, my), 280);
  }
  /* "Ramban וירא אליו", "רש״י בראשית ברא", "Sforno the light": that meforash's comments with those words — its dibbur
     hamatchil or its English (the owner, 16 Dec 2026: "search for a dibbur hamatchil of a meforash and that meforash") */
  function mefQuery(q) {
    const t = q.replace(/["״׳']/g, "").replace(/\s+/g, " ").trim(); if (!t) return null;
    let best = null;
    for (const cm of COMMENTARIES) {
      for (const nm of [cm.he, cm.en, ...(cm.midrash ? ["מדרש", "Midrash"] : [])].filter(Boolean)) {
        const n = nm.replace(/["״׳']/g, "").replace(/\s+/g, " ").trim(); if (n.length < 3) continue;
        const he = /[א-ת]/.test(n), head = he ? t.slice(0, n.length) : t.slice(0, n.length).toLowerCase(), want = he ? n : n.toLowerCase();
        const head2 = he ? t.replace(/^[ה]/, "").slice(0, n.length) : head;
        if ((head === want || head2 === want) && /^\s/.test(t.slice(n.length + (head === want ? 0 : 1)))) {
          const rest = t.slice(n.length + (head === want ? 0 : 1)).trim();
          if (rest.replace(/[^\p{L}]/gu, "").length >= 2 && (!best || n.length > best.n)) best = { cid: cm.id, rest, n: n.length };
        }
      }
    }
    return best;
  }
  async function searchMef(mq, my) {
    const box = $("#searchResults"); if (!box) return;
    const m = commMeta(mq.cid), { he, en } = findSplit(mq.rest), RX = findRes(he, en), cur = readerState && readerState.slug;
    const idx = await fetchJSON("data/search/c/index.json").catch(() => null); if (my !== searchSeq || !idx || !idx[mq.cid]) return;
    if (en && !m.enDir) return;
    const order = [...(cur && idx[mq.cid].includes(cur) ? [cur] : []), ...Object.keys(INDEX.books).filter((b) => b !== cur && idx[mq.cid].includes(b))];
    const hits = []; let n = 0;
    box.querySelectorAll(".sr-w, .sr-wh").forEach((x) => x.remove());
    box.insertAdjacentHTML("beforeend", `<div class="sr-wh sr-busy">Looking in ${esc(m.en || m.he)}…</div>`);
    for (const s of order) {
      const [H, E] = await Promise.all([he ? srchGet(`data/search/c/${mq.cid}/${s}.json`) : null, en ? srchGet(commEnUrl(mq.cid, s), true) : null]);
      if (my !== searchSeq) return;
      const chs = H || E; if (!chs) continue;
      for (let ci = 0; ci < chs.length; ci++) for (let vi = 0; vi < (chs[ci] || []).length; vi++) {
        const list = (chs[ci] || [])[vi] || [];
        for (let i = 0; i < list.length; i++) {
          const th = H ? ((H[ci] || [])[vi] || [])[i] || "" : "", te = E ? (((E[ci] || [])[vi] || [])[i] || "") : "";
          if (he && !(th.includes(he) && RX.he.test(th))) continue;
          if (en && !RX.en.test(normEn(te))) continue;
          n++; if (hits.length < 10) hits.push({ s, c: ci + 1, v: vi + 1, i, th, te, dh: he ? th.indexOf(he) < 40 : false });
        }
      }
      if (hits.length >= 10) break;
      await new Promise((r) => setTimeout(r, 0));
    }
    if (my !== searchSeq) return;
    box.querySelectorAll(".sr-w, .sr-wh").forEach((x) => x.remove());
    hits.sort((a, b) => (b.dh ? 1 : 0) - (a.dh ? 1 : 0));
    box.insertAdjacentHTML("beforeend", hits.length ? `<div class="sr-wh">${esc(m.en || "")} · <span class="he">${esc(cmHe(m, cur || hits[0].s))}</span> — ${n > hits.length ? `the first ${hits.length}` : `${n} comment${n === 1 ? "" : "s"}`} with these words</div>` +
      hits.map((h) => `<a class="sr-w sr-c" href="${chapterHash(h.s, h.c, h.v)}" data-cm="${mq.cid}:${h.s}:${h.c}:${h.v}:${h.i}"><span><span class="t">${esc(cmEn(m, h.s))} on ${esc(refEn(h.s, h.c, h.v))}</span><br><span class="sr-sn">${en ? enSnip(h.te, RX.en, 46) : ""}</span></span><span class="he"><span class="sr-ref">${esc(refHe(h.s, h.c, h.v))}</span> ${esc(h.th.slice(0, 60))}${h.th.length > 60 ? "…" : ""}</span></a>`).join("")
      : `<div class="sr-wh">No comment of ${esc(m.en || m.he)} has these words</div>`);
    if (!searchRes.length) { searchSel = 0; const f = box.querySelector("a"); if (f) f.classList.add("active"); }
  }
  // a comment found from the search box: it, in Pages
  document.addEventListener("click", (e) => {
    const a = e.target.closest("#searchResults a.sr-c"); if (!a) return;
    e.preventDefault(); e.stopPropagation();
    const [cid, s, c, v, i] = a.dataset.cm.split(":");
    closeAllDialogs();
    pendingComment = { cid, s, c: +c, v: +v, i: +i };
    if (PG && PG.slug === s) { const h = chapterHash(s, +c, +v); if (location.hash === h) route(); else location.hash = h; return; }
    if (settings.view !== "pages") { settings.view = "pages"; saveSettings(); if (readerState && readerState.slug === s) { switchPos = { s, c: +c, v: +v }; afterSettingChange("view"); return; } }
    const h = chapterHash(s, +c, +v); if (location.hash === h) route(); else location.hash = h;
  }, true);
  /* words of the pesukim, in English or Hebrew, found from the search box too (the owner, 13 Dec 2026: "searching for
     English words in pesukim doesn't work very well") — up to 8 under the references, the words next to each other
     first (the Find box, in a sefer, has all of them) */
  async function searchWords(q, my) {
    const qn = q.replace(/(^|\s)(?:[הד]['׳"]|השם)(?=\s|$)/g, "$1יהוה").replace(/אלו?ק(?=[יה])/g, "אלה");
    if (/[A-Za-z]/.test(qn) && !EN_NAMES) await enNamesReady();
    const { he, en } = findSplit(qn); if (my !== searchSeq) return;
    if ((!he || he.replace(/\s/g, "").length < 2) && (!en || en.length < 3)) return;
    const [HE, ENS] = await Promise.all([fetchJSON("data/search/he.json").catch(() => null), en ? srchEnBoth() : null]);
    if (my !== searchSeq || !HE) return;
    const RX = findRes(he, en), cur = readerState && readerState.slug;
    const books = Object.keys(INDEX.books).filter((b) => !/maccabees/.test(b) || b === cur), order = cur ? [cur, ...books.filter((b) => b !== cur)] : books;
    const two = [], one = []; let n = 0;
    for (const s of order) {
      const H = HE[s]; if (!H) continue;
      for (let ci = 0; ci < H.length; ci++) for (let vi = 0; vi < H[ci].length; vi++) {
        const th = H[ci][vi] || "";
        if (he && !(th.includes(he) && RX.he.test(th))) continue;
        let sc = 3, te = "";
        if (en) { [sc, te] = enBest(ENS(s, ci, vi), RX.en); if (!sc) continue; }
        n++; two.push([sc, { s, c: ci + 1, v: vi + 1, th, te }]);
      }
    }
    if (my !== searchSeq) return;
    const hits = two.sort((a, b) => b[0] - a[0]).slice(0, 8).map((x) => x[1]), box = $("#searchResults"); if (!box) return;
    box.querySelectorAll(".sr-w, .sr-wh").forEach((x) => x.remove());
    if (!hits.length) return;
    const html = `<div class="sr-wh">${n} ${n === 1 ? "pasuk has" : "pesukim have"} these words${cur ? ` · ${esc(INDEX.books[cur].en)} first` : ""}</div>` +
      hits.map((h) => `<a class="sr-w" href="${chapterHash(h.s, h.c, h.v)}"><span><span class="t">${esc(refEn(h.s, h.c, h.v))}</span><br><span class="sr-sn">${en ? enSnip(h.te, RX.en, 46) : ""}</span></span><span class="he"><span class="sr-ref">${esc(refHe(h.s, h.c, h.v))}</span>${he ? `<br><span class="sr-sn">${findSnip(h.th, he, 30, RX.he)}</span>` : ""}</span></a>`).join("");
    box.insertAdjacentHTML("beforeend", html);
    if (!searchRes.length) { searchSel = 0; const f = box.querySelector("a"); if (f) f.classList.add("active"); }
  }

  /* ───────── Settings dialog ───────── */
  /* ───────── Accounts: your things on all your devices ─────────
     Sign in with an email and a password (Firebase Authentication) and your favourites, bookmarks, divrei Torah, your
     own translations and linked phrases, your settings and where you were reading are kept in your account
     (Firestore: users/<uid>/tanach/<name>, each { json: "{ data, tomb, t }" }) and merged with each device's own.
     You stay signed in (the refresh token is kept in this browser). Lists are merged item by item (the newer copy
     wins; a removal is remembered as a "tombstone" so it isn't brought back); settings and the reading place go by
     whichever changed last. Nothing happens until CLOUD has a Firebase project's web config (public by design — the
     database rules let each person read and write only their own data). */
  /* the items of a store as {id → item} (pairs: one per linked phrase) */
  function itemsOf(k, v) {
    const S = SYNCED[k], out = new Map();
    if (S.list) (v || []).forEach((x) => x && out.set(S.id(x), x));
    else if (S.map) Object.entries(v || {}).forEach(([id, x]) => out.set(id, x));
    else if (S.pairs) Object.entries(v || {}).forEach(([key, ps]) => (ps || []).forEach((p) => out.set(`${key}|${p.id}`, p)));
    return out;
  }
  function fromItems(k, m) {
    const S = SYNCED[k];
    if (S.list) return [...m.values()];
    if (S.map) return Object.fromEntries(m);
    const o = {}; for (const [id, p] of m) { const key = id.slice(0, id.lastIndexOf("|")); (o[key] = o[key] || []).push(p); } return o;
  }
  const tsOf = (k, x) => (SYNCED[k].ts ? SYNCED[k].ts(x) : (x && x.t) || 0);
  function cloudNote(k, prevRaw, v) {
    if (!SYNCED[k] || cloudApplying || PANE) return;
    const m = (syncMeta[k] = syncMeta[k] || { t: 0, tomb: {} }); m.t = Date.now();
    if (!SYNCED[k].whole) {   // what was removed is remembered, so another device's copy doesn't bring it back
      let prev = null; try { prev = JSON.parse(prevRaw); } catch {}
      const now = itemsOf(k, v);
      for (const id of itemsOf(k, prev).keys()) if (!now.has(id)) m.tomb[id] = Date.now();
      for (const id of now.keys()) delete m.tomb[id];
    }
    saveMeta();
    if (acct && cloudReady() && !SYNCED[k].lazy) { clearTimeout(cloudTimer); cloudTimer = setTimeout(() => cloudSync(), 1500); }
  }
  async function fbAuth(path, body) {
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${path}?key=${CLOUD.apiKey}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || "ERROR"); return j;
  }
  async function idToken() {
    if (!acct) throw new Error("SIGNED_OUT");
    if (acct.idToken && acct.exp > Date.now() + 60000) return acct.idToken;
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${CLOUD.apiKey}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(acct.refreshToken)}` });
    const j = await r.json();
    if (!r.ok) { if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test((j.error && j.error.message) || "")) { acct = null; saveAcct(); } throw new Error((j.error && j.error.message) || "TOKEN"); }
    acct.idToken = j.id_token; acct.refreshToken = j.refresh_token; acct.exp = Date.now() + (+j.expires_in || 3600) * 1000; saveAcct();
    return acct.idToken;
  }
  const docsUrl = () => `https://firestore.googleapis.com/v1/projects/${CLOUD.projectId}/databases/(default)/documents/users/${acct.uid}/tanach`;
  async function cloudPull() {
    const r = await fetch(`${docsUrl()}?pageSize=50`, { headers: { Authorization: `Bearer ${await idToken()}` } });
    if (r.status === 404) return {};
    const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || "PULL");
    const out = {};
    for (const d of j.documents || []) { const k = d.name.split("/").pop(); try { out[k] = JSON.parse(d.fields.json.stringValue); } catch {} }
    return out;
  }
  async function cloudPush(k, payload) {
    const r = await fetch(`${docsUrl()}/${k}?updateMask.fieldPaths=json`, { method: "PATCH", headers: { Authorization: `Bearer ${await idToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { json: { stringValue: JSON.stringify(payload) } } }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error((j.error && j.error.message) || "PUSH"); }
  }
  /* bring this device and the account together: merge each store, keep the result here, send it back */
  async function cloudSync(quiet = true) {
    if (!acct || !cloudReady() || cloudBusy) return;
    cloudBusy = true; cloudState = "syncing"; paintAcct();
    try {
      const remote = await cloudPull();
      const changed = [];
      for (const k of Object.keys(SYNCED)) {
        const S = SYNCED[k], m = (syncMeta[k] = syncMeta[k] || { t: 0, tomb: {} }), rm = remote[k];
        const local = store.get(k, S.list ? [] : S.whole ? null : {});
        let merged, tomb = Object.assign({}, m.tomb);
        if (S.whole) {
          merged = rm && (rm.t || 0) > (m.t || 0) ? rm.data : local;
          if (k === "settings" && merged && local) merged = Object.assign({}, merged, { view: local.view });   // the layout stays per device
        } else {
          for (const [id, t] of Object.entries((rm && rm.tomb) || {})) tomb[id] = Math.max(tomb[id] || 0, t);
          const L = itemsOf(k, local), R = itemsOf(k, rm && rm.data), M = new Map();
          for (const [id, x] of R) M.set(id, x);
          for (const [id, x] of L) if (!M.has(id) || tsOf(k, x) >= tsOf(k, M.get(id))) M.set(id, x);
          for (const [id, x] of [...M]) if (tomb[id] != null && tomb[id] >= tsOf(k, x)) M.delete(id);
          const cut = Date.now() - 180 * 864e5;                  // tombstones older than half a year are forgotten
          for (const id of Object.keys(tomb)) if (tomb[id] < cut) delete tomb[id];
          merged = fromItems(k, M);
        }
        const t = Math.max(m.t || 0, (rm && rm.t) || 0);
        if (JSON.stringify(merged) !== JSON.stringify(local)) { cloudApplying = true; try { store.set(k, merged); } finally { cloudApplying = false; } changed.push(k); }
        m.tomb = tomb; m.t = t;
        if (!rm || JSON.stringify(rm.data) !== JSON.stringify(merged) || JSON.stringify(rm.tomb || {}) !== JSON.stringify(tomb)) await cloudPush(k, { data: merged, tomb, t: t || Date.now() });
      }
      saveMeta();
      if (acct) { acct.synced = Date.now(); saveAcct(); } cloudState = "";
      if (changed.length) cloudTookIn(changed);
      if (!quiet) toast(changed.length ? "Synced — brought in what changed on your other devices" : "Synced");
    } catch (e) {
      cloudState = "error"; if (!quiet) toast(`Couldn't sync: ${String(e.message || e).replace(/_/g, " ").toLowerCase()}`);
    } finally { cloudBusy = false; paintAcct(); }
  }
  /* what came in from the account: into the app's own lists, and onto the screen */
  function cloudTookIn(keys, quiet) {
    if (keys.includes("favourites")) favourites = store.get("favourites", []);
    if (keys.includes("bookmarks")) bookmarks = store.get("bookmarks", []);
    if (keys.includes("divrei")) { divrei = store.get("divrei", []); DT_INDEX = null; }
    if (keys.includes("sheets")) { sheets = store.get("sheets", []); for (const x of sheets) SHEETS_SEEN.add(x.id); sheetsTidied = false; }
    if (keys.includes("themes")) themes = store.get("themes", []);
    if (keys.includes("sefarim")) mySf = store.get("sefarim", []);
    if (keys.includes("mytx")) myTx = store.get("mytx", {});
    if (keys.includes("myhe")) myHe = store.get("myhe", {});
    if (keys.includes("mytl")) { myTl = store.get("mytl", {}); try { tlDedupe(); } catch {} if (TRANSLIT) TRANSLIT.mine = mineMap(); }
    if (keys.includes("pairs")) myPairs = store.get("pairs", {});
    if (keys.includes("settings")) {
      // a setting changed on another device: taken in the way the Settings panel does it, keeping your place (taking
      // them in all at once without that moved the page under you)
      const view = settings.view, before = JSON.parse(JSON.stringify(settings)), spot = captureSpot();
      Object.assign(settings, store.get("settings", {}), { view });
      const diff = Object.keys(Object.assign({}, before, settings)).filter((k) => k !== "view" && JSON.stringify(before[k]) !== JSON.stringify(settings[k]));
      applySettings();
      if (diff.length && (readerState || PG)) {
        const heavy = diff.find((k) => ["pasukEn", "nikkud", "taamim", "petuchot", "sedarim", "haftarah", "haftCustom"].includes(k));   // (the page drawn again once)
        if (heavy) afterSettingChange(heavy, spot); else diff.forEach((k) => afterSettingChange(k, spot));
        return;
      }
    }
    if (quiet) return;                                          // (taken in, nothing drawn again: from the pane beside)
    if (PG) pagerRefresh(pagerSpot());
    else if (readerState) {
      $$(".verse[data-s]").forEach((r) => syncMarks(r.dataset.s, +r.dataset.c, +r.dataset.v));
      $$(".rrow.cu").forEach((r) => { const d = r.dataset, on = isCommFav(d.cid, d.s, +d.c, +d.v, +d.i); $$(".c-fav", r).forEach((b) => b.classList.toggle("on", on)); });
    } else if (!$("#app .dv-edit") && !$("#app .sheet-edit")) route();             // (never while writing a dvar Torah or a sheet)
  }
  const FB_ERR = { EMAIL_EXISTS: "There's already an account with this email — sign in instead.", EMAIL_NOT_FOUND: "No account with this email.", INVALID_PASSWORD: "That password isn't right.",
    INVALID_LOGIN_CREDENTIALS: "The email or the password isn't right.", INVALID_EMAIL: "That isn't an email address.", MISSING_PASSWORD: "Type a password.", TOO_MANY_ATTEMPTS_TRY_LATER: "Too many tries — wait a little and try again.",
    USER_DISABLED: "This account is switched off." };
  const fbErr = (e) => { const m = String(e.message || e); return FB_ERR[m.split(" ")[0].replace(/:$/, "")] || (/WEAK_PASSWORD/.test(m) ? "The password needs at least 6 characters." : m.replace(/_/g, " ").toLowerCase()); };
  async function cloudSignIn(email, password, create) {
    const j = await fbAuth(create ? "signUp" : "signInWithPassword", { email, password, returnSecureToken: true });
    acct = { email: j.email, uid: j.localId, idToken: j.idToken, refreshToken: j.refreshToken, exp: Date.now() + (+j.expiresIn || 3600) * 1000 }; saveAcct();
    await cloudSync(false);
  }
  function cloudSignOut() { acct = null; saveAcct(); paintAcct(); toast("Signed out — what's on this device stays here"); }
  function acctHTML() {
    if (!cloudReady()) return `<p class="set-note">Accounts aren't switched on for this site yet.</p>`;
    if (acct) return `<div class="acct-in"><div><b>${esc(acct.email)}</b><div class="set-note acct-st">${cloudState === "syncing" ? "Syncing…" : cloudState === "error" ? "Couldn't sync — will try again" : acct.synced ? `Synced ${new Date(acct.synced).toLocaleString()}` : ""}</div></div>
        <div class="acct-btns"><button type="button" class="acct-sync">Sync now</button><button type="button" class="acct-pwchange">Change password</button><button type="button" class="acct-out">Sign out</button></div>
        <p class="set-note acct-msg"></p></div>`;
    return `<form class="acct-form" autocomplete="on">
        <input type="email" name="email" class="acct-email" placeholder="Email" autocomplete="username" required>
        <input type="password" name="password" class="acct-pw" placeholder="Password (6+ characters)" autocomplete="current-password" required minlength="6">
        <div class="acct-btns"><button type="submit" class="acct-signin">Sign in</button><button type="button" class="acct-create">Create account</button><button type="button" class="acct-forgot">Forgot password?</button></div>
        <p class="set-note acct-msg">Keep your favourites, bookmarks, divrei Torah, your translations and settings on all your devices.</p></form>`;
  }
  function paintAcct() {
    const b = $("#acctBox"); if (b) { b.innerHTML = acctHTML(); wireAcct(b); }
    const k = $("#acctKept"); if (k) k.innerHTML = acctKeptHTML();
    markAcctLink();
  }
  function markAcctLink() {
    const l = $("#acctLink"); if (!l) return;
    l.classList.toggle("in", !!acct); l.title = acct ? `Account · ${acct.email}` : "Account"; l.setAttribute("aria-label", l.title);
  }
  /* what an account keeps, with how many of each are on this device */
  function acctKeptHTML() {
    const nPairs = Object.values(myPairs || {}).reduce((t, l) => t + (Array.isArray(l) ? l.length : 0), 0);
    const rows = [[iconStar, "Favourites", "מועדפים", favourites.length, "#favourites"], [iconBookmark, "Bookmarks", "סימניות", bookmarks.length, "#"],
      [iconScrollDoc, "Divrei Torah", "דברי תורה", divrei.length, "#divrei-torah"], [iconScrollDoc, "Sheets", "דפי מקורות", sheets.length, "#sheets"], [iconScrollDoc, "Themes for divrei Torah", "נושאים", themes.length, "#divrei-torah"], [iconPen, "Your translations", "התרגומים שלי", Object.keys(myTx || {}).length, ""],
      [iconLinkP, "Linked phrases", "ביטויים מקושרים", nPairs, ""], [iconPen, "Your Hebrew layouts", "עיצוב העברית", Object.keys(myHe || {}).length, ""], [iconBook, "My dictionary", "המילון שלי", Object.keys(myTl || {}).length, "#dictionary"], [iconSliders, "Settings", "הגדרות", "", ""]];
    return `<ul class="acct-kept">${rows.map(([ic, en, he, n, href]) => `<li>${href ? `<a href="${href}">` : "<span>"}${ic}<span class="en">${en}</span><span class="he">${he}</span>${n !== "" ? `<small>${n}</small>` : ""}${href ? "</a>" : "</span>"}</li>`).join("")}</ul>`;
  }
  /* ── My dictionary (the owner, 13 Dec 2026: "This dictionary should be visible from a button my dictionary on
     profile page, it should include the automatic dictionary which should be made editable"): the words you write in
     English letters and the Hebrew they're written in (myTl, synced) — add, change, delete; and the automatic
     dictionary (the hand-made list of names and terms, the names of Tanach in every spelling, and the spellings made
     from the vowelled Tanach) to search, where a word's Hebrew can be changed (it becomes yours) or a word kept in
     English letters (off: never changed). The same in the editor's sheet (📖 Dictionary). ── */
  function renderDictPage() {
    leavePages(); setPicker(null);
    document.title = "My dictionary — Tanach Reader";
    $("#app").innerHTML = `<div class="saved-page dict-page">
        <div class="dvar-top"><a href="#account" class="dvar-back">← Account</a></div>
        <h1 class="dict-h1">My dictionary <span class="he">המילון שלי</span></h1>
        <p class="dict-intro">The Hebrew for words you write in English letters. When you write a dvar Torah, your words become Hebrew by themselves as you type or paste them, and <b>א Transliterations → Hebrew</b> uses them before anything else.</p>
        <div id="dictBox"></div></div>`;
    wireDict($("#dictBox"));
  }
  const DICT_KIND = { n: "name", t: "term", nm: "name in Tanach", ex: "English name", g: "from Tanach", lt: "letter" };
  // the automatic dictionary's entries for a search (English letters or Hebrew), or the hand-made list A–Z
  function dictAuto(T, q, lim) {
    const out = [], seen = new Set(), cap = (w) => w.replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
    const add = (lat, he, kind, alts) => { const key = tlKey(lat); if (!key || seen.has(key)) return false; seen.add(key); out.push({ lat, he, kind, key, alts: alts || [] }); return out.length >= lim; };
    const rows = (T.rows || []).slice().sort((a, b) => a[0].localeCompare(b[0]));
    q = (q || "").trim();
    if (!q) { for (const [lat, he, k] of rows) if (add(lat, he, k)) break; return { list: out, more: rows.length > out.length }; }
    const gen = T.gen || {}, nm = gen["~nm"] || {}, ex = gen["~ex"] || {};
    if (HE_CHAR.test(q)) {
      const hq = q.replace(/[֑-ׇ]/g, "");
      const exact = (he) => he === hq, part = (he) => he.includes(hq);
      for (const test of [exact, part]) {
        for (const [lat, he, k] of rows) if (test(he) && add(lat, he, k)) return { list: out, more: true };
        for (const [he, lats] of Object.entries(nm)) if (test(he) && add(cap(lats.split("|")[0]), he, "nm")) return { list: out, more: true };
        for (const [he, lats] of Object.entries(ex)) if (test(he) && add(cap(lats.split("|")[0]), he, "ex")) return { list: out, more: true };
        for (const [k, v] of Object.entries(gen)) { if (k[0] === "~" || !v.includes(hq)) continue; const hs = v.replace(/^[*!]/, "").split("|"); if (hs.some(test) && add(k, hs.find(test), "g", hs.filter((h) => !test(h)))) return { list: out, more: true }; }
      }
      return { list: out, more: false };
    }
    const lq = q.toLowerCase().replace(/['’`ʼ]/g, ""), nq = tlKey(q);
    if (!nq) return { list: out, more: false };
    const eq = (k) => k === nq, pre = (k) => k.startsWith(nq);
    for (const test of [eq, pre]) {
      for (const [lat, he, k] of rows) { const rk = tlKey(lat); if ((test(rk) || (test === pre && lat.toLowerCase().replace(/['’`ʼ]/g, "").includes(lq))) && add(lat, he, k)) return { list: out, more: true }; }
      for (const [he, lats] of Object.entries(nm)) for (const l of lats.split("|")) if (test(l) && add(cap(l), he, "nm")) return { list: out, more: true };
      for (const [he, lats] of Object.entries(ex)) for (const l of lats.split("|")) if (test(tlKey(l)) && add(cap(l), he, "ex")) return { list: out, more: true };
      for (const [k, v] of Object.entries(gen)) { if (k[0] === "~" || !test(k)) continue; const hs = v.replace(/^[*!]/, "").split("|"); if (add(k, hs[0], "g", hs.slice(1))) return { list: out, more: true }; }
      for (const [k, he] of Object.entries(gen["~lt"] || {})) if (test(tlNorm(k)) && add(cap(k), he, "lt")) return { list: out, more: true };
    }
    return { list: out, more: false };
  }
  function wireDict(root, opt = {}) {
    let T = TRANSLIT, q = "", lim = 60, tq = 0, editing = null;
    root.innerHTML = `<div class="dict${opt.sheet ? " dict-sheet" : ""}">
        <input type="search" class="dict-q" placeholder="Search — English letters or Hebrew  חיפוש" aria-label="Search the dictionary" autocomplete="off" autocapitalize="off" spellcheck="false">
        <p class="dv-note dict-how">Your words are used when you tap <b>Transliterations</b> (${esc(keyLabel(scKey("tlit")))}) in a dvar Torah: every one of them there is offered at once, to change together. Nothing turns into Hebrew by itself as you write.</p>
        <section class="dict-sec"><h2 class="dict-h">My words <span class="he">המילים שלי</span> <small class="dict-n"></small></h2>
          <div class="dict-add"><input type="text" class="dict-lat" dir="ltr" placeholder="In English letters — Shabbos" aria-label="The word in English letters" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="next"><span class="dict-ar" aria-hidden="true">→</span><input type="text" class="dict-he" dir="rtl" lang="he" placeholder="בעברית — שבת" aria-label="Its Hebrew" autocomplete="off" spellcheck="false" enterkeyhint="done"><button type="button" class="dict-addb">Add</button></div>
          <div class="dict-mine"></div></section>
        <section class="dict-sec"><h2 class="dict-h">The automatic dictionary <span class="he">המילון האוטומטי</span></h2>
          <p class="dv-note">Names and terms written by hand, every name in Tanach in its spellings, and the words of Tanach as they're spelt in English letters. Change a word's Hebrew (it becomes yours), or keep a word in English letters — it's never changed.</p>
          <div class="dict-alist"><p class="dv-note">Loading…</p></div></section>
      </div>`;
    const $r = (sel) => root.querySelector(sel);
    const mineList = () => Object.entries(myTl || {}).filter(([k, x]) => x && k && (x.he || x.off)).sort((a, b) => a[1].lat.localeCompare(b[1].lat));
    const matchQ = (lat, he) => { if (!q) return true; if (HE_CHAR.test(q)) return (he || "").includes(q); const l = q.toLowerCase(); return lat.toLowerCase().includes(l) || tlKey(lat).startsWith(tlKey(q) || "\u0000"); };
    const rowHTML = (key, lat, he, extra, btns, alts, where) => editing === where + key
      ? `<div class="dict-row dict-ed" data-key="${esc(key)}" data-lat="${esc(lat)}"><input type="text" class="dict-edlat" dir="ltr" value="${esc(lat)}" aria-label="In English letters" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="next"><span class="dict-ar">→</span><input type="text" class="dict-edin" dir="rtl" lang="he" value="${esc(he || "")}" placeholder="עברית" aria-label="The Hebrew for ${esc(lat)}" autocomplete="off" spellcheck="false" enterkeyhint="done"><button type="button" class="dict-save">Save</button><button type="button" class="dict-cancel">Cancel</button></div>`
      : `<div class="dict-row" data-key="${esc(key)}" data-lat="${esc(lat)}" data-he="${esc(he || "")}"><span class="dict-lat-t" dir="ltr">${esc(lat)}</span><span class="dict-ar">→</span><span class="dict-he-t" dir="rtl" lang="he">${he ? esc(he) : `<i class="dict-keep">kept in English</i>`}${alts && alts.length ? `<small class="dict-alts"> · ${alts.slice(0, 3).map(esc).join(" · ")}</small>` : ""}</span>${extra}<span class="dict-btns">${btns}</span></div>`;
    const drawMine = () => {
      const all = mineList(), rows = all.filter(([k, x]) => matchQ(x.lat, x.he));
      $r(".dict-n").textContent = all.length ? String(all.length) : "";
      $r(".dict-mine").innerHTML = rows.length ? rows.map(([k, x]) => rowHTML(k, x.lat, x.off ? "" : x.he, x.cap ? `<span class="dv-tag">with a capital</span>` : "", `${`<button type="button" class="dict-edit" aria-label="Change the Hebrew for ${esc(x.lat)}">✎</button>`}<button type="button" class="dict-del" aria-label="Delete ${esc(x.lat)}" title="${x.off ? "Let the automatic dictionary change it again" : "Delete"}">✕</button>`, null, "m")).join("")
        : `<p class="dv-note">${all.length ? "None of yours match." : "None yet — add one above, or use ⇄ Replace or ✎ in a dvar Torah."}</p>`;
    };
    const drawAuto = () => {
      const box = $r(".dict-alist"); if (!box) return;
      if (!T) { box.innerHTML = `<p class="dv-note">Loading…</p>`; return; }
      const { list, more } = dictAuto(T, q, lim);
      box.innerHTML = (list.length ? list.map((x) => {
        const mine = (myTl || {})[x.key];
        const tag = `<span class="dv-tag">${esc(DICT_KIND[x.kind] || "")}</span>${mine ? ` <span class="dv-tag dict-yours">${mine.off ? "kept in English" : `yours: ${esc(mine.he)}`}</span>` : ""}`;
        return rowHTML(x.key, x.lat, x.he, tag, mine ? `<button type="button" class="dict-edit" aria-label="Change ${esc(x.lat)}">✎</button><button type="button" class="dict-undo" title="Back to the automatic Hebrew">Undo</button>` : `<button type="button" class="dict-edit" aria-label="Change the Hebrew for ${esc(x.lat)}">✎</button><button type="button" class="dict-off" title="Keep it in English letters — never change it">Keep in English</button>`, x.alts, "a");
      }).join("") : `<p class="dv-note">${q ? "Nothing in the automatic dictionary matches." : ""}</p>`) + (more ? `<button type="button" class="dict-more">Show more</button>` : "");
    };
    const drawAll = () => { drawMine(); drawAuto(); };
    drawAll();
    if (!T) loadTranslit().then((t) => { T = t; if (root.isConnected) drawAuto(); }).catch(() => { const b = $r(".dict-alist"); if (b) b.innerHTML = `<p class="dv-note">The automatic dictionary couldn't be loaded — check the connection.</p>`; });
    const put = (key, x) => { if (x) myTl[key] = Object.assign({ t: Date.now() }, x); else delete myTl[key]; saveMyTl(); };
    const addOne = () => {
      const lat = $r(".dict-lat").value.replace(/\s+/g, " ").trim(), he = $r(".dict-he").value.replace(/\s+/g, " ").trim(), key = tlKey(lat);
      if (!key) { toast("Type the word in English letters"); $r(".dict-lat").focus(); return; }
      if (!HE_CHAR.test(he)) { toast("Type its Hebrew"); $r(".dict-he").focus(); return; }
      const had = myTl[key];
      if (had && had.he === he) { toast(`“${had.lat}” → ${he} is in your dictionary already`); $r(".dict-lat").value = $r(".dict-he").value = ""; $r(".dict-lat").focus(); return; }
      put(key, { lat, he, cap: T ? capOnly(lat, T) : false });
      $r(".dict-lat").value = $r(".dict-he").value = ""; $r(".dict-lat").focus();
      toast(had ? `“${lat}” is now ${he} (it was ${had.he || "kept in English"})` : `“${lat}” → ${he}`); drawAll();
    };
    root.addEventListener("click", (e) => {
      const row = e.target.closest(".dict-row"), key = row && row.dataset.key;
      if (e.target.closest(".dict-addb")) { addOne(); return; }
      if (e.target.closest(".dict-more")) { lim += 100; drawAuto(); return; }
      if (!row) return;
      if (e.target.closest(".dict-edit")) { editing = (row.closest(".dict-mine") ? "m" : "a") + key; drawAll(); const i = root.querySelector(".dict-ed .dict-edin"); if (i) { i.focus(); i.select(); } return; }
      if (e.target.closest(".dict-cancel")) { editing = null; drawAll(); return; }
      /* (the owner, 20 Dec 2026: "there should be the ability to edit all replacements in the dictionary page and the
         replace bar"): a word's English letters and its Hebrew, either or both — yours, kept in English, or the
         automatic dictionary's (which becomes yours) */
      if (e.target.closest(".dict-save")) {
        const he = row.querySelector(".dict-edin").value.replace(/\s+/g, " ").trim();
        const latIn = row.querySelector(".dict-edlat"), was = (myTl[key] && myTl[key].lat) || row.dataset.lat;
        const lat = latIn ? latIn.value.replace(/\s+/g, " ").trim() : was, k2 = tlKey(lat);
        if (!k2) { toast("Type the word in English letters"); return; }
        if (!HE_CHAR.test(he)) { toast("Type its Hebrew"); return; }
        const mineRow = !!row.closest(".dict-mine");
        if (k2 !== key && mineRow) delete myTl[key];                    // (a new spelling of a word of yours: in its place)
        const merged = k2 !== key && myTl[k2];
        put(k2, { lat, he, cap: (T ? capOnly(lat, T) : false) || (k2 === key && myTl[key] && myTl[key].cap) });
        editing = null; drawAll(); toast(merged ? `Saved — in place of “${merged.lat}” → ${merged.he || "English"}` : "Saved"); return;
      }
      if (e.target.closest(".dict-del")) { const x = myTl[key]; put(key, null); drawAll(); toast(x && x.off ? "The automatic dictionary will change it again" : "Deleted"); return; }
      if (e.target.closest(".dict-undo")) { put(key, null); drawAll(); toast("Back to the automatic Hebrew"); return; }
      if (e.target.closest(".dict-off")) { put(key, { lat: row.dataset.lat, he: "", off: 1 }); drawAll(); toast(`“${row.dataset.lat}” stays in English letters`); }
    });
    root.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      if (e.target.matches(".dict-lat")) { e.preventDefault(); $r(".dict-he").focus(); }
      else if (e.target.matches(".dict-he")) { e.preventDefault(); addOne(); }
      else if (e.target.matches(".dict-edlat")) { e.preventDefault(); const h = e.target.closest(".dict-row").querySelector(".dict-edin"); if (h) { h.focus(); h.select(); } }
      else if (e.target.matches(".dict-edin")) { e.preventDefault(); const b = e.target.closest(".dict-row").querySelector(".dict-save"); if (b) b.click(); }
      else if (e.target.matches(".dict-q")) e.preventDefault();
    });
    root.addEventListener("input", (e) => { if (e.target.matches(".dict-q")) { clearTimeout(tq); tq = setTimeout(() => { q = e.target.value.trim(); lim = 60; editing = null; drawAll(); }, 200); } });
    root.addEventListener("change", (e) => { if (e.target.matches(".dict-auto")) { settings.tlAuto = e.target.checked; saveSettings(); toast(e.target.checked ? "Your words become Hebrew as you write" : "Your words stay as you write them — use א Transliterations → Hebrew"); } });
  }
  /* #account — signing in and out, kept apart from Settings; the profile icon on the top bar opens it */
  /* the Account page's way back (the owner, 13 Dec 2026: "add back button when going onto profile page"): to the page it
     was opened from — the exact place when the top bar's back step has it, else that page — or Home */
  let ACCT_FROM = "";
  window.addEventListener("hashchange", (e) => {
    let o = ""; try { o = new URL(e.oldURL).hash; } catch {}
    if (/^#(account|dictionary)$/.test(location.hash) && !/^#(account|dictionary)$/.test(o)) ACCT_FROM = o || "#";
  });
  function acctBack() {
    const t = backTop();
    if (t && t.hash === ACCT_FROM) { goBack(); return; }
    location.hash = ACCT_FROM && ACCT_FROM !== "#account" ? ACCT_FROM : "#";
  }
  function renderAccountPage() {
    leavePages(); setPicker(null);
    document.title = "Account — Tanach Reader";
    $("#app").innerHTML = `<div class="home acct-page">
        <div class="dvar-top acct-top"><button type="button" class="dvar-back acct-back">← Back</button></div>
        <section class="hero off-hero"><h1 class="off-h1">חשבון</h1><p class="sub">Account</p>
          <p class="intro">Sign in with your email and a password to keep what you save the same on all your devices.</p></section>
        <section class="section"><div class="acct-card" id="acctBox">${acctHTML()}</div>
          <a class="acct-dict" href="#dictionary">${iconBook}<span><b>My dictionary</b> <span class="he">המילון שלי</span><small>Words you write in English letters and their Hebrew — yours, and the automatic dictionary</small></span><span class="acct-go" aria-hidden="true">›</span></a></section>
        <section class="section"><label class="acct-name"><b>Your name <span class="he">השם שלך</span></b><input type="text" class="acct-myname" value="${esc(myName())}" placeholder="Your name" autocomplete="name" dir="auto"><small>Divrei Torah by “You” carry it in what you export — Word, PDF, a copy for Docs…</small></label></section>
        <section class="section"><div class="section-head"><h2>Kept in your account</h2><span class="he">נשמר בחשבון</span></div>
          <div id="acctKept">${acctKeptHTML()}</div>
          <p class="set-note acct-foot">Each device keeps its own copy too, so everything works offline; when you're signed in, changes go both ways the next time the device is online. Signing out leaves what's on this device here.</p></section>
      </div>`;
    wireAcct($("#acctBox"));
    $(".acct-myname").addEventListener("change", (e) => { settings.myName = e.target.value.replace(/\s+/g, " ").trim(); saveSettings(); toast(settings.myName ? "Your name is kept" : "No name: “You” is left out of what you export"); });
    $(".acct-back").addEventListener("click", acctBack);
    window.scrollTo(0, 0);
  }
  function wireAcct(b) {
    const msg = (t) => { const m = $(".acct-msg", b); if (m) m.textContent = t; };
    const go = async (create) => {
      const email = $(".acct-email", b).value.trim(), pw = $(".acct-pw", b).value;
      if (!email || !pw) { msg("Type your email and a password."); return; }
      msg(create ? "Creating your account…" : "Signing in…");
      try { await cloudSignIn(email, pw, create); toast(create ? "Your account is ready" : "Signed in"); } catch (e) { msg(fbErr(e)); }
    };
    const f = $(".acct-form", b);
    if (f) {
      f.addEventListener("submit", (e) => { e.preventDefault(); go(false); });
      $(".acct-create", b).addEventListener("click", () => go(true));
      $(".acct-forgot", b).addEventListener("click", async () => {
        const email = $(".acct-email", b).value.trim(); if (!email) { msg("Type your email first."); return; }
        try { await fbAuth("sendOobCode", { requestType: "PASSWORD_RESET", email }); msg("A link to set a new password is on its way to your email."); } catch (e) { msg(fbErr(e)); }
      });
    }
    const sy = $(".acct-sync", b); if (sy) sy.addEventListener("click", () => cloudSync(false));
    const so = $(".acct-out", b); if (so) so.addEventListener("click", cloudSignOut);
    const pc = $(".acct-pwchange", b);
    if (pc) pc.addEventListener("click", async () => {
      try { await fbAuth("sendOobCode", { requestType: "PASSWORD_RESET", email: acct.email }); msg(`A link to set a new password is on its way to ${acct.email}.`); } catch (e) { msg(fbErr(e)); }
    });
  }
  // keep in step: when the app opens, when you come back to it, and every few minutes while it's open
  if (acct) setTimeout(() => cloudSync(), 1200);
  // the Verb Atlas and the Zmanim site, on the same web address, share this sign-in: follow a sign-in or sign-out made there
  function acctFromStorage() {
    if (PANE) return;
    let a = null; try { a = JSON.parse(localStorage.getItem("tanach:acct") || "null"); } catch {}
    if (((a && a.uid) || null) === ((acct && acct.uid) || null)) { if (a) acct = a; return; }   // the same person: take the newest tokens
    acct = a; cloudState = ""; paintAcct();
    if (acct) cloudSync();
  }
  window.addEventListener("storage", (e) => { if (e.key === "tanach:acct" || e.key === null) acctFromStorage(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { acctFromStorage(); if (acct) cloudSync(); } });
  setInterval(() => { if (acct && document.visibilityState === "visible") cloudSync(); }, 4 * 60 * 1000);

  function renderSettings() {
    const body = $("#settingsBody"), keepTop = body.scrollTop;
    requestAnimationFrame(() => { body.scrollTop = keepTop; });
    renderSettingsBody();
    body.scrollTop = keepTop;
  }
  const modeBoxOpen = { pages: null, scroll: null };   // opened / closed by the reader while the app is open
  function renderSettingsBody() {
    const seg = (key, opts) => `<div class="seg" data-key="${key}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${settings[key] === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
    const tog = (key, label) => `<label class="toggle"><span>${label}</span><input type="checkbox" data-key="${key}" ${settings[key] ? "checked" : ""}></label>`;
    const scroll = settings.view !== "pages";
    const sec = (en, he, body, id) => `<section class="set-sec"${id ? ` data-sec="${id}"` : ""}><h3><span class="en">${en}</span><span class="he">${he}</span></h3>${body}</section>`;
    // a box of settings for each layout: the one you're in is open, the other can be opened to set it up too
    const box = (mode, en, he, body) => {
      const open = modeBoxOpen[mode] != null ? modeBoxOpen[mode] : (mode === "pages") !== scroll;
      const here = (mode === "pages") !== scroll;
      return `<details class="mode-box" data-mode="${mode}" data-sec="${mode}"${open ? " open" : ""}>
        <summary><span class="mb-title"><span class="en">${en}</span>${here ? `<span class="mb-here">in use</span>` : ""}</span><span class="he">${he}</span></summary>
        <div class="mb-body">${body}</div></details>`;
    };
    const order = pgOrdered();
    const pagesBox = box("pages", "Pages mode", "מצב עמודים", `
      <section class="set-sec mb-wide"><h3><span class="en">Meforshim · show and order</span><span class="he">מפרשים</span></h3>
        <div class="pg-list">${order.map((c, i) => `
          <div class="pg-row" data-id="${c.id}">
            <span class="pg-ord">
              <button type="button" class="ord-btn" data-move="-1" aria-label="Move ${c.en} up" ${i === 0 ? "disabled" : ""}><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M2 6.4l3-3 3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
              <button type="button" class="ord-btn" data-move="1" aria-label="Move ${c.en} down" ${i === order.length - 1 ? "disabled" : ""}><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M2 3.6l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            </span>
            ${tog("pg_" + c.id, `<span class="tg2"><span class="he">${c.he}</span><small>${c.en}${c.note ? ` · ${c.note} only` : ""}</small></span>`)}
          </div>`).join("")}</div>
        <p class="set-note">Shown on each page in this order, top to bottom (right to left across the columns).</p></section>
      <section class="set-sec"><h3><span class="en">Quotations</span><span class="he">פסוקים מובאים</span></h3>
        ${tog("redQuotes", "Pesukim quoted in the meforshim in red")}</section>
      <section class="set-sec"><h3><span class="en">My Translation</span><span class="he">התרגום שלי</span></h3>
        ${tog("myPhrases", "My Translation")}
        <p class="set-note">Like the Gemara on Mercava: tap the body of a comment for its English in a strip under the page, and go on with ‹ › (or the ← → keys). Phrases you've linked are pieces of their own; what's between them is one piece, and a comment with none is one piece. The red dibbur hamatchil always opens the full window, where you link phrases.</p></section>
      <section class="set-sec"><h3><span class="en">Letters</span><span class="he">כתב</span></h3>${tog("rashiScript", "Rashi script for the meforshim")}</section>`);
    const scrollBox = box("scroll", "Scroll mode", "מצב גלילה", `
      <section class="set-sec mb-wide"><h3><span class="en">Text layout</span><span class="he">פריסה</span></h3>
        ${seg("mode", [["side", "Side by side"], ["stack", "Stacked"], ["he", "עברית"], ["en", "English"]])}</section>
      <section class="set-sec"><h3><span class="en">Text</span><span class="he">טקסט</span></h3>
        ${tog("notes", "English footnotes")}
        ${tog("petuchot", "Parsha breaks (פ / ס)")}</section>
      <section class="set-sec"><h3><span class="en">Rashi</span><span class="he">רש״י</span></h3>
        ${tog("rashiOpen", "Always open")}
        ${tog("rashiEn", "English")}
        ${tog("rashiLines", "Line by line")}
        ${tog("rashiScript", "Rashi script")}</section>
      <section class="set-sec"><h3><span class="en">Meforshim</span><span class="he">מפרשים</span></h3>
        ${tog("mfStrip", "Under each pasuk, the meforshim on it and how many dibburei hamatchil")}
        <p class="set-note">The meforshim switched on in Pages mode. Tap one to open the pasuk in Pages at it.</p></section>`);
    $("#settingsBody").innerHTML = `
      ${sec("Display", "תצוגה", `<div class="disp-row">
        ${seg("theme", [["paper", "Parchment"], ["white", "White"], ["dark", "Night"]])}
        <div class="chk-row" role="group" aria-label="Lists in the top bar"><span class="chk-lbl">Top-bar lists</span>${[["listPasuk", "Pasuk"], ["listParsha", "Parsha"], ["listSeder", "Sedarim"]].map(([k, l]) =>
          `<label class="chk"><input type="checkbox" data-key="${k}" ${settings[k] ? "checked" : ""}><span>${l}</span></label>`).join("")}</div></div>`)}
      ${scroll ? scrollBox + pagesBox : pagesBox + scrollBox}
      ${sec("Translation", "תרגום", `
        ${seg("pasukEn", [["metsudah", "Metsudah"], ["jps", "JPS 1917"]])}
        <p class="set-note">The English of the pesukim. Metsudah — the translation the Rashi English comes from — is there for the Torah, Shoftim, Shmuel, Melachim and the five Megillot; the other sefarim are in JPS either way.</p>`)}
      ${sec("Text", "טקסט", `
        ${tog("nikkud", "Nikkud")}
        ${tog("taamim", "Ta'amim")}
        ${tog("sedarim", "Sedarim")}`)}
      ${sec("Torah reading", "קריאת התורה", `
        ${tog("maftir", "Maftir")}
        ${tog("weekday", "Weekday reading (Mon/Thu)")}
        ${tog("haftarah", "Haftarah")}
        ${settings.haftarah ? seg("haftCustom", [["a", "Ashkenazi"], ["s", "Sephardi"]]) : ""}`)}
      ${sec("Copying", "העתקה", seg("copyFmt", [["both", "Hebrew + English"], ["he", "Hebrew only"]]))}
      ${sec("Links in divrei Torah and sheets", "קישורים", `<p class="set-note">A pasuk or meforash linked in a dvar Torah or a sheet opens in a popup; from there it opens —</p>${seg("linkOpen", [["split", "Beside, first"], ["full", "Full screen"]])}`)}
      ${sec("Offline", "ללא חיבור", `<a class="set-link" href="#offline">Download sefarim for offline reading →</a>`)}`;
    // remember only what the reader opens or closes (drawing the panel also fires "toggle")
    $$("#settingsBody details.mode-box > summary").forEach((sm) => sm.addEventListener("click", () => { const d = sm.parentElement; modeBoxOpen[d.dataset.mode] = !d.open; }));
    $$("#settingsBody .ord-btn").forEach((btn) => btn.addEventListener("click", () => {
      const ids = pgOrdered().map((c) => c.id), id = btn.closest(".pg-row").dataset.id;
      const i = ids.indexOf(id), j = i + +btn.dataset.move;
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      const spot = captureSpot();
      // the row moves in place (the panel isn't drawn again, so nothing in it flickers)
      const row = btn.closest(".pg-row"), list = row.parentElement, other = list.querySelector(`.pg-row[data-id="${ids[i]}"]`);
      if (j < i) list.insertBefore(row, other); else list.insertBefore(other, row);
      const rows = [...list.children];
      rows.forEach((r, k) => { r.querySelector('[data-move="-1"]').disabled = k === 0; r.querySelector('[data-move="1"]').disabled = k === rows.length - 1; });
      settings.pg_order = ids; saveSettings(); afterSettingChange("pg_order", spot);
      if (btn.disabled) { const alt = row.querySelector(`.ord-btn[data-move="${-btn.dataset.move}"]`); if (alt) alt.focus({ preventScroll: true }); }
    }));
    $$("#settingsBody .seg").forEach((s) => s.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || settings[s.dataset.key] === b.dataset.v) return;
      const spot = captureSpot(), key = s.dataset.key;
      $$("button", s).forEach((x) => x.classList.toggle("on", x === b));       // in place: the panel isn't drawn again
      settings[key] = b.dataset.v; saveSettings();
      if (key === "view") renderSettings();                                 // the layout boxes change places
      afterSettingChange(key, spot);
    }));
    $$("#settingsBody input[type=checkbox]").forEach((i) => i.addEventListener("change", () => {
      const spot = captureSpot();
      $$(`#settingsBody input[data-key="${i.dataset.key}"]`).forEach((x) => { x.checked = i.checked; });   // Rashi script is in both boxes
      settings[i.dataset.key] = i.checked; saveSettings(); afterSettingChange(i.dataset.key, spot);
      if (i.dataset.key === "haftarah") renderSettings();
    }));
  }
  /* Scroll ⇄ Pages (see morphLayout for how the change is shown) */
  let quietShow = false, layoutSwitch = null;   // the running Scroll ⇄ Pages switch (a promise)
  /* the pasuk a switch from Scroll opens on */
  function switchTarget() {
    let pos = readerState.lastPos || { s: readerState.slug, c: current.c || 1, v: 1 };
    // a pasuk you've just picked (highlighted) and can see wins over the one at the top of the screen
    const sel = readerState.sel, selRow = sel && !PG && $(`#v-${sel.s}-${sel.c}-${sel.v}`);
    if (selRow && !selRow.closest(".haftarah") && sel.s === readerState.slug) {
      const rc = selRow.getBoundingClientRect();
      if (rc.bottom > $(".topbar").getBoundingClientRect().bottom + 10 && rc.top < innerHeight - 40) pos = { s: sel.s, c: sel.c, v: sel.v };
    }
    return pos;
  }
  let switchPos = null;
  function switchLayout() {
    const pos = switchPos || switchTarget(); switchPos = null;
    const slug = readerState.slug;
    if (settings.view === "pages") {
      // Scroll → Pages: open on the pasuk tapped (on the haftarah: its page for the same haftarah pasuk) — or on
      // an introduction, from its button
      if (pos.intro) {
        const p = pos.parsha && INDEX.parshiot.find((x) => x.id === pos.parsha);
        current = p ? { view: "chapter", slug, c: p.range[1], v: p.range[2], pgIntro: { key: null, parsha: p.id } }
          : { view: "chapter", slug, c: 1, v: null, pgIntro: { key: "sefer" } };
        suppressOpen = true; return renderReader(current);
      }
      if (pos.haft && pos.pid) {
        const p = INDEX.parshiot.find((x) => x.id === pos.pid);
        current = { view: "chapter", slug, c: p.range[3], v: null, pgHaft: pos.pid, pgHaftAt: pos.at || { s: pos.s, c: pos.c, v: pos.v } };
      } else current = { view: "chapter", slug, c: pos.c, v: pos.v };
      suppressOpen = true; return renderReader(current);
    } else {
      // Pages → Scroll: back where Pages was opened from — or, if you've gone on to another pasuk, that pasuk at the
      // reading line
      const it = PG && PG.items[PG.idx];
      const top = Math.round(readLine(true) - 28);
      const from = pgFrom && pgFrom.slug === slug ? pgFrom : null; pgFrom = null;
      if (from) {
        const tgt = it && it.type === "pasuk" ? { s: slug, c: it.c, v: it.v, pid: null } : it && it.type === "haft" ? { s: it.s, c: it.c, v: it.v, pid: it.pid } : null;
        const same = !tgt || (!!from.at && tgt.s === from.at.s && tgt.c === from.at.c && tgt.v === from.at.v && tgt.pid === (from.at.pid || null));
        const a = same ? from.anchor : { s: tgt.s, c: tgt.c, v: tgt.v, hp: tgt.pid, top };
        if (a) {
          const rp = from.r.view === "parsha" ? from.r.p : null;
          const inP = rp && (same || (a.hp ? a.hp === rp.id : inParsha(rp, a)));
          pendingOpen = from.open; pendingHaftFull = from.haftFull; pendingHaftChoice = from.haftChoice;
          pendingAnchor = { s: a.s, c: a.c, v: a.v, top: a.top };
          if (a.hp) { pendingHaftOpen = a.hp; pendingHaftFull.add(a.hp); }
          if (inP) {
            current = { view: "parsha", p: rp, c: null, v: null, haft: false };
            history.replaceState(null, "", same ? from.hash : `#parsha-${rp.id}${a.hp ? "" : `-${a.c}-${a.v}`}`);
          } else {
            const hp = a.hp && INDEX.parshiot.find((x) => x.id === a.hp);
            const c = hp ? hp.range[3] : a.c;
            current = { view: "chapter", slug, c, v: null };
            history.replaceState(null, "", same && from.r.view === "chapter" ? from.hash : chapterHash(slug, c, hp ? null : a.v));
          }
          suppressOpen = true; return renderReader(current);
        }
      }
      if (it && it.type === "haft") {
        // the haftarah card at the end of the parsha, opened, with the same haftarah pasuk at the top
        const p = INDEX.parshiot.find((x) => x.id === it.pid);
        pendingHaftOpen = it.pid;
        pendingAnchor = { s: it.s, c: it.c, v: it.v, top };
        current = { view: "chapter", slug, c: p.range[3], v: null };
        history.replaceState(null, "", chapterHash(slug, p.range[3]));
        suppressOpen = true; return renderReader(current);
      }
      const pIt = it && it.type === "intro" && it.parsha ? INDEX.parshiot.find((x) => x.id === it.parsha) : null;
      const c = it && it.type === "pasuk" ? it.c : pIt ? pIt.range[1] : 1, v = it && it.type === "pasuk" ? it.v : pIt ? pIt.range[2] : 1;
      pendingAnchor = it && (it.type === "pasuk" || pIt) ? { s: slug, c, v, top } : null;
      current = { view: "chapter", slug, c, v: null };
      history.replaceState(null, "", chapterHash(slug, c, it && (it.type === "pasuk" || pIt) ? v : null));
      suppressOpen = true; return renderReader(current);
    }
  }
  /* the web fonts a layout uses, loaded before it is drawn: a font arriving later re-flows the text
     (and, in Pages, the page breaks), which shows as a jump just after the switch */
  const FONT_SAMPLE = "אבג בְּרֵאשִׁ֖ית Ab ’“—–ĀāḤḥŠšÉé";
  const FONT_FACES = {
    // the rest of what Scroll and Pages use, so no font arrives after the page is shown (and moves the text)
    all: ['600 1em "Noto Serif Hebrew"', '500 1em "Frank Ruhl Libre"', '900 1em "Frank Ruhl Libre"', '500 1em "EB Garamond"', '600 1em "EB Garamond"',
      '400 1em "IBM Plex Sans"', '500 1em "IBM Plex Sans"', '600 1em "IBM Plex Sans"', '400 1em "IBM Plex Sans Hebrew"', '500 1em "IBM Plex Sans Hebrew"', '600 1em "Noto Rashi Hebrew"'],
    pages: ['400 1em "Noto Rashi Hebrew"', '600 1em "Noto Rashi Hebrew"', '500 1em "Frank Ruhl Libre"', '700 1em "Frank Ruhl Libre"', '400 1em "Noto Serif Hebrew"', '400 1em "EB Garamond"', 'italic 400 1em "EB Garamond"'],
    scroll: ['400 1em "Noto Serif Hebrew"', '500 1em "Noto Serif Hebrew"', '400 1em "Frank Ruhl Libre"', '700 1em "Frank Ruhl Libre"', '400 1em "EB Garamond"', 'italic 400 1em "EB Garamond"', '400 1em "Noto Rashi Hebrew"'],
  };
  const fontsAsked = new Set();
  function fontsLoaded(kind) {
    if (!document.fonts || !document.fonts.check) return true;
    try { return [...FONT_FACES[kind], ...FONT_FACES.all].every((f) => document.fonts.check(f, FONT_SAMPLE)); } catch { return false; }
  }
  function fontsReady(kind, wait = 1500) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    const jobs = [...FONT_FACES[kind], ...FONT_FACES.all].map((f) => { fontsAsked.add(f); return document.fonts.load(f, FONT_SAMPLE).catch(() => {}); });
    return Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, wait))]);
  }
  /* Scroll ⇄ Pages: everything the other layout needs is loaded first (texts, commentaries, fonts), then
     the page fades out, the layout is swapped while nothing shows, and the new one fades in. One layout
     never shows through the other (a cross-fade of two pages of text looks like a flicker) and nothing on
     the page is transformed (a transform would move the fixed page controls for the length of the fade). */
  /* Changing view (Home ⇄ a sefer, Scroll ⇄ Pages): a plain sheet in the page's colour fades in over the
     page, the new view is drawn and scrolled into place under it, and the sheet fades away. The text is
     never faded itself: fading a whole page of text makes the browser (Safari above all) repaint it into
     a layer of its own and back, which flashes; one view showing through the other looks like a flicker;
     and a page drawn first and moved after is a jump. The parts of the top bar that change fade with it. */
  const reduceMotion = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  let veilUp = false;
  function veilTo(on, ms, fadeBar = true) {
    let v = document.getElementById("veil");
    if (!v) { v = document.createElement("div"); v.id = "veil"; v.setAttribute("aria-hidden", "true"); document.body.append(v); }
    // the centre of the top bar fades with the sheet when what it shows changes (Home ⇄ a sefer); switching
    // Scroll ⇄ Pages it shows the same place before and after, so it stays perfectly still
    const nav = fadeBar || !on ? $(".nav-center") : null;
    if (reduceMotion()) ms = 0;
    veilUp = on;
    return new Promise((res) => {
      const tr = ms ? `opacity ${ms}ms ${on ? "ease-in" : "ease-out"}` : "none";
      v.style.transition = tr; if (nav) nav.style.transition = tr;
      if (on) v.style.visibility = "visible";
      void v.offsetWidth;
      v.style.opacity = on ? "1" : "0"; if (nav) nav.style.opacity = on ? "0" : "";
      setTimeout(async () => {
        if (on) {   // fully up (a busy page can run a fade late) and that frame shown, before anything changes under it
          const t0 = performance.now();
          while (parseFloat(getComputedStyle(v).opacity) < .99 && performance.now() - t0 < 400) await frames(1);
          await frames(1);
        } else if (!veilUp) v.style.visibility = "hidden";
        res();
      }, ms + 16);
    });
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  /* Scroll ⇄ Pages: everything the other layout needs is loaded first (texts, commentaries, fonts), so the
     swap under the veil is instant */
  async function morphLayout(update) {
    const mark = (n) => { try { performance.mark("layout-" + n); } catch {} };
    mark("start");
    const slug = readerState && readerState.slug;
    const jobs = [fontsReady(settings.view === "pages" ? "pages" : "scroll")];
    if (slug) {
      jobs.push(loadText(slug), loadLex());
      const comms = settings.view === "pages" ? pgComms(slug) : COMMENTARIES.filter((c) => c.id === ((readerState && readerState.tab) || "rashi") && avail(c, slug));
      for (const c of comms) {
        jobs.push(loadComm(c.id, slug)); if (c.enDir) jobs.push(loadCommEn(c.id, slug));
        if (settings.view === "pages" && c.introDir && INDEX.intros && (INDEX.intros[c.id] || []).includes(slug)) jobs.push(fetchJSON(c.introDir + slug + ".json"));
      }
    }
    let done; layoutSwitch = new Promise((r) => (done = r));
    quietShow = true;
    const slow = setTimeout(() => toast("Loading…"), 450);
    try {
      // everything the other layout needs is in memory first (the page you're on stays as it is meanwhile); then
      // the swap is made in one go — the next frame shows the other layout at the same place. No sheet fades over
      // the page (that was a blink of its own), and nothing is seen half drawn.
      if (settings.view === "pages" && readerState && !PG) switchPos = switchPos || switchTarget();
      await Promise.allSettled(jobs);
      mark("data");
      clearTimeout(slow);
      mark("hidden");
      await update();
      mark("updated");
    } finally {
      quietShow = false; clearTimeout(slow);
      mark("done"); done(); layoutSwitch = null;
    }
  }
  /* ── keeping your place when a setting changes ── */
  function captureSpot() {
    if (PG && $(".pager")) return { pages: pagerSpot() };
    if (readerState && $(".reader")) return { scroll: win.anchorAt() };
    return null;
  }
  function restoreSpot(a) {
    if (!a) return;
    if (a.pages) { if (PG && $(".pager")) pagerReanchor(a.pages); return; }
    win.restore(a.scroll, true);
  }
  const itemIdent = (it) => it && ({ type: it.type, key: it.key, parsha: it.parsha, c: it.c, v: it.v, pid: it.pid, s: it.s });
  const sameItem = (it, id) => it.type === id.type && (id.type === "intro" ? it.key === id.key
    : id.type === "haft" ? it.pid === id.pid && it.s === id.s && it.c === id.c && it.v === id.v : it.c === id.c && it.v === id.v);
  function pagerSpot() {
    const spot = { ident: itemIdent(PG.items[PG.idx]), page: PG.page };
    const first = $$("#pgFlow [data-anchor]").find((x) => pageOf(x) === PG.page);
    if (first) spot.block = first.dataset.anchor;
    return spot;
  }
  function pagerReanchor(spot) {
    pagerLayout(false);
    let pg = spot.page;
    const bl = spot.block && $(`#pgFlow [data-anchor="${spot.block}"]`);
    if (bl) pg = pageOf(bl);
    PG.page = Math.max(0, Math.min(pg, PG.pages - 1)); pagerMove(false);
  }
  /* redraw the current page in place (optionally rebuilding the list of pages first) */
  function pagerRefresh(spot, rebuild) {
    if (!PG || !$(".pager")) return;
    if (rebuild) buildPagerItems();
    const id = spot.ident;
    let i = PG.items.findIndex((it) => sameItem(it, id));
    if (i < 0) {   // what this page was is gone (haftarah or introductions switched off): the nearest pasuk
      const p = id.parsha || id.pid ? INDEX.parshiot.find((x) => x.id === (id.parsha || id.pid)) : null;
      const [c, v] = id.type === "haft" && p ? [p.range[3], p.range[4]] : p ? [p.range[1], p.range[2]] : id.type === "intro" ? [1, 1] : [id.c, id.v];
      i = PG.items.findIndex((it) => it.type === "pasuk" && it.c === c && it.v === v);
      if (i < 0) i = PG.firstPasuk;
      spot = { ident: itemIdent(PG.items[i]), page: 0 };
    }
    quietShow = true; try { pagerShow(i, 0); } finally { quietShow = false; }
    pagerReanchor(spot);
  }
  async function refreshPagerComms(spot) {
    const slug = PG.slug, comms = pgComms(slug);
    await Promise.allSettled(comms.flatMap((c) => [loadComm(c.id, slug), c.enDir ? loadCommEn(c.id, slug) : null,
      c.introDir && INDEX.intros && (INDEX.intros[c.id] || []).includes(slug) && !PG.intros[c.id]
        ? fetchJSON(c.introDir + slug + ".json").then((d) => { if (PG) PG.intros[c.id] = d; }) : null]));
    if (!PG || PG.slug !== slug) return;
    PG.comms = comms;
    pagerRefresh(spot, true);
  }
  function openSettings(section) {
    renderSettings(); openDialog("#settingsOverlay");
    if (section) { const el = $(`#settingsBody [data-sec="${section}"]`); if (el) { el.scrollIntoView({ block: "start" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1200); } }
  }
  function afterSettingChange(key, spot) {
    if (key === "pasukEn") {                     // every text loaded takes the translation chosen, then the page is drawn again
      applyPasukEn().then(() => {
        if (!readerState || !current || current.view === "home") return;
        if (PG && $(".pager")) pagerRefresh(spot ? spot.pages : pagerSpot(), false);
        else rerenderKeepingPlace();
      });
      return;
    }
    if (key === "view") {
      if (readerState && current && current.view !== "home") morphLayout(switchLayout);
      return;
    }
    if (key === "copyFmt") { updateCopyBar(); return; }
    if (key === "myPhrases") { hideMinePhrase(); if (PG) pagerRefresh(pagerSpot()); return; }
    if (key === "redQuotes") {
      if (PG) { const sp = pagerSpot(); Promise.resolve(settings.redQuotes ? fetchJSON(pqUrl(PG.slug)).catch(() => null) : null).then(() => PG && pagerRefresh(sp)); return; }
      repaintComm(spot); return;
    }
    if (key === "listPasuk" || key === "listParsha" || key === "listSeder") {
      // the top bar changes height on narrow screens: your place is kept
      const slug = listsSlug; listsSlug = null; syncTopLists(slug); updateAliyahBtn(readerState && readerState.lastPos);
      if (readerState && !PG && spot) restoreSpot(spot);
      return;
    }
    if (!readerState || !current || current.view === "home") return;
    if (PG && $(".pager")) {
      // Pages: only what the page shows is redrawn, and you stay on the same page and phrase
      if (key.startsWith("pg_")) refreshPagerComms(spot ? spot.pages : pagerSpot());
      else if (["nikkud", "taamim", "sedarim", "maftir", "weekday"].includes(key)) { pagerRefresh(spot ? spot.pages : pagerSpot(), false); updateAliyahBtn(readerState.lastPos); }
      else if (key === "haftarah" || key === "haftCustom") pagerRefresh(spot ? spot.pages : pagerSpot(), true);
      else if (key === "rashiScript" && spot) restoreSpot(spot);       // a different font: same text, measured again
      return;                                                         // theme and the like: nothing on the page moves
    }
    // Scroll: the change and the page put back in place happen in the same moment (one frame, the final one)
    const keep = () => restoreSpot(spot);
    if (["nikkud", "taamim", "petuchot", "sedarim"].includes(key)) rerenderKeepingPlace();
    else if (key === "weekday" || key === "maftir") { paintAliyot(); updateAliyahBtn(readerState.lastPos); keep(); }
    else if (key === "rashiLines" || key === "rashiOpen" || key === "rashiEn") {
      if (key === "rashiOpen" && !settings.rashiOpen) readerState.open.clear();
      renderReaderTools(); repaintComm(spot);
    }
    else if (key === "haftarah" || key === "haftCustom") rerenderKeepingPlace();
    else if (key === "mfStrip" || (key.startsWith("pg_") && settings.mfStrip)) repaintComm(spot);   // the strip of meforshim under each pasuk
    else keep();                                                      // layout and font choices: same pasuk, same height on screen
  }

  /* ───────── Dialog plumbing ───────── */
  function openDialog(sel) { closeAllDialogs(); $(sel).hidden = false; document.body.style.overflow = "hidden"; }
  function closeAllDialogs() { $$(".overlay").forEach((o) => (o.hidden = true)); document.body.style.overflow = ""; }

  /* phones (≤560px): find, favourites, account and settings go into a ⋯ menu, so the top bar always fits */
  function closeMore() { const m = $("#moreMenu"), b = $("#moreBtn"); if (m && !m.hidden) { m.hidden = true; b && b.setAttribute("aria-expanded", "false"); } }
  function wireMore() {
    const btn = $("#moreBtn"), m = $("#moreMenu"); if (!btn || !m) return;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!m.hidden) { closeMore(); return; }
      const finding = document.body.classList.contains("scroll-reader");
      m.innerHTML = `${finding ? `<button type="button" role="menuitem" data-mm="find"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 5h9M5 9.5h6M5 14h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="15.5" cy="14.5" r="4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M18.5 17.5l2.5 2.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><span class="en">Find in this sefer</span><span class="he">חיפוש בספר</span></button>` : ""}
        <a href="#favourites" role="menuitem">${iconStar}<span class="en">Favourites</span><span class="he">מועדפים</span></a>
        <a href="#account" role="menuitem" class="${acct ? "in" : ""}">${iconUser}<span class="en">${acct ? esc(acct.email) : "Account"}</span><span class="he">חשבון</span></a>
        <button type="button" role="menuitem" data-mm="settings">${iconSliders}<span class="en">Settings</span><span class="he">הגדרות</span></button>${
        innerWidth <= 560 && !PANE && !document.body.classList.contains("scroll-reader") && !document.body.classList.contains("pages-mode") && $("#splitBtn")
          ? `<button type="button" role="menuitem" data-mm="split">${$("#splitBtn").innerHTML.replace(/<span[^>]*>.*?<\/span>/g, "")}<span class="en">Tanach beside</span><span class="he">מסך מפוצל</span></button>` : ""}`;
      const r = btn.getBoundingClientRect();
      m.style.top = Math.round(r.bottom + 4) + "px"; m.style.right = Math.max(6, Math.round(innerWidth - r.right)) + "px";
      m.hidden = false; btn.setAttribute("aria-expanded", "true");
    });
    m.addEventListener("click", (e) => {
      const it = e.target.closest("[role=menuitem]"); if (!it) return;
      closeMore();
      if (it.dataset.mm === "find") $("#findOpen").click();
      else if (it.dataset.mm === "settings") openSettings();
      else if (it.dataset.mm === "split") $("#splitBtn").click();
    });
    // a tap outside only closes the menu (it doesn't also open the pasuk under it)
    let swallowUntil = 0;
    document.addEventListener("pointerdown", (e) => { if (!m.hidden && !e.target.closest("#moreMenu, #moreBtn")) { closeMore(); swallowUntil = Date.now() + 700; } }, true);
    document.addEventListener("click", (e) => { if (Date.now() < swallowUntil) { swallowUntil = 0; e.preventDefault(); e.stopPropagation(); } }, true);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMore(); });
    window.addEventListener("hashchange", closeMore); window.addEventListener("resize", closeMore);
  }
  function wireChrome() {
    $("#pickerBtn").addEventListener("click", () => {
      const s = current && (current.slug || (current.p && current.p.range[0]));
      openPicker(s || null);
    });
    $("#pickerBack").addEventListener("click", showBooks);
    $("#searchBtn").addEventListener("click", () => { openDialog("#searchOverlay"); $("#searchInput").value = ""; renderSearch(); setTimeout(() => $("#searchInput").focus(), 30); });
    $("#settingsBtn").addEventListener("click", () => openSettings());
    markAcctLink(); wireMore();
    wireFind();
    $("#copyModeBtn").addEventListener("click", () => setCopyMode(!copyMode));
    $("#pgBack").addEventListener("click", () => closePages());
    $("#seferSel").addEventListener("change", (e) => { const sl = e.target.value; e.target.blur(); if (sl && INDEX.books[sl]) location.hash = chapterHash(sl, 1); });
    $("#parshaSel").addEventListener("change", (e) => { const p = INDEX.parshiot.find((x) => x.id === e.target.value); e.target.blur(); if (p) goToPlace(p.range[0], p.range[1], p.range[2], p); });
    $("#pasukSel").addEventListener("change", (e) => {
      const v = +e.target.value, [ps, pc] = (e.target.dataset.key || "").split(":"); e.target.blur();
      if (v && ps) goToPlace(ps, +pc, v);
    });
    $("#sederSel").addEventListener("change", (e) => { const [c, v] = e.target.value.split(":").map(Number); e.target.blur(); if (c && listsSlug) goToPlace(listsSlug, c, v); });
    $("#aliyahBtn").addEventListener("click", openAliyahMenu);
    $("#copyExit").addEventListener("click", () => setCopyMode(false));
    $("#copySelBtn").addEventListener("pointerdown", (e) => { copyBtnDownAt = Date.now(); e.preventDefault(); });
    $("#copySelBtn").addEventListener("mousedown", (e) => e.preventDefault());
    $("#copyFill").addEventListener("click", fillPicks);
    $("#copyClear").addEventListener("click", clearPicks);
    $("#copySheet").addEventListener("pointerdown", (e) => e.preventDefault());
    $("#copySheet").addEventListener("click", (e) => {
      const r = selectionInContent(window.getSelection()) || savedRange, b = e.currentTarget;
      const go = () => { const items = picksItems(r); if (items.length) sheetMenu(b, items); else toast(PG ? "בחר פסוקים קודם" : "Pick pesukim or comments first"); };
      if (r && readerState && !copyReady(readerState.slug)) preloadForCopy().then(go); else go();
    });
    $("#copyAdd").addEventListener("pointerdown", (e) => { copyBtnDownAt = Date.now(); e.preventDefault(); });
    $("#copyAdd").addEventListener("click", () => {
      const r = selectionInContent(window.getSelection()) || savedRange; if (!r) return;
      const go = () => { const n = addPartPick(r); savedRange = null; try { getSelection().removeAllRanges(); } catch {} updateCopyBar(); toast(n ? (PG ? "נוסף להעתקה" : "Added to the copy") : (PG ? "בחר מילים בפסוק או בדיבור המתחיל" : "Select words in a pasuk or a comment")); };
      if (readerState && !copyReady(readerState.slug)) preloadForCopy().then(go); else go();
    });
    $("#copySep").addEventListener("pointerdown", (e) => { copyBtnDownAt = Date.now(); e.preventDefault(); });
    $("#copySep").addEventListener("click", () => {
      const r = selectionInContent(window.getSelection()) || savedRange;
      const go = () => copyBlocks(splitBlocks(r ? buildBlocks(unitsFromRange(r)) : picksBlocks()));
      if (readerState && !copyReady(readerState.slug)) preloadForCopy().then(go); else go();
    });
    $("#copySelBtn").addEventListener("click", () => {
      const r = selectionInContent(window.getSelection()) || savedRange;
      if (!r && picksCount()) { copyPicks(); return; }
      if (!r) { toast("Select some text first"); return; }
      if (readerState && !copyReady(readerState.slug)) { preloadForCopy().then(() => copyBlocks(buildBlocks(unitsFromRange(r)))); return; }
      copyBlocks(buildBlocks(unitsFromRange(r)));
    });
    $("#copybar .seg").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      settings.copyFmt = b.dataset.v; saveSettings(); updateCopyBar();
    });
    $$(".overlay").forEach((o) => o.addEventListener("click", (e) => { if (e.target === o || e.target.closest("[data-close]")) closeAllDialogs(); }));
    $$(".overlay").forEach((o) => o.addEventListener("click", (e) => { const a = e.target.closest("a[href^='#']"); if (a && !a.dataset.book) closeAllDialogs(); }));
    $("#searchInput").addEventListener("input", renderSearch);
    $("#searchInput").addEventListener("keydown", (e) => {
      const links = $$("#searchResults a");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); if (!links.length) return;
        searchSel = (searchSel + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
        links.forEach((l, i) => l.classList.toggle("active", i === searchSel));
      }
    });
    $("#searchForm").addEventListener("submit", (e) => { e.preventDefault(); const link = $$("#searchResults a")[searchSel]; if (link) link.click(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllDialogs();
      if (e.isComposing) return;
      const k = keyOf(e);
      if (k === scKey("split")) { e.preventDefault(); SC_LAST = Date.now(); scSplit(); }
      else if (k === scKey("search") && !PANE) { e.preventDefault(); $("#searchBtn").click(); }
      else if (k === scKey("keys")) { e.preventDefault(); scPopup(); }
    });
    setTimeout(() => scTitles($(".topbar")), 0);       // (the split screen and search buttons say their keys)
    $("[data-home]").addEventListener("click", (e) => { e.preventDefault(); if (location.hash) location.hash = ""; else route(); });
    window.addEventListener("hashchange", () => { if (ROUTED_NOW && ROUTED_NOW === location.hash) { ROUTED_NOW = null; return; } ROUTED_NOW = null; route(); });
  }

  /* ───────── Boot ───────── */

  /* ───────── Offline: a service worker keeps the site, and whatever you download, on this device ─────────
     Downloads live in the "tanach-data" cache; data/manifest.json gives each file's size and fingerprint,
     so changed files are noticed and fetched again. Inside Claude (a sandboxed frame) service workers are
     refused, so the page explains where offline reading works. */
  const SITE_URL = "https://rafidavidneville-code.github.io/tanach/";
  const DATA_CACHE = "tanach-data", FONT_CACHE = "tanach-fonts";
  const OFF = { ok: false, why: "", man: null, have: null, busy: null, init: null };
  async function initOffline() {
    if (!("serviceWorker" in navigator) || !("caches" in window)) { OFF.why = "unsupported"; return; }
    try { await navigator.serviceWorker.register("sw.js"); OFF.ok = true; }
    catch { OFF.why = "blocked"; return; }
    /* a newer version: offered only when there really is one — the site's own version (SITE_V, written by
       tools/build_manifest.py) against version.json on the server (the service worker's "this file changed" could
       be wrong: the server's copies of a file differ in their headers) */
    let told = false;
    const checkV = () => {
      if (told || !SITE_V || PANE) return;
      fetch(`version.json?t=${Date.now()}`, { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => {
        if (!j || !j.v || j.v === SITE_V || told) return;
        told = true;
        toast("A new version of the site is ready", { label: "Reload", run: () => { savePlaceNow(); location.reload(); } });
      }).catch(() => {});
    };
    setTimeout(checkV, 8000);
    // coming back to the site (an iPad keeps the page open for days): is there a newer version?
    let hiddenAt = 0;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (Date.now() - hiddenAt < 60000) return;
      navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
      checkV();
    });
    setTimeout(() => syncDownloads().catch(() => {}), 5000);
  }
  const absUrl = (p) => new URL(p, location.href).href;
  async function loadManifest(fresh) {
    if (OFF.man && !fresh) return OFF.man;
    const r = await fetch("data/manifest.json", { cache: fresh ? "no-cache" : "default" });
    if (!r.ok) throw new Error("manifest");
    return (OFF.man = await r.json());
  }
  /* path → fingerprint of every file in the offline copy */
  async function downloadedFiles() {
    const cache = await caches.open(DATA_CACHE), have = new Map();
    const base = absUrl("./");
    for (const req of await cache.keys()) {
      const res = await cache.match(req);
      have.set(req.url.replace(base, "").split("?")[0], res ? res.headers.get("x-hash") || "" : "");
    }
    return (OFF.have = have);
  }
  /* what can be downloaded for a sefer */
  const DL_KINDS = () => [
    { id: "text", en: "Tanach text", sub: "Hebrew + English", he: "מקרא", files: (s) => [`data/text/${s}.json`, ...(hasMets(s) ? [metsUrl(s)] : []), "data/search/he.json", "data/translit.json", ...(INDEX.comm && Object.values(INDEX.comm).some((l) => l.includes(s)) ? [`data/counts/${s}.json`, `data/pq/${s}.json`] : [])] },
    ...COMMENTARIES.map((c) => ({ id: c.id, en: c.en, sub: c.note ? `with English · ${c.note} only` : "with English", he: c.he,
      files: (s) => avail(c, s) ? [c.dir + s + ".json", c.enDir && c.enDir + s + ".json", c.introDir && INDEX.intros && (INDEX.intros[c.id] || []).includes(s) && c.introDir + s + ".json", hasAlign(c.id, s) && alignUrl(c.id, s), hasCl(c.id, s) && clUrl(c.id, s)].filter(Boolean) : [] })),
  ];
  const filesFor = (slugs, kinds) => {
    const man = OFF.man ? OFF.man.files : {}, out = new Set();
    for (const s of slugs) for (const k of DL_KINDS()) if (kinds.has(k.id)) for (const f of k.files(s)) if (man[f]) out.add(f);
    return [...out];
  };
  const sizeOf = (files) => files.reduce((t, f) => t + ((OFF.man && OFF.man.files[f]) ? OFF.man.files[f][0] : 0), 0);
  const fmtMB = (b) => b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : b >= 1e6 ? (b / 1e6).toFixed(b >= 1e7 ? 0 : 1) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB";
  const fileState = (f) => { const h = OFF.have && OFF.have.get(f); return h == null ? "missing" : h === OFF.man.files[f][1] ? "ok" : "old"; };

  async function fetchToCache(files, onStep, signal) {
    const cache = await caches.open(DATA_CACHE), queue = [...files];
    const worker = async () => {
      while (queue.length) {
        if (signal && signal.aborted) throw new DOMException("cancelled", "AbortError");
        const f = queue.shift(), [size, hash] = OFF.man.files[f];
        const res = await fetch(`${f}?dl=${hash}`, { cache: "no-cache", signal });
        if (!res.ok) throw new Error(f);
        const body = await res.blob();
        await cache.put(absUrl(f), new Response(body, { headers: { "content-type": "application/json", "x-hash": hash } }));
        OFF.have && OFF.have.set(f, hash);
        onStep && onStep(size);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }
  /* the fonts, so the text looks the same offline */
  async function cacheFonts() {
    const link = $('link[href^="https://fonts.googleapis.com/css2"]'); if (!link) return;
    const cache = await caches.open(FONT_CACHE);
    const r = await fetch(link.href, { mode: "cors" }); if (!r.ok) return;
    const css = await r.clone().text();
    await cache.put(link.href, r);
    const urls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g)].map((m) => m[1]))];
    const missing = [];
    for (const u of urls) if (!(await cache.match(u))) missing.push(u);
    await Promise.all(missing.map((u) => fetch(u, { mode: "cors" }).then((x) => x.ok && cache.put(u, x)).catch(() => {})));
  }
  /* when online, quietly refresh downloaded files that have changed */
  async function syncDownloads() {
    if (!OFF.ok || !navigator.onLine) return;
    const have = await downloadedFiles(); if (!have.size) return;
    const man = await loadManifest(true);
    const old = [...have].filter(([f, h]) => man.files[f] && man.files[f][1] !== h).map(([f]) => f);
    if (old.length) { await fetchToCache(old); if (current && current.view === "offline") renderOffline(); }
  }

  function renderOffline() {
    leavePages();
    document.title = "Read offline — Tanach Reader";
    setPicker(null);
    const app = $("#app");
    const head = (en, he) => `<div class="section-head"><h2>${esc(en)}</h2><span class="he">${esc(he)}</span></div>`;
    const intro = `<section class="hero off-hero"><h1 class="off-h1">קריאה ללא חיבור</h1><p class="sub">Read offline</p>
      <p class="intro">Choose what to keep on this device. Once it's downloaded, those sefarim open without an internet connection.</p></section>`;
    if (OFF.init && !OFF.ok && !OFF.why) {   // still starting up
      app.innerHTML = `<div class="home offline">${intro}<div class="loading">טוען…</div></div>`;
      OFF.init.finally(() => { if (current && current.view === "offline") renderOffline(); });
      return;
    }
    if (!OFF.ok) {
      app.innerHTML = `<div class="home offline">${intro}<div class="off-note">${OFF.why === "blocked"
        ? `Offline downloads work on the website itself, not inside Claude. Open <a href="${SITE_URL}#offline" target="_blank" rel="noopener">${SITE_URL.replace("https://", "")}</a> and download from there.`
        : `This browser can't keep the site offline. Try a current version of Safari, Chrome, Edge or Firefox.`}</div></div>`;
      window.scrollTo(0, 0); return;
    }
    app.innerHTML = `<div class="home offline">${intro}<div class="loading">טוען…</div></div>`;
    Promise.all([loadManifest(), downloadedFiles()]).then(() => { if (current && current.view === "offline") drawOffline(); })
      .catch(() => { $(".offline .loading").outerHTML = `<div class="off-note">Couldn't reach the list of files. Connect to the internet and try again.</div>`; });
    window.scrollTo(0, 0);

    function drawOffline() {
      const sel = new Set(store.get("dlSel", ORDER));
      const kinds = new Set(store.get("dlKinds", DL_KINDS().map((k) => k.id)));
      const save = () => { store.set("dlSel", [...sel]); store.set("dlKinds", [...kinds]); };
      const tileState = (s) => {
        const fs = filesFor([s], kinds); if (!fs.length) return "";
        const st = fs.map(fileState);
        return st.every((x) => x === "ok") ? "ok" : st.includes("old") ? "old" : st.some((x) => x === "ok") ? "part" : "";
      };
      const badge = { ok: "✓", old: "↻", part: "◐", "": "" };
      const groups = INDEX.sections.map((sec) => `
        <div class="off-sec">
          <div class="off-sec-head"><label class="off-check"><input type="checkbox" data-secsel="${sec.id}"><span class="he">${esc(sec.he)}</span><span class="en">${esc(sec.en)}</span></label></div>
          <div class="off-books">${sec.groups.flatMap((g) => g.books).map((s) => {
            const st = tileState(s), size = sizeOf(filesFor([s], kinds));
            return `<label class="off-book ${st ? "st-" + st : ""}" title="${esc(book(s).en)}"><input type="checkbox" data-s="${s}" ${sel.has(s) ? "checked" : ""}>
              <span class="he">${esc(book(s).he)}</span><span class="en">${esc(book(s).en)}</span><span class="sz">${fmtMB(size)}</span><span class="bd" aria-label="${st}">${badge[st]}</span></label>`;
          }).join("")}</div>
        </div>`).join("");
      const kindRows = DL_KINDS().map((k) => {
        const size = sizeOf(filesFor(ORDER, new Set([k.id])));
        return `<label class="toggle off-kind"><span><b>${esc(k.en)}</b> <span class="he">${esc(k.he)}</span><small>${esc(k.sub)} · ${fmtMB(size)} in all</small></span><input type="checkbox" data-kind="${k.id}" ${kinds.has(k.id) ? "checked" : ""} ${k.id === "text" ? "disabled checked" : ""}></label>`;
      }).join("");
      const haveAll = [...OFF.have.keys()].filter((f) => OFF.man.files[f]);
      const haveSize = sizeOf(haveAll);
      app.innerHTML = `<div class="home offline">${intro}
        <section class="section">${head("What to include", "מה להוריד")}<div class="off-kinds">${kindRows}</div></section>
        <section class="section">${head("Which sefarim", "אילו ספרים")}
          <div class="off-quick">
            <button type="button" class="chip" data-quick="all">Everything · הכל</button>
            ${INDEX.sections.map((sec) => `<button type="button" class="chip" data-quick="${sec.id}">${esc(sec.en)} · ${esc(sec.he)}</button>`).join("")}
            <button type="button" class="chip" data-quick="none">Clear</button>
          </div>
          ${groups}
          <p class="off-legend">✓ downloaded · ◐ partly · ↻ an update is waiting</p>
          ${kinds.size && [...sel].some((s) => book(s).section === "torah") && settings.haftarah ? `<p class="off-tip">Haftarot come from Nevi'im — include those sefarim to read the haftarah offline too.</p>` : ""}
        </section>
        <section class="section">${head("On this device", "במכשיר זה")}
          <p class="off-have" id="offHave">${haveAll.length ? `${fmtMB(haveSize)} downloaded` : "Nothing downloaded yet."} <span id="offQuota"></span></p>
          <div class="off-actions">
            <button type="button" class="chip" id="offRemoveSel" ${haveAll.length ? "" : "disabled"}>Remove selected</button>
            <button type="button" class="chip" id="offRemoveAll" ${haveAll.length ? "" : "disabled"}>Remove everything</button>
          </div>
          <p class="off-tip">On an iPhone or iPad, add the site to your Home Screen (Share → Add to Home Screen) and open it from there — Safari can clear the saved copy of websites you haven't opened for a while.</p>
        </section>
        <div class="off-bar" id="offBar"></div>
      </div>`;
      const todo = () => filesFor([...sel], kinds).filter((f) => fileState(f) !== "ok");
      const drawBar = () => {
        const t = todo(), size = sizeOf(t), bar = $("#offBar");
        if (OFF.busy) return;
        bar.innerHTML = `<div class="off-bar-in"><span class="off-sum">${sel.size} ${sel.size === 1 ? "sefer" : "sefarim"} selected · ${t.length ? `${fmtMB(size)} to download` : "all downloaded"}</span>
          <button type="button" class="off-go" id="offGo" ${t.length ? "" : "disabled"}>${t.some((f) => fileState(f) === "old") && t.every((f) => fileState(f) !== "missing") ? "Update" : "Download"}</button></div>`;
        $("#offGo").addEventListener("click", startDownload);
      };
      const syncSecBoxes = () => INDEX.sections.forEach((sec) => {
        const bs = sec.groups.flatMap((g) => g.books), n = bs.filter((s) => sel.has(s)).length, box = $(`[data-secsel="${sec.id}"]`);
        box.checked = n === bs.length; box.indeterminate = n > 0 && n < bs.length;
      });
      syncSecBoxes(); drawBar();
      $$("[data-s]", app).forEach((i) => i.addEventListener("change", () => { i.checked ? sel.add(i.dataset.s) : sel.delete(i.dataset.s); save(); syncSecBoxes(); drawBar(); }));
      $$("[data-secsel]", app).forEach((i) => i.addEventListener("change", () => {
        INDEX.sections.find((x) => x.id === i.dataset.secsel).groups.flatMap((g) => g.books).forEach((s) => i.checked ? sel.add(s) : sel.delete(s));
        save(); drawOffline();
      }));
      $$("[data-kind]", app).forEach((i) => i.addEventListener("change", () => { i.checked ? kinds.add(i.dataset.kind) : kinds.delete(i.dataset.kind); kinds.add("text"); save(); drawOffline(); }));
      $$("[data-quick]", app).forEach((b) => b.addEventListener("click", () => {
        const q = b.dataset.quick; sel.clear();
        if (q === "all") ORDER.forEach((s) => sel.add(s));
        else if (q !== "none") INDEX.sections.find((x) => x.id === q).groups.flatMap((g) => g.books).forEach((s) => sel.add(s));
        save(); drawOffline();
      }));
      $("#offRemoveSel").addEventListener("click", async () => {
        const fs = filesFor([...sel], kinds).filter((f) => OFF.have.has(f)); if (!fs.length) { toast("Nothing selected is downloaded"); return; }
        const cache = await caches.open(DATA_CACHE); await Promise.all(fs.map((f) => cache.delete(absUrl(f))));
        await downloadedFiles(); toast(`Removed ${fmtMB(sizeOf(fs))}`); drawOffline();
      });
      $("#offRemoveAll").addEventListener("click", async () => {
        await caches.delete(DATA_CACHE); await downloadedFiles(); toast("Removed all downloads"); drawOffline();
      });
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then((e) => { const q = $("#offQuota"); if (q && e.quota) q.textContent = `· this site may use up to ${fmtMB(e.quota)}`; }).catch(() => {});

      async function startDownload() {
        const files = todo(); if (!files.length) return;
        const total = sizeOf(files); let got = 0;
        const ctl = new AbortController(); OFF.busy = ctl;
        const bar = $("#offBar");
        bar.innerHTML = `<div class="off-bar-in"><span class="off-sum" id="offProg">Downloading… 0 of ${fmtMB(total)}</span><div class="off-meter"><i id="offMeter"></i></div><button type="button" class="off-go ghost" id="offCancel">Cancel</button></div>`;
        $("#offCancel").addEventListener("click", () => ctl.abort());
        try {
          if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
          await Promise.all([cacheFonts().catch(() => {}), caches.open("tanach-shell-v2").then((c) => c.addAll(["./", "index.html", "app.js", "styles.css", "data/index.json", "data/manifest.json", "data/lex.json", "data/shabbat-il.json"])).catch(() => {})]);
          await fetchToCache(files, (n) => {
            got += n; const pct = Math.min(100, Math.round(100 * got / total));
            const pr = $("#offProg"), m = $("#offMeter"); if (pr) pr.textContent = `Downloading… ${fmtMB(got)} of ${fmtMB(total)}`; if (m) m.style.width = pct + "%";
          }, ctl.signal);
          OFF.busy = null; toast(`Downloaded ${fmtMB(total)} — ready offline`);
        } catch (e) {
          OFF.busy = null;
          toast(e && e.name === "AbortError" ? "Download stopped — what finished is kept" : navigator.onLine ? "Download failed — try again" : "You're offline — connect and try again");
        }
        await downloadedFiles();
        if (current && current.view === "offline") drawOffline();
      }
    }
  }
  /* ═════════ Beside (the owner, 13 Dec 2026: "add to the top bar — whenever not in scroll mode or pages — a split
     screen scroll mode with three dropdowns Sefer, Perek, pasuk. You should be able to scroll through this whilst writing
     divrei Torah or sheets and copy things from there … It should function exactly like regular scroll mode where
     clicking on a pasuk opens pages. In split screen pages should scroll downwards like a scroll of meforshim (one page
     per pasuk) with the skip to next pasuk fixed at the bottom. The size should be adjustable. A fullscreen button which
     takes you to that pasuk in regular pages mode and a shrink one that takes you back to the split screen before").
     The site itself in a pane beside the page — an iframe of this page with ?pane=1 (PANE): Scroll and Pages as they
     always are, its own place; dragged wider or narrower (settings.splitW; on a phone, below, splitH); full screen
     covers the page (which stays as it is underneath — a dvar Torah being written loses nothing). Shown only off the
     reader: on the divrei Torah, the sheets, home … ═════════ */
  const SPLIT = { el: null, frame: null, on: false, full: false, src: "", pending: null };
  const splitAt = () => { try { return localStorage.getItem("tanach:splitat") || ""; } catch { return ""; } };
  // where the pane was last in this session (the owner, 14 Dec 2026: "split screen should save last place for that
  // session") — opened there again, even after the page is reloaded; its exact scroll is the pane's own (sessionStorage)
  const splitSessAt = () => { try { return sessionStorage.getItem("tanach:splitat:s") || ""; } catch { return ""; } };
  function splitHost() {
    if (SPLIT.el) return SPLIT.el;
    const el = document.createElement("aside"); el.className = "split"; el.id = "split"; el.hidden = true;
    el.innerHTML = `<div class="split-drag" role="separator" aria-label="Drag to make it wider or narrower" title="Drag to make it wider or narrower"><span></span></div><iframe class="split-frame" title="The Tanach, beside" src="about:blank"></iframe>`;
    document.body.append(el);
    SPLIT.el = el; SPLIT.frame = $("iframe", el);
    /* its size, dragged (the owner: "make changing size of sidebar smoother"): while you drag only the pane's edge moves —
       a frame each, the Tanach inside held at its size and the page beside left as it is — and both are laid out once,
       when you let go (the frame takes no part in the drag, so the pointer is never lost over it) */
    const drag = $(".split-drag", el);
    let on = false, raf = 0;
    const narrow = () => splitTB();
    drag.addEventListener("pointerdown", (e) => {
      on = true; drag.setPointerCapture(e.pointerId); e.preventDefault();
      const fb = SPLIT.frame.getBoundingClientRect();
      SPLIT.frame.style.width = fb.width + "px"; SPLIT.frame.style.height = fb.height + "px";
      el.classList.add("dragging");
    });
    drag.addEventListener("pointermove", (e) => {
      if (!on) return;
      if (narrow()) { const f = Math.min(0.8, Math.max(0.25, (innerHeight - e.clientY) / innerHeight)); settings.splitH = Math.round(f * 1000) / 1000; }
      else { const f = Math.min(0.75, Math.max(0.25, (innerWidth - e.clientX) / innerWidth)); settings.splitW = Math.round(f * 1000) / 1000; }
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (narrow()) el.style.height = `${settings.splitH * 100}vh`; else el.style.width = `${settings.splitW * 100}vw`; });
    });
    const up = () => {
      if (!on) return; on = false; cancelAnimationFrame(raf); raf = 0;
      const back = holdMain();
      el.classList.remove("dragging"); el.style.width = el.style.height = SPLIT.frame.style.width = SPLIT.frame.style.height = "";
      splitSize(); saveSettings(); back();
      // (the Tanach inside laid out for its new size — it had been held at its old one: no blank side)
      try { SPLIT.frame.contentWindow.dispatchEvent(new Event("resize")); } catch {}
    };
    drag.addEventListener("pointerup", up); drag.addEventListener("pointercancel", up);
    drag.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowLeft" || e.key === "ArrowUp" ? 0.04 : e.key === "ArrowRight" || e.key === "ArrowDown" ? -0.04 : 0; if (!d) return;
      e.preventDefault(); if (narrow()) settings.splitH = Math.min(0.8, Math.max(0.25, (settings.splitH || 0.5) + d)); else settings.splitW = Math.min(0.75, Math.max(0.25, (settings.splitW || 0.45) + d));
      splitSize(); saveSettings();
    });
    drag.tabIndex = 0;
    return el;
  }
  /* top and bottom on a phone (whichever way it's held) and in any narrow window; side by side otherwise */
  function splitTB() {
    const phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
    return phone || innerWidth < 700;
  }
  /* the page beside keeps its place when the split opens, closes, changes size or goes full screen (the owner, 16 Dec
     2026: "ensure that page never jumps … when changing sizes and going full screen to split screen and turning it on
     and off"): the block at the top of what's seen is noted, and put back at the same height once the page is laid out
     again */
  function holdMain() {
    const app = $("#app"); if (!app || PANE) return () => {};
    const top = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 6;
    const ar = app.getBoundingClientRect();
    let el = null;
    for (const fx of [0.3, 0.5, 0.15]) {
      let e = document.elementFromPoint(Math.round(ar.left + Math.max(10, ar.width * fx)), Math.round(top + 4));
      while (e && e !== app && e.parentElement !== app && !(e.matches && e.matches("p, li, h1, h2, h3, h4, tr, blockquote, .dc, .fcard, .shcard, .she-it, .sh-src, .dt-srow, .tagbox, .dvar-top, .dv-meta, .dvar-body > *"))) e = e.parentElement;
      if (e && e !== app && app.contains(e)) { el = e; break; }
    }
    if (!el) return () => {};
    const y0 = el.getBoundingClientRect().top;
    return () => requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!el.isConnected) return;
      const d = el.getBoundingClientRect().top - y0;
      if (Math.abs(d) > 1) window.scrollBy(0, d);
    }));
  }
  function splitSize() {
    document.body.classList.toggle("split-tb", splitTB());
    const r = document.documentElement.style;
    r.setProperty("--split-w", `${Math.round((settings.splitW || 0.45) * 1000) / 10}vw`);
    r.setProperty("--split-h", `${Math.round((settings.splitH || 0.5) * 1000) / 10}vh`);
  }
  // where it opens: what you asked for, else what this dvar Torah or sheet is on, else where it was last
  function splitStart() {
    const ss = splitSessAt(); if (ss) return ss;
    const cv = current || {};
    const d = (cv.view === "dvar" || cv.view === "dvar-edit") && divrei.find((y) => y.id === cv.id);
    if (d && d.on) {
      const on = d.on, sl = onSefer(on);
      if (sl && on.c) return chapterHash(sl, on.c, on.v || null);
      const pt = dvPtags(on)[0], p = pt && ptagP(pt); if (p) return `#parsha-${p.id}`;
      if (sl) return chapterHash(sl, 1);
    }
    const sh = cv.view === "sheet" && sheets.find((y) => y.id === cv.id);
    const x = sh && (sh.items || []).find((y) => (y.k === "p" || y.k === "c") && INDEX.books[y.s]);
    if (x) return chapterHash(x.s, x.c, x.v);
    return splitAt() || chapterHash(ORDER[0], 1);
  }
  const srcHash = (x) => typeof x === "string" ? x : chapterHash(x.s, x.c || 1, x.k === "i" ? null : x.v || null);
  const paneApi = () => { try { const w = SPLIT.frame && SPLIT.frame.contentWindow; return w && w.__tanachPane ? w.__tanachPane : null; } catch { return null; } };
  function splitOpen(x, opts = {}) {
    if (PANE) { paneGo(x, !!opts.full); return; }
    if (current && current.view === "home") return;                // (never on Home)
    const back = SPLIT.on ? () => {} : holdMain();
    const el = splitHost(); splitSize();
    // (full screen if it was last time, unless asked otherwise)
    let wasFull = false; try { wasFull = sessionStorage.getItem("tanach:splitfull") === "1"; } catch {}
    SPLIT.full = opts.full != null ? !!opts.full : !SPLIT.on && wasFull ? true : !!opts.full;
    el.classList.toggle("full", SPLIT.full); document.body.classList.toggle("split-full", SPLIT.full);
    const api = paneApi();
    if (!SPLIT.src) { SPLIT.pending = x || null; SPLIT.src = `./?pane=1${x ? srcHash(x) : splitStart()}`; SPLIT.frame.src = SPLIT.src; }
    else if (api) { api.setFull(SPLIT.full, x); if (x) api.go(x); }
    else SPLIT.pending = x || SPLIT.pending;                     // (still loading: it asks for this when ready)
    SPLIT.on = true; el.hidden = false; document.body.classList.add("split-on");
    const b = $("#splitBtn"); if (b) b.setAttribute("aria-pressed", "true");
    try { sessionStorage.setItem("tanach:splitfull", SPLIT.full ? "1" : "0"); } catch {}
    back();
  }
  function splitClose() {
    if (!SPLIT.el) return;
    const back = holdMain();
    // (closed from full screen: it opens in full screen next time — the owner, 18 Dec 2026)
    try { sessionStorage.setItem("tanach:splitfull", SPLIT.full ? "1" : "0"); } catch {}
    if (SPLIT.full) { const api = paneApi(); if (api) api.setFull(false); }
    SPLIT.on = SPLIT.full = false; SPLIT.el.hidden = true; SPLIT.el.classList.remove("full");
    document.body.classList.remove("split-on", "split-full");
    const b = $("#splitBtn"); if (b) b.setAttribute("aria-pressed", "false");
    back();
  }
  function splitFull(on) {                                        // (from the pane's own buttons: it has changed itself)
    if (!SPLIT.el) return;
    const back = holdMain();
    SPLIT.full = !!on; SPLIT.el.classList.toggle("full", SPLIT.full); document.body.classList.toggle("split-full", SPLIT.full);
    try { sessionStorage.setItem("tanach:splitfull", SPLIT.full ? "1" : "0"); } catch {}   // (opened again as it was)
    back();
  }
  window.__tanachSplit = {
    ready: () => { const t = SPLIT.pending; SPLIT.pending = null; return { target: t, full: SPLIT.full }; },
    close: splitClose, full: splitFull,
    at: (h) => { if (!SPLIT.on) return; try { localStorage.setItem("tanach:splitat", h); sessionStorage.setItem("tanach:splitat:s", h); } catch {} },
  };
  // what the pane writes (a favourite, a translation of yours, a sheet …): taken in here and sent on with your account
  window.addEventListener("message", (e) => {
    if (PANE || e.origin !== location.origin || !e.data || e.data.tanachPane !== "wrote") return;
    const k = e.data.k; if (!SYNCED[k]) return;
    cloudNote(k, e.data.prev, store.get(k, null)); cloudTookIn([k], true);
  });
  window.addEventListener("resize", () => { if (!PANE && SPLIT.on) { const back = holdMain(); splitSize(); back(); } });
  function wireSplitBtn() {
    const b = $("#splitBtn"); if (!b) return;
    b.addEventListener("click", () => { if (SPLIT.on) splitClose(); else splitOpen(null); });
    window.addEventListener("keydown", (e) => { if (e.key === "Escape" && SPLIT.full && !$(".dt-pop") && $$(".overlay").every((o) => o.hidden)) splitClose(); });
  }

  /* ── the pane's side: its bar (sefer, perek, pasuk; back to the sefer from Pages; full screen / back beside; close),
     what the main page asks of it, and the main page's changes taken in quietly ── */
  function paneTarget(x) {
    if (typeof x === "string") { settings.view = "scroll"; return x; }   // (a place in Tanach: Scroll)
    if (x.k === "i") {
      settings.view = "pages";
      pendingPgIntro = { s: x.s, key: x.parsha ? x.key : "sefer", parsha: x.parsha || null, anchor: `i:${x.cid}:${x.key}:${x.p || 0}` };
      return chapterHash(x.s, x.c || 1);
    }
    /* (the owner, 14 Dec 2026: "Scroll should be the default mode for opening in split screen — unless you're clicking on
       a meforash link, then that dibbur hamatchil in Pages") */
    if (x.k === "c" || x.cid) { pendingComment = { cid: x.cid, s: x.s, c: x.c, v: x.v, i: x.i }; settings.view = "pages"; return chapterHash(x.s, x.c, x.v); }
    settings.view = "scroll";
    return chapterHash(x.s, x.c || 1, x.v || null);
  }
  function paneGo(x, full) {
    if (!x) return;
    if (full != null && !!full !== PANE_FULL) { PANE_FULL = !!full; document.body.classList.toggle("pane-full", PANE_FULL); paneBtns(); }
    const h = paneTarget(x);
    if (PG && settings.view === "scroll") leavePages();
    if (location.hash === h) route(); else location.hash = h;
  }
  let paneBefore = null;
  function paneFull(on, quiet) {
    on = !!on; if (on === PANE_FULL) return;
    PANE_FULL = on; document.body.classList.toggle("pane-full", on); paneBtns();
    if (!quiet) try { window.parent.__tanachSplit.full(on); } catch {}
    /* full screen is the site's regular Scroll at the same place, with minimise and close (the owner, 14 Dec 2026);
       minimised, the pane is as it was (Pages laid out again down the pane if it's in Pages) */
    // (the mode kept — Scroll stays Scroll, Pages stays Pages, laid out for its new size; the owner, 14 Dec 2026)
    paneBefore = on ? { view: settings.view } : null;
    if (PG) pagerRefresh(pagerSpot(), false);
  }
  function paneBtns() {
    const f = $("#paneFull"), k = $("#paneShrink"); if (!f) return;
    f.hidden = PANE_FULL; k.hidden = !PANE_FULL;
  }
  function paneSync(pos) {
    const sS = $("#paneS"); if (!sS) return;
    const at = pos && (pos.at && pos.haft ? pos.at : pos);
    if (!at || !INDEX.books[at.s]) return;
    const b = book(at.s), cS = $("#paneC"), vS = $("#paneV");
    if (sS.value !== at.s) sS.value = at.s;
    cS.dataset.c = String(at.c);
    const vk = `${at.s}:${at.c}`;
    if (vS.dataset.k !== vk) { vS.dataset.k = vk; vS.innerHTML = Array.from({ length: b.verses[at.c - 1] || 0 }, (_, i) => `<option value="${i + 1}">${plainGem(i + 1)}</option>`).join(""); }
    if (vS.value !== String(at.v || 1)) vS.value = String(at.v || 1);
    $("#paneSV").textContent = b.he; $("#paneCV").textContent = `פרק ${plainGem(at.c)}`; $("#paneVV").textContent = `פסוק ${plainGem(at.v || 1)}`;
    if (innerHeight >= 80) try { window.parent.__tanachSplit.at(chapterHash(at.s, at.c, at.v || null)); } catch {}
  }
  function paneBoot() {
    document.body.classList.add("pane");
    // (its scrolling is its own: reaching its top or end doesn't scroll the page beside — the owner, 13 Dec 2026)
    document.documentElement.style.overscrollBehavior = "contain"; document.body.style.overscrollBehavior = "contain";
    const opts = INDEX.sections.map((sec) => `<optgroup label="${esc(sec.he || sec.en)}">${sec.groups.flatMap((g) => g.books).map((sl) => `<option value="${sl}">${esc(book(sl).he)}</option>`).join("")}</optgroup>`).join("");
    $(".topbar").insertAdjacentHTML("beforeend", `<div class="pane-bar">
        <button type="button" class="pane-btn pane-back" id="paneBack" title="Back to the sefer"><svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M12.5 4.5L7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="he">חזרה</span></button>
        <div class="pane-sels" dir="rtl">
          <label class="pane-sel pane-s"><span class="he" id="paneSV">ספר</span><select id="paneS" aria-label="Sefer">${opts}</select></label>
          <button type="button" class="pane-sel pane-c" id="paneC" aria-haspopup="dialog" aria-label="Perek" title="Choose a perek"><span class="he" id="paneCV">פרק</span></button>
          <label class="pane-sel"><span class="he" id="paneVV">פסוק</span><select id="paneV" aria-label="Pasuk"></select></label>
        </div>
        <span class="pane-sp"></span>
        <button type="button" class="pane-btn" id="paneCopy" aria-pressed="false" title="Copy mode — tap pesukim and meforshim to copy them" aria-label="Copy mode"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 5.5v-1a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 0 4 4.5V13a1.5 1.5 0 0 0 1.5 1.5h1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
        <button type="button" class="pane-btn" id="paneFull" title="Full screen — this pasuk in Pages" aria-label="Full screen">${iconFull}</button>
        <button type="button" class="pane-btn" id="paneShrink" title="Back beside the page" aria-label="Back beside the page" hidden>${iconShrink}</button>
        <button type="button" class="pane-btn pane-x" id="paneClose" title="Close" aria-label="Close">${iconX}</button>
      </div>`);
    const go = (h) => { if (location.hash === h) route(); else location.hash = h; };
    $("#paneS").addEventListener("change", (e) => { e.target.blur(); go(chapterHash(e.target.value, 1)); });
    // the perek: the site's own perek picker (boxes, and the parshiot's brackets over them — the owner, 13 Dec 2026)
    $("#paneC").addEventListener("click", () => openPicker($("#paneS").value));
    $("#paneV").addEventListener("change", (e) => { e.target.blur(); const sl = $("#paneS").value, c = +$("#paneC").dataset.c || 1, v = +e.target.value; if (readerState && (readerState.slug === sl || PG)) goToPlace(sl, c, v); else go(chapterHash(sl, c, v)); });
    $("#paneBack").addEventListener("click", () => closePages());
    // full screen: minimise and close at the bar's left, where the site's name is (so the middle stays in the middle)
    const acts = $(".tb-left");
    if (acts) {
      acts.insertAdjacentHTML("afterbegin", `<span class="pane-fullbtns"><button type="button" class="icon-btn" id="paneShrink2" title="Back to the split screen" aria-label="Back to the split screen">${$("#paneShrink").innerHTML}</button><button type="button" class="icon-btn" id="paneClose2" title="Close" aria-label="Close">${$("#paneClose").innerHTML}</button></span>`);
      $("#paneShrink2").addEventListener("click", () => $("#paneShrink").click());
      $("#paneClose2").addEventListener("click", () => $("#paneClose").click());
    }
    // copy mode, here in the pane: the site's own (its bar at the pane's foot)
    const cmb = $("#copyModeBtn"), pcb = $("#paneCopy");
    if (cmb && pcb) {
      pcb.addEventListener("click", () => cmb.click());
      const sync = () => pcb.setAttribute("aria-pressed", cmb.getAttribute("aria-pressed") || "false");
      new MutationObserver(sync).observe(cmb, { attributes: true, attributeFilter: ["aria-pressed"] }); sync();
    }
    $("#paneFull").addEventListener("click", () => paneFull(true));
    $("#paneShrink").addEventListener("click", () => paneFull(false));
    $("#paneClose").addEventListener("click", () => { try { window.parent.__tanachSplit.close(); } catch {} });
    window.__tanachPane = { go: (x) => paneGo(x), setFull: (on) => paneFull(on, true) };
    // a dvar Torah, a sheet, your favourites … opened from the pane open on the main page (the pane is the Tanach)
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]'); if (!a) return;
      const h = a.getAttribute("href"), v = parseRoute(h).view;
      if (/^(chapter|parsha|home)$/.test(v) || h === "#") return;
      e.preventDefault(); e.stopPropagation(); closeDvarPopup();
      try { window.parent.location.hash = h; if (PANE_FULL) window.parent.__tanachSplit.close(); } catch {}
    }, true);
    // the main page's changes (a favourite, a sheet …): taken in, nothing drawn again
    window.addEventListener("storage", (e) => { if (!e.key || !e.key.startsWith("tanach:")) return; const k = e.key.slice(7); if (SYNCED[k] && k !== "settings") cloudTookIn([k], true); });
    let st = null; try { st = window.parent.__tanachSplit.ready(); } catch {}
    if (st && st.full) { PANE_FULL = true; document.body.classList.add("pane-full"); paneBtns(); }
    if (st && st.target) { const h = paneTarget(st.target); if (location.hash !== h) history.replaceState(null, "", location.pathname + location.search + h); }
    else settings.view = "scroll";
    if (!location.hash || location.hash === "#") history.replaceState(null, "", location.pathname + location.search + chapterHash(ORDER[0], 1));
  }
  // for checking the phrase matching from tests (no effect on the page)
  window.__tanachDebug = { cloudTookIn, findSources, srcPopup, commParts, commUnits, splitPhrases, alignPhrases, alignComment, sentencesOf, extractDH, heComm, boldSeq, unB, loadLex, lexMatrix, setLexW: (w) => { LEX_W = w; } };
  async function boot() {
    applySettings();
    wireChrome(); wireSplitBtn(); splitSize();
    $("#app").innerHTML = `<div class="loading">טוען…</div>`;
    try { INDEX = await fetchJSON("data/index.json"); }
    catch (e) { $("#app").innerHTML = `<div class="error-box"><p>Couldn't load the Tanach index.</p></div>`; return; }
    ORDER = INDEX.sections.flatMap((s) => s.groups.flatMap((g) => g.books));
    buildMarks();
    buildSedarim();
    OFF.init = PANE ? Promise.resolve() : initOffline();
    if (PANE) paneBoot();
    const back = takePlace();
    if (back) { pendingAnchor = { s: back.s, c: back.c, v: back.v, top: back.top, back: true }; suppressOpen = true; restoreSel = back.sel || null; }
    route();
  }
  boot();
})();
