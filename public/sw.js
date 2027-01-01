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

function safeRelativeUrl(raw) {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
  return trimmed;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Evict cached API snapshots whenever a mutating API call succeeds
  if (url.pathname.startsWith('/api/') && request.method !== 'GET') {
    event.respondWith(
      fetch(request).then((res) => {
        if (res.ok) {
          event.waitUntil(caches.delete(API_CACHE).catch(() => {}));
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
            event.waitUntil(
              caches
                .open(API_CACHE)
                .then((cache) => cache.put(request, copy))
                .then(() => trimCache(API_CACHE, 20))
                .catch(() => {})
            );
          }
          return res;
        })
        .catch(async () => {
          const exact = await caches.match(request);
          if (exact) return exact;
          // Fallback to most recent cached feed snapshot if query params (e.g. excludeIds) changed offline
          const apiCache = await caches.open(API_CACHE);
          const cachedKeys = await apiCache.keys();
          if (cachedKeys.length > 0) {
            const fallback = await apiCache.match(cachedKeys[cachedKeys.length - 1]);
            if (fallback) return fallback;
          }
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
            event.waitUntil(
              caches
                .open(SHELL_CACHE)
                .then((cache) => cache.put('/', copy))
                .catch(() => {})
            );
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
            event.waitUntil(
              caches
                .open(ASSETS_CACHE)
                .then((cache) => cache.put(request, copy))
                .then(() => trimCache(ASSETS_CACHE, 60))
                .catch(() => {})
            );
          }
          return res;
        });
      })
    );
    return;
  }

  // Other shell files (manifest, favicon, theme-init): NetworkFirst with cache fallback
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          event.waitUntil(
            caches
              .open(SHELL_CACHE)
              .then((cache) => cache.put(request, copy))
              .catch(() => {})
          );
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

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

self.addEventListener('push', (event) => {
  const payload = {
    title: 'WaitWhat',
    body: 'New agent skills and IT updates landed.',
    url: '/',
    tag: 'waitwhat-digest',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.title === 'string' && parsed.title.trim()) payload.title = parsed.title.trim();
        if (typeof parsed.body === 'string' && parsed.body.trim()) payload.body = parsed.body.trim();
        if (typeof parsed.url === 'string' && parsed.url.trim()) payload.url = safeRelativeUrl(parsed.url);
        if (typeof parsed.tag === 'string' && parsed.tag.trim()) payload.tag = parsed.tag.trim();
      }
    } catch {
      try {
        const text = event.data.text();
        if (typeof text === 'string' && text.trim()) {
          payload.body = text.trim();
        }
      } catch {
        // Keep default fallback payload so iOS WebKit always sees a visible notification
      }
    }
  }

  event.waitUntil(
    self.registration
      .showNotification(payload.title, {
        body: payload.body,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        tag: payload.tag,
        renotify: true,
        data: { url: payload.url },
      })
      .catch(() =>
        // Minimal fallback guarantees a visible notification so iOS never revokes push permission
        self.registration.showNotification(payload.title, {
          body: payload.body,
          data: { url: payload.url },
        })
      )
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        let nextSub = event.newSubscription || null;
        if (!nextSub) {
          const keyRes = await fetch('/api/push/vapid-key', { cache: 'no-store' });
          if (!keyRes.ok) return;
          const keyData = await keyRes.json();
          if (!keyData || !keyData.publicKey) return;
          nextSub = await self.registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
          });
        }

        if (nextSub) {
          await fetch('/api/push/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              subscription: nextSub.toJSON(),
              deviceLabel: 'Renewed PWA',
            }),
          });
        }

        const oldEndpoint = event.oldSubscription && event.oldSubscription.endpoint;
        if (oldEndpoint && (!nextSub || nextSub.endpoint !== oldEndpoint)) {
          await fetch('/api/push/unsubscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: oldEndpoint }),
          }).catch(() => {});
        }
      } catch {
        // Ignore transient offline failures during background key rotation
      }
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = safeRelativeUrl(event.notification.data && event.notification.data.url);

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
