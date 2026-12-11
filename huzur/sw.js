const CACHE_NAME = 'huzur-faz5-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/tokens.css',
  './css/layout.css',
  './css/components.css',
  './css/prayer-qibla.css',
  './css/hatim-kaza.css',
  './js/app-namespace.js',
  './js/data/contents.js',
  './js/data/surah-catalog.js',
  './js/data/juz-catalog.js',
  './js/data/cities.js',
  './js/core/state.js',
  './js/core/hybrid-loader.js',
  './js/core/utils.js',
  './js/core/prayer-engine.js',
  './js/features/home.js',
  './js/features/library.js',
  './js/features/reader.js',
  './js/features/counter.js',
  './js/features/prayer-qibla.js',
  './js/features/reminders.js',
  './js/features/hatim.js',
  './js/features/kaza.js',
  './js/features/stats.js',
  './js/main.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      if (clients.length > 0) {
        clients[0].focus();
        return;
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('./index.html');
      }
    })
  );
});
