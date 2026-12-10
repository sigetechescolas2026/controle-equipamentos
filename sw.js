const CACHE_NAME = 'sige-tech-v53';
const ASSETS = [
  './',
  './index.html',
  './nova-senha.html',
  './style.css',
  './app.js',
  './service-db.js',
  './service-auth.js',
  './service-inventory.js',
  './service-loans.js',
  './service-bookings.js',
  './service-custody.js',
  './service-cards.js',
  './service-labels.js',
  './service-reports.js',
  './manifest.json',
  './icon-app.svg'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS).catch(() => {})));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
