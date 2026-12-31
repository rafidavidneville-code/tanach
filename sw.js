/* דברי תורה (Divrei Torah) — opened at once, and offline.
   The site itself (page, script, styles, fonts, index) is opened from the copy kept on the device, always; and each time, behind it, version.json is looked at: if there is
   a newer version, all of it is fetched into a copy of its own, each file checked by its mark, and only when the whole of it is there is it the one that is opened — the
   open page is told, and offers it. (Until 31 Dec 2026 each file was asked for from the server first, and waited for up to three seconds, one after another: the owner,
   "Homepage also takes too long to load".)
   Downloaded texts and commentaries (data/…): from the offline copy first.
   Other data opened lately: kept too (the last 200 files), served at once and refreshed behind. */
const SHELL_FILES = ["./", "index.html", "app.js", "gemara.js", "styles.css", "favicon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "manifest.webmanifest", "data/index.json", "data/manifest.json", "data/lex.json", "data/shabbat-il.json", "data/gemara/index.json", "fonts/tanach-hebrew.woff2", "fonts/frank-ruhl-hebrew.woff2", "fonts/frank-ruhl-latin.woff2", "fonts/eb-garamond.woff2", "fonts/eb-garamond-italic.woff2", "fonts/plex-400.woff2", "fonts/plex-500.woff2", "fonts/plex-600.woff2", "fonts/plex-hebrew-400.woff2", "fonts/plex-hebrew-500.woff2", "fonts/plex-hebrew-600.woff2", "fonts/noto-rashi.woff2"];
const SHELL = "tanach-shell-", META = "tanach-meta", DATA = "tanach-data", RECENT = "tanach-recent", FONTS = "tanach-fonts", SEARCH = "tanach-search";
const ROOT = new URL("./", self.location).href, BASE = new URL(ROOT).pathname, at = (f) => new URL(f === "./" ? "index.html" : f, ROOT).href, KEY = at("__version"), MISS = at("__miss");

/* ── which version is opened: { v, f: { file: its mark } } ── */
let NOW = null;
async function now() { if (NOW) return NOW; const r = await (await caches.open(META)).match(KEY); try { NOW = r ? await r.json() : null; } catch { NOW = null; } if (NOW && !(await caches.has(SHELL + NOW.v))) NOW = null; return NOW; }
const mark = async (buf) => [...new Uint8Array(await crypto.subtle.digest("SHA-1", buf))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 12);
let making = null, lookedAt = 0;
function look(must) { if (making) return making; if (!must && Date.now() - lookedAt < 15000) return Promise.resolve(null); lookedAt = Date.now(); return (making = make().finally(() => { making = null; })); }
async function make() {
  const r = await fetch(`${ROOT}version.json?t=${Date.now()}`, { cache: "no-store" }); if (!r.ok) throw new Error("version"); const want = await r.json(), has = await now();
  if (!want || !want.v || (has && has.v === want.v)) return null;
  // (files that don't carry the marks they should: just published, and not all of it has arrived — but if it is still so half an hour later, the version was put up
  //  without its marks written, and what is there is taken as it is)
  const meta = await caches.open(META), was = await meta.match(MISS).then((r) => (r ? r.json() : null)).catch(() => null), loose = !!was && was.v === want.v && Date.now() - was.t > 18e5;
  const c = await caches.open(SHELL + want.v), old = has ? await caches.open(SHELL + has.v) : null, F = [...new Set(SHELL_FILES.map((f) => (f === "./" ? "index.html" : f)))], L = F.slice();
  const one = async (f) => {
    const need = want.f && want.f[f]; if (need) for (const from of [c, old]) { const h = from && (await from.match(at(f))); if (h && (!has || from === c || has.f[f] === need) && (await mark(await h.clone().arrayBuffer())) === need) { if (from !== c) await c.put(at(f), h); return; } }
    // (by the version in its address: never a copy of the one before, kept somewhere on the way)
    for (let n = 0; ; n++) {
      const res = await fetch(`${at(f)}?v=${want.v}${n ? `.${n}` : ""}`, { cache: "no-cache" }); if (!res.ok) throw new Error(f); const buf = await res.arrayBuffer();
      const is = need ? await mark(buf) : ""; if (is !== (need || "")) { if (loose) want.f[f] = is; else if (n < 2) { await new Promise((ok) => setTimeout(ok, 1500)); continue; } else { if (!was || was.v !== want.v) await meta.put(MISS, new Response(JSON.stringify({ v: want.v, t: Date.now() }))); throw new Error("not yet: " + f); } }
      await c.put(at(f), new Response(buf, { headers: { "Content-Type": res.headers.get("Content-Type") || "", "Content-Length": String(buf.byteLength) } })); return;
    }
  };
  await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (L.length) await one(L.shift()); }));
  await meta.put(KEY, new Response(JSON.stringify(want))); NOW = want; await meta.delete(MISS);
  // (the one before stays for the pages still open on it; those before that go)
  for (const k of await caches.keys()) if (k.startsWith(SHELL) && k !== SHELL + want.v && !(has && k === SHELL + has.v)) await caches.delete(k);
  return want.v;
}
const tell = async (v) => { for (const c of await self.clients.matchAll({ type: "window", includeUncontrolled: true })) c.postMessage({ type: "ready", v }); };

self.addEventListener("install", (e) => { e.waitUntil(look(true).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(self.clients.claim()); });
// the open page asks whether there is a newer one: answered when the whole of it is here
self.addEventListener("message", (e) => { if (!e.data || e.data.type !== "look") return; e.waitUntil(look(true).catch(() => null).then(async () => { const n = await now(); if (n && e.source) e.source.postMessage({ type: "ready", v: n.v }); })); });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (!url.pathname.startsWith(BASE)) return;
    if (url.searchParams.has("dl")) return;                 // a download in progress: straight to the network
    const rel = url.pathname.slice(BASE.length);
    if (/^data\/search\/.+\.json$|^data\/(?:gemara|mishnah)\/find/.test(rel)) { e.respondWith(fromSearch(req)); return; }
    if (req.mode === "navigate" ? rel === "" || rel === "index.html" : SHELL_FILES.includes(rel)) { e.respondWith(fromShell(req, rel, url, e)); return; }
    if (/^data\/./.test(rel)) e.respondWith(fromData(req));
    return;
  }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") e.respondWith(fromFonts(req));
});

async function fromShell(req, rel, url, e) {
  const nav = req.mode === "navigate" || rel === "" || rel === "index.html", n = await now(); if (!n) { if (nav) e.waitUntil(look().catch(() => {})); return fetch(req); }
  // (a page still open on the version before asks for that version's)
  const v = url.searchParams.get("v"), c = await caches.open(SHELL + (v && v !== n.v && (await caches.has(SHELL + v)) ? v : n.v)), hit = await c.match(at(nav ? "index.html" : rel));
  if (nav) e.waitUntil(look().then((x) => x && tell(x)).catch(() => {}));
  return hit || fetch(req);
}

async function fromData(req) {
  const hit = await caches.match(req.url, { ignoreSearch: true, cacheName: DATA });
  if (hit) return hit;
  const recent = await caches.open(RECENT);
  const key = req.url.split("?")[0];
  const old = await recent.match(key);
  const net = fetch(req).then(async (res) => {
    if (res.ok && res.type === "basic") { await recent.put(key, res.clone()); trimRecent(recent); }
    return res;
  });
  if (old) { net.catch(() => {}); return old; }
  return net;
}
// the texts Find searches (one file a sefer for each meforash): kept once fetched — not among the last 200 — and
// refreshed in the background
async function fromSearch(req) {
  const hit = await caches.match(req.url, { ignoreSearch: true, cacheName: DATA });
  if (hit) return hit;
  const cache = await caches.open(SEARCH), key = req.url.split("?")[0], old = await cache.match(key);
  const net = fetch(req).then(async (res) => { if (res.ok && res.type === "basic") await cache.put(key, res.clone()); return res; });
  if (old) { net.catch(() => {}); return old; }
  return net;
}
async function trimRecent(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - 200; i++) await cache.delete(keys[i]);   // oldest first
}

async function fromFonts(req) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(req.url);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type !== "opaque") cache.put(req.url, res.clone());
  return res;
}
