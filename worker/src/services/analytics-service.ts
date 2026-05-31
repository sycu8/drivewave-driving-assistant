import type { AnalyticsEventName } from '@drivewave/shared';
import type { Env } from '../env';
import { createId } from '../lib/id';

export async function trackEvent(
  env: Env,
  input: {
    eventName: AnalyticsEventName;
    userId?: string;
    sessionId?: string;
    properties?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    await env.DB.prepare(
      `INSERT INTO analytics_events (id, user_id, event_name, properties_json, session_id)
       VALUES (?, ?, ?, ?, ?)`
    )
      .bind(
        createId('evt'),
        input.userId ?? null,
        input.eventName,
        input.properties ? JSON.stringify(input.properties) : null,
        input.sessionId ?? null
      )
      .run();
  } catch (e) {
    console.error(JSON.stringify({ level: 'warn', msg: 'analytics_track_failed', event: input.eventName }));
  }
}

export async function getAnalyticsSummary(env: Env) {
  const signup = await env.DB.prepare(
    `SELECT COUNT(*) as cnt FROM analytics_events WHERE event_name = 'user_signed_up'`
  ).first<{ cnt: number }>();

  const sessions = await env.DB.prepare(
    `SELECT COUNT(*) as cnt FROM analytics_events WHERE event_name = 'drive_session_started'`
  ).first<{ cnt: number }>();

  const feeds = await env.DB.prepare(
    `SELECT COUNT(*) as cnt FROM analytics_events WHERE event_name = 'feed_generated'`
  ).first<{ cnt: number }>();

  return {
    signups: signup?.cnt ?? 0,
    driveSessions: sessions?.cnt ?? 0,
    feedsGenerated: feeds?.cnt ?? 0,
  };
}
