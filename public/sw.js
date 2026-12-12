const CACHE_NAME = 'dosplayzone-v7';
const IS_PREVIEW_HOST =
  self.location.hostname.startsWith('ais-dev-') ||
  self.location.hostname.startsWith('ais-pre-');

self.addEventListener('install', (event) => {
  self.skipWaiting();
  if (IS_PREVIEW_HOST) return;
  event.waitUntil(caches.open(CACHE_NAME));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => IS_PREVIEW_HOST || key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => {
      if (IS_PREVIEW_HOST) {
        return self.registration.unregister();
      }
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', (event) => {
  if (IS_PREVIEW_HOST) return;

  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first only for immutable static covers, icons, local game archives, and large WASM/ZIP emulator binaries
  const isStaticAsset =
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/games/') ||
    url.pathname.startsWith('/pwa-') ||
    (url.pathname.startsWith('/emulators/') &&
      /\.(wasm|zip|jar|nds|data|json|js|css|png|jpg|svg|webp)$/i.test(url.pathname));

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
  }
});
