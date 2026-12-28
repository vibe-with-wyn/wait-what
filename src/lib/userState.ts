import type { FeedItem } from './types';

const USER_STATE_KEY = 'waitwhat-user-state-v1';
const LEGACY_TOKEN_KEY = 'waitwhat-session-token';
const MAX_STORED_IDS = 500;

export interface UserState {
  knownIds: number[];
  savedIds: number[];
}

function sanitizeIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<number>();
  for (const val of raw) {
    const n = Number(val);
    if (Number.isSafeInteger(n) && n > 0 && n <= 2147483647) {
      unique.add(n);
      if (unique.size >= MAX_STORED_IDS) break;
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function loadUserState(): UserState {
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    const raw = localStorage.getItem(USER_STATE_KEY);
    if (!raw) return { knownIds: [], savedIds: [] };
    const parsed = JSON.parse(raw) as { knownIds?: unknown; savedIds?: unknown };
    return {
      knownIds: sanitizeIds(parsed?.knownIds),
      savedIds: sanitizeIds(parsed?.savedIds),
    };
  } catch {
    return { knownIds: [], savedIds: [] };
  }
}

export function saveUserState(state: UserState): void {
  try {
    localStorage.setItem(
      USER_STATE_KEY,
      JSON.stringify({
        knownIds: sanitizeIds(state.knownIds),
        savedIds: sanitizeIds(state.savedIds),
      })
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function setItemKnownState(state: UserState, id: number, known: boolean): UserState {
  const next = new Set(state.knownIds);
  if (known) next.add(id);
  else next.delete(id);
  return {
    ...state,
    knownIds: sanitizeIds(Array.from(next)),
  };
}

export function setItemSavedState(state: UserState, id: number, saved: boolean): UserState {
  const next = new Set(state.savedIds);
  if (saved) next.add(id);
  else next.delete(id);
  return {
    ...state,
    savedIds: sanitizeIds(Array.from(next)),
  };
}

export function applyUserStateToItem(item: FeedItem, state: UserState): FeedItem {
  return {
    ...item,
    status: state.knownIds.includes(item.id) ? 'known' : 'new',
    bookmarked: state.savedIds.includes(item.id),
  };
}

export function applyUserStateToItems(items: FeedItem[], state: UserState): FeedItem[] {
  if (state.knownIds.length === 0 && state.savedIds.length === 0) return items;
  const knownSet = new Set(state.knownIds);
  const savedSet = new Set(state.savedIds);
  return items.map((item) => ({
    ...item,
    status: knownSet.has(item.id) ? 'known' : 'new',
    bookmarked: savedSet.has(item.id),
  }));
}
