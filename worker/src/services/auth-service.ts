import type { Env } from '../env';
import { hashToken } from '../lib/crypto';
import { createId } from '../lib/id';

export async function createSession(env: Env, userId: string): Promise<string> {
  const token = crypto.randomUUID() + crypto.randomUUID();
  const tokenHash = await hashToken(token);
  const id = createId('sess');
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 14);

  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`
  )
    .bind(id, userId, tokenHash, expiresAt.toISOString())
    .run();

  return token;
}

export async function revokeSession(env: Env, token: string): Promise<void> {
  const tokenHash = await hashToken(token);
  await env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(tokenHash).run();
}
