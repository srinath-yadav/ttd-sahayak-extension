// Offline support for the TTD Sahayak web app: app files and the TTD data feed are fetched fresh
// when online; the cached copies are used only without signal.
const CACHE = 'ttd-sahayak-app-v10';
const FEED_HOST = 'raw.githubusercontent.com';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.host === FEED_HOST) {
    // Network first: fresh crowd numbers matter; the cached feed is only for no signal
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put(url.origin + url.pathname, res.clone()));
          return res;
        })
        .catch(() => caches.match(url.origin + url.pathname))
    );
    return;
  }
  if (url.origin !== location.origin) return; // YouTube, weather, maps: straight to the network
  // App files: network first, so a fresh update is never mixed with old cached files (that broke
  // buttons right after an update); the cached copy is only for no signal (or a very slow one)
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await Promise.race([
          fetch(req, { cache: 'no-cache' }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 4000))
        ]);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        return (await cache.match(req)) || fetch(req);
      }
    })()
  );
});
