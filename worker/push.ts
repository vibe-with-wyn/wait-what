import { buildPushPayload, type PushSubscription, type VapidKeys } from '@block65/webcrypto-web-push';
import {
  deletePushSubscription,
  getPushSubscriptionByEndpoint,
  listPushSubscriptions,
  touchPushSubscription,
} from './db';
import type { Env, PushSubscriptionRow } from './types';

export interface NotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

const TEST_PUSH_COOLDOWN_MS = 60 * 1000;
const PUSH_FETCH_TIMEOUT_MS = 6000;
const MAX_PUSH_FANOUT_PER_SYNC = 30;

const ALLOWED_PUSH_EXACT_HOSTS = new Set([
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
]);

function decodeBase64Url(input: string): Uint8Array | null {
  try {
    const clean = input.trim();
    if (!clean || !/^[A-Za-z0-9\-_]+=*$/.test(clean)) return null;
    const pad = '='.repeat((4 - (clean.length % 4)) % 4);
    const std = (clean + pad).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(std);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      bytes[i] = raw.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function isValidPushKeys(p256dh: string, auth: string): boolean {
  const pubBytes = decodeBase64Url(p256dh);
  const authBytes = decodeBase64Url(auth);
  // RFC 8291: p256dh must be a 65-byte uncompressed P-256 point (0x04 prefix); auth must be 16 bytes
  return Boolean(
    pubBytes && pubBytes.length === 65 && pubBytes[0] === 0x04 && authBytes && authBytes.length === 16
  );
}

export function isAllowedPushEndpoint(raw: string): boolean {
  if (!raw || raw.length > 512) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_PUSH_EXACT_HOSTS.has(host)) return true;
    if (host.endsWith('.push.apple.com')) return true;
    if (host.endsWith('.notify.windows.com')) return true;
    return false;
  } catch {
    return false;
  }
}

function getVapidKeys(env: Env): VapidKeys | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  const subject = env.VAPID_SUBJECT?.trim() || 'mailto:waitwhat@localhost';
  if (!publicKey || !privateKey) return null;
  return { subject, publicKey, privateKey };
}

interface DeliverResult {
  outcome: 'sent' | 'expired' | 'failed';
  status?: number;
  detail?: string;
}

async function deliverPush(
  env: Env,
  row: PushSubscriptionRow,
  payload: NotificationPayload,
  vapid: VapidKeys
): Promise<DeliverResult> {
  if (!isAllowedPushEndpoint(row.endpoint)) {
    await deletePushSubscription(env.DB, row.endpoint);
    return { outcome: 'expired', detail: 'disallowed endpoint' };
  }

  const subscription: PushSubscription = {
    endpoint: row.endpoint,
    expirationTime: null,
    keys: {
      p256dh: row.p256dh,
      auth: row.auth,
    },
  };

  let endpointHost = 'unknown';
  try {
    endpointHost = new URL(row.endpoint).hostname;
  } catch {
    // Keep fallback host label for logs
  }

  try {
    const requestPayload = await buildPushPayload(
      {
        data: JSON.stringify({
          title: payload.title,
          body: payload.body,
          url: payload.url || '/',
          tag: payload.tag || 'waitwhat-digest',
        }),
        options: {
          ttl: 60 * 60 * 12,
          // 'high' maps to APNs apns-priority: 10 so iOS delivers alerts immediately instead of throttling
          urgency: 'high',
        },
      },
      subscription,
      vapid
    );

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PUSH_FETCH_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(row.endpoint, {
        method: requestPayload.method,
        headers: requestPayload.headers,
        body: requestPayload.body,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    const status = res.status;
    const ok = res.ok;

    if (ok || status === 201) {
      await res.body?.cancel().catch(() => {});
      await touchPushSubscription(env.DB, row.endpoint);
      return { outcome: 'sent', status };
    }

    const errSnippet = (await res.text().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 120);
    if (status === 404 || status === 410) {
      await deletePushSubscription(env.DB, row.endpoint);
      console.warn(`[push] expired (${status}) host=${endpointHost}`);
      return { outcome: 'expired', status, detail: errSnippet || `HTTP ${status}` };
    }

    console.error(`[push] failed (${status}) host=${endpointHost}${errSnippet ? ` body=${errSnippet}` : ''}`);
    return { outcome: 'failed', status, detail: errSnippet || `HTTP ${status}` };
  } catch (err) {
    const detail = err instanceof Error ? err.message.slice(0, 120) : 'network error';
    console.error(`[push] error host=${endpointHost} detail=${detail}`);
    return { outcome: 'failed', detail };
  }
}

export async function sendPushToEndpoint(
  env: Env,
  endpoint: string,
  payload: NotificationPayload
): Promise<{ sent: number; failed: number; note: string }> {
  const vapid = getVapidKeys(env);
  if (!vapid) {
    return {
      sent: 0,
      failed: 0,
      note: 'VAPID keys are not configured. Run npm run generate:vapid.',
    };
  }

  if (!isAllowedPushEndpoint(endpoint)) {
    return {
      sent: 0,
      failed: 0,
      note: 'Invalid push endpoint for this browser.',
    };
  }

  const row = await getPushSubscriptionByEndpoint(env.DB, endpoint);
  if (!row) {
    return {
      sent: 0,
      failed: 0,
      note: 'This device is not subscribed yet. Toggle Push notifications ON first.',
    };
  }

  if (row.last_pushed_at) {
    const elapsed = Date.now() - new Date(row.last_pushed_at).getTime();
    if (elapsed >= 0 && elapsed < TEST_PUSH_COOLDOWN_MS) {
      const secs = Math.max(1, Math.ceil((TEST_PUSH_COOLDOWN_MS - elapsed) / 1000));
      return {
        sent: 0,
        failed: 0,
        note: `Already pinged this device a moment ago. Wait ~${secs}s before testing again.`,
      };
    }
  }

  const result = await deliverPush(env, row, payload, vapid);
  if (result.outcome === 'sent') {
    return { sent: 1, failed: 0, note: 'Sent a test push to this device.' };
  }
  if (result.outcome === 'expired') {
    return {
      sent: 0,
      failed: 1,
      note: `Push subscription expired (${result.status ?? 'stale'}). Toggle Push notifications off and back on.`,
    };
  }
  const statusLabel = result.status ? ` (HTTP ${result.status})` : '';
  return {
    sent: 0,
    failed: 1,
    note: `Push delivery failed for this device${statusLabel}.`,
  };
}

export async function sendPushToAllDevices(
  env: Env,
  payload: NotificationPayload
): Promise<{ sent: number; failed: number; note: string }> {
  const vapid = getVapidKeys(env);
  if (!vapid) {
    return {
      sent: 0,
      failed: 0,
      note: 'VAPID keys are not configured. Run npm run generate:vapid.',
    };
  }

  const subs = await listPushSubscriptions(env.DB);
  if (subs.length === 0) {
    return { sent: 0, failed: 0, note: 'No subscribed devices yet.' };
  }

  let sent = 0;
  let failed = 0;
  const failureCodes = new Set<string>();

  // Cap per-invocation fan-out safely inside Cloudflare Workers Free Tier's 50-subrequest limit
  const batch = subs.slice(0, MAX_PUSH_FANOUT_PER_SYNC);
  await Promise.all(
    batch.map(async (row) => {
      const result = await deliverPush(env, row, payload, vapid);
      if (result.outcome === 'sent') {
        sent++;
      } else {
        failed++;
        failureCodes.add(result.status ? `HTTP ${result.status}` : result.outcome);
      }
    })
  );

  const codeSuffix = failureCodes.size > 0 ? ` [${Array.from(failureCodes).join(', ')}]` : '';

  return {
    sent,
    failed,
    note:
      sent > 0
        ? `Sent push notification to ${sent} device(s)${failed > 0 ? ` (${failed} failed${codeSuffix})` : ''}.`
        : `Push delivery failed for ${failed} device(s)${codeSuffix}.`,
  };
}
