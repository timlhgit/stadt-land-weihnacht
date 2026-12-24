// Nur für den Turm unter eigener Adresse: Die Seite kommt frisch aus dem Netz, ohne Netz gilt die gespeicherte Fassung.
// Der Turm im großen Spiel öffnet mit ?v=… und bleibt davon unberührt.
const CACHE = "turm-1", HOME = new URL("./", self.location).pathname, FILES = ["./", "klang/geraeusche.json", "klang/normal.json", "klang/perfekt.json", "klang/wewishyou.mp3"], FONTS = ["https://fonts.googleapis.com", "https://fonts.gstatic.com"];
const fonts = async c => { const css = (await (await fetch(HOME)).text()).match(/https:\/\/fonts\.googleapis\.com\/css2[^"]+/)[0].replace(/&amp;/g, "&"), r = await fetch(css); await c.put(css, r.clone()); await c.addAll([...(await r.text()).matchAll(/\/\* latin \*\/[^}]*?url\((https:[^)]+)\)/g)].map(m => m[1])); };
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(async c => { await c.addAll(FILES.map(f => new Request(f, { cache: "no-cache" }))); await fonts(c).catch(() => {}); }).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(x => x.startsWith("turm-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
async function page() {
  const c = await caches.open(CACHE), kept = await c.match("./"), fresh = fetch(HOME, { cache: "no-cache" }).then(r => { if (r.ok) c.put("./", r.clone()); return r.ok ? r : kept || r; });
  return kept ? Promise.race([fresh.catch(() => kept), new Promise(r => setTimeout(r, 3000, kept))]) : fresh;
}
async function file(q) {
  const c = await caches.open(CACHE), kept = await c.match(q.url), fresh = () => fetch(q).then(r => { if (r.status === 200) c.put(q.url, r.clone()); return r; });
  if (!kept) return fresh(); fresh().catch(() => {}); return kept;
}
self.addEventListener("fetch", e => {
  const q = e.request, u = new URL(q.url); if (q.method !== "GET") return;
  if (q.mode === "navigate") { if (!u.searchParams.has("v") && [HOME, HOME + "index.html"].includes(u.pathname)) e.respondWith(page()); return; }
  if (FONTS.includes(u.origin) || u.pathname.startsWith(HOME + "klang/")) e.respondWith(file(q));
});
