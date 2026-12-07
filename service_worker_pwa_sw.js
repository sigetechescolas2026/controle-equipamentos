const CACHE_NAME = 'sige-tech-pwa-v36';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-app.svg',
  './service-db.js?v=36',
  './service-auth.js?v=36',
  './service-classroom.js?v=36',
  './service-inventory.js?v=36',
  './service-media.js?v=36'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Nunca faz cache de requisições do Supabase para garantir sincronização em tempo real
  if (url.hostname.includes('supabase.co') || url.pathname.includes('/rest/v1/')) {
    return;
  }

  // Estratégia Network-First para arquivos do próprio domínio (atualização automática ao subir no GitHub Pages)
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then(networkResp => {
          if (networkResp && networkResp.status === 200) {
            const copy = networkResp.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
          }
          return networkResp;
        })
        .catch(() =>
          caches.match(req).then(cached => cached || caches.match('./index.html'))
        )
    );
    return;
  }

  // Cache-First com fallback para bibliotecas CDN (QR Code / ZXing)
  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(networkResp => {
        if (networkResp && networkResp.status === 200) {
          const copy = networkResp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return networkResp;
      }).catch(() => cached);
    })
  );
});
