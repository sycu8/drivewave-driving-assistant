export interface Env {
  ENVIRONMENT: string;
  MOCK_WEATHER_TRAFFIC: string;
  DEMO_PREMIUM_UPGRADE?: string;
  ALLOWED_ORIGINS?: string;
  CF_ACCOUNT_ID?: string;
  AI_GATEWAY_ID?: string;
  AI_GATEWAY_TOKEN?: string;
  CF_API_TOKEN?: string;
  SESSION_SECRET?: string;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_SITE_KEY?: string;
  DB: D1Database;
  CONFIG_KV: KVNamespace;
  AUDIO_BUCKET: R2Bucket;
  CONTENT_QUEUE: Queue<ContentQueueMessage>;
  AI?: Ai;
  ASSETS?: Fetcher;
}

export interface ContentQueueMessage {
  contentItemId: string;
  action: 'summarize' | 'generate_audio';
  jobId?: string;
}

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'retrying';

declare module 'hono' {
  interface ContextVariableMap {
    requestId: string;
  }
}
