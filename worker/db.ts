import {
  DEFAULT_WATCHLIST_QUERIES,
  WATCHLIST_TOPIC_IDS,
  getKeywordsForMutedTopics,
  sanitizeMutedTopicIds,
} from '../shared/watchlist';
import type {
  AppSettings,
  Env,
  FeedCategory,
  FeedItem,
  GeminiStatus,
  NewFeedItemInput,
  PaginationMeta,
  PushSubscriptionRow,
  RawSignalInput,
  RawSignalRow,
  SharpContent,
  SimpleContent,
  SourceLink,
  SyncRunRow,
} from './types';

export const DEFAULT_WATCHLIST_TOPICS = DEFAULT_WATCHLIST_QUERIES;

const STARTER_ITEMS: NewFeedItemInput[] = [
  {
    slug: 'skill-last30days-skill',
    category: 'skill',
    title: 'last30days-skill (Social Signal Research)',
    sharp: {
      headline: 'Collects Reddit, Hacker News, GitHub, YouTube, and X discussions from the past 30 days.',
      summary:
        'An open-source agent skill by Matt Van Horn that searches developer forums and social threads from the last 30 days, ranking results by upvotes, comments, and engagement instead of standard SEO rankings.',
      hype: 'Promoters describe it as a replacement for traditional web search when researching new tools.',
      reality:
        'Reddit, Hacker News, GitHub, and Polymarket work without configuration. X and YouTube require API keys or session tokens, and it works best alongside official documentation rather than replacing it.',
      whyCare:
        'Cuts down the manual work of checking multiple forums when you want recent developer feedback on a new tool.',
    },
    simple: {
      summary:
        'A plug-in script that reads recent tech forum posts from the past month and summarizes what developers liked or ran into.',
      analogy:
        'Instead of reading a restaurant brochure, you ask people who ate there during the last 30 days.',
      tldr: 'Use it when you want recent, real-world developer feedback on a tech topic.',
    },
    tags: ['SKILL.md', 'research', 'open-source'],
    sources: [
      {
        title: 'mvanhorn/last30days-skill on GitHub',
        url: 'https://github.com/mvanhorn/last30days-skill',
        platform: 'GitHub',
      },
    ],
    installCmd: 'npx skills add mvanhorn/last30days-skill -g',
    primaryUrl: 'https://github.com/mvanhorn/last30days-skill',
    sourcePlatform: 'GitHub',
    engagementScore: 95,
    isStarter: true,
  },
  {
    slug: 'technique-scratchpad-compaction',
    category: 'technique',
    title: 'Explicit Scratchpad & Context Compaction',
    sharp: {
      headline: 'Write verified progress to a short markdown file and start a fresh thread between coding phases.',
      summary:
        'Instead of keeping one long coding-agent conversation running until old logs crowd out instructions, teams save key decisions and file state into a short handoff file and reset the session for the next step.',
      hype: 'Large 1M-token context windows led many teams to assume manual context management would become unnecessary.',
      reality:
        'Models still lose focus and make more errors when a long thread fills up with old stack traces and failed edits. Periodic compaction keeps accuracy steady and reduces token spend.',
      whyCare:
        'Improves reliability on multi-file refactors without changing models or adding extra frameworks.',
    },
    simple: {
      summary:
        'After an AI finishes a major step, have it write a short checklist of what changed, then start a new chat using only that checklist.',
      analogy:
        'Clearing old papers off your desk between tasks so you only keep the notes you still need.',
      tldr: 'Shorter, cleaner chat history reduces mistakes during long coding tasks.',
    },
    tags: ['context', 'coding-agents', 'workflow'],
    sources: [
      {
        title: 'Effective context engineering for AI agents',
        url: 'https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents',
        platform: 'Engineering',
      },
    ],
    installCmd: 'Keep a 30-line HANDOFF.md, then start a clean session for the next phase',
    primaryUrl: 'https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents',
    sourcePlatform: 'Hacker News',
    engagementScore: 88,
    isStarter: true,
  },
  {
    slug: 'term-harness-engineering',
    category: 'term',
    title: 'Harness Engineering',
    sharp: {
      headline: 'Building the tools, guardrails, and verification loops that surround an AI model.',
      summary:
        'Harness engineering covers everything outside the raw model weights: tool definitions, sandbox limits, retry logic, linters, automated tests, and context routing.',
      hype: 'Often framed as a brand-new engineering discipline separate from standard software development.',
      reality:
        'Most of the work is familiar systems and tooling engineering, though the focus is justified. Recent gains in coding-agent reliability often come from better feedback loops and test checks rather than prompt tweaks.',
      whyCare:
        'When an agent fails a task, improving its test runner or tool feedback often fixes more than rewriting the prompt.',
    },
    simple: {
      summary:
        'Building the tools, limits, and automatic checks around an AI so it can finish tasks reliably and catch its own errors.',
      analogy:
        'A fast engine still needs brakes, steering, and gauges to be drivable.',
      tldr: 'Good tools and automated checks matter as much as which AI model you pick.',
    },
    tags: ['terminology', 'architecture', 'agents'],
    sources: [
      {
        title: 'Hacker News discussions on Agent Harnesses',
        url: 'https://news.ycombinator.com/',
        platform: 'Hacker News',
      },
    ],
    installCmd: '',
    primaryUrl: 'https://news.ycombinator.com/',
    sourcePlatform: 'Hacker News',
    engagementScore: 84,
    isStarter: true,
  },
  {
    slug: 'topic-mcp-vs-cli',
    category: 'topic',
    title: 'MCP Servers vs. Plain CLI Tools',
    sharp: {
      headline: 'Developers are comparing structured MCP servers against standard CLI commands for coding agents.',
      summary:
        'Teams building agent workflows are weighing whether to expose tools through Model Context Protocol (MCP) servers upfront or let agents call local command-line tools with --help as needed.',
      hype: 'MCP gives agents a standard protocol with typed tool schemas and OAuth support across different apps and clients.',
      reality:
        'Loading dozens of MCP tool schemas upfront consumes thousands of context tokens before work starts. Many teams use MCP for remote SaaS integrations that need OAuth, and stick with lightweight CLIs for local developer tasks.',
      whyCare:
        'Helps you pick the simpler integration path instead of building an MCP server when a small CLI script fits better.',
    },
    simple: {
      summary:
        'Engineers are deciding whether AI assistants should connect to apps through a new standard called MCP or run regular command-line tools developers already use.',
      analogy:
        'Connecting lights through a central smart-home hub versus using the wall switch that is already wired in.',
      tldr: 'Use MCP for cloud services with logins; use simple CLI tools for local developer tasks.',
    },
    tags: ['MCP', 'CLI', 'debate'],
    sources: [
      {
        title: 'Model Context Protocol Specification',
        url: 'https://modelcontextprotocol.io/',
        platform: 'Web',
      },
    ],
    installCmd: '',
    primaryUrl: 'https://modelcontextprotocol.io/',
    sourcePlatform: 'Reddit',
    engagementScore: 91,
    isStarter: true,
  },
];

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowToItem(row: Record<string, unknown>): FeedItem {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    category: String(row.category) as FeedCategory,
    title: String(row.title),
    sharp: parseJson<SharpContent>(String(row.sharp_json), {
      headline: '',
      summary: '',
      hype: '',
      reality: '',
      whyCare: '',
    }),
    simple: parseJson<SimpleContent>(String(row.simple_json), {
      summary: '',
      analogy: '',
      tldr: '',
    }),
    tags: parseJson<string[]>(String(row.tags_json), []),
    sources: parseJson<SourceLink[]>(String(row.sources_json), []),
    installCmd: String(row.install_cmd || ''),
    primaryUrl: String(row.primary_url || ''),
    sourcePlatform: String(row.source_platform || 'Web'),
    engagementScore: Number(row.engagement_score || 0),
    isStarter: Number(row.is_starter || 0) === 1,
    status: 'new',
    bookmarked: false,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function sanitizeIdList(ids?: number[], max = 500): number[] {
  if (!ids || ids.length === 0) return [];
  const unique = new Set<number>();
  for (const id of ids) {
    if (Number.isSafeInteger(id) && id > 0 && id <= 2147483647) {
      unique.add(id);
      if (unique.size >= max) break;
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

let seededInIsolate = false;

export async function ensureSeeded(db: D1Database): Promise<void> {
  if (seededInIsolate) return;
  const countRow = await db.prepare('SELECT COUNT(*) as total FROM items').first<{ total: number }>();
  if ((countRow?.total ?? 0) === 0) {
    const now = new Date();
    for (let i = 0; i < STARTER_ITEMS.length; i++) {
      const item = STARTER_ITEMS[i];
      const ts = new Date(now.getTime() - i * 1000 * 60 * 12).toISOString();
      await db
        .prepare(
          `INSERT OR IGNORE INTO items
            (slug, category, title, sharp_json, simple_json, tags_json, sources_json, install_cmd, primary_url, source_platform, engagement_score, is_starter, status, bookmarked, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', 0, ?, ?)`
        )
        .bind(
          item.slug,
          item.category,
          item.title,
          JSON.stringify(item.sharp),
          JSON.stringify(item.simple),
          JSON.stringify(item.tags),
          JSON.stringify(item.sources),
          item.installCmd || '',
          item.primaryUrl || '',
          item.sourcePlatform || 'Web',
          item.engagementScore ?? 50,
          item.isStarter ? 1 : 0,
          ts,
          ts
        )
        .run();
    }
  }

  const existingWatchlist = await db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .bind('watchlist_topics')
    .first<{ value: string }>();

  if (!existingWatchlist) {
    await setSetting(db, 'watchlist_topics', JSON.stringify(DEFAULT_WATCHLIST_TOPICS));
  }
  seededInIsolate = true;
}

export async function getItemsEtagSeed(db: D1Database): Promise<string> {
  const version = await getSetting(db, 'feed_version');
  if (version) return version;

  const row = await db
    .prepare('SELECT COUNT(*) as total, COALESCE(MAX(updated_at), "") as latest FROM items')
    .first<{ total: number; latest: string }>();
  const seed = `${row?.total ?? 0}:${row?.latest ?? ''}`;
  await setSetting(db, 'feed_version', seed);
  return seed;
}

export async function pruneOldData(db: D1Database): Promise<void> {
  const now = Date.now();
  const signalCutoffIso = new Date(now - 90 * 24 * 60 * 60 * 1000).toISOString();
  const itemCutoffIso = new Date(now - 180 * 24 * 60 * 60 * 1000).toISOString();
  const staleRunCutoffIso = new Date(now - 5 * 60 * 1000).toISOString();
  const rateLimitCutoffIso = new Date(now - 60 * 60 * 1000).toISOString();
  const nowIso = new Date(now).toISOString();

  await db.batch([
    db.prepare('DELETE FROM raw_signals WHERE processed = 1 AND fetched_at < ?').bind(signalCutoffIso),
    db
      .prepare(
        "UPDATE sync_runs SET status = 'timed_out', finished_at = ?, note = 'Sync timed out before finishing.' WHERE status = 'running' AND started_at < ?"
      )
      .bind(nowIso, staleRunCutoffIso),
    db.prepare(
      'DELETE FROM sync_runs WHERE id NOT IN (SELECT id FROM sync_runs ORDER BY started_at DESC LIMIT 50)'
    ),
    db
      .prepare(
        `DELETE FROM items
         WHERE is_starter = 0
           AND (
             created_at < ?
             OR id NOT IN (SELECT id FROM items ORDER BY is_starter ASC, created_at DESC LIMIT 1000)
           )`
      )
      .bind(itemCutoffIso),
    db.prepare("DELETE FROM settings WHERE key LIKE 'rl:%' AND updated_at < ?").bind(rateLimitCutoffIso),
  ]);
}

export async function checkIpRateLimit(
  db: D1Database,
  bucket: string,
  ipHash: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = Date.now();
  const key = `rl:${bucket}:${ipHash}`;
  const raw = await getSetting(db, key);

  let windowStart = now;
  let count = 0;
  if (raw) {
    const [wsRaw, cntRaw] = raw.split(':');
    const ws = Number(wsRaw);
    const cnt = Number(cntRaw);
    if (Number.isFinite(ws) && Number.isFinite(cnt) && now - ws < windowMs) {
      windowStart = ws;
      count = cnt;
    }
  }

  if (count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  await setSetting(db, key, `${windowStart}:${count + 1}`);
  return { allowed: true, retryAfterSec: 0 };
}

export async function tryAcquireSyncLease(db: D1Database, leaseMs = 90 * 1000): Promise<boolean> {
  const nowMs = Date.now();
  const leaseUntil = String(nowMs + leaseMs);
  const nowIso = new Date(nowMs).toISOString();
  await db
    .prepare("INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES ('sync_lock_until', '0', ?)")
    .bind(nowIso)
    .run();
  const res = await db
    .prepare(
      "UPDATE settings SET value = ?, updated_at = ? WHERE key = 'sync_lock_until' AND CAST(value AS INTEGER) <= ?"
    )
    .bind(leaseUntil, nowIso, nowMs)
    .run();
  return Boolean(res.meta.changes);
}

export async function releaseSyncLease(db: D1Database): Promise<void> {
  await setSetting(db, 'sync_lock_until', '0');
}

const MUTED_HAYSTACK_SQL =
  "LOWER(COALESCE(items.title, '') || ' ' || COALESCE(items.sharp_json, '') || ' ' || COALESCE(items.tags_json, ''))";

function resolveMutedTopicsFilter(mutedTopics?: string[]): {
  allMuted: boolean;
  keywords: string[];
} {
  const cleanIds = sanitizeMutedTopicIds(mutedTopics);
  if (cleanIds.length === 0) {
    return { allMuted: false, keywords: [] };
  }
  if (cleanIds.length >= WATCHLIST_TOPIC_IDS.length) {
    return { allMuted: true, keywords: [] };
  }
  return {
    allMuted: false,
    keywords: getKeywordsForMutedTopics(cleanIds),
  };
}

export async function listItems(
  db: D1Database,
  opts: {
    category?: string;
    savedOnly?: boolean;
    includeKnown?: boolean;
    excludeIds?: number[];
    includeIds?: number[];
    mutedTopics?: string[];
    query?: string;
    sort?: 'newest' | 'popular';
    page?: number;
    pageSize?: number;
  }
): Promise<{ items: FeedItem[]; pagination: PaginationMeta }> {
  const pageSize = Math.min(Math.max(Math.floor(opts.pageSize ?? 6), 1), 50);
  const excludeIds = sanitizeIdList(opts.excludeIds);
  const includeIds = sanitizeIdList(opts.includeIds);
  const mutedFilter = opts.savedOnly
    ? { allMuted: false, keywords: [] }
    : resolveMutedTopicsFilter(opts.mutedTopics);

  if ((opts.savedOnly && includeIds.length === 0) || mutedFilter.allMuted) {
    return {
      items: [],
      pagination: {
        page: 1,
        pageSize,
        totalItems: 0,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    };
  }

  const where: string[] = [];
  const binds: unknown[] = [];

  if (opts.category && ['skill', 'technique', 'term', 'topic'].includes(opts.category)) {
    where.push('category = ?');
    binds.push(opts.category);
  }
  if (opts.savedOnly) {
    where.push('id IN (SELECT CAST(value AS INTEGER) FROM json_each(?))');
    binds.push(JSON.stringify(includeIds));
  } else if (!opts.includeKnown && excludeIds.length > 0) {
    where.push('id NOT IN (SELECT CAST(value AS INTEGER) FROM json_each(?))');
    binds.push(JSON.stringify(excludeIds));
  }
  if (mutedFilter.keywords.length > 0) {
    where.push(
      `NOT EXISTS (SELECT 1 FROM json_each(?) AS mk WHERE INSTR(${MUTED_HAYSTACK_SQL}, CAST(mk.value AS TEXT)) > 0)`
    );
    binds.push(JSON.stringify(mutedFilter.keywords));
  }
  if (opts.query?.trim()) {
    const q = `%${opts.query.trim().toLowerCase()}%`;
    where.push(
      '(LOWER(title) LIKE ? OR LOWER(sharp_json) LIKE ? OR LOWER(simple_json) LIKE ? OR LOWER(tags_json) LIKE ?)'
    );
    binds.push(q, q, q, q);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await db
    .prepare(`SELECT COUNT(*) as total FROM items ${whereClause}`)
    .bind(...binds)
    .first<{ total: number }>();

  const totalItems = Number(totalRow?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(Math.max(Math.floor(opts.page ?? 1), 1), totalPages);
  const offset = (page - 1) * pageSize;

  const orderBy =
    opts.sort === 'popular'
      ? 'engagement_score DESC, created_at DESC'
      : 'is_starter ASC, created_at DESC';

  const sql = `SELECT * FROM items ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`;
  const res = await db
    .prepare(sql)
    .bind(...binds, pageSize, offset)
    .all();

  return {
    items: (res.results || []).map((r) => rowToItem(r as Record<string, unknown>)),
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}

export async function getItemCounts(
  db: D1Database,
  opts: { knownIds?: number[]; savedIds?: number[]; mutedTopics?: string[] } = {}
): Promise<Record<string, number>> {
  const knownIds = sanitizeIdList(opts.knownIds);
  const savedIds = sanitizeIdList(opts.savedIds);
  const mutedFilter = resolveMutedTopicsFilter(opts.mutedTopics);

  const visibleExpr = mutedFilter.allMuted
    ? '0'
    : mutedFilter.keywords.length > 0
      ? `CASE WHEN items.id NOT IN (SELECT id FROM known_set) AND NOT EXISTS (SELECT 1 FROM muted_kw WHERE INSTR(${MUTED_HAYSTACK_SQL}, muted_kw.kw) > 0) THEN 1 ELSE 0 END`
      : 'CASE WHEN items.id NOT IN (SELECT id FROM known_set) THEN 1 ELSE 0 END';

  // Single-pass aggregation over items (replaces 7 separate subqueries)
  const rows = await db
    .prepare(
      `WITH
         known_set AS (SELECT CAST(value AS INTEGER) AS id FROM json_each(?)),
         saved_set AS (SELECT CAST(value AS INTEGER) AS id FROM json_each(?)),
         muted_kw  AS (SELECT CAST(value AS TEXT) AS kw FROM json_each(?))
       SELECT
         COALESCE(SUM(${visibleExpr}), 0) AS all_new,
         COALESCE(SUM(CASE WHEN items.category = 'skill' THEN (${visibleExpr}) ELSE 0 END), 0) AS skill,
         COALESCE(SUM(CASE WHEN items.category = 'technique' THEN (${visibleExpr}) ELSE 0 END), 0) AS technique,
         COALESCE(SUM(CASE WHEN items.category = 'term' THEN (${visibleExpr}) ELSE 0 END), 0) AS term,
         COALESCE(SUM(CASE WHEN items.category = 'topic' THEN (${visibleExpr}) ELSE 0 END), 0) AS topic,
         COALESCE(SUM(CASE WHEN items.id IN (SELECT id FROM saved_set) THEN 1 ELSE 0 END), 0) AS saved,
         COALESCE(SUM(CASE WHEN items.id IN (SELECT id FROM known_set) THEN 1 ELSE 0 END), 0) AS known
       FROM items`
    )
    .bind(
      JSON.stringify(knownIds),
      JSON.stringify(savedIds),
      JSON.stringify(mutedFilter.keywords)
    )
    .first<Record<string, number>>();

  return {
    all: Number(rows?.all_new ?? 0),
    skill: Number(rows?.skill ?? 0),
    technique: Number(rows?.technique ?? 0),
    term: Number(rows?.term ?? 0),
    topic: Number(rows?.topic ?? 0),
    saved: Number(rows?.saved ?? 0),
    known: Number(rows?.known ?? 0),
  };
}

export async function getItemById(db: D1Database, id: number): Promise<FeedItem | null> {
  const row = await db.prepare('SELECT * FROM items WHERE id = ?').bind(id).first<Record<string, unknown>>();
  return row ? rowToItem(row) : null;
}

export async function insertFeedItem(db: D1Database, item: NewFeedItemInput): Promise<FeedItem | null> {
  const now = new Date().toISOString();
  const insertedRow = await db
    .prepare(
      `INSERT OR IGNORE INTO items
        (slug, category, title, sharp_json, simple_json, tags_json, sources_json, install_cmd, primary_url, source_platform, engagement_score, is_starter, status, bookmarked, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', 0, ?, ?)
       RETURNING *`
    )
    .bind(
      item.slug,
      item.category,
      item.title,
      JSON.stringify(item.sharp),
      JSON.stringify(item.simple),
      JSON.stringify(item.tags.slice(0, 5)),
      JSON.stringify(item.sources.slice(0, 4)),
      item.installCmd || '',
      item.primaryUrl || '',
      item.sourcePlatform || 'Web',
      Math.round(item.engagementScore ?? 50),
      item.isStarter ? 1 : 0,
      now,
      now
    )
    .first<Record<string, unknown>>();

  if (!insertedRow) return null;
  await setSetting(db, 'feed_version', `${insertedRow.id}:${now}`);
  return rowToItem(insertedRow);
}

export async function getExistingTitles(db: D1Database): Promise<string[]> {
  const res = await db
    .prepare('SELECT title FROM items ORDER BY created_at DESC LIMIT 100')
    .all<{ title: string }>();
  return (res.results || []).map((r) => r.title);
}

export async function upsertRawSignals(db: D1Database, signals: RawSignalInput[]): Promise<number> {
  const now = new Date().toISOString();
  const validSignals = signals.filter((sig) => Boolean(sig.url?.trim() && sig.title?.trim()));
  if (validSignals.length === 0) return 0;

  const hashes = await Promise.all(
    validSignals.map((sig) => sha256Hex(sig.url.trim().toLowerCase()))
  );

  const stmt = db.prepare(
    `INSERT OR IGNORE INTO raw_signals
      (url_hash, url, title, snippet, platform, score, published_at, fetched_at, processed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
  );

  const batchStatements = validSignals.map((sig, i) =>
    stmt.bind(
      hashes[i],
      sig.url.trim(),
      sig.title.trim().slice(0, 260),
      (sig.snippet || '').trim().slice(0, 700),
      sig.platform || 'Web',
      Math.round(sig.score ?? 0),
      sig.publishedAt || now,
      now
    )
  );

  const results = await db.batch(batchStatements);
  let inserted = 0;
  for (const res of results) {
    if (res.meta?.changes) inserted += Number(res.meta.changes);
  }
  return inserted;
}

export async function getUnprocessedSignals(db: D1Database, limit = 30): Promise<RawSignalRow[]> {
  const res = await db
    .prepare('SELECT * FROM raw_signals WHERE processed = 0 ORDER BY score DESC, fetched_at DESC LIMIT ?')
    .bind(limit)
    .all<RawSignalRow>();
  return res.results || [];
}

export async function markSignalsProcessed(db: D1Database, ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  const placeholders = ids.map(() => '?').join(',');
  await db.prepare(`UPDATE raw_signals SET processed = 1 WHERE id IN (${placeholders})`).bind(...ids).run();
}

export async function getSetting(db: D1Database, key: string): Promise<string | null> {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>();
  return row?.value ?? null;
}

export async function setSetting(db: D1Database, key: string, value: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
    .bind(key, value, now)
    .run();
}

export async function getWatchlistTopics(db: D1Database): Promise<string[]> {
  const raw = await getSetting(db, 'watchlist_topics');
  const merged = new Set<string>(DEFAULT_WATCHLIST_TOPICS);
  if (raw) {
    const parsed = parseJson<string[]>(raw, []);
    for (const topic of parsed) {
      if (typeof topic === 'string' && topic.trim()) {
        merged.add(topic.trim());
      }
    }
  }
  return Array.from(merged);
}

export const MAX_MANUAL_SYNCS_PER_DAY = 2;

function getPacificDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function getLocalDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export async function getManualSyncUsageToday(db: D1Database): Promise<{
  used: number;
  limit: number;
  remaining: number;
}> {
  const today = getLocalDateKey();
  const slot = await getSetting(db, 'manual_sync_slot');
  let used = 0;
  if (slot && slot.startsWith(`${today}:`)) {
    used = Math.max(0, Number(slot.slice(today.length + 1) || 0));
  } else if (!slot) {
    const [savedDate, savedCount] = await Promise.all([
      getSetting(db, 'manual_sync_date'),
      getSetting(db, 'manual_sync_count'),
    ]);
    used = savedDate === today ? Math.max(0, Number(savedCount || 0)) : 0;
  }
  return {
    used,
    limit: MAX_MANUAL_SYNCS_PER_DAY,
    remaining: Math.max(0, MAX_MANUAL_SYNCS_PER_DAY - used),
  };
}

export async function tryClaimManualSyncSlot(db: D1Database): Promise<{
  claimed: boolean;
  used: number;
  limit: number;
  remaining: number;
}> {
  const today = getLocalDateKey();
  const nowIso = new Date().toISOString();
  await db
    .prepare("INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES ('manual_sync_slot', '', ?)")
    .bind(nowIso)
    .run();

  const res = await db
    .prepare(
      `UPDATE settings
       SET value = CASE
             WHEN substr(value, 1, 10) = ? THEN ? || ':' || (CAST(substr(value, 12) AS INTEGER) + 1)
             ELSE ? || ':1'
           END,
           updated_at = ?
       WHERE key = 'manual_sync_slot'
         AND (
           substr(value, 1, 10) != ?
           OR CAST(substr(value, 12) AS INTEGER) < ?
         )`
    )
    .bind(today, today, today, nowIso, today, MAX_MANUAL_SYNCS_PER_DAY)
    .run();

  const usage = await getManualSyncUsageToday(db);
  return {
    claimed: Boolean(res.meta.changes),
    ...usage,
  };
}

export async function getSettingsMap(db: D1Database, keys: readonly string[]): Promise<Map<string, string>> {
  if (keys.length === 0) return new Map();
  const res = await db
    .prepare('SELECT key, value FROM settings WHERE key IN (SELECT CAST(value AS TEXT) FROM json_each(?))')
    .bind(JSON.stringify(keys))
    .all<{ key: string; value: string }>();
  const map = new Map<string, string>();
  for (const row of res.results || []) {
    map.set(row.key, row.value);
  }
  return map;
}

export async function recordGeminiHealth(
  db: D1Database,
  data: { status: GeminiStatus; message: string; callsMade: number }
): Promise<void> {
  const todayPt = getPacificDateKey();
  const nowIso = new Date().toISOString();
  const existing = await getSettingsMap(db, ['gemini_calls_date', 'gemini_calls_count']);

  const savedDate = existing.get('gemini_calls_date') ?? null;
  const savedCount = existing.get('gemini_calls_count') ?? null;
  const currentCount = savedDate === todayPt ? Number(savedCount || 0) : 0;
  const nextCount = currentCount + Math.max(0, data.callsMade);

  const upsertStmt = db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  );

  await db.batch([
    upsertStmt.bind('gemini_status', data.status, nowIso),
    upsertStmt.bind('gemini_status_message', data.message, nowIso),
    upsertStmt.bind('gemini_status_at', nowIso, nowIso),
    upsertStmt.bind('gemini_status_date_pt', todayPt, nowIso),
    upsertStmt.bind('gemini_calls_date', todayPt, nowIso),
    upsertStmt.bind('gemini_calls_count', String(nextCount), nowIso),
  ]);
}

export async function getAppSettings(db: D1Database, env: Env): Promise<AppSettings> {
  const [settingsMap, subCount] = await Promise.all([
    getSettingsMap(db, [
      'watchlist_topics',
      'last_sync_at',
      'last_sync_status',
      'gemini_status',
      'gemini_status_message',
      'gemini_status_at',
      'gemini_status_date_pt',
      'gemini_calls_date',
      'gemini_calls_count',
      'manual_sync_slot',
      'manual_sync_date',
      'manual_sync_count',
    ]),
    db.prepare('SELECT COUNT(*) as total FROM push_subscriptions').first<{ total: number }>(),
  ]);

  const mergedTopics = new Set<string>(DEFAULT_WATCHLIST_TOPICS);
  const rawTopics = settingsMap.get('watchlist_topics');
  if (rawTopics) {
    for (const topic of parseJson<string[]>(rawTopics, [])) {
      if (typeof topic === 'string' && topic.trim()) mergedTopics.add(topic.trim());
    }
  }
  const topics = Array.from(mergedTopics);

  const lastSyncAt = settingsMap.get('last_sync_at') ?? null;
  const lastSyncStatus = settingsMap.get('last_sync_status') ?? null;
  const storedGeminiStatus = settingsMap.get('gemini_status') ?? null;
  const storedGeminiMessage = settingsMap.get('gemini_status_message') ?? null;
  const storedGeminiAt = settingsMap.get('gemini_status_at') ?? null;
  const storedStatusDatePt = settingsMap.get('gemini_status_date_pt') ?? null;
  const callsDatePt = settingsMap.get('gemini_calls_date') ?? null;
  const callsCountRaw = settingsMap.get('gemini_calls_count') ?? null;

  const todayLocal = getLocalDateKey();
  const slot = settingsMap.get('manual_sync_slot');
  let manualUsed = 0;
  if (slot && slot.startsWith(`${todayLocal}:`)) {
    manualUsed = Math.max(0, Number(slot.slice(todayLocal.length + 1) || 0));
  } else if (!slot) {
    const savedDate = settingsMap.get('manual_sync_date');
    const savedCount = settingsMap.get('manual_sync_count');
    manualUsed = savedDate === todayLocal ? Math.max(0, Number(savedCount || 0)) : 0;
  }

  const hasGeminiKey = Boolean(env.GEMINI_API_KEY?.trim());
  const todayPt = getPacificDateKey();
  const geminiCallsToday = callsDatePt === todayPt ? Number(callsCountRaw || 0) : 0;

  let geminiStatus: GeminiStatus = hasGeminiKey ? 'ok' : 'missing';
  let geminiStatusMessage: string | null = storedGeminiMessage;
  let geminiStatusAt: string | null = storedGeminiAt;

  if (hasGeminiKey && storedGeminiStatus) {
    const valid: GeminiStatus[] = ['ok', 'quota_exceeded', 'overloaded', 'error', 'missing'];
    const parsed = valid.includes(storedGeminiStatus as GeminiStatus)
      ? (storedGeminiStatus as GeminiStatus)
      : 'ok';

    // Automatically clear yesterday's daily quota warning after midnight Pacific Time reset
    if (parsed === 'quota_exceeded' && storedStatusDatePt && storedStatusDatePt !== todayPt) {
      geminiStatus = 'ok';
      geminiStatusMessage = 'Daily quota reset at midnight PT.';
    } else if (parsed !== 'missing') {
      geminiStatus = parsed;
    }
  } else if (!hasGeminiKey) {
    geminiStatusMessage = 'Gemini API key is not configured on the server.';
    geminiStatusAt = null;
  }

  return {
    watchlistTopics: topics,
    dailyCronLabel: env.DAILY_CRON_LABEL || '08:30 AM (UTC+8)',
    lastSyncAt,
    lastSyncStatus,
    hasGeminiKey,
    geminiModel: env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    geminiStatus,
    geminiStatusMessage,
    geminiStatusAt,
    geminiCallsToday,
    manualSyncsToday: manualUsed,
    manualSyncLimit: MAX_MANUAL_SYNCS_PER_DAY,
    hasVapidKeys: Boolean(env.VAPID_PUBLIC_KEY?.trim() && env.VAPID_PRIVATE_KEY?.trim()),
    pushDeviceCount: Number(subCount?.total ?? 0),
  };
}

export async function savePushSubscription(
  db: D1Database,
  sub: { endpoint: string; p256dh: string; auth: string; deviceLabel?: string }
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO push_subscriptions (endpoint, p256dh, auth, device_label, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET
         p256dh = excluded.p256dh,
         auth = excluded.auth,
         device_label = excluded.device_label`
    )
    .bind(sub.endpoint, sub.p256dh, sub.auth, sub.deviceLabel || 'Device', now)
    .run();

  // Protect proven active devices (last_pushed_at IS NOT NULL) when bounding table size to 500
  await db
    .prepare(
      `DELETE FROM push_subscriptions
       WHERE id NOT IN (
         SELECT id FROM push_subscriptions
         ORDER BY CASE WHEN last_pushed_at IS NOT NULL THEN 0 ELSE 1 END,
                  COALESCE(last_pushed_at, created_at) DESC
         LIMIT 500
       )`
    )
    .run();
}

export async function deletePushSubscription(db: D1Database, endpoint: string): Promise<void> {
  await db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').bind(endpoint).run();
}

export async function getPushSubscriptionByEndpoint(
  db: D1Database,
  endpoint: string
): Promise<PushSubscriptionRow | null> {
  const row = await db
    .prepare('SELECT * FROM push_subscriptions WHERE endpoint = ?')
    .bind(endpoint)
    .first<PushSubscriptionRow>();
  return row ?? null;
}

export async function listPushSubscriptions(db: D1Database): Promise<PushSubscriptionRow[]> {
  // Prioritize proven devices first so unverified flood rows can never starve real subscribers
  const res = await db
    .prepare(
      `SELECT * FROM push_subscriptions
       ORDER BY CASE WHEN last_pushed_at IS NOT NULL THEN 0 ELSE 1 END,
                COALESCE(last_pushed_at, created_at) DESC`
    )
    .all<PushSubscriptionRow>();
  return res.results || [];
}

export async function touchPushSubscription(db: D1Database, endpoint: string): Promise<void> {
  await db
    .prepare('UPDATE push_subscriptions SET last_pushed_at = ? WHERE endpoint = ?')
    .bind(new Date().toISOString(), endpoint)
    .run();
}

export async function createSyncRun(db: D1Database, sourceMode: string): Promise<number> {
  const res = await db
    .prepare("INSERT INTO sync_runs (started_at, status, source_mode) VALUES (?, 'running', ?)")
    .bind(new Date().toISOString(), sourceMode)
    .run();
  return Number(res.meta.last_row_id);
}

export async function finishSyncRun(
  db: D1Database,
  id: number,
  data: { status: string; signalsCount: number; itemsCreated: number; pushSent: number; note: string }
): Promise<void> {
  const finishedAt = new Date().toISOString();
  await db
    .prepare(
      `UPDATE sync_runs
       SET finished_at = ?, status = ?, signals_count = ?, items_created = ?, push_sent = ?, note = ?
       WHERE id = ?`
    )
    .bind(finishedAt, data.status, data.signalsCount, data.itemsCreated, data.pushSent, data.note, id)
    .run();

  if (data.status !== 'error') {
    await setSetting(db, 'last_sync_at', finishedAt);
  }
  await setSetting(db, 'last_sync_status', data.note || data.status);
}

export async function listRecentSyncRuns(db: D1Database, limit = 8): Promise<SyncRunRow[]> {
  const res = await db
    .prepare('SELECT * FROM sync_runs ORDER BY started_at DESC LIMIT ?')
    .bind(limit)
    .all<SyncRunRow>();
  return res.results || [];
}
