import { buildPushPayload, type PushSubscription, type VapidKeys } from '@block65/webcrypto-web-push';
import { deletePushSubscription, listPushSubscriptions, touchPushSubscription } from './db';
import type { Env } from './types';

export interface NotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export async function sendPushToAllDevices(
  env: Env,
  payload: NotificationPayload
): Promise<{ sent: number; failed: number; note: string }> {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  const subject = env.VAPID_SUBJECT?.trim() || 'mailto:waitwhat@localhost';

  if (!publicKey || !privateKey) {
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

  const vapid: VapidKeys = { subject, publicKey, privateKey };
  let sent = 0;
  let failed = 0;

  await Promise.all(
    subs.map(async (row) => {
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
          sent++;
          await touchPushSubscription(env.DB, row.endpoint);
        } else if (res.status === 404 || res.status === 410) {
          failed++;
          await deletePushSubscription(env.DB, row.endpoint);
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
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
