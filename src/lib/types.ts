export type FeedCategory = 'skill' | 'technique' | 'term' | 'topic';
export type TabKey = 'all' | FeedCategory | 'saved';
export type SortMode = 'newest' | 'popular';

export interface SharpContent {
  headline: string;
  summary: string;
  hype: string;
  reality: string;
  whyCare: string;
}

export interface SimpleContent {
  summary: string;
  analogy: string;
  tldr: string;
}

export interface SourceLink {
  title: string;
  url: string;
  platform: string;
  score?: number;
}

export interface FeedItem {
  id: number;
  slug: string;
  category: FeedCategory;
  title: string;
  sharp: SharpContent;
  simple: SimpleContent;
  tags: string[];
  sources: SourceLink[];
  installCmd: string;
  primaryUrl: string;
  sourcePlatform: string;
  engagementScore: number;
  isStarter: boolean;
  status: 'new' | 'known';
  bookmarked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ItemCounts {
  all: number;
  skill: number;
  technique: number;
  term: number;
  topic: number;
  saved: number;
  known: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export type GeminiStatus = 'ok' | 'quota_exceeded' | 'overloaded' | 'error' | 'missing';

export interface AppSettings {
  watchlistTopics: string[];
  dailyCronLabel: string;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  hasGeminiKey: boolean;
  geminiModel: string;
  geminiStatus: GeminiStatus;
  geminiStatusMessage: string | null;
  geminiStatusAt: string | null;
  geminiCallsToday: number;
  manualSyncsToday: number;
  manualSyncLimit: number;
  hasVapidKeys: boolean;
  pushDeviceCount: number;
}

export interface SyncRun {
  id: number;
  started_at: string;
  finished_at: string | null;
  status: string;
  source_mode: string;
  signals_count: number;
  items_created: number;
  push_sent: number;
  note: string;
}

export interface SyncResponse {
  ok: boolean;
  limitReached?: boolean;
  mode: 'gemini' | 'heuristic';
  geminiStatus: GeminiStatus;
  signalsCollected: number;
  itemsCreated: number;
  pushSent: number;
  manualSyncsToday: number;
  manualSyncLimit: number;
  note: string;
}
