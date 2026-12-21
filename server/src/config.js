import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { hashPassword } from './lib/auth.js';

const here = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(here, '../.env');
if (existsSync(envPath)) dotenv.config({ path: envPath, quiet: true });

const isProduction = process.env.NODE_ENV === 'production';

function intEnv(name, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Invalid ${name}: expected an integer between ${min} and ${max}`);
  }
  return value;
}

function boolEnv(name, fallback = false) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(raw.trim().toLowerCase());
}

/**
 * Express `trust proxy` accepts several formats, including a boolean `true`
 * which trusts the entire forwarded chain. Only explicit, narrow policies are
 * allowed here so a misconfigured value cannot silently broaden trust.
 */
function trustProxyEnv() {
  const raw = process.env.TRUST_PROXY;
  if (raw === undefined || raw.trim() === '') return 'loopback';
  const value = raw.trim().toLowerCase();
  const allowed = new Set(['false', 'loopback', 'linklocal', 'uniquelocal']);
  if (!allowed.has(value)) {
    throw new Error(
      `Invalid TRUST_PROXY: ${raw}. Use one of: ${[...allowed].join(', ')}. ` +
        'Do not use "true" or a numeric hop count; they trust more of the forwarded chain.',
    );
  }
  return value === 'false' ? false : value;
}

function urlEnv(name, fallback) {
  const raw = process.env[name] || fallback;
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported protocol');
    return url.toString().replace(/\/+$/, '');
  } catch {
    throw new Error(`Invalid ${name}: expected an http(s) URL`);
  }
}

function servicesEnv() {
  const raw = process.env.DOCKER_SERVICES || 'immich-server,immich-database,immich-redis,immich-machine-learning,ngrok';
  const names = raw
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  for (const name of names) {
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(name)) {
      throw new Error(`Invalid container name in DOCKER_SERVICES: ${name}`);
    }
  }
  return [...new Set(names)];
}

let passwordHash = process.env.DASHBOARD_PASSWORD_HASH || '';
let sessionSecret = process.env.DASHBOARD_SESSION_SECRET || '';
let bootstrapPassword = null;

if (!passwordHash || !sessionSecret) {
  if (isProduction) {
    throw new Error(
      'DASHBOARD_PASSWORD_HASH and DASHBOARD_SESSION_SECRET are required in production. ' +
        'Generate them with: npm run hash-password (interactive, no-echo prompt)',
    );
  }
  if (!passwordHash) {
    bootstrapPassword = randomBytes(12).toString('base64url');
    passwordHash = hashPassword(bootstrapPassword);
  }
  if (!sessionSecret) sessionSecret = randomBytes(32).toString('hex');
  console.warn('[WARN] Development auth fallback active. Set server/.env for stable credentials.');
  if (bootstrapPassword) console.warn(`[WARN] Temporary development password: ${bootstrapPassword}`);
}

export const config = Object.freeze({
  version: '1.0.0',
  isProduction,
  port: intEnv('PORT', 3001, { min: 1, max: 65535 }),
  host: process.env.HOST || '127.0.0.1',
  // Production topology: ngrok -> loopback nginx -> loopback Express.
  // Trusting only the loopback hop keeps req.ip tied to nginx-validated hops.
  trustProxy: trustProxyEnv(),
  passwordHash,
  sessionSecret,
  cookieSecure: boolEnv('COOKIE_SECURE', false),
  sessionHours: intEnv('SESSION_HOURS', 12, { min: 1, max: 168 }),
  immichMount: process.env.IMMICH_MOUNT || '/mnt/immich-data',
  immichHost: process.env.IMMICH_HOST || '127.0.0.1',
  immichPort: intEnv('IMMICH_PORT', 2283, { min: 1, max: 65535 }),
  immichPublicUrl: urlEnv('IMMICH_PUBLIC_URL', 'https://unirradiative-unpliably-exie.ngrok-free.dev/'),
  ngrokMetricsUrl: urlEnv('NGROK_METRICS_URL', 'http://127.0.0.1:4040'),
  ngrokPublicUrl: urlEnv('NGROK_PUBLIC_URL', 'https://unirradiative-unpliably-exie.ngrok-free.dev/'),
  dockerServices: servicesEnv(),
  dockerContainerPrefix: process.env.DOCKER_CONTAINER_PREFIX || '',
  statsCacheMs: intEnv('STATS_CACHE_MS', 4000, { min: 500, max: 60000 }),
  requestTimeoutMs: intEnv('REQUEST_TIMEOUT_MS', 2500, { min: 200, max: 15000 }),
  logLevel: process.env.LOG_LEVEL || 'info',
});
