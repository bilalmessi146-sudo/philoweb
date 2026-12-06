import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { join } from 'path';
import { existsSync, mkdirSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Database file path (DATA_DIR lets containers/Docker volumes own the location)
const DB_DIR = process.env.DATA_DIR || join(__dirname, '..', '..', 'data');
const DB_PATH = join(DB_DIR, 'philo-corrector.db');

// Ensure data directory exists
if (!existsSync(DB_DIR)) {
  mkdirSync(DB_DIR, { recursive: true });
}

// node:sqlite only accepts null / number / bigint / string / Uint8Array.
// Normalize the few JS values our routes pass around.
type SqlValue = string | number | bigint | null | Uint8Array;

function normalizeParams(params: unknown[]): SqlValue[] {
  return params.map((value) => {
    if (value === undefined) return null;
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (value instanceof Date) return value.toISOString();
    return value as SqlValue;
  });
}

export class Statement {
  constructor(private readonly raw: StatementSync) {}

  async run(...params: unknown[]): Promise<{ changes: number; lastID: number }> {
    const result = this.raw.run(...normalizeParams(params));
    return {
      changes: Number(result.changes),
      lastID: Number(result.lastInsertRowid),
    };
  }

  async get<T = any>(...params: unknown[]): Promise<T | undefined> {
    return this.raw.get(...normalizeParams(params)) as T | undefined;
  }

  async all<T = any>(...params: unknown[]): Promise<T[]> {
    return this.raw.all(...normalizeParams(params)) as T[];
  }
}

/**
 * Thin async wrapper around Node's built-in SQLite driver.
 *
 * It mirrors the subset of `sqlite`/`sqlite3` we used before, so the routes did
 * not change â€” but it needs no native compilation, which means it runs on
 * FreeBSD shared hosting (serv00), Alpine Docker images and Windows alike.
 */
export class Database {
  private readonly raw: DatabaseSync;

  constructor(filename: string) {
    this.raw = new DatabaseSync(filename);
    // Enable foreign keys
    this.raw.exec('PRAGMA foreign_keys = ON;');
    // Enable WAL mode for better concurrency
    this.raw.exec('PRAGMA journal_mode = WAL;');
  }

  async exec(sql: string): Promise<void> {
    this.raw.exec(sql);
  }

  /**
   * Run every statement in a .sql schema file (CREATE TABLE/INDEX IF NOT
   * EXISTS, comments included). DatabaseSync.exec() accepts multiple
   * statements at once, so no manual splitting is needed.
   */
  async initializeFromSchema(schemaPath: string): Promise<void> {
    const schema = readFileSync(schemaPath, 'utf-8');
    this.raw.exec(schema);
  }

  async run(sql: string, ...params: unknown[]): Promise<{ changes: number; lastID: number }> {
    const result = this.raw.prepare(sql).run(...normalizeParams(params));
    return {
      changes: Number(result.changes),
      lastID: Number(result.lastInsertRowid),
    };
  }

  async get<T = any>(sql: string, ...params: unknown[]): Promise<T | undefined> {
    return this.raw.prepare(sql).get(...normalizeParams(params)) as T | undefined;
  }

  async all<T = any>(sql: string, ...params: unknown[]): Promise<T[]> {
    return this.raw.prepare(sql).all(...normalizeParams(params)) as T[];
  }

  async prepare(sql: string): Promise<Statement> {
    return new Statement(this.raw.prepare(sql));
  }

  async close(): Promise<void> {
    this.raw.close();
  }
}

// Initialize database connection
let db: Database | null = null;

export async function getDatabase(): Promise<Database> {
  if (db) return db;

  db = new Database(DB_PATH);

  console.log(`Database connected at: ${DB_PATH}`);
  return db;
}

export async function initializeDatabase(): Promise<void> {
  const database = await getDatabase();
  await database.initializeFromSchema(join(__dirname, 'schema.sql'));
  
  // Post-initialization ALTERs (idempotent â€“ no-ops if column already exists)
  try {
    const correctionColumns = await database.all('PRAGMA table_info(corrections)') as Array<{ name: string }>;
    if (!correctionColumns.some((column) => column.name === 'score_evidence')) {
      await database.exec('ALTER TABLE corrections ADD COLUMN score_evidence TEXT');
    }
  } catch {}
  try {
    const assignmentColumns = await database.all('PRAGMA table_info(assignments)') as Array<{ name: string }>;
    if (!assignmentColumns.some((column) => column.name === 'processing_error')) {
      await database.exec('ALTER TABLE assignments ADD COLUMN processing_error TEXT');
    }
    if (!assignmentColumns.some((column) => column.name === 'grade_level')) {
      await database.exec("ALTER TABLE assignments ADD COLUMN grade_level TEXT DEFAULT '2BAC'");
    }
  } catch {}

  console.log('Database schema initialized');
}

// Seed initial data
export async function seedDatabase(): Promise<void> {
  const database = await getDatabase();
  
  // Insert error categories
  const errorCategories = [
    { id: 'philosophical', name: 'Philosophical Error', name_ar: 'Ø®Ø·Ø£ ÙÙ„Ø³ÙÙŠ', description: 'Misunderstanding a concept or philosophical position', severity: 'high' },
    { id: 'methodological', name: 'Methodological Error', name_ar: 'Ø®Ø·Ø£ Ù…Ù†Ù‡Ø¬ÙŠ', description: 'Incorrect structure or missing steps', severity: 'high' },
    { id: 'argumentative', name: 'Argumentative Error', name_ar: 'Ø®Ø·Ø£ Ø­Ø¬Ø§Ø¬ÙŠ', description: 'Weak reasoning, contradictions, unsupported claims', severity: 'high' },
    { id: 'conceptual', name: 'Conceptual Error', name_ar: 'Ø®Ø·Ø£ ØªØµÙˆØ±ÙŠ', description: 'Incorrect definitions or relationships', severity: 'medium' },
    { id: 'historical', name: 'Historical Error', name_ar: 'Ø®Ø·Ø£ ØªØ§Ø±ÙŠØ®ÙŠ', description: 'Attributing an idea to the wrong philosopher', severity: 'medium' },
    { id: 'linguistic', name: 'Linguistic Error', name_ar: 'Ø®Ø·Ø£ Ù„ØºÙˆÙŠ', description: 'Grammar, spelling, and unclear sentences', severity: 'low' },
    { id: 'relevance', name: 'Relevance Error', name_ar: 'Ø®Ø·Ø£ ÙÙŠ Ø§Ù„Ù…Ù„Ø§Ø¡Ù…Ø©', description: 'Writing information unrelated to the question', severity: 'high' },
  ];

  const insertErrorCategory = await database.prepare(`
    INSERT OR IGNORE INTO error_categories (id, name, name_ar, description, severity)
    VALUES (?, ?, ?, ?, ?)
  `);

  await database.exec('BEGIN TRANSACTION;');
  try {
    for (const cat of errorCategories) {
      await insertErrorCategory.run(cat.id, cat.name, cat.name_ar, cat.description, cat.severity);
    }
    await database.exec('COMMIT;');
    console.log('Error categories seeded');
  } catch (error) {
    await database.exec('ROLLBACK;');
    throw error;
  }

  // Seed knowledge base with Moroccan philosophy curriculum
  await seedKnowledgeBase(database);
}

async function seedKnowledgeBase(database: Database): Promise<void> {
  const knowledgeItems = [
    // Curriculum structure
    {
      id: 'curriculum-overview',
      category: 'curriculum',
      subcategory: 'overview',
      title: 'Moroccan 2BAC Philosophy Curriculum Overview',
      title_ar: 'Ù†Ø¸Ø±Ø© Ø¹Ø§Ù…Ø© Ø¹Ù„Ù‰ Ù…Ù†Ù‡Ø¬ Ø§Ù„ÙÙ„Ø³ÙØ© Ù„Ù„Ø³Ù†Ø© Ø§Ù„Ø«Ø§Ù†ÙŠØ© Ø¨Ø§ÙƒØ§Ù„ÙˆØ±ÙŠØ§',
      content: 'The Moroccan 2BAC philosophy curriculum consists of four modules covering major philosophical themes. Students are examined on three formats: philosophical text analysis, quotation analysis, and open philosophical questions.',
      content_ar: 'ÙŠØªÙƒÙˆÙ† Ù…Ù†Ù‡Ø¬ Ø§Ù„ÙÙ„Ø³ÙØ© Ù„Ù„Ø³Ù†Ø© Ø§Ù„Ø«Ø§Ù†ÙŠØ© Ø¨Ø§ÙƒØ§Ù„ÙˆØ±ÙŠØ§ ÙÙŠ Ø§Ù„Ù…ØºØ±Ø¨ Ù…Ù† Ø£Ø±Ø¨Ø¹Ø© ÙˆØ­Ø¯Ø§Øª ØªØºØ·ÙŠ Ù…ÙˆØ§Ø¶ÙŠØ¹ ÙÙ„Ø³ÙÙŠØ© ÙƒØ¨Ø±Ù‰. ÙŠØªÙ… Ø§Ù…ØªØ­Ø§Ù† Ø§Ù„Ø·Ù„Ø§Ø¨ Ø¹Ù„Ù‰ Ø«Ù„Ø§Ø«Ø© Ø£Ø´ÙƒØ§Ù„: ØªØ­Ù„ÙŠÙ„ Ù†Øµ ÙÙ„Ø³ÙÙŠØŒ ØªØ­Ù„ÙŠÙ„ Ø§Ù‚ØªØ¨Ø§Ø³ØŒ ÙˆØ³Ø¤Ø§Ù„ ÙÙ„Ø³ÙÙŠ Ù…ÙØªÙˆØ­.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: null,
      tags: JSON.stringify(['curriculum', 'overview', '2BAC']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    // Modules
    {
      id: 'module-1',
      category: 'curriculum',
      subcategory: 'module',
      title: 'Module 1: The Human Condition',
      title_ar: 'Ø§Ù„ÙˆØ­Ø¯Ø© Ø§Ù„Ø£ÙˆÙ„Ù‰: Ø§Ù„ÙˆØ¶Ø¹ Ø§Ù„Ø¨Ø´Ø±ÙŠ',
      content: 'Covers concepts of human nature, freedom, consciousness, subjectivity, intersubjectivity, and the human condition. Key philosophers: Descartes, Kant, Sartre, Heidegger, Merleau-Ponty.',
      content_ar: 'ØªØºØ·ÙŠ Ù…ÙØ§Ù‡ÙŠÙ… Ø§Ù„Ø·Ø¨ÙŠØ¹Ø© Ø§Ù„Ø¨Ø´Ø±ÙŠØ©ØŒ Ø§Ù„Ø­Ø±ÙŠØ©ØŒ Ø§Ù„ÙˆØ¹ÙŠØŒ Ø§Ù„Ø°Ø§ØªØŒ Ù…Ø§Ø¨ÙŠÙ† Ø§Ù„Ø°Ø§ØªÙŠØ©ØŒ ÙˆØ§Ù„ÙˆØ¶Ø¹ Ø§Ù„Ø¨Ø´Ø±ÙŠ. ÙÙ„Ø§Ø³ÙØ© Ø±Ø¦ÙŠØ³ÙŠÙˆÙ†: Ø¯ÙŠÙƒØ§Ø±ØªØŒ ÙƒØ§Ù†ØªØŒ Ø³Ø§Ø±ØªØ±ØŒ Ù‡Ø§ÙŠØ¯ØºØ±ØŒ Ù…ÙŠØ±Ù„Ùˆ Ø¨ÙˆÙ†ØªÙŠ.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: 1,
      tags: JSON.stringify(['module1', 'human-condition', 'freedom', 'consciousness']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    {
      id: 'module-2',
      category: 'curriculum',
      subcategory: 'module',
      title: 'Module 2: Knowledge and Truth',
      title_ar: 'Ø§Ù„ÙˆØ­Ø¯Ø© Ø§Ù„Ø«Ø§Ù†ÙŠØ©: Ø§Ù„Ù…Ø¹Ø±ÙØ© ÙˆØ§Ù„Ø­Ù‚ÙŠÙ‚Ø©',
      content: 'Covers concepts of knowledge, truth, science, reason, experience, demonstration, and scientific method. Key philosophers: Plato, Aristotle, Descartes, Hume, Kant, Popper, Kuhn.',
      content_ar: 'ØªØºØ·ÙŠ Ù…ÙØ§Ù‡ÙŠÙ… Ø§Ù„Ù…Ø¹Ø±ÙØ©ØŒ Ø§Ù„Ø­Ù‚ÙŠÙ‚Ø©ØŒ Ø§Ù„Ø¹Ù„Ù…ØŒ Ø§Ù„Ø¹Ù‚Ù„ØŒ Ø§Ù„ØªØ¬Ø±Ø¨Ø©ØŒ Ø§Ù„Ø¨Ø±Ù‡Ù†Ø©ØŒ ÙˆØ§Ù„Ù…Ù†Ù‡Ø¬ Ø§Ù„Ø¹Ù„Ù…ÙŠ. ÙÙ„Ø§Ø³ÙØ© Ø±Ø¦ÙŠØ³ÙŠÙˆÙ†: Ø£ÙÙ„Ø§Ø·ÙˆÙ†ØŒ Ø£Ø±Ø³Ø·ÙˆØŒ Ø¯ÙŠÙƒØ§Ø±ØªØŒ Ù‡ÙŠÙˆÙ…ØŒ ÙƒØ§Ù†ØªØŒ Ø¨ÙˆØ¨Ø±ØŒ ÙƒÙˆÙ†.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: 2,
      tags: JSON.stringify(['module2', 'knowledge', 'truth', 'science', 'epistemology']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    {
      id: 'module-3',
      category: 'curriculum',
      subcategory: 'module',
      title: 'Module 3: Politics and Society',
      title_ar: 'Ø§Ù„ÙˆØ­Ø¯Ø© Ø§Ù„Ø«Ø§Ù„Ø«Ø©: Ø§Ù„Ø³ÙŠØ§Ø³Ø© ÙˆØ§Ù„Ù…Ø¬ØªÙ…Ø¹',
      content: 'Covers concepts of justice, law, state, democracy, power, legitimacy, social contract, rights, and citizenship. Key philosophers: Plato, Aristotle, Hobbes, Locke, Rousseau, Marx, Rawls, Arendt.',
      content_ar: 'ØªØºØ·ÙŠ Ù…ÙØ§Ù‡ÙŠÙ… Ø§Ù„Ø¹Ø¯Ø§Ù„Ø©ØŒ Ø§Ù„Ù‚Ø§Ù†ÙˆÙ†ØŒ Ø§Ù„Ø¯ÙˆÙ„Ø©ØŒ Ø§Ù„Ø¯ÙŠÙ…Ù‚Ø±Ø§Ø·ÙŠØ©ØŒ Ø§Ù„Ø³Ù„Ø·Ø©ØŒ Ø§Ù„Ø´Ø±Ø¹ÙŠØ©ØŒ Ø§Ù„Ø¹Ù‚Ø¯ Ø§Ù„Ø§Ø¬ØªÙ…Ø§Ø¹ÙŠØŒ Ø§Ù„Ø­Ù‚ÙˆÙ‚ØŒ ÙˆØ§Ù„Ù…ÙˆØ§Ø·Ù†Ø©. ÙÙ„Ø§Ø³ÙØ© Ø±Ø¦ÙŠØ³ÙŠÙˆÙ†: Ø£ÙÙ„Ø§Ø·ÙˆÙ†ØŒ Ø£Ø±Ø³Ø·ÙˆØŒ Ù‡ÙˆØ¨Ø²ØŒ Ù„ÙˆÙƒØŒ Ø±ÙˆØ³ÙˆØŒ Ù…Ø§Ø±ÙƒØ³ØŒ Ø±ÙˆÙ„Ø²ØŒ Ø£Ø±Ù†Ø¯Øª.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: 3,
      tags: JSON.stringify(['module3', 'politics', 'society', 'justice', 'democracy']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    {
      id: 'module-4',
      category: 'curriculum',
      subcategory: 'module',
      title: 'Module 4: Ethics and Aesthetics',
      title_ar: 'Ø§Ù„ÙˆØ­Ø¯Ø© Ø§Ù„Ø±Ø§Ø¨Ø¹Ø©: Ø§Ù„Ø£Ø®Ù„Ø§Ù‚ ÙˆØ§Ù„Ø¬Ù…Ø§Ù„ÙŠØ§Øª',
      content: 'Covers concepts of moral duty, happiness, virtue, values, aesthetic judgment, taste, beauty, art, and the sublime. Key philosophers: Aristotle, Kant, Mill, Nietzsche, Hegel, Heidegger, Adorno.',
      content_ar: 'ØªØºØ·ÙŠ Ù…ÙØ§Ù‡ÙŠÙ… Ø§Ù„ÙˆØ§Ø¬Ø¨ Ø§Ù„Ø£Ø®Ù„Ø§Ù‚ÙŠØŒ Ø§Ù„Ø³Ø¹Ø§Ø¯Ø©ØŒ Ø§Ù„ÙØ¶ÙŠÙ„Ø©ØŒ Ø§Ù„Ù‚ÙŠÙ…ØŒ Ø§Ù„Ø­ÙƒÙ… Ø§Ù„Ø¬Ù…Ø§Ù„ÙŠØŒ Ø§Ù„Ø°ÙˆÙ‚ØŒ Ø§Ù„Ø¬Ù…Ø§Ù„ØŒ Ø§Ù„ÙÙ†ØŒ ÙˆØ§Ù„Ø³Ø§Ù…ÙŠ. ÙÙ„Ø§Ø³ÙØ© Ø±Ø¦ÙŠØ³ÙŠÙˆÙ†: Ø£Ø±Ø³Ø·ÙˆØŒ ÙƒØ§Ù†ØªØŒ Ù…ÙŠÙ„ØŒ Ù†ÙŠØªØ´Ù‡ØŒ Ù‡ÙŠØºÙ„ØŒ Ù‡Ø§ÙŠØ¯ØºØ±ØŒ Ø£Ø¯ÙˆØ±Ù†Ùˆ.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: 4,
      tags: JSON.stringify(['module4', 'ethics', 'aesthetics', 'morality', 'beauty']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    // Competencies
    {
      id: 'competency-understanding',
      category: 'methodology',
      subcategory: 'competency',
      title: 'Understanding (Ø§Ù„ÙÙ‡Ù…)',
      title_ar: 'Ø§Ù„ÙƒÙØ§ÙŠØ©: Ø§Ù„ÙÙ‡Ù…',
      content: 'Identify the subject, philosophical concept and field, formulate a genuine philosophical problem, identify the central tension/contradiction/paradox, and ask relevant introductory questions.',
      content_ar: 'ØªØ­Ø¯ÙŠØ¯ Ø§Ù„Ù…ÙˆØ¶ÙˆØ¹ØŒ Ø§Ù„Ù…ÙÙ‡ÙˆÙ… Ø§Ù„ÙÙ„Ø³ÙÙŠ ÙˆÙ…Ø¬Ø§Ù„Ù‡ØŒ ØµÙŠØ§ØºØ© Ø¥Ø´ÙƒØ§Ù„ÙŠØ© ÙÙ„Ø³ÙÙŠØ© Ø­Ù‚ÙŠÙ‚ÙŠØ©ØŒ ØªØ­Ø¯ÙŠØ¯ Ø§Ù„ØªÙˆØªØ±/Ø§Ù„ØªÙ†Ø§Ù‚Ø¶/Ø§Ù„Ù…ÙØ§Ø±Ù‚Ø© Ø§Ù„Ù…Ø­ÙˆØ±ÙŠØ©ØŒ ÙˆØ·Ø±Ø­ Ø£Ø³Ø¦Ù„Ø© ØªÙ…Ù‡ÙŠØ¯ÙŠØ© Ù…Ù„Ø§Ø¦Ù…Ø©.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: null,
      tags: JSON.stringify(['competency', 'understanding', 'assessment']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    {
      id: 'competency-analysis',
      category: 'methodology',
      subcategory: 'competency',
      title: 'Analysis (Ø§Ù„ØªØ­Ù„ÙŠÙ„)',
      title_ar: 'Ø§Ù„ÙƒÙØ§ÙŠØ©: Ø§Ù„ØªØ­Ù„ÙŠÙ„',
      content: 'Identify the thesis, explain it (not just repeat), define philosophical concepts accurately, explain relationships between concepts, analyze argumentation, use relevant examples, follow logical progression.',
      content_ar: 'ØªØ­Ø¯ÙŠØ¯ Ø§Ù„Ø£Ø·Ø±ÙˆØ­Ø©ØŒ Ø´Ø±Ø­Ù‡Ø§ (ÙˆÙ„ÙŠØ³ ØªÙƒØ±Ø§Ø±Ù‡Ø§ ÙÙ‚Ø·)ØŒ ØªØ¹Ø±ÙŠÙ Ø§Ù„Ù…ÙØ§Ù‡ÙŠÙ… Ø§Ù„ÙÙ„Ø³ÙÙŠØ© Ø¨Ø¯Ù‚Ø©ØŒ Ø´Ø±Ø­ Ø§Ù„Ø¹Ù„Ø§Ù‚Ø§Øª Ø¨ÙŠÙ† Ø§Ù„Ù…ÙØ§Ù‡ÙŠÙ…ØŒ ØªØ­Ù„ÙŠÙ„ Ø§Ù„Ø­Ø¬Ø§Ø¬ØŒ Ø§Ø³ØªØ®Ø¯Ø§Ù… Ø£Ù…Ø«Ù„Ø© Ù…Ù„Ø§Ø¦Ù…Ø©ØŒ Ø§ØªØ¨Ø§Ø¹ ØªØ³Ù„Ø³Ù„ Ù…Ù†Ø·Ù‚ÙŠ.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: null,
      tags: JSON.stringify(['competency', 'analysis', 'assessment']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    {
      id: 'competency-discussion',
      category: 'methodology',
      subcategory: 'competency',
      title: 'Discussion (Ø§Ù„Ù…Ù†Ø§Ù‚Ø´Ø©)',
      title_ar: 'Ø§Ù„ÙƒÙØ§ÙŠØ©: Ø§Ù„Ù…Ù†Ø§Ù‚Ø´Ø©',
      content: 'Critically examine the thesis, identify strengths and limitations, reference other relevant philosophical positions, explain contrasting positions accurately, genuinely compare positions, add philosophical value beyond analysis.',
      content_ar: 'Ù†Ù‚Ø¯ Ø§Ù„Ø£Ø·Ø±ÙˆØ­Ø©ØŒ ØªØ­Ø¯ÙŠØ¯ Ù†Ù‚Ø§Ø· Ø§Ù„Ù‚ÙˆØ© ÙˆØ§Ù„Ø¶Ø¹ÙØŒ Ø§Ù„Ø§Ø³ØªØ¹Ø§Ù†Ø© Ø¨Ù…ÙˆØ§Ù‚Ù ÙÙ„Ø³ÙÙŠØ© Ø£Ø®Ø±Ù‰ Ù…Ù„Ø§Ø¦Ù…Ø©ØŒ Ø´Ø±Ø­ Ø§Ù„Ù…ÙˆØ§Ù‚Ù Ø§Ù„Ù…ØªØ¹Ø§Ø±Ø¶Ø© Ø¨Ø¯Ù‚Ø©ØŒ Ù…Ù‚Ø§Ø±Ù†Ø© Ø§Ù„Ù…ÙˆØ§Ù‚Ù Ø¨ØµØ¯Ù‚ØŒ Ø¥Ø¶Ø§ÙØ© Ù‚ÙŠÙ…Ø© ÙÙ„Ø³ÙÙŠØ© ØªØªØ¬Ø§ÙˆØ² Ø§Ù„ØªØ­Ù„ÙŠÙ„.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: null,
      tags: JSON.stringify(['competency', 'discussion', 'assessment']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    {
      id: 'competency-synthesis',
      category: 'methodology',
      subcategory: 'competency',
      title: 'Synthesis (Ø§Ù„ØªØ±ÙƒÙŠØ¨)',
      title_ar: 'Ø§Ù„ÙƒÙØ§ÙŠØ©: Ø§Ù„ØªØ±ÙƒÙŠØ¨',
      content: 'Answer the initial philosophical problem, synthesize different positions, justify personal position, produce coherent and philosophically meaningful conclusion.',
      content_ar: 'Ø§Ù„Ø¥Ø¬Ø§Ø¨Ø© Ø¹Ù„Ù‰ Ø§Ù„Ø¥Ø´ÙƒØ§Ù„ÙŠØ© Ø§Ù„ÙÙ„Ø³ÙÙŠØ© Ø§Ù„Ø£ÙˆÙ„ÙŠØ©ØŒ ØªØ±ÙƒÙŠØ¨ Ø§Ù„Ù…ÙˆØ§Ù‚Ù Ø§Ù„Ù…Ø®ØªÙ„ÙØ©ØŒ ØªØ¨Ø±ÙŠØ± Ø§Ù„Ù…ÙˆÙ‚Ù Ø§Ù„Ø´Ø®ØµÙŠØŒ ØªÙ‚Ø¯ÙŠÙ… Ø®Ù„Ø§ØµØ© Ù…ØªÙ…Ø§Ø³ÙƒØ© ÙˆØ°Ø§Øª Ù…ØºØ²Ù‰ ÙÙ„Ø³ÙÙŠ.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: null,
      tags: JSON.stringify(['competency', 'synthesis', 'assessment']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    // Assignment formats
    {
      id: 'format-philosophical-text',
      category: 'methodology',
      subcategory: 'format',
      title: 'Philosophical Text Analysis (ØªØ­Ù„ÙŠÙ„ Ø§Ù„Ù†Øµ Ø§Ù„ÙÙ„Ø³ÙÙŠ)',
      title_ar: 'Ø´ÙƒÙ„ Ø§Ù„Ø§Ù…ØªØ­Ø§Ù†: ØªØ­Ù„ÙŠÙ„ Ø§Ù„Ù†Øµ Ø§Ù„ÙÙ„Ø³ÙÙŠ',
      content: 'Student receives a philosophical text with instructions. Must: identify author\'s thesis, identify main concepts, explain relationships, identify actual argumentative techniques used, explain function of each technique, discuss thesis using relevant positions, produce coherent synthesis.',
      content_ar: 'ÙŠØªÙ„Ù‚Ù‰ Ø§Ù„Ø·Ø§Ù„Ø¨ Ù†ØµØ§Ù‹ ÙÙ„Ø³ÙÙŠØ§Ù‹ Ù…Ø¹ ØªØ¹Ù„ÙŠÙ…Ø§Øª. ÙŠØ¬Ø¨ Ø¹Ù„ÙŠÙ‡: ØªØ­Ø¯ÙŠØ¯ Ø£Ø·Ø±ÙˆØ­Ø© Ø§Ù„ÙƒØ§ØªØ¨ØŒ ØªØ­Ø¯ÙŠØ¯ Ø§Ù„Ù…ÙØ§Ù‡ÙŠÙ… Ø§Ù„Ø±Ø¦ÙŠØ³ÙŠØ©ØŒ Ø´Ø±Ø­ Ø§Ù„Ø¹Ù„Ø§Ù‚Ø§ØªØŒ ØªØ­Ø¯ÙŠØ¯ Ø§Ù„ØªÙ‚Ù†ÙŠØ§Øª Ø§Ù„Ø­Ø¬Ø§Ø¬ÙŠØ© Ø§Ù„Ù…Ø³ØªØ¹Ù…Ù„Ø© ÙØ¹Ù„ÙŠØ§Ù‹ØŒ Ø´Ø±Ø­ ÙˆØ¸ÙŠÙØ© ÙƒÙ„ ØªÙ‚Ù†ÙŠØ©ØŒ Ù…Ù†Ø§Ù‚Ø´Ø© Ø§Ù„Ø£Ø·Ø±ÙˆØ­Ø© Ø¨Ù…ÙˆØ§Ù‚Ù Ù…Ù„Ø§Ø¦Ù…Ø©ØŒ ØªÙ‚Ø¯ÙŠÙ… ØªØ±ÙƒÙŠØ¨ Ù…ØªÙ…Ø§Ø³Ùƒ.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: null,
      tags: JSON.stringify(['format', 'philosophical-text', 'methodology']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    {
      id: 'format-quotation',
      category: 'methodology',
      subcategory: 'format',
      title: 'Philosophical Quotation Analysis (ØªØ­Ù„ÙŠÙ„ Ø§Ù„Ø§Ù‚ØªØ¨Ø§Ø³ Ø§Ù„ÙÙ„Ø³ÙÙŠ)',
      title_ar: 'Ø´ÙƒÙ„ Ø§Ù„Ø§Ù…ØªØ­Ø§Ù†: ØªØ­Ù„ÙŠÙ„ Ø§Ù„Ø§Ù‚ØªØ¨Ø§Ø³ Ø§Ù„ÙÙ„Ø³ÙÙŠ',
      content: 'Student receives a philosophical quotation. Must: contextualize the quotation (author, work, period), identify the philosophical concept, formulate the problem, analyze the thesis in the quotation, discuss with other positions, synthesize.',
      content_ar: 'ÙŠØªÙ„Ù‚Ù‰ Ø§Ù„Ø·Ø§Ù„Ø¨ Ø§Ù‚ØªØ¨Ø§Ø³Ø§Ù‹ ÙÙ„Ø³ÙÙŠØ§Ù‹. ÙŠØ¬Ø¨ Ø¹Ù„ÙŠÙ‡: Ø³ÙŠØ§Ù‚ Ø§Ù„Ø§Ù‚ØªØ¨Ø§Ø³ (Ø§Ù„ÙƒØ§ØªØ¨ØŒ Ø§Ù„Ø¹Ù…Ù„ØŒ Ø§Ù„ÙØªØ±Ø©)ØŒ ØªØ­Ø¯ÙŠØ¯ Ø§Ù„Ù…ÙÙ‡ÙˆÙ… Ø§Ù„ÙÙ„Ø³ÙÙŠØŒ ØµÙŠØ§ØºØ© Ø§Ù„Ø¥Ø´ÙƒØ§Ù„ÙŠØ©ØŒ ØªØ­Ù„ÙŠÙ„ Ø§Ù„Ø£Ø·Ø±ÙˆØ­Ø© ÙÙŠ Ø§Ù„Ø§Ù‚ØªØ¨Ø§Ø³ØŒ Ø§Ù„Ù…Ù†Ø§Ù‚Ø´Ø© Ø¨Ù…ÙˆØ§Ù‚Ù Ø£Ø®Ø±Ù‰ØŒ Ø§Ù„ØªØ±ÙƒÙŠØ¨.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: null,
      tags: JSON.stringify(['format', 'quotation', 'methodology']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    {
      id: 'format-open-question',
      category: 'methodology',
      subcategory: 'format',
      title: 'Open Philosophical Question (Ø§Ù„Ø³Ø¤Ø§Ù„ Ø§Ù„ÙÙ„Ø³ÙÙŠ Ø§Ù„Ù…ÙØªÙˆØ­)',
      title_ar: 'Ø´ÙƒÙ„ Ø§Ù„Ø§Ù…ØªØ­Ø§Ù†: Ø§Ù„Ø³Ø¤Ø§Ù„ Ø§Ù„ÙÙ„Ø³ÙÙŠ Ø§Ù„Ù…ÙØªÙˆØ­',
      content: 'Student receives an open philosophical question. Must: identify the concept and field, formulate the problem, construct a structured argument (thesis, analysis, discussion), synthesize with personal justified position.',
      content_ar: 'ÙŠØªÙ„Ù‚Ù‰ Ø§Ù„Ø·Ø§Ù„Ø¨ Ø³Ø¤Ø§Ù„Ø§Ù‹ ÙÙ„Ø³ÙÙŠØ§Ù‹ Ù…ÙØªÙˆØ­Ø§Ù‹. ÙŠØ¬Ø¨ Ø¹Ù„ÙŠÙ‡: ØªØ­Ø¯ÙŠØ¯ Ø§Ù„Ù…ÙÙ‡ÙˆÙ… ÙˆØ§Ù„Ù…Ø¬Ø§Ù„ØŒ ØµÙŠØ§ØºØ© Ø§Ù„Ø¥Ø´ÙƒØ§Ù„ÙŠØ©ØŒ Ø¨Ù†Ø§Ø¡ Ø­Ø¬Ø§Ø¬ Ù…Ù†Ø¸Ù… (Ø£Ø·Ø±ÙˆØ­Ø©ØŒ ØªØ­Ù„ÙŠÙ„ØŒ Ù…Ù†Ø§Ù‚Ø´Ø©)ØŒ Ø§Ù„ØªØ±ÙƒÙŠØ¨ Ø¨Ù…ÙˆÙ‚Ù Ø´Ø®ØµÙŠ Ù…Ø¨Ø±Ø±.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: null,
      tags: JSON.stringify(['format', 'open-question', 'methodology']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    // Rubric
    {
      id: 'rubric-default',
      category: 'rubric',
      subcategory: 'default',
      title: 'Default Grading Rubric (20 points)',
      title_ar: 'Ø´Ø¨ÙƒØ© Ø§Ù„ØªÙ†Ù‚ÙŠØ· Ø§Ù„Ø§ÙØªØ±Ø§Ø¶ÙŠØ© (20 Ù†Ù‚Ø·Ø©)',
      content: 'Understanding: 4 points, Analysis: 5 points, Discussion: 5 points, Synthesis: 3 points, Formal aspects: 3 points. Total: 20 points.',
      content_ar: 'Ø§Ù„ÙÙ‡Ù…: 4 Ù†Ù‚Ø§Ø·ØŒ Ø§Ù„ØªØ­Ù„ÙŠÙ„: 5 Ù†Ù‚Ø§Ø·ØŒ Ø§Ù„Ù…Ù†Ø§Ù‚Ø´Ø©: 5 Ù†Ù‚Ø§Ø·ØŒ Ø§Ù„ØªØ±ÙƒÙŠØ¨: 3 Ù†Ù‚Ø§Ø·ØŒ Ø§Ù„Ø¬ÙˆØ§Ù†Ø¨ Ø§Ù„Ø´ÙƒÙ„ÙŠØ©: 3 Ù†Ù‚Ø§Ø·. Ø§Ù„Ù…Ø¬Ù…ÙˆØ¹: 20 Ù†Ù‚Ø·Ø©.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: null,
      tags: JSON.stringify(['rubric', 'grading', 'default']),
      source: 'official_curriculum',
      is_verified: 1,
    },
    // Key concepts
    {
      id: 'concept-freedom',
      category: 'concept',
      subcategory: 'module1',
      title: 'Freedom (Ø§Ù„Ø­Ø±ÙŠØ©)',
      title_ar: 'Ù…ÙÙ‡ÙˆÙ…: Ø§Ù„Ø­Ø±ÙŠØ©',
      content: 'The capacity to act according to one\'s own will without external constraint. Key distinctions: free will vs determinism, positive vs negative freedom, moral responsibility.',
      content_ar: 'Ø§Ù„Ù‚Ø¯Ø±Ø© Ø¹Ù„Ù‰ Ø§Ù„ÙØ¹Ù„ ÙˆÙÙ‚ Ø§Ù„Ø¥Ø±Ø§Ø¯Ø© Ø§Ù„Ø®Ø§ØµØ© Ø¯ÙˆÙ† Ù‚ÙŠØ¯ Ø®Ø§Ø±Ø¬ÙŠ. ØªÙ…ÙŠÙŠØ²Ø§Øª Ø±Ø¦ÙŠØ³ÙŠØ©: Ø§Ù„Ø¥Ø±Ø§Ø¯Ø© Ø§Ù„Ø­Ø±Ø© Ù…Ù‚Ø§Ø¨Ù„ Ø§Ù„Ø­ØªÙ…ÙŠØ©ØŒ Ø§Ù„Ø­Ø±ÙŠØ© Ø§Ù„Ø¥ÙŠØ¬Ø§Ø¨ÙŠØ© Ù…Ù‚Ø§Ø¨Ù„ Ø§Ù„Ø³Ù„Ø¨ÙŠØ©ØŒ Ø§Ù„Ù…Ø³Ø¤ÙˆÙ„ÙŠØ© Ø§Ù„Ø£Ø®Ù„Ø§Ù‚ÙŠØ©.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: 1,
      tags: JSON.stringify(['freedom', 'free-will', 'determinism', 'responsibility']),
      source: 'reference',
      is_verified: 1,
    },
    {
      id: 'concept-consciousness',
      category: 'concept',
      subcategory: 'module1',
      title: 'Consciousness (Ø§Ù„ÙˆØ¹ÙŠ)',
      title_ar: 'Ù…ÙÙ‡ÙˆÙ…: Ø§Ù„ÙˆØ¹ÙŠ',
      content: 'Immediate awareness of oneself and one\'s mental states. Key aspects: intentionality (consciousness is always consciousness OF something), self-consciousness, the cogito, phenomenological reduction.',
      content_ar: 'Ø§Ù„Ø¥Ø¯Ø±Ø§Ùƒ Ø§Ù„Ù…Ø¨Ø§Ø´Ø± Ù„Ù„Ø°Ø§Øª ÙˆÙ„Ø­Ø§Ù„Ø§ØªÙ‡Ø§ Ø§Ù„Ø¹Ù‚Ù„ÙŠØ©. Ø¬ÙˆØ§Ù†Ø¨ Ø±Ø¦ÙŠØ³ÙŠØ©: Ø§Ù„Ù‚ØµØ¯ÙŠÙ‘Ø© (Ø§Ù„ÙˆØ¹ÙŠ Ø¯Ø§Ø¦Ù…Ø§Ù‹ ÙˆØ¹ÙŠ Ø¨Ø´ÙŠØ¡)ØŒ Ø§Ù„ÙˆØ¹ÙŠ Ø¨Ø§Ù„Ø°Ø§ØªØŒ Ø§Ù„ÙƒÙˆØ¬ÙŠØªÙˆØŒ Ø§Ù„Ø§Ø®ØªØ²Ø§Ù„ Ø§Ù„Ø¸Ø§Ù‡Ø±Ø§ØªÙŠ.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: 1,
      tags: JSON.stringify(['consciousness', 'intentionality', 'cogito', 'phenomenology']),
      source: 'reference',
      is_verified: 1,
    },
    {
      id: 'concept-truth',
      category: 'concept',
      subcategory: 'module2',
      title: 'Truth (Ø§Ù„Ø­Ù‚ÙŠÙ‚Ø©)',
      title_ar: 'Ù…ÙÙ‡ÙˆÙ…: Ø§Ù„Ø­Ù‚ÙŠÙ‚Ø©',
      content: 'Correspondence between thought and reality. Theories: correspondence theory, coherence theory, pragmatic theory, deflationary theory. Key problem: criterion of truth.',
      content_ar: 'Ø§Ù„ØªØ·Ø§Ø¨Ù‚ Ø¨ÙŠÙ† Ø§Ù„ÙÙƒØ± ÙˆØ§Ù„ÙˆØ§Ù‚Ø¹. Ù†Ø¸Ø±ÙŠØ§Øª: Ù†Ø¸Ø±ÙŠØ© Ø§Ù„ØªØ·Ø§Ø¨Ù‚ØŒ Ù†Ø¸Ø±ÙŠØ© Ø§Ù„ØªÙ…Ø§Ø³ÙƒØŒ Ø§Ù„Ù†Ø¸Ø±ÙŠØ© Ø§Ù„Ø¨Ø±Ø§ØºÙ…Ø§ØªÙŠØ©ØŒ Ø§Ù„Ù†Ø¸Ø±ÙŠØ© Ø§Ù„Ø§Ù†ÙƒÙ…Ø§Ø´ÙŠØ©. Ø¥Ø´ÙƒØ§Ù„ÙŠØ© Ø±Ø¦ÙŠØ³ÙŠØ©: Ù…Ø¹ÙŠØ§Ø± Ø§Ù„Ø­Ù‚ÙŠÙ‚Ø©.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: 2,
      tags: JSON.stringify(['truth', 'correspondence', 'coherence', 'pragmatism', 'criterion']),
      source: 'reference',
      is_verified: 1,
    },
    {
      id: 'concept-justice',
      category: 'concept',
      subcategory: 'module3',
      title: 'Justice (Ø§Ù„Ø¹Ø¯Ø§Ù„Ø©)',
      title_ar: 'Ù…ÙÙ‡ÙˆÙ…: Ø§Ù„Ø¹Ø¯Ø§Ù„Ø©',
      content: 'Principle of fairness in distribution of benefits and burdens. Theories: distributive justice (Rawls), commutative justice, retributive justice, restorative justice. Key tension: equality vs liberty.',
      content_ar: 'Ù…Ø¨Ø¯Ø£ Ø§Ù„Ø¥Ù†ØµØ§Ù ÙÙŠ ØªÙˆØ²ÙŠØ¹ Ø§Ù„Ù…Ù†Ø§ÙØ¹ ÙˆØ§Ù„Ø£Ø¹Ø¨Ø§Ø¡. Ù†Ø¸Ø±ÙŠØ§Øª: Ø§Ù„Ø¹Ø¯Ø§Ù„Ø© Ø§Ù„ØªÙˆØ²ÙŠØ¹ÙŠØ© (Ø±ÙˆÙ„Ø²)ØŒ Ø§Ù„Ø¹Ø¯Ø§Ù„Ø© Ø§Ù„ØªØ¨Ø§Ø¯Ù„ÙŠØ©ØŒ Ø§Ù„Ø¹Ø¯Ø§Ù„Ø© Ø§Ù„Ù‚ØµØ§ØµÙŠØ©ØŒ Ø§Ù„Ø¹Ø¯Ø§Ù„Ø© Ø§Ù„Ø¥ØµÙ„Ø§Ø­ÙŠØ©. ØªÙˆØªØ± Ø±Ø¦ÙŠØ³ÙŠ: Ø§Ù„Ù…Ø³Ø§ÙˆØ§Ø© Ù…Ù‚Ø§Ø¨Ù„ Ø§Ù„Ø­Ø±ÙŠØ©.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: 3,
      tags: JSON.stringify(['justice', 'distributive', 'rawls', 'equality', 'liberty']),
      source: 'reference',
      is_verified: 1,
    },
    {
      id: 'concept-duty',
      category: 'concept',
      subcategory: 'module4',
      title: 'Moral Duty (Ø§Ù„ÙˆØ§Ø¬Ø¨ Ø§Ù„Ø£Ø®Ù„Ø§Ù‚ÙŠ)',
      title_ar: 'Ù…ÙÙ‡ÙˆÙ…: Ø§Ù„ÙˆØ§Ø¬Ø¨ Ø§Ù„Ø£Ø®Ù„Ø§Ù‚ÙŠ',
      content: 'Obligation arising from moral law. Kant: categorical imperative (act only on maxims you can will as universal law). Contrast with hypothetical imperatives and inclination-based actions.',
      content_ar: 'Ø§Ù„Ø§Ù„ØªØ²Ø§Ù… Ø§Ù„Ù†Ø§Ø¨Ø¹ Ù…Ù† Ø§Ù„Ù‚Ø§Ù†ÙˆÙ† Ø§Ù„Ø£Ø®Ù„Ø§Ù‚ÙŠ. ÙƒØ§Ù†Øª: Ø§Ù„Ø£Ù…Ø± Ø§Ù„Ù…Ø·Ù„Ù‚ (Ø§ÙØ¹Ù„ ÙÙ‚Ø· ÙˆÙÙ‚ Ù…Ø¨Ø§Ø¯Ø¦ ÙŠÙ…ÙƒÙ†Ùƒ Ø£Ù† ØªØ±ÙŠØ¯Ù‡Ø§ Ù‚Ø§Ù†ÙˆÙ†Ø§Ù‹ Ø¹Ø§Ù…Ø§Ù‹). ØªØ¨Ø§ÙŠÙ† Ù…Ø¹ Ø§Ù„Ø£ÙˆØ§Ù…Ø± Ø§Ù„Ù†Ø³Ø¨ÙŠØ© ÙˆØ§Ù„Ø£ÙØ¹Ø§Ù„ Ø§Ù„Ù…Ø¨Ù†ÙŠØ© Ø¹Ù„Ù‰ Ø§Ù„Ù…ÙŠÙˆÙ„.',
      academic_streams: JSON.stringify(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities']),
      module_number: 4,
      tags: JSON.stringify(['duty', 'kant', 'categorical-imperative', 'deontology']),
      source: 'reference',
      is_verified: 1,
    },
  ];

  const insertKnowledge = await database.prepare(`
    INSERT OR IGNORE INTO knowledge_base 
    (id, category, subcategory, title, title_ar, content, content_ar, academic_streams, module_number, tags, source, is_verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  await database.exec('BEGIN TRANSACTION;');
  try {
    for (const item of knowledgeItems) {
      await insertKnowledge.run(
        item.id, item.category, item.subcategory, item.title, item.title_ar,
        item.content, item.content_ar, item.academic_streams, item.module_number,
        item.tags, item.source, item.is_verified
      );
    }
    await database.exec('COMMIT;');
    console.log('Knowledge base seeded');
  } catch (error) {
    await database.exec('ROLLBACK;');
    throw error;
  }
}

export async function closeDatabase(): Promise<void> {
  if (db) {
    await db.close();
    db = null;
    console.log('Database connection closed');
  }
}

