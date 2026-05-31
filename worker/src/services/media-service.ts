import type { Env } from '../env';
import { synthesizeVietnameseSpeech } from '../ai/tts';

export function mediaUrl(key: string): string {
  return `/api/media/${encodeURIComponent(key)}`;
}

export async function getR2Object(env: Env, key: string): Promise<R2ObjectBody | null> {
  return env.AUDIO_BUCKET.get(key);
}

export async function putR2Object(
  env: Env,
  key: string,
  body: ArrayBuffer | Uint8Array | string,
  contentType: string
): Promise<void> {
  await env.AUDIO_BUCKET.put(key, body, {
    httpMetadata: { contentType },
  });
}

/** Generate Vietnamese speech via Workers AI and store in R2. */
export async function generateAndStoreSpeech(
  env: Env,
  contentItemId: string,
  text: string
): Promise<string | null> {
  const result = await synthesizeVietnameseSpeech(env, text, contentItemId);
  return result?.key ?? null;
}
