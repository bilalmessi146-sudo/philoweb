import { Hono } from 'hono';
import { z } from 'zod';
import { authMiddleware, type AuthEnv } from '../auth.js';
import { ensureDbReady } from '../db.js';
import { getSiteStatus } from '../site-guard.js';

const site = new Hono<AuthEnv>();

/** Public: banner + maintenance state (used by every page). */
site.get('/status', async (c) => {
  const db = await ensureDbReady(c.env);
  return c.json(await getSiteStatus(db));
});

const visitSchema = z.object({
  visitorId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/),
  path: z.string().max(200).optional(),
  referrer: z.string().max(400).optional(),
  name: z.string().max(80).optional(),
  level: z.string().max(20).optional(),
  stream: z.string().max(20).optional(),
});

/** Records an anonymous page visit and keeps the visitor profile fresh. */
site.post('/visit', authMiddleware, async (c) => {
  const parsed = visitSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: 'Invalid visit payload' }, 400);

  const { visitorId, path, referrer, name, level, stream } = parsed.data;
  const db = await ensureDbReady(c.env);
  const user = c.get('user');

  let referrerHost = '';
  if (referrer) {
    try {
      referrerHost = new URL(referrer).hostname.replace(/^www\./, '').slice(0, 100);
    } catch {
      referrerHost = '';
    }
  }

  await db.run(
    `INSERT INTO visitor_profiles (visitor_id, user_id, name, level, stream, visits, last_seen)
     VALUES (?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
     ON CONFLICT(visitor_id) DO UPDATE SET
       user_id = COALESCE(excluded.user_id, visitor_profiles.user_id),
       name = COALESCE(NULLIF(excluded.name, ''), visitor_profiles.name),
       level = COALESCE(NULLIF(excluded.level, ''), visitor_profiles.level),
       stream = COALESCE(NULLIF(excluded.stream, ''), visitor_profiles.stream),
       visits = visitor_profiles.visits + 1,
       last_seen = CURRENT_TIMESTAMP`,
    visitorId,
    user.id,
    (name || '').trim().slice(0, 80) || null,
    (level || '').slice(0, 20) || null,
    (stream || '').slice(0, 20) || null,
  );

  await db.run(
    'INSERT INTO site_visits (id, visitor_id, user_id, path, referrer, level, stream) VALUES (?, ?, ?, ?, ?, ?, ?)',
    crypto.randomUUID(),
    visitorId,
    user.id,
    (path || '/').slice(0, 200),
    referrerHost || null,
    (level || '').slice(0, 20) || null,
    (stream || '').slice(0, 20) || null,
  );

  return c.json({ ok: true });
});

const messageSchema = z.object({
  visitorId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/),
  name: z.string().max(80).optional(),
  level: z.string().max(20).optional(),
  body: z.string().trim().min(3).max(1000),
});

/** Public (guest) feedback box → appears in the owner inbox. */
site.post('/messages', authMiddleware, async (c) => {
  const parsed = messageSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: 'الرسالة قصيرة جداً أو غير صالحة.' }, 400);

  const db = await ensureDbReady(c.env);
  const { visitorId, name, level, body } = parsed.data;

  const recent = await db.get<{ count: number | bigint }>(
    `SELECT COUNT(*) AS count FROM site_messages
     WHERE visitor_id = ? AND created_at >= datetime('now', '-1 day')`,
    visitorId,
  );
  if (recent && Number(recent.count) >= 5) {
    return c.json({ error: 'أرسلت عدة رسائل اليوم. جرّب غداً إن شاء الله.' }, 429);
  }

  await db.run(
    'INSERT INTO site_messages (id, visitor_id, name, level, body) VALUES (?, ?, ?, ?, ?)',
    crypto.randomUUID(),
    visitorId,
    (name || '').trim().slice(0, 80) || 'زائر',
    (level || '').slice(0, 20) || null,
    body,
  );

  return c.json({ ok: true }, 201);
});

export default site;
