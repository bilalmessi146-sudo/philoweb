import type { Db } from './db.js';

/** Keys stored in the `site_config` table (shared, not per-user). */
export const SITE_CONFIG_KEYS = [
  'announcement_enabled',
  'announcement_text',
  'maintenance_enabled',
  'maintenance_text',
] as const;

export interface SiteStatus {
  announcement: { enabled: boolean; text: string };
  maintenance: { enabled: boolean; text: string };
}

function isOn(value: string | null | undefined): boolean {
  return value === '1' || value === 'true';
}

export async function readSiteConfig(db: Db): Promise<Record<string, string>> {
  const rows = await db.all<{ key: string; value: string }>(
    `SELECT key, value FROM site_config WHERE key IN ('announcement_enabled','announcement_text','maintenance_enabled','maintenance_text')`,
  );
  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;
  return map;
}

export async function getSiteStatus(db: Db): Promise<SiteStatus> {
  const config = await readSiteConfig(db);
  return {
    announcement: {
      enabled: isOn(config.announcement_enabled),
      text: (config.announcement_text || '').slice(0, 500),
    },
    maintenance: {
      enabled: isOn(config.maintenance_enabled),
      text: (config.maintenance_text || 'التصحيح متوقف مؤقتاً، نعود قريباً إن شاء الله.').slice(0, 500),
    },
  };
}

export async function setSiteConfig(db: Db, key: string, value: string): Promise<void> {
  await db.run(
    `INSERT INTO site_config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`,
    key,
    value,
  );
}

export async function getOwnerPasscodeHash(db: Db): Promise<string | null> {
  const row = await db.get<{ value: string }>(`SELECT value FROM site_config WHERE key = 'owner_passcode_hash'`);
  return row?.value ?? null;
}

export async function saveOwnerPasscodeHash(db: Db, hash: string): Promise<void> {
  await setSiteConfig(db, 'owner_passcode_hash', hash);
}

/** Returns a block reason when this user/visitor may not create content. */
export async function submissionGuard(
  db: Db,
  userId: string,
): Promise<{ status: 403 | 503; message: string } | null> {
  const config = await readSiteConfig(db);
  if (isOn(config.maintenance_enabled)) {
    return {
      status: 503,
      message:
        (config.maintenance_text || 'التصحيح متوقف مؤقتاً، نعود قريباً إن شاء الله.').slice(0, 300) ||
        'التصحيح متوقف مؤقتاً.',
    };
  }
  const blocked = await db.get<{ blocked: number | bigint }>(
    'SELECT blocked FROM visitor_profiles WHERE user_id = ? ORDER BY last_seen DESC LIMIT 1',
    userId,
  );
  if (blocked && Number(blocked.blocked) === 1) {
    return { status: 403, message: 'تم حظر دخولك إلى هذا الموقع نهائياً من طرف الإدارة.' };
  }
  return null;
}
