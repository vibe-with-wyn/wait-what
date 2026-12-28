import { api } from './api';

declare const __WW_APP_BUILD_ID__: string;

const CURRENT_BUILD_ID =
  typeof __WW_APP_BUILD_ID__ !== 'undefined' ? __WW_APP_BUILD_ID__ : 'dev';

export interface PlatformInfo {
  isIos: boolean;
  isBrave: boolean;
  isStandalone: boolean;
  supportsPush: boolean;
  needsIosHomeScreen: boolean;
  deviceLabel: string;
}

export function detectPlatform(): PlatformInfo {
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const isBrave = Boolean((navigator as Navigator & { brave?: unknown }).brave);

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  const supportsPush =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  let deviceLabel = 'Desktop Browser';
  if (/iPhone/.test(ua)) deviceLabel = 'iPhone PWA';
  else if (/iPad/.test(ua)) deviceLabel = 'iPad PWA';
  else if (/Android/.test(ua)) deviceLabel = 'Android Phone';
  else if (/Windows/.test(ua)) deviceLabel = isBrave ? 'Windows PC (Brave)' : 'Windows PC';
  else if (/Mac/.test(ua)) deviceLabel = isBrave ? 'Mac (Brave)' : 'Mac';

  return {
    isIos,
    isBrave,
    isStandalone,
    supportsPush,
    needsIosHomeScreen: isIos && !isStandalone,
    deviceLabel,
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    // updateViaCache: 'none' ensures browsers always fetch fresh sw.js on update checks
    return await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    });
  } catch {
    return null;
  }
}

export function watchServiceWorkerUpdates(onUpdateReady: (applyUpdate: () => void) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  let reloading = false;
  let notified = false;
  let lastCheckAt = 0;
  const CHECK_INTERVAL_MS = 2 * 1000;
  const PERIODIC_CHECK_MS = 5 * 60 * 1000;
  let registration: ServiceWorkerRegistration | null = null;
  let active = true;

  const triggerReloadOnce = () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  };

  const applyPendingUpdate = () => {
    const waiting = registration?.waiting;
    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
      // Fallback for iOS standalone WebKit if controllerchange is delayed or missed
      window.setTimeout(triggerReloadOnce, 1200);
      return;
    }

    // No waiting SW (e.g. detected via /version.json on iOS or non-SW context): clear shell caches and reload
    if ('caches' in window) {
      void caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => k.startsWith('waitwhat-shell-') || k.startsWith('waitwhat-api-'))
              .map((k) => caches.delete(k))
          )
        )
        .catch(() => {})
        .finally(triggerReloadOnce);
    } else {
      triggerReloadOnce();
    }
  };

  const notifyOnce = () => {
    if (!active || notified) return;
    notified = true;
    onUpdateReady(applyPendingUpdate);
  };

  const watchInstallingWorker = (worker: ServiceWorker | null | undefined) => {
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker?.controller) {
        notifyOnce();
      }
    });
  };

  const handleUpdateFound = () => {
    watchInstallingWorker(registration?.installing);
  };

  const probeVersionManifest = async () => {
    if (!active || notified || !navigator.onLine || CURRENT_BUILD_ID === 'dev') return;
    try {
      const res = await fetch(`/version.json?_=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as { buildId?: string } | null;
      if (data?.buildId && data.buildId !== CURRENT_BUILD_ID) {
        // Kick SW update in background and notify immediately (works even when iOS throttles sw.js checks)
        void registration?.update().catch(() => {});
        notifyOnce();
      }
    } catch {
      // Offline or transient network glitch: ignore quietly
    }
  };

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', triggerReloadOnce);

    void registerServiceWorker().then((reg) => {
      if (!active || !reg) return;
      registration = reg;

      // Catch already-waiting OR already-installing workers (fixes boot race with preloadWaitWhat)
      if (reg.waiting && navigator.serviceWorker.controller) {
        notifyOnce();
      }
      if (reg.installing) {
        watchInstallingWorker(reg.installing);
      }

      reg.addEventListener('updatefound', handleUpdateFound);
      void reg.update().catch(() => {});
    });
  }

  const checkForUpdate = (force = false) => {
    if (!active || notified || document.visibilityState === 'hidden') return;
    const now = Date.now();
    if (!force && now - lastCheckAt < CHECK_INTERVAL_MS) return;
    lastCheckAt = now;
    if (registration) {
      void registration.update().catch(() => {});
    }
    void probeVersionManifest();
  };

  const handleVisibilityChange = () => checkForUpdate();
  const handleFocus = () => checkForUpdate();
  const handleOnline = () => checkForUpdate();
  const handlePageShow = (event: PageTransitionEvent) => {
    // Always re-check when iOS Safari/PWA restores a page from BFCache (persisted === true)
    checkForUpdate(event.persisted === true);
  };

  // Initial /version.json check shortly after boot (deferred 1.5s so it never competes with LCP)
  const initialTimer = window.setTimeout(() => {
    if (lastCheckAt === 0) {
      checkForUpdate(true);
    }
  }, 1500);

  const periodicTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      checkForUpdate();
    }
  }, PERIODIC_CHECK_MS);

  // Cover all resume events across iOS Home Screen PWA (pageshow/focus), Android PWA, and Desktop
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('focus', handleFocus);
  window.addEventListener('pageshow', handlePageShow);
  window.addEventListener('online', handleOnline);

  return () => {
    active = false;
    window.clearTimeout(initialTimer);
    window.clearInterval(periodicTimer);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener('controllerchange', triggerReloadOnce);
    }
    registration?.removeEventListener('updatefound', handleUpdateFound);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('focus', handleFocus);
    window.removeEventListener('pageshow', handlePageShow);
    window.removeEventListener('online', handleOnline);
  };
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function enableWebPush(deviceLabel: string): Promise<{ pushDeviceCount: number }> {
  const registered = await registerServiceWorker();
  if (!registered) throw new Error('Service Worker is unavailable in this browser.');

  const reg = await navigator.serviceWorker.ready;

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(
      'Notifications are blocked for this site. Click the icon left of the address bar -> Site settings -> Notifications -> Allow.'
    );
  }

  const { publicKey } = await api.getVapidPublicKey();
  if (!publicKey) {
    throw new Error('VAPID public key is missing on the Worker.');
  }

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/push service error/i.test(msg)) {
        const isBrave = Boolean((navigator as Navigator & { brave?: unknown }).brave);
        if (isBrave) {
          throw new Error(
            'Brave blocks Web Push by default. Open brave://settings/privacy, turn on "Use Google services for push messaging", and relaunch Brave.'
          );
        }
        throw new Error(
          'Push service rejected registration. Try opening http://localhost:8787 (instead of 127.0.0.1) or check browser push privacy settings.'
        );
      }
      throw err;
    }
  }

  const res = await api.subscribePush(sub.toJSON(), deviceLabel);
  return { pushDeviceCount: res.pushDeviceCount };
}

export async function disableWebPush(): Promise<{ pushDeviceCount: number }> {
  const sub = await getCurrentPushSubscription();
  if (!sub) return { pushDeviceCount: 0 };
  const endpoint = sub.endpoint;
  await sub.unsubscribe().catch(() => {});
  const res = await api.unsubscribePush(endpoint);
  return { pushDeviceCount: res.pushDeviceCount };
}
