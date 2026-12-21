import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { hashPassword } from '../src/lib/auth.js';

const serverDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function loadConfig(overrides = {}) {
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    DASHBOARD_PASSWORD_HASH: hashPassword('unit-test-password'),
    DASHBOARD_SESSION_SECRET: 'unit-test-secret-0123456789abcdef',
    PORT: '3001',
    IMMICH_MOUNT: '/mnt/immich-data',
    DOCKER_SERVICES: 'immich-server,immich-database,immich-redis,immich-machine-learning,ngrok',
    ...overrides,
  };
  const result = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', "import('./src/config.js').then(m => console.log(JSON.stringify(m.config)))"],
    { cwd: serverDir, env, encoding: 'utf8' },
  );
  const lastLine = result.stdout.trim().split(/\r?\n/).at(-1) || '';
  return { result, value: result.status === 0 ? JSON.parse(lastLine) : null };
}

test('Linux-style production environment parses correctly', () => {
  const { result, value } = loadConfig();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(value.immichMount, '/mnt/immich-data');
  assert.equal(value.immichPort, 2283);
  assert.deepEqual(value.dockerServices, [
    'immich-server',
    'immich-database',
    'immich-redis',
    'immich-machine-learning',
    'ngrok',
  ]);
  assert.equal(value.cookieSecure, false);
  assert.equal(value.isProduction, true);
  assert.equal(value.trustProxy, 'loopback');
});

test('restricted proxy trust values are accepted explicitly', () => {
  assert.equal(loadConfig({ TRUST_PROXY: 'loopback' }).value.trustProxy, 'loopback');
  assert.equal(loadConfig({ TRUST_PROXY: 'linklocal' }).value.trustProxy, 'linklocal');
  assert.equal(loadConfig({ TRUST_PROXY: 'false' }).value.trustProxy, false);
  assert.equal(loadConfig({ TRUST_PROXY: '' }).value.trustProxy, 'loopback');
});

test('broad or arbitrary proxy trust values are rejected at startup', () => {
  for (const value of ['true', '1', 'always', '192.0.2.1/24', 'loopback,127.0.0.1']) {
    const { result } = loadConfig({ TRUST_PROXY: value });
    assert.notEqual(result.status, 0, `expected rejection for ${value}`);
    assert.match(result.stderr, /Invalid TRUST_PROXY/);
  }
});

test('invalid container names are rejected at startup', () => {
  const { result } = loadConfig({ DOCKER_SERVICES: 'foo; rm -rf /' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid container name/);
});

test('production refuses to start without credentials', () => {
  const env = { ...process.env, NODE_ENV: 'production', DASHBOARD_PASSWORD_HASH: '', DASHBOARD_SESSION_SECRET: '' };
  const result = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', "import('./src/config.js')"],
    { cwd: serverDir, env, encoding: 'utf8' },
  );
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /required in production/);
});
