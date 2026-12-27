import {
  buildSessionCookie,
  clearSessionCookie,
  createSessionToken,
  extractSessionToken,
  getExpectedPin,
  verifyIngestSecret,
  verifyPin,
  verifySessionToken,
} from './auth';
import { collectLiveSignals } from './collectors';
import {
  createSyncRun,
  deletePushSubscription,
  ensureSeeded,
  finishSyncRun,
  getAppSettings,
  getExistingTitles,
  getItemById,
  getItemCounts,
  getItemsEtagSeed,
  getKnownTitles,
  getSetting,
  getUnprocessedSignals,
  getWatchlistTopics,
  hasRunningSync,
  insertFeedItem,
  listItems,
  listRecentSyncRuns,
  markSignalsProcessed,
  pruneOldData,
  recordGeminiHealth,
  savePushSubscription,
  setSetting,
  updateItemState,
  upsertRawSignals,
} from './db';
import { sendPushToAllDevices } from './push';
import { synthesizeSignals } from './summarizer';
import type { Env, FeedItem, GeminiStatus, RawSignalInput } from './types';

const MANUAL_SYNC_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes
const COLLECTOR_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes (protects GitHub 10 req/min Search limit)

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
      ...extraHeaders,
    },
  });
}

async function readJsonBody<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

async function runSyncPipeline(
  env: Env,
  sourceMode: 'manual' | 'cron' | 'ingest',
  collectFromWeb: boolean
): Promise<{
  ok: boolean;
  mode: 'gemini' | 'heuristic';
  geminiStatus: GeminiStatus;
  signalsCollected: number;
  itemsCreated: number;
  pushSent: number;
  note: string;
}> {
  await ensureSeeded(env.DB);

  // Guard 1: Prevent overlapping concurrent syncs from double-spending Gemini & GitHub quotas
  if (await hasRunningSync(env.DB)) {
    const current = await getAppSettings(env.DB, env);
    return {
      ok: true,
      mode: env.GEMINI_API_KEY?.trim() ? 'gemini' : 'heuristic',
      geminiStatus: current.geminiStatus,
      signalsCollected: 0,
      itemsCreated: 0,
      pushSent: 0,
      note: 'A sync is already running. Give it a few seconds.',
    };
  }

  // Guard 2: Manual sync 5-minute cooldown when no pending signals exist (protects free-tier limits)
  if (sourceMode === 'manual') {
    const [lastSyncAt, pendingNow, current] = await Promise.all([
      getSetting(env.DB, 'last_sync_at'),
      getUnprocessedSignals(env.DB, 1),
      getAppSettings(env.DB, env),
    ]);
    if (lastSyncAt && pendingNow.length === 0) {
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
          note: `Already synced moments ago. Wait ~${minsLeft}m to protect your free Gemini & GitHub limits.`,
        };
      }
    }
  }

  const runId = await createSyncRun(env.DB, sourceMode);

  try {
    let signalsCollected = 0;
    if (collectFromWeb) {
      // Guard 3: Skip hammering GitHub/Reddit if collectors ran within the last 15 minutes
      const lastCollectAt = await getSetting(env.DB, 'last_collect_at');
      const collectRecent =
        sourceMode === 'manual' &&
        lastCollectAt &&
        Date.now() - new Date(lastCollectAt).getTime() < COLLECTOR_COOLDOWN_MS;

      if (!collectRecent) {
        const topics = await getWatchlistTopics(env.DB);
        const liveSignals = await collectLiveSignals(topics);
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
        note,
      };
    }

    const [knownTitles, existingTitles] = await Promise.all([
      getKnownTitles(env.DB),
      getExistingTitles(env.DB),
    ]);

    const synth = await synthesizeSignals(pending, knownTitles, existingTitles, env);
    await recordGeminiHealth(env.DB, {
      status: synth.geminiStatus,
      message: synth.geminiStatusMessage,
      callsMade: synth.callsMade,
    });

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
    if (created.length > 0) {
      const lead = created[0];
      const pushRes = await sendPushToAllDevices(env, {
        title: `WaitWhat: ${created.length} new thing${created.length === 1 ? '' : 's'} you probably missed`,
        body: `${lead.title}. ${lead.sharp.headline}`.slice(0, 140),
        url: `/?item=${lead.id}`,
        tag: `waitwhat-sync-${runId}`,
      });
      pushSent = pushRes.sent;
    }

    const finalNote =
      created.length > 0
        ? `${synth.note} Added ${created.length} card(s)${pushSent > 0 ? `, pushed to ${pushSent} device(s)` : ''}.`
        : 'Synced live signals, but no brand-new cards beat your existing feed.';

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
      note: finalNote,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sync failed';
    await finishSyncRun(env.DB, runId, {
      status: 'error',
      signalsCount: 0,
      itemsCreated: 0,
      pushSent: 0,
      note: message.slice(0, 200),
    });
    throw err;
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

  // Auth routes
  if (pathname === '/api/auth/session' && method === 'GET') {
    const token = extractSessionToken(request);
    const authenticated = await verifySessionToken(token, env);
    return json({
      authenticated,
      usingDefaultPin: getExpectedPin(env) === '1234',
    });
  }

  if (pathname === '/api/auth/unlock' && method === 'POST') {
    const body = await readJsonBody<{ pin?: string }>(request);
    if (!body?.pin || !verifyPin(body.pin, env)) {
      return json({ error: 'Wrong PIN. Nice try.' }, 401);
    }
    const { token, expiresAt } = await createSessionToken(env);
    return json(
      { ok: true, token, expiresAt },
      200,
      { 'Set-Cookie': buildSessionCookie(token, request) }
    );
  }

  if (pathname === '/api/auth/lock' && method === 'POST') {
    return json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(request) });
  }

  // External ingest endpoint for optional GitHub Actions last30days-skill workflow
  if (pathname === '/api/ingest' && method === 'POST') {
    if (!verifyIngestSecret(request, env)) {
      return json({ error: 'Invalid or missing X-Ingest-Secret.' }, 401);
    }
    const body = await readJsonBody<{ signals?: RawSignalInput[]; triggerSync?: boolean }>(request);
    const signals = Array.isArray(body?.signals) ? body.signals : [];
    const inserted = await upsertRawSignals(env.DB, signals);
    let syncResult = null;
    if (body?.triggerSync !== false && inserted > 0) {
      syncResult = await runSyncPipeline(env, 'ingest', false);
    }
    return json({ ok: true, inserted, syncResult });
  }

  // Everything below requires valid PIN session
  const sessionToken = extractSessionToken(request);
  const isAuthed = await verifySessionToken(sessionToken, env);
  if (!isAuthed) {
    return json({ error: 'Unauthorized. Unlock with your PIN first.' }, 401);
  }

  await ensureSeeded(env.DB);

  // Feed routes (ETag + 304 Not Modified support saves bandwidth & CPU on repeated reads)
  if (pathname === '/api/items' && method === 'GET') {
    const category = url.searchParams.get('category') || undefined;
    const savedOnly = url.searchParams.get('saved') === '1';
    const includeKnown = url.searchParams.get('includeKnown') === '1';
    const query = url.searchParams.get('q') || undefined;
    const sortParam = url.searchParams.get('sort');
    const sort = sortParam === 'popular' ? 'popular' : 'newest';
    const page = Number(url.searchParams.get('page') || 1);
    const pageSize = Number(url.searchParams.get('pageSize') || 6);

    const etagSeed = await getItemsEtagSeed(env.DB);
    const etag = `W/"${etagSeed}:${url.search}"`;
    if (request.headers.get('If-None-Match') === etag) {
      return new Response(null, {
        status: 304,
        headers: {
          ETag: etag,
          'Cache-Control': 'private, no-cache',
        },
      });
    }

    const [result, counts] = await Promise.all([
      listItems(env.DB, {
        category,
        savedOnly,
        includeKnown,
        query,
        sort,
        page: Number.isFinite(page) ? page : 1,
        pageSize: Number.isFinite(pageSize) ? pageSize : 6,
      }),
      getItemCounts(env.DB),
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

  if (itemMatch && method === 'PATCH') {
    const id = Number(itemMatch[1]);
    const body = await readJsonBody<{ status?: 'new' | 'known'; bookmarked?: boolean }>(request);
    if (!body) return json({ error: 'Invalid JSON body.' }, 400);

    const updated = await updateItemState(env.DB, id, body);
    if (!updated) return json({ error: 'Card not found.' }, 404);
    const counts = await getItemCounts(env.DB);
    return json({ item: updated, counts });
  }

  // Manual sync route
  if (pathname === '/api/sync' && method === 'POST') {
    const result = await runSyncPipeline(env, 'manual', true);
    return json(result);
  }

  // Settings routes
  if (pathname === '/api/settings' && method === 'GET') {
    const [settings, runs] = await Promise.all([
      getAppSettings(env.DB, env),
      listRecentSyncRuns(env.DB, 8),
    ]);
    return json({ settings, runs });
  }

  if (pathname === '/api/settings' && method === 'PUT') {
    const body = await readJsonBody<{ watchlistTopics?: string[] }>(request);
    const cleaned = (body?.watchlistTopics || [])
      .map((t) => String(t).trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 12);

    if (cleaned.length === 0) {
      return json({ error: 'Keep at least one watched topic.' }, 400);
    }
    await setSetting(env.DB, 'watchlist_topics', JSON.stringify(cleaned));
    const settings = await getAppSettings(env.DB, env);
    return json({ settings });
  }

  // Push routes
  if (pathname === '/api/push/vapid-key' && method === 'GET') {
    return json({ publicKey: env.VAPID_PUBLIC_KEY?.trim() || '' });
  }

  if (pathname === '/api/push/subscribe' && method === 'POST') {
    const body = await readJsonBody<{
      subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      deviceLabel?: string;
    }>(request);

    const endpoint = body?.subscription?.endpoint?.trim();
    const p256dh = body?.subscription?.keys?.p256dh?.trim();
    const auth = body?.subscription?.keys?.auth?.trim();

    if (!endpoint || !p256dh || !auth) {
      return json({ error: 'Invalid push subscription payload.' }, 400);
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
    const body = await readJsonBody<{ endpoint?: string }>(request);
    if (body?.endpoint) {
      await deletePushSubscription(env.DB, body.endpoint);
    }
    const settings = await getAppSettings(env.DB, env);
    return json({ ok: true, pushDeviceCount: settings.pushDeviceCount });
  }

  if (pathname === '/api/push/test' && method === 'POST') {
    const res = await sendPushToAllDevices(env, {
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
