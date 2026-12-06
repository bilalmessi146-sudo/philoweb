import { open } from 'sqlite';
import sqlite3 from 'sqlite3';
import { join } from 'path';

const DB_PATH = "C:/Users/bilal/Documents/philo web 2 alpha/philo-corrector/packages/backend/data/philo-corrector.db";

async function test() {
  const db = await open({ filename: DB_PATH, driver: sqlite3.Database });
  
  const tables = await db.all("SELECT name FROM sqlite_master WHERE type='table'");
  console.log('Tables:', JSON.stringify(tables, null, 2));
  
  await db.close();
}

test();