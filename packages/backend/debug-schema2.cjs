const { readFileSync } = require('fs');
const schemaPath = 'C:/Users/bilal/Documents/philo web 2 alpha/philo-corrector/packages/backend/src/db/schema.sql';
const schema = readFileSync(schemaPath, 'utf-8');
console.log('Full schema length:', schema.length);
console.log('First 3000 chars:');
console.log(schema.substring(0, 3000));