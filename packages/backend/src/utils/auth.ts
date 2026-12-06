import { randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDatabase } from '../db/index.js';

// JWT secret (in production, use a strong secret from environment)
const JWT_SECRET = process.env.JWT_SECRET || 'philo-corrector-secret-change-in-production';
const JWT_EXPIRES_IN = '7d';

// Password hashing
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// Token generation
export function generateToken(userId: string): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyToken(token: string): { userId: string } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { userId: string };
  } catch {
    return null;
  }
}

// Auth middleware
export type AuthenticatedRequest = express.Request;

export async function authMiddleware(req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) {
  const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');

  if (!token) {
    const guestId = `guest-${randomUUID()}`;
    const database = await getDatabase();
    await database.run(
      `INSERT INTO users
       (id, email, password_hash, full_name, academic_stream, grade_level)
       VALUES (?, ?, ?, ?, ?, ?)`,
      guestId,
      `${guestId}@local`,
      '',
      'ضيف',
      'SMA',
      '2BAC'
    );
    res.cookie('token', generateToken(guestId), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    req.user = { id: guestId, email: `${guestId}@local`, fullName: 'ضيف' };
    return next();
  }
  
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  
  // Get user from database
  const database = await getDatabase();
  const user = await database.get(
    'SELECT id, email, full_name FROM users WHERE id = ? AND is_active = 1',
    decoded.userId
  ) as { id: string; email: string; full_name: string } | undefined;
  
  if (!user) {
    return res.status(401).json({ error: 'User not found' });
  }
  
  req.user = { id: user.id, email: user.email, fullName: user.full_name };
  next();
}

// User operations
export async function createUser(email: string, passwordHash: string, fullName: string, academicStream: string): Promise<string> {
  const id = randomUUID();
  const database = await getDatabase();
  await database.run(
    'INSERT INTO users (id, email, password_hash, full_name, academic_stream) VALUES (?, ?, ?, ?, ?)',
    id, email, passwordHash, fullName, academicStream
  );
  return id;
}

export async function getUserByEmail(email: string) {
  const database = await getDatabase();
  return database.get('SELECT * FROM users WHERE email = ? AND is_active = 1', email);
}

export async function getUserById(id: string) {
  const database = await getDatabase();
  return database.get(
    'SELECT id, email, full_name, academic_stream, grade_level, created_at, preferences FROM users WHERE id = ? AND is_active = 1',
    id
  );
}

export async function updateUserLastLogin(id: string): Promise<void> {
  const database = await getDatabase();
  await database.run('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?', id);
}

// Express types needed
import express from 'express';
declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string; fullName: string };
    }
  }
}