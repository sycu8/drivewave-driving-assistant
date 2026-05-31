import type { ContentItem, FeedItem, Mood, UserProfile } from '@drivewave/shared';

import type { Env } from '../env';

import { generateFeedIntro, enrichSegmentText, rankContentForUser } from '../ai/adapter';

import { planFeedSegments, getTimeOfDay, rotateContentPool } from '../feed/engine';

import { createId } from '../lib/id';

import { mapContent, mapFeedItem } from '../lib/mappers';

import { getTrafficContext, getWeatherContext } from './context-provider';

import { listPublishedContent } from './content-service';

import type { SessionContext } from '../ai/adapter';

import { pickEligibleCampaign, logSponsorImpression } from './sponsor-service';

import { trackEvent } from './analytics-service';



interface GenerateFeedInput {

  sessionId: string;

  userId: string;

  profile: UserProfile;

  mood: Mood;

  city: string;

  routeLabel?: string | null;

  durationMinutes: number;

  topicPreferences: { topicId: string; weight: number }[];

  entitlements: { sponsoredSlotsAllowed: boolean; premiumStatus: string };

  feedRound?: number;

}



function transitionIntroText(round: number, city: string): string {

  const lines = [

    `Tiếp theo, DriveWave chọn thêm nội dung mới cho chuyến đi tại ${city}.`,

    `Phần tiếp theo — nội dung mới dành cho bạn trên tuyến ${city}.`,

    `DriveWave tiếp tục với các mục bạn chưa nghe trong phiên này.`,

  ];

  return lines[(round - 2) % lines.length];

}



export async function generateFeed(env: Env, input: GenerateFeedInput): Promise<FeedItem[]> {

  const feedRound = input.feedRound ?? 1;



  const sessionHeard = await getSessionHeardContentIds(env, input.sessionId, input.userId);

  await env.DB.prepare(`DELETE FROM feed_items WHERE session_id = ?`).bind(input.sessionId).run();



  const sessionContext: SessionContext = {

    city: input.city,

    routeLabel: input.routeLabel,

    mood: input.mood,

    durationMinutes: input.durationMinutes,

    driverType: input.profile.driverType,

  };



  const topicWeights = new Map(input.topicPreferences.map((p) => [p.topicId, p.weight]));

  const preferredTopicIds = input.topicPreferences.filter((p) => p.weight > 0).map((p) => p.topicId);



  const skipped = await getRecentlySkippedContentIds(env, input.userId);

  const excludeIds = new Set([...skipped, ...sessionHeard]);



  const allContent = await listPublishedContent(

    env,

    preferredTopicIds.length ? preferredTopicIds : undefined

  );



  let ranked = rankContentForUser(input.profile, allContent, sessionContext, topicWeights, excludeIds);



  if (ranked.length === 0 && allContent.length > 0) {

    ranked = rotateContentPool(

      allContent.filter((c) => c.contentType !== 'sponsored'),

      feedRound

    );

  }



  const weather = await getWeatherContext(env, input.city);

  const traffic = await getTrafficContext(env, input.city, input.routeLabel);



  let introText: string;

  if (feedRound > 1) {

    introText = transitionIntroText(feedRound, input.city);

  } else {

    introText = await generateFeedIntro(env, sessionContext);

  }



  const weatherSummary = await enrichSegmentText(env, `Thời tiết ${weather.city}`, weather.summary, 'weather');

  const trafficSummary = await enrichSegmentText(env, `Giao thông ${traffic.city}`, traffic.summary, 'traffic');



  const premiumNoAds = !input.entitlements.sponsoredSlotsAllowed;

  const campaign = await pickEligibleCampaign(env, {

    userId: input.userId,

    city: input.city,

    driverType: input.profile.driverType,

    topicIds: preferredTopicIds,

    premiumNoAds,

  });



  const impressionsToday = campaign

    ? await countImpressionsToday(env, input.userId, campaign.campaignId)

    : 0;



  const segments = planFeedSegments({

    rankedContent: ranked,

    targetSeconds: input.durationMinutes * 60,

    sponsoredContent: campaign?.content ?? null,

    sponsoredAllowed: input.entitlements.sponsoredSlotsAllowed,

    sponsoredImpressionsToday: impressionsToday,

    frequencyCap: campaign?.frequencyCap ?? 1,

    introText,

    weatherSummary,

    trafficSummary,

    weatherIsMock: weather.isMock,

    trafficIsMock: traffic.isMock,

    city: input.city,

    weatherProvider: weather.provider,

    trafficProvider: traffic.provider,

    feedRound,

  });



  const feedRows: FeedItem[] = [];

  let position = 0;



  for (const item of segments) {

    const id = createId('feed');

    await env.DB.prepare(

      `INSERT INTO feed_items (id, session_id, content_item_id, position, reason, is_sponsored, segment_type)

       VALUES (?, ?, ?, ?, ?, ?, ?)`

    )

      .bind(id, input.sessionId, item.contentItemId, position, item.reason, item.isSponsored ? 1 : 0, item.segmentType)

      .run();



    if (item.isSponsored && campaign) {

      await logSponsorImpression(env, {

        userId: input.userId,

        campaignId: campaign.campaignId,

        sessionId: input.sessionId,

        contentItemId: item.contentItemId ?? undefined,

        eventType: 'impression',

      });

      await trackEvent(env, {

        eventName: 'ad_impression',

        userId: input.userId,

        sessionId: input.sessionId,

        properties: { campaignId: campaign.campaignId },

      });

    }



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



  await trackEvent(env, {

    eventName: 'feed_generated',

    userId: input.userId,

    sessionId: input.sessionId,

    properties: {

      segmentCount: feedRows.length,

      mood: input.mood,

      timeOfDay: getTimeOfDay(),

      hasSponsored: feedRows.some((f) => f.isSponsored),

      feedRound,

      excludedCount: excludeIds.size,

    },

  });



  console.log(

    JSON.stringify({

      level: 'info',

      component: 'feed',

      sessionId: input.sessionId,

      userId: input.userId,

      feedRound,

      segmentCount: feedRows.length,

      excluded: excludeIds.size,

    })

  );



  return feedRows;

}



async function getSessionHeardContentIds(env: Env, sessionId: string, userId: string): Promise<Set<string>> {

  const ids = new Set<string>();



  const { results: fromFeed } = await env.DB.prepare(

    `SELECT DISTINCT content_item_id FROM feed_items

     WHERE session_id = ? AND content_item_id IS NOT NULL`

  )

    .bind(sessionId)

    .all<{ content_item_id: string }>();



  const { results: fromEvents } = await env.DB.prepare(

    `SELECT DISTINCT content_item_id FROM listen_events

     WHERE session_id = ? AND user_id = ? AND content_item_id IS NOT NULL

     AND event_type IN ('skip', 'complete', 'play', 'save')`

  )

    .bind(sessionId, userId)

    .all<{ content_item_id: string }>();



  for (const row of [...(fromFeed ?? []), ...(fromEvents ?? [])]) {

    ids.add(String(row.content_item_id));

  }

  return ids;

}



export async function getCurrentFeed(env: Env, sessionId: string, userId: string): Promise<FeedItem[]> {

  const session = await env.DB.prepare(`SELECT * FROM drive_sessions WHERE id = ? AND user_id = ?`)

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

      const c = await env.DB.prepare(`SELECT * FROM content_items WHERE id = ?`).bind(row.content_item_id).first();

      if (c) content = mapContent(c as Record<string, unknown>);

    } else {

      content = segmentContentForType(String(row.segment_type), String(row.reason));

    }

    feed.push(mapFeedItem(row, content));

  }

  return feed;

}



function segmentContentForType(segmentType: string, reason: string): ContentItem | undefined {
  const text = reason || 'DriveWave';
  const base = {
    sourceName: 'DriveWave',
    sourceUrl: null,
    topicId: null,
    summaryText: text,
    transcriptText: text,
    audioR2Key: null,
    status: 'published' as const,
    publishedAt: new Date().toISOString(),
  };

  if (segmentType === 'intro') {
    return {
      id: 'segment-intro',
      title: 'DriveWave',
      contentType: 'intro',
      durationSeconds: 15,
      ...base,
    };
  }
  if (segmentType === 'weather') {
    return {
      id: 'segment-weather',
      title: 'Thời tiết',
      contentType: 'weather',
      durationSeconds: 25,
      ...base,
    };
  }
  if (segmentType === 'traffic') {
    return {
      id: 'segment-traffic',
      title: 'Giao thông',
      contentType: 'traffic',
      durationSeconds: 25,
      ...base,
    };
  }
  if (segmentType === 'sponsored') {
    return {
      id: 'segment-sponsored',
      title: 'Nội dung tài trợ',
      contentType: 'sponsored',
      durationSeconds: 30,
      ...base,
    };
  }
  return undefined;
}



async function countImpressionsToday(env: Env, userId: string, campaignId: string): Promise<number> {

  const row = await env.DB.prepare(

    `SELECT COUNT(*) as cnt FROM sponsor_impressions

     WHERE user_id = ? AND campaign_id = ? AND date(created_at) = date('now')`

  )

    .bind(userId, campaignId)

    .first<{ cnt: number }>();

  return row?.cnt ?? 0;

}



async function getRecentlySkippedContentIds(env: Env, userId: string): Promise<Set<string>> {

  const { results } = await env.DB.prepare(

    `SELECT content_item_id FROM listen_events

     WHERE user_id = ? AND event_type = 'skip' AND content_item_id IS NOT NULL

     ORDER BY created_at DESC LIMIT 30`

  )

    .bind(userId)

    .all<Record<string, unknown>>();

  return new Set((results ?? []).map((r) => String(r.content_item_id)));

}


