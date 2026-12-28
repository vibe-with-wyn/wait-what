const BUILD_ID = '__WW_BUILD_ID__';
const SHELL_CACHE = `waitwhat-shell-${BUILD_ID}`;
const ASSETS_CACHE = `waitwhat-assets-${BUILD_ID}`;
const API_CACHE = `waitwhat-api-${BUILD_ID}`;
const ALLOWED_CACHES = new Set([SHELL_CACHE, ASSETS_CACHE, API_CACHE]);

const SHELL_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-180.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.slice(0, keys.length - maxEntries);
  await Promise.all(excess.map((req) => cache.delete(req)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      Promise.all(
        SHELL_ASSETS.map((assetPath) =>
          // Bypass HTTP cache on install so a new SW never caches stale root HTML
          fetch(new Request(assetPath, { cache: 'reload' }))
            .then((res) => {
              if (res.ok) return cache.put(assetPath, res);
            })
            .catch(() => {})
        )
      )
    )
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !ALLOWED_CACHES.has(key)).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Evict cached API snapshots whenever a mutating API call succeeds
  if (url.pathname.startsWith('/api/') && request.method !== 'GET') {
    event.respondWith(
      fetch(request).then((res) => {
        if (res.ok) {
          caches.delete(API_CACHE).catch(() => {});
        }
        return res;
      })
    );
    return;
  }

  if (request.method !== 'GET') return;

  // Read-only feed snapshots: NetworkFirst with bounded offline cache fallback
  if (url.pathname === '/api/items') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.status === 200) {
            const copy = res.clone();
            caches
              .open(API_CACHE)
              .then((cache) => cache.put(request, copy))
              .then(() => trimCache(API_CACHE, 20));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return new Response(
            JSON.stringify({ error: 'Offline and this view is not cached yet.' }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json; charset=utf-8' },
            }
          );
        })
    );
    return;
  }

  // Never cache version probe, sync, settings, or push endpoints
  if (url.pathname === '/version.json' || url.pathname.startsWith('/api/')) return;

  // HTML navigations: NetworkFirst with cache revalidation so deploys show up immediately
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-cache' }))
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match('/');
          if (cached) return cached;
          return new Response('WaitWhat is offline and the app shell is not cached yet.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        })
    );
    return;
  }

  // Hashed Vite assets & icons: CacheFirst (zero repeat Worker/Assets requests)
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches
              .open(ASSETS_CACHE)
              .then((cache) => cache.put(request, copy))
              .then(() => trimCache(ASSETS_CACHE, 60));
          }
          return res;
        });
      })
    );
    return;
  }

  // Other shell files (manifest, favicon): NetworkFirst with cache fallback
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        return new Response('', { status: 503 });
      })
  );
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'WaitWhat',
    body: 'New agent skills and IT updates landed.',
    url: '/',
    tag: 'waitwhat-digest',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: payload.tag || 'waitwhat-digest',
      renotify: true,
      data: { url: payload.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (new URL(client.url).origin === self.location.origin) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
