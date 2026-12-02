/* Offline support. Every app file is saved on install; after that the app opens from the saved copy
   instantly and refreshes the copy in the background when there is signal.
   Bump VERSION when the list of files changes. */
const VERSION = "v1";
const CACHE = "trip-planner-" + VERSION;
const FILES = [
  "./", "index.html", "manifest.webmanifest",
  "app/app.css", "app/i18n.js", "app/store.js", "app/map.js", "app/routemap.js", "app/app.js",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png",
  "samples/example-trip.json",
  "tools/tokyo-transit/", "tools/tokyo-transit/index.html", "tools/tokyo-transit/network.js"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("trip-planner-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "skipWaiting") self.skipWaiting(); });

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !font) return; // maps links etc. go straight to the network
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: same });
    const fresh = fetch(req).then(res => {
      if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(fresh); return hit; }
    const res = await fresh;
    if (res) return res;
    if (req.mode === "navigate") return (await cache.match("index.html")) || Response.error();
    return Response.error();
  })());
});
