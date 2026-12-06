const { readFileSync } = require('fs');
const schemaPath = 'C:/Users/bilal/Documents/philo web 2 alpha/philo-corrector/packages/backend/src/db/schema.sql';
const schema = readFileSync(schemaPath, 'utf-8');
console.log('Full schema length:', schema.length);
const statements = schema.split(';');
console.log('Raw split count:', statements.length);
statements.forEach((s, i) => {
  const trimmed = s.trim();
  if (trimmed.length > 0 && !trimmed.startsWith('--')) {
    console.log(`--- Statement ${i} (kept) ---`);
    console.log(trimmed.substring(0, 100));
  } else if (trimmed.length > 0) {
    console.log(`--- Statement ${i} (filtered: comment) ---`);
  } else {
    console.log(`--- Statement ${i} (filtered: empty) ---`);
  }
});