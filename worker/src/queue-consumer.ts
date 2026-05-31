import type { ContentQueueMessage, Env } from './env';
import { summarizeContent } from './ai/adapter';
import { generateAndStoreSpeech } from './services/media-service';
import { createAiJob, updateJobStatus } from './services/job-service';

export async function handleQueueBatch(
  batch: MessageBatch<ContentQueueMessage>,
  env: Env
): Promise<void> {
  for (const message of batch.messages) {
    const { contentItemId, action, jobId } = message.body;
    const job = jobId ?? (await createAiJob(env, contentItemId, action));

    try {
      await updateJobStatus(env, job, 'processing');

      const row = await env.DB.prepare(`SELECT * FROM content_items WHERE id = ?`)
        .bind(contentItemId)
        .first<Record<string, unknown>>();

      if (!row) {
        await updateJobStatus(env, job, 'failed', 'content_not_found');
        message.ack();
        continue;
      }

      if (action === 'summarize') {
        const source = String(row.transcript_text ?? row.summary_text ?? row.title);
        const summary = await summarizeContent(env, source);
        await env.DB.prepare(`UPDATE content_items SET summary_text = ? WHERE id = ?`)
          .bind(summary, contentItemId)
          .run();
        await updateJobStatus(env, job, 'completed');
      }

      if (action === 'generate_audio') {
        const text = String(row.summary_text ?? row.transcript_text ?? row.title);
        const key = await generateAndStoreSpeech(env, contentItemId, text);
        if (key) {
          await env.DB.prepare(`UPDATE content_items SET audio_r2_key = ? WHERE id = ?`)
            .bind(key, contentItemId)
            .run();
          await updateJobStatus(env, job, 'completed', undefined, key);
        } else {
          await updateJobStatus(env, job, 'failed', 'tts_unavailable');
        }
      }

      message.ack();
    } catch (err) {
      console.error(JSON.stringify({ level: 'error', component: 'queue', job, error: String(err) }));
      await updateJobStatus(env, job, 'retrying', String(err));
      message.retry();
    }
  }
}
