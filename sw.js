// Keeps the whole app on the phone so it opens without a connection. App files refresh when online; the large recognition files are reused.
const CACHE = 'zero-in-1798499556', FILES = ['./', 'style.css', 'app.js', 'engine.js', 'develop.js', 'poses.js', 'manifest.webmanifest', 'icon-192.png', 'vendor/vision.js', 'vendor/vision_wasm.js', 'vendor/vision_wasm.wasm', 'vendor/objects.bin', 'vendor/faces.bin'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('zero-in-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  const big = e.request.url.includes('/vendor/') || e.request.url.includes('fonts.gstatic.com');
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(e.request, { ignoreSearch: true }); if (big && hit) return hit;
    try { const r = await fetch(e.request); if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()).catch(() => {}); return r; } catch (x) { if (hit) return hit; throw x; }
  })());
});
