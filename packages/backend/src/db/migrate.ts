import { initializeDatabase, seedDatabase, closeDatabase } from './index.js';

async function runMigration() {
  console.log('Running database migration...');

  try {
    await initializeDatabase();
    await seedDatabase();
    console.log('Migration completed successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await closeDatabase();
  }
}

runMigration();