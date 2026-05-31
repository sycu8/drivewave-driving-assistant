import type { ContentItem } from '@drivewave/shared';
import type { Env } from '../env';
import { mapContent } from '../lib/mappers';

export async function countSponsorImpressionsToday(
  env: Env,
  userId: string,
  campaignId: string
): Promise<number> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) as cnt FROM sponsor_impressions
     WHERE user_id = ? AND campaign_id = ? AND date(created_at) = date('now')`
  )
    .bind(userId, campaignId)
    .first<{ cnt: number }>();
  return row?.cnt ?? 0;
}

export async function logSponsorImpression(
  env: Env,
  input: {
    userId: string;
    campaignId: string;
    sessionId?: string;
    contentItemId?: string;
    eventType?: 'impression' | 'listen' | 'skip' | 'complete';
  }
): Promise<void> {
  const id = `simp_${crypto.randomUUID().slice(0, 12)}`;
  await env.DB.prepare(
    `INSERT INTO sponsor_impressions (id, user_id, campaign_id, session_id, content_item_id, event_type)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      input.userId,
      input.campaignId,
      input.sessionId ?? null,
      input.contentItemId ?? null,
      input.eventType ?? 'impression'
    )
    .run();
}

export async function pickEligibleCampaign(
  env: Env,
  input: {
    userId: string;
    city?: string;
    driverType?: string | null;
    topicIds: string[];
    premiumNoAds: boolean;
  }
): Promise<{ campaignId: string; content: ContentItem; frequencyCap: number } | null> {
  if (input.premiumNoAds) return null;

  let query = `SELECT sc.*, c.* FROM sponsor_campaigns sc
    JOIN content_items c ON c.id = sc.content_item_id
    WHERE sc.status = 'active' AND c.status = 'published'
    AND date('now') BETWEEN date(sc.start_date) AND date(sc.end_date)`;
  const binds: unknown[] = [];

  if (input.city) {
    query += ` AND (sc.target_city IS NULL OR sc.target_city = ?)`;
    binds.push(input.city);
  }
  if (input.driverType) {
    query += ` AND (sc.target_driver_type IS NULL OR sc.target_driver_type = ?)`;
    binds.push(input.driverType);
  }
  if (input.topicIds.length) {
    query += ` AND (sc.target_topic_id IS NULL OR sc.target_topic_id IN (${input.topicIds.map(() => '?').join(',')}))`;
    binds.push(...input.topicIds);
  }

  query += ` ORDER BY sc.start_date DESC LIMIT 5`;
  const { results } = await env.DB.prepare(query).bind(...binds).all<Record<string, unknown>>();

  for (const row of results ?? []) {
    const campaignId = String(row.id);
    const cap = Number(row.frequency_cap ?? 1);
    const impressions = await countSponsorImpressionsToday(env, input.userId, campaignId);
    if (impressions >= cap) continue;

    const content = mapContent({
      id: row.content_item_id,
      title: row.title,
      source_name: row.source_name,
      source_url: row.source_url,
      content_type: row.content_type,
      topic_id: row.topic_id,
      summary_text: row.summary_text,
      transcript_text: row.transcript_text,
      audio_r2_key: row.audio_r2_key,
      duration_seconds: row.duration_seconds,
      status: row.status,
      published_at: row.published_at,
    } as Record<string, unknown>);

    return { campaignId, content, frequencyCap: cap };
  }
  return null;
}
