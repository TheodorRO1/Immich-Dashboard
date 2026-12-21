import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { setLogLevel, logger } from './lib/logger.js';
import apiRouter from './routes/api.js';

setLogLevel(config.logLevel);

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '../../web/dist');

const app = express();
app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: config.isProduction
      ? {
          useDefaults: true,
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:'],
            fontSrc: ["'self'", 'data:'],
            connectSrc: ["'self'"],
            objectSrc: ["'none'"],
            frameAncestors: ["'none'"],
            upgradeInsecureRequests: null,
          },
        }
      : false,
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }),
);

app.use(express.json({ limit: '8kb' }));

// Minimal liveness probe for process supervisors. Intentionally contains no
// statistics, environment data, paths, Docker details or authentication state.
app.get('/dashboard/health', (req, res) => res.status(200).json({ status: 'ok' }));

app.use('/dashboard/api', apiRouter);
app.use('/dashboard/api', (req, res) => res.status(404).json({ error: 'Endpoint not found' }));

// Defense in depth: never let dotfiles or sensitive paths reach static/SPA handling.
app.use('/dashboard', (req, res, next) => {
  const pathname = req.originalUrl.split('?')[0];
  if (pathname.split('/').some((segment) => segment.startsWith('.'))) {
    return res.status(404).end();
  }
  next();
});

if (existsSync(dist)) {
  app.use(
    '/dashboard',
    express.static(dist, {
      index: false,
      dotfiles: 'deny',
      maxAge: config.isProduction ? '1h' : 0,
    }),
  );
  app.get('/dashboard/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(resolve(dist, 'index.html'));
  });
  app.get('/dashboard', (req, res) => res.sendFile(resolve(dist, 'index.html')));
} else {
  logger.warn('Frontend build not found. Run `npm run build` or use `npm run dev`.');
}

app.get('/', (req, res) => res.redirect(302, '/dashboard'));

app.use((error, req, res, next) => {
  logger.error('Request failed:', error?.message || error);
  if (res.headersSent) return next(error);
  if (req.path.startsWith('/api/')) return res.status(500).json({ error: 'Internal server error' });
  res.status(500).send('Internal server error');
});

export function startServer() {
  const server = app.listen(config.port, config.host, () => {
    logger.info(`Immich-Dashboard backend listening on http://${config.host}:${config.port}/dashboard`);
  });

  function shutdown() {
    logger.info('Shutting down backend');
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  }

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  return server;
}

export { app };

const invokedDirectly =
  process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) startServer();
