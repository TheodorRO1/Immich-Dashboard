import { randomBytes } from 'node:crypto';
import { hashPassword } from '../src/lib/auth.js';

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error('Usage: npm run hash-password -- "a-strong-password-of-8-plus-chars"');
  process.exit(1);
}

console.log('DASHBOARD_PASSWORD_HASH=' + hashPassword(password));
console.log('DASHBOARD_SESSION_SECRET=' + randomBytes(32).toString('hex'));
