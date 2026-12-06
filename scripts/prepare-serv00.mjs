#!/usr/bin/env node
/**
 * Builds a self-contained folder for serv00.com shared hosting (FreeBSD).
 *
 * Output: ./dist-serv00
 *   app.js            Passenger entry point
 *   package.json      production dependencies only (no workspaces)
 *   dist/             compiled backend (ESM)
 *   frontend/         compiled React app
 *   public/           empty: lets Passenger hand every route to Node
 *   data/             SQLite database + tesseract cache
 *   uploads/          student files
 *   .env              production configuration
 *
 * Usage: npm run pack:serv00
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'dist-serv00');

const backendDist = join(root, 'packages/backend/dist');
const frontendDist = join(root, 'packages/frontend/dist');
const backendPkgPath = join(root, 'packages/backend/package.json');

function fail(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

if (!existsSync(join(backendDist, 'index.js'))) {
  fail('لم يتم العثور على بناء الخادم. شغّل: npm run build');
}
if (!existsSync(join(frontendDist, 'index.html'))) {
  fail('لم يتم العثور على بناء الواجهة. شغّل: npm run build');
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// 1) Compiled code
cpSync(backendDist, join(out, 'dist'), { recursive: true });
cpSync(frontendDist, join(out, 'frontend'), { recursive: true });

// The package is CommonJS (so app.js can be a plain bootstrap) while the
// compiled backend is ESM: this tiny marker tells Node how to read dist/*.js.
writeFileSync(join(out, 'dist', 'package.json'), `${JSON.stringify({ type: 'module' }, null, 2)}\n`);

// 2) Passenger entry point
writeFileSync(
  join(out, 'app.js'),
  [
    '// Passenger entry point for serv00.com.',
    '// Loads the compiled ESM server with a dynamic import, which works on every',
    '// Node.js version >= 18 whether or not the host uses require() internally.',
    "import('./dist/index.js').catch((error) => {",
    "  console.error('Failed to start Bilal Philo:', error);",
    '  process.exit(1);',
    '});',
    '',
  ].join('\n')
);

// 3) Standalone package.json (production dependencies only)
const backendPkg = JSON.parse(readFileSync(backendPkgPath, 'utf8'));
const appPackage = {
  name: 'bilal-philo',
  version: backendPkg.version ?? '1.0.0',
  private: true,
  description: backendPkg.description,
  main: 'app.js',
  scripts: {
    start: 'node app.js',
  },
  dependencies: backendPkg.dependencies ?? {},
  optionalDependencies: backendPkg.optionalDependencies ?? {},
  engines: {
    node: '>=23.4.0',
  },
};
writeFileSync(join(out, 'package.json'), `${JSON.stringify(appPackage, null, 2)}\n`);

// 4) Production .env — values are copied, never printed
function readEnvValues(text) {
  const values = new Map();
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    const value = match[2].replace(/^["']|["']$/g, '').trim();
    if (value) values.set(match[1], value);
  }
  return values;
}

const localEnvPath = join(root, '.env');
const localEnv = existsSync(localEnvPath) ? readEnvValues(readFileSync(localEnvPath, 'utf8')) : new Map();

const geminiKey = localEnv.get('GEMINI_API_KEY') ?? '';
const geminiModel = localEnv.get('GEMINI_MODEL') ?? 'gemini-3.5-flash-lite';
const jwtSecret = localEnv.get('JWT_SECRET') ?? '';

const envFile = `# Bilal Philo — serv00.com production configuration
NODE_ENV=production
PORT=3000

# Absolute paths are not needed: the app runs from the public_nodejs folder.
DATA_DIR=./data
UPLOAD_DIR=./uploads
FRONTEND_DIR=./frontend
TESSERACT_CACHE_DIR=./data/tesseract

# Uploads
UPLOAD_MAX_SIZE=10485760

# Auth — keep this secret
JWT_SECRET=${jwtSecret || 'CHANGE-ME-TO-A-LONG-RANDOM-STRING'}

# Gemini
GEMINI_API_KEY=${geminiKey || 'PASTE-YOUR-GEMINI-KEY-HERE'}
GEMINI_MODEL=${geminiModel}

# Rate limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=120

LOG_LEVEL=info
`;
writeFileSync(join(out, '.env'), envFile);

// 5) Writable folders
for (const dir of ['data', 'data/tesseract', 'uploads', 'public']) {
  mkdirSync(join(out, dir), { recursive: true });
}
writeFileSync(join(out, '.gitkeep'), '');

// 6) Copy the deployment guide next to the app
const guide = join(root, 'SERV00-AR.md');
if (existsSync(guide)) {
  cpSync(guide, join(out, 'SERV00-AR.md'));
}

function sizeOf(path) {
  let total = 0;
  for (const entry of readdirSafe(path)) {
    const full = join(path, entry);
    const stat = statSync(full);
    total += stat.isDirectory() ? sizeOf(full) : stat.size;
  }
  return total;
}

function readdirSafe(path) {
  try {
    return readdirSync(path);
  } catch {
    return [];
  }
}

const megabytes = (sizeOf(out) / 1024 / 1024).toFixed(1);

console.log('\n✓ حزمة serv00 جاهزة في: dist-serv00');
console.log(`  الحجم (بدون node_modules): ${megabytes} MB`);
console.log(`  مفتاح Gemini: ${geminiKey ? 'منقول ✓' : 'غير موجود — ضعه في dist-serv00/.env'}`);
console.log('\nالخطوات التالية موجودة في SERV00-AR.md');
console.log('للرفع: اضغط المجلد كـ zip ثم ارفعه عبر SFTP، أو ارفع المجلد مباشرة.\n');
