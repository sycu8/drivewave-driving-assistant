import type { ContentQueueMessage, Env } from './env';
import { summarizeContent } from './ai/adapter';

export async function handleQueueBatch(
  batch: MessageBatch<ContentQueueMessage>,
  env: Env
): Promise<void> {
  for (const message of batch.messages) {
    try {
      const { contentItemId, action } = message.body;
      if (action === 'summarize') {
        const row = await env.DB.prepare(`SELECT * FROM content_items WHERE id = ?`)
          .bind(contentItemId)
          .first<Record<string, unknown>>();
        if (!row) {
          message.ack();
          continue;
        }
        const source = String(row.transcript_text ?? row.summary_text ?? row.title);
        const summary = await summarizeContent(env, source);
        await env.DB.prepare(`UPDATE content_items SET summary_text = ? WHERE id = ?`)
          .bind(summary, contentItemId)
          .run();
      }
      // TODO: TTS / audio generation → upload to R2 (AUDIO_BUCKET)
      message.ack();
    } catch (err) {
      console.error('Queue processing failed', err);
      message.retry();
    }
  }
}
