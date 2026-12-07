// Diagnostic: test the Gemini API key + models from the local .env file.
// Prints only statuses and sanitized errors — never the key itself.
// Run: node scripts/test-gemini-key.mjs
import { readFileSync } from 'node:fs';

const envPath = new URL('../.env', import.meta.url);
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

const apiKey = readVar('GEMINI_API_KEY').trim();
const envModel = readVar('GEMINI_MODEL').trim();

function sanitize(text) {
  return String(text)
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[KEY]')
    .replace(/AQ\.[0-9A-Za-z_-]{10,}/g, '[KEY]')
    .slice(0, 300);
}

if (!apiKey) {
  console.log('RESULT: GEMINI_API_KEY is empty/missing in .env');
  process.exit(1);
}

console.log(`Key present: length=${apiKey.length}, prefix=${apiKey.slice(0, 3)}...`);
console.log(`GEMINI_MODEL in .env: ${envModel || '(not set)'}`);

const candidates = Array.from(new Set([
  envModel || 'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
].filter(Boolean)));

function extractText(result) {
  if (typeof result.output_text === 'string' && result.output_text.trim()) return result.output_text.trim();
  return (result.steps || [])
    .filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content || [])
    .filter((c) => c.type === 'text')
    .map((c) => c.text || '')
    .join('')
    .trim();
}

for (const model of candidates) {
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'Api-Revision': '2026-05-20',
      },
      body: JSON.stringify({ model, input: 'أجب بكلمة واحدة فقط: نعم', store: false }),
      signal: AbortSignal.timeout(30_000),
    });
    let result = {};
    try { result = await response.json(); } catch {}
    if (response.ok) {
      console.log(`model=${model} status=200 OK output=${JSON.stringify(sanitize(extractText(result)).slice(0, 120))}`);
    } else {
      console.log(`model=${model} status=${response.status} error=${sanitize(result.error?.message || 'unknown')}`);
    }
  } catch (error) {
    console.log(`model=${model} NETWORK_ERROR ${sanitize(error instanceof Error ? error.message : String(error))}`);
  }
}
console.log('DONE');
