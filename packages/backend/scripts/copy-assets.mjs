import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(packageRoot, 'src', 'db', 'schema.sql');
const destination = join(packageRoot, 'dist', 'db', 'schema.sql');

mkdirSync(dirname(destination), { recursive: true });
cpSync(source, destination);
console.log('Copied src/db/schema.sql to dist/db/schema.sql');
