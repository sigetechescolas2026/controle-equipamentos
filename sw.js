// sw.js — SIGE-Tech v51 (Service Worker Offline-First com Atualização Instantânea)
const CACHE_NAME = 'sige-tech-cache-v51';

const CORE_ASSETS = [
  './',
  './index.html',
  './nova-senha.html',
  './style.css',
  './manifest.json',
  './icon-app.svg',
  './service-db.js',
  './service-auth.js',
  './service-inventory.js',
  './service-loans.js',
  './service-bookings.js',
  './service-custody.js',
  './service-cards.js',
  './service-labels.js',
  './service-reports.js',
  './app.js'
];

// Instalação: pré-carrega os arquivos essenciais e ativa imediatamente
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        CORE_ASSETS.map((asset) =>
          cache.add(new Request(asset, { cache: 'reload' })).catch(() => null)
        )
      );
    })
  );
});

// Ativação: remove automaticamente qualquer cache de versões anteriores (v49, v50, etc.)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      );
    }).then(() => self.clients.claim())
  );
});

// Interceptação de requisições:
// - Ignora chamadas à API do Supabase (sempre vão direto para a rede)
// - Para arquivos do app: tenta a rede primeiro (para pegar atualizações) e usa o cache se estiver offline
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Nunca interceptar requisições externas de banco de dados / API (Supabase)
  if (url.hostname.includes('supabase.co')) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          url.origin === self.location.origin
        ) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(req, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(req).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (req.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Recurso indisponível offline.', {
            status: 503,
            statusText: 'Service Unavailable'
          });
        });
      })
  );
});
