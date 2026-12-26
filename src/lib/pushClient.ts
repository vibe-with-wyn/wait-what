import { api } from './api';

export interface PlatformInfo {
  isIos: boolean;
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

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  const supportsPush =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  let deviceLabel = 'Desktop Browser';
  if (/iPhone/.test(ua)) deviceLabel = 'iPhone PWA';
  else if (/iPad/.test(ua)) deviceLabel = 'iPad PWA';
  else if (/Android/.test(ua)) deviceLabel = 'Android Phone';
  else if (/Windows/.test(ua)) deviceLabel = 'Windows PC';
  else if (/Mac/.test(ua)) deviceLabel = 'Mac';

  return {
    isIos,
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
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    return null;
  }
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function enableWebPush(deviceLabel: string): Promise<{ pushDeviceCount: number }> {
  const reg = (await registerServiceWorker()) || (await navigator.serviceWorker.ready);
  if (!reg) throw new Error('Service Worker is unavailable in this browser.');

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was denied.');
  }

  const { publicKey } = await api.getVapidPublicKey();
  if (!publicKey) {
    throw new Error('VAPID public key is missing on the Worker.');
  }

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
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
