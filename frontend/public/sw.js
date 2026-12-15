// MangaNetWorking Service Worker — Suporte a Leitura Offline PWA
const APP_SHELL_CACHE = 'manganetworking-shell-v10';
const LEGACY_OFFLINE_CACHE = 'manganetworking-offline-v1';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest'
];

async function prepareShell() {
  const cache = await caches.open(APP_SHELL_CACHE);
  await cache.addAll(STATIC_ASSETS);
  const html = await (await cache.match('/index.html')).text();
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
  await cache.addAll([...new Set(assets)]);
  await self.skipWaiting();
}

self.addEventListener('install', (event) => {
  event.waitUntil(prepareShell());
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
