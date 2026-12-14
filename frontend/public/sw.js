// MangaNetWorking Service Worker — Suporte a Leitura Offline PWA
const APP_SHELL_CACHE = 'manganetworking-shell-v9';
const LEGACY_OFFLINE_CACHE = 'manganetworking-offline-v1';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_SHELL_CACHE).then((cache) =>
      Promise.all(
        STATIC_ASSETS.map((asset) => cache.add(asset).catch(() => undefined))
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((k) => k === LEGACY_OFFLINE_CACHE
            || (k.startsWith('manganetworking-shell-') && k !== APP_SHELL_CACHE))
          .map((k) => caches.delete(k))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Toda API, inclusive mídia, respeita a autorização de rede.
  // Offline é entregue por blob no leitor, com conta e licença verificadas.
  if (url.origin !== self.location.origin || event.request.method !== 'GET'
      || url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    return;
  }

  // 3. Navegações HTML (index.html / SPA): Network-First para nunca servir chunks antigos pós-deploy
  if (event.request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(APP_SHELL_CACHE).then((cache) => cache.put(event.request, copy).catch(() => undefined));
          }
          return networkResponse;
        })
        .catch(() => caches.open(APP_SHELL_CACHE).then(cache => cache.match(event.request)).then((cached) => cached || caches.open(APP_SHELL_CACHE).then(cache => cache.match('/index.html'))))
    );
    return;
  }

  // 4. Assets Estáticos Versionados (Vite /assets/*, fontes): Stale-While-Revalidate
  event.respondWith(
    caches.open(APP_SHELL_CACHE).then(cache => cache.match(event.request)).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(APP_SHELL_CACHE).then((cache) => {
            cache.put(event.request, responseToCache).catch(() => undefined);
          });
        }
        return networkResponse;
      }).catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
