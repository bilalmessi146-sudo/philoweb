import { Hono } from 'hono';
import { authMiddleware, type AuthEnv } from '../auth.js';
import { ensureDbReady } from '../db.js';

const knowledge = new Hono<AuthEnv>();

function parseJsonFields(rows: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  for (const row of rows) {
    if (typeof row.academic_streams === 'string' && row.academic_streams) {
      try {
        row.academic_streams = JSON.parse(row.academic_streams);
      } catch {
        // keep raw value
      }
    }
    if (typeof row.tags === 'string' && row.tags) {
      try {
        row.tags = JSON.parse(row.tags);
      } catch {
        // keep raw value
      }
    }
  }
  return rows;
}

// Get knowledge base entries
knowledge.get('/', authMiddleware, async (c) => {
  const category = c.req.query('category');
  const moduleParam = c.req.query('module');
  const module = moduleParam ? parseInt(moduleParam, 10) : null;
  const stream = c.req.query('stream');
  const search = c.req.query('search');

  let query = 'SELECT * FROM knowledge_base WHERE 1=1';
  const params: unknown[] = [];

  if (category) {
    query += ' AND category = ?';
    params.push(category);
  }
  if (module) {
    query += ' AND module_number = ?';
    params.push(module);
  }
  if (stream) {
    query += ' AND (academic_streams LIKE ? OR academic_streams IS NULL)';
    params.push(`%${stream}%`);
  }
  if (search) {
    query += ' AND (title LIKE ? OR title_ar LIKE ? OR content LIKE ? OR content_ar LIKE ?)';
    const searchTerm = `%${search}%`;
    params.push(searchTerm, searchTerm, searchTerm, searchTerm);
  }

  query += ' ORDER BY category, module_number, title';

  const db = await ensureDbReady(c.env);
  const entries = await db.all<Record<string, unknown>>(query, ...params);

  return c.json({ entries: parseJsonFields(entries) });
});

// Get curriculum structure
knowledge.get('/curriculum/structure', authMiddleware, async (c) => {
  const db = await ensureDbReady(c.env);

  const modules = await db.all<Record<string, unknown>>(
    `SELECT * FROM knowledge_base
    WHERE category = 'curriculum' AND subcategory = 'module'
    ORDER BY module_number`,
  );

  const competencies = await db.all<Record<string, unknown>>(
    `SELECT * FROM knowledge_base
    WHERE category = 'methodology' AND subcategory = 'competency'
    ORDER BY title`,
  );

  const formats = await db.all<Record<string, unknown>>(
    `SELECT * FROM knowledge_base
    WHERE category = 'methodology' AND subcategory = 'format'
    ORDER BY title`,
  );

  const rubrics = await db.all<Record<string, unknown>>(
    `SELECT * FROM knowledge_base
    WHERE category = 'rubric'
    ORDER BY title`,
  );

  return c.json({
    modules: parseJsonFields(modules),
    competencies: parseJsonFields(competencies),
    formats: parseJsonFields(formats),
    rubrics: parseJsonFields(rubrics),
  });
});

// Get concepts for a module
knowledge.get('/concepts/module/:moduleNumber', authMiddleware, async (c) => {
  const moduleNumber = parseInt(c.req.param('moduleNumber'), 10);
  const stream = c.req.query('stream');

  let query = `SELECT * FROM knowledge_base WHERE category = 'concept' AND module_number = ?`;
  const params: unknown[] = [moduleNumber];

  if (stream) {
    query += ' AND (academic_streams LIKE ? OR academic_streams IS NULL)';
    params.push(`%${stream}%`);
  }

  query += ' ORDER BY title';

  const db = await ensureDbReady(c.env);
  const concepts = await db.all<Record<string, unknown>>(query, ...params);

  return c.json({ concepts: parseJsonFields(concepts) });
});

// Search knowledge base
knowledge.get('/search', authMiddleware, async (c) => {
  const q = c.req.query('q');
  const stream = c.req.query('stream');

  if (!q || q.length < 2) {
    return c.json({ entries: [] });
  }

  let query = `
    SELECT * FROM knowledge_base
    WHERE (title LIKE ? OR title_ar LIKE ? OR content LIKE ? OR content_ar LIKE ?)
  `;
  const params: unknown[] = [`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`];

  if (stream) {
    query += ' AND (academic_streams LIKE ? OR academic_streams IS NULL)';
    params.push(`%${stream}%`);
  }

  query += ' ORDER BY is_verified DESC, title LIMIT 20';

  const db = await ensureDbReady(c.env);
  const entries = await db.all<Record<string, unknown>>(query, ...params);

  return c.json({ entries: parseJsonFields(entries) });
});

// Get single knowledge entry (registered last so static segments win, as in Express)
knowledge.get('/:id', authMiddleware, async (c) => {
  const db = await ensureDbReady(c.env);
  const entry = await db.get<Record<string, unknown>>(
    'SELECT * FROM knowledge_base WHERE id = ?',
    c.req.param('id'),
  );

  if (!entry) {
    return c.json({ error: 'Knowledge entry not found' }, 404);
  }

  return c.json({ entry: parseJsonFields([entry])[0] });
});

export default knowledge;
