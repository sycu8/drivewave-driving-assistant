import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Env } from './env';
import { api } from './routes/api';
import { handleQueueBatch } from './queue-consumer';
import type { ContentQueueMessage } from './env';
import { loadRuntimeConfig, isOriginAllowed } from './lib/config';
import {
  loggingMiddleware,
  requestContextMiddleware,
  securityHeadersMiddleware,
} from './lib/middleware';

const app = new Hono<{ Bindings: Env }>();

app.use('*', requestContextMiddleware);
app.use('*', securityHeadersMiddleware);
app.use('*', loggingMiddleware);

app.use('/api/*', async (c, next) => {
  const config = loadRuntimeConfig(c.env);
  const corsMiddleware = cors({
    origin: (origin) => (isOriginAllowed(origin, config) ? origin : config.allowedOrigins[0] ?? ''),
    allowHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: true,
  });
  return corsMiddleware(c, next);
});

app.route('/', api);

app.all('*', async (c) => {
  const url = new URL(c.req.url);
  if (url.pathname.startsWith('/api/')) {
    return c.notFound();
  }
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    return c.notFound();
  }
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.json({
    name: 'DriveWave API',
    hint: 'Build web app (npm run build -w web) for SPA assets',
    health: '/api/health',
    readiness: '/api/readiness',
  });
});

export default {
  fetch: app.fetch,
  async queue(batch: MessageBatch<ContentQueueMessage>, env: Env) {
    await handleQueueBatch(batch, env);
  },
};
