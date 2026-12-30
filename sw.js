/* דברי תורה (Divrei Torah) — offline support and quick returns.
   The site itself (page, script, styles, index): from the network when it answers within 3 seconds — so an
   update is there at once — else the saved copy (offline, or a slow line); icons and the rest: the saved copy,
   refreshed in the background.
   Downloaded texts and commentaries (data/…): from the offline copy first.
   Other data the reader has opened lately: kept too (the last 60 files), served at once and refreshed in the
   background.
   Fonts: kept once fetched. */
const SHELL = "tanach-shell-v11", DATA = "tanach-data", RECENT = "tanach-recent", FONTS = "tanach-fonts", SEARCH = "tanach-search";
const SHELL_FILES = ["./", "index.html", "app.js", "gemara.js", "styles.css", "favicon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "manifest.webmanifest", "data/index.json", "data/manifest.json", "data/lex.json", "data/shabbat-il.json", "data/yomi.json", "data/gemara/index.json", "fonts/tanach-hebrew.woff2"];
const BASE = new URL("./", self.location).pathname;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL)
    .then((c) => c.addAll(SHELL_FILES.map((f) => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith("tanach-shell-") && k !== SHELL).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (!url.pathname.startsWith(BASE)) return;
    if (url.searchParams.has("dl")) return;                 // a download in progress: straight to the network
    const rel = url.pathname.slice(BASE.length);
    if (/^data\/search\/.+\.json$|^data\/gemara\/find\//.test(rel)) { e.respondWith(fromSearch(req)); return; }
    if ((/^data\/.+\.json$/.test(rel) && !SHELL_FILES.includes(rel)) || /^data\/(?:gemara|mishnah)\/img\//.test(rel)) { e.respondWith(fromData(req)); return; }
    if (req.mode === "navigate" || SHELL_FILES.includes(rel)) e.respondWith(fromShell(req, rel));
    return;
  }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") e.respondWith(fromFonts(req));
});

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
// the texts Find searches (one file a sefer for each meforash): kept once fetched — not among the last 60 — and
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
  for (let i = 0; i < keys.length - 60; i++) await cache.delete(keys[i]);   // oldest first
}

async function fromShell(req, rel) {
  const cache = await caches.open(SHELL);
  const key = req.mode === "navigate" || rel === "" || rel === "index.html" ? new URL("./", self.location).href : req.url.split("?")[0];
  const cached = await cache.match(key, { ignoreSearch: true });
  // the page, its script and styles: the network first (a short wait), so a new version is used at once
  if (req.mode === "navigate" || SIGNAL.test(key)) {
    const check = new URL(req.url).searchParams.has("check");      // the open page asking whether there is a newer one
    const before = cached && check ? cached.clone() : null;
    try {
      const res = await Promise.race([fetch(key, { cache: "no-cache" }), new Promise((_, no) => setTimeout(() => no(new Error("slow")), cached ? 3000 : 15000))]);
      if (res.ok && res.type === "basic") {
        if (before && await changed(before, res.clone())) tellUpdated();
        await cache.put(key, res.clone());
        return res;
      }
      if (!cached) return res;
    } catch (e) { if (!cached) return fetch(req); }
    return cached;
  }
  const before = cached && SIGNAL.test(key) ? cached.clone() : null;   // (the saved copy itself goes to the page)
  const net = fetch(req, { cache: "no-cache" }).then(async (res) => {
    if (res.ok && res.type === "basic") {
      // a different file than the saved one: keep it, and tell the open pages a new version is ready
      if (before && await changed(before, res.clone())) tellUpdated();
      await cache.put(key, res.clone());
    }
    return res;
  });
  if (!cached) return net;
  net.catch(() => {});
  return cached;                                  // at once; the fresh copy is kept for next time
}
const SIGNAL = /\/(app\.js|gemara\.js|styles\.css|index\.html|)$/;
async function changed(a, b) {
  const ea = a.headers.get("etag"), eb = b.headers.get("etag");
  if (ea && eb) return ea !== eb;
  return (await a.text()) !== (await b.text());
}
let told = 0;
function tellUpdated() {
  return;                      // (the page itself compares its version with version.json now — no false alarms)
  if (Date.now() - told < 60000) return;
  told = Date.now();
  setTimeout(() => self.clients.matchAll({ type: "window" }).then((cs) => cs.forEach((c) => c.postMessage({ type: "updated" }))), 1500);
}

async function fromFonts(req) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(req.url);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type !== "opaque") cache.put(req.url, res.clone());
  return res;
}
