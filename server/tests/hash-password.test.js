import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyPassword } from '../src/lib/auth.js';

const serverDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const script = resolve(serverDir, 'scripts/hash-password.js');

function run(input, args = []) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: serverDir,
    input,
    encoding: 'utf8',
  });
}

function parseEnvironment(stdout) {
  const lines = stdout.trim().split(/\r?\n/);
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^DASHBOARD_PASSWORD_HASH=/);
  assert.match(lines[1], /^DASHBOARD_SESSION_SECRET=/);
  return {
    hash: lines[0].slice('DASHBOARD_PASSWORD_HASH='.length),
    secret: lines[1].slice('DASHBOARD_SESSION_SECRET='.length),
  };
}

test('successful generation prints only environment variables and preserves hash format', () => {
  const password = 'Marker-9f4c2a7b-LongEnough';
  const result = run(`${password}\n${password}\n`);

  assert.equal(result.status, 0, result.stderr);
  const { hash, secret } = parseEnvironment(result.stdout);
  assert.match(hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.match(secret, /^[0-9a-f]{64}$/);
  assert.equal(verifyPassword(password, hash), true);
  assert.equal(verifyPassword(`${password}-wrong`, hash), false);
  assert.equal(`${result.stdout}\n${result.stderr}`.includes(password), false);
});

test('password confirmation mismatch is rejected without revealing input', () => {
  const first = 'Mismatch-First-Value-123';
  const second = 'Mismatch-Second-Value-456';
  const result = run(`${first}\n${second}\n`);

  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Passwords do not match/);
  assert.equal(`${result.stdout}\n${result.stderr}`.includes(first), false);
  assert.equal(`${result.stdout}\n${result.stderr}`.includes(second), false);
});

test('passwords shorter than eight characters are rejected', () => {
  const password = 'short';
  const result = run(`${password}\n${password}\n`);

  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /at least 8 characters/);
  assert.equal(`${result.stdout}\n${result.stderr}`.includes(password), false);
});

test('empty input is rejected', () => {
  const result = run('\n\n');

  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Password is required/);
});

test('Ctrl+C is handled cleanly with cancellation exit code', () => {
  const result = run('\u0003\n');

  assert.equal(result.status, 130);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Cancelled/);
  assert.doesNotMatch(result.stderr, /Stack|at async|TypeError/);
});

test('command-line password arguments are rejected', () => {
  const password = 'Argument-Should-Never-Be-Used';
  const result = run('', [password]);

  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /arguments are not accepted/i);
  assert.equal(`${result.stdout}\n${result.stderr}`.includes(password), false);
});
