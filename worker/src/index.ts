import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Env } from './env';
import { api } from './routes/api';
import { handleQueueBatch } from './queue-consumer';
import type { ContentQueueMessage } from './env';

const app = new Hono<{ Bindings: Env }>();

app.use(
  '/api/*',
  cors({
    origin: (origin) => origin ?? '*',
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: true,
  })
);

app.route('/', api);

/** SPA + static assets — API handled by run_worker_first /api/* */
app.get('*', async (c) => {
  const url = new URL(c.req.url);
  if (url.pathname.startsWith('/api/')) {
    return c.notFound();
  }
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.json({
    name: 'DriveWave API',
    hint: 'Build web app (npm run build -w web) for SPA assets',
    health: '/api/health',
  });
});

export default {
  fetch: app.fetch,
  async queue(batch: MessageBatch<ContentQueueMessage>, env: Env) {
    await handleQueueBatch(batch, env);
  },
};
