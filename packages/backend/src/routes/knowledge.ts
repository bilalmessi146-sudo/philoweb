import express from 'express';
import { z } from 'zod';
import { authMiddleware } from '../utils/auth.js';
import { getDatabase } from '../db/index.js';

const router = express.Router();

// Get knowledge base entries
router.get('/', authMiddleware, async (req, res) => {
  const category = req.query.category as string;
  const module = req.query.module ? parseInt(req.query.module as string) : null;
  const stream = req.query.stream as string;
  const search = req.query.search as string;
  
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
  
  const database = await getDatabase();
  const entries = await database.all(query, ...params);
  
  // Parse JSON fields
  for (const entry of entries) {
    if (entry.academic_streams) entry.academic_streams = JSON.parse(entry.academic_streams);
    if (entry.tags) entry.tags = JSON.parse(entry.tags);
  }
  
  res.json({ entries });
});

// Get single knowledge entry
router.get('/:id', authMiddleware, async (req, res) => {
  const database = await getDatabase();
  const entry = await database.get('SELECT * FROM knowledge_base WHERE id = ?', req.params.id);
  
  if (!entry) {
    return res.status(404).json({ error: 'Knowledge entry not found' });
  }
  
  if (entry.academic_streams) entry.academic_streams = JSON.parse(entry.academic_streams);
  if (entry.tags) entry.tags = JSON.parse(entry.tags);
  
  res.json({ entry });
});

// Get curriculum structure
router.get('/curriculum/structure', authMiddleware, async (req, res) => {
  const database = await getDatabase();
  
  const modules = await database.all(`
    SELECT * FROM knowledge_base 
    WHERE category = 'curriculum' AND subcategory = 'module'
    ORDER BY module_number
  `);
  
  const competencies = await database.all(`
    SELECT * FROM knowledge_base 
    WHERE category = 'methodology' AND subcategory = 'competency'
    ORDER BY title
  `);
  
  const formats = await database.all(`
    SELECT * FROM knowledge_base 
    WHERE category = 'methodology' AND subcategory = 'format'
    ORDER BY title
  `);
  
  const rubrics = await database.all(`
    SELECT * FROM knowledge_base 
    WHERE category = 'rubric'
    ORDER BY title
  `);
  
  for (const item of [...modules, ...competencies, ...formats, ...rubrics]) {
    if (item.academic_streams) item.academic_streams = JSON.parse(item.academic_streams);
    if (item.tags) item.tags = JSON.parse(item.tags);
  }
  
  res.json({ modules, competencies, formats, rubrics });
});

// Get concepts for a module
router.get('/concepts/module/:moduleNumber', authMiddleware, async (req, res) => {
  const moduleNumber = parseInt(req.params.moduleNumber);
  const stream = req.query.stream as string;
  
  let query = 'SELECT * FROM knowledge_base WHERE category = "concept" AND module_number = ?';
  const params: unknown[] = [moduleNumber];
  
  if (stream) {
    query += ' AND (academic_streams LIKE ? OR academic_streams IS NULL)';
    params.push(`%${stream}%`);
  }
  
  query += ' ORDER BY title';
  
  const database = await getDatabase();
  const concepts = await database.all(query, ...params);
  
  for (const concept of concepts) {
    if (concept.academic_streams) concept.academic_streams = JSON.parse(concept.academic_streams);
    if (concept.tags) concept.tags = JSON.parse(concept.tags);
  }
  
  res.json({ concepts });
});

// Search knowledge base
router.get('/search', authMiddleware, async (req, res) => {
  const q = req.query.q as string;
  const stream = req.query.stream as string;
  
  if (!q || q.length < 2) {
    return res.json({ entries: [] });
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
  
  const database = await getDatabase();
  const entries = await database.all(query, ...params);
  
  for (const entry of entries) {
    if (entry.academic_streams) entry.academic_streams = JSON.parse(entry.academic_streams);
    if (entry.tags) entry.tags = JSON.parse(entry.tags);
  }
  
  res.json({ entries });
});

export default router;