import type { Context } from 'hono';
import type { Env } from '../env';
import { hashToken } from './crypto';
import { mapUser } from './mappers';
import type { User } from '@drivewave/shared';

const SESSION_COOKIE = 'dw_session';
const SESSION_DAYS = 14;

export function getSessionToken(c: Context): string | null {
  const auth = c.req.header('Authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7);
  const cookie = c.req.header('Cookie') ?? '';
  const match = cookie.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
  return match?.[1] ?? null;
}

export async function getCurrentUser(c: Context<{ Bindings: Env }>): Promise<User | null> {
  const token = getSessionToken(c);
  if (!token) return null;
  const tokenHash = await hashToken(token);
  const row = await c.env.DB.prepare(
    `SELECT u.* FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
  )
    .bind(tokenHash)
    .first<Record<string, unknown>>();
  return row ? mapUser(row) : null;
}

export async function requireUser(c: Context<{ Bindings: Env }>): Promise<User> {
  const user = await getCurrentUser(c);
  if (!user) throw new Error('UNAUTHORIZED');
  return user;
}

export async function requireAdmin(c: Context<{ Bindings: Env }>): Promise<User> {
  const user = await requireUser(c);
  if (user.role !== 'admin') throw new Error('FORBIDDEN');
  return user;
}

export function setSessionCookie(token: string): string {
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function sessionExpiry(): string {
  const d = new Date();
  d.setDate(d.getDate() + SESSION_DAYS);
  return d.toISOString();
}
