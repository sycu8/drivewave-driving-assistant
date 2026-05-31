import type { ContentItem, Mood, UserProfile, VoiceCommandResult } from '@drivewave/shared';
import type { Env } from '../env';
import { runChat, runSummarize } from './llm';

export interface SessionContext {
  city: string;
  routeLabel?: string | null;
  mood: Mood;
  durationMinutes: number;
  driverType?: string | null;
}

export async function summarizeContent(env: Env, inputText: string): Promise<string> {
  const ai = await runSummarize(env, inputText);
  return ai ?? mockSummarize(inputText);
}

export async function generateFeedIntro(env: Env, context: SessionContext): Promise<string> {
  const ai = await runChat(
    env,
    [
      {
        role: 'system',
        content:
          'Bạn là DriveWave, radio cá nhân an toàn cho tài xế Việt Nam. Trả lời tiếng Việt, tối đa 2 câu, thân thiện và ngắn.',
      },
      {
        role: 'user',
        content: `Tạo lời dẫn mở đầu phiên nghe: thành phố ${context.city}, tuyến ${context.routeLabel ?? 'không rõ'}, tâm trạng ${context.mood}, thời gian ${context.durationMinutes} phút.`,
      },
    ],
    { maxTokens: 120 }
  );
  return ai ?? mockIntro(context);
}

export async function enrichSegmentText(env: Env, title: string, summary: string, segmentType: string): Promise<string> {
  const ai = await runChat(
    env,
    [
      {
        role: 'system',
        content: 'Viết 1-2 câu tiếng Việt ngắn gọn cho tài xế đang lái xe, dễ nghe qua loa.',
      },
      {
        role: 'user',
        content: `Loại: ${segmentType}. Tiêu đề: ${title}. Nội dung: ${summary}`,
      },
    ],
    { maxTokens: 100 }
  );
  return ai ?? summary;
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
    { match: /^(skip|bỏ qua|next)/i, action: 'skip', message: 'Đã bỏ qua mục hiện tại.' },
    { match: /(save|lưu)/i, action: 'save', message: 'Đã lưu nội dung này.' },
    { match: /(news|tin)/i, action: 'change_mood', message: 'Chuyển sang tin tức.', payload: { mood: 'news_heavy' } },
    { match: /(lighter|nhẹ|thư giãn)/i, action: 'change_mood', message: 'Chuyển sang chế độ nhẹ nhàng.', payload: { mood: 'light' } },
    { match: /(shorter|ngắn hơn)/i, action: 'shorter_summary', message: 'Sẽ tóm tắt ngắn hơn ở mục tiếp theo.' },
    { match: /(weather|thời tiết)/i, action: 'weather_update', message: 'Đang lấy cập nhật thời tiết.' },
    { match: /(end|kết thúc|stop session)/i, action: 'end_session', message: 'Kết thúc phiên nghe.' },
  ];

  for (const rule of rules) {
    if (rule.match.test(cmd)) {
      return { action: rule.action, message: rule.message, payload: rule.payload };
    }
  }

  const ai = await runChat(
    env,
    [
      {
        role: 'system',
        content:
          'Map lệnh giọng nói tài xế thành JSON {"action":"skip|save|change_mood|shorter_summary|weather_update|end_session|unknown","message":"..."} tiếng Việt.',
      },
      { role: 'user', content: commandText },
    ],
    { maxTokens: 80 }
  );
  if (ai) {
    try {
      const json = JSON.parse(ai.replace(/```json|```/g, '').trim());
      if (json.action) return json as VoiceCommandResult;
    } catch {
      /* fall through */
    }
  }

  return {
    action: 'unknown',
    message: `Không hiểu lệnh "${commandText}". Thử: skip, lưu, tin tức, nhẹ hơn, thời tiết, kết thúc.`,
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
