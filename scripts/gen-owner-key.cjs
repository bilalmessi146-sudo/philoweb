// One-off helper: generate the owner passcode + its PBKDF2 hash.
// Usage: node scripts/gen-owner-key.cjs
const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let passcode = 'PHILO';
for (let group = 0; group < 4; group += 1) {
  passcode += '-';
  for (let i = 0; i < 4; i += 1) passcode += ALPHABET[crypto.randomInt(ALPHABET.length)];
}

const salt = crypto.randomBytes(16);
const hash = crypto.pbkdf2Sync(passcode, salt, 100000, 32, 'sha256');
console.log('PASSCODE=' + passcode);
console.log('HASH=pbkdf2$sha256$100000$' + salt.toString('base64') + '$' + hash.toString('base64'));
