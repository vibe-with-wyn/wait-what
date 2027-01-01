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

async function preloadFonts(): Promise<void> {
  if (!('fonts' in document)) return;
  // Cap font wait to 350ms so slow font networks never stall LCP
  await withTimeout(document.fonts.ready.then(() => undefined), 350, undefined);
}

export async function preloadWaitWhat(
  prefs: UserPreferences,
  userState: UserState,
  onProgress: (percent: number, stage: string) => void
): Promise<BootResult> {
  onProgress(30, 'Pulling the latest tech chatter...');

  const urlItemId = Number(new URLSearchParams(window.location.search).get('item') || 0);
  const isSavedTab = prefs.activeTab === 'saved';

  // Fire initial feed, settings, deep-link, fonts, and SW push check ALL IN PARALLEL (zero boot waterfall)
  const feedPromise = api
    .getItems({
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
    })
    .catch(() => null);

  // Never let an uncached offline /api/settings failure discard a cached feed
  const settingsPromise = api.getSettings().catch(() => null);
  const deepLinkPromise = urlItemId > 0 ? api.getItem(urlItemId).catch(() => null) : Promise.resolve(null);

  // Register SW in background and check existing push subscription with a tight 350ms budget
  const swPushPromise = withTimeout<PushSubscription | null | 'timeout'>(
    registerServiceWorker().then(() => getCurrentPushSubscription()),
    350,
    'timeout'
  );

  const [feedRes, settingsRes, deepLinkRes, swResult] = await Promise.all([
    feedPromise,
    settingsPromise,
    deepLinkPromise,
    swPushPromise,
    preloadFonts(),
  ]);

  const pushEnabled = swResult === 'timeout' ? null : Boolean(swResult);
  onProgress(100, 'Ready.');

  return {
    pushEnabled,
    initialFeed: feedRes
      ? {
          ...feedRes,
          items: applyUserStateToItems(feedRes.items, userState),
        }
      : undefined,
    initialSettings: settingsRes ?? undefined,
    deepLinkedItem: deepLinkRes?.item ? applyUserStateToItem(deepLinkRes.item, userState) : null,
  };
}
