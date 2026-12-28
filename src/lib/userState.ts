import { sanitizeMutedTopicIds } from '../../shared/watchlist';
import type { FeedItem, SortMode, TabKey } from './types';

const USER_STATE_KEY = 'waitwhat-user-state-v1';
const USER_PREFS_KEY = 'waitwhat-user-prefs-v1';
const LEGACY_TOKEN_KEY = 'waitwhat-session-token';
const MAX_STORED_IDS = 500;

const VALID_TABS: readonly TabKey[] = ['all', 'skill', 'technique', 'term', 'topic', 'saved'];
const VALID_PAGE_SIZES = [6, 12, 24] as const;

export interface UserState {
  knownIds: number[];
  savedIds: number[];
}

export interface UserPreferences {
  activeTab: TabKey;
  includeKnown: boolean;
  sort: SortMode;
  pageSize: number;
  globalSimple: boolean;
  pushEnabled: boolean;
  mutedTopics: string[];
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  activeTab: 'all',
  includeKnown: false,
  sort: 'newest',
  pageSize: 6,
  globalSimple: false,
  pushEnabled: false,
  mutedTopics: [],
};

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

export function loadUserPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(USER_PREFS_KEY);
    if (!raw) return { ...DEFAULT_USER_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<Record<keyof UserPreferences, unknown>>;
    const activeTab =
      typeof parsed.activeTab === 'string' && (VALID_TABS as readonly string[]).includes(parsed.activeTab)
        ? (parsed.activeTab as TabKey)
        : DEFAULT_USER_PREFERENCES.activeTab;
    const includeKnown =
      typeof parsed.includeKnown === 'boolean' ? parsed.includeKnown : DEFAULT_USER_PREFERENCES.includeKnown;
    const sort: SortMode = parsed.sort === 'popular' ? 'popular' : 'newest';
    const rawSize = Number(parsed.pageSize);
    const pageSize = (VALID_PAGE_SIZES as readonly number[]).includes(rawSize)
      ? rawSize
      : DEFAULT_USER_PREFERENCES.pageSize;
    const globalSimple =
      typeof parsed.globalSimple === 'boolean' ? parsed.globalSimple : DEFAULT_USER_PREFERENCES.globalSimple;
    const pushEnabled =
      typeof parsed.pushEnabled === 'boolean' ? parsed.pushEnabled : DEFAULT_USER_PREFERENCES.pushEnabled;
    const mutedTopics = sanitizeMutedTopicIds(parsed.mutedTopics);
    return { activeTab, includeKnown, sort, pageSize, globalSimple, pushEnabled, mutedTopics };
  } catch {
    return { ...DEFAULT_USER_PREFERENCES };
  }
}

export function saveUserPreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(USER_PREFS_KEY, JSON.stringify(prefs));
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

export function safeHttpUrl(raw: string): string {
  if (!raw) return '';
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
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
