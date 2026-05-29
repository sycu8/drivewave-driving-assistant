import type { ContentItem, FeedItem, Mood, UserProfile } from '@drivewave/shared';
import type { Env } from '../env';
import { generateFeedIntro } from '../ai/adapter';
import { createId } from '../lib/id';
import { mapContent, mapFeedItem } from '../lib/mappers';
import { getTrafficContext, getWeatherContext } from './context-provider';
import { listPublishedContent } from './content-service';
import { rankContentForUser } from '../ai/adapter';
import type { SessionContext } from '../ai/adapter';

interface GenerateFeedInput {
  sessionId: string;
  userId: string;
  profile: UserProfile;
  mood: Mood;
  city: string;
  routeLabel?: string | null;
  durationMinutes: number;
  topicPreferences: { topicId: string; weight: number }[];
  entitlements: { sponsoredSlotsAllowed: boolean };
}

export async function generateFeed(env: Env, input: GenerateFeedInput): Promise<FeedItem[]> {
  await env.DB.prepare(`DELETE FROM feed_items WHERE session_id = ?`).bind(input.sessionId).run();

  const sessionContext: SessionContext = {
    city: input.city,
    routeLabel: input.routeLabel,
    mood: input.mood,
    durationMinutes: input.durationMinutes,
    driverType: input.profile.driverType,
  };

  const topicWeights = new Map(input.topicPreferences.map((p) => [p.topicId, p.weight]));
  const preferredTopicIds = input.topicPreferences
    .filter((p) => p.weight > 0)
    .map((p) => p.topicId);

  const skipped = await getRecentlySkippedContentIds(env, input.userId);
  const allContent = await listPublishedContent(
    env,
    preferredTopicIds.length ? preferredTopicIds : undefined
  );
  const ranked = rankContentForUser(
    input.profile,
    allContent,
    sessionContext,
    topicWeights,
    skipped
  );

  const weather = await getWeatherContext(env, input.city);
  const traffic = await getTrafficContext(env, input.city, input.routeLabel);
  const introText = await generateFeedIntro(env, sessionContext);

  const targetSeconds = input.durationMinutes * 60;
  const items: Array<{
    contentItemId: string | null;
    reason: string;
    isSponsored: boolean;
    segmentType: FeedItem['segmentType'];
    durationSeconds: number;
    content?: ContentItem;
  }> = [];

  items.push({
    contentItemId: null,
    reason: 'Lời dẫn phiên nghe cá nhân hóa',
    isSponsored: false,
    segmentType: 'intro',
    durationSeconds: 15,
    content: {
      id: 'segment-intro',
      title: 'DriveWave',
      sourceName: 'DriveWave',
      sourceUrl: null,
      contentType: 'intro',
      topicId: null,
      summaryText: introText,
      transcriptText: introText,
      audioR2Key: null,
      durationSeconds: 15,
      status: 'published',
      publishedAt: new Date().toISOString(),
    },
  });

  items.push({
    contentItemId: null,
    reason: weather.isMock
      ? 'Bối cảnh thời tiết (dữ liệu mẫu — chưa kết nối API thật)'
      : 'Cập nhật thời tiết cho tuyến đường',
    isSponsored: false,
    segmentType: 'weather',
    durationSeconds: 25,
    content: {
      id: 'segment-weather',
      title: `Thời tiết ${weather.city}`,
      sourceName: weather.provider,
      sourceUrl: null,
      contentType: 'weather',
      topicId: 'topic-traffic',
      summaryText: weather.summary,
      transcriptText: weather.summary,
      audioR2Key: null,
      durationSeconds: 25,
      status: 'published',
      publishedAt: weather.updatedAt,
    },
  });

  items.push({
    contentItemId: null,
    reason: traffic.isMock
      ? 'Bối cảnh giao thông (dữ liệu mẫu — chưa kết nối API thật)'
      : 'Cập nhật giao thông',
    isSponsored: false,
    segmentType: 'traffic',
    durationSeconds: 25,
    content: {
      id: 'segment-traffic',
      title: `Giao thông ${traffic.city}`,
      sourceName: traffic.provider,
      sourceUrl: null,
      contentType: 'traffic',
      topicId: 'topic-traffic',
      summaryText: traffic.summary,
      transcriptText: traffic.summary,
      audioR2Key: null,
      durationSeconds: 25,
      status: 'published',
      publishedAt: traffic.updatedAt,
    },
  });

  let usedSeconds = items.reduce((s, i) => s + i.durationSeconds, 0);
  let sponsoredInserted = 0;

  for (const content of ranked) {
    if (usedSeconds >= targetSeconds) break;
    items.push({
      contentItemId: content.id,
      reason: buildReason(content, input.mood, topicWeights),
      isSponsored: false,
      segmentType: 'content',
      durationSeconds: content.durationSeconds,
      content,
    });
    usedSeconds += content.durationSeconds;

    if (
      input.entitlements.sponsoredSlotsAllowed &&
      sponsoredInserted < 1 &&
      usedSeconds > targetSeconds * 0.35
    ) {
      const sponsored = await pickSponsoredContent(env, preferredTopicIds);
      if (sponsored && usedSeconds + sponsored.durationSeconds <= targetSeconds + 30) {
        items.push({
          contentItemId: sponsored.id,
          reason: 'Nội dung tài trợ (slot mẫu MVP — có thể tắt với gói Premium)',
          isSponsored: true,
          segmentType: 'sponsored',
          durationSeconds: sponsored.durationSeconds,
          content: sponsored,
        });
        usedSeconds += sponsored.durationSeconds;
        sponsoredInserted++;
      }
    }
  }

  const feedRows: FeedItem[] = [];
  let position = 0;
  for (const item of items) {
    const id = createId('feed');
    await env.DB.prepare(
      `INSERT INTO feed_items (id, session_id, content_item_id, position, reason, is_sponsored, segment_type)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        input.sessionId,
        item.contentItemId,
        position,
        item.reason,
        item.isSponsored ? 1 : 0,
        item.segmentType
      )
      .run();
    feedRows.push(
      mapFeedItem(
        {
          id,
          session_id: input.sessionId,
          content_item_id: item.contentItemId,
          position,
          reason: item.reason,
          is_sponsored: item.isSponsored ? 1 : 0,
          segment_type: item.segmentType,
        },
        item.content
      )
    );
    position++;
  }

  return feedRows;
}

export async function getCurrentFeed(env: Env, sessionId: string, userId: string): Promise<FeedItem[]> {
  const session = await env.DB.prepare(
    `SELECT * FROM drive_sessions WHERE id = ? AND user_id = ?`
  )
    .bind(sessionId, userId)
    .first();
  if (!session) return [];

  const { results } = await env.DB.prepare(
    `SELECT * FROM feed_items WHERE session_id = ? ORDER BY position ASC`
  )
    .bind(sessionId)
    .all<Record<string, unknown>>();

  const feed: FeedItem[] = [];
  for (const row of results ?? []) {
    let content: ContentItem | undefined;
    if (row.content_item_id) {
      const c = await env.DB.prepare(`SELECT * FROM content_items WHERE id = ?`)
        .bind(row.content_item_id)
        .first();
      if (c) content = mapContent(c as Record<string, unknown>);
    } else {
      content = segmentContentForType(String(row.segment_type), String(row.reason));
    }
    feed.push(mapFeedItem(row, content));
  }
  return feed;
}

function segmentContentForType(segmentType: string, reason: string): ContentItem | undefined {
  if (segmentType === 'intro') {
    return {
      id: 'segment-intro',
      title: 'DriveWave',
      sourceName: 'DriveWave',
      sourceUrl: null,
      contentType: 'intro',
      topicId: null,
      summaryText: reason,
      transcriptText: reason,
      audioR2Key: null,
      durationSeconds: 15,
      status: 'published',
      publishedAt: new Date().toISOString(),
    };
  }
  return undefined;
}

async function getRecentlySkippedContentIds(env: Env, userId: string): Promise<Set<string>> {
  const { results } = await env.DB.prepare(
    `SELECT content_item_id FROM listen_events
     WHERE user_id = ? AND event_type = 'skip' AND content_item_id IS NOT NULL
     ORDER BY created_at DESC LIMIT 20`
  )
    .bind(userId)
    .all<Record<string, unknown>>();
  return new Set((results ?? []).map((r) => String(r.content_item_id)));
}

async function pickSponsoredContent(env: Env, topicIds: string[]): Promise<ContentItem | null> {
  let query = `SELECT c.* FROM sponsor_campaigns sc
    JOIN content_items c ON c.id = sc.content_item_id
    WHERE sc.status = 'active' AND c.status = 'published'
    AND date('now') BETWEEN date(sc.start_date) AND date(sc.end_date)`;
  if (topicIds.length) {
    query += ` AND (sc.target_topic_id IS NULL OR sc.target_topic_id IN (${topicIds.map(() => '?').join(',')}))`;
    const row = await env.DB.prepare(`${query} LIMIT 1`).bind(...topicIds).first();
    return row ? mapContent(row as Record<string, unknown>) : null;
  }
  const row = await env.DB.prepare(`${query} LIMIT 1`).first();
  return row ? mapContent(row as Record<string, unknown>) : null;
}

function buildReason(
  content: ContentItem,
  mood: Mood,
  topicWeights: Map<string, number>
): string {
  const parts: string[] = [];
  if (content.topicId && topicWeights.has(content.topicId)) {
    parts.push('phù hợp chủ đề bạn chọn');
  }
  if (mood === 'news_heavy' && content.contentType === 'briefing') {
    parts.push('ưu tiên tin nhanh');
  }
  if (mood === 'light' && content.contentType === 'music') {
    parts.push('phù hợp tâm trạng nhẹ');
  }
  if (content.publishedAt) parts.push('mới đăng');
  return parts.length ? parts.join(', ') : 'Đề xuất cho phiên lái xe của bạn';
}
