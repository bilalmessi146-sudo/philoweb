import type { Context, MiddlewareHandler } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import type { AppVariables, Env } from './env.js';
import { ensureDbReady } from './db.js';

/**
 * Auth for the Cloudflare deployment.
 *
 * Why not bcryptjs (used by the Express backend)? The Workers FREE plan only
 * allows 10 ms of CPU time per invocation, and pure-JS bcrypt at cost 12
 * (~200-400 ms) gets the request killed. WebCrypto PBKDF2 runs natively and
 * asynchronously, so it does not burn the JS CPU budget. JWT HS256 is also
 * done with WebCrypto HMAC — no third-party code on the hot path.
 *
 * The Turso database starts empty, so there are no legacy bcrypt hashes to
 * stay compatible with; the stored format is:
 *   pbkdf2$sha256$<iterations>$<salt b64>$<hash b64>
 */

const PBKDF2_ITERATIONS = 100_000;
const JWT_EXPIRES_SECONDS = 7 * 24 * 60 * 60;

function getJwtSecret(env: Env): string {
  return env.JWT_SECRET || 'philo-corrector-secret-change-in-production';
}

// ---------------------------------------------------------------------------
// Base64 helpers (URL-safe for JWT, standard for password hashes)
// ---------------------------------------------------------------------------

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64UrlEncode(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(text: string): Uint8Array {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return base64ToBytes(padded);
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// ---------------------------------------------------------------------------
// Password hashing (PBKDF2-HMAC-SHA256 via WebCrypto)
// ---------------------------------------------------------------------------

async function derivePasswordHash(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePasswordHash(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$sha256$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 5 || parts[0] !== 'pbkdf2' || parts[1] !== 'sha256') {
    return false;
  }
  const iterations = Number.parseInt(parts[2], 10);
  if (!Number.isFinite(iterations) || iterations <= 0) return false;
  const salt = base64ToBytes(parts[3]);
  const expected = base64ToBytes(parts[4]);
  const actual = await derivePasswordHash(password, salt, iterations);
  return timingSafeEqual(actual, expected);
}

// ---------------------------------------------------------------------------
// JWT (HS256 via WebCrypto)
// ---------------------------------------------------------------------------

let cachedHmacKey: { secret: string; key: CryptoKey } | null = null;

async function getHmacKey(secret: string): Promise<CryptoKey> {
  if (cachedHmacKey && cachedHmacKey.secret === secret) {
    return cachedHmacKey.key;
  }
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
  cachedHmacKey = { secret, key };
  return key;
}

export async function generateToken(userId: string, env: Env): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(new TextEncoder().encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = base64UrlEncode(
    new TextEncoder().encode(JSON.stringify({ userId, iat: now, exp: now + JWT_EXPIRES_SECONDS })),
  );
  const signingInput = `${header}.${payload}`;
  const key = await getHmacKey(getJwtSecret(env));
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}

export async function verifyToken(token: string, env: Env): Promise<{ userId: string } | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signatureText] = parts;
  try {
    const key = await getHmacKey(getJwtSecret(env));
    const signature = base64UrlDecode(signatureText);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      signature as BufferSource,
      new TextEncoder().encode(`${header}.${payload}`),
    );
    if (!valid) return null;
    const decoded = JSON.parse(new TextDecoder().decode(base64UrlDecode(payload))) as {
      userId?: string;
      exp?: number;
    };
    if (!decoded.userId || typeof decoded.exp !== 'number') return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return { userId: decoded.userId };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Cookies + auth middleware (mirrors the Express behaviour, incl. guest mode)
// ---------------------------------------------------------------------------

export function setTokenCookie(c: Context, token: string): void {
  const secure = new URL(c.req.url).protocol === 'https:' || new URL(c.req.url).hostname === 'localhost';
  setCookie(c, 'token', token, {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    path: '/',
    maxAge: JWT_EXPIRES_SECONDS,
  });
}

export type AuthEnv = { Bindings: Env; Variables: AppVariables };

export const BAN_MESSAGE = 'تم حظر دخولك إلى هذا الموقع نهائياً من طرف الإدارة.';

function visitorIdFromRequest(c: Context): string | undefined {
  const raw = c.req.header('X-Visitor-Id') || '';
  return /^[A-Za-z0-9-]{8,64}$/.test(raw) ? raw : undefined;
}

type DbReady = Awaited<ReturnType<typeof ensureDbReady>>;

/** Full ban: blocked visitor profile (by browser id or by linked account id). */
async function isBanned(db: DbReady, userId: string | undefined, visitorId: string | undefined): Promise<boolean> {
  if (visitorId) {
    const byVisitor = await db.get<{ blocked: number | bigint }>(
      'SELECT blocked FROM visitor_profiles WHERE visitor_id = ? AND blocked = 1',
      visitorId,
    );
    if (byVisitor) return true;
  }
  if (userId) {
    const byUser = await db.get<{ blocked: number | bigint }>(
      'SELECT blocked FROM visitor_profiles WHERE user_id = ? AND blocked = 1 ORDER BY last_seen DESC LIMIT 1',
      userId,
    );
    if (byUser) return true;
  }
  return false;
}

export const authMiddleware: MiddlewareHandler<AuthEnv> = async (c, next) => {
  const env = c.env;
  const cookieToken = getCookie(c, 'token');
  const header = c.req.header('Authorization');
  const token = cookieToken || (header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined);

  const db = await ensureDbReady(env);
  const visitorId = visitorIdFromRequest(c);

  if (!token) {
    // A fully banned visitor cannot even receive a fresh guest account.
    if (await isBanned(db, undefined, visitorId)) {
      return c.json({ error: BAN_MESSAGE, banned: true }, 403);
    }
    // Guest mode (same as the Express backend): auto-create a guest account
    // so visitors can try the platform without registering first.
    const guestId = `guest-${crypto.randomUUID()}`;
    await db.run(
      `INSERT INTO users (id, email, password_hash, full_name, academic_stream, grade_level)
       VALUES (?, ?, ?, ?, ?, ?)`,
      guestId,
      `${guestId}@local`,
      '',
      'ضيف',
      'SMA',
      '2BAC',
    );
    const guestToken = await generateToken(guestId, env);
    setTokenCookie(c, guestToken);
    c.set('user', {
      id: guestId,
      email: `${guestId}@local`,
      fullName: 'ضيف',
      academicStream: 'SMA',
      gradeLevel: '2BAC',
    });
    return next();
  }

  const decoded = await verifyToken(token, env);
  if (!decoded) {
    return c.json({ error: 'Invalid or expired token' }, 401);
  }

  const user = await db.get<{
    id: string;
    email: string;
    full_name: string;
    academic_stream: string | null;
    grade_level: string | null;
    is_active: number | string | null;
  }>(
    'SELECT id, email, full_name, academic_stream, grade_level, is_active FROM users WHERE id = ?',
    decoded.userId,
  );
  if (!user) {
    return c.json({ error: 'User not found' }, 401);
  }
  if (user.is_active != null && Number(user.is_active) === 0) {
    return c.json({ error: BAN_MESSAGE, banned: true }, 403);
  }
  if (await isBanned(db, user.id, visitorId)) {
    return c.json({ error: BAN_MESSAGE, banned: true }, 403);
  }

  c.set('user', {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    academicStream: user.academic_stream || 'SMA',
    gradeLevel: user.grade_level || '2BAC',
  });
  return next();
};
