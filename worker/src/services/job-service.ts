import type { Env, JobStatus } from '../env';
import { createId } from '../lib/id';

export async function createAiJob(env: Env, contentItemId: string, jobType: string): Promise<string> {
  const id = createId('job');
  await env.DB.prepare(
    `INSERT INTO ai_generation_jobs (id, content_item_id, job_type, status) VALUES (?, ?, ?, 'pending')`
  )
    .bind(id, contentItemId, jobType)
    .run();
  return id;
}

export async function updateJobStatus(
  env: Env,
  jobId: string,
  status: JobStatus,
  error?: string,
  resultR2Key?: string
): Promise<void> {
  await env.DB.prepare(
    `UPDATE ai_generation_jobs SET status = ?, error_message = ?, result_r2_key = ?,
     attempts = attempts + 1, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(status, error ?? null, resultR2Key ?? null, jobId)
    .run();
}

export async function listJobsForContent(env: Env, contentItemId: string) {
  const { results } = await env.DB.prepare(
    `SELECT * FROM ai_generation_jobs WHERE content_item_id = ? ORDER BY created_at DESC`
  )
    .bind(contentItemId)
    .all();
  return results ?? [];
}
