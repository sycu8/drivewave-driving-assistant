import type { AiProvider, AiProviderConfig, ChatMessage } from './provider';
import { sanitizeDriverOutput, truncateInput } from './provider';

export class MockAiProvider implements AiProvider {
  readonly name = 'mock';

  constructor(private config: AiProviderConfig) {}

  async chat(messages: ChatMessage[]): Promise<string | null> {
    const user = messages.find((m) => m.role === 'user')?.content ?? '';
    const truncated = truncateInput(user, this.config.maxInputChars);
    if (truncated.includes('lời dẫn') || truncated.includes('phiên nghe')) {
      return sanitizeDriverOutput('Chào bạn, DriveWave đã sẵn sàng cho chuyến đi hôm nay.');
    }
    return sanitizeDriverOutput(truncated.slice(0, 120));
  }

  async summarize(text: string): Promise<string | null> {
    const t = truncateInput(text, this.config.maxInputChars);
    const sentences = t.split(/[.!?。]/).filter(Boolean);
    return sanitizeDriverOutput(sentences.slice(0, 2).join('. ') + '.');
  }
}
