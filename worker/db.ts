import type {
  AppSettings,
  Env,
  FeedCategory,
  FeedItem,
  NewFeedItemInput,
  PushSubscriptionRow,
  RawSignalInput,
  RawSignalRow,
  SharpContent,
  SimpleContent,
  SourceLink,
  SyncRunRow,
} from './types';

export const DEFAULT_WATCHLIST_TOPICS = [
  'agent skills SKILL.md',
  'coding agents harness',
  'MCP server tools',
  'context engineering LLM',
  'AI agent memory evals',
];

const STARTER_ITEMS: NewFeedItemInput[] = [
  {
    slug: 'skill-last30days-skill',
    category: 'skill',
    title: 'last30days-skill (Social Signal Research)',
    sharp: {
      headline: 'Pulls actual human threads instead of SEO blog farms.',
      summary:
        'An open-source agent skill that scrapes Reddit, Hacker News, GitHub, YouTube, and X from the last 30 days, then ranks results by real engagement instead of whoever bought the best backlinks.',
      hype: 'Everyone calls it a full replacement for Google Search.',
      reality:
        'Great for spotting what developers actually complain about right now. Still hits API limits on X and YouTube unless you bring keys, while Reddit, HN, and GitHub work free out of the box.',
      whyCare:
        'Saves 40 minutes of manually checking five tabs whenever a new tool suddenly blows up in your feed.',
    },
    simple: {
      summary:
        'It is a plug-in script that reads recent tech forums from the past month and hands you a short summary of what real people liked or hated.',
      analogy:
        'Instead of asking a brochure if a restaurant is good, you ask the people walking out the door over the last 30 days.',
      tldr: 'Use it when you want honest recent chatter about a tech topic fast.',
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
      headline: 'Stop feeding your coding agent 90,000 tokens of dead logs.',
      summary:
        'Instead of letting a chat session bloat until the model forgets line 1, teams write verified state to a short markdown plan file and reset the thread cleanly between phases.',
      hype: 'Longer context windows were supposed to make memory management obsolete.',
      reality:
        'Even 1M-token models get noticeably lazier when half the window is old stack traces and failed diffs. Compacting progress into a crisp handoff file keeps accuracy high and token bills down.',
      whyCare:
        'Immediate quality bump on any multi-file refactor without switching models or buying another wrapper.',
    },
    simple: {
      summary:
        'Every time an AI finishes one big step, have it write a short bullet list of what is done, then start a fresh chat using only that checklist.',
      analogy:
        'Cleaning your desk between tasks instead of piling five old notebooks on top of the one you are writing in.',
      tldr: 'Shorter, cleaner chat history makes AI coding agents make far fewer silly mistakes.',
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
      headline: 'The polite new name for all the glue code that stops an LLM from wrecking your repo.',
      summary:
        'Harness engineering is the work around the model: tool schemas, sandbox limits, retry loops, linters, eval checks, and context routing. The model is the engine; the harness is the brakes and steering wheel.',
      hype: 'LinkedIn already turned it into a brand-new job title.',
      reality:
        'The buzzword is mildly pretentious, yet the point is dead right. Most big jumps in coding agent reliability lately come from better tooling and verification loops, not magic prompt wording.',
      whyCare:
        'When your agent fails, fix the verification tool or file feedback loop before blaming the prompt.',
    },
    simple: {
      summary:
        'It means building the guardrails, tools, and automatic tests around an AI so it can actually finish work safely without going off the rails.',
      analogy:
        'A fast race car engine is useless without a steering wheel, brakes, and a dashboard telling you the speed.',
      tldr: 'Good tools and test checks matter just as much as which AI model you pick.',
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
      headline: 'Developers are quietly asking why a JSON-RPC server replaced a 12-line bash command.',
      summary:
        'Teams using coding agents are split between wiring up dozens of MCP tool schemas upfront versus letting agents call lean CLI commands with --help on demand.',
      hype: 'MCP advocates say every app needs a standardized server so any agent can connect safely with OAuth and typed schemas.',
      reality:
        'Loading 60 MCP tool definitions burns thousands of tokens before you type hello. Verdict: use MCP for remote OAuth SaaS and UI-less environments; stick to fast CLIs for local dev tools.',
      whyCare:
        'Keeps you from wasting a weekend building an MCP server when a simple script would run faster and cleaner.',
    },
    simple: {
      summary:
        'Engineers are debating whether AI assistants should talk to apps through a formal new connector standard (MCP) or just run normal command-line tools like developers already do.',
      analogy:
        'Installing a fancy universal smart-home hub versus flipping a regular wall switch that already works.',
      tldr: 'Use MCP for cloud accounts with logins; use simple command-line tools for local tasks.',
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
    status: String(row.status) === 'known' ? 'known' : 'new',
    bookmarked: Number(row.bookmarked || 0) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function ensureSeeded(db: D1Database): Promise<void> {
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
}

export async function listItems(
  db: D1Database,
  opts: {
    category?: string;
    savedOnly?: boolean;
    includeKnown?: boolean;
    query?: string;
    limit?: number;
  }
): Promise<FeedItem[]> {
  const where: string[] = [];
  const binds: unknown[] = [];

  if (opts.category && ['skill', 'technique', 'term', 'topic'].includes(opts.category)) {
    where.push('category = ?');
    binds.push(opts.category);
  }
  if (opts.savedOnly) {
    where.push('bookmarked = 1');
  } else if (!opts.includeKnown) {
    where.push("status = 'new'");
  }
  if (opts.query?.trim()) {
    const q = `%${opts.query.trim().toLowerCase()}%`;
    where.push(
      '(LOWER(title) LIKE ? OR LOWER(sharp_json) LIKE ? OR LOWER(simple_json) LIKE ? OR LOWER(tags_json) LIKE ?)'
    );
    binds.push(q, q, q, q);
  }

  const limit = Math.min(Math.max(opts.limit ?? 80, 1), 200);
  const sql = `SELECT * FROM items ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY is_starter ASC, created_at DESC LIMIT ?`;
  binds.push(limit);

  const res = await db.prepare(sql).bind(...binds).all();
  return (res.results || []).map((r) => rowToItem(r as Record<string, unknown>));
}

export async function getItemCounts(db: D1Database): Promise<Record<string, number>> {
  const rows = await db
    .prepare(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'new') AS all_new,
         COUNT(*) FILTER (WHERE status = 'new' AND category = 'skill') AS skill,
         COUNT(*) FILTER (WHERE status = 'new' AND category = 'technique') AS technique,
         COUNT(*) FILTER (WHERE status = 'new' AND category = 'term') AS term,
         COUNT(*) FILTER (WHERE status = 'new' AND category = 'topic') AS topic,
         COUNT(*) FILTER (WHERE bookmarked = 1) AS saved,
         COUNT(*) FILTER (WHERE status = 'known') AS known
       FROM items`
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

export async function updateItemState(
  db: D1Database,
  id: number,
  patch: { status?: 'new' | 'known'; bookmarked?: boolean }
): Promise<FeedItem | null> {
  const sets: string[] = [];
  const binds: unknown[] = [];

  if (patch.status === 'new' || patch.status === 'known') {
    sets.push('status = ?');
    binds.push(patch.status);
  }
  if (typeof patch.bookmarked === 'boolean') {
    sets.push('bookmarked = ?');
    binds.push(patch.bookmarked ? 1 : 0);
  }
  if (sets.length === 0) return getItemById(db, id);

  sets.push('updated_at = ?');
  binds.push(new Date().toISOString());
  binds.push(id);

  await db.prepare(`UPDATE items SET ${sets.join(', ')} WHERE id = ?`).bind(...binds).run();
  return getItemById(db, id);
}

export async function insertFeedItem(db: D1Database, item: NewFeedItemInput): Promise<FeedItem | null> {
  const now = new Date().toISOString();
  const res = await db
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
    .run();

  if (!res.meta.changes) return null;
  const insertedId = Number(res.meta.last_row_id);
  return getItemById(db, insertedId);
}

export async function getKnownTitles(db: D1Database): Promise<string[]> {
  const res = await db
    .prepare("SELECT title FROM items WHERE status = 'known' ORDER BY updated_at DESC LIMIT 80")
    .all<{ title: string }>();
  return (res.results || []).map((r) => r.title);
}

export async function getExistingTitles(db: D1Database): Promise<string[]> {
  const res = await db
    .prepare('SELECT title FROM items ORDER BY created_at DESC LIMIT 100')
    .all<{ title: string }>();
  return (res.results || []).map((r) => r.title);
}

export async function upsertRawSignals(db: D1Database, signals: RawSignalInput[]): Promise<number> {
  const now = new Date().toISOString();
  let inserted = 0;

  for (const sig of signals) {
    if (!sig.url || !sig.title) continue;
    const cleanUrl = sig.url.trim();
    const cleanTitle = sig.title.trim().slice(0, 260);
    const hash = await sha256Hex(cleanUrl.toLowerCase());

    const res = await db
      .prepare(
        `INSERT OR IGNORE INTO raw_signals
          (url_hash, url, title, snippet, platform, score, published_at, fetched_at, processed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .bind(
        hash,
        cleanUrl,
        cleanTitle,
        (sig.snippet || '').trim().slice(0, 700),
        sig.platform || 'Web',
        Math.round(sig.score ?? 0),
        sig.publishedAt || now,
        now
      )
      .run();

    if (res.meta.changes) inserted++;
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
  if (!raw) return DEFAULT_WATCHLIST_TOPICS;
  const parsed = parseJson<string[]>(raw, DEFAULT_WATCHLIST_TOPICS);
  return parsed.length > 0 ? parsed : DEFAULT_WATCHLIST_TOPICS;
}

export async function getAppSettings(db: D1Database, env: Env): Promise<AppSettings> {
  const [topics, lastSyncAt, lastSyncStatus, subCount] = await Promise.all([
    getWatchlistTopics(db),
    getSetting(db, 'last_sync_at'),
    getSetting(db, 'last_sync_status'),
    db.prepare('SELECT COUNT(*) as total FROM push_subscriptions').first<{ total: number }>(),
  ]);

  return {
    watchlistTopics: topics,
    dailyCronLabel: env.DAILY_CRON_LABEL || '08:30 AM (UTC+8)',
    lastSyncAt,
    lastSyncStatus,
    hasGeminiKey: Boolean(env.GEMINI_API_KEY?.trim()),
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
}

export async function deletePushSubscription(db: D1Database, endpoint: string): Promise<void> {
  await db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').bind(endpoint).run();
}

export async function listPushSubscriptions(db: D1Database): Promise<PushSubscriptionRow[]> {
  const res = await db.prepare('SELECT * FROM push_subscriptions ORDER BY created_at DESC').all<PushSubscriptionRow>();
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

  await setSetting(db, 'last_sync_at', finishedAt);
  await setSetting(db, 'last_sync_status', data.note || data.status);
}

export async function listRecentSyncRuns(db: D1Database, limit = 8): Promise<SyncRunRow[]> {
  const res = await db
    .prepare('SELECT * FROM sync_runs ORDER BY started_at DESC LIMIT ?')
    .bind(limit)
    .all<SyncRunRow>();
  return res.results || [];
}
