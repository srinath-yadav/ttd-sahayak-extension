// Offline support for the TTD Sahayak web app: the app's files are served from cache (and refreshed
// in the background); the TTD data feed is fetched fresh, falling back to the last copy offline.
const CACHE = 'ttd-sahayak-app-v2';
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
  // App files: cache first, refresh in the background (stale-while-revalidate)
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req)
        .then((res) => {
          if (res.ok) c.put(req, res.clone());
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
