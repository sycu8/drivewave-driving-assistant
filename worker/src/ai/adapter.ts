import type { ContentItem, Mood, UserProfile, VoiceCommandResult } from '@drivewave/shared';
import type { Env } from '../env';

export interface SessionContext {
  city: string;
  routeLabel?: string | null;
  mood: Mood;
  durationMinutes: number;
  driverType?: string | null;
}

export async function summarizeContent(env: Env, inputText: string): Promise<string> {
  if (!env.AI || !inputText.trim()) {
    return mockSummarize(inputText);
  }
  try {
    const response = await env.AI.run('@cf/facebook/bart-large-cnn', {
      input_text: inputText.slice(0, 1024),
    });
    if (response && typeof response === 'object' && 'summary' in response) {
      return String((response as { summary: string }).summary);
    }
  } catch {
    /* fall through */
  }
  return mockSummarize(inputText);
}

export async function generateFeedIntro(env: Env, context: SessionContext): Promise<string> {
  const prompt = `Vietnamese radio intro for driver in ${context.city}, mood ${context.mood}, ${context.durationMinutes} minutes.`;
  if (!env.AI) return mockIntro(context);
  try {
    const response = await env.AI.run('@cf/meta/llama-3-8b-instruct', {
      messages: [
        { role: 'system', content: 'You are DriveWave, a safe hands-free radio host for Vietnamese drivers. Reply in Vietnamese, max 2 sentences.' },
        { role: 'user', content: prompt },
      ],
      max_tokens: 120,
    });
    if (response && typeof response === 'object' && 'response' in response) {
      return String((response as { response: string }).response).trim();
    }
  } catch {
    /* fall through */
  }
  return mockIntro(context);
}

export function rankContentForUser(
  profile: UserProfile,
  items: ContentItem[],
  sessionContext: SessionContext,
  topicWeights: Map<string, number>,
  skippedIds: Set<string>
): ContentItem[] {
  const moodBoost: Record<Mood, string[]> = {
    calm: ['topic-music', 'topic-health'],
    focused: ['topic-business', 'topic-tech'],
    energetic: ['topic-sports', 'topic-music'],
    news_heavy: ['topic-news', 'topic-traffic', 'topic-business'],
    light: ['topic-music', 'topic-health', 'topic-grab-tips'],
  };

  const boosted = new Set(moodBoost[sessionContext.mood] ?? []);

  return [...items]
    .filter((item) => !skippedIds.has(item.id) && item.contentType !== 'sponsored')
    .map((item) => {
      let score = 0;
      const topicWeight = item.topicId ? (topicWeights.get(item.topicId) ?? 0) : 0;
      score += topicWeight * 10;
      if (item.topicId && boosted.has(item.topicId)) score += 5;
      if (sessionContext.mood === 'news_heavy' && item.contentType === 'briefing') score += 4;
      if (sessionContext.mood === 'light' && item.contentType === 'music') score += 6;
      if (profile.driverType === 'ride_hailing' && item.topicId === 'topic-grab-tips') score += 4;
      if (item.publishedAt) {
        const ageHours = (Date.now() - new Date(item.publishedAt).getTime()) / 3_600_000;
        score += Math.max(0, 8 - ageHours / 6);
      }
      return { item, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);
}

export async function handleVoiceCommand(
  env: Env,
  commandText: string,
  state: { mood: Mood; sessionId?: string }
): Promise<VoiceCommandResult> {
  const cmd = commandText.trim().toLowerCase();
  const rules: Array<{ match: RegExp; action: string; message: string; payload?: Record<string, unknown> }> = [
    { match: /^(skip|bỏ qua|next)/, action: 'skip', message: 'Đã bỏ qua mục hiện tại.' },
    { match: /(save|lưu)/, action: 'save', message: 'Đã lưu nội dung này.' },
    { match: /(news|tin)/, action: 'change_mood', message: 'Chuyển sang tin tức.', payload: { mood: 'news_heavy' } },
    { match: /(lighter|nhẹ|thư giãn)/, action: 'change_mood', message: 'Chuyển sang chế độ nhẹ nhàng.', payload: { mood: 'light' } },
    { match: /(shorter|ngắn hơn)/, action: 'shorter_summary', message: 'Sẽ tóm tắt ngắn hơn ở mục tiếp theo.' },
    { match: /(weather|thời tiết)/, action: 'weather_update', message: 'Đang lấy cập nhật thời tiết mẫu.' },
    { match: /(end|kết thúc|stop session)/, action: 'end_session', message: 'Kết thúc phiên nghe.' },
  ];

  for (const rule of rules) {
    if (rule.match.test(cmd)) {
      return { action: rule.action, message: rule.message, payload: rule.payload };
    }
  }

  if (env.AI) {
    try {
      const response = await env.AI.run('@cf/meta/llama-3-8b-instruct', {
        messages: [
          {
            role: 'system',
            content:
              'Map driver voice command to one action: skip, save, change_mood, shorter_summary, weather_update, end_session. Reply JSON {"action":"","message":""} in Vietnamese.',
          },
          { role: 'user', content: commandText },
        ],
        max_tokens: 80,
      });
      if (response && typeof response === 'object' && 'response' in response) {
        const text = String((response as { response: string }).response);
        const json = JSON.parse(text.replace(/```json|```/g, '').trim());
        if (json.action) return json as VoiceCommandResult;
      }
    } catch {
      /* fall through */
    }
  }

  return {
    action: 'unknown',
    message: `Không hiểu lệnh "${commandText}". Thử: skip, save, tin tức, nhẹ hơn, thời tiết, kết thúc.`,
  };
}

function mockSummarize(text: string): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (trimmed.length <= 160) return trimmed;
  return `${trimmed.slice(0, 157)}...`;
}

function mockIntro(context: SessionContext): string {
  return `Xin chào! DriveWave đồng hành bạn tại ${context.city} với tâm trạng ${context.mood}, khoảng ${context.durationMinutes} phút nghe an toàn phía trước.`;
}
