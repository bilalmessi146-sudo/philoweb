import { open } from 'sqlite';
import sqlite3 from 'sqlite3';
import { readFileSync } from 'fs';

const DB_PATH = 'C:/Users/bilal/Documents/philo web 2 alpha/philo-corrector/packages/backend/data/philo-corrector.db';
const schemaPath = 'C:/Users/bilal/Documents/philo web 2 alpha/philo-corrector/packages/backend/src/db/schema.sql';
const schema = readFileSync(schemaPath, 'utf-8');

async function test() {
  const db = await open({ filename: DB_PATH, driver: sqlite3.Database });
  
  // Execute the entire schema at once - SQLite supports multiple statements in exec()
  try {
    await db.exec(schema);
    console.log('Schema executed successfully');
  } catch (e) {
    console.log('Error executing schema:', e.message);
  }
  
  const tables = await db.all("SELECT name FROM sqlite_master WHERE type='table'");
  console.log('Tables:', JSON.stringify(tables, null, 2));
  
  await db.close();
}

test();