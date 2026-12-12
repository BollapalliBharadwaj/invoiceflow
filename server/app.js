import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { config, requireSecret } from './config/env.js';
import { rows } from './config/db.js';
import { api } from './routes/api.js';
import { mcpEndpoint } from './mcp/endpoint.js';
import { fail, safeError } from './middleware/errors.js';
export function createApp() {
  requireSecret();
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.proxyHops);
  app.use(helmet({ referrerPolicy: { policy: 'no-referrer' } }));
  app.use((r, s, next) => {
    const origin = r.get('Origin');
    if (origin && origin !== config.client && origin !== config.server) fail(403, 'Origin is not permitted.');
    s.set('Cache-Control', 'no-store');
    next();
  });
  app.use(
    cors({
      origin: config.client,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type', 'MCP-Protocol-Version'],
    }),
  );
  app.get('/health', async (_r, s) => {
    try {
      await rows('SELECT 1');
      s.json({ status: 'ok', database: 'ready' });
    } catch {
      s.status(503).json({ status: 'unavailable' });
    }
  });
  app.use(
    rateLimit({
      windowMs: 60000,
      limit: 300,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Request limit reached. Retry in a minute.' },
    }),
  );
  app.use(express.json({ limit: '256kb' }));
  app.all('/mcp', mcpEndpoint);
  app.use('/api', api);
  app.use((_r, s) => s.status(404).json({ error: 'Endpoint not found.' }));
  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err);
    const safe = safeError(err);
    res.status(safe.status).json({ error: safe.message });
  });
  return app;
}
