import type { ListenEvent, ListenEventType } from '@drivewave/shared';
import type { Env } from '../env';
import { createId } from '../lib/id';
import { mapContent, mapListenEvent } from '../lib/mappers';
import type { ContentItem } from '@drivewave/shared';

export async function recordListenEvent(
  env: Env,
  input: {
    userId: string;
    sessionId?: string;
    contentItemId?: string;
    eventType: ListenEventType;
    positionSeconds?: number;
  }
): Promise<ListenEvent> {
  const id = createId('event');
  await env.DB.prepare(
    `INSERT INTO listen_events (id, user_id, session_id, content_item_id, event_type, position_seconds)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      input.userId,
      input.sessionId ?? null,
      input.contentItemId ?? null,
      input.eventType,
      input.positionSeconds ?? null
    )
    .run();
  const row = await env.DB.prepare(`SELECT * FROM listen_events WHERE id = ?`).bind(id).first();
  return mapListenEvent(row as Record<string, unknown>);
}

export async function getHistory(
  env: Env,
  userId: string,
  limit = 50,
  offset = 0
): Promise<{ events: ListenEvent[]; items: ContentItem[]; total: number }> {
  const countRow = await env.DB.prepare(`SELECT COUNT(*) as cnt FROM listen_events WHERE user_id = ?`)
    .bind(userId)
    .first<{ cnt: number }>();

  const { results: events } = await env.DB.prepare(
    `SELECT * FROM listen_events WHERE user_id = ?
     ORDER BY created_at DESC LIMIT ? OFFSET ?`
  )
    .bind(userId, limit, offset)
    .all<Record<string, unknown>>();

  const mappedEvents = (events ?? []).map(mapListenEvent);
  const contentIds = [
    ...new Set(mappedEvents.map((e) => e.contentItemId).filter(Boolean) as string[]),
  ];
  const items: ContentItem[] = [];
  for (const cid of contentIds) {
    const row = await env.DB.prepare(`SELECT * FROM content_items WHERE id = ?`).bind(cid).first();
    if (row) items.push(mapContent(row as Record<string, unknown>));
  }
  return { events: mappedEvents, items, total: countRow?.cnt ?? 0 };
}
