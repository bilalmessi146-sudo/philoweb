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
  }>('SELECT * FROM users WHERE email = ? AND is_active = 1', email);
}

async function getUserById(db: Db, id: string) {
  return db.get(
    'SELECT id, email, full_name, academic_stream, grade_level, created_at, preferences FROM users WHERE id = ? AND is_active = 1',
    id,
  );
}

// Validation schemas (identical to the Express backend)
const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  academicStream: z.enum(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities', 'Other']),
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
      'INSERT INTO users (id, email, password_hash, full_name, academic_stream) VALUES (?, ?, ?, ?, ?)',
      userId,
      data.email,
      passwordHash,
      data.fullName,
      data.academicStream,
    );

    const token = await generateToken(userId, c.env);
    setTokenCookie(c, token);

    return c.json(
      {
        user: { id: userId, email: data.email, fullName: data.fullName, academicStream: data.academicStream },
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
      user: { id: user.id, email: user.email, fullName: user.full_name, academicStream: user.academic_stream },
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
      academicStream: z.enum(['SMA', 'SMB', 'PC', 'SVT', 'Economics', 'Humanities', 'Other']).optional(),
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
    return c.json({ user: updatedUser });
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
