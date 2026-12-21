import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../src/lib/auth.js';

const serverDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const webDist = resolve(serverDir, '../web/dist');
const indexPath = resolve(webDist, 'index.html');
const testPassword = 'integration-test-password';

let createdDist = false;
let createdIndex = false;

if (!existsSync(webDist)) {
  mkdirSync(webDist, { recursive: true });
  createdDist = true;
}
if (!existsSync(indexPath)) {
  writeFileSync(
    indexPath,
    '<!doctype html><html><body><div id="root"></div></body></html>',
    'utf8',
  );
  createdIndex = true;
}

process.env.NODE_ENV = 'test';
process.env.TRUST_PROXY = 'loopback';
process.env.DASHBOARD_PASSWORD_HASH = hashPassword(testPassword);
process.env.DASHBOARD_SESSION_SECRET = randomBytes(32).toString('hex');
process.env.COOKIE_SECURE = '0';

const { app } = await import('../src/index.js');

let server;
let baseUrl;

before(async () => {
  server = await new Promise((resolvePromise) => {
    const listener = app.listen(0, '127.0.0.1', () => resolvePromise(listener));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolvePromise) => server.close(resolvePromise));
  if (createdIndex) rmSync(indexPath, { force: true });
  if (createdDist) rmSync(webDist, { recursive: true, force: true });
});

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const text = await response.text();
  let body = text;
  try {
    body = JSON.parse(text);
  } catch {
    // Keep the raw text for HTML assertions.
  }
  return { response, body, text };
}

function jsonPost(body, headers = {}) {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  };
}

function cookieValue(setCookie) {
  return setCookie.split(';')[0];
}

test('GET /dashboard/health is unauthenticated and minimal', async () => {
  const { response, body } = await request('/dashboard/health');
  assert.equal(response.status, 200);
  assert.deepEqual(body, { status: 'ok' });
});

test('login, session, protected API, logout and static routing work together', async () => {
  const unauthenticated = await request('/dashboard/api/snapshot');
  assert.equal(unauthenticated.response.status, 401);

  const beforeLogin = await request('/dashboard/api/auth/session');
  assert.deepEqual(beforeLogin.body, { authenticated: false, expiresAt: null });

  const wrong = await request('/dashboard/api/auth/login', jsonPost({ password: 'wrong-password' }));
  assert.equal(wrong.response.status, 401);

  const login = await request('/dashboard/api/auth/login', jsonPost({ password: testPassword }));
  assert.equal(login.response.status, 200);
  assert.deepEqual(login.body, { authenticated: true });
  const setCookie = login.response.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  assert.match(setCookie, /Path=\/dashboard/);

  const cookie = cookieValue(setCookie);
  const session = await request('/dashboard/api/auth/session', { headers: { cookie } });
  assert.equal(session.body.authenticated, true);
  assert.equal(typeof session.body.expiresAt, 'number');

  const meta = await request('/dashboard/api/meta', { headers: { cookie } });
  assert.equal(meta.response.status, 200);
  assert.equal(meta.body.name, 'Immich-Dashboard');

  const logout = await request('/dashboard/api/auth/logout', { method: 'POST', headers: { cookie } });
  assert.equal(logout.response.status, 200);
  assert.match(logout.response.headers.get('set-cookie'), /Max-Age=0/);

  const spa = await request('/dashboard/settings');
  assert.equal(spa.response.status, 200);
  assert.match(spa.response.headers.get('content-type') || '', /text\/html/);
  assert.match(spa.text, /<div id="root"><\/div>/);

  const dotfile = await request('/dashboard/.env');
  assert.equal(dotfile.response.status, 404);
});

test('login throttling uses the trusted proxy identity, not a spoofed prefix', async () => {
  const blockedIdentity = '198.51.100.10';
  const blockedChain = `${blockedIdentity}, 127.0.0.1`;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const result = await request(
      '/dashboard/api/auth/login',
      jsonPost({ password: 'wrong-password' }, { 'x-forwarded-for': blockedChain }),
    );
    assert.equal(result.response.status, 401);
  }

  const blocked = await request(
    '/dashboard/api/auth/login',
    jsonPost({ password: testPassword }, { 'x-forwarded-for': blockedChain }),
  );
  assert.equal(blocked.response.status, 429);
  assert.match(blocked.response.headers.get('retry-after') || '', /^\d+$/);

  const differentClient = await request(
    '/dashboard/api/auth/login',
    jsonPost(
      { password: 'wrong-password' },
      { 'x-forwarded-for': '203.0.113.20, 127.0.0.1' },
    ),
  );
  assert.equal(differentClient.response.status, 401);

  const spoofedPrefix = await request(
    '/dashboard/api/auth/login',
    jsonPost(
      { password: 'wrong-password' },
      { 'x-forwarded-for': `${blockedIdentity}, 203.0.113.30, 127.0.0.1` },
    ),
  );
  assert.equal(spoofedPrefix.response.status, 401);
});
