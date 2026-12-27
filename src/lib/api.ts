import type { AppSettings, FeedItem, ItemCounts, PaginationMeta, SortMode, SyncResponse, SyncRun } from './types';

const TOKEN_STORAGE_KEY = 'waitwhat-session-token';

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
    }
  },

  getItems: (params: {
    category?: string;
    saved?: boolean;
    includeKnown?: boolean;
    q?: string;
    sort?: SortMode;
    page?: number;
    pageSize?: number;
  }) => {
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
    return apiFetch<{ items: FeedItem[]; pagination: PaginationMeta; counts: ItemCounts }>(
      `/api/items?${sp.toString()}`
    );
  },

  getItem: (id: number) => apiFetch<{ item: FeedItem }>(`/api/items/${id}`),

  updateItem: (id: number, patch: { status?: 'new' | 'known'; bookmarked?: boolean }) =>
    apiFetch<{ item: FeedItem; counts: ItemCounts }>(`/api/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  syncNow: () =>
    apiFetch<SyncResponse>('/api/sync', {
      method: 'POST',
    }),

  getSettings: () => apiFetch<{ settings: AppSettings; runs: SyncRun[] }>('/api/settings'),

  updateWatchlist: (watchlistTopics: string[]) =>
    apiFetch<{ settings: AppSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({ watchlistTopics }),
    }),

  getVapidPublicKey: () => apiFetch<{ publicKey: string }>('/api/push/vapid-key'),

  subscribePush: (subscription: PushSubscriptionJSON, deviceLabel: string) =>
    apiFetch<{ ok: boolean; pushDeviceCount: number }>('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({ subscription, deviceLabel }),
    }),

  unsubscribePush: (endpoint: string) =>
    apiFetch<{ ok: boolean; pushDeviceCount: number }>('/api/push/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ endpoint }),
    }),

  sendTestPush: () =>
    apiFetch<{ ok: boolean; sent: number; failed: number; note: string }>('/api/push/test', {
      method: 'POST',
    }),
};
