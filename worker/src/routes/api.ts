import { Hono } from 'hono';
import type { Env } from '../env';
import {
  clearSessionCookie,
  getSessionToken,
  requireAdmin,
  requireUser,
} from '../lib/auth';
import { buildAuthPayload, authJsonResponse } from '../lib/auth-response';
import { AppError, handleError } from '../lib/errors';
import { handleVoiceCommand } from '../ai/adapter';
import { createSession, revokeSession } from '../services/auth-service';
import {
  createContent,
  listAdminContent,
  listSavedItems,
  listTopics,
  publishContent,
  saveItem,
  updateContent,
} from '../services/content-service';
import { getTrafficContext, getWeatherContext } from '../services/context-provider';
import { reverseGeocode } from '../services/location-service';
import { generateFeed, getCurrentFeed } from '../services/feed-service';
import { getHistory, recordListenEvent } from '../services/listen-service';
import { endSession, getActiveSession, startSession } from '../services/session-service';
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
import { getR2Object } from '../services/media-service';
import { synthesizeVietnameseSpeech, ttsCacheKey, prepareVietnameseText } from '../ai/tts';
import { getClientIp, verifyTurnstile } from '../lib/middleware';
import { rateLimitAuth, rateLimitFeed, rateLimitTts, rateLimitVoice } from '../lib/rate-limit';
import { validateEmail, validateName, validatePassword, sanitizeText, parsePagination } from '../lib/validation';
import {
  demoDowngradeFree,
  demoUpgradePremium,
  getEntitlementsFromDb,
  listSubscriptionPlans,
} from '../services/subscription-service';
import { writeAuditLog, listAuditLogs } from '../services/audit-service';
import { trackEvent, getAnalyticsSummary } from '../services/analytics-service';
import { listJobsForContent } from '../services/job-service';

const api = new Hono<{ Bindings: Env }>();

api.onError((err, c) => handleError(c, err));

async function canAccessMediaKey(env: Env, key: string): Promise<boolean> {
  if (key.startsWith('tts/')) return true;
  const row = await env.DB.prepare(
    `SELECT id FROM content_items WHERE audio_r2_key = ? AND status = 'published'`
  )
    .bind(key)
    .first();
  return Boolean(row);
}

api.get('/api/health', (c) =>
  c.json({
    ok: true,
    environment: c.env.ENVIRONMENT,
    timestamp: new Date().toISOString(),
  })
);

api.get('/api/readiness', async (c) => {
  try {
    await c.env.DB.prepare(`SELECT 1`).first();
    const kvOk = c.env.CONFIG_KV ? true : false;
    const r2Ok = Boolean(c.env.AUDIO_BUCKET);
    const ready = kvOk && r2Ok;
    return c.json(
      {
        ready,
        checks: { d1: true, kv: kvOk, r2: r2Ok, ai: Boolean(c.env.AI), queue: Boolean(c.env.CONTENT_QUEUE) },
      },
      ready ? 200 : 503
    );
  } catch {
    return c.json({ ready: false, checks: { d1: false } }, 503);
  }
});

api.get('/api/media/*', async (c) => {
  await requireUser(c);
  const key = c.req.path.replace(/^\/api\/media\//, '');
  if (!key) throw new AppError(400, 'Missing media key');
  const decoded = decodeURIComponent(key);
  if (!(await canAccessMediaKey(c.env, decoded))) {
    throw new AppError(403, 'Không có quyền truy cập media này', 'MEDIA_FORBIDDEN');
  }
  const object = await getR2Object(c.env, decoded);
  if (!object) throw new AppError(404, 'Media not found');
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('Cache-Control', 'public, max-age=86400');
  return new Response(object.body, { headers });
});

api.post('/api/tts', async (c) => {
  const user = await requireUser(c);
  const rl = await rateLimitTts(c.env, user.id);
  if (!rl.allowed) throw new AppError(429, 'Quá nhiều yêu cầu TTS. Vui lòng thử lại sau.', 'RATE_LIMITED');

  const body = await c.req.json<{ text: string; cacheId?: string; engine?: string }>();
  if (!body?.text?.trim()) throw new AppError(400, 'text is required');

  const prepared = prepareVietnameseText(sanitizeText(body.text, 2000));
  const cacheId = body.cacheId ?? 'segment';
  const key = await ttsCacheKey(cacheId, prepared);

  const existing = await getR2Object(c.env, key);
  if (existing) {
    return c.json({
      url: `/api/media/${encodeURIComponent(key)}`,
      contentType: existing.httpMetadata?.contentType ?? 'audio/mpeg',
      cached: true,
    });
  }

  const result = await synthesizeVietnameseSpeech(c.env, prepared, cacheId);
  if (!result) {
    throw new AppError(503, 'Không tạo được giọng nói. Thử lại hoặc dùng giọng trình duyệt.', 'TTS_UNAVAILABLE');
  }

  return c.json({
    url: `/api/media/${encodeURIComponent(result.key)}`,
    contentType: result.contentType,
    cached: false,
  });
});

// Auth
api.post('/api/auth/signup', async (c) => {
  const ip = getClientIp(c);
  const rl = await rateLimitAuth(c.env, ip);
  if (!rl.allowed) throw new AppError(429, 'Quá nhiều yêu cầu. Vui lòng thử lại sau.', 'RATE_LIMITED');

  const body = await c.req.json<{ email: string; password: string; name: string; turnstileToken?: string }>();
  if (!body?.email || !body?.password || !body?.name) {
    throw new AppError(400, 'Email, mật khẩu và họ tên là bắt buộc');
  }

  await verifyTurnstile(c.env, body.turnstileToken, ip);
  const email = validateEmail(body.email);
  validatePassword(body.password, true);
  const name = validateName(body.name);

  const existing = await findUserByEmail(c.env, email);
  if (existing) throw new AppError(409, 'Email đã được đăng ký');

  const user = await createUser(c.env, { email, password: body.password, name });
  const token = await createSession(c.env, user.id);
  await trackEvent(c.env, { eventName: 'user_signed_up', userId: user.id });
  const payload = await buildAuthPayload(c.env, user, token);
  return authJsonResponse(c, payload, 201);
});

api.post('/api/auth/session', async (c) => {
  const ip = getClientIp(c);
  const rl = await rateLimitAuth(c.env, ip);
  if (!rl.allowed) throw new AppError(429, 'Quá nhiều yêu cầu. Vui lòng thử lại sau.', 'RATE_LIMITED');

  const body = await c.req.json<{ email: string; password: string; turnstileToken?: string }>();
  if (!body?.email || !body?.password) {
    throw new AppError(400, 'Email và mật khẩu là bắt buộc');
  }

  await verifyTurnstile(c.env, body.turnstileToken, ip);
  const email = validateEmail(body.email);
  const found = await findUserByEmail(c.env, email);
  if (!found || !(await verifyPassword(body.password, found.passwordHash))) {
    console.log(JSON.stringify({ level: 'warn', event: 'auth_failure', ip, email }));
    throw new AppError(401, 'Email hoặc mật khẩu không đúng');
  }
  const token = await createSession(c.env, found.id);
  const { passwordHash: _, ...user } = found;
  const payload = await buildAuthPayload(c.env, user, token);
  return authJsonResponse(c, payload, 200);
});

api.delete('/api/auth/session', async (c) => {
  const token = getSessionToken(c);
  if (token) await revokeSession(c.env, token);
  return c.json({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie() });
});

// Me & profile
api.get('/api/me', async (c) => {
  const user = await requireUser(c);
  const profile = await getProfile(c.env, user.id);
  const topicPreferences = await getTopicPreferences(c.env, user.id);
  const entitlements = profile ? await getEntitlements(profile, c.env, user.id) : null;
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

// Subscription & entitlements
api.get('/api/subscription/plans', async (c) => {
  await requireUser(c);
  const plans = await listSubscriptionPlans(c.env);
  return c.json({ plans });
});

api.get('/api/entitlements', async (c) => {
  const user = await requireUser(c);
  const profile = await getProfile(c.env, user.id);
  if (!profile) throw new AppError(404, 'Profile not found');
  const entitlements = await getEntitlementsFromDb(c.env, user.id, profile.premiumStatus);
  return c.json({ entitlements });
});

api.post('/api/subscription/upgrade', async (c) => {
  const user = await requireUser(c);
  await trackEvent(c.env, { eventName: 'premium_upgrade_started', userId: user.id });
  const entitlements = await demoUpgradePremium(c.env, user.id);
  await trackEvent(c.env, { eventName: 'premium_activated', userId: user.id, properties: { source: 'demo' } });
  return c.json({ entitlements, message: 'Premium activated (demo mode)' });
});

api.post('/api/subscription/downgrade', async (c) => {
  const user = await requireUser(c);
  const entitlements = await demoDowngradeFree(c.env, user.id);
  return c.json({ entitlements, message: 'Downgraded to Free (demo mode)' });
});

api.post('/api/subscription/webhook', async (c) => {
  // Placeholder for MoMo/VNPay/Stripe webhooks — verify signature in production
  return c.json({ received: true, status: 'not_implemented' }, 501);
});

// Drive sessions & feed
api.post('/api/session/start', async (c) => {
  const user = await requireUser(c);
  const rl = await rateLimitFeed(c.env, user.id);
  if (!rl.allowed) throw new AppError(429, 'Quá nhiều yêu cầu tạo feed. Vui lòng thử lại.', 'RATE_LIMITED');

  const profile = await getProfile(c.env, user.id);
  if (!profile) throw new AppError(404, 'Profile not found');
  const body = await c.req.json<{ city?: string; routeLabel?: string; mood: string; durationMinutes?: number }>();
  const entitlements = await getEntitlements(profile, c.env, user.id);
  const duration = Math.min(body.durationMinutes ?? profile.defaultDriveDurationMinutes, entitlements.maxSessionMinutes);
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
  await trackEvent(c.env, { eventName: 'drive_session_started', userId: user.id, sessionId: session.id });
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
  const rl = await rateLimitFeed(c.env, user.id);
  if (!rl.allowed) throw new AppError(429, 'Quá nhiều yêu cầu tạo feed.', 'RATE_LIMITED');

  const body = await c.req.json<{ sessionId: string; feedRound?: number }>();
  const profile = await getProfile(c.env, user.id);
  if (!profile) throw new AppError(404, 'Profile not found');
  const session = await c.env.DB.prepare(`SELECT * FROM drive_sessions WHERE id = ? AND user_id = ?`)
    .bind(body.sessionId, user.id)
    .first<Record<string, unknown>>();
  if (!session) throw new AppError(404, 'Session not found');
  const topicPreferences = await getTopicPreferences(c.env, user.id);
  const entitlements = await getEntitlements(profile, c.env, user.id);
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
    feedRound: body.feedRound ?? 1,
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
  if (body.eventType === 'play') {
    await trackEvent(c.env, { eventName: 'content_played', userId: user.id, sessionId: body.sessionId });
  }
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
  await trackEvent(c.env, { eventName: 'content_saved', userId: user.id, sessionId: body.sessionId });
  return c.json({ ok: true });
});

api.post('/api/content/skip', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json<{
    contentItemId: string;
    sessionId?: string;
    positionSeconds?: number;
    eventType?: 'skip' | 'complete';
  }>();
  const eventType = body.eventType === 'complete' ? 'complete' : 'skip';
  await recordListenEvent(c.env, {
    userId: user.id,
    sessionId: body.sessionId,
    contentItemId: body.contentItemId,
    eventType,
    positionSeconds: body.positionSeconds,
  });
  await trackEvent(c.env, {
    eventName: eventType === 'complete' ? 'content_completed' : 'content_skipped',
    userId: user.id,
    sessionId: body.sessionId,
  });
  return c.json({ ok: true });
});

api.get('/api/history', async (c) => {
  const user = await requireUser(c);
  const { limit, offset } = parsePagination(c);
  const history = await getHistory(c.env, user.id, limit, offset);
  const saved = await listSavedItems(c.env, user.id);
  return c.json({ ...history, saved, limit, offset });
});

api.delete('/api/history/saved/:contentItemId', async (c) => {
  const user = await requireUser(c);
  const contentItemId = c.req.param('contentItemId');
  await c.env.DB.prepare(`DELETE FROM saved_items WHERE user_id = ? AND content_item_id = ?`)
    .bind(user.id, contentItemId)
    .run();
  return c.json({ ok: true });
});

api.get('/api/weather-context', async (c) => {
  const user = await requireUser(c);
  const city = c.req.query('city') ?? 'TP.HCM';
  const weather = await getWeatherContext(c.env, city);
  await trackEvent(c.env, { eventName: 'weather_requested', userId: user.id });
  return c.json({ weather });
});

api.get('/api/traffic-context', async (c) => {
  const user = await requireUser(c);
  const city = c.req.query('city') ?? 'TP.HCM';
  const routeLabel = c.req.query('routeLabel');
  const traffic = await getTrafficContext(c.env, city, routeLabel);
  await trackEvent(c.env, { eventName: 'traffic_requested', userId: user.id });
  return c.json({ traffic });
});

api.get('/api/location/reverse', async (c) => {
  await requireUser(c);
  const lat = Number(c.req.query('lat'));
  const lng = Number(c.req.query('lng'));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new AppError(400, 'lat và lng là bắt buộc');
  }
  const result = await reverseGeocode(lat, lng);
  return c.json(result);
});

api.post('/api/voice-command', async (c) => {
  const user = await requireUser(c);
  const rl = await rateLimitVoice(c.env, user.id);
  if (!rl.allowed) throw new AppError(429, 'Quá nhiều lệnh giọng nói. Vui lòng thử lại.', 'RATE_LIMITED');

  const body = await c.req.json<{ command: string; sessionId?: string; mood?: string }>();
  const command = sanitizeText(body.command, 500);
  const result = await handleVoiceCommand(c.env, command, {
    mood: (body.mood as never) ?? 'calm',
    sessionId: body.sessionId,
  });
  await trackEvent(c.env, { eventName: 'voice_command_used', userId: user.id, sessionId: body.sessionId, properties: { action: result.action } });
  if (result.action === 'end_session' && body.sessionId) {
    await endSession(c.env, body.sessionId, user.id);
    await trackEvent(c.env, { eventName: 'session_completed', userId: user.id, sessionId: body.sessionId });
  }
  return c.json({ result });
});

api.post('/api/session/end', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json<{ sessionId: string }>();
  const session = await endSession(c.env, body.sessionId, user.id);
  await trackEvent(c.env, { eventName: 'session_completed', userId: user.id, sessionId: body.sessionId });
  return c.json({ session });
});

api.post('/api/feedback', async (c) => {
  const user = await requireUser(c);
  const body = await c.req.json<{ message: string; category?: string }>();
  const message = sanitizeText(body.message, 1000);
  if (!message) throw new AppError(400, 'Message required');
  await trackEvent(c.env, {
    eventName: 'feedback_submitted',
    userId: user.id,
    properties: { category: body.category ?? 'general', messageLength: message.length },
  });
  return c.json({ ok: true, message: 'Cảm ơn phản hồi của bạn.' });
});

// Admin
api.get('/api/admin/content', async (c) => {
  await requireAdmin(c);
  const items = await listAdminContent(c.env);
  return c.json({ items });
});

api.post('/api/admin/content', async (c) => {
  const admin = await requireAdmin(c);
  const body = await c.req.json();
  const item = await createContent(c.env, body);
  await c.env.CONTENT_QUEUE.send({ contentItemId: item.id, action: 'summarize' } satisfies ContentQueueMessage);
  await writeAuditLog(c.env, {
    actorUserId: admin.id,
    action: 'content.create',
    resourceType: 'content_item',
    resourceId: item.id,
    ipAddress: getClientIp(c),
  });
  return c.json({ item }, 201);
});

api.put('/api/admin/content/:id', async (c) => {
  const admin = await requireAdmin(c);
  const body = await c.req.json();
  const item = await updateContent(c.env, c.req.param('id'), body);
  await writeAuditLog(c.env, {
    actorUserId: admin.id,
    action: 'content.update',
    resourceType: 'content_item',
    resourceId: item.id,
    ipAddress: getClientIp(c),
  });
  return c.json({ item });
});

api.post('/api/admin/content/:id/publish', async (c) => {
  const admin = await requireAdmin(c);
  const id = c.req.param('id');
  const item = await publishContent(c.env, id);
  await c.env.CONTENT_QUEUE.send({ contentItemId: id, action: 'summarize' } satisfies ContentQueueMessage);
  await c.env.CONTENT_QUEUE.send({ contentItemId: id, action: 'generate_audio' } satisfies ContentQueueMessage);
  await writeAuditLog(c.env, {
    actorUserId: admin.id,
    action: 'content.publish',
    resourceType: 'content_item',
    resourceId: id,
    ipAddress: getClientIp(c),
  });
  return c.json({ item });
});

api.get('/api/admin/content/:id/jobs', async (c) => {
  await requireAdmin(c);
  const jobs = await listJobsForContent(c.env, c.req.param('id'));
  return c.json({ jobs });
});

api.get('/api/admin/campaigns', async (c) => {
  await requireAdmin(c);
  const { results } = await c.env.DB.prepare(`SELECT * FROM sponsor_campaigns ORDER BY start_date DESC`).all();
  return c.json({ campaigns: results ?? [] });
});

api.post('/api/admin/campaigns', async (c) => {
  const admin = await requireAdmin(c);
  const body = await c.req.json();
  const id = `campaign_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO sponsor_campaigns (id, name, sponsor_name, target_topic_id, content_item_id, status, start_date, end_date, frequency_cap, target_city, target_driver_type)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
      body.frequencyCap ?? 1,
      body.targetCity ?? null,
      body.targetDriverType ?? null
    )
    .run();
  await writeAuditLog(c.env, {
    actorUserId: admin.id,
    action: 'campaign.create',
    resourceType: 'sponsor_campaign',
    resourceId: id,
    ipAddress: getClientIp(c),
  });
  return c.json({ id }, 201);
});

api.get('/api/admin/users', async (c) => {
  await requireAdmin(c);
  const { limit, offset } = parsePagination(c);
  const { results } = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.role, u.created_at, p.premium_status, p.city
     FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id
     ORDER BY u.created_at DESC LIMIT ? OFFSET ?`
  )
    .bind(limit, offset)
    .all();
  return c.json({ users: results ?? [], limit, offset });
});

api.get('/api/admin/audit-logs', async (c) => {
  await requireAdmin(c);
  const { limit, offset } = parsePagination(c);
  const logs = await listAuditLogs(c.env, limit, offset);
  return c.json({ logs, limit, offset });
});

api.get('/api/admin/analytics', async (c) => {
  await requireAdmin(c);
  const summary = await getAnalyticsSummary(c.env);
  return c.json({ summary });
});

export { api };
