import type { DriveSession, Mood } from '@drivewave/shared';
import type { Env } from '../env';
import { createId } from '../lib/id';
import { mapSession } from '../lib/mappers';

export async function startSession(
  env: Env,
  userId: string,
  input: { city?: string; routeLabel?: string; mood: Mood; durationMinutes: number }
): Promise<DriveSession> {
  const active = await getActiveSession(env, userId);
  if (active) {
    await endSession(env, active.id, userId);
  }

  const id = createId('session');
  await env.DB.prepare(
    `INSERT INTO drive_sessions (id, user_id, city, route_label, mood, duration_minutes)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(id, userId, input.city ?? null, input.routeLabel ?? null, input.mood, input.durationMinutes)
    .run();
  const row = await env.DB.prepare(`SELECT * FROM drive_sessions WHERE id = ?`).bind(id).first();
  return mapSession(row as Record<string, unknown>);
}

export async function getSession(env: Env, sessionId: string, userId: string): Promise<DriveSession | null> {
  const row = await env.DB.prepare(
    `SELECT * FROM drive_sessions WHERE id = ? AND user_id = ?`
  )
    .bind(sessionId, userId)
    .first();
  return row ? mapSession(row as Record<string, unknown>) : null;
}

export async function endSession(env: Env, sessionId: string, userId: string): Promise<DriveSession | null> {
  await env.DB.prepare(
    `UPDATE drive_sessions SET ended_at = datetime('now') WHERE id = ? AND user_id = ?`
  )
    .bind(sessionId, userId)
    .run();
  return getSession(env, sessionId, userId);
}

export async function getActiveSession(env: Env, userId: string): Promise<DriveSession | null> {
  const row = await env.DB.prepare(
    `SELECT * FROM drive_sessions WHERE user_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1`
  )
    .bind(userId)
    .first();
  return row ? mapSession(row as Record<string, unknown>) : null;
}
