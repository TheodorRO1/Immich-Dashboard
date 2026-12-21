import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { hashPassword } from '../src/lib/auth.js';

const serverDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// dotenv only fills keys that are absent from process.env. Supplying every key
// the config loader reads keeps local server/.env development values (such as
// TRUST_PROXY=false) out of these production-configuration tests.
const productionTestEnv = {
  NODE_ENV: 'production',
  PORT: '3001',
  HOST: '127.0.0.1',
  TRUST_PROXY: 'loopback',
  DASHBOARD_PASSWORD_HASH: hashPassword('unit-test-password'),
  DASHBOARD_SESSION_SECRET: 'unit-test-secret-0123456789abcdef',
  COOKIE_SECURE: 'false',
  SESSION_HOURS: '12',
  IMMICH_MOUNT: '/mnt/immich-data',
  IMMICH_HOST: '127.0.0.1',
  IMMICH_PORT: '2283',
  IMMICH_PUBLIC_URL: 'https://example.invalid/immich',
  NGROK_METRICS_URL: 'http://127.0.0.1:4040',
  NGROK_PUBLIC_URL: 'https://example.invalid/dashboard',
  DOCKER_SERVICES: 'immich-server,immich-database,immich-redis,immich-machine-learning,ngrok',
  DOCKER_CONTAINER_PREFIX: '',
  STATS_CACHE_MS: '4000',
  REQUEST_TIMEOUT_MS: '2500',
  LOG_LEVEL: 'info',
};

function loadConfig(overrides = {}) {
  const env = {
    ...process.env,
    ...productionTestEnv,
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
