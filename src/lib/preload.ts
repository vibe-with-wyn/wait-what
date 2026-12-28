import { api } from './api';
import { getCurrentPushSubscription, registerServiceWorker } from './pushClient';
import type { AppSettings, FeedItem, ItemCounts, PaginationMeta, SyncRun } from './types';
import { applyUserStateToItem, applyUserStateToItems, type UserPreferences, type UserState } from './userState';

export interface BootResult {
  pushEnabled: boolean | null;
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
  prefs: UserPreferences,
  userState: UserState,
  onProgress: (percent: number, stage: string) => void
): Promise<BootResult> {
  onProgress(22, 'Loading fonts, icons, and offline shell...');

  // Stage 1: Load fonts, core PWA icons, manifest, and Service Worker in parallel
  const [, , , , swResult] = await Promise.all([
    preloadFonts(),
    preloadImage('/favicon.svg'),
    preloadImage('/icons/icon-192.png'),
    preloadManifest(),
    withTimeout<PushSubscription | null | 'timeout'>(
      registerServiceWorker().then(() => getCurrentPushSubscription()),
      1800,
      'timeout'
    ),
  ]);

  // Keep null on timeout so App.tsx preserves the user's saved push preference until SW finishes reconciling
  const pushEnabled = swResult === 'timeout' ? null : Boolean(swResult);

  // Stage 2: Preload Page 1 feed using the user's saved tab/sort/pageSize/known prefs
  onProgress(68, 'Pulling the latest tech chatter...');
  const urlItemId = Number(new URLSearchParams(window.location.search).get('item') || 0);
  const isSavedTab = prefs.activeTab === 'saved';

  try {
    const [feedRes, settingsRes, deepLinkRes] = await Promise.all([
      api.getItems({
        category: prefs.activeTab,
        saved: isSavedTab,
        includeKnown: prefs.includeKnown,
        excludeIds: !isSavedTab && !prefs.includeKnown ? userState.knownIds : undefined,
        includeIds: isSavedTab ? userState.savedIds : undefined,
        knownIds: isSavedTab || prefs.includeKnown ? userState.knownIds : undefined,
        savedIds: !isSavedTab ? userState.savedIds : undefined,
        mutedTopics: prefs.mutedTopics.length > 0 ? prefs.mutedTopics : undefined,
        sort: prefs.sort,
        page: 1,
        pageSize: prefs.pageSize,
      }),
      api.getSettings(),
      urlItemId > 0 ? api.getItem(urlItemId).catch(() => null) : Promise.resolve(null),
    ]);

    onProgress(100, 'Ready.');
    return {
      pushEnabled,
      initialFeed: {
        ...feedRes,
        items: applyUserStateToItems(feedRes.items, userState),
      },
      initialSettings: settingsRes,
      deepLinkedItem: deepLinkRes?.item ? applyUserStateToItem(deepLinkRes.item, userState) : null,
    };
  } catch {
    onProgress(100, 'Ready.');
    return { pushEnabled };
  }
}
