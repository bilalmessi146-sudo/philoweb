// Diagnostic: test Turso connectivity using values from the local .env file.
// Prints only presence/length/status — never the secret values themselves.
// Run: node scripts/test-turso.mjs
import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@libsql/client/web';

const envPath = new URL('../.env', import.meta.url);
if (!existsSync(envPath)) {
  console.log('RESULT: .env not found');
  process.exit(1);
}
const content = readFileSync(envPath, 'utf8');

function readVar(name) {
  for (const line of content.split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && m[1] === name) {
      let value = m[2].trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      return value;
    }
  }
  return '';
}

const url = readVar('TURSO_DATABASE_URL').trim();
const token = readVar('TURSO_AUTH_TOKEN').trim();

console.log(`TURSO_DATABASE_URL in .env: ${url ? 'present' : 'MISSING'} (length=${url.length})`);
console.log(`TURSO_AUTH_TOKEN in .env: ${token ? 'present' : 'MISSING'} (length=${token.length})`);

if (url) {
  try {
    console.log(`URL host: ${new URL(url.replace(/^libsql:\/\//, 'https://')).host}`);
  } catch {
    console.log('URL host: <unparseable>');
  }
}

if (!url || !token) {
  console.log('RESULT: Turso vars are not in .env yet — cannot test these values.');
  process.exit(0);
}

function sanitize(text) {
  return String(text).split(token).join('[TOKEN]').split(url).join('[URL]').slice(0, 300);
}

try {
  const client = createClient({ url, authToken: token });
  const one = await client.execute('SELECT 1 AS one');
  console.log(`SELECT 1 -> OK (${JSON.stringify(one.rows[0])})`);
  try {
    const count = await client.execute('SELECT COUNT(*) AS c FROM assignments');
    console.log(`assignments count -> OK (${JSON.stringify(count.rows[0])})`);
    console.log('RESULT: Turso values in .env WORK. The Cloudflare copies likely differ — re-paste them carefully.');
  } catch (e) {
    console.log(`assignments table -> ERROR: ${sanitize(e instanceof Error ? e.message : String(e))}`);
    console.log('RESULT: Connection/auth OK but schema missing (fresh DB?). Worker bootstrap should create tables on first request.');
  }
} catch (e) {
  console.log(`CONNECTION -> ERROR: ${sanitize(e instanceof Error ? e.message : String(e))}`);
  console.log('RESULT: These Turso values do NOT work (wrong token/URL or DB deleted). Regenerate in Turso dashboard.');
}
