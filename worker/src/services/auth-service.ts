import type { Env } from '../env';
import { hashToken } from '../lib/crypto';
import { createId } from '../lib/id';
import { pruneOldSessions } from '../lib/auth';

export async function createSession(env: Env, userId: string): Promise<string> {
  await pruneOldSessions(env, userId);

  const token = crypto.randomUUID() + crypto.randomUUID();
  const tokenHash = await hashToken(token);
  const id = createId('sess');
  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, datetime('now', '+14 days'))`
  )
    .bind(id, userId, tokenHash)
    .run();

  return token;
}

export async function revokeSession(env: Env, token: string): Promise<void> {
  const tokenHash = await hashToken(token);
  await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(tokenHash).run();
}

export async function revokeAllUserSessions(env: Env, userId: string): Promise<void> {
  await env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(userId).run();
}
