import type { Env } from '../env';
import { getR2Object, putR2Object } from '../services/media-service';

export interface TtsResult {
  key: string;
  contentType: string;
  bytes: Uint8Array;
}

/** v2 = Priya voice + sentence-safe trim */
const TTS_VERSION = 'v2';
const INWORLD_MINI = 'inworld/tts-1.5-mini';
const VI_VOICE = 'Priya';

export async function ttsCacheKey(id: string, text: string): Promise<string> {
  const normalized = prepareVietnameseText(text);
  const data = new TextEncoder().encode(`${TTS_VERSION}:${id}:${normalized}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `tts/${hex.slice(0, 24)}.mp3`;
}

/** Trim to full sentences, max ~450 chars — avoids mid-sentence cut-off */
export function prepareVietnameseText(text: string): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (trimmed.length <= 450) return trimmed;

  const chunk = trimmed.slice(0, 450);
  const lastStop = Math.max(
    chunk.lastIndexOf('.'),
    chunk.lastIndexOf('!'),
    chunk.lastIndexOf('?'),
    chunk.lastIndexOf('。')
  );
  if (lastStop > 80) return chunk.slice(0, lastStop + 1).trim();
  return chunk.trim();
}

export async function synthesizeVietnameseSpeech(
  env: Env,
  text: string,
  cacheId: string
): Promise<TtsResult | null> {
  const prepared = prepareVietnameseText(text);
  if (!prepared) return null;

  const key = await ttsCacheKey(cacheId, prepared);
  const cached = await getR2Object(env, key);
  if (cached) {
    return {
      key,
      contentType: cached.httpMetadata?.contentType ?? 'audio/mpeg',
      bytes: new Uint8Array(await cached.arrayBuffer()),
    };
  }

  const bytes =
    (await tryInworldTts(env, prepared)) ??
    (await tryAiGatewayTts(env, prepared));

  if (!bytes?.length) return null;

  await putR2Object(env, key, bytes, 'audio/mpeg');
  return { key, contentType: 'audio/mpeg', bytes };
}

async function tryInworldTts(env: Env, text: string): Promise<Uint8Array | null> {
  if (!env.AI) return null;
  try {
    const raw = await env.AI.run(INWORLD_MINI, {
      text,
      output_format: 'mp3',
      voice_id: VI_VOICE,
      temperature: 0.85,
      timestamp_type: 'none',
      speaking_rate: 0.95,
      apply_text_normalization: true,
    });
    return await extractAudioBytes(raw);
  } catch (e) {
    console.warn('Inworld TTS failed', e);
    return null;
  }
}

async function tryAiGatewayTts(env: Env, text: string): Promise<Uint8Array | null> {
  const accountId = env.CF_ACCOUNT_ID;
  const gatewayId = env.AI_GATEWAY_ID;
  const token = env.AI_GATEWAY_TOKEN ?? env.CF_API_TOKEN;
  if (!accountId || !gatewayId || !token) return null;

  const url = `https://gateway.ai.cloudflare.com/v1/${accountId}/${gatewayId}/workers-ai/${INWORLD_MINI}`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        output_format: 'mp3',
        voice_id: VI_VOICE,
        temperature: 0.85,
        timestamp_type: 'none',
        speaking_rate: 0.95,
      }),
    });
    if (!res.ok) return null;
    return await extractAudioBytes(await res.json());
  } catch (e) {
    console.warn('AI Gateway TTS failed', e);
    return null;
  }
}

async function extractAudioBytes(raw: unknown): Promise<Uint8Array | null> {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const nested = obj.result as Record<string, unknown> | undefined;
  const audioUrl =
    (typeof obj.audio === 'string' && obj.audio.startsWith('http') ? obj.audio : null) ??
    (typeof nested?.audio === 'string' && nested.audio.startsWith('http') ? nested.audio : null);

  if (audioUrl) {
    const res = await fetch(audioUrl);
    if (res.ok) return new Uint8Array(await res.arrayBuffer());
  }

  const b64 = typeof obj.audio === 'string' && !obj.audio.startsWith('http') ? obj.audio : null;
  if (b64) return decodeBase64(b64);

  return null;
}

function decodeBase64(b64: string): Uint8Array {
  const binary = atob(b64.replace(/^data:audio\/\w+;base64,/, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
