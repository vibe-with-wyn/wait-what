import { api, UnauthorizedError } from './api';
import { getCurrentPushSubscription, registerServiceWorker } from './pushClient';
import type { AppSettings, FeedItem, ItemCounts, PaginationMeta, SyncRun } from './types';

export interface BootResult {
  authenticated: boolean;
  usingDefaultPin: boolean;
  pushEnabled: boolean;
  initialFeed?: {
    items: FeedItem[];
    pagination: PaginationMeta;
    counts: ItemCounts;
  };
  initialSettings?: {
    settings: AppSettings;
    runs: SyncRun[];
  };
  deepLinkedItem?: FeedItem | null;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);
    promise
      .then((val) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(val);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      });
  });
}

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });
}

async function preloadFonts(): Promise<void> {
  if (!('fonts' in document)) return;
  await withTimeout(document.fonts.ready.then(() => undefined), 1600, undefined);
}

async function preloadManifest(): Promise<void> {
  await withTimeout(
    fetch('/manifest.webmanifest', { cache: 'force-cache' })
      .then(() => undefined)
      .catch(() => undefined),
    1200,
    undefined
  );
}

export async function preloadWaitWhat(
  pageSize: number,
  onProgress: (percent: number, stage: string) => void
): Promise<BootResult> {
  onProgress(18, 'Loading fonts, icons, and offline shell...');

  // Stage 1: Load fonts, core PWA icons, manifest, and Service Worker in parallel
  const [, , , , swResult] = await Promise.all([
    preloadFonts(),
    preloadImage('/favicon.svg'),
    preloadImage('/icons/icon-192.png'),
    preloadManifest(),
    withTimeout(
      registerServiceWorker().then(() => getCurrentPushSubscription()),
      1800,
      null
    ),
  ]);

  const pushEnabled = Boolean(swResult);
  onProgress(54, 'Checking your clearance...');

  // Stage 2: Check PIN session
  let authenticated = false;
  let usingDefaultPin = false;
  try {
    const session = await api.checkSession();
    authenticated = session.authenticated;
    usingDefaultPin = session.usingDefaultPin;
  } catch {
    authenticated = false;
  }

  if (!authenticated) {
    onProgress(100, 'Ready for your PIN.');
    return { authenticated: false, usingDefaultPin, pushEnabled };
  }

  // Stage 3: Preload Page 1 feed, settings, and any notification deep-linked item
  onProgress(78, 'Pulling the latest tech chatter...');
  const urlItemId = Number(new URLSearchParams(window.location.search).get('item') || 0);

  try {
    const [feedRes, settingsRes, deepLinkRes] = await Promise.all([
      api.getItems({ page: 1, pageSize }),
      api.getSettings(),
      urlItemId > 0 ? api.getItem(urlItemId).catch(() => null) : Promise.resolve(null),
    ]);

    onProgress(100, 'Ready.');
    return {
      authenticated: true,
      usingDefaultPin,
      pushEnabled,
      initialFeed: feedRes,
      initialSettings: settingsRes,
      deepLinkedItem: deepLinkRes?.item ?? null,
    };
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      onProgress(100, 'Session expired.');
      return { authenticated: false, usingDefaultPin, pushEnabled };
    }
    onProgress(100, 'Ready.');
    return { authenticated: true, usingDefaultPin, pushEnabled };
  }
}
