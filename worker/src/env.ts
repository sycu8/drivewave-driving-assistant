export interface Env {
  ENVIRONMENT: string;
  MOCK_WEATHER_TRAFFIC: string;
  SESSION_SECRET?: string;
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
}
