import type { ContentItem, Mood, UserProfile } from '@drivewave/shared';

export interface SessionContext {
  city: string;
  routeLabel?: string | null;
  mood: Mood;
  durationMinutes: number;
  driverType: UserProfile['driverType'];
  timeOfDay?: 'morning' | 'afternoon' | 'evening' | 'night';
}

export type FeedReasonCode =
  | 'intro_personalized'
  | 'weather_context'
  | 'traffic_context'
  | 'topic_match'
  | 'mood_match'
  | 'driver_type_match'
  | 'fresh_content'
  | 'sponsored_eligible'
  | 'sponsored_frequency_capped'
  | 'duration_fit'
  | 'skipped_recently'
  | 'fallback_deterministic';

export interface FeedSegmentPlan {
  contentItemId: string | null;
  reason: string;
  reasonCode: FeedReasonCode;
  isSponsored: boolean;
  segmentType: 'content' | 'weather' | 'traffic' | 'intro' | 'sponsored';
  durationSeconds: number;
  content?: ContentItem;
}

export function getTimeOfDay(date = new Date()): SessionContext['timeOfDay'] {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

export function scoreContentItem(
  content: ContentItem,
  ctx: SessionContext,
  topicWeights: Map<string, number>,
  skippedIds: Set<string>
): { score: number; reasons: FeedReasonCode[] } {
  if (skippedIds.has(content.id)) return { score: -1, reasons: ['skipped_recently'] };
  if (content.contentType === 'sponsored') return { score: -1, reasons: [] };

  let score = 0;
  const reasons: FeedReasonCode[] = [];

  if (content.topicId && topicWeights.has(content.topicId)) {
    score += 10 * (topicWeights.get(content.topicId) ?? 1);
    reasons.push('topic_match');
  }

  if (ctx.mood === 'news_heavy' && content.contentType === 'briefing') {
    score += 8;
    reasons.push('mood_match');
  }
  if (ctx.mood === 'light' && content.contentType === 'music') {
    score += 8;
    reasons.push('mood_match');
  }
  if (ctx.mood === 'energetic' && content.contentType === 'music') {
    score += 5;
    reasons.push('mood_match');
  }

  if (ctx.driverType === 'ride_hailing' && content.contentType === 'briefing') {
    score += 4;
    reasons.push('driver_type_match');
  }

  if (content.publishedAt) {
    const ageDays = (Date.now() - new Date(content.publishedAt).getTime()) / 86400000;
    score += Math.max(0, 5 - ageDays);
    if (ageDays < 3) reasons.push('fresh_content');
  }

  return { score, reasons };
}

export function rankContentForUser(
  profile: UserProfile,
  items: ContentItem[],
  ctx: SessionContext,
  topicWeights: Map<string, number>,
  skippedIds: Set<string>
): ContentItem[] {
  const scored = items
    .map((item) => {
      const { score } = scoreContentItem(item, { ...ctx, driverType: profile.driverType }, topicWeights, skippedIds);
      return { item, score };
    })
    .filter((s) => s.score >= 0)
    .sort((a, b) => b.score - a.score);
  return scored.map((s) => s.item);
}

export function buildReasonText(reasons: FeedReasonCode[], fallback = 'Đề xuất cho phiên lái xe'): string {
  const labels: Partial<Record<FeedReasonCode, string>> = {
    topic_match: 'phù hợp chủ đề bạn chọn',
    mood_match: 'phù hợp tâm trạng',
    driver_type_match: 'phù hợp loại tài xế',
    fresh_content: 'mới đăng',
    duration_fit: 'vừa thời gian nghe',
  };
  const parts = reasons.map((r) => labels[r]).filter(Boolean);
  return parts.length ? parts.join(', ') : fallback;
}

export function rotateContentPool(items: ContentItem[], feedRound: number): ContentItem[] {
  const pool = items.filter((i) => i.contentType !== 'sponsored');
  if (pool.length <= 1) return pool;
  const offset = (feedRound - 1) % pool.length;
  return [...pool.slice(offset), ...pool.slice(0, offset)];
}

export function planFeedSegments(input: {
  rankedContent: ContentItem[];
  targetSeconds: number;
  sponsoredContent: ContentItem | null;
  sponsoredAllowed: boolean;
  sponsoredImpressionsToday: number;
  frequencyCap: number;
  introText: string;
  weatherSummary: string;
  trafficSummary: string;
  weatherIsMock: boolean;
  trafficIsMock: boolean;
  city: string;
  weatherProvider: string;
  trafficProvider: string;
  feedRound?: number;
}): FeedSegmentPlan[] {
  const items: FeedSegmentPlan[] = [];
  const round = input.feedRound ?? 1;
  const isContinuation = round > 1;

  items.push({
    contentItemId: null,
    reason: isContinuation ? 'Chuyển tiếp sang phần nội dung mới' : 'Lời dẫn phiên nghe cá nhân hóa',
    reasonCode: 'intro_personalized',
    isSponsored: false,
    segmentType: 'intro',
    durationSeconds: isContinuation ? 10 : 15,
    content: syntheticSegment(
      `segment-intro-r${round}`,
      isContinuation ? 'DriveWave · Tiếp theo' : 'DriveWave',
      input.introText,
      'intro',
      isContinuation ? 10 : 15
    ),
  });

  if (!isContinuation) {
    items.push({
      contentItemId: null,
      reason: input.weatherIsMock
        ? 'Bối cảnh thời tiết (dữ liệu mẫu — dev/staging)'
        : 'Cập nhật thời tiết cho tuyến đường',
      reasonCode: 'weather_context',
      isSponsored: false,
      segmentType: 'weather',
      durationSeconds: 25,
      content: syntheticSegment(
        `segment-weather-r${round}`,
        `Thời tiết ${input.city}`,
        input.weatherSummary,
        'weather',
        25,
        input.weatherProvider
      ),
    });

    items.push({
      contentItemId: null,
      reason: input.trafficIsMock
        ? 'Bối cảnh giao thông (dữ liệu mẫu — dev/staging)'
        : 'Cập nhật giao thông',
      reasonCode: 'traffic_context',
      isSponsored: false,
      segmentType: 'traffic',
      durationSeconds: 25,
      content: syntheticSegment(
        `segment-traffic-r${round}`,
        `Giao thông ${input.city}`,
        input.trafficSummary,
        'traffic',
        25,
        input.trafficProvider
      ),
    });
  }

  let usedSeconds = items.reduce((s, i) => s + i.durationSeconds, 0);
  let sponsoredInserted = false;

  for (const content of input.rankedContent) {
    if (usedSeconds >= input.targetSeconds) break;

    const { reasons } = scoreContentItem(content, { city: input.city, mood: 'calm', durationMinutes: 30, driverType: null }, new Map(), new Set());

    items.push({
      contentItemId: content.id,
      reason: buildReasonText(reasons),
      reasonCode: reasons[0] ?? 'fallback_deterministic',
      isSponsored: false,
      segmentType: 'content',
      durationSeconds: content.durationSeconds,
      content,
    });
    usedSeconds += content.durationSeconds;

    const canShowAd =
      input.sponsoredAllowed &&
      !sponsoredInserted &&
      input.sponsoredContent &&
      input.sponsoredImpressionsToday < input.frequencyCap &&
      usedSeconds > input.targetSeconds * 0.35;

    if (canShowAd && input.sponsoredContent) {
      const sponsored = input.sponsoredContent;
      if (usedSeconds + sponsored.durationSeconds <= input.targetSeconds + 30) {
        items.push({
          contentItemId: sponsored.id,
          reason: 'Nội dung tài trợ — được gắn nhãn rõ ràng',
          reasonCode: 'sponsored_eligible',
          isSponsored: true,
          segmentType: 'sponsored',
          durationSeconds: sponsored.durationSeconds,
          content: sponsored,
        });
        usedSeconds += sponsored.durationSeconds;
        sponsoredInserted = true;
      }
    }
  }

  return items;
}

function syntheticSegment(
  id: string,
  title: string,
  text: string,
  contentType: string,
  durationSeconds: number,
  sourceName = 'DriveWave'
): ContentItem {
  return {
    id,
    title,
    sourceName,
    sourceUrl: null,
    contentType,
    topicId: null,
    summaryText: text,
    transcriptText: text,
    audioR2Key: null,
    durationSeconds,
    status: 'published',
    publishedAt: new Date().toISOString(),
  };
}
