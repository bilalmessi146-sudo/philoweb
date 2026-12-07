import { createClient, type Client } from '@libsql/client/web';
import type { Env } from './env.js';
import { errorCategories, knowledgeItems } from './seed-data.js';

/**
 * Turso (libSQL) data layer for the Cloudflare deployment.
 *
 * Turso is a hosted SQLite-compatible database: the exact same SQL the
 * Express backend used against node:sqlite runs here over HTTPS, but the
 * data lives in its own free-forever account, independent from Cloudflare.
 */

type SqlValue = string | number | bigint | null;

function normalizeParams(params: unknown[]): SqlValue[] {
  return params.map((value) => {
    if (value === undefined) return null;
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (value instanceof Date) return value.toISOString();
    return value as SqlValue;
  });
}

export class Db {
  constructor(private readonly client: Client) {}

  async run(sql: string, ...params: unknown[]): Promise<{ changes: number; lastID: number }> {
    const result = await this.client.execute({ sql, args: normalizeParams(params) });
    return {
      changes: Number(result.rowsAffected ?? 0),
      lastID: Number(result.lastInsertRowid ?? 0),
    };
  }

  async get<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T | undefined> {
    const result = await this.client.execute({ sql, args: normalizeParams(params) });
    return (result.rows[0] as unknown as T | undefined) ?? undefined;
  }

  async all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): Promise<T[]> {
    const result = await this.client.execute({ sql, args: normalizeParams(params) });
    return result.rows as unknown as T[];
  }

  async exec(sql: string): Promise<void> {
    await this.client.execute(sql);
  }

  async batch(statements: Array<{ sql: string; args?: SqlValue[] }>): Promise<void> {
    await this.client.batch(
      statements.map((s) => ({ sql: s.sql, args: s.args ?? [] })),
      'write',
    );
  }
}

// Same schema as packages/backend/src/db/schema.sql, plus file_data on
// file_uploads: uploaded images/PDFs are kept (base64) in Turso itself
// because Cloudflare's free tier has no card-free object storage we can
// rely on (R2 activation asks for a payment method).
const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    academic_stream TEXT NOT NULL,
    grade_level TEXT DEFAULT '2BAC',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login_at DATETIME,
    is_active BOOLEAN DEFAULT 1,
    preferences TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT,
    assignment_type TEXT NOT NULL,
    assignment_question TEXT NOT NULL,
    original_text TEXT,
    student_answer_text TEXT,
    student_answer_file_path TEXT,
    student_answer_file_type TEXT,
    ocr_extracted_text TEXT,
    academic_stream TEXT NOT NULL,
    grade_level TEXT DEFAULT '2BAC',
    status TEXT DEFAULT 'pending',
    processing_error TEXT,
    grading_rubric TEXT,
    teacher_documents TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME
  )`,
  `CREATE TABLE IF NOT EXISTS corrections (
    id TEXT PRIMARY KEY,
    assignment_id TEXT NOT NULL UNIQUE REFERENCES assignments(id) ON DELETE CASCADE,
    overall_grade REAL NOT NULL,
    understanding_score REAL DEFAULT 0,
    analysis_score REAL DEFAULT 0,
    discussion_score REAL DEFAULT 0,
    synthesis_score REAL DEFAULT 0,
    formal_score REAL DEFAULT 0,
    general_assessment TEXT,
    strengths TEXT,
    weaknesses TEXT,
    missing_elements TEXT,
    improvement_plan TEXT,
    improved_model TEXT,
    sentence_corrections TEXT,
    error_details TEXT,
    score_evidence TEXT,
    ai_model_used TEXT,
    processing_time_ms INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS error_categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    name_ar TEXT NOT NULL,
    description TEXT,
    severity TEXT DEFAULT 'medium'
  )`,
  `CREATE TABLE IF NOT EXISTS assignment_errors (
    id TEXT PRIMARY KEY,
    correction_id TEXT NOT NULL REFERENCES corrections(id) ON DELETE CASCADE,
    error_category_id TEXT NOT NULL REFERENCES error_categories(id),
    original_sentence TEXT NOT NULL,
    corrected_sentence TEXT,
    explanation TEXT NOT NULL,
    explanation_ar TEXT NOT NULL,
    position_start INTEGER,
    position_end INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS knowledge_base (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    subcategory TEXT,
    title TEXT NOT NULL,
    title_ar TEXT NOT NULL,
    content TEXT NOT NULL,
    content_ar TEXT NOT NULL,
    academic_streams TEXT,
    module_number INTEGER,
    tags TEXT,
    source TEXT,
    is_verified BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS student_progress (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    understanding_score REAL,
    analysis_score REAL,
    discussion_score REAL,
    synthesis_score REAL,
    formal_score REAL,
    overall_grade REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS learning_conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id TEXT REFERENCES assignments(id) ON DELETE SET NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    question_ar TEXT,
    answer_ar TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, key)
  )`,
  `CREATE TABLE IF NOT EXISTS file_uploads (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id TEXT REFERENCES assignments(id) ON DELETE SET NULL,
    original_filename TEXT NOT NULL,
    stored_filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    status TEXT DEFAULT 'uploaded',
    ocr_result TEXT,
    file_data TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
  `CREATE INDEX IF NOT EXISTS idx_assignments_user_id ON assignments(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_assignments_status ON assignments(status)`,
  `CREATE INDEX IF NOT EXISTS idx_assignments_created_at ON assignments(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_corrections_assignment_id ON corrections(assignment_id)`,
  `CREATE INDEX IF NOT EXISTS idx_student_progress_user_id ON student_progress(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_student_progress_created_at ON student_progress(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_learning_conversations_user_id ON learning_conversations(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_knowledge_base_category ON knowledge_base(category)`,
  `CREATE INDEX IF NOT EXISTS idx_knowledge_base_module ON knowledge_base(module_number)`,
  `CREATE INDEX IF NOT EXISTS idx_file_uploads_user_id ON file_uploads(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_settings_user_id_key ON settings(user_id, key)`,
  // ---- Owner panel: anonymous visit analytics, messages, config, audit ----
  `CREATE TABLE IF NOT EXISTS site_visits (
    id TEXT PRIMARY KEY,
    visitor_id TEXT NOT NULL,
    user_id TEXT,
    path TEXT,
    referrer TEXT,
    level TEXT,
    stream TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_site_visits_created ON site_visits(created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_site_visits_visitor ON site_visits(visitor_id)`,
  `CREATE TABLE IF NOT EXISTS visitor_profiles (
    visitor_id TEXT PRIMARY KEY,
    user_id TEXT,
    name TEXT,
    level TEXT,
    stream TEXT,
    visits INTEGER DEFAULT 0,
    blocked INTEGER DEFAULT 0,
    first_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_visitor_profiles_last_seen ON visitor_profiles(last_seen)`,
  `CREATE INDEX IF NOT EXISTS idx_visitor_profiles_user ON visitor_profiles(user_id)`,
  `CREATE TABLE IF NOT EXISTS site_messages (
    id TEXT PRIMARY KEY,
    visitor_id TEXT,
    name TEXT,
    level TEXT,
    body TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_site_messages_created ON site_messages(created_at)`,
  `CREATE TABLE IF NOT EXISTS site_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS admin_audit (
    id TEXT PRIMARY KEY,
    action TEXT NOT NULL,
    detail TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit(created_at)`,
  `CREATE TABLE IF NOT EXISTS admin_attempts (
    id TEXT PRIMARY KEY,
    ip_hash TEXT,
    success INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS idx_admin_attempts_ip ON admin_attempts(ip_hash, created_at)`,
];

let cachedClient: { key: string; db: Db; ready: Promise<void> } | null = null;

async function bootstrap(client: Client): Promise<void> {
  await client.batch(
    SCHEMA_STATEMENTS.map((sql) => ({ sql, args: [] })),
    'write',
  );

  const db = new Db(client);

  const categoryCount = await db.get<{ count: number | bigint }>(
    'SELECT COUNT(*) AS count FROM error_categories',
  );
  if (!categoryCount || Number(categoryCount.count) === 0) {
    await db.batch(
      errorCategories.map((cat) => ({
        sql: 'INSERT OR IGNORE INTO error_categories (id, name, name_ar, description, severity) VALUES (?, ?, ?, ?, ?)',
        args: [cat.id, cat.name, cat.name_ar, cat.description, cat.severity],
      })),
    );
  }

  const knowledgeCount = await db.get<{ count: number | bigint }>(
    'SELECT COUNT(*) AS count FROM knowledge_base',
  );
  if (!knowledgeCount || Number(knowledgeCount.count) === 0) {
    await db.batch(
      knowledgeItems.map((item) => ({
        sql: `INSERT OR IGNORE INTO knowledge_base
          (id, category, subcategory, title, title_ar, content, content_ar, academic_streams, module_number, tags, source, is_verified)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          item.id,
          item.category,
          item.subcategory,
          item.title,
          item.title_ar,
          item.content,
          item.content_ar,
          item.academic_streams,
          item.module_number,
          item.tags,
          item.source,
          item.is_verified,
        ],
      })),
    );
  }
}

export function getDb(env: Env): Db {
  const key = `${env.TURSO_DATABASE_URL ?? ''}`;
  if (!cachedClient || cachedClient.key !== key) {
    if (!env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) {
      throw new Error(
        'Turso is not configured: set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Cloudflare environment variables.',
      );
    }
    const client = createClient({
      url: env.TURSO_DATABASE_URL,
      authToken: env.TURSO_AUTH_TOKEN,
    });
    cachedClient = { key, db: new Db(client), ready: bootstrap(client) };
    // Avoid an unhandled rejection if the first request never awaits it.
    cachedClient.ready.catch(() => {});
  }
  return cachedClient.db;
}

/** Await schema bootstrap (idempotent) before serving API traffic. */
export async function ensureDbReady(env: Env): Promise<Db> {
  const db = getDb(env);
  if (cachedClient) {
    await cachedClient.ready;
  }
  return db;
}
