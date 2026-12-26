import type { Env } from './types';

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const COOKIE_NAME = 'waitwhat_session';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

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

async function signHmac(data: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

function getSessionSecret(env: Env): string {
  return env.SESSION_SECRET?.trim() || `waitwhat-dev-secret-${env.APP_PIN || '1234'}`;
}

export function getExpectedPin(env: Env): string {
  return env.APP_PIN?.trim() || '1234';
}

export function verifyPin(inputPin: string, env: Env): boolean {
  const clean = inputPin.trim();
  if (!clean) return false;
  return constantTimeEqual(clean, getExpectedPin(env));
}

export async function createSessionToken(env: Env): Promise<{ token: string; expiresAt: number }> {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + TOKEN_TTL_SECONDS;
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify({ v: 1, iat: now, exp })));
  const sig = await signHmac(payload, getSessionSecret(env));
  return { token: `${payload}.${sig}`, expiresAt: exp * 1000 };
}

export async function verifySessionToken(token: string | null, env: Env): Promise<boolean> {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  const expectedSig = await signHmac(payloadB64, getSessionSecret(env));
  if (!constantTimeEqual(sigB64, expectedSig)) return false;

  try {
    const decoded = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64))) as { exp?: number };
    const now = Math.floor(Date.now() / 1000);
    return typeof decoded.exp === 'number' && decoded.exp > now;
  } catch {
    return false;
  }
}

export function extractSessionToken(request: Request): string | null {
  const authHeader = request.headers.get('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieHeader = request.headers.get('Cookie');
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === COOKIE_NAME) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

export function buildSessionCookie(token: string, request: Request): string {
  const isHttps = new URL(request.url).protocol === 'https:';
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${TOKEN_TTL_SECONDS}`,
  ];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

export function clearSessionCookie(request: Request): string {
  const isHttps = new URL(request.url).protocol === 'https:';
  const attrs = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

export function verifyIngestSecret(request: Request, env: Env): boolean {
  const configured = env.INGEST_SECRET?.trim();
  if (!configured) return false;
  const provided = request.headers.get('X-Ingest-Secret')?.trim() || '';
  return provided.length > 0 && constantTimeEqual(provided, configured);
}
