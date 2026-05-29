import { Hono } from 'hono';
import type { Env } from '../env';
import {
  clearSessionCookie,
  getCurrentUser,
  requireAdmin,
  requireUser,
  setSessionCookie,
} from '../lib/auth';
import { AppError, handleError } from '../lib/errors';
import { handleVoiceCommand } from '../ai/adapter';
import { createSession, revokeSession } from '../services/auth-service';
import {
  createContent,
  getContentById,
  listAdminContent,
  listSavedItems,
  listTopics,
  publishContent,
  saveItem,
  updateContent,
} from '../services/content-service';
import { getTrafficContext, getWeatherContext } from '../services/context-provider';
import { generateFeed, getCurrentFeed } from '../services/feed-service';
import { getHistory, recordListenEvent } from '../services/listen-service';
import {
  endSession,
  getActiveSession,
  startSession,
} from '../services/session-service';
import {
  createUser,
  findUserByEmail,
  getEntitlements,
  getProfile,
  getTopicPreferences,
  setTopicPreferences,
  updateProfile,
} from '../services/user-service';
import { verifyPassword } from '../lib/crypto';
import type { ContentQueueMessage } from '../env';

const api = new Hono<{ Bindings: Env }>();

api.onError((err, c) => handleError(c, err));

api.get('/api/health', (c) =>
  c.json({ ok: true, environment: c.env.ENVIRONMENT, mockWeatherTraffic: c.env.MOCK_WEATHER_TRAFFIC })
);

// Auth
api.post('/api/auth/signup', async (c) => {
  const body = await c.req.json<{ email: string; password: string; name: string }>();
  if (!body.email || !body.password || !body.name) {
    throw new AppError(400, 'email, password, and name are required');
  }
  const existing = await findUserByEmail(c.env, body.email);
  if (existing) throw new AppError(409, 'Email already registered');
  const user = await createUser(c.env, body);
  const token = await createSession(c.env, user.id);
  return c.json(
    { user, token },
    201,
    { 'Set-Cookie': setSessionCookie(token) }
  );
});

api.post('/api/auth/session', async (c) => {
  const body = await c.req.json<{ email: string; password: string }>();
  const found = await findUserByEmail(c.env, body.email);
  if (!found || !(await verifyPassword(body.password, found.passwordHash))) {
    throw new AppError(401, 'Invalid email or password');
  }
  const token = await createSession(c.env, found.id);
  const { passwordHash: _, ...user } = found;
  return c.json({ user, token }, 200, { 'Set-Cookie': setSessionCookie(token) });
});

api.delete('/api/auth/session', async (c) => {
  const user = await getCurrentUser(c);
  const auth = c.req.header('Authorization');
  const token = auth?.startsWith('Bearer ') ? auth.slice(7) : null;
  if (token) await revokeSession(c.env, token);
  return c.json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() });
});

// Me
api.get('/api/me', async (c) => {
  const user = await requireUser(c);
  const profile = await getProfile(c.env, user.id);
  const topicPreferences = await getTopicPreferences(c.env, user.id);
  const entitlements = profile ? getEntitlements(profile) : null;
  const activeSession = await getActiveSession(c.env, user.id);
  return c.json({ user, profile, topicPreferences, entitlements, activeSession });
});

api.put('/api/me/profile', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json();
  const profile = await updateProfile(c.env, user.id, body);
  return c.json({ profile });
});

api.get('/api/topics', async (c) => {
  const topics = await listTopics(c.env);
  return c.json({ topics });
});

api.put('/api/me/preferences', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json<{ topicPreferences: { topicId: string; weight: number }[] }>();
  await setTopicPreferences(c.env, user.id, body.topicPreferences ?? []);
  const topicPreferences = await getTopicPreferences(c.env, user.id);
  return c.json({ topicPreferences });
});

// Sessions & feed
api.post('/api/session/start', async (c) => {
  const user = await requireUser(c);
  const profile = await getProfile(c.env, user.id);
  if (!profile) throw new AppError(404, 'Profile not found');
  const body = await c.req.json<{
    city?: string;
    routeLabel?: string;
    mood: string;
    durationMinutes?: number;
  }>();
  const entitlements = getEntitlements(profile);
  const duration = Math.min(
    body.durationMinutes ?? profile.defaultDriveDurationMinutes,
    entitlements.maxSessionMinutes
  );
  const session = await startSession(c.env, user.id, {
    city: body.city ?? profile.city ?? 'TP.HCM',
    routeLabel: body.routeLabel,
    mood: body.mood as never,
    durationMinutes: duration,
  });
  const topicPreferences = await getTopicPreferences(c.env, user.id);
  const feed = await generateFeed(c.env, {
    sessionId: session.id,
    userId: user.id,
    profile,
    mood: session.mood,
    city: session.city ?? 'TP.HCM',
    routeLabel: session.routeLabel,
    durationMinutes: session.durationMinutes,
    topicPreferences,
    entitlements,
  });
  return c.json({ session, feed });
});

api.get('/api/feed/current', async (c) => {
  const user = await requireUser(c);
  const sessionId = c.req.query('sessionId');
  if (!sessionId) throw new AppError(400, 'sessionId required');
  const feed = await getCurrentFeed(c.env, sessionId, user.id);
  return c.json({ feed });
});

api.post('/api/feed/generate', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json<{ sessionId: string }>();
  const profile = await getProfile(c.env, user.id);
  if (!profile) throw new AppError(404, 'Profile not found');
  const session = await c.env.DB.prepare(
    `SELECT * FROM drive_sessions WHERE id = ? AND user_id = ?`
  )
    .bind(body.sessionId, user.id)
    .first<Record<string, unknown>>();
  if (!session) throw new AppError(404, 'Session not found');
  const topicPreferences = await getTopicPreferences(c.env, user.id);
  const entitlements = getEntitlements(profile);
  const feed = await generateFeed(c.env, {
    sessionId: body.sessionId,
    userId: user.id,
    profile,
    mood: String(session.mood) as never,
    city: String(session.city ?? profile.city ?? 'TP.HCM'),
    routeLabel: session.route_label ? String(session.route_label) : null,
    durationMinutes: Number(session.duration_minutes),
    topicPreferences,
    entitlements,
  });
  return c.json({ feed });
});

api.post('/api/listen-events', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json<{
    sessionId?: string;
    contentItemId?: string;
    eventType: string;
    positionSeconds?: number;
  }>();
  const event = await recordListenEvent(c.env, {
    userId: user.id,
    sessionId: body.sessionId,
    contentItemId: body.contentItemId,
    eventType: body.eventType as never,
    positionSeconds: body.positionSeconds,
  });
  return c.json({ event });
});

api.post('/api/content/save', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json<{ contentItemId: string; sessionId?: string }>();
  await saveItem(c.env, user.id, body.contentItemId);
  await recordListenEvent(c.env, {
    userId: user.id,
    sessionId: body.sessionId,
    contentItemId: body.contentItemId,
    eventType: 'save',
  });
  return c.json({ ok: true });
});

api.post('/api/content/skip', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json<{ contentItemId: string; sessionId?: string; positionSeconds?: number }>();
  await recordListenEvent(c.env, {
    userId: user.id,
    sessionId: body.sessionId,
    contentItemId: body.contentItemId,
    eventType: 'skip',
    positionSeconds: body.positionSeconds,
  });
  return c.json({ ok: true });
});

api.get('/api/history', async (c) => {
  const user = await requireUser(c);
  const history = await getHistory(c.env, user.id);
  const saved = await listSavedItems(c.env, user.id);
  return c.json({ ...history, saved });
});

api.get('/api/weather-context', async (c) => {
  await requireUser(c);
  const city = c.req.query('city') ?? 'TP.HCM';
  const weather = await getWeatherContext(c.env, city);
  return c.json({ weather });
});

api.get('/api/traffic-context', async (c) => {
  await requireUser(c);
  const city = c.req.query('city') ?? 'TP.HCM';
  const routeLabel = c.req.query('routeLabel');
  const traffic = await getTrafficContext(c.env, city, routeLabel);
  return c.json({ traffic });
});

api.post('/api/voice-command', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json<{ command: string; sessionId?: string; mood?: string }>();
  const result = await handleVoiceCommand(c.env, body.command, {
    mood: (body.mood as never) ?? 'calm',
    sessionId: body.sessionId,
  });
  if (result.action === 'end_session' && body.sessionId) {
    await endSession(c.env, body.sessionId, user.id);
  }
  return c.json({ result });
});

api.post('/api/session/end', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json<{ sessionId: string }>();
  const session = await endSession(c.env, body.sessionId, user.id);
  return c.json({ session });
});

// Admin
api.get('/api/admin/content', async (c) => {
  await requireAdmin(c);
  const items = await listAdminContent(c.env);
  return c.json({ items });
});

api.post('/api/admin/content', async (c) => {
  await requireAdmin(c);
  const body = await c.req.json();
  const item = await createContent(c.env, body);
  await c.env.CONTENT_QUEUE.send({ contentItemId: item.id, action: 'summarize' } satisfies ContentQueueMessage);
  return c.json({ item }, 201);
});

api.put('/api/admin/content/:id', async (c) => {
  await requireAdmin(c);
  const body = await c.req.json();
  const item = await updateContent(c.env, c.req.param('id'), body);
  return c.json({ item });
});

api.post('/api/admin/content/:id/publish', async (c) => {
  await requireAdmin(c);
  const item = await publishContent(c.env, c.req.param('id'));
  return c.json({ item });
});

api.get('/api/admin/campaigns', async (c) => {
  await requireAdmin(c);
  const { results } = await c.env.DB.prepare(`SELECT * FROM sponsor_campaigns ORDER BY start_date DESC`).all();
  return c.json({ campaigns: results ?? [] });
});

api.post('/api/admin/campaigns', async (c) => {
  await requireAdmin(c);
  const body = await c.req.json();
  const id = `campaign_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO sponsor_campaigns (id, name, sponsor_name, target_topic_id, content_item_id, status, start_date, end_date, frequency_cap)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      body.name,
      body.sponsorName,
      body.targetTopicId ?? null,
      body.contentItemId ?? null,
      body.status ?? 'draft',
      body.startDate ?? null,
      body.endDate ?? null,
      body.frequencyCap ?? 1
    )
    .run();
  return c.json({ id }, 201);
});

export { api };
