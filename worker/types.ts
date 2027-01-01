export type FeedCategory = 'skill' | 'technique' | 'term' | 'topic';

export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  INGEST_SECRET?: string;
  GITHUB_TOKEN?: string;
  DAILY_CRON_LABEL?: string;
}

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

export interface NewFeedItemInput {
  slug: string;
  category: FeedCategory;
  title: string;
  sharp: SharpContent;
  simple: SimpleContent;
  tags: string[];
  sources: SourceLink[];
  installCmd?: string;
  primaryUrl?: string;
  sourcePlatform?: string;
  engagementScore?: number;
  isStarter?: boolean;
}

export interface RawSignalInput {
  url: string;
  title: string;
  snippet?: string;
  platform: string;
  score?: number;
  publishedAt?: string;
}

export interface RawSignalRow {
  id: number;
  url_hash: string;
  url: string;
  title: string;
  snippet: string;
  platform: string;
  score: number;
  published_at: string;
  fetched_at: string;
  processed: number;
}

export interface PushSubscriptionRow {
  id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  device_label: string;
  created_at: string;
  last_pushed_at: string | null;
}

export interface SyncRunRow {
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

export type GeminiStatus = 'ok' | 'quota_exceeded' | 'overloaded' | 'error' | 'missing';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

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
