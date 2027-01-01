import { verifyIngestSecret } from './auth';
import { sanitizeMutedTopicIds } from '../shared/watchlist';
import { collectLiveSignals } from './collectors';
import {
  checkIpRateLimit,
  createSyncRun,
  deletePushSubscription,
  ensureSeeded,
  finishSyncRun,
  getAppSettings,
  getExistingTitles,
  getItemById,
  getItemCounts,
  getItemsEtagSeed,
  getManualSyncUsageToday,
  getSetting,
  getUnprocessedSignals,
  getWatchlistTopics,
  insertFeedItem,
  listItems,
  listRecentSyncRuns,
  markSignalsProcessed,
  MAX_MANUAL_SYNCS_PER_DAY,
  pruneOldData,
  recordGeminiHealth,
  releaseSyncLease,
  savePushSubscription,
  setSetting,
  tryAcquireSyncLease,
  tryClaimManualSyncSlot,
  upsertRawSignals,
} from './db';
import { isAllowedPushEndpoint, isValidPushKeys, sendPushToAllDevices, sendPushToEndpoint } from './push';
import { synthesizeSignals } from './summarizer';
import type { Env, FeedItem, GeminiStatus, RawSignalInput } from './types';

const MANUAL_SYNC_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes (protects public free-tier Gemini & GitHub quotas)
const COLLECTOR_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes (protects GitHub 10 req/min Search limit)
const DAILY_SYNC_LIMIT_MESSAGE =
  'Easy on the Sync button. Manual sync is capped at twice a day so nobody burns through the free Gemini tier by noon. Auto-sync still runs at 08:30 AM, and your two clicks reset at midnight (UTC+8).';

const MAX_INGEST_BYTES = 256 * 1024;
const MAX_INGEST_SIGNALS = 100;

const API_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

function json(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
  cacheControl = 'no-store'
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
      ...API_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function isSameOriginBrowserPost(request: Request, url: URL): boolean {
  const secFetchSite = request.headers.get('Sec-Fetch-Site')?.toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false;
  }
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) {
    return false;
  }
  return true;
}

async function getClientIpHash(request: Request): Promise<string> {
  const ip =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'local';
  return shortHashHex(`ip:${ip}`);
}

async function readJsonBody<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

function parseIdCsv(raw: string | null, max = 500): number[] {
  if (!raw) return [];
  const ids = new Set<number>();
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!/^\d+$/.test(trimmed)) continue;
    const n = Number(trimmed);
    if (Number.isSafeInteger(n) && n > 0 && n <= 2147483647) {
      ids.add(n);
      if (ids.size >= max) break;
    }
  }
  return Array.from(ids).sort((a, b) => a - b);
}

async function shortHashHex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest).slice(0, 8))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function runSyncPipeline(
  env: Env,
  sourceMode: 'manual' | 'cron' | 'ingest',
  collectFromWeb: boolean
): Promise<{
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
}> {
  await ensureSeeded(env.DB);
  let manualUsage = await getManualSyncUsageToday(env.DB);

  // Guard 1: Atomic sync lease prevents concurrent bursts from double-spending Gemini & GitHub quotas
  const leaseAcquired = await tryAcquireSyncLease(env.DB);
  if (!leaseAcquired) {
    const current = await getAppSettings(env.DB, env);
    return {
      ok: true,
      mode: env.GEMINI_API_KEY?.trim() ? 'gemini' : 'heuristic',
      geminiStatus: current.geminiStatus,
      signalsCollected: 0,
      itemsCreated: 0,
      pushSent: 0,
      manualSyncsToday: manualUsage.used,
      manualSyncLimit: manualUsage.limit,
      note: 'A sync is already running. Give it a few seconds.',
    };
  }

  try {
    // Guard 2: Hard daily cap of 2 manual syncs per UTC+8 day to protect the free Gemini tier
    if (sourceMode === 'manual' && manualUsage.remaining <= 0) {
      const current = await getAppSettings(env.DB, env);
      return {
        ok: false,
        limitReached: true,
        mode: env.GEMINI_API_KEY?.trim() ? 'gemini' : 'heuristic',
        geminiStatus: current.geminiStatus,
        signalsCollected: 0,
        itemsCreated: 0,
        pushSent: 0,
        manualSyncsToday: manualUsage.used,
        manualSyncLimit: manualUsage.limit,
        note: DAILY_SYNC_LIMIT_MESSAGE,
      };
    }

    // Guard 3: Unconditional 30-minute manual sync cooldown (prevents back-to-back clicks burning both daily slots)
    if (sourceMode === 'manual') {
      const [lastSyncAt, current] = await Promise.all([
        getSetting(env.DB, 'last_sync_at'),
        getAppSettings(env.DB, env),
      ]);
      if (lastSyncAt) {
        const elapsedMs = Date.now() - new Date(lastSyncAt).getTime();
        if (elapsedMs >= 0 && elapsedMs < MANUAL_SYNC_COOLDOWN_MS) {
          const minsLeft = Math.max(1, Math.ceil((MANUAL_SYNC_COOLDOWN_MS - elapsedMs) / 60000));
          return {
            ok: true,
            mode: env.GEMINI_API_KEY?.trim() ? 'gemini' : 'heuristic',
            geminiStatus: current.geminiStatus,
            signalsCollected: 0,
            itemsCreated: 0,
            pushSent: 0,
            manualSyncsToday: manualUsage.used,
            manualSyncLimit: manualUsage.limit,
            note: `You just synced. Wait ~${minsLeft}m before spending another click, the free Gemini key is doing its best.`,
          };
        }
      }
    }

    const runId = await createSyncRun(env.DB, sourceMode);

    try {
      let signalsCollected = 0;
      if (collectFromWeb) {
        // Guard 4: Skip hammering GitHub/Reddit if collectors ran within the last 15 minutes
        const lastCollectAt = await getSetting(env.DB, 'last_collect_at');
        const collectRecent =
          sourceMode === 'manual' &&
          lastCollectAt &&
          Date.now() - new Date(lastCollectAt).getTime() < COLLECTOR_COOLDOWN_MS;

        if (!collectRecent) {
          const topics = await getWatchlistTopics(env.DB);
          const liveSignals = await collectLiveSignals(topics, { githubToken: env.GITHUB_TOKEN });
          signalsCollected = await upsertRawSignals(env.DB, liveSignals);
          await setSetting(env.DB, 'last_collect_at', new Date().toISOString());
        }
      }

      const pending = await getUnprocessedSignals(env.DB, 20);
      if (pending.length === 0) {
        const note = 'Nothing new in the last 30 days. Shocking, honestly.';
        const currentSettings = await getAppSettings(env.DB, env);
        await finishSyncRun(env.DB, runId, {
          status: 'ok',
          signalsCount: signalsCollected,
          itemsCreated: 0,
          pushSent: 0,
          note,
        });
        return {
          ok: true,
          mode: env.GEMINI_API_KEY?.trim() ? 'gemini' : 'heuristic',
          geminiStatus: currentSettings.geminiStatus,
          signalsCollected,
          itemsCreated: 0,
          pushSent: 0,
          manualSyncsToday: manualUsage.used,
          manualSyncLimit: MAX_MANUAL_SYNCS_PER_DAY,
          note,
        };
      }

      // Claim today's manual sync slot only after confirming there are signals to synthesize
      if (sourceMode === 'manual') {
        const claim = await tryClaimManualSyncSlot(env.DB);
        manualUsage = { used: claim.used, limit: claim.limit, remaining: claim.remaining };
        if (!claim.claimed) {
          const current = await getAppSettings(env.DB, env);
          await finishSyncRun(env.DB, runId, {
            status: 'ok',
            signalsCount: signalsCollected,
            itemsCreated: 0,
            pushSent: 0,
            note: DAILY_SYNC_LIMIT_MESSAGE,
          });
          return {
            ok: false,
            limitReached: true,
            mode: env.GEMINI_API_KEY?.trim() ? 'gemini' : 'heuristic',
            geminiStatus: current.geminiStatus,
            signalsCollected,
            itemsCreated: 0,
            pushSent: 0,
            manualSyncsToday: manualUsage.used,
            manualSyncLimit: manualUsage.limit,
            note: DAILY_SYNC_LIMIT_MESSAGE,
          };
        }
      }

      const existingTitles = await getExistingTitles(env.DB);

      const synth = await synthesizeSignals(pending, [], existingTitles, env);
      await recordGeminiHealth(env.DB, {
        status: synth.geminiStatus,
        message: synth.geminiStatusMessage,
        callsMade: synth.callsMade,
      });

      // Transient Gemini error/quota: keep raw_signals unprocessed, skip placeholder cards and push alerts
      if (synth.deferRetry) {
        await finishSyncRun(env.DB, runId, {
          status: synth.geminiStatus === 'quota_exceeded' ? 'quota_exceeded' : 'error',
          signalsCount: signalsCollected || pending.length,
          itemsCreated: 0,
          pushSent: 0,
          note: synth.note,
        });
        return {
          ok: true,
          mode: synth.mode,
          geminiStatus: synth.geminiStatus,
          signalsCollected: signalsCollected || pending.length,
          itemsCreated: 0,
          pushSent: 0,
          manualSyncsToday: manualUsage.used,
          manualSyncLimit: MAX_MANUAL_SYNCS_PER_DAY,
          note: synth.note,
        };
      }

      const created: FeedItem[] = [];

      for (const candidate of synth.items) {
        const inserted = await insertFeedItem(env.DB, candidate);
        if (inserted) created.push(inserted);
      }

      await markSignalsProcessed(
        env.DB,
        pending.map((p) => p.id)
      );
      await pruneOldData(env.DB);

      let pushSent = 0;
      let pushSummary = '';
      if (created.length > 0) {
        const lead = created[0];
        const pushRes = await sendPushToAllDevices(env, {
          title: `WaitWhat: ${created.length} new thing${created.length === 1 ? '' : 's'} you probably missed`,
          body: `${lead.title}. ${lead.sharp.headline}`.slice(0, 140),
          url: `/?item=${lead.id}`,
          tag: `waitwhat-sync-${runId}`,
        });
        pushSent = pushRes.sent;
        if (pushRes.sent > 0 && pushRes.failed > 0) {
          pushSummary = `, ${pushRes.note.replace(/\.$/, '')}`;
        } else if (pushRes.sent > 0) {
          pushSummary = `, pushed to ${pushRes.sent} device(s)`;
        } else if (pushRes.failed > 0) {
          pushSummary = `, ${pushRes.note.replace(/\.$/, '')}`;
        }
      }

      const finalNote =
        created.length > 0
          ? `${synth.note} Added ${created.length} card(s)${pushSummary}.`
          : 'Synced live signals, but no brand-new cards beat the existing feed.';

      await finishSyncRun(env.DB, runId, {
        status: synth.geminiStatus === 'quota_exceeded' ? 'quota_exceeded' : 'ok',
        signalsCount: signalsCollected || pending.length,
        itemsCreated: created.length,
        pushSent,
        note: finalNote,
      });

      return {
        ok: true,
        mode: synth.mode,
        geminiStatus: synth.geminiStatus,
        signalsCollected: signalsCollected || pending.length,
        itemsCreated: created.length,
        pushSent,
        manualSyncsToday: manualUsage.used,
        manualSyncLimit: MAX_MANUAL_SYNCS_PER_DAY,
        note: finalNote,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sync failed';
      console.error(`[sync] run ${runId} failed: ${message.slice(0, 200)}`);
      await finishSyncRun(env.DB, runId, {
        status: 'error',
        signalsCount: 0,
        itemsCreated: 0,
        pushSent: 0,
        note: 'Sync failed due to an internal error. Try again later.',
      });
      throw new Error('Sync failed due to an internal error.');
    }
  } finally {
    await releaseSyncLease(env.DB);
  }
}

async function handleApi(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method.toUpperCase();

  // Public health check
  if (pathname === '/api/health' && method === 'GET') {
    return json({ ok: true, app: 'WaitWhat' });
  }

  // Protected ingest endpoint for daily GitHub Actions last30days-skill workflow
  if (pathname === '/api/ingest' && method === 'POST') {
    if (!verifyIngestSecret(request, env)) {
      return json({ error: 'Invalid or missing X-Ingest-Secret.' }, 401);
    }
    const contentLength = Number(request.headers.get('Content-Length') || 0);
    if (contentLength > MAX_INGEST_BYTES) {
      return json({ error: 'Ingest payload exceeds 256 KB limit.' }, 413);
    }
    const body = await readJsonBody<{ signals?: RawSignalInput[]; triggerSync?: boolean }>(request);
    const signals = Array.isArray(body?.signals) ? body.signals.slice(0, MAX_INGEST_SIGNALS) : [];
    const inserted = await upsertRawSignals(env.DB, signals);
    let syncResult = null;
    if (body?.triggerSync === true && inserted > 0) {
      syncResult = await runSyncPipeline(env, 'ingest', false);
    }
    return json({ ok: true, inserted, syncResult });
  }

  await ensureSeeded(env.DB);

  // Feed routes (ETag + 304 Not Modified support saves bandwidth & CPU on repeated reads)
  if (pathname === '/api/items' && method === 'GET') {
    const category = url.searchParams.get('category') || undefined;
    const savedOnly = url.searchParams.get('saved') === '1';
    const includeKnown = url.searchParams.get('includeKnown') === '1';
    const excludeIds = parseIdCsv(url.searchParams.get('excludeIds'));
    const includeIds = parseIdCsv(url.searchParams.get('includeIds'));
    const knownIdsParam = url.searchParams.has('knownIds')
      ? parseIdCsv(url.searchParams.get('knownIds'))
      : excludeIds;
    const savedIdsParam = url.searchParams.has('savedIds')
      ? parseIdCsv(url.searchParams.get('savedIds'))
      : savedOnly
        ? includeIds
        : [];
    const mutedTopics = sanitizeMutedTopicIds(
      (url.searchParams.get('mutedTopics') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    const query = url.searchParams.get('q') || undefined;
    const sortParam = url.searchParams.get('sort');
    const sort = sortParam === 'popular' ? 'popular' : 'newest';
    const page = Number(url.searchParams.get('page') || 1);
    const pageSize = Number(url.searchParams.get('pageSize') || 6);

    const [etagSeed, queryHash] = await Promise.all([
      getItemsEtagSeed(env.DB),
      shortHashHex(url.search),
    ]);
    const etag = `W/"${etagSeed}:${queryHash}"`;
    if (request.headers.get('If-None-Match') === etag) {
      return new Response(null, {
        status: 304,
        headers: {
          ETag: etag,
          'Cache-Control': 'private, no-cache',
          ...API_SECURITY_HEADERS,
        },
      });
    }

    const [result, counts] = await Promise.all([
      listItems(env.DB, {
        category,
        savedOnly,
        includeKnown,
        excludeIds,
        includeIds,
        mutedTopics,
        query,
        sort,
        page: Number.isFinite(page) ? page : 1,
        pageSize: Number.isFinite(pageSize) ? pageSize : 6,
      }),
      getItemCounts(env.DB, {
        knownIds: knownIdsParam,
        savedIds: savedIdsParam,
        mutedTopics,
      }),
    ]);
    return json(
      { items: result.items, pagination: result.pagination, counts },
      200,
      { ETag: etag },
      'private, no-cache'
    );
  }

  const itemMatch = pathname.match(/^\/api\/items\/(\d+)$/);
  if (itemMatch && method === 'GET') {
    const item = await getItemById(env.DB, Number(itemMatch[1]));
    if (!item) return json({ error: 'Card not found.' }, 404);
    return json({ item });
  }

  // Manual sync route (guarded by same-origin CSRF check + per-IP limit + atomic lock + 2/day UTC+8 cap + 30-min cooldown)
  if (pathname === '/api/sync' && method === 'POST') {
    if (!isSameOriginBrowserPost(request, url)) {
      return json({ error: 'Cross-origin requests are not allowed.' }, 403);
    }
    const ipHash = await getClientIpHash(request);
    const rl = await checkIpRateLimit(env.DB, 'sync', ipHash, 6, 10 * 60 * 1000);
    if (!rl.allowed) {
      return json(
        { error: `Too many sync attempts. Try again in ${rl.retryAfterSec}s.` },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }
    const result = await runSyncPipeline(env, 'manual', true);
    return json(result, result.limitReached ? 429 : 200);
  }

  // Read-only settings & recent sync runs
  if (pathname === '/api/settings' && method === 'GET') {
    const [settings, runs] = await Promise.all([
      getAppSettings(env.DB, env),
      listRecentSyncRuns(env.DB, 8),
    ]);
    return json({ settings, runs });
  }

  // Push routes (per-device subscriptions & device-scoped test push)
  if (pathname === '/api/push/vapid-key' && method === 'GET') {
    return json({ publicKey: env.VAPID_PUBLIC_KEY?.trim() || '' });
  }

  if (pathname === '/api/push/subscribe' && method === 'POST') {
    if (!isSameOriginBrowserPost(request, url)) {
      return json({ error: 'Cross-origin requests are not allowed.' }, 403);
    }
    const ipHash = await getClientIpHash(request);
    const rl = await checkIpRateLimit(env.DB, 'push-sub', ipHash, 10, 10 * 60 * 1000);
    if (!rl.allowed) {
      return json(
        { error: `Too many push subscription updates. Try again in ${rl.retryAfterSec}s.` },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }

    const body = await readJsonBody<{
      subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      deviceLabel?: string;
    }>(request);

    const endpoint = body?.subscription?.endpoint?.trim();
    const p256dh = body?.subscription?.keys?.p256dh?.trim();
    const auth = body?.subscription?.keys?.auth?.trim();

    if (!endpoint || !p256dh || !auth || p256dh.length > 128 || auth.length > 64) {
      return json({ error: 'Invalid push subscription payload.' }, 400);
    }

    if (!isAllowedPushEndpoint(endpoint)) {
      return json({ error: 'Unsupported push service endpoint.' }, 400);
    }

    if (!isValidPushKeys(p256dh, auth)) {
      return json({ error: 'Invalid Web Push encryption keys.' }, 400);
    }

    await savePushSubscription(env.DB, {
      endpoint,
      p256dh,
      auth,
      deviceLabel: (body?.deviceLabel || 'Device').slice(0, 60),
    });

    const settings = await getAppSettings(env.DB, env);
    return json({ ok: true, pushDeviceCount: settings.pushDeviceCount });
  }

  if (pathname === '/api/push/unsubscribe' && method === 'POST') {
    if (!isSameOriginBrowserPost(request, url)) {
      return json({ error: 'Cross-origin requests are not allowed.' }, 403);
    }
    const body = await readJsonBody<{ endpoint?: string }>(request);
    if (body?.endpoint) {
      await deletePushSubscription(env.DB, body.endpoint);
    }
    const settings = await getAppSettings(env.DB, env);
    return json({ ok: true, pushDeviceCount: settings.pushDeviceCount });
  }

  if (pathname === '/api/push/test' && method === 'POST') {
    if (!isSameOriginBrowserPost(request, url)) {
      return json({ error: 'Cross-origin requests are not allowed.' }, 403);
    }
    const ipHash = await getClientIpHash(request);
    const rl = await checkIpRateLimit(env.DB, 'push-test', ipHash, 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      return json(
        { error: `Too many test pushes. Try again in ${rl.retryAfterSec}s.` },
        429,
        { 'Retry-After': String(rl.retryAfterSec) }
      );
    }
    const body = await readJsonBody<{ endpoint?: string }>(request);
    const endpoint = body?.endpoint?.trim();
    if (!endpoint) {
      return json(
        { error: 'Missing push endpoint for this device. Enable push notifications first.' },
        400
      );
    }
    const res = await sendPushToEndpoint(env, endpoint, {
      title: 'WaitWhat: alerts actually work',
      body: 'Tomorrow at 08:30 AM I will only bother you if something new is worth reading.',
      url: '/',
      tag: 'waitwhat-test',
    });
    return json({ ok: res.sent > 0, ...res });
  }

  return json({ error: 'API route not found.' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return handleApi(request, env);
    }
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not Found', { status: 404 });
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runSyncPipeline(env, 'cron', true));
  },
};
