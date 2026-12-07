import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Env } from './env.js';
import { verifyPassword } from './auth.js';
import { OWNER_FALLBACK_HASH, OWNER_SUBJECT } from './owner-key.js';

/**
 * Owner-panel authentication (separate from the student/guest auth layer).
 *
 * Design notes:
 * - The owner passcode is never stored or returned by the API; only a
 *   PBKDF2-SHA256 hash lives in the code (fallback) or in Turso (after the
 *   owner changes it from /admin).
 * - Sessions are HS256 tokens signed with a key derived from JWT_SECRET plus
 *   an owner-specific suffix, so a normal user token can never be replayed as
 *   an owner token.
 * - The cookie is HttpOnly + Secure + SameSite=Strict and expires after 8h.
 */

export const OWNER_COOKIE = 'philo_owner';
const OWNER_TTL_SECONDS = 8 * 60 * 60;

function b64urlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(text: string): Uint8Array {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function ownerSecret(env: Env): string {
  const base = env.JWT_SECRET || 'philo-corrector-secret-change-in-production';
  return `${base}::philo-owner::v1`;
}

async function ownerKey(env: Env): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(ownerSecret(env)), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
}

export async function createOwnerToken(env: Env): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = b64urlEncode(new TextEncoder().encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = b64urlEncode(
    new TextEncoder().encode(
      JSON.stringify({ sub: OWNER_SUBJECT, role: 'owner', iat: now, exp: now + OWNER_TTL_SECONDS }),
    ),
  );
  const signingInput = `${header}.${payload}`;
  const signature = await crypto.subtle.sign('HMAC', await ownerKey(env), new TextEncoder().encode(signingInput));
  return `${signingInput}.${b64urlEncode(new Uint8Array(signature))}`;
}

export async function verifyOwnerToken(token: string, env: Env): Promise<boolean> {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [header, payload, signatureText] = parts;
  try {
    const valid = await crypto.subtle.verify(
      'HMAC',
      await ownerKey(env),
      b64urlDecode(signatureText) as BufferSource,
      new TextEncoder().encode(`${header}.${payload}`),
    );
    if (!valid) return false;
    const decoded = JSON.parse(new TextDecoder().decode(b64urlDecode(payload))) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (decoded.sub !== OWNER_SUBJECT || decoded.role !== 'owner') return false;
    if (typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch {
    return false;
  }
}

/** Constant-time comparison of two UTF-8 strings via SHA-256 digests. */
async function safeEqual(a: string, b: string): Promise<boolean> {
  const [da, db] = await Promise.all([
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(a)),
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(b)),
  ]);
  const va = new Uint8Array(da);
  const vb = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < va.length; i += 1) diff |= va[i] ^ vb[i];
  return diff === 0;
}

/** Verify the owner passcode against ADMIN_KEY, the stored hash, or the fallback. */
export async function verifyOwnerPasscode(passcode: string, env: Env, storedHash?: string | null): Promise<boolean> {
  if (env.ADMIN_KEY && env.ADMIN_KEY.length >= 12) {
    return safeEqual(passcode, env.ADMIN_KEY);
  }
  return verifyPassword(passcode, storedHash || OWNER_FALLBACK_HASH);
}

export async function setOwnerCookie(c: Context, token: string): Promise<void> {
  const url = new URL(c.req.url);
  const secure = url.protocol === 'https:' || url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  setCookie(c, OWNER_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'Strict',
    path: '/',
    maxAge: OWNER_TTL_SECONDS,
  });
}

export function clearOwnerCookie(c: Context): void {
  deleteCookie(c, OWNER_COOKIE, { path: '/' });
}

/** Rejects any request that did not come from the site's own origin. */
export function isSameOrigin(c: Context): boolean {
  const origin = c.req.header('Origin');
  if (!origin) return true; // same-origin fetch may omit Origin on GET
  try {
    return new URL(origin).host === new URL(c.req.url).host;
  } catch {
    return false;
  }
}

export const ownerOnly: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const token = getCookie(c, OWNER_COOKIE);
  if (!token || !(await verifyOwnerToken(token, c.env))) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  await next();
};

/** Stable, non-reversible per-IP identifier used only for login throttling. */
export async function clientFingerprint(c: Context, env: Env): Promise<string> {
  const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}::${ownerSecret(env)}`));
  return Array.from(new Uint8Array(digest).slice(0, 12))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}
