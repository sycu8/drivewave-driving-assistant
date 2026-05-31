import type { Context, Next } from 'hono';
import type { Env } from '../env';
import { loadRuntimeConfig } from './config';
import { AppError } from './errors';

export const REQUEST_ID_HEADER = 'X-Request-Id';

export async function requestContextMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
  const requestId = c.req.header(REQUEST_ID_HEADER) ?? crypto.randomUUID();
  c.set('requestId', requestId);
  c.header(REQUEST_ID_HEADER, requestId);
  await next();
}

export async function securityHeadersMiddleware(c: Context, next: Next) {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'geolocation=(), microphone=(self)');
  c.header('X-XSS-Protection', '0');
}

export async function loggingMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  const requestId = c.get('requestId') as string;
  console.log(
    JSON.stringify({
      level: 'info',
      requestId,
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: ms,
      environment: c.env.ENVIRONMENT,
    })
  );
}

export function getClientIp(c: Context): string {
  return c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ?? 'unknown';
}

export async function verifyTurnstile(env: Env, token: string | undefined, ip: string): Promise<void> {
  const config = loadRuntimeConfig(env);
  if (!config.turnstileEnabled) return;
  if (!token) throw new AppError(400, 'Xác minh bot là bắt buộc', 'TURNSTILE_REQUIRED');

  const form = new FormData();
  form.append('secret', config.turnstileSecretKey!);
  form.append('response', token);
  form.append('remoteip', ip);

  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: form,
  });
  const data = (await res.json()) as { success: boolean };
  if (!data.success) throw new AppError(400, 'Xác minh bot thất bại', 'TURNSTILE_FAILED');
}
