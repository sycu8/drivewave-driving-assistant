import type { Context } from 'hono';
import type { Env } from '../env';
import type { User, UserRole } from '@drivewave/shared';
import { hashToken } from './crypto';
import { mapUser } from './mappers';

const SESSION_COOKIE = 'dw_session';
const SESSION_DAYS = 14;
const MAX_SESSIONS_PER_USER = 5;

const ADMIN_ROLES: UserRole[] = ['admin', 'content_admin', 'super_admin'];

export function isAdminRole(role: UserRole): boolean {
  return ADMIN_ROLES.includes(role);
}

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
  if (!isAdminRole(user.role)) throw new Error('FORBIDDEN');
  return user;
}

export async function requireSuperAdmin(c: Context<{ Bindings: Env }>): Promise<User> {
  const user = await requireUser(c);
  if (user.role !== 'super_admin' && user.role !== 'admin') throw new Error('FORBIDDEN');
  return user;
}

export function setSessionCookie(token: string, secure = true): string {
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const secureFlag = secure ? '; Secure' : '';
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secureFlag}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function sessionExpiry(): string {
  const d = new Date();
  d.setDate(d.getDate() + SESSION_DAYS);
  return d.toISOString();
}

export async function pruneOldSessions(env: Env, userId: string): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT id FROM sessions WHERE user_id = ? ORDER BY created_at DESC`
  )
    .bind(userId)
    .all<{ id: string }>();

  const sessions = results ?? [];
  if (sessions.length <= MAX_SESSIONS_PER_USER) return;

  const toDelete = sessions.slice(MAX_SESSIONS_PER_USER).map((s) => s.id);
  for (const id of toDelete) {
    await env.DB.prepare(`DELETE FROM sessions WHERE id = ?`).bind(id).run();
  }
}

export { MAX_SESSIONS_PER_USER };
