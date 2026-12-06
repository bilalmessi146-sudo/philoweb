// Local smoke test for the Cloudflare app (no Turso needed for these routes).
// Run: npx tsx scripts/smoke-cloudflare.ts
import app from '../cloudflare/src/index.js';

const env = {
  TURSO_DATABASE_URL: 'libsql://invalid.invalid',
  TURSO_AUTH_TOKEN: 'invalid',
  JWT_SECRET: 'smoke-test-secret',
} as never;

async function main(): Promise<void> {
  const health = await app.fetch(new Request('http://localhost/api/health'), env);
  console.log('health:', health.status, await health.text());

  const missing = await app.fetch(new Request('http://localhost/api/does-not-exist'), env);
  console.log('unknown api:', missing.status, await missing.text());

  // Auth validation error must come back as 400 without touching the DB.
  const badLogin = await app.fetch(
    new Request('http://localhost/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '' }),
    }),
    env,
  );
  console.log('bad login:', badLogin.status, await badLogin.text());
}

void main();
