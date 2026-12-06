import express from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { authMiddleware } from '../utils/auth.js';
import { getDatabase } from '../db/index.js';

const router = express.Router();

// Get user settings
router.get('/', authMiddleware, async (req, res) => {
  const database = await getDatabase();
  const settings = await database.all('SELECT key, value FROM settings WHERE user_id = ?', req.user!.id);
  
  const parsedSettings: Record<string, unknown> = {};
  for (const setting of settings) {
    try {
      parsedSettings[setting.key] = JSON.parse(setting.value);
    } catch {
      parsedSettings[setting.key] = setting.value;
    }
  }
  
  // Default settings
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
  
  res.json({ settings: { ...defaults, ...parsedSettings } });
});

// Update a setting
router.patch('/:key', authMiddleware, async (req, res) => {
  try {
    const schema = z.object({
      value: z.any(),
    });
    
    const data = schema.parse(req.body);
    const key = req.params.key;
    
    // Validate key
    const allowedKeys = [
      'theme', 'language', 'notifications', 
      'gradingRubric', 'preferredAIModel', 'autoSave'
    ];
    
    if (!allowedKeys.includes(key)) {
      return res.status(400).json({ error: 'Invalid setting key' });
    }
    
    // Validate grading rubric if that's what's being updated
    if (key === 'gradingRubric') {
      const rubricSchema = z.object({
        understanding: z.number().min(0).max(4),
        analysis: z.number().min(0).max(5),
        discussion: z.number().min(0).max(5),
        synthesis: z.number().min(0).max(3),
        formal: z.number().min(0).max(3),
      });
      rubricSchema.parse(data.value);
      
      // Check total doesn't exceed 20
      const total = Object.values(data.value).reduce(
        (total: number, points: unknown) => total + (typeof points === 'number' ? points : 0),
        0
      );
      if (total > 20) {
        return res.status(400).json({ error: 'Total rubric points cannot exceed 20' });
      }
    }
    
    const value = JSON.stringify(data.value);
    
    const database = await getDatabase();
    await database.run(`
      INSERT INTO settings (id, user_id, key, value, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id, key) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP
    `, randomUUID(), req.user!.id, key, value, value);
    
    res.json({ message: 'Setting updated successfully', key, value: data.value });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    throw error;
  }
});

// Get global settings (for admin or default values)
router.get('/global/defaults', authMiddleware, async (req, res) => {
  const database = await getDatabase();
  const defaults = await database.all('SELECT key, value FROM settings WHERE user_id IS NULL');
  
  const parsed: Record<string, unknown> = {};
  for (const setting of defaults) {
    try {
      parsed[setting.key] = JSON.parse(setting.value);
    } catch {
      parsed[setting.key] = setting.value;
    }
  }
  
  res.json({ settings: parsed });
});

export default router;