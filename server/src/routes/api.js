import { Router } from 'express';
import { config } from '../config.js';
import { collectSystem } from '../collectors/system.js';
import { collectStorage } from '../collectors/storage.js';
import { collectDockerServices } from '../collectors/docker.js';
import { collectNgrok } from '../collectors/ngrok.js';
import { collectImmich } from '../collectors/immich.js';
import { createCache } from '../lib/cache.js';
import {
  clearSessionCookie,
  createLoginThrottle,
  createSessionToken,
  sessionCookie,
  tokenFromRequest,
  verifyPassword,
  verifySessionToken,
} from '../lib/auth.js';

const router = Router();
const cache = createCache(config.statsCacheMs);
const throttle = createLoginThrottle();

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const collect = (key, fn) => cache.get(key, fn);

function gather() {
  return Promise.all([
    collect('system', collectSystem),
    collect('storage', collectStorage),
    collect('docker', collectDockerServices),
    collect('ngrok', collectNgrok),
    collect('immich', collectImmich),
  ]).then(([system, storage, docker, ngrok, immich]) => ({ system, storage, docker, ngrok, immich }));
}

function overviewFrom(data) {
  const { system, storage, docker, ngrok, immich } = data;
  const items = docker.services.map((service) => ({
    id: service.id,
    name: service.name,
    status: service.status,
  }));
  items.push({ id: 'dashboard', name: 'Dashboard Backend', status: 'healthy' });
  items.push({
    id: 'ngrok',
    name: 'ngrok',
    status: ngrok.status === 'connected' ? 'healthy' : ngrok.status === 'disconnected' ? 'stopped' : 'unknown',
  });

  return {
    timestamp: new Date().toISOString(),
    server: {
      status: system.available ? 'online' : 'offline',
      hostname: system.system.hostname,
      uptimeSeconds: system.system.uptimeSeconds,
      os: system.system.os,
    },
    cpu: system.cpu,
    memory: system.memory,
    storage,
    network: system.network,
    services: {
      running: items.filter((service) => ['running', 'healthy'].includes(service.status)).length,
      total: items.length,
      items,
    },
    immich: {
      available: immich.status !== 'unavailable',
      status: immich.status,
      version: immich.version,
      publicUrl: immich.publicUrl,
    },
    ngrok: { status: ngrok.status, publicUrl: ngrok.publicUrl },
  };
}

function servicesFrom(data) {
  const { docker, ngrok } = data;
  const services = docker.services.map((service) => ({
    ...service,
    kind: 'docker',
    lastUpdate: docker.timestamp,
    detail: service.detail || 'No status information available',
  }));

  services.push({
    id: 'dashboard',
    name: 'Dashboard Backend',
    kind: 'backend',
    status: 'healthy',
    detail: `Running for ${Math.floor(process.uptime())} seconds`,
    container: null,
    lastUpdate: new Date().toISOString(),
  });

  services.push({
    id: 'ngrok',
    name: 'ngrok',
    kind: 'tunnel',
    status: ngrok.status === 'connected' ? 'running' : ngrok.status === 'disconnected' ? 'stopped' : 'unknown',
    detail: ngrok.reason || (ngrok.publicUrl ? 'Active HTTPS tunnel' : 'No public URL reported'),
    container: null,
    lastUpdate: ngrok.timestamp,
  });

  return {
    timestamp: new Date().toISOString(),
    available: docker.available,
    reason: docker.reason || null,
    services,
  };
}

function meta() {
  return {
    name: 'Immich-Dashboard',
    version: config.version,
    node: process.version,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

function isLoopbackAddress(value) {
  const address = String(value).trim().toLowerCase().replace(/^::ffff:/, '');
  return address === '::1' || /^127\./.test(address);
}

function clientKey(req) {
  // nginx appends its loopback peer to X-Forwarded-For. With TRUST_PROXY=loopback,
  // req.ips still exposes that suffix, so remove trusted loopback hops first.
  // The remaining rightmost address is the client nginx observed; a spoofed
  // left-hand prefix cannot replace the login-throttle identity.
  const chain = Array.isArray(req.ips) ? [...req.ips] : [];
  while (chain.length && isLoopbackAddress(chain.at(-1))) chain.pop();
  return chain.at(-1) || req.ip || req.socket?.remoteAddress || 'unknown';
}

function requireAuth(req, res, next) {
  const token = tokenFromRequest(req);
  if (!verifySessionToken(config.sessionSecret, token)) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  req.sessionToken = token;
  next();
}

router.post('/auth/login', (req, res) => {
  const key = clientKey(req);
  const limit = throttle.check(key);
  if (!limit.allowed) {
    const seconds = Math.ceil(limit.retryAfterMs / 1000);
    res.set('Retry-After', String(seconds));
    return res.status(429).json({ error: `Too many attempts. Try again in ${seconds} seconds.` });
  }

  const password = req.body?.password;
  if (typeof password !== 'string' || password.length === 0 || password.length > 200) {
    throttle.fail(key);
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  if (!verifyPassword(password, config.passwordHash)) {
    throttle.fail(key);
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  throttle.reset(key);
  const token = createSessionToken(config.sessionSecret, config.sessionHours);
  res.setHeader(
    'Set-Cookie',
    sessionCookie(token, { secure: config.cookieSecure, maxAgeHours: config.sessionHours }),
  );
  res.json({ authenticated: true });
});

router.post('/auth/logout', (req, res) => {
  res.setHeader('Set-Cookie', clearSessionCookie({ secure: config.cookieSecure }));
  res.json({ authenticated: false });
});

router.get('/auth/session', (req, res) => {
  const token = tokenFromRequest(req);
  const valid = verifySessionToken(config.sessionSecret, token);
  let expiresAt = null;
  if (valid) {
    try {
      expiresAt = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString()).exp * 1000;
    } catch {
      expiresAt = null;
    }
  }
  res.json({ authenticated: valid, expiresAt });
});

router.use(requireAuth);

router.get('/meta', (req, res) => res.json(meta()));

router.get(
  '/snapshot',
  asyncRoute(async (req, res) => {
    const data = await gather();
    res.json({
      ...overviewFrom(data),
      system: data.system,
      servicesDetail: servicesFrom(data),
      immichDetail: data.immich,
      meta: meta(),
    });
  }),
);

router.get(
  '/overview',
  asyncRoute(async (req, res) => res.json(overviewFrom(await gather()))),
);

router.get(
  '/system',
  asyncRoute(async (req, res) => {
    const system = await collect('system', collectSystem);
    res.json({ ...system, node: process.version, dashboardUptimeSeconds: Math.floor(process.uptime()) });
  }),
);

router.get(
  '/storage',
  asyncRoute(async (req, res) =>
    res.json({ ...(await collect('storage', collectStorage)), configuredMount: config.immichMount }),
  ),
);

router.get(
  '/services',
  asyncRoute(async (req, res) => res.json(servicesFrom(await gather()))),
);

router.get(
  '/immich',
  asyncRoute(async (req, res) => res.json((await gather()).immich)),
);

export default router;
