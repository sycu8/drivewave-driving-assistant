import type { ContentItem, ContentStatus } from '@drivewave/shared';
import type { Env } from '../env';
import { createId } from '../lib/id';
import { mapContent, mapTopic } from '../lib/mappers';
import type { Topic } from '@drivewave/shared';

export async function listTopics(env: Env): Promise<Topic[]> {
  const { results } = await env.DB.prepare(
    `SELECT * FROM topics WHERE is_active = 1 ORDER BY category, name`
  ).all<Record<string, unknown>>();
  return (results ?? []).map(mapTopic);
}

export async function listPublishedContent(env: Env, topicIds?: string[]): Promise<ContentItem[]> {
  let query = `SELECT * FROM content_items WHERE status = 'published'`;
  const binds: string[] = [];
  if (topicIds?.length) {
    query += ` AND topic_id IN (${topicIds.map(() => '?').join(',')})`;
    binds.push(...topicIds);
  }
  query += ` ORDER BY published_at DESC`;
  const stmt = env.DB.prepare(query);
  const { results } = binds.length ? await stmt.bind(...binds).all() : await stmt.all();
  return (results ?? []).map((r) => mapContent(r as Record<string, unknown>));
}

export async function getContentById(env: Env, id: string): Promise<ContentItem | null> {
  const row = await env.DB.prepare(`SELECT * FROM content_items WHERE id = ?`).bind(id).first();
  return row ? mapContent(row as Record<string, unknown>) : null;
}

export async function listAdminContent(env: Env): Promise<ContentItem[]> {
  const { results } = await env.DB.prepare(
    `SELECT * FROM content_items ORDER BY created_at DESC`
  ).all<Record<string, unknown>>();
  return (results ?? []).map(mapContent);
}

export async function createContent(
  env: Env,
  input: {
    title: string;
    sourceName?: string;
    sourceUrl?: string;
    contentType: string;
    topicId?: string;
    summaryText?: string;
    transcriptText?: string;
    durationSeconds?: number;
  }
): Promise<ContentItem> {
  const id = createId('content');
  await env.DB.prepare(
    `INSERT INTO content_items (id, title, source_name, source_url, content_type, topic_id, summary_text, transcript_text, duration_seconds, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')`
  )
    .bind(
      id,
      input.title,
      input.sourceName ?? null,
      input.sourceUrl ?? null,
      input.contentType,
      input.topicId ?? null,
      input.summaryText ?? null,
      input.transcriptText ?? null,
      input.durationSeconds ?? 60
    )
    .run();
  const item = await getContentById(env, id);
  if (!item) throw new Error('CREATE_FAILED');
  return item;
}

export async function updateContent(
  env: Env,
  id: string,
  input: Partial<{
    title: string;
    sourceName: string;
    sourceUrl: string;
    contentType: string;
    topicId: string;
    summaryText: string;
    transcriptText: string;
    durationSeconds: number;
    status: ContentStatus;
  }>
): Promise<ContentItem> {
  const fields: string[] = [];
  const values: unknown[] = [];
  const map: Record<string, string> = {
    title: 'title',
    sourceName: 'source_name',
    sourceUrl: 'source_url',
    contentType: 'content_type',
    topicId: 'topic_id',
    summaryText: 'summary_text',
    transcriptText: 'transcript_text',
    durationSeconds: 'duration_seconds',
    status: 'status',
  };
  for (const [key, col] of Object.entries(map)) {
    const val = input[key as keyof typeof input];
    if (val !== undefined) {
      fields.push(`${col} = ?`);
      values.push(val);
    }
  }
  if (!fields.length) {
    const existing = await getContentById(env, id);
    if (!existing) throw new Error('NOT_FOUND');
    return existing;
  }
  await env.DB.prepare(`UPDATE content_items SET ${fields.join(', ')} WHERE id = ?`)
    .bind(...values, id)
    .run();
  const item = await getContentById(env, id);
  if (!item) throw new Error('NOT_FOUND');
  return item;
}

export async function publishContent(env: Env, id: string): Promise<ContentItem> {
  await env.DB.prepare(
    `UPDATE content_items SET status = 'published', published_at = datetime('now') WHERE id = ?`
  )
    .bind(id)
    .run();
  const item = await getContentById(env, id);
  if (!item) throw new Error('NOT_FOUND');
  return item;
}

export async function saveItem(env: Env, userId: string, contentItemId: string): Promise<void> {
  await env.DB.prepare(
    `INSERT OR IGNORE INTO saved_items (user_id, content_item_id) VALUES (?, ?)`
  )
    .bind(userId, contentItemId)
    .run();
}

export async function listSavedItems(env: Env, userId: string): Promise<ContentItem[]> {
  const { results } = await env.DB.prepare(
    `SELECT c.* FROM saved_items s
     JOIN content_items c ON c.id = s.content_item_id
     WHERE s.user_id = ?
     ORDER BY s.created_at DESC`
  )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (results ?? []).map(mapContent);
}
