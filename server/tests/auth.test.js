import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLoginThrottle,
  createSessionToken,
  hashPassword,
  parseCookies,
  verifyPassword,
  verifySessionToken,
} from '../src/lib/auth.js';

test('password hashing verifies correct password and rejects wrong password', () => {
  const hash = hashPassword('correct-horse-battery-staple');
  assert.equal(verifyPassword('correct-horse-battery-staple', hash), true);
  assert.equal(verifyPassword('wrong-password', hash), false);
  assert.equal(verifyPassword('correct-horse-battery-staple', 'not-a-hash'), false);
});

test('session tokens verify with the same secret and expire', () => {
  const secret = 'test-secret';
  const token = createSessionToken(secret, 1);
  assert.equal(verifySessionToken(secret, token), true);
  assert.equal(verifySessionToken('other-secret', token), false);
  assert.equal(verifySessionToken(secret, `${token}tampered`), false);
  assert.equal(verifySessionToken(secret, 'garbage'), false);
});

test('cookies are parsed including url-encoded values', () => {
  const cookies = parseCookies('theme=dark; immich_dashboard_session=abc%2Fdef; empty=');
  assert.equal(cookies.theme, 'dark');
  assert.equal(cookies.immich_dashboard_session, 'abc/def');
  assert.equal(cookies.empty, '');
});

test('login throttle blocks after maximum attempts and resets on success', () => {
  const throttle = createLoginThrottle({ maxAttempts: 2, windowMs: 60_000 });
  assert.equal(throttle.check('ip').allowed, true);
  throttle.fail('ip');
  throttle.fail('ip');
  assert.equal(throttle.check('ip').allowed, false);
  throttle.reset('ip');
  assert.equal(throttle.check('ip').allowed, true);
});
