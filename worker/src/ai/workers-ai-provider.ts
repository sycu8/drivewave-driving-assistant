import type { Env } from '../env';
import type { AiProvider, AiProviderConfig, ChatMessage } from './provider';
import { logAiCall, sanitizeDriverOutput, truncateInput, withRetry } from './provider';
import { runChat, runSummarize } from './llm';

export class WorkersAiProvider implements AiProvider {
  readonly name = 'workers-ai';

  constructor(
    private env: Env,
    private config: AiProviderConfig
  ) {}

  async chat(messages: ChatMessage[], options?: { maxTokens?: number }): Promise<string | null> {
    const trimmed = messages.map((m) => ({
      ...m,
      content: truncateInput(m.content, this.config.maxInputChars),
    }));

    return withRetry(async () => {
      const start = Date.now();
      const result = await runChat(this.env, trimmed, {
        maxTokens: options?.maxTokens ?? this.config.maxTokens,
        timeoutMs: this.config.timeoutMs,
      });
      logAiCall({
        op: 'chat',
        provider: this.name,
        durationMs: Date.now() - start,
        success: Boolean(result),
      });
      return result ? sanitizeDriverOutput(result) : null;
    }, this.config.maxRetries);
  }

  async summarize(text: string): Promise<string | null> {
    const input = truncateInput(text, this.config.maxInputChars);
    return withRetry(async () => {
      const start = Date.now();
      const result = await runSummarize(this.env, input, this.config.timeoutMs);
      logAiCall({
        op: 'summarize',
        provider: this.name,
        durationMs: Date.now() - start,
        success: Boolean(result),
      });
      return result ? sanitizeDriverOutput(result) : null;
    }, this.config.maxRetries);
  }
}
