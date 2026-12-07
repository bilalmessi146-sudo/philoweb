import { Hono } from 'hono';
import { deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import {
  authMiddleware,
  generateToken,
  hashPassword,
  setTokenCookie,
  verifyPassword,
  type AuthEnv,
} from '../auth.js';
import { ensureDbReady, type Db } from '../db.js';

const auth = new Hono<AuthEnv>();

async function getUserByEmail(db: Db, email: string) {
  return db.get<{
    id: string;
    email: string;
    password_hash: string;
    full_name: string;
    academic_stream: string;
    grade_level: string | null;
  }>('SELECT * FROM users WHERE email = ? AND is_active = 1', email);
}

async function getUserById(db: Db, id: string) {
  return db.get<{
    id: string;
    email: string;
    full_name: string;
    academic_stream: string;
    grade_level: string | null;
    created_at: string;
    preferences: string | null;
  }>(
    'SELECT id, email, full_name, academic_stream, grade_level, created_at, preferences FROM users WHERE id = ? AND is_active = 1',
    id,
  );
}

const gradeLevelEnum = z.enum(['TC', '1BAC', '2BAC']);
const academicStreamEnum = z.enum([
  'SM',
  'TECH',
  'HUM',
  'ORIG',
  'SE',
  'ECO',
  'SMA',
  'SMB',
  'SP',
  'SVT',
  'PC',
  'Economics',
  'Humanities',
  'Other',
]);

// Validation schemas (identical to the Express backend)
const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  academicStream: academicStreamEnum,
  gradeLevel: gradeLevelEnum.default('2BAC'),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// Register
auth.post('/register', async (c) => {
  try {
    const data = registerSchema.parse(await c.req.json());
    const db = await ensureDbReady(c.env);

    const existingUser = await getUserByEmail(db, data.email);
    if (existingUser) {
      return c.json({ error: 'Email already registered' }, 409);
    }

    const passwordHash = await hashPassword(data.password);
    const userId = crypto.randomUUID();
    await db.run(
      'INSERT INTO users (id, email, password_hash, full_name, academic_stream, grade_level) VALUES (?, ?, ?, ?, ?, ?)',
      userId,
      data.email,
      passwordHash,
      data.fullName,
      data.academicStream,
      data.gradeLevel,
    );

    const token = await generateToken(userId, c.env);
    setTokenCookie(c, token);

    return c.json(
      {
        user: {
          id: userId,
          email: data.email,
          fullName: data.fullName,
          academicStream: data.academicStream,
          gradeLevel: data.gradeLevel,
        },
        message: 'Registration successful',
      },
      201,
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// Login
auth.post('/login', async (c) => {
  try {
    const data = loginSchema.parse(await c.req.json());
    const db = await ensureDbReady(c.env);

    const user = await getUserByEmail(db, data.email);
    if (!user) {
      const inactive = await db.get<{ is_active: number | bigint | null }>(
        'SELECT is_active FROM users WHERE email = ?',
        data.email,
      );
      if (inactive && Number(inactive.is_active ?? 1) === 0) {
        return c.json({ error: 'تم حظر دخولك إلى هذا الموقع نهائياً من طرف الإدارة.', banned: true }, 403);
      }
      return c.json({ error: 'Invalid email or password' }, 401);
    }

    const isValid = await verifyPassword(data.password, user.password_hash);
    if (!isValid) {
      return c.json({ error: 'Invalid email or password' }, 401);
    }

    await db.run('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?', user.id);

    const token = await generateToken(user.id, c.env);
    setTokenCookie(c, token);

    return c.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        academicStream: user.academic_stream,
        gradeLevel: user.grade_level || '2BAC',
      },
      message: 'Login successful',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// Logout
auth.post('/logout', (c) => {
  deleteCookie(c, 'token', { path: '/' });
  return c.json({ message: 'Logged out successfully' });
});

// Get current user
auth.get('/me', authMiddleware, (c) => {
  return c.json({ user: c.get('user') });
});

// Update user profile
auth.patch('/profile', authMiddleware, async (c) => {
  try {
    const updateSchema = z.object({
      fullName: z.string().min(2).optional(),
      academicStream: academicStreamEnum.optional(),
      gradeLevel: gradeLevelEnum.optional(),
      preferences: z.object({
        theme: z.enum(['dark', 'light']).optional(),
        language: z.enum(['ar', 'fr']).optional(),
        notifications: z.boolean().optional(),
      }).optional(),
    });

    const data = updateSchema.parse(await c.req.json());
    const user = c.get('user');

    const updates: string[] = [];
    const params: unknown[] = [];

    if (data.fullName) {
      updates.push('full_name = ?');
      params.push(data.fullName);
    }
    if (data.academicStream) {
      updates.push('academic_stream = ?');
      params.push(data.academicStream);
    }
    if (data.gradeLevel) {
      updates.push('grade_level = ?');
      params.push(data.gradeLevel);
    }
    if (data.preferences) {
      updates.push('preferences = ?');
      params.push(JSON.stringify(data.preferences));
    }

    const db = await ensureDbReady(c.env);
    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(user.id);
      await db.run(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, ...params);
    }

    const updatedUser = await getUserById(db, user.id);
    return c.json({
      user: updatedUser
        ? {
            id: updatedUser.id,
            email: updatedUser.email,
            fullName: updatedUser.full_name,
            academicStream: updatedUser.academic_stream,
            gradeLevel: updatedUser.grade_level || '2BAC',
            createdAt: updatedUser.created_at,
            preferences: updatedUser.preferences ? JSON.parse(updatedUser.preferences) : undefined,
          }
        : null,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// Change password
auth.post('/change-password', authMiddleware, async (c) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8),
    });

    const data = schema.parse(await c.req.json());
    const db = await ensureDbReady(c.env);
    const user = c.get('user');

    const row = await db.get<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = ?',
      user.id,
    );
    if (!row || !(await verifyPassword(data.currentPassword, row.password_hash))) {
      return c.json({ error: 'Current password is incorrect' }, 401);
    }

    const newHash = await hashPassword(data.newPassword);
    await db.run(
      'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      newHash,
      user.id,
    );

    return c.json({ message: 'Password changed successfully' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

export default auth;
