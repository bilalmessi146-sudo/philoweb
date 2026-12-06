import { open } from 'sqlite';
import sqlite3 from 'sqlite3';
import { readFileSync } from 'fs';

const DB_PATH = 'C:/Users/bilal/Documents/philo web 2 alpha/philo-corrector/packages/backend/data/philo-corrector.db';
const schemaPath = 'C:/Users/bilal/Documents/philo web 2 alpha/philo-corrector/packages/backend/src/db/schema.sql';
const schema = readFileSync(schemaPath, 'utf-8');

const statements = schema
  .split(';')
  .map(s => s.trim())
  .filter(s => s.length > 0 && !s.startsWith('--'));

console.log('Number of statements:', statements.length);
statements.forEach((s, i) => {
  console.log(`--- Statement ${i} ---`);
  console.log(s.substring(0, 200));
  console.log('...');
});