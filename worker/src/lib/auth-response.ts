import type { Context } from 'hono';
import type { Env } from '../env';
import { getProfile, getTopicPreferences, getEntitlements } from '../services/user-service';
import { getActiveSession } from '../services/session-service';
import { setSessionCookie } from './auth';
import type { User } from '@drivewave/shared';

export async function buildAuthPayload(env: Env, user: User, token: string) {
  const profile = await getProfile(env, user.id);
  const topicPreferences = await getTopicPreferences(env, user.id);
  const entitlements = profile ? await getEntitlements(profile, env, user.id) : null;
  const activeSession = await getActiveSession(env, user.id);
  return { user, token, profile, topicPreferences, entitlements, activeSession };
}

export function authJsonResponse(
  c: Context<{ Bindings: Env }>,
  payload: Awaited<ReturnType<typeof buildAuthPayload>>,
  status: 200 | 201 = 200
) {
  return c.json(payload, status, { 'Set-Cookie': setSessionCookie(payload.token) });
}
