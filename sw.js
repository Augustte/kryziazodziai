// Su internetu imama naujausia versija, be interneto – išsaugota.
// Sąrašo formatas: 2. Pakeitus šį failą, viskas išsaugoma iš naujo.
const CACHE = 'kryziazodziai';
const CORE = ['./', 'style.css', 'app.js', 'engine.js', 'manifest.webmanifest', 'fonts/sofia-latin.woff2', 'fonts/sofia-latin-ext.woff2', 'puzzles/index.json', 'icons/veidukas-192.png', 'icons/veidukas-apple.png'];
const fresh = u => fetch(new Request(u, { cache: 'no-cache' }));
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  const list = await (await fresh('puzzles/index.json')).json();
  await Promise.all([...CORE, ...list.map(p => `puzzles/${p.id}.json`)].map(async u => {
    const r = await fresh(u); if (!r.ok) throw new Error(u); await c.put(u, r);
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), old = await c.match(e.request, { ignoreSearch: true });
    const net = fresh(e.request.url).then(async r => { if (r.ok) await c.put(e.request.url, r.clone()); return r; });
    if (!old) return net;
    net.catch(() => {});
    const slow = new Promise(ok => setTimeout(() => ok(old), 2500));
    const r = await Promise.race([net.catch(() => old), slow]);
    return r.ok ? r : old;
  })());
});
