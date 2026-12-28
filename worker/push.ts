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

function getVapidKeys(env: Env): VapidKeys | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  const subject = env.VAPID_SUBJECT?.trim() || 'mailto:waitwhat@localhost';
  if (!publicKey || !privateKey) return null;
  return { subject, publicKey, privateKey };
}

async function deliverPush(
  env: Env,
  row: PushSubscriptionRow,
  payload: NotificationPayload,
  vapid: VapidKeys
): Promise<'sent' | 'expired' | 'failed'> {
  const subscription: PushSubscription = {
    endpoint: row.endpoint,
    expirationTime: null,
    keys: {
      p256dh: row.p256dh,
      auth: row.auth,
    },
  };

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
          urgency: 'normal',
        },
      },
      subscription,
      vapid
    );

    const res = await fetch(row.endpoint, {
      method: requestPayload.method,
      headers: requestPayload.headers,
      body: requestPayload.body,
    });

    if (res.ok || res.status === 201) {
      await touchPushSubscription(env.DB, row.endpoint);
      return 'sent';
    }
    if (res.status === 404 || res.status === 410) {
      await deletePushSubscription(env.DB, row.endpoint);
      return 'expired';
    }
    return 'failed';
  } catch {
    return 'failed';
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

  const row = await getPushSubscriptionByEndpoint(env.DB, endpoint);
  if (!row) {
    return {
      sent: 0,
      failed: 0,
      note: 'This device is not subscribed yet. Toggle Push notifications ON first.',
    };
  }

  const outcome = await deliverPush(env, row, payload, vapid);
  if (outcome === 'sent') {
    return { sent: 1, failed: 0, note: 'Sent a test push to this device.' };
  }
  if (outcome === 'expired') {
    return {
      sent: 0,
      failed: 1,
      note: 'Push subscription expired. Toggle Push notifications off and back on.',
    };
  }
  return { sent: 0, failed: 1, note: 'Push delivery failed for this device.' };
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

  await Promise.all(
    subs.map(async (row) => {
      const outcome = await deliverPush(env, row, payload, vapid);
      if (outcome === 'sent') sent++;
      else failed++;
    })
  );

  return {
    sent,
    failed,
    note:
      sent > 0
        ? `Sent push notification to ${sent} device(s)${failed > 0 ? ` (${failed} failed)` : ''}.`
        : `Push delivery failed for ${failed} device(s).`,
  };
}
