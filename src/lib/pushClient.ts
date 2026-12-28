import { api } from './api';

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
  if (!('serviceWorker' in navigator)) return () => {};

  let reloading = false;
  let notified = false;
  let lastCheckAt = Date.now();
  const CHECK_INTERVAL_MS = 60 * 1000;

  const triggerReloadOnce = () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  };

  navigator.serviceWorker.addEventListener('controllerchange', triggerReloadOnce);

  const notifyForWaiting = (reg: ServiceWorkerRegistration) => {
    if (notified || !reg.waiting || !navigator.serviceWorker.controller) return;
    notified = true;
    onUpdateReady(() => {
      if (reg.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      } else {
        triggerReloadOnce();
      }
    });
  };

  let registration: ServiceWorkerRegistration | null = null;
  let active = true;

  const handleUpdateFound = () => {
    const reg = registration;
    if (!reg || !reg.installing) return;
    const installing = reg.installing;
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) {
        notifyForWaiting(reg);
      }
    });
  };

  void registerServiceWorker().then((reg) => {
    if (!active || !reg) return;
    registration = reg;
    notifyForWaiting(reg);
    reg.addEventListener('updatefound', handleUpdateFound);
    // Check immediately on boot in case a newer deploy landed since last visit
    void reg.update().catch(() => {});
  });

  const checkForUpdate = () => {
    if (!registration || document.visibilityState === 'hidden') return;
    const now = Date.now();
    if (now - lastCheckAt < CHECK_INTERVAL_MS) return;
    lastCheckAt = now;
    void registration.update().catch(() => {});
  };

  document.addEventListener('visibilitychange', checkForUpdate);
  window.addEventListener('online', checkForUpdate);

  return () => {
    active = false;
    navigator.serviceWorker.removeEventListener('controllerchange', triggerReloadOnce);
    registration?.removeEventListener('updatefound', handleUpdateFound);
    document.removeEventListener('visibilitychange', checkForUpdate);
    window.removeEventListener('online', checkForUpdate);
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
