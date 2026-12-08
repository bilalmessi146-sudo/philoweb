import { Hono } from 'hono';
import type { AuthEnv } from './auth.js';
import authRoutes from './routes/auth.js';
import assignmentRoutes from './routes/assignments.js';
import correctionRoutes from './routes/corrections.js';
import knowledgeRoutes from './routes/knowledge.js';
import settingsRoutes from './routes/settings.js';
import siteRoutes from './routes/site.js';
import adminRoutes from './routes/admin.js';
import { SITE_CLOSED } from './site-closed.js';

/**
 * Bilal Philo — Cloudflare Worker API app (Hono).
 *
 * Entered from cloudflare/src/worker.ts: /api/* requests land here, while the
 * React frontend is served from Workers Static Assets (same origin, so
 * cookies need no special CORS handling).
 */

const app = new Hono<AuthEnv>();

// Lightweight per-isolate rate limit for auth endpoints (10 attempts / 15 min
// per IP), mirroring the Express backend's stricter auth limiter. On the free
// plan this is best-effort (isolates are ephemeral); Cloudflare's edge WAF
// rate-limiting rules can be added in the dashboard for hard limits.
const authAttempts = new Map<string, { count: number; resetAt: number }>();
const AUTH_LIMIT = 10;
const AUTH_WINDOW_MS = 15 * 60 * 1000;

app.use('/api/auth/*', async (c, next) => {
  const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return next();
  }
  entry.count += 1;
  if (entry.count > AUTH_LIMIT) {
    return c.json({ error: 'Too many authentication attempts, please try again later' }, 429);
  }
  return next();
});

// Note: every route handler calls ensureDbReady() itself, so the Turso
// schema + seed are created lazily on first use. /api/health intentionally
// does not touch the database.

// ---------------------------------------------------------------------------
// Master kill switch — when the owner closes the site, only the health probe,
// the public status endpoint and the owner panel keep answering. Everything
// else returns 503 so no visitor can use the platform. Data is untouched.
// ---------------------------------------------------------------------------
const CLOSED_MESSAGE = 'الموقع متوقف مؤقتاً. نعتذر عن الإزعاج، وسنعود قريباً.';

app.use('/api/*', async (c, next) => {
  if (!SITE_CLOSED) return next();

  const path = c.req.path;
  const isOwnerPanel = path === '/api/admin' || path.startsWith('/api/admin/');
  const isAlwaysOpen = path === '/api/health' || path === '/api/site/status';
  if (isOwnerPanel || isAlwaysOpen) return next();

  return c.json({ error: CLOSED_MESSAGE, closed: true }, 503);
});

// Health check
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes (same paths as the Express backend)
app.route('/api/auth', authRoutes);
app.route('/api/assignments', assignmentRoutes);
app.route('/api/corrections', correctionRoutes);
app.route('/api/knowledge', knowledgeRoutes);
app.route('/api/settings', settingsRoutes);
app.route('/api/site', siteRoutes);
app.route('/api/admin', adminRoutes);

// 404 for unknown API paths (Pages serves the frontend for everything else)
app.notFound((c) => {
  return c.json({ error: 'Not found' }, 404);
});

// Global error handler — same JSON shape as the Express error middleware
app.onError((error, c) => {
  console.error('Error:', error);
  return c.json({ error: 'Internal server error' }, 500);
});

export default app;
