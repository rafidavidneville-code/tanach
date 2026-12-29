/* Gemara — the Bavli with Rashi and Tosfos, read and learnt the way Mercava does (the owner, 29 Dec 2026).

   The words are the site's (data/gemara, built by tools/build_gemara.py); every stage and every translation is yours:
   highlight words → Translation / stage → write it (the literal words in bold, the explanation in grey between them), or
   don't → tap the kind of stage. Each Rashi and each Tosfos is a stage by itself; tapping the Gemara does something only
   on an amud that has been divided.

   A stage: { id, m, ty, en, ps: [{ d, l, a, b }], t, u, fav }
     m    masechet · d amud ("2a") · l lane: "g" the Gemara, "r3" / "t0" a Rashi / Tosfos by its number on the amud
     a, b the letters it covers, counted in its lane (vowels, points and spaces don't count: nikud on or off is the same)
     en   your translation: <b>literal</b>, plain = explanation, <br>
     ps   more than one part when it runs over to the next amud
   Kept in this browser (IndexedDB, a chunk for every ten amudim, as the text is) and, signed in, in your account
   (users/<uid>/tanach/z-gem-<masechet>_<n>), merged stage by stage. */
(() => {
  "use strict";
  window.TanachGemara = (A) => {
    const { $, $$, esc, settings, saveSettings, toast, plainGem, store, writeClipboard, htmlToText, sheetMenu, confirmInline, PANE } = A;
    const app = () => $("#app");
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    /* ───────── the text ───────── */
    let IDX = null, idxP = null;
    const files = new Map();
    const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status + " " + u); return r.json(); });
    const index = () => (IDX ? Promise.resolve(IDX) : idxP || (idxP = getJSON("data/gemara/index.json").then((d) => (IDX = d)).catch((e) => { idxP = null; throw e; })));
    const M = (m) => IDX.m[m];
    const num = (d) => (parseInt(d, 10) - 1) * 2 + (/b$/.test(d) ? 1 : 0);
    const amud = (n) => `${(n >> 1) + 1}${n & 1 ? "b" : "a"}`;
    const has = (m, n) => !!M(m) && n >= num(M(m).from) && n <= num(M(m).to);
    const fileNo = (m, d) => Math.floor((num(d) - num(M(m).from)) / IDX.per);
    const chunkKey = (m, d) => `${m}_${fileNo(m, d)}`;
    async function amudData(m, d) {
      const u = `data/gemara/${m}/${fileNo(m, d)}.json`;
      if (!files.has(u)) {
        files.set(u, getJSON(u).catch((e) => { files.delete(u); throw e; }));
        for (const k of files.keys()) { if (files.size <= 6) break; if (k !== u) files.delete(k); }
      }
      return (await files.get(u))[d];
    }
    const dafHe = (d) => `${plainGem(parseInt(d, 10))}${/b$/.test(d) ? ":" : "."}`;
    const nameHe = (m, d) => `${M(m).he} ${dafHe(d)}`;
    const nameEn = (m, d) => `${M(m).en} ${d}`;
    const hash = (m, d) => `#gemara-${m}-${d}`;
    const ORD = "ראשון|שני|שלישי|רביעי|חמישי|ששי|שביעי|שמיני|תשיעי|עשירי|אחד עשר|שנים עשר|שלשה עשר|ארבעה עשר|חמשה עשר|ששה עשר|שבעה עשר|שמונה עשר|תשעה עשר|עשרים|עשרים ואחד|עשרים ושנים|עשרים ושלשה|עשרים וארבעה".split("|");
    // the perek an amud opens in (one that begins further down it is the next)
    const perekOf = (m, d) => { const n = num(d); let p = M(m).per[0]; for (const x of M(m).per) if (num(x[3]) < n || (num(x[3]) === n && x[5] === 0)) p = x; return p; };

    /* ───────── what is yours: settings ───────── */
    const DEF = { nikud: true, punct: true, en: true, colors: true, rashi: true, link: true };
    const G = () => (settings.gem && typeof settings.gem === "object" ? settings.gem : (settings.gem = {}));
    const opt = (k) => (G()[k] === undefined ? DEF[k] : G()[k]);
    const setOpt = (k, v) => { settings.gem = Object.assign({}, G(), { [k]: v }); saveSettings(); };
    // (the layout and the size are each device's own — and the split screen's; with nothing chosen, the daf where there's room for it)
    const DEVK = PANE ? "tanach:gemdev-pane" : "tanach:gemdev";
    const dev = (() => { try { return JSON.parse(localStorage.getItem(DEVK) || "{}"); } catch { return {}; } })();
    const setDev = (k, v) => { dev[k] = v; try { localStorage.setItem(DEVK, JSON.stringify(dev)); } catch {} };
    const viewOf = () => dev.view || (((app() && app().clientWidth) || innerWidth) < 600 ? "text" : "daf");
    const sizeOf = () => dev.size || 1;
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
    const tx = async (mode, f, fall) => {
      const db = await openDB(); if (!db) return fall();
      return new Promise((res) => {
        try { const t = db.transaction("chunks", mode), q = f(t.objectStore("chunks")); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => res(fall()); } catch { res(fall()); }
      });
    };
    const LS = "tanach:gem:";
    const dbGet = (k) => tx("readonly", (s) => s.get(k), () => { try { return JSON.parse(localStorage.getItem(LS + k) || "null"); } catch { return null; } });
    const dbPut = (k, v) => tx("readwrite", (s) => s.put(v, k), () => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch {} });
    const dbKeys = () => tx("readonly", (s) => s.getAllKeys(), () => Object.keys(localStorage).filter((k) => k.startsWith(LS)).map((k) => k.slice(LS.length))).then((l) => l || []);
    async function chunk(k) {
      if (CH.has(k)) return CH.get(k);
      const v = (await dbGet(k)) || {}; if (CH.has(k)) return CH.get(k);
      const c = { items: v.items || {}, tomb: v.tomb || {}, seen: v.seen || "", dirty: !!v.dirty, who: v.who || "" };
      CH.set(k, c); return c;
    }
    const bc = (() => { try { return new BroadcastChannel("tanach-gemara"); } catch { return null; } })();
    if (bc) bc.onmessage = async (e) => { const k = e.data && e.data.k; if (!k) return; CH.delete(k); if (cur && cur.keys.includes(k)) { await loadStages(); paint(); } };
    async function keep(k, quiet) { const c = CH.get(k); if (!c) return; await dbPut(k, { items: c.items, tomb: c.tomb, seen: c.seen, dirty: c.dirty, who: c.who }); if (bc) bc.postMessage({ k }); if (!quiet) pushSoon(); }
    const homeOf = (st) => chunkKey(st.m, st.ps[0].d);
    // put in / taken out: [stage, …] and ids gone; `u` set, so that the newest copy wins between devices
    async function write(puts, dels = []) {
      const ks = new Set(), now = Date.now();
      for (const st of dels) { const k = homeOf(st), c = await chunk(k); delete c.items[st.id]; c.tomb[st.id] = now; c.dirty = true; ks.add(k); }
      for (const st of puts) { const k = homeOf(st), c = await chunk(k); st.u = now; c.items[st.id] = st; delete c.tomb[st.id]; c.dirty = true; ks.add(k); }
      for (const k of ks) await keep(k);
    }
    const newId = () => "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    async function allStages() { const out = []; for (const k of await dbKeys()) out.push(...Object.values((await chunk(k)).items)); return out; }

    /* ───────── and in your account ───────── */
    const C = A.cloud, DOC = (k) => `z-gem-${k}`;
    let pushT = 0, busy = false, told = false;
    const pushSoon = () => { if (PANE || !C.ready()) return; clearTimeout(pushT); pushT = setTimeout(() => sync(), 2500); };
    async function api(path, init = {}) {
      const r = await fetch(C.url() + path, Object.assign({}, init, { headers: Object.assign({ Authorization: `Bearer ${await C.token()}` }, init.body ? { "Content-Type": "application/json" } : {}) }));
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
      const r = merge(c, rm); c.seen = j.updateTime; c.dirty = r.mine; c.who = C.uid(); await keep(k, true); return r.theirs;
    }
    async function pushOne(k) {
      const c = await chunk(k), body = JSON.stringify({ fields: { json: { stringValue: JSON.stringify({ data: c.items, tomb: c.tomb, t: Date.now() }) } } });
      const cond = c.seen ? `currentDocument.updateTime=${encodeURIComponent(c.seen)}` : "currentDocument.exists=false";
      c.dirty = false;
      try { const j = await api(`/${DOC(k)}?updateMask.fieldPaths=json&${cond}`, { method: "PATCH", body }); c.seen = j.updateTime; c.who = C.uid(); await keep(k, true); }
      catch (e) { c.dirty = true; if (e.code === 409 || e.code === 400 || e.code === 404 || e.code === 412) return false; throw e; }   // (changed on another device meanwhile)
      return true;
    }
    async function sync() {
      if (PANE || busy || !C.ready()) return; busy = true;
      let brought = false;
      try {
        const remote = {}; let tok = "";
        do { const j = await api(`?pageSize=300&mask.fieldPaths=v${tok ? `&pageToken=${encodeURIComponent(tok)}` : ""}`).catch((e) => { if (e.code === 404) return {}; throw e; }); for (const d of j.documents || []) { const n = d.name.split("/").pop(); if (n.startsWith("z-gem-")) remote[n.slice(6)] = d.updateTime; } tok = j.nextPageToken || ""; } while (tok);
        const local = await dbKeys(), who = C.uid();
        for (const k of local) { const c = await chunk(k); if (c.who && c.who !== who) { c.seen = ""; c.dirty = true; c.who = who; } }
        for (const k of Object.keys(remote)) { const c = await chunk(k); if (c.seen !== remote[k]) brought = (await pullOne(k)) || brought; }
        for (const k of new Set([...local, ...CH.keys()])) { const c = await chunk(k); if (!c.dirty || (!Object.keys(c.items).length && !Object.keys(c.tomb).length)) continue; if (!(await pushOne(k))) { await pullOne(k).catch(() => { c.seen = ""; }); await pushOne(k); } }
      } catch (e) { console.warn("gemara sync", e.message); if (/PERMISSION_DENIED/.test(e.st || e.message) && !told) { told = true; toast("Your stages are kept on this device — your account didn’t take them"); } }
      busy = false;
      if (brought && cur) { await loadStages(); paint(); }
    }

    /* ───────── the Gemara page: sedarim, masechtot ───────── */
    const YOMI = [["berakhot", 63], ["shabbat", 156], ["eruvin", 104], ["pesachim", 120], ["shekalim", 21], ["yoma", 87], ["sukkah", 55], ["beitzah", 39], ["rosh-hashanah", 34], ["taanit", 30], ["megillah", 31], ["moed-katan", 28], ["chagigah", 26], ["yevamot", 121], ["ketubot", 111], ["nedarim", 90], ["nazir", 65], ["sotah", 48], ["gittin", 89], ["kiddushin", 81], ["bava-kamma", 118], ["bava-metzia", 118], ["bava-batra", 175], ["sanhedrin", 112], ["makkot", 23], ["shevuot", 48], ["avodah-zarah", 75], ["horayot", 13], ["zevachim", 119], ["menachot", 109], ["chullin", 141], ["bekhorot", 60], ["arakhin", 33], ["temurah", 33], ["keritot", 27], ["meilah", 36], ["niddah", 72]];
    // the daf of the day (the 14th cycle began on 5 January 2020) → [masechet, daf] or null where the Bavli has no Gemara
    function yomi(ymd) {
      let n = Math.round((Date.parse(ymd + "T12:00:00Z") - Date.parse("2020-01-05T12:00:00Z")) / 864e5) % 2711; if (n < 0) return null;
      for (const [m, len] of YOMI) { if (n >= len) { n -= len; continue; } const d = n + 2; return m === "meilah" && d > 22 ? (d >= 26 && d <= 33 ? ["tamid", d] : null) : m === "shekalim" ? null : [m, d]; }
      return null;
    }
    const lastDaf = () => { const l = store.get("gemlast", null); return l && IDX.m[l.m] && has(l.m, num(l.d)) ? l : null; };
    const bookmarks = () => store.get("gembm", []).filter((x) => x && IDX.m[x.m]);
    const head = (en, he) => `<div class="section-head"><h2>${esc(en)}</h2><span class="he">${esc(he)}</span></div>`;
    const dafCard = (m, d, extra = "") => `<a class="pcard gem-card" href="${hash(m, d)}"><span class="pc-top"><span class="en">${esc(nameEn(m, d))}</span><span class="he">${esc(nameHe(m, d))}</span></span><span class="gem-card-p he">פרק ${ORD[perekOf(m, d)[0] - 1] || ""} · ${esc(perekOf(m, d)[1])}</span>${extra}</a>`;
    async function renderHome(r) {
      document.title = "Gemara — Tanach Reader"; A.setPicker(null);
      app().innerHTML = `<div class="home gem-home"><section class="hero"><h1>גמרא</h1></section><div class="loading">טוען…</div></div>`;
      try { await index(); } catch { app().innerHTML = `<div class="home gem-home"><section class="hero"><h1>גמרא</h1></section><p class="empty">The Gemara couldn’t be loaded — check the connection and try again.</p></div>`; return; }
      if (A.current().view !== "gemara") return;
      const last = lastDaf(), y = yomi(A.today()), bm = bookmarks();
      app().innerHTML = `<div class="home gem-home">
        <section class="hero">
          <h1>גמרא</h1>
          <p class="sub">Gemara<span class="dot">·</span>Rashi<span class="dot">·</span>Tosfos</p>
          <p class="intro">All of Shas on the daf. The stages and the translation are yours to make — highlight any words to begin.</p>
          <div class="home-tools">
            <button type="button" data-gfind>${A.icons.search}<span>Find a daf</span></button>
            <button type="button" data-gset>${A.icons.settings}<span>Gemara settings</span></button>
          </div>
        </section>
        ${last || y ? `<div class="gem-two">${last ? `<section class="section">${head("Continue learning", "המשך לימוד")}${dafCard(last.m, last.d)}</section>` : ""}${y ? `<section class="section">${head("Daf Yomi", "הדף היומי")}${dafCard(y[0], (y[0] === "tamid" && y[1] === 25 ? "25b" : y[1] + "a"))}</section>` : ""}</div>` : ""}
        ${bm.length ? `<section class="section">${head("Bookmarks", "סימניות")}<div class="gem-bms">${bm.slice().sort((a, b) => (b.t || 0) - (a.t || 0)).map((x) => `<span class="gem-bm"><a href="${hash(x.m, x.d)}"><span class="en">${esc(nameEn(x.m, x.d))}</span><span class="he">${esc(nameHe(x.m, x.d))}</span></a><button type="button" data-unbm="${x.m}|${x.d}" aria-label="Remove the bookmark">✕</button></span>`).join("")}</div></section>` : ""}
        ${IDX.sedarim.map((s) => `<section class="section">${head("Seder " + s.en, "סדר " + s.he)}<div class="gem-ms">${s.m.map((m) => `<button type="button" class="lrow" data-m="${m}"><span class="en">${esc(M(m).en)}</span><span class="he">${esc(M(m).he)}</span></button>`).join("")}</div></section>`).join("")}
      </div>`;
      const root = $(".gem-home");
      root.addEventListener("click", (e) => {
        const m = e.target.closest("[data-m]"); if (m) { openPick(m.dataset.m); return; }
        const u = e.target.closest("[data-unbm]"); if (u) { const [mm, d] = u.dataset.unbm.split("|"); store.set("gembm", store.get("gembm", []).filter((x) => !(x.m === mm && x.d === d))); u.closest(".gem-bm").remove(); return; }
        if (e.target.closest("[data-gfind]")) { openPick(last ? last.m : null); return; }
        if (e.target.closest("[data-gset]")) A.openSettings("gemara");
      });
      if (r && r.m) openPick(r.m);
    }

    /* the popup: a masechet's dapim by its perakim, each daf with its two amudim */
    async function openPick(m) {
      await index();
      let ov = $("#gemPick");
      if (!ov) {
        ov = document.createElement("div"); ov.id = "gemPick"; ov.className = "overlay"; ov.hidden = true;
        ov.innerHTML = `<div class="dialog picker gem-picker" role="dialog" aria-modal="true" aria-labelledby="gemPickT"><div class="dialog-head"><button class="icon-btn back" type="button" data-back aria-label="All masechtot"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><h2 id="gemPickT"></h2><button type="button" class="pk-sw he" data-tan>תנ״ך ›</button><button class="icon-btn" type="button" data-x aria-label="Close">✕</button></div><div class="dialog-body"></div></div>`;
        document.body.append(ov);
        ov.addEventListener("click", (e) => {
          if (e.target === ov || e.target.closest("[data-x]")) { A.closeAllDialogs(); return; }
          if (e.target.closest("[data-back]")) { showAll(); return; }
          if (e.target.closest("[data-tan]")) { A.closeAllDialogs(); A.openPicker(null); return; }
          const b = e.target.closest("[data-m]"); if (b) { showDapim(b.dataset.m); return; }
          if (e.target.closest("a[href]")) A.closeAllDialogs();
        });
      }
      const body = $(".dialog-body", ov), title = $("#gemPickT");
      const showAll = () => {
        $("[data-back]", ov).hidden = true; $("[data-tan]", ov).hidden = false; title.innerHTML = `Choose a masechet <span class="he">בחירת מסכת</span>`;
        body.innerHTML = `<div class="gp-sed">${IDX.sedarim.map((s) => `<div class="gp-s"><div class="col-head"><span class="en">${esc(s.en)}</span><span class="he">${esc(s.he)}</span></div>${s.m.map((x) => `<button type="button" class="lrow${cur && cur.m === x ? " current" : ""}" data-m="${x}"><span class="en">${esc(M(x).en)}</span><span class="he">${esc(M(x).he)}</span></button>`).join("")}</div>`).join("")}</div>`;
        body.scrollTop = 0;
      };
      const showDapim = async (x) => {
        $("[data-back]", ov).hidden = false; $("[data-tan]", ov).hidden = true; title.innerHTML = `${esc(M(x).en)} <span class="he">${esc(M(x).he)}</span>`;
        const done = new Set();
        for (let k = 0; k <= fileNo(x, M(x).to); k++) for (const st of Object.values((await chunk(`${x}_${k}`)).items)) if (st.ps.some((p) => p.l === "g")) for (const p of st.ps) done.add(p.d);
        body.innerHTML = M(x).per.map((p, i) => {
          const a = num(p[3]), z = num(p[4]), cells = [];
          for (let f = a >> 1; f <= z >> 1; f++) {
            const am = [f * 2, f * 2 + 1].filter((n) => n >= a && n <= z);
            const link = (n) => (am.includes(n) ? `<a href="${hash(x, amud(n))}" class="${cur && cur.m === x && num(cur.d) === n ? "current" : ""}${done.has(amud(n)) ? " done" : ""}" title="${esc(nameEn(x, amud(n)))}" aria-label="${esc(nameEn(x, amud(n)))}">${n & 1 ? "ב" : "א"}</a>` : `<i></i>`);
            cells.push(`<span class="gp-daf"><b>${plainGem(f + 1)}</b>${link(f * 2)}${link(f * 2 + 1)}</span>`);
          }
          return `<section class="gp-perek"><h3><span class="he">פרק ${plainGem(i + 1)} · ${esc(p[1])}</span><small>${esc(p[3])}–${esc(p[4])}</small></h3><div class="gp-dapim" dir="rtl">${cells.join("")}</div></section>`;
        }).join("") + (done.size ? `<p class="set-note gp-note"><i class="gp-dot"></i> has stages you made</p>` : "");
        const c = $("a.current", body); if (c) c.scrollIntoView({ block: "center" }); else body.scrollTop = 0;
      };
      A.openDialog("#gemPick"); if (m && M(m)) await showDapim(m); else showAll();
    }

    /* ───────── an amud ───────── */
    let cur = null;                                       // { m, d, data, keys, stages, pieces, act }
    const stripN = /[\u0591-\u05bd\u05bf-\u05c7]/g;
    function words(h) {
      if (!opt("nikud")) h = h.replace(stripN, "");
      if (!opt("punct")) h = h.replace(/(<[^>]+>)|[.,:;?!]|\s[—–](?=\s)|(^|[\s([])״|״(?=[\s)\].,:;?!—]|$)/g, (x, tag, sp) => tag || sp || "");
      return h;
    }
    const SRC = { rashbam: "רשב״ם", mefaresh: "מפרש" };
    const commHTML = (x) => `${x[1] ? `<b class="dh">${x[1]}</b>${/[.:]$/.test(x[1]) ? " " : " – "}` : ""}${x[2]}`;
    const laneBase = (l) => (l === "g" ? cur.data.g.map((h, i) => `<span class="gs" data-n="${i}">${words(h)}</span>`).join(" ") : commHTML(cur.data[l[0]][+l.slice(1)]));
    async function loadStages() {
      if (!cur) return; const { m, d } = cur, keys = [chunkKey(m, d)];
      if ((num(d) - num(M(m).from)) % IDX.per === 0 && num(d) > num(M(m).from)) keys.push(chunkKey(m, amud(num(d) - 1)));
      const l = []; for (const k of keys) l.push(...Object.values((await chunk(k)).items));
      if (!cur || cur.m !== m || cur.d !== d) return;
      cur.keys = keys; cur.stages = l.filter((s) => s.ps.some((p) => p.d === d));
    }
    async function renderDaf(r) {
      A.setPicker(null);
      const pend = cur && cur.pend; const app0 = app();
      if (!$(".gem", app0)) app0.innerHTML = `<div class="gem"><div class="loading" style="padding:60px 0">טוען…</div></div>`;
      let data;
      try { await index(); if (!M(r.m) || !has(r.m, num(r.d))) { app0.innerHTML = `<div class="gem"><p class="empty">There is no such daf.</p></div>`; return; } data = await amudData(r.m, r.d); }
      catch { app0.innerHTML = `<div class="gem"><p class="empty">This daf couldn’t be loaded — check the connection and try again.</p></div>`; return; }
      const now = A.current(); if (now.view !== "daf" || now.m !== r.m || now.d !== r.d) return;
      cur = { m: r.m, d: r.d, data, keys: [], stages: [], pieces: {}, act: null, tab: (A.keptTab && A.keptTab()) || "" };
      await loadStages(); if (!cur || cur.d !== r.d) return;
      document.title = `${nameHe(r.m, r.d)} — גמרא`;
      A.setLabel(`<span class="he">${esc(nameHe(r.m, r.d))}</span>`);
      if (A.shown) A.shown(r.m, r.d);
      if (!PANE) store.set("gemlast", { m: r.m, d: r.d, t: Date.now() });
      draw();
      // what it was opened for: a stage of a favourite, the first one after turning the page with ‹ ›
      if (r.at || pend) setTimeout(() => {
        if (!cur || cur.d !== r.d) return;
        if (pend) { const s = seq(pend.lane); if (s.length) act(pend.dir > 0 ? s[0] : s[s.length - 1], true); }
        else { const st = cur.stages.find((x) => x.id === r.at.toLowerCase()); const p = st && Object.values(cur.pieces).flat().find((x) => x.st === st); if (p) act(p, true); else if (/^[rt]\d+$/.test(r.at) && cur.pieces[r.at]) act(cur.pieces[r.at][0], true); }
      }, 60);
      if (drafted()) setTimeout(() => { if (cur && cur.d === r.d) redraft(); }, 120);
      // the next amud ready
      const n = num(r.d) + 1; if (has(r.m, n)) amudData(r.m, amud(n)).catch(() => {});
    }
    const marked = () => bookmarks().some((x) => x.m === cur.m && x.d === cur.d);
    function draw() {
      const { m, d, data } = cur, v = viewOf(), a = /a$/.test(d), p = perekOf(m, d), n = num(d);
      const lane = (k, he) => { let src = ""; const list = data[k]; return `<div class="dt dt-${k}" lang="he">${list.map((x, i) => { const s = x[3] || ""; const lab = k === "r" && s !== src && (i || s) ? `<span class="gsrc">${SRC[s] || "רש״י"}</span> ` : ""; src = s; return `${lab}<span class="gc" data-l="${k}${i}" data-n="${x[0]}"></span>`; }).join(" ")}${list.length ? "" : v === "text" ? `<p class="empty he">אין ${he} בעמוד זה</p>` : ""}</div>`; };
      const rName = data.r.length && data.r.every((x) => x[3]) ? SRC[data.r[0][3]] : "רש״י";
      const tg = (k, he, en) => `<button type="button" class="gt${opt(k) ? " on" : ""}" data-o="${k}" aria-pressed="${!!opt(k)}"><span class="he">${he}</span><small>${en}</small></button>`;
      app().innerHTML = `<div class="gem gem-${v}${opt("rashi") ? "" : " rashi-off"}${opt("colors") ? " colors" : ""}" data-m="${m}" data-d="${d}">
        <div class="gem-tools" role="toolbar" aria-label="This page">
          ${tg("nikud", "ניקוד", "Nikud")}${tg("en", "תרגום", "English")}${tg("colors", "צבעים", "Stages")}
          <span class="gt-seg" role="group" aria-label="Layout"><button type="button" data-v="daf" class="${v === "daf" ? "on" : ""}"><span class="gt-w">צורת ה</span>דף</button><button type="button" data-v="text" class="${v === "text" ? "on" : ""}">טקסט</button></span>
          <span class="gt-seg" role="group" aria-label="Size"><button type="button" data-z="-1" aria-label="Smaller">א−</button><button type="button" data-z="1" aria-label="Larger">א+</button></span>
          <button type="button" class="gt gt-bm${marked() ? " on" : ""}" data-bm aria-pressed="${marked()}" aria-label="Bookmark" title="Bookmark this amud">${A.icons.bookmark}</button>
        </div>
        ${v === "text" ? `<div class="gem-tabs" role="tablist">${[["g", "גמרא"], ["r", rName], ["t", "תוספות"]].map(([k, h]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === (cur.tab || "g")}">${h}</button>`).join("")}</div>` : ""}
        <div class="daf-page${a ? " am-a" : " am-b"}" data-tab="${cur.tab || "g"}">
          <div class="daf-head he"><span>${esc(p[1])}</span><span>פרק ${ORD[p[0] - 1] || plainGem(p[0])}</span><span>${esc(M(m).he)}</span><span class="dh-n">${plainGem(parseInt(d, 10))}${a ? "" : " ע״ב"}</span></div>
          <div class="daf-scroll"><div class="daf-fit"><div class="daf">
            <div class="dl dl-g"><i class="sp tp"></i><i class="sp sr"></i><i class="sp sl"></i><div class="dt dt-g" lang="he">${data.g.length ? "" : `<span class="empty">${m === "nazir" ? "אין גמרא בעמוד זה" : ""}</span>`}</div></div>
            <div class="dl dl-r"><i class="sp tp"></i><i class="sp md"></i><i class="sp nd"></i>${lane("r", "רש״י")}</div>
            <div class="dl dl-t"><i class="sp tp"></i><i class="sp md"></i><i class="sp nd"></i>${lane("t", "תוספות")}</div>
          </div></div></div>
        </div>
        <nav class="gem-nav" aria-label="Amudim"><a class="gn-b${has(m, n + 1) ? "" : " off"}" ${has(m, n + 1) ? `href="${hash(m, amud(n + 1))}"` : ""} title="Next amud">‹ <span class="he">${has(m, n + 1) ? dafHe(amud(n + 1)) : "הבא"}</span></a><button type="button" class="gn-c he" data-pick>${esc(nameHe(m, d))} <i>▾</i></button><a class="gn-b${has(m, n - 1) ? "" : " off"}" ${has(m, n - 1) ? `href="${hash(m, amud(n - 1))}"` : ""} title="Previous amud"><span class="he">${has(m, n - 1) ? dafHe(amud(n - 1)) : "הקודם"}</span> ›</a></nav>
      </div>`;
      const root = $(".gem");
      root.style.setProperty("--gz", sizeOf()); snug(root);
      paint(); layout(); wire(root); closeStrip(); watch(root);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (root.isConnected) layout(); });
    }

    /* ── letters: a place in a lane is how many letters come before it ── */
    const isL = (c) => c >= "\u05d0" && c <= "\u05ea";
    function letters(el) {
      const list = []; let n = 0, t; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while ((t = w.nextNode())) { let c = 0; for (const ch of t.data) if (isL(ch)) c++; list.push({ t, a: n, c }); n += c; }
      return { list, n };
    }
    const laneEl = (l) => (l === "g" ? $(".gem .dt-g") : $(`.gem .gc[data-l="${l}"]`));
    // where letter k begins; where the k-th letter ends, with its vowels and the point after it
    function atStart(L, k) { for (const x of L.list) if (x.c && k < x.a + x.c) { let n = x.a; for (let i = 0; i < x.t.data.length; i++) if (isL(x.t.data[i])) { if (n === k) return { t: x.t, o: i }; n++; } } return null; }
    function atEnd(L, k) { for (const x of L.list) if (x.c && k <= x.a + x.c) { let n = x.a; const s = x.t.data; for (let i = 0; i < s.length; i++) if (isL(s[i])) { n++; if (n === k) { let j = i + 1; while (j < s.length && /[\u0591-\u05c7׳״'".,:;?!)\]]/.test(s[j])) j++; return { t: x.t, o: j }; } } } return null; }
    function countTo(lane, node, off) { const r = document.createRange(); r.selectNodeContents(lane); r.setEnd(node, off); let n = 0; for (const c of r.toString()) if (isL(c)) n++; return n; }
    // out to whole words
    function wholeWords(L, a, b) {
      let s = "", map = []; for (const x of L.list) { for (const ch of x.t.data) { if (isL(ch)) map.push(s.length); s += ch; } }
      const sep = /[\s—–\u05be]/; let i = map[a], j = map[b - 1]; if (i == null || j == null) return [a, b];
      while (i > 0 && !sep.test(s[i - 1])) i--; while (j < s.length - 1 && !sep.test(s[j + 1])) j++;
      const lo = map.findIndex((k) => k >= i); let hi = lo; while (hi < map.length && map[hi] <= j) hi++; return [lo, hi];
    }
    function wrap(el, a, b, cls, attrs) {
      const L = letters(el), s = atStart(L, a), e = atEnd(L, b); if (!s || !e) return;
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
    /* the pieces of a lane: your stages in it and, once it has any, what lies between them. A Rashi or a Tosfos with no
       stages of its own is one piece — one stage by itself */
    function piecesOf(l, n) {
      const ps = [];
      for (const st of cur.stages) st.ps.forEach((p, k) => { if (p.d === cur.d && p.l === l && p.a < n) ps.push({ l, a: p.a, b: Math.min(p.b, n), st, k }); });
      ps.sort((x, y) => x.a - y.a);
      if (!ps.length) return l === "g" ? [] : [{ l, a: 0, b: n, st: null, whole: true }];
      const out = []; let at = 0;
      for (const p of ps) { if (p.a > at) out.push({ l, a: at, b: p.a, st: null, gap: true }); if (p.b > at) { p.a = Math.max(p.a, at); out.push(p); at = p.b; } }
      if (at < n) out.push({ l, a: at, b: n, st: null, gap: true });
      return out;
    }
    function paintLane(l) {
      const el = laneEl(l); if (!el || !(l !== "g" || cur.data.g.length)) return;
      el.innerHTML = laneBase(l); const n = letters(el).n; el._n = n;
      const ps = (cur.pieces[l] = piecesOf(l, n));
      ps.forEach((p, i) => { p.i = i; p.key = `${l}.${i}`; });
      if (ps.length === 1 && ps[0].whole) { el.dataset.k = ps[0].key; el.removeAttribute("style"); return; }
      delete el.dataset.k;
      for (const p of ps.slice().reverse()) { const t = p.st && typeOf(p.st.ty); wrap(el, p.a, p.b, p.st ? `st${t ? " ty" : ""}` : "gap", Object.assign({ "data-k": p.key }, t ? { style: `--c:${t.c}` } : {})); }
    }
    function paint() {
      if (!cur || !$(".gem .daf")) return;
      const was = cur.act; cur.pieces = {};
      paintLane("g"); cur.data.r.forEach((_, i) => paintLane("r" + i)); cur.data.t.forEach((_, i) => paintLane("t" + i));
      if (was) { const p = Object.values(cur.pieces).flat().find((x) => (was.st ? x.st && x.st.id === was.st.id && x.k === was.k : x.l === was.l && x.a === was.a)); if (p) act(p); else closeStrip(); }
    }

    /* ───────── צורת הדף: the Gemara in the middle, Rashi on the inside, Tosfos on the outside, each filling the space the
       others leave (three layers, each kept out of the others' room by floats; the heights found by measuring) ───────── */
    function layout() {
      const root = $(".gem"); if (!root) return;
      const daf = $(".daf", root); if (!daf) return;
      const box = $(".daf-scroll", root), fitEl = $(".daf-fit", root);
      if (!root.classList.contains("gem-daf")) { daf.removeAttribute("style"); fitEl.removeAttribute("style"); box.classList.remove("wide"); return; }
      const mid0 = box.scrollWidth > box.clientWidth + 2 ? (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth : 0.5, avail = box.clientWidth, z = sizeOf(), W0 = 700, W = Math.max(avail, z > 1 && avail < W0 ? Math.min(W0, avail * z) : avail < 560 ? W0 : avail);
      const fit = avail < 560 ? Math.min(1, (avail * Math.max(1, z)) / W0) : 1, w = avail < 560 ? W0 : W;
      const f = Math.max(14.5, Math.min(21, w / 43)) * (avail < 560 ? 1 : z), fs = f * 0.76, lg = Math.round(f * (opt("nikud") ? 1.62 : 1.45)), ls = Math.round(fs * 1.5);
      const gap = Math.round(w * 0.022), side = Math.round(w * 0.245);
      daf.style.cssText = `width:${w}px;--f:${f}px;--fs:${fs}px;--lg:${lg}px;--ls:${ls}px;` + (fit < 1 ? `transform:scale(${fit});transform-origin:0 0;` : "");
      const right = $(".daf-page", root).classList.contains("am-a") ? "r" : "t";        // (Rashi is always on the inside of the page)
      const lay = (k) => { const el = $(`.dl-${k}`, daf); return { el, k, tp: $(".tp", el), md: $(".md", el), nd: $(".nd", el), dt: $(".dt", el), has: cur.data[k].length > 0, side: k === right ? "left" : "right" }; };
      const R = lay("r"), T = lay("t"), Gm = $(".dl-g", daf), gt = $(".dt", Gm), INF = 60000;
      const put = (el, fl, wd, h) => { el.style.cssText = `float:${fl};clear:${fl};width:${wd}px;height:${Math.max(0, h)}px;`; };
      const comm = (x, top, mid, end) => { put(x.tp, x.side, w / 2 + gap / 2, top); put(x.md, x.side, w - side, mid); put(x.nd, x.side, w / 2 + gap / 2, end); return x.has ? x.dt.offsetHeight : 0; };
      const main = (top, hr, ht) => { const a = right === "r" ? hr : ht, b = right === "r" ? ht : hr; put($(".tp", Gm), "right", w, top ? top + gap * 0.5 : 0); put($(".sr", Gm), "right", side + gap, a); put($(".sl", Gm), "left", side + gap, b); return gt.offsetHeight; };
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
      const h = Math.max(mE, rE, tE) + 6; daf.style.height = h + "px";
      // (what keeps a room free is no longer than the page itself)
      for (const dl of $$(".dl", daf)) { let left = h; const g0 = dl === Gm; for (const x of $$(".sp", dl)) { const n = Math.min(parseFloat(x.style.height) || 0, Math.max(0, left)); x.style.height = n + "px"; if (!g0 || x.classList.contains("tp")) left -= n; } }
      // (on a phone the whole page is made smaller; larger than the screen, it is moved sideways — its middle kept in the middle)
      fitEl.style.cssText = fit < 1 || w > avail ? `width:${Math.round(w * fit)}px;height:${Math.ceil(h * fit) + 2}px;` : "";
      const wide = w * fit > avail + 2; box.classList.toggle("wide", wide); if (wide) box.scrollLeft = mid0 * box.scrollWidth - box.clientWidth / 2;
    }
    // laid out again when the room for it changes (the screen turned, the split screen opened or its bar moved)
    let ro = null, roT = 0;
    const snug = (root) => { const w = root.clientWidth; root.classList.toggle("snug", w < 720); root.classList.toggle("tight", w < 500); root.classList.toggle("tighter", w < 376); };
    function watch(root) {
      if (!window.ResizeObserver) return; if (ro) ro.disconnect(); let was = root.clientWidth;
      ro = new ResizeObserver(() => { if (!root.isConnected) { ro.disconnect(); return; } if (Math.abs(root.clientWidth - was) < 2) return; was = root.clientWidth; snug(root); clearTimeout(roT); roT = setTimeout(() => { if (!cur || !root.isConnected) return; if (!dev.view && !root.classList.contains("gem-" + viewOf())) draw(); else layout(); }, 90); });
      ro.observe(root);
    }

    /* ───────── tapping ───────── */
    function pieceAt(e) {
      const el = e.target.closest(".st, .gap, .gc[data-k]"); if (!el || !el.dataset.k) return null;
      const [l, i] = el.dataset.k.split("."); return (cur.pieces[l] || [])[+i] || null;
    }
    function wire(root) {
      const daf = $(".daf-page", root);
      daf.addEventListener("click", (e) => {
        if (e.target.closest("a, button")) return;
        const s = getSelection(); if (s && !s.isCollapsed) return;
        const p = pieceAt(e); if (!p || (cur.act && cur.act.key === p.key)) { closeStrip(); return; }
        act(p);
      });
      root.addEventListener("click", (e) => {
        const b = e.target.closest("button"); if (!b || !root.contains(b)) return;
        if (b.dataset.o) { setOpt(b.dataset.o, !opt(b.dataset.o)); redraw(b.dataset.o); return; }
        if (b.dataset.v) { setDev("view", b.dataset.v); cur.tab = "g"; draw(); return; }
        if (b.dataset.z) { setDev("size", Math.round(Math.max(0.8, Math.min(1.9, sizeOf() + b.dataset.z * 0.1)) * 10) / 10); root.style.setProperty("--gz", sizeOf()); layout(); return; }
        if (b.hasAttribute("data-bm")) { const l = store.get("gembm", []), on = marked(); store.set("gembm", on ? l.filter((x) => !(x.m === cur.m && x.d === cur.d)) : l.concat({ m: cur.m, d: cur.d, t: Date.now() })); b.classList.toggle("on", !on); b.setAttribute("aria-pressed", String(!on)); toast(on ? "Bookmark removed" : "Bookmarked"); return; }
        if (b.dataset.tab) { tab(b.dataset.tab); return; }
        if (b.hasAttribute("data-pick")) openPick(cur.m);
      });
      // a swipe across turns the amud (the next one to the left, as in the sefer)
      let x0 = null, y0 = 0, t0 = 0;
      daf.addEventListener("touchstart", (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
      daf.addEventListener("touchend", (e) => {
        if (x0 == null || Date.now() - t0 > 600) return; const dx = e.changedTouches[0].clientX - x0, dy = Math.abs(e.changedTouches[0].clientY - y0); x0 = null;
        const s = getSelection(); if ((s && !s.isCollapsed) || Math.abs(dx) < 90 || dy > 45 || (window.visualViewport && visualViewport.scale > 1.05) || $(".daf-scroll.wide", root)) return;
        turn(dx > 0 ? 1 : -1);
      }, { passive: true });
    }
    const turn = (dir, pend) => { const n = num(cur.d) + dir; if (!has(cur.m, n)) return false; if (pend) cur.pend = { lane: pend, dir }; location.hash = hash(cur.m, amud(n)); return true; };
    function tab(k) { cur.tab = k; const pg = $(".daf-page"); if (pg) pg.dataset.tab = k; $$(".gem-tabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === k))); }
    // a setting changed: the words again, or only how they look
    function redraw(k) {
      if (!cur || !$(".gem")) return; const y = scrollY, a = cur.act;
      if (k === "colors" || k === "en") { $(".gem").classList.toggle("colors", !!opt("colors")); $$(`.gem-tools [data-o]`).forEach((b) => { b.classList.toggle("on", !!opt(b.dataset.o)); b.setAttribute("aria-pressed", String(!!opt(b.dataset.o))); }); if (a) act(a); return; }
      draw(); window.scrollTo(0, y); if (a) { const p = (cur.pieces[a.l] || []).find((x) => x.a === a.a); if (p) act(p); }
    }
    const seq = (lane) => { const k = lane[0]; return (k === "g" ? cur.pieces.g || [] : cur.data[k].flatMap((_, i) => cur.pieces[k + i] || [])).filter((p) => p.st || p.whole); };

    /* ───────── the strip under the page: your translation of the piece tapped, ‹ the next and the one before › ───────── */
    function closeStrip() { const s = $("#gemStrip"); if (s) s.remove(); if (cur) cur.act = null; $$(".gem .on-piece").forEach((x) => x.classList.remove("on-piece")); $$(".gem .rel").forEach((x) => x.classList.remove("rel")); if (window.CSS && CSS.highlights) CSS.highlights.delete("gemrel"); document.body.classList.remove("gem-open"); }
    const heOf = (p) => {                                   // the words of a piece on this amud
      const L = letters(laneEl(p.l)), s = atStart(L, p.a), e = atEnd(L, p.b); if (!s || !e) return "";
      const r = document.createRange(); r.setStart(s.t, s.o); r.setEnd(e.t, e.o); return r.toString().replace(/\s+/g, " ").trim();
    };
    // (the words of its parts on other amudim, there before Copy is tapped: an iPad copies only within the tap)
    const ready = (l) => l.forEach((p) => p.st && p.st.ps.length > 1 && p.st.ps.forEach((x) => { if (x.d !== cur.d) amudData(p.st.m, x.d).catch(() => {}); }));
    async function heFull(p) { return !p.st || p.st.ps.length < 2 ? heOf(p) : heParts(p.st); }      // …and of its parts on other amudim
    async function heParts(st) {
      const out = []; for (const x of st.ps) {
        const data = await amudData(st.m, x.d), el = document.createElement("div"); el.innerHTML = x.l === "g" ? data.g.map((h) => words(h)).join(" ") : commHTML(data[x.l[0]][+x.l.slice(1)]);
        const L = letters(el), s = atStart(L, x.a), e = atEnd(L, x.b); if (!s || !e) continue; const r = document.createRange(); r.setStart(s.t, s.o); r.setEnd(e.t, e.o); out.push(r.toString().replace(/\s+/g, " ").trim());
      }
      return out.join(" ");
    }
    const laneName = (l) => (l === "g" ? "גמרא" : l[0] === "t" ? "תוספות" : SRC[cur.data.r[+l.slice(1)][3]] || "רש״י");
    /* a comment's own words in the Gemara: its dibbur hamatchil, looked for in the piece of Gemara it is on */
    function gemWordsOf(l) {
      const x = cur.data[l[0]][+l.slice(1)], g = laneEl("g"); if (!x || !g) return null;
      const seg = (n) => $(`.gs[data-n="${n}"]`, g), L = letters(g), el = seg(x[0]); if (!el) return null;
      const first = L.list.find((y) => el.contains(y.t)); let end = first ? first.a : 0; const start = end;
      for (const y of L.list) if (el.contains(y.t) || (seg(x[0] + 1) || el).contains(y.t)) end = y.a + y.c;
      const all = L.list.map((y) => [...y.t.data].filter(isL).join("")).join("").slice(start, end), bare = (s) => s.replace(/[^א-ת\s]/g, "").split(/\s+/).filter((w) => w && !/^(כו|וכו|וגו|כול)$/.test(w));
      const dh = bare(htmlToText(x[1] || "")); 
      for (const k of [4, 3, 2, 1]) { if (dh.length < k) continue; const t = dh.slice(0, k).join(""); if (t.length < 3) continue; const i = all.indexOf(t); if (i >= 0) return [start + i, start + i + Math.min(all.length - i, dh.join("").length)]; }
      let own = start; for (const y of L.list) if (el.contains(y.t)) own = y.a + y.c;
      return [start, own];
    }
    const relOf = (p) => (p.l !== "g" ? [] : ["r", "t"].flatMap((k) => cur.data[k].map((_, i) => k + i)).filter((l) => { const w = gemWordsOf(l); return w && w[0] < p.b && p.a < w[1]; }));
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
            const l = []; for (const [k, v] of Object.entries(IDX.m)) for (const r of v.per) { const nm = bareP(r[1]), d = A.dafNum(x[2], b, k); if (d && (nm === q || (q.length > 3 && nm.startsWith(q + " ")) || (nm.length > 3 && q.startsWith(nm + " "))) && num(d) >= num(r[3]) && num(d) <= num(r[4])) l.push(k); }
            if (l.includes(m)) mm = m; else if (l.length === 1) mm = l[0];
          } else if (/פ["״]ק$/.test(before)) { const d = A.dafNum(x[2], b, m); if (d && num(d) <= num(M(m).per[0][4])) mm = m; }
        }
        const d = mm && A.dafNum(x[2], b, mm); if (d) out.push({ a: x.index, b: x.index + x[0].length, k: "gem", m: mm, d });
      }
      return out;
    }
    async function refsIn(t, m) {
      if (!/[(\[]/.test(t)) return [];
      const g = dapimIn(t, m).map((x) => Object.assign({ he: nameHe(x.m, x.d) }, x)), p = (await A.pasukRefs(t)).filter((x) => !g.some((y) => y.a < x.b && x.a < y.b));
      const seen = new Set([nameHe(m, cur ? cur.d : "2a")]); return g.concat(p).sort((a, b) => a.a - b.a).filter((x) => !seen.has(x.he) && seen.add(x.he)).slice(0, 12);
    }
    const enHTML = (st) => (st && st.en ? st.en : "");
    const STAR = (on) => `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
    function act(p, bring) {
      if (!cur) return; closeSel();
      $$(".gem .on-piece").forEach((x) => x.classList.remove("on-piece")); $$(".gem .rel").forEach((x) => x.classList.remove("rel"));
      cur.act = p; const st = p.st, t = st && typeOf(st.ty); ready([p]);
      if (viewOf() === "text" && (cur.tab || "g") !== p.l[0]) tab(p.l[0]);
      const els = p.whole ? [laneEl(p.l)] : $$(`.gem [data-k="${p.key}"]`); els.forEach((x) => { x.classList.add("on-piece"); x.style.setProperty("--c", t ? t.c : "var(--gold)"); });
      const rel = opt("link") ? relOf(p) : [];
      if (window.CSS && CSS.highlights) { CSS.highlights.delete("gemrel"); if (p.l !== "g" && opt("link")) { const w = gemWordsOf(p.l), L = w && letters(laneEl("g")), s = w && atStart(L, w[0]), e = w && atEnd(L, w[1]); if (s && e) { const r = document.createRange(); r.setStart(s.t, s.o); r.setEnd(e.t, e.o); CSS.highlights.set("gemrel", new Highlight(r)); } } }
      rel.forEach((l) => { const x = laneEl(l); if (x) x.classList.add("rel"); });
      let bar = $("#gemStrip"); if (!bar) { bar = document.createElement("div"); bar.id = "gemStrip"; bar.className = "gem-strip"; bar.setAttribute("aria-live", "polite"); document.body.append(bar); bar.addEventListener("click", stripTap); }
      document.body.classList.add("gem-open");
      const s = seq(p.l), i = s.indexOf(p), en = enHTML(st), n = num(cur.d);
      const more = st && st.ps.length > 1 ? st.ps.filter((x) => x.d !== cur.d).map((x) => `<a class="gs-over he" href="${hash(cur.m, x.d)}-${st.id}">${num(x.d) > n ? "ממשיך ב" : "מתחיל ב"}דף ${dafHe(x.d)}</a>`).join("") : "";
      const grp = (k, nm) => { const l = rel.filter((x) => x[0] === k); return l.length ? `<button type="button" class="gs-relb he" data-rel="${l[0]}">${nm}${l.length > 1 ? ` ${l.length}` : ""}</button>` : ""; };
      const canGo = (dir) => (i >= 0 && s[i + dir]) || (i < 0 ? s.some((x) => (dir > 0 ? x.a >= p.b : x.b <= p.a)) : has(cur.m, n + dir));
      bar.style.setProperty("--c", t ? t.c : "var(--gold)");
      bar.innerHTML = `<button type="button" class="gs-step" data-step="1" aria-label="The next stage"${canGo(1) ? "" : " disabled"}>‹</button>
        <div class="gs-body">
          <div class="gs-top"><button type="button" class="gs-type${t ? "" : " none"}" data-do="edit" title="${t ? "Change it" : "Choose what it is"}">${t ? typeName(t) : p.gap ? `<span class="he">עוד לא חולק</span>` : `<span class="he">${p.l === "g" ? "שלב" : laneName(p.l)}</span>`}</button>${p.l !== "g" && (t || p.gap) ? `<span class="gs-lane he">${laneName(p.l)}</span>` : ""}${more}${grp("r", "רש״י")}${grp("t", "תוספות")}
            <span class="gs-tools">${p.gap ? "" : `<button type="button" data-do="fav" class="${st && st.fav ? "on" : ""}" aria-pressed="${!!(st && st.fav)}" aria-label="Favourite" title="Favourite">${STAR(st && st.fav)}</button><button type="button" data-do="copy" aria-label="Copy" title="Copy">${A.icons.copy}</button><button type="button" data-do="sheet" aria-label="Add to a sheet" title="Add to a sheet">＋</button>`}<button type="button" data-do="edit" aria-label="Edit" title="Edit">✎</button><button type="button" data-do="x" aria-label="Close" title="Close">✕</button></span></div>
          ${opt("en") ? (en ? `<div class="gs-en" dir="auto">${en}</div>` : `<button type="button" class="gs-none" data-do="edit">${p.gap ? "＋ Make a stage of it" : "＋ Write a translation"}</button>`) : ""}
        </div>
        <button type="button" class="gs-step" data-step="-1" aria-label="The stage before"${canGo(-1) ? "" : " disabled"}>›</button>`;
      if (p.l !== "g") refsIn(heOf(p), cur.m).then((l) => {
        if (!l.length || !cur || cur.act !== p || !bar.isConnected || $(".gs-refs", bar)) return;
        const row = document.createElement("div"); row.className = "gs-refs he"; row.dir = "rtl"; row.innerHTML = l.map((x, i) => `<button type="button" data-ref="${i}" title="Open it beside">${esc(x.he)}</button>`).join(""); bar._refs = l;
        $(".gs-body", bar).append(row);
      }).catch(() => {});
      if (bring) bringIn(els);
      else requestAnimationFrame(() => bringIn(els, true));
    }
    // the piece in sight, above the strip
    function bringIn(els, soft) {
      const el = els[0], bar = $("#gemStrip"); if (!el || !bar) return;
      const box = $(".daf-scroll.wide");                      // (a page larger than a phone's screen: sideways too)
      if (box) { const b = box.getBoundingClientRect(), q = el.getClientRects()[0] || el.getBoundingClientRect(), wd = Math.min(q.width, b.width - 20); if (q.right > b.right - 4 || q.right - wd < b.left + 4) box.scrollBy({ left: q.right - b.right + (b.width - wd) / 2, behavior: soft ? "smooth" : "auto" }); }
      const r = el.getBoundingClientRect(), last = els[els.length - 1].getBoundingClientRect(), top = A.barBottom() + 10, bot = bar.getBoundingClientRect().top - 10;
      if (r.top >= top && Math.min(last.bottom, r.top + 60) <= bot) return;
      window.scrollTo({ top: Math.max(0, scrollY + r.top - top - Math.max(0, (bot - top) * 0.25)), behavior: soft ? "smooth" : "auto" });
    }
    function step(dir) {
      const p = cur.act; if (!p) return; const s = seq(p.l), i = s.indexOf(p);
      const nx = i >= 0 ? s[i + dir] : dir > 0 ? s.find((x) => x.l !== p.l ? false : x.a >= p.b) : s.slice().reverse().find((x) => x.l === p.l && x.b <= p.a);
      if (nx) act(nx, true); else turn(dir, p.l);
    }
    async function stripTap(e) {
      const p = cur && cur.act; if (!p) return;
      const s = e.target.closest("[data-step]"); if (s) { step(+s.dataset.step); return; }
      const rl = e.target.closest("[data-rel]"); if (rl) { const q = (cur.pieces[rl.dataset.rel] || [])[0]; if (q) act(q, true); return; }
      const rf = e.target.closest("[data-ref]"); if (rf) { A.openRef($("#gemStrip")._refs[+rf.dataset.ref]); return; }
      const b = e.target.closest("[data-do]"); if (!b) return;
      const k = b.dataset.do;
      if (k === "x") closeStrip();
      else if (k === "edit") editor(p);
      else if (k === "fav") { const st = p.st ? Object.assign({}, p.st) : blank(p); if (st.fav) delete st.fav; else st.fav = Date.now(); await write([st]); await loadStages(); paint(); if (cur.act == null) { const q = (cur.pieces[p.l] || []).find((x) => x.a === p.a); if (q) act(q); } toast(st.fav ? "Added to favourites" : "Taken out of favourites"); }
      else if (k === "copy") copyPieces([p], opt("en") ? "stages" : "he");
      else if (k === "sheet") sheetMenu(b, [await asSource([p])]);
    }
    const blank = (p) => ({ id: newId(), m: cur.m, ty: "", en: "", ps: [{ d: cur.d, l: p.l, a: p.a, b: p.b }], t: Date.now() });
    document.addEventListener("keydown", (e) => {
      if (!cur || !$(".gem .daf") || e.target.closest("input, textarea, [contenteditable=true], select") || e.metaKey || e.ctrlKey || e.altKey || $(".gem-ed")) return;
      if (e.key === "Escape" && (cur.act || $("#gemSel"))) { closeSel(); closeStrip(); e.preventDefault(); }
      else if (e.key === "ArrowLeft") { if (cur.act) step(1); else turn(1); e.preventDefault(); }
      else if (e.key === "ArrowRight") { if (cur.act) step(-1); else turn(-1); e.preventDefault(); }
    });

    /* ───────── highlighting words ───────── */
    let sel = null, selT = 0;
    function closeSel() { const b = $("#gemSel"); if (b) b.remove(); sel = null; document.body.classList.remove("gem-sel"); }
    // what is highlighted → [{l, a, b}]: in the Gemara one stretch; in Rashi or Tosfos a stretch of each comment it covers
    function readSel() {
      const s = getSelection(); if (!s || s.isCollapsed || !s.rangeCount || !cur) return null;
      const r = s.getRangeAt(0), root = $(".gem .daf"); if (!root) return null;
      const el = (n) => (n.nodeType === 3 ? n.parentElement : n), from = el(r.startContainer).closest(".gem .dt"), to = el(r.endContainer).closest(".gem .dt");
      const dt = from || to; if (!dt || !root.contains(dt)) return null;
      const parts = [], add = (l, n) => {
        const L = letters(n), rn = document.createRange(); rn.selectNodeContents(n);
        if (r.compareBoundaryPoints(Range.START_TO_END, rn) <= 0 || r.compareBoundaryPoints(Range.END_TO_START, rn) >= 0) return;
        let a = n.contains(r.startContainer) ? countTo(n, r.startContainer, r.startOffset) : 0, b = n.contains(r.endContainer) ? countTo(n, r.endContainer, r.endOffset) : L.n;
        if (b > a) { [a, b] = wholeWords(L, a, b); parts.push({ l, a, b }); }
      };
      if (dt.classList.contains("dt-g")) add("g", dt); else $$(".gc", dt).forEach((n) => add(n.dataset.l, n));
      return parts.length ? parts : null;
    }
    const covered = (parts) => parts.flatMap((q) => (cur.pieces[q.l] || []).filter((p) => (p.st || p.whole) && p.a < q.b && q.a < p.b && (Math.min(p.b, q.b) - Math.max(p.a, q.a)) >= Math.min(4, (p.b - p.a) * 0.5)));
    // the last stage of the amud before (words at the top of this one can go on from it)
    async function stageBefore() {
      const n = num(cur.d) - 1; if (!has(cur.m, n)) return null; const d = amud(n); let best = null;
      for (const st of Object.values((await chunk(chunkKey(cur.m, d))).items)) for (const p of st.ps) if (p.d === d && p.l === "g" && (!best || p.b > best.b)) best = { st, b: p.b };
      return best && best.st;
    }
    async function selBar() {
      const parts = readSel(); if (!parts) { closeSel(); return; }
      const one = parts.length === 1, cov = covered(parts), top = one && parts[0].l === "g" && !(cur.pieces.g || []).some((p) => p.st && p.b <= parts[0].a) && parts[0].a < 60;
      const prev = top ? await stageBefore() : null;
      sel = { parts, cov, prev }; ready(cov);
      let b = $("#gemSel"); if (!b) { b = document.createElement("div"); b.id = "gemSel"; b.className = "gem-selbar"; b.setAttribute("role", "toolbar"); b.setAttribute("aria-label", "The words highlighted"); document.body.append(b);
        b.addEventListener("pointerdown", (e) => { b._down = Date.now(); if (e.pointerType === "mouse") e.preventDefault(); }); b.addEventListener("click", selTap); }
      document.body.classList.add("gem-sel");
      const many = cov.length > 1;
      b.innerHTML = `${one ? `<button type="button" class="main" data-s="tr"><span class="he">תרגום / שלב</span><small>${many ? `Join ${cov.length} stages` : "Translation · make stage"}</small></button>` : ""}${prev && !prev.ps.some((p) => p.d === cur.d) ? `<button type="button" data-s="link"><span class="he">המשך השלב הקודם</span><small>Link to stage before</small></button>` : ""}
        ${cov.length ? `<span class="gsb-c"><span class="gsb-l">${A.icons.copy}</span><button type="button" data-s="stages">In stages</button><button type="button" data-s="blocks">In blocks</button><button type="button" data-s="he">Without English</button></span>` : `<button type="button" data-s="he">${A.icons.copy} <small>Copy</small></button>`}
        ${cov.length ? `<button type="button" data-s="fav" aria-label="Favourite">${STAR(cov.every((p) => p.st && p.st.fav))}</button>` : ""}<button type="button" data-s="sheet" title="Add to a sheet">＋ <small>Sheet</small></button>`;
    }
    document.addEventListener("selectionchange", () => {
      if (!cur || !$(".gem .daf")) return; clearTimeout(selT);
      const s = getSelection(), live = s && !s.isCollapsed && s.anchorNode && $(".gem .daf").contains(s.anchorNode);
      selT = setTimeout(() => { const b = $("#gemSel"); if (live) selBar(); else if (b && Date.now() - (b._down || 0) > 700 && !$(".gem-ed")) closeSel(); }, live ? 220 : 260);
    });
    async function selTap(e) {
      const b = e.target.closest("[data-s]"); if (!b || !sel) return; const { parts, cov, prev } = sel, k = b.dataset.s;
      const done = () => { getSelection().removeAllRanges(); closeSel(); };
      if (k === "tr") { done(); editor(null, parts[0]); }
      else if (k === "link" && prev) { done(); await link(prev, parts[0]); }
      else if (k === "stages" || k === "blocks" || k === "he") { if (cov.length && k !== "he") await copyPieces(cov, k); else await copyWords(parts, cov); done(); }
      else if (k === "fav") { const on = cov.every((p) => p.st && p.st.fav), l = cov.map((p) => { const st = p.st ? Object.assign({}, p.st) : blank(p); if (on) delete st.fav; else st.fav = st.fav || Date.now(); return st; }); done(); await write(l); await loadStages(); paint(); toast(on ? "Taken out of favourites" : l.length > 1 ? `${l.length} stages added to favourites` : "Added to favourites"); }
      else if (k === "sheet") { const x = await asSource(cov.length ? cov : parts.map((p) => Object.assign({ st: null }, p))); sheetMenu(b, [x]); }
    }

    /* ───────── copying: in stages, in blocks, or without the English ───────── */
    const refOf = (l) => { if (l === "g") return nameHe(cur.m, cur.d); const x = cur.data[l[0]][+l.slice(1)], dh = htmlToText(x[1] || "").replace(/[.:]$/, "").split(/\s+/).slice(0, 6).join(" "); return `${laneName(l)} ${nameHe(cur.m, cur.d)}${dh ? ` ד״ה ${dh}` : ""}`; };
    const enOut = (en) => en.replace(/<b>/g, "\u0001").replace(/<\/b>/g, "\u0002").replace(/<br\s*\/?>/g, "\u0003").split(/(\u0001[^\u0002]*\u0002)/).map((x) => (x[0] === "\u0001" ? `<b>${x.slice(1, -1)}</b>` : x.trim() ? `<span style="color:#7a7a7a">${x}</span>` : x)).join("").replace(/\u0003/g, "<br>");
    const refSt = (p) => { const l = p.st && p.st.ps.length > 1 && p.l === "g" ? p.st.ps : null; return l ? `${nameHe(p.st.m, l[0].d)}–${dafHe(l[l.length - 1].d)}` : refOf(p.l); };
    async function copyPieces(ps, how) {
      const seen = new Set(), l = ps.filter((p) => { const k = p.st ? p.st.id : p.key; if (seen.has(k)) return false; seen.add(k); return true; });
      const rows = []; for (const p of l) rows.push({ he: await heFull(p), en: enHTML(p.st), l: p.l });
      const ref = [...new Set(l.map((p) => (l.length > 1 && p.l !== "g" ? `${laneName(p.l)} ${nameHe(cur.m, cur.d)}` : refSt(p))))].join("; ");
      const H = (t) => `<p dir="rtl" style="text-align:right">${t}</p>`, E = (t) => `<p dir="ltr" style="text-align:left">${enOut(t)}</p>`;
      let html = "", plain = "";
      if (how === "he") { const t = rows.map((r) => r.he).join(" "); html = H(`${esc(t)} (${esc(ref)})`); plain = `${t} (${ref})`; }
      else if (how === "blocks") { const t = rows.map((r) => r.he).join(" "), e = rows.map((r) => r.en).filter(Boolean); html = H(`${esc(t)} (${esc(ref)})`) + (e.length ? E(e.join(" ")) : ""); plain = `${t} (${ref})` + (e.length ? "\n\n" + e.map(htmlToText).join(" ") : ""); }
      else { html = rows.map((r, i) => H(esc(r.he) + (i === rows.length - 1 ? ` (${esc(ref)})` : "")) + (r.en ? E(r.en) : "")).join(""); plain = rows.map((r, i) => r.he + (i === rows.length - 1 ? ` (${ref})` : "") + (r.en ? "\n" + htmlToText(r.en) : "")).join("\n\n"); }
      toast((await writeClipboard({ html, plain })) ? (how === "he" ? "Copied — without the English" : how === "blocks" ? "Copied in blocks" : rows.length > 1 ? "Copied in stages" : "Copied") : "Couldn't reach the clipboard");
    }
    async function copyWords(parts, cov) {                  // (just the words highlighted)
      const t = parts.map((p) => heOf(p)).join(" "), ref = parts.length > 1 ? `${laneName(parts[0].l)} ${nameHe(cur.m, cur.d)}` : refOf(parts[0].l);
      toast((await writeClipboard({ html: `<p dir="rtl" style="text-align:right">${esc(t)} (${esc(ref)})</p>`, plain: `${t} (${ref})` })) ? (cov.length ? "Copied — without the English" : "Copied") : "Couldn't reach the clipboard");
    }
    // as a source on a sheet: the daf, its words and your English
    async function asSource(ps) {
      const he = [], en = []; for (const p of ps) { he.push(await heFull(p)); if (p.st && p.st.en) en.push(htmlToText(p.st.en)); }
      const l = ps[0].l, o = { k: "o", sf: `b-${cur.m}`, daf: parseInt(cur.d, 10), am: cur.d.slice(-1), he: (l === "g" ? "" : laneName(l) + ": ") + he.join(" ") }; if (en.length) o.en = en.join(" "); return o;
    }

    /* ───────── making and changing a stage ───────── */
    const overlap = (p, q) => p.l === q.l && p.a < q.b && q.a < p.b;
    // room for the words of a new stage: what other stages have of them goes to it (one cut in the middle goes on after it as another of its kind)
    function makeRoom(part, not) {
      const puts = [], dels = [];
      for (const s0 of cur.stages) {
        if (s0.id === not || !s0.ps.some((p) => p.d === cur.d && overlap(p, part))) continue;
        const st = Object.assign({}, s0, { ps: [] }), extra = [];
        for (const p of s0.ps) {
          if (p.d !== cur.d || !overlap(p, part)) { st.ps.push(p); continue; }
          const L = p.a < part.a ? Object.assign({}, p, { b: part.a }) : null, R = p.b > part.b ? Object.assign({}, p, { a: part.b }) : null;
          if (L) st.ps.push(L); if (R) { if (L) extra.push(R); else st.ps.push(R); }
        }
        if (st.ps.length) { if (homeOf(st) !== homeOf(s0)) dels.push(s0); puts.push(st); } else dels.push(s0);
        for (const p of extra) puts.push({ id: newId(), m: cur.m, ty: s0.ty, en: "", ps: [p], t: Date.now() });
      }
      return { puts, dels };
    }
    // written, with a way back
    async function commit(puts, dels, msg, open) {
      const ids = new Set([...puts, ...dels].map((x) => x.id)), before = cur.stages.filter((x) => ids.has(x.id)).map((x) => JSON.parse(JSON.stringify(x))), fresh = puts.filter((x) => !before.some((y) => y.id === x.id));
      const where = [cur.m, cur.d];
      await write(puts, dels.filter((x) => !puts.some((y) => y.id === x.id && homeOf(y) === homeOf(x))));
      await loadStages(); cur.act = null; paint(); closeStrip();
      if (open) { const p = Object.values(cur.pieces).flat().find((x) => x.st && x.st.id === open); if (p) act(p); }
      toast(msg, { label: "Undo", run: async () => { $("#toast").classList.remove("show"); await write(before, fresh); if (cur && cur.m === where[0]) { await loadStages(); cur.act = null; paint(); closeStrip(); } } });
    }
    async function link(prev, part) {
      const room = makeRoom(part, prev.id), st = Object.assign({}, prev, { ps: prev.ps.concat({ d: cur.d, l: "g", a: part.a, b: part.b }) });
      await commit([st, ...room.puts], room.dels, `Linked to the stage before, on ${dafHe(amud(num(cur.d) - 1))}`, st.id);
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
    function editor(p, part, left) {
      closeEditor();
      const st = p && p.st, q = part || { l: p.l, a: p.a, b: p.b };
      const inside = part ? (cur.pieces[q.l] || []).filter((x) => x.st && x.a >= q.a && x.b <= q.b) : [];      // (stages wholly in the words highlighted are joined into this one)
      let ty = st ? st.ty : inside.length === 1 ? inside[0].st.ty : "", en = st ? st.en : inside.map((x) => x.st.en).filter(Boolean).join(" ");
      const he = heOf(q), ov = document.createElement("div"); ov.className = "gem-ed"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", st ? "Edit the stage" : "A new stage");
      ov.innerHTML = `<div class="ge-card">
        <div class="ge-head"><b>${st || (p && p.whole) ? "Translation" : inside.length > 1 ? "Join into one stage" : "New stage"}</b><span class="he">${esc(q.l === "g" ? nameHe(cur.m, cur.d) : refOf(q.l))}</span><button type="button" class="ge-x" aria-label="Close">✕</button></div>
        <div class="ge-he he" dir="rtl">${esc(he)}</div>
        <div class="ge-modes" role="group" aria-label="What you are writing"><button type="button" data-mode="l"><b>Literal</b><span class="he">מילולי</span></button><button type="button" data-mode="x"><span class="x">Explanation</span><span class="he">ביאור</span></button></div>
        <div class="ge-in" contenteditable="true" dir="auto" role="textbox" aria-multiline="true" aria-label="Your translation" data-ph="Write the literal words first. Then put the cursor between them, tap Explanation, and fill in."></div>
        <div class="ge-tl"><span>Kind of stage <span class="he">סוג השלב</span></span><button type="button" class="ge-types">✎ Edit kinds</button></div>
        <div class="ge-ty">${typeChips(ty)}</div>
        <div class="ge-foot">${st ? `<button type="button" class="ge-del">${st.ps.length > 1 ? "Remove the stage" : "Remove"}</button>${st.ps.length > 1 ? `<button type="button" class="ge-unlink">Unlink from the other daf</button>` : ""}` : ""}<button type="button" class="ge-save">${st || (p && p.whole) ? "Save" : "Save without a kind"}</button></div>
      </div>`;
      document.body.append(ov); document.body.classList.add("gem-editing"); aboveKeys(ov);
      const inp = $(".ge-in", ov); inp.innerHTML = left || en || ""; if (left) ov.classList.add("dirty");
      const at = { m: cur.m, d: cur.d }; let dT = 0;
      const jot = () => { clearTimeout(dT); if (ov.isConnected && ov.classList.contains("dirty")) draft(Object.assign({ q, id: st ? st.id : "", whole: !!(p && p.whole), en: tidy(inp.innerHTML), t: Date.now() }, at)); };
      let mode = "l";
      const show = () => $$("[data-mode]", ov).forEach((b) => { const on = b.dataset.mode === mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
      const isB = () => { try { return document.queryCommandState("bold"); } catch { return mode === "l"; } };
      const want = () => { if (document.activeElement !== inp) return; try { document.execCommand("styleWithCSS", false, false); } catch {} if (isB() !== (mode === "l")) { try { document.execCommand("bold"); } catch {} } };
      const setMode = (m) => { mode = m; inp.focus(); want(); show(); };
      const empty = () => !inp.textContent.replace(/[\u200b\s]/g, "");
      inp.addEventListener("input", () => { clearTimeout(dT); dT = setTimeout(jot, 500); ov.classList.toggle("dirty", true); inp.classList.toggle("is-empty", empty()); if (empty()) want(); });
      const follow = () => { if (!ov.isConnected) { document.removeEventListener("selectionchange", follow); return; } const s = getSelection(); if (!s.anchorNode || !inp.contains(s.anchorNode) || empty()) return; const m = isB() ? "l" : "x"; if (m !== mode && performance.now() - lastSet > 120) { mode = m; show(); } };
      let lastSet = 0;
      document.addEventListener("selectionchange", follow);
      inp.addEventListener("beforeinput", (e) => { if (/^insert(Text|Composition|Replacement)/.test(e.inputType)) want(); });
      inp.addEventListener("focus", () => setTimeout(want, 0));
      inp.addEventListener("paste", (e) => {
        e.preventDefault(); const cd = e.clipboardData, h = cd.getData("text/html"), t = cd.getData("text/plain");
        const clean = h && tidy(h); document.execCommand("insertHTML", false, clean && /<b>/.test(clean) ? clean : mode === "l" ? `<b>${esc(t).replace(/\n+/g, "<br>")}</b>` : `<span>${esc(t).replace(/\n+/g, "<br>")}</span>`);
      });
      $$("[data-mode]", ov).forEach((b) => { b.addEventListener("pointerdown", (e) => e.preventDefault()); b.addEventListener("click", () => { lastSet = performance.now(); setMode(b.dataset.mode); }); });
      const away = () => { if (!ov.isConnected) { document.removeEventListener("visibilitychange", away); return; } if (document.hidden) jot(); };
      document.addEventListener("visibilitychange", away);
      const save = async (kind) => {
        const html = tidy(inp.innerHTML), now = Date.now();
        clearTimeout(dT); draft(null); closeEditor();
        if (st) { await commit([Object.assign({}, st, { en: html, ty: kind })], [], "Saved", st.id); return; }
        const s = { id: newId(), m: cur.m, ty: kind, en: html, ps: [{ d: cur.d, l: q.l, a: q.a, b: q.b }], t: now };
        for (const x of inside) if (x.st.ps.length > 1) for (const y of x.st.ps) if (y.d !== cur.d) s.ps.push(y);      // (joined with one that runs over a daf)
        s.ps.sort((x, y) => num(x.d) - num(y.d) || x.a - y.a);
        if (p && p.whole && !html && !kind) return;
        const room = makeRoom(q, null); await commit([s, ...room.puts], room.dels, inside.length > 1 ? "Joined into one stage" : "Stage made", s.id);
      };
      ov.addEventListener("click", async (e) => {
        if (e.target === ov || e.target.closest(".ge-x")) { if (ov.classList.contains("dirty") && !confirmInline($(".ge-x", ov), "Close without saving?")) return; clearTimeout(dT); draft(null); closeEditor(); return; }
        const c = e.target.closest("[data-ty]"); if (c) { save(c.dataset.ty === ty && st ? "" : c.dataset.ty); return; }
        if (e.target.closest(".ge-save")) { save(ty); return; }
        if (e.target.closest(".ge-types")) { typesPanel(() => { $(".ge-ty", ov).innerHTML = typeChips(ty); }); return; }
        const del = e.target.closest(".ge-del"); if (del && confirmInline(del, "Tap again to remove")) { clearTimeout(dT); draft(null); closeEditor(); await commit([], [st], "Stage removed"); return; }
        if (e.target.closest(".ge-unlink")) { closeEditor(); const rest = Object.assign({}, st, { ps: st.ps.filter((x) => x.d !== cur.d) }); await commit([rest], homeOf(rest) !== homeOf(st) ? [st] : [], "Unlinked"); }
      });
      ov.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); $(".ge-x", ov).click(); }
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(ty); }
        if (e.key === "Tab" && e.target === inp && !e.shiftKey) { e.preventDefault(); lastSet = performance.now(); setMode(mode === "l" ? "x" : "l"); }
      });
      inp.classList.toggle("is-empty", empty()); show();
      inp.focus(); if (en || left) { const r = document.createRange(); r.selectNodeContents(inp); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); mode = isB() ? "l" : "x"; show(); } else want();
    }
    // (over what the keyboard leaves of the screen, on a phone or an iPad)
    function aboveKeys(ov) {
      const v = window.visualViewport; if (!v) return;
      const fit = () => { if (!ov.isConnected) { v.removeEventListener("resize", fit); v.removeEventListener("scroll", fit); return; } const kb = innerHeight - v.height > 120; ov.style.top = v.offsetTop + "px"; ov.style.bottom = "auto"; ov.style.height = v.height + "px"; ov.classList.toggle("kb", kb); };
      v.addEventListener("resize", fit); v.addEventListener("scroll", fit); fit();
    }
    function closeEditor() { $$(".gem-ed").forEach((x) => x.remove()); document.body.classList.remove("gem-editing"); }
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
      document.body.append(ov); aboveKeys(ov); typesWire($(".gy", ov), changed);
      ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest(".ge-x")) { e.stopPropagation(); ov.remove(); } });
      ov.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); ov.remove(); } });
    }

    /* ───────── Settings › Gemara ───────── */
    const SETS = [["nikud", "Nikud <span class=\"he\">ניקוד</span>"], ["punct", "Punctuation <span class=\"he\">פיסוק</span>"], ["en", "English translations <span class=\"he\">תרגום</span>"], ["colors", "Stages in colour <span class=\"he\">צבעים</span>"], ["link", "Light up the Rashi and Tosfos on a stage"], ["rashi", "Rashi script <span class=\"he\">כתב רש״י</span>"]];
    const settingsHTML = () => `${SETS.map(([k, l]) => `<label class="toggle"><span>${l}</span><input type="checkbox" data-gem="${k}"${opt(k) ? " checked" : ""}></label>`).join("")}
      <p class="set-note">The kinds of stage — change a name or a colour, add your own, put them in your order. The stages you made follow.</p><div class="gy"></div>`;
    function settingsWire(box) {
      typesWire($(".gy", box));
      $$("[data-gem]", box).forEach((i) => i.addEventListener("change", () => { setOpt(i.dataset.gem, i.checked); if ($(".gem .daf")) redraw(i.dataset.gem); }));
    }

    /* ───────── favourites ───────── */
    async function favourites() {
      await index(); const l = (await allStages()).filter((s) => s.fav && IDX.m[s.m]).sort((a, b) => b.fav - a.fav), out = [];
      const bare = (t) => t.replace(stripN, "").toLowerCase();
      for (const st of l) {
        try {
          const p = st.ps[0], data = await amudData(st.m, p.d), he = await heParts(st);
          const lane = p.l === "g" ? "" : p.l[0] === "t" ? "תוספות" : SRC[data.r[+p.l.slice(1)][3]] || "רש״י", t = typeOf(st.ty);
          out.push({ st, he, en: st.en, lane, t, ref: nameHe(st.m, p.d), refEn: nameEn(st.m, p.d), href: `${hash(st.m, p.d)}-${st.id}`,
            txt: bare(`${he} ${htmlToText(st.en || "")} ${nameHe(st.m, p.d)} ${nameEn(st.m, p.d)} ${t ? t.he + " " + t.en : ""} ${lane}`) });
        } catch {}
      }
      return out;
    }
    const favCard = (x) => `<div class="gem-fav" style="--c:${x.t ? x.t.c : "var(--gold)"}"><a href="${x.href}"><span class="gf-top"><span class="he">${esc((x.lane ? x.lane + " · " : "") + x.ref)}</span>${x.t ? `<span class="gf-ty">${typeName(x.t)}</span>` : ""}</span><span class="gf-he he">${esc(x.he)}</span>${x.en ? `<span class="gf-en" dir="auto">${x.en}</span>` : ""}</a><button type="button" data-gunfav="${x.st.id}" aria-label="Take out of favourites" title="Take out of favourites">${STAR(true)}</button></div>`;
    async function unfav(id) { const st = (await allStages()).find((x) => x.id === id); if (!st) return; const y = Object.assign({}, st); delete y.fav; await write([y]); if (cur) await loadStages(); }

    return {
      renderHome, renderDaf, openPick, index, sync, settingsHTML, settingsWire, favourites, favCard, unfav, allStages, bookmarks, lastDaf, nameHe, nameEn, hash, has: (m, d) => !!IDX && has(m, num(d)), yomi,
      leave() { closeStrip(); closeSel(); closeEditor(); cur = null; }, cur: () => cur, title: () => (cur ? nameHe(cur.m, cur.d) : ""),
      settingsChanged() { if (cur && $(".gem .daf")) { const y = scrollY; draw(); window.scrollTo(0, y); } },
      types, _: { layout, letters, readSel, editor, act, tidy, seq, dapimIn },
    };
  };
})();
