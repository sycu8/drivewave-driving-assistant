import type { Env } from '../env';
import type { AiProvider, AiProviderConfig } from './provider';
import { MockAiProvider } from './mock-provider';
import { WorkersAiProvider } from './workers-ai-provider';

export function createAiProvider(env: Env): AiProvider {
  const config: AiProviderConfig = {
    maxInputChars: 4000,
    maxTokens: 256,
    timeoutMs: 8000,
    maxRetries: 2,
  };

  if (env.AI || env.AI_GATEWAY_ID) {
    return new WorkersAiProvider(env, config);
  }
  return new MockAiProvider(config);
}

export { summarizeContent, generateFeedIntro, enrichSegmentText, handleVoiceCommand, rankContentForUser } from './adapter';
