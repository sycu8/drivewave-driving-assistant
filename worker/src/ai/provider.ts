import type { Env } from '../env';

export interface AiProviderConfig {
  maxInputChars: number;
  maxTokens: number;
  timeoutMs: number;
  maxRetries: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiProvider {
  readonly name: string;
  chat(messages: ChatMessage[], options?: { maxTokens?: number }): Promise<string | null>;
  summarize(text: string): Promise<string | null>;
}

export function truncateInput(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars - 3) + '...';
}

export function sanitizeDriverOutput(text: string): string {
  return text
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500);
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number,
  backoffMs = 300
): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      if (i < maxRetries) await new Promise((r) => setTimeout(r, backoffMs * (i + 1)));
    }
  }
  throw lastError;
}

export function logAiCall(meta: Record<string, unknown>): void {
  console.log(JSON.stringify({ level: 'info', component: 'ai', ...meta }));
}
