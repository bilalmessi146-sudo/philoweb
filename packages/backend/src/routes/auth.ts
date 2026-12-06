import express from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { authMiddleware, hashPassword, verifyPassword, generateToken, getUserByEmail, createUser, updateUserLastLogin, getUserById } from '../utils/auth.js';
import { getDatabase } from '../db/index.js';

const router = express.Router();

// Validation schemas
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
router.post('/register', async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    
    // Check if user exists
    const existingUser = await getUserByEmail(data.email);
    if (existingUser) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    
    // Hash password and create user
    const passwordHash = await hashPassword(data.password);
    const userId = await createUser(data.email, passwordHash, data.fullName, data.academicStream);
    
    // Generate token
    const token = generateToken(userId);
    
    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
    
    res.status(201).json({
      user: { id: userId, email: data.email, fullName: data.fullName, academicStream: data.academicStream },
      message: 'Registration successful',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    throw error;
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const data = loginSchema.parse(req.body);
    
    const user = await getUserByEmail(data.email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    
    const isValid = await verifyPassword(data.password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    
    // Update last login
    await updateUserLastLogin(user.id);
    
    // Generate token
    const token = generateToken(user.id);
    
    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    
    res.json({
      user: { id: user.id, email: user.email, fullName: user.full_name, academicStream: user.academic_stream },
      message: 'Login successful',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    throw error;
  }
});

// Logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out successfully' });
});

// Get current user
router.get('/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// Update user profile
router.patch('/profile', authMiddleware, async (req, res) => {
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
    
    const data = updateSchema.parse(req.body);
    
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
    
    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(req.user!.id);
      
      const database = await getDatabase();
      await database.run(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, ...params);
    }
    
    const updatedUser = await getUserById(req.user!.id);
    res.json({ user: updatedUser });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    throw error;
  }
});

// Change password
router.post('/change-password', authMiddleware, async (req, res) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8),
    });
    
    const data = schema.parse(req.body);
    
    const database = await getDatabase();
    const user = await database.get('SELECT password_hash FROM users WHERE id = ?', req.user!.id) as { password_hash: string };
    const isValid = await verifyPassword(data.currentPassword, user.password_hash);
    
    if (!isValid) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    
    const newHash = await hashPassword(data.newPassword);
    await database.run('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', newHash, req.user!.id);
    
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    throw error;
  }
});

export default router;