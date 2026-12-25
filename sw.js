// Pages come from the network first so updates arrive; hashed assets and models come from the cache.
const CACHE = 'budak-bandar-4';
const links = (t, re) => [...t.matchAll(re)].map((m) => m[1]);
/** Store the page and everything it needs, so the game opens offline after one visit. */
async function precache() {
  const c = await caches.open(CACHE), page = await fetch('./', { cache: 'no-cache' });
  const files = links(await page.clone().text(), /(?:src|href)="(\.\/[^"]+)"/g);
  await c.put('./', page);
  await c.addAll(files);
  for (const f of files.filter((n) => n.endsWith('.css'))) {
    const css = await (await c.match(f)).text(), base = new URL(f, location.href);
    await c.addAll(links(css, /url\(["']?([^"')]+-latin-(?:400|wght)-normal[^"')]*\.woff2)/g).map((u) => new URL(u, base).href));
  }
}
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(precache().catch(() => {}));
});
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('budak-bandar') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const keep = (r) => {
    if (r.ok) {
      const c = r.clone();
      // Only the newest copy of each model is worth keeping
      caches.open(CACHE).then(async (k) => (u.search && (await k.delete(e.request, { ignoreSearch: true })), k.put(e.request, c)));
    }
    return r;
  };
  if (u.pathname.includes('/assets/') || (u.pathname.includes('/models/') && u.search)) e.respondWith(caches.match(e.request).then((h) => h || fetch(e.request).then(keep)));
  else e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(e.request)));
});
