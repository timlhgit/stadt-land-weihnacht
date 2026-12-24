// Neueste Version zuerst: Die Seite kommt frisch aus dem Netz und nennt ihre Dateien mit Nummer (?v=…).
// Ohne Netz oder bei sehr langsamem Netz gilt die gespeicherte Fassung. So passen Seite und Dateien immer zusammen.
// Bei jeder Veröffentlichung V hier und alle ?v= in index.html erhöhen, test.js prüft das.
const V = 16, CACHE = "slw-" + V, HOME = new URL("./", self.location).pathname;
const FILES = ["./", ...["style.css", "qrcode.js", "logic.js", "net.js", "avatars.js", "app.js"].map(f => f + "?v=" + V), "manifest.webmanifest", "icon-192.png", "icon.svg", "fonts/young-serif.woff2", "fonts/figtree.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(x => x.startsWith("slw-") && x !== CACHE); await Promise.all(old.map(x => caches.delete(x))); await self.clients.claim();
  // Bis Version 15 zeigte das Handy beim Öffnen noch die alte Fassung. Diese Seiten einmal auf die neue umstellen.
  if (old.some(x => +x.slice(4) < 16)) for (const c of await self.clients.matchAll({ type: "window" })) { const u = new URL(c.url); if (![HOME, HOME + "index.html"].includes(u.pathname)) continue; u.searchParams.set("v", V); c.navigate(u.href).catch(() => {}); }
})()));
async function page() {
  const c = await caches.open(CACHE), kept = await c.match("./"), fresh = fetch(HOME, { cache: "no-cache" }).then(r => r.ok ? r : kept || r);
  return kept ? Promise.race([fresh.catch(() => kept), new Promise(r => setTimeout(r, 3000, kept))]).then(r => r.clone()) : fresh;
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (e.request.mode === "navigate" && [HOME, HOME + "index.html"].includes(u.pathname)) return e.respondWith(page());
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request)) || fetch(e.request)));
});
