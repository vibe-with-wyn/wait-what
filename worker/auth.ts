import type { Env } from './types';

function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export function verifyIngestSecret(request: Request, env: Env): boolean {
  const configured = env.INGEST_SECRET?.trim();
  if (!configured) return false;
  const provided = request.headers.get('X-Ingest-Secret')?.trim() || '';
  return provided.length > 0 && constantTimeEqual(provided, configured);
}
