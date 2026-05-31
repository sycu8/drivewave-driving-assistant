import type { Env } from '../env';

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds?: number;
}

/** KV sliding-window rate limiter */
export async function checkRateLimit(
  env: Env,
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const now = Math.floor(Date.now() / 1000);
  const bucket = `rl:${key}:${Math.floor(now / windowSeconds)}`;

  const current = await env.CONFIG_KV.get(bucket);
  const count = current ? parseInt(current, 10) : 0;

  if (count >= limit) {
    const retryAfterSeconds = windowSeconds - (now % windowSeconds);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  await env.CONFIG_KV.put(bucket, String(count + 1), { expirationTtl: windowSeconds + 5 });
  return { allowed: true, remaining: limit - count - 1 };
}

export async function rateLimitAuth(env: Env, ip: string): Promise<RateLimitResult> {
  return checkRateLimit(env, `auth:${ip}`, 10, 60);
}

export async function rateLimitTts(env: Env, userId: string): Promise<RateLimitResult> {
  return checkRateLimit(env, `tts:${userId}`, 20, 60);
}

export async function rateLimitFeed(env: Env, userId: string): Promise<RateLimitResult> {
  return checkRateLimit(env, `feed:${userId}`, 5, 60);
}

export async function rateLimitVoice(env: Env, userId: string): Promise<RateLimitResult> {
  return checkRateLimit(env, `voice:${userId}`, 30, 60);
}
