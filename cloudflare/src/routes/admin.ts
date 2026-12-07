import { Hono } from 'hono';
import { z } from 'zod';
import { hashPassword } from '../auth.js';
import type { Env } from '../env.js';
import { ensureDbReady } from '../db.js';
import {
  clearOwnerCookie,
  clientFingerprint,
  createOwnerToken,
  isSameOrigin,
  ownerOnly,
  setOwnerCookie,
  verifyOwnerPasscode,
} from '../admin-auth.js';
import { getOwnerPasscodeHash, saveOwnerPasscodeHash, setSiteConfig } from '../site-guard.js';

const admin = new Hono<{ Bindings: Env }>();

const MAX_FAILURES = 5;
const FAILURE_WINDOW = 15 * 60 * 1000;
const GLOBAL_FAILURES = 40;

function dbAudit(db: Awaited<ReturnType<typeof ensureDbReady>>, action: string, detail = ''): Promise<{ changes: number; lastID: number }> {
  return db.run(
    'INSERT INTO admin_audit (id, action, detail) VALUES (?, ?, ?)',
    crypto.randomUUID(),
    action.slice(0, 80),
    detail.slice(0, 500),
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Session: login / logout / check
// ---------------------------------------------------------------------------

const loginSchema = z.object({ passcode: z.string().min(6).max(200) });

admin.post('/login', async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'Bad origin' }, 403);

  const parsed = loginSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: 'رمز غير صالح' }, 400);

  const db = await ensureDbReady(c.env);
  const fingerprint = await clientFingerprint(c, c.env);

  // Opportunistic cleanup keeps the attempts table tiny.
  await db.run(`DELETE FROM admin_attempts WHERE created_at < datetime('now', '-2 days')`);

  const recent = await db.get<{ count: number | bigint }>(
    `SELECT COUNT(*) AS count FROM admin_attempts
     WHERE ip_hash = ? AND success = 0 AND created_at >= datetime('now', '-15 minutes')`,
    fingerprint,
  );
  if (recent && Number(recent.count) >= MAX_FAILURES) {
    return c.json({ error: 'محاولات كثيرة. انتظر 15 دقيقة ثم أعد المحاولة.' }, 429);
  }
  const global = await db.get<{ count: number | bigint }>(
    `SELECT COUNT(*) AS count FROM admin_attempts
     WHERE success = 0 AND created_at >= datetime('now', '-60 minutes')`,
  );
  if (global && Number(global.count) >= GLOBAL_FAILURES) {
    return c.json({ error: 'الدخول مقفل مؤقتاً لحماية الموقع. أعد المحاولة بعد ساعة.' }, 429);
  }

  const storedHash = await getOwnerPasscodeHash(db);
  const ok = await verifyOwnerPasscode(parsed.data.passcode.trim(), c.env, storedHash);

  if (!ok) {
    await db.run(
      'INSERT INTO admin_attempts (id, ip_hash, success) VALUES (?, ?, 0)',
      crypto.randomUUID(),
      fingerprint,
    );
    await sleep(450);
    return c.json({ error: 'الرمز غير صحيح.' }, 401);
  }

  await db.run(
    'INSERT INTO admin_attempts (id, ip_hash, success) VALUES (?, ?, 1)',
    crypto.randomUUID(),
    fingerprint,
  );
  await dbAudit(db, 'login', `ip ${fingerprint.slice(0, 8)}`);
  await setOwnerCookie(c, await createOwnerToken(c.env));
  return c.json({ ok: true });
});

admin.post('/logout', async (c) => {
  clearOwnerCookie(c);
  try {
    const db = await ensureDbReady(c.env);
    await dbAudit(db, 'logout');
  } catch {
    // logout must never fail the UI
  }
  return c.json({ ok: true });
});

admin.get('/session', ownerOnly, (c) => {
  return c.json({ authenticated: true, usingEnvKey: Boolean(c.env.ADMIN_KEY) });
});

// ---------------------------------------------------------------------------
// Overview stats
// ---------------------------------------------------------------------------

admin.get('/overview', ownerOnly, async (c) => {
  const db = await ensureDbReady(c.env);

  const visits = await db.get<Record<string, number | bigint>>(
    `SELECT
       COUNT(*) AS total,
       COUNT(DISTINCT visitor_id) AS uniqueTotal,
       SUM(CASE WHEN created_at >= datetime('now', '-1 day') THEN 1 ELSE 0 END) AS today,
       SUM(CASE WHEN created_at >= datetime('now', '-7 days') THEN 1 ELSE 0 END) AS week,
       SUM(CASE WHEN created_at >= datetime('now', '-30 days') THEN 1 ELSE 0 END) AS month,
       COUNT(DISTINCT CASE WHEN created_at >= datetime('now', '-1 day') THEN visitor_id END) AS uniqueToday,
       COUNT(DISTINCT CASE WHEN created_at >= datetime('now', '-7 days') THEN visitor_id END) AS uniqueWeek,
       COUNT(DISTINCT CASE WHEN created_at >= datetime('now', '-30 days') THEN visitor_id END) AS uniqueMonth
     FROM site_visits`,
  );

  const series = await db.all<{ d: string; visits: number | bigint; visitors: number | bigint }>(
    `SELECT date(created_at, '+1 hour') AS d,
            COUNT(*) AS visits,
            COUNT(DISTINCT visitor_id) AS visitors
     FROM site_visits
     WHERE created_at >= datetime('now', '-14 days')
     GROUP BY d ORDER BY d`,
  );

  const byLevel = await db.all<{ level: string; count: number | bigint }>(
    `SELECT COALESCE(NULLIF(level, ''), 'غير محدد') AS level, COUNT(*) AS count
     FROM visitor_profiles GROUP BY level ORDER BY count DESC`,
  );

  const byStream = await db.all<{ stream: string; count: number | bigint }>(
    `SELECT COALESCE(NULLIF(stream, ''), 'غير محدد') AS stream, COUNT(*) AS count
     FROM visitor_profiles GROUP BY stream ORDER BY count DESC LIMIT 8`,
  );

  const topPages = await db.all<{ path: string; count: number | bigint }>(
    `SELECT COALESCE(path, '/') AS path, COUNT(*) AS count FROM site_visits
     WHERE created_at >= datetime('now', '-30 days') GROUP BY path ORDER BY count DESC LIMIT 8`,
  );

  const referrers = await db.all<{ source: string; count: number | bigint }>(
    `SELECT COALESCE(referrer, 'مباشر') AS source, COUNT(*) AS count FROM site_visits
     WHERE created_at >= datetime('now', '-30 days') GROUP BY source ORDER BY count DESC LIMIT 6`,
  );

  const hours = await db.all<{ hour: number | bigint; count: number | bigint }>(
    `SELECT CAST(strftime('%H', created_at, '+1 hour') AS INTEGER) AS hour, COUNT(*) AS count
     FROM site_visits WHERE created_at >= datetime('now', '-30 days') GROUP BY hour ORDER BY hour`,
  );

  const essays = await db.get<{ total: number | bigint; pending: number | bigint; failed: number | bigint }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
            SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed
     FROM assignments`,
  );

  const grading = await db.get<{ corrected: number | bigint; average: number | null }>(
    `SELECT COUNT(*) AS corrected, AVG(overall_grade) AS average FROM corrections`,
  );

  const registered = await db.get<{ count: number | bigint }>(
    `SELECT COUNT(*) AS count FROM users WHERE email NOT LIKE 'guest-%'`,
  );

  const unread = await db.get<{ count: number | bigint }>(
    'SELECT COUNT(*) AS count FROM site_messages WHERE is_read = 0',
  );

  const today = new Date();
  const days: Array<{ date: string; visits: number; visitors: number }> = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    days.push({ date: d.toISOString().slice(0, 10), visits: 0, visitors: 0 });
  }
  for (const row of series) {
    const slot = days.find((day) => day.date === row.d);
    if (slot) {
      slot.visits = Number(row.visits);
      slot.visitors = Number(row.visitors);
    }
  }

  const n = (value: number | bigint | null | undefined): number => Number(value ?? 0);

  return c.json({
    visits: {
      total: n(visits?.total),
      uniqueTotal: n(visits?.uniqueTotal),
      today: n(visits?.today),
      week: n(visits?.week),
      month: n(visits?.month),
      uniqueToday: n(visits?.uniqueToday),
      uniqueWeek: n(visits?.uniqueWeek),
      uniqueMonth: n(visits?.uniqueMonth),
    },
    essays: {
      total: n(essays?.total),
      pending: n(essays?.pending),
      failed: n(essays?.failed),
      corrected: n(grading?.corrected),
      average: grading?.average != null ? Math.round(Number(grading.average) * 100) / 100 : 0,
    },
    registered: n(registered?.count),
    unreadMessages: n(unread?.count),
    byLevel: byLevel.map((row) => ({ level: row.level, count: n(row.count) })),
    byStream: byStream.map((row) => ({ stream: row.stream, count: n(row.count) })),
    topPages: topPages.map((row) => ({ path: row.path, count: n(row.count) })),
    referrers: referrers.map((row) => ({ source: row.source, count: n(row.count) })),
    hours: hours.map((row) => ({ hour: n(row.hour), count: n(row.count) })),
    series: days,
  });
});

// ---------------------------------------------------------------------------
// Visitors
// ---------------------------------------------------------------------------

admin.get('/visitors', ownerOnly, async (c) => {
  const db = await ensureDbReady(c.env);
  const q = (c.req.query('q') || '').trim().slice(0, 60);
  const limit = Math.min(Math.max(Number(c.req.query('limit') || 50), 1), 100);
  const offset = Math.max(Number(c.req.query('offset') || 0), 0);
  const like = `%${q}%`;

  const where = q ? `WHERE p.name LIKE ? OR p.level LIKE ? OR p.stream LIKE ?` : '';
  const params: unknown[] = q ? [like, like, like] : [];

  const total = await db.get<{ count: number | bigint }>(
    `SELECT COUNT(*) AS count FROM visitor_profiles p ${where}`,
    ...params,
  );

  const rows = await db.all<Record<string, unknown>>(
    `SELECT p.visitor_id, p.name, p.level, p.stream, p.visits, p.blocked,
            p.first_seen, p.last_seen,
            (SELECT COUNT(*) FROM assignments a WHERE a.user_id = p.user_id) AS essays,
            (SELECT AVG(c.overall_grade) FROM corrections c
               JOIN assignments a ON a.id = c.assignment_id WHERE a.user_id = p.user_id) AS avg_grade
     FROM visitor_profiles p
     ${where}
     ORDER BY p.last_seen DESC
     LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset,
  );

  return c.json({
    total: Number(total?.count ?? 0),
    items: rows.map((row) => ({
      visitorId: row.visitor_id as string,
      name: (row.name as string) || 'بدون اسم',
      level: (row.level as string) || '',
      stream: (row.stream as string) || '',
      visits: Number(row.visits ?? 0),
      blocked: Number(row.blocked ?? 0) === 1,
      firstSeen: row.first_seen as string,
      lastSeen: row.last_seen as string,
      essays: Number(row.essays ?? 0),
      average: row.avg_grade != null ? Math.round(Number(row.avg_grade) * 100) / 100 : null,
    })),
  });
});

admin.post('/visitors/:visitorId/block', ownerOnly, async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'Bad origin' }, 403);
  const parsed = z.object({ blocked: z.boolean() }).safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: 'Invalid payload' }, 400);

  const visitorId = c.req.param('visitorId').slice(0, 64);
  const db = await ensureDbReady(c.env);
  const profile = await db.get<{ user_id: string | null }>(
    'SELECT user_id FROM visitor_profiles WHERE visitor_id = ?',
    visitorId,
  );
  const result = await db.run(
    'UPDATE visitor_profiles SET blocked = ? WHERE visitor_id = ?',
    parsed.data.blocked ? 1 : 0,
    visitorId,
  );
  if (result.changes === 0) return c.json({ error: 'Visitor not found' }, 404);

  // Full ban also disables the linked account (guest or registered), so the
  // person cannot log in again until the owner lifts the ban.
  if (profile?.user_id) {
    await db.run('UPDATE users SET is_active = ? WHERE id = ?', parsed.data.blocked ? 0 : 1, profile.user_id);
  }

  await dbAudit(
    db,
    parsed.data.blocked ? 'visitor.block' : 'visitor.unblock',
    `${visitorId} user=${profile?.user_id || '-'}`,
  );
  return c.json({ ok: true });
});

admin.delete('/visitors/:visitorId', ownerOnly, async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'Bad origin' }, 403);
  const visitorId = c.req.param('visitorId').slice(0, 64);
  const db = await ensureDbReady(c.env);
  await db.run('DELETE FROM site_visits WHERE visitor_id = ?', visitorId);
  const result = await db.run('DELETE FROM visitor_profiles WHERE visitor_id = ?', visitorId);
  if (result.changes === 0) return c.json({ error: 'Visitor not found' }, 404);
  await dbAudit(db, 'visitor.delete', visitorId);
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Corrections (read-only overview)
// ---------------------------------------------------------------------------

admin.get('/corrections', ownerOnly, async (c) => {
  const db = await ensureDbReady(c.env);
  const limit = Math.min(Math.max(Number(c.req.query('limit') || 40), 1), 100);
  const offset = Math.max(Number(c.req.query('offset') || 0), 0);

  const total = await db.get<{ count: number | bigint }>('SELECT COUNT(*) AS count FROM assignments');
  const rows = await db.all<Record<string, unknown>>(
    `SELECT a.id, a.title, substr(COALESCE(a.assignment_question, ''), 1, 160) AS question,
            a.grade_level, a.academic_stream, a.status, a.created_at,
            c.overall_grade, COALESCE(p.name, u.full_name) AS student_name
     FROM assignments a
     LEFT JOIN corrections c ON c.assignment_id = a.id
     LEFT JOIN users u ON u.id = a.user_id
     LEFT JOIN visitor_profiles p ON p.user_id = a.user_id
     ORDER BY a.created_at DESC
     LIMIT ? OFFSET ?`,
    limit,
    offset,
  );

  return c.json({
    total: Number(total?.count ?? 0),
    items: rows.map((row) => ({
      id: row.id as string,
      title: (row.title as string) || '',
      question: (row.question as string) || '',
      level: (row.grade_level as string) || '',
      stream: (row.academic_stream as string) || '',
      status: (row.status as string) || '',
      createdAt: row.created_at as string,
      grade: row.overall_grade != null ? Number(row.overall_grade) : null,
      studentName: (row.student_name as string) || 'ضيف',
    })),
  });
});

// ---------------------------------------------------------------------------
// Messages inbox
// ---------------------------------------------------------------------------

admin.get('/messages', ownerOnly, async (c) => {
  const db = await ensureDbReady(c.env);
  const onlyUnread = c.req.query('filter') === 'unread';
  const rows = await db.all<Record<string, unknown>>(
    `SELECT id, name, level, body, is_read, created_at FROM site_messages
     ${onlyUnread ? 'WHERE is_read = 0' : ''} ORDER BY created_at DESC LIMIT 100`,
  );
  return c.json({
    items: rows.map((row) => ({
      id: row.id as string,
      name: (row.name as string) || 'زائر',
      level: (row.level as string) || '',
      body: row.body as string,
      read: Number(row.is_read ?? 0) === 1,
      createdAt: row.created_at as string,
    })),
  });
});

admin.post('/messages/:id/read', ownerOnly, async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'Bad origin' }, 403);
  const db = await ensureDbReady(c.env);
  await db.run('UPDATE site_messages SET is_read = 1 WHERE id = ?', c.req.param('id'));
  return c.json({ ok: true });
});

admin.delete('/messages/:id', ownerOnly, async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'Bad origin' }, 403);
  const db = await ensureDbReady(c.env);
  await db.run('DELETE FROM site_messages WHERE id = ?', c.req.param('id'));
  await dbAudit(db, 'message.delete', c.req.param('id'));
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Site config (announcement + maintenance)
// ---------------------------------------------------------------------------

admin.get('/config', ownerOnly, async (c) => {
  const db = await ensureDbReady(c.env);
  const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM site_config');
  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;
  return c.json({
    announcementEnabled: map.announcement_enabled === '1',
    announcementText: map.announcement_text || '',
    maintenanceEnabled: map.maintenance_enabled === '1',
    maintenanceText: map.maintenance_text || '',
    usingEnvKey: Boolean(c.env.ADMIN_KEY),
  });
});

admin.put('/config', ownerOnly, async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'Bad origin' }, 403);
  const parsed = z
    .object({
      announcementEnabled: z.boolean(),
      announcementText: z.string().max(500),
      maintenanceEnabled: z.boolean(),
      maintenanceText: z.string().max(500),
    })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: 'Invalid payload' }, 400);

  const db = await ensureDbReady(c.env);
  const data = parsed.data;
  await setSiteConfig(db, 'announcement_enabled', data.announcementEnabled ? '1' : '0');
  await setSiteConfig(db, 'announcement_text', data.announcementText.trim());
  await setSiteConfig(db, 'maintenance_enabled', data.maintenanceEnabled ? '1' : '0');
  await setSiteConfig(db, 'maintenance_text', data.maintenanceText.trim());
  await dbAudit(
    db,
    'config.update',
    `announcement=${data.announcementEnabled ? 'on' : 'off'} maintenance=${data.maintenanceEnabled ? 'on' : 'off'}`,
  );
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Owner-added knowledge cards
// ---------------------------------------------------------------------------

admin.get('/content', ownerOnly, async (c) => {
  const db = await ensureDbReady(c.env);
  const rows = await db.all<Record<string, unknown>>(
    `SELECT id, category, title_ar, content_ar, academic_streams, module_number, created_at
     FROM knowledge_base WHERE source = 'owner' ORDER BY created_at DESC`,
  );
  return c.json({
    items: rows.map((row) => ({
      id: row.id as string,
      category: (row.category as string) || 'concept',
      title: (row.title_ar as string) || '',
      content: (row.content_ar as string) || '',
      level: (row.academic_streams as string) || '[]',
      module: Number(row.module_number || 0),
      createdAt: row.created_at as string,
    })),
  });
});

admin.post('/content', ownerOnly, async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'Bad origin' }, 403);
  const parsed = z
    .object({
      title: z.string().trim().min(3).max(160),
      content: z.string().trim().min(10).max(4000),
      category: z.string().trim().max(40).optional(),
      level: z.enum(['TC', '1BAC', '2BAC', 'ALL']).optional(),
      module: z.number().int().min(0).max(20).optional(),
    })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: 'العنوان أو المحتوى غير صالح.' }, 400);

  const db = await ensureDbReady(c.env);
  const id = crypto.randomUUID();
  const level = parsed.data.level && parsed.data.level !== 'ALL' ? [parsed.data.level] : [];
  await db.run(
    `INSERT INTO knowledge_base
       (id, category, title, title_ar, content, content_ar, academic_streams, module_number, tags, source, is_verified)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'owner', 1)`,
    id,
    parsed.data.category || 'concept',
    parsed.data.title,
    parsed.data.title,
    parsed.data.content,
    parsed.data.content,
    JSON.stringify(level),
    parsed.data.module ?? 0,
    JSON.stringify(['owner']),
  );
  await dbAudit(db, 'content.create', parsed.data.title);
  return c.json({ ok: true, id }, 201);
});

admin.delete('/content/:id', ownerOnly, async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'Bad origin' }, 403);
  const db = await ensureDbReady(c.env);
  await db.run(`DELETE FROM knowledge_base WHERE id = ? AND source = 'owner'`, c.req.param('id'));
  await dbAudit(db, 'content.delete', c.req.param('id'));
  return c.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Security: change passcode + audit trail
// ---------------------------------------------------------------------------

admin.post('/passcode', ownerOnly, async (c) => {
  if (!isSameOrigin(c)) return c.json({ error: 'Bad origin' }, 403);
  const parsed = z
    .object({ current: z.string().min(1).max(200), next: z.string().min(12).max(200) })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: 'الرمز الجديد يجب أن يكون 12 حرفاً على الأقل.' }, 400);

  const db = await ensureDbReady(c.env);
  const storedHash = await getOwnerPasscodeHash(db);
  if (!(await verifyOwnerPasscode(parsed.data.current.trim(), c.env, storedHash))) {
    return c.json({ error: 'الرمز الحالي غير صحيح.' }, 401);
  }

  await saveOwnerPasscodeHash(db, await hashPassword(parsed.data.next.trim()));
  await dbAudit(db, 'passcode.change');
  return c.json({ ok: true, usingEnvKey: Boolean(c.env.ADMIN_KEY) });
});

admin.get('/audit', ownerOnly, async (c) => {
  const db = await ensureDbReady(c.env);
  const rows = await db.all<{ action: string; detail: string; created_at: string }>(
    'SELECT action, detail, created_at FROM admin_audit ORDER BY created_at DESC LIMIT 60',
  );
  return c.json({ items: rows });
});

export default admin;
