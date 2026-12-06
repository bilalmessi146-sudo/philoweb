import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';

import { initializeDatabase, seedDatabase } from './db/index.js';
import authRoutes from './routes/auth.js';
import assignmentRoutes from './routes/assignments.js';
import correctionRoutes from './routes/corrections.js';
import knowledgeRoutes from './routes/knowledge.js';
import settingsRoutes from './routes/settings.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load the workspace-root environment file from both source and compiled runs.
dotenv.config({ path: join(__dirname, '../../../.env') });
// Shared hosting (serv00) keeps .env next to the app, i.e. in the cwd.
dotenv.config();

// Keep the API alive on stray async errors instead of crashing the process.
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
});

const app = express();
const PORT = process.env.PORT || 4000;

// Behind Caddy/nginx/Docker we need the real client IP for rate limiting and
// correct secure-cookie handling.
app.set('trust proxy', 1);

// Initialize database asynchronously
(async () => {
  try {
    await initializeDatabase();
    // Idempotent (INSERT OR IGNORE): makes a brand-new deployment usable.
    await seedDatabase();
    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  }
})();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // We'll configure this properly in production
  crossOriginEmbedderPolicy: false,
}));

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// Compression
app.use(compression());

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // generous limit so live polling does not block students
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Stricter rate limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10, // 10 attempts per 15 minutes
  message: { error: 'Too many authentication attempts, please try again later' },
});
app.use('/api/auth/', authLimiter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/corrections', correctionRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/settings', settingsRoutes);

// Serve uploaded files
const UPLOAD_DIR = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

// ---------------------------------------------------------------------------
// Production single-origin hosting: serve the built React app from Express.
// Same domain as the API => cookies, CORS and HTTPS are painless.
// ---------------------------------------------------------------------------
// FRONTEND_DIR lets shared hosts (serv00) place the built React app anywhere.
const FRONTEND_DIST =
  process.env.FRONTEND_DIR || join(__dirname, '..', '..', 'frontend', 'dist');
if (existsSync(join(FRONTEND_DIST, 'index.html'))) {
  app.use(
    '/assets',
    express.static(join(FRONTEND_DIST, 'assets'), {
      immutable: true,
      maxAge: '1y',
    })
  );

  app.use(
    express.static(FRONTEND_DIST, {
      index: false,
      maxAge: '1h',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );

  // Client-side routing: every non-API path returns the SPA shell.
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      return next();
    }
    res.sendFile(join(FRONTEND_DIST, 'index.html'));
  });

  console.log(`Serving frontend from ${FRONTEND_DIST}`);
}

// Error handling middleware
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  
  // Multer errors
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: 'File upload error', details: err.message });
  }
  
  // Zod validation errors
  if (err.name === 'ZodError') {
    return res.status(400).json({
      error: 'Validation error',
      details: (err as Error & { issues?: unknown[] }).issues,
    });
  }
  
  // Default error
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.listen(PORT, () => {
  console.log(`ðŸš€ PHILO CORRECTOR Backend running on http://localhost:${PORT}`);
  console.log(`ðŸ“š API Health: http://localhost:${PORT}/api/health`);
});

export default app;
