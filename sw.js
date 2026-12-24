// Nach dem ersten Laden läuft das Spiel auch ohne Internet.
const CACHE = "slw-13", FILES = ["./", "index.html", "style.css", "qrcode.js", "logic.js", "net.js", "avatars.js", "manifest.webmanifest", "icon-192.png", "app.js", "icon.svg", "fonts/young-serif.woff2", "fonts/figtree.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("slw-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
