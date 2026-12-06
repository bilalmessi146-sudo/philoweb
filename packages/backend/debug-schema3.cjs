const { readFileSync } = require('fs');
const schemaPath = 'C:/Users/bilal/Documents/philo web 2 alpha/philo-corrector/packages/backend/src/db/schema.sql';
const schema = readFileSync(schemaPath, 'utf-8');
const statements = schema.split(';').map(s => s.trim()).filter(s => s.length > 0 && !s.startsWith('--'));
console.log('Number of statements:', statements.length);
statements.forEach((s, i) => {
  console.log(`--- Statement ${i} ---`);
  console.log(s);
  console.log('');
});