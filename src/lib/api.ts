import type { AppSettings, FeedItem, ItemCounts, PaginationMeta, SortMode, SyncResponse, SyncRun } from './types';

const TOKEN_STORAGE_KEY = 'waitwhat-session-token';
const FEED_CACHE_TTL_MS = 60 * 1000; // 60s client-side TTL cuts repeat Worker + D1 reads
const SETTINGS_CACHE_TTL_MS = 30 * 1000;
const MAX_FEED_CACHE_ENTRIES = 24;

export interface FeedResponse {
  items: FeedItem[];
  pagination: PaginationMeta;
  counts: ItemCounts;
}

export interface SettingsResponse {
  settings: AppSettings;
  runs: SyncRun[];
}

interface CacheEntry<T> {
  data: T;
  etag?: string;
  storedAt: number;
}

const feedCache = new Map<string, CacheEntry<FeedResponse>>();
let settingsCache: CacheEntry<SettingsResponse> | null = null;

export function invalidateFeedCache(): void {
  feedCache.clear();
}

export function invalidateAllClientCaches(): void {
  feedCache.clear();
  settingsCache = null;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export class UnauthorizedError extends Error {
  constructor() {
    super('Session locked');
    this.name = 'UnauthorizedError';
  }
}

function buildItemsQueryKey(params: {
  category?: string;
  saved?: boolean;
  includeKnown?: boolean;
  q?: string;
  sort?: SortMode;
  page?: number;
  pageSize?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.category && params.category !== 'all' && params.category !== 'saved') {
    sp.set('category', params.category);
  }
  if (params.saved) sp.set('saved', '1');
  if (params.includeKnown) sp.set('includeKnown', '1');
  if (params.q?.trim()) sp.set('q', params.q.trim());
  if (params.sort && params.sort !== 'newest') sp.set('sort', params.sort);
  if (params.page && params.page > 1) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  const qs = sp.toString();
  return qs ? `/api/items?${qs}` : '/api/items';
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'same-origin',
  });

  if (res.status === 401) {
    setStoredToken(null);
    invalidateAllClientCaches();
    throw new UnauthorizedError();
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  checkSession: () => apiFetch<{ authenticated: boolean; usingDefaultPin: boolean }>('/api/auth/session'),

  unlock: async (pin: string) => {
    invalidateAllClientCaches();
    const res = await apiFetch<{ ok: boolean; token: string; expiresAt: number }>('/api/auth/unlock', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
    if (res.token) setStoredToken(res.token);
    return res;
  },

  lock: async () => {
    try {
      await apiFetch('/api/auth/lock', { method: 'POST' });
    } finally {
      setStoredToken(null);
      invalidateAllClientCaches();
    }
  },

  peekItemsCache: (params: {
    category?: string;
    saved?: boolean;
    includeKnown?: boolean;
    q?: string;
    sort?: SortMode;
    page?: number;
    pageSize?: number;
  }): FeedResponse | null => {
    const key = buildItemsQueryKey(params);
    const entry = feedCache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.storedAt > FEED_CACHE_TTL_MS) return null;
    return entry.data;
  },

  getItems: async (
    params: {
      category?: string;
      saved?: boolean;
      includeKnown?: boolean;
      q?: string;
      sort?: SortMode;
      page?: number;
      pageSize?: number;
    },
    opts: { signal?: AbortSignal; force?: boolean } = {}
  ): Promise<FeedResponse> => {
    const path = buildItemsQueryKey(params);
    const cached = feedCache.get(path);
    const now = Date.now();

    // Fresh in-memory hit: zero network / Worker / D1 requests
    if (!opts.force && cached && now - cached.storedAt < FEED_CACHE_TTL_MS) {
      return cached.data;
    }

    const token = getStoredToken();
    const headers = new Headers();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (cached?.etag) headers.set('If-None-Match', cached.etag);

    const res = await fetch(path, {
      headers,
      credentials: 'same-origin',
      signal: opts.signal,
    });

    if (res.status === 401) {
      setStoredToken(null);
      invalidateAllClientCaches();
      throw new UnauthorizedError();
    }

    // 304 Not Modified: reuse cached JSON and refresh TTL
    if (res.status === 304 && cached) {
      cached.storedAt = now;
      return cached.data;
    }

    const data = (await res.json().catch(() => ({}))) as FeedResponse & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }

    if (feedCache.size >= MAX_FEED_CACHE_ENTRIES) {
      const oldestKey = feedCache.keys().next().value;
      if (oldestKey) feedCache.delete(oldestKey);
    }
    feedCache.set(path, {
      data,
      etag: res.headers.get('ETag') || undefined,
      storedAt: now,
    });

    return data;
  },

  getItem: (id: number) => apiFetch<{ item: FeedItem }>(`/api/items/${id}`),

  updateItem: async (id: number, patch: { status?: 'new' | 'known'; bookmarked?: boolean }) => {
    const res = await apiFetch<{ item: FeedItem; counts: ItemCounts }>(`/api/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    invalidateFeedCache();
    return res;
  },

  syncNow: async () => {
    const res = await apiFetch<SyncResponse>('/api/sync', {
      method: 'POST',
    });
    invalidateAllClientCaches();
    return res;
  },

  getSettings: async (opts: { force?: boolean } = {}): Promise<SettingsResponse> => {
    const now = Date.now();
    if (!opts.force && settingsCache && now - settingsCache.storedAt < SETTINGS_CACHE_TTL_MS) {
      return settingsCache.data;
    }
    const data = await apiFetch<SettingsResponse>('/api/settings');
    settingsCache = { data, storedAt: now };
    return data;
  },

  updateWatchlist: async (watchlistTopics: string[]) => {
    const res = await apiFetch<{ settings: AppSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ watchlistTopics }),
    });
    settingsCache = null;
    return res;
  },

  getVapidPublicKey: () => apiFetch<{ publicKey: string }>('/api/push/vapid-key'),

  subscribePush: async (subscription: PushSubscriptionJSON, deviceLabel: string) => {
    const res = await apiFetch<{ ok: boolean; pushDeviceCount: number }>('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({ subscription, deviceLabel }),
    });
    settingsCache = null;
    return res;
  },

  unsubscribePush: async (endpoint: string) => {
    const res = await apiFetch<{ ok: boolean; pushDeviceCount: number }>('/api/push/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ endpoint }),
    });
    settingsCache = null;
    return res;
  },

  sendTestPush: () =>
    apiFetch<{ ok: boolean; sent: number; failed: number; note: string }>('/api/push/test', {
      method: 'POST',
    }),
};
