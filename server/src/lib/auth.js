import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const COOKIE_NAME = 'immich_dashboard_session';
const ALGORITHM = 'scrypt';
const KEY_LENGTH = 64;

/** Hash a password with scrypt. Format: scrypt$<saltHex>$<hashHex> */
export function hashPassword(password, salt = randomBytes(16)) {
  const saltHex = Buffer.isBuffer(salt) ? salt.toString('hex') : salt;
  const derived = scryptSync(password, saltHex, KEY_LENGTH).toString('hex');
  return `${ALGORITHM}$${saltHex}$${derived}`;
}

export function verifyPassword(password, encoded) {
  try {
    const [algorithm, saltHex, hashHex] = String(encoded).split('$');
    if (algorithm !== ALGORITHM || !saltHex || !hashHex) return false;
    const expected = Buffer.from(hashHex, 'hex');
    const actual = scryptSync(password, saltHex, expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

export function createSessionToken(secret, hours = 12) {
  const payload = {
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + hours * 3600,
    nonce: randomBytes(12).toString('hex'),
  };
  const body = base64url(JSON.stringify(payload));
  const signature = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${signature}`;
}

export function verifySessionToken(secret, token) {
  try {
    if (typeof token !== 'string') return false;
    const [body, signature] = token.split('.');
    if (!body || !signature) return false;
    const expected = createHmac('sha256', secret).update(body).digest('base64url');
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return typeof payload.exp === 'number' && payload.exp > Date.now() / 1000;
  } catch {
    return false;
  }
}

export function parseCookies(header = '') {
  const result = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    let value = part.slice(index + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

export function sessionCookie(token, { secure = false, maxAgeHours = 12 } = {}) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/dashboard',
    `Max-Age=${Math.round(maxAgeHours * 3600)}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie({ secure = false } = {}) {
  const parts = [`${COOKIE_NAME}=`, 'HttpOnly', 'SameSite=Strict', 'Path=/dashboard', 'Max-Age=0'];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function tokenFromRequest(req) {
  return parseCookies(req.headers.cookie)[COOKIE_NAME];
}

/** In-memory throttling for login attempts. Keyed by IP only; never stores passwords. */
export function createLoginThrottle({ maxAttempts = 8, windowMs = 15 * 60 * 1000 } = {}) {
  const records = new Map();

  function prune(now) {
    for (const [key, record] of records) {
      if (record.resetAt <= now) records.delete(key);
    }
  }

  return {
    check(key) {
      const now = Date.now();
      prune(now);
      const record = records.get(key);
      if (!record) return { allowed: true, remaining: maxAttempts };
      if (record.count >= maxAttempts) {
        return { allowed: false, retryAfterMs: record.resetAt - now };
      }
      return { allowed: true, remaining: maxAttempts - record.count };
    },
    fail(key) {
      const now = Date.now();
      const record = records.get(key);
      if (!record || record.resetAt <= now) {
        records.set(key, { count: 1, resetAt: now + windowMs });
      } else {
        record.count += 1;
      }
    },
    reset(key) {
      records.delete(key);
    },
  };
}
