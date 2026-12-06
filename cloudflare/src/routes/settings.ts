import { Hono } from 'hono';
import { z } from 'zod';
import { authMiddleware, type AuthEnv } from '../auth.js';
import { ensureDbReady } from '../db.js';

const settings = new Hono<AuthEnv>();

// Get user settings
settings.get('/', authMiddleware, async (c) => {
  const db = await ensureDbReady(c.env);
  const user = c.get('user');
  const rows = await db.all<{ key: string; value: string }>(
    'SELECT key, value FROM settings WHERE user_id = ?',
    user.id,
  );

  const parsedSettings: Record<string, unknown> = {};
  for (const setting of rows) {
    try {
      parsedSettings[setting.key] = JSON.parse(setting.value);
    } catch {
      parsedSettings[setting.key] = setting.value;
    }
  }

  const defaults = {
    theme: 'dark',
    language: 'ar',
    notifications: true,
    gradingRubric: {
      understanding: 4,
      analysis: 5,
      discussion: 5,
      synthesis: 3,
      formal: 3,
    },
    preferredAIModel: 'gpt-4',
    autoSave: true,
  };

  return c.json({ settings: { ...defaults, ...parsedSettings } });
});

// Update a setting
settings.patch('/:key', authMiddleware, async (c) => {
  try {
    const schema = z.object({
      value: z.any(),
    });

    const data = schema.parse(await c.req.json());
    const key = c.req.param('key');

    const allowedKeys = [
      'theme', 'language', 'notifications',
      'gradingRubric', 'preferredAIModel', 'autoSave',
    ];

    if (!allowedKeys.includes(key)) {
      return c.json({ error: 'Invalid setting key' }, 400);
    }

    if (key === 'gradingRubric') {
      const rubricSchema = z.object({
        understanding: z.number().min(0).max(4),
        analysis: z.number().min(0).max(5),
        discussion: z.number().min(0).max(5),
        synthesis: z.number().min(0).max(3),
        formal: z.number().min(0).max(3),
      });
      rubricSchema.parse(data.value);

      const total = Object.values(data.value as Record<string, unknown>).reduce(
        (sum: number, points: unknown) => sum + (typeof points === 'number' ? points : 0),
        0,
      );
      if (total > 20) {
        return c.json({ error: 'Total rubric points cannot exceed 20' }, 400);
      }
    }

    const value = JSON.stringify(data.value);
    const db = await ensureDbReady(c.env);
    const user = c.get('user');

    await db.run(
      `INSERT INTO settings (id, user_id, key, value, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id, key) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP`,
      crypto.randomUUID(),
      user.id,
      key,
      value,
      value,
    );

    return c.json({ message: 'Setting updated successfully', key, value: data.value });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// Get global settings (for admin or default values)
settings.get('/global/defaults', authMiddleware, async (c) => {
  const db = await ensureDbReady(c.env);
  const rows = await db.all<{ key: string; value: string }>(
    'SELECT key, value FROM settings WHERE user_id IS NULL',
  );

  const parsed: Record<string, unknown> = {};
  for (const setting of rows) {
    try {
      parsed[setting.key] = JSON.parse(setting.value);
    } catch {
      parsed[setting.key] = setting.value;
    }
  }

  return c.json({ settings: parsed });
});

export default settings;
