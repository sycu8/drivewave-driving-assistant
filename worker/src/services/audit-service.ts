import type { Env } from '../env';
import { createId } from '../lib/id';

export async function writeAuditLog(
  env: Env,
  input: {
    actorUserId?: string;
    action: string;
    resourceType?: string;
    resourceId?: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
  }
): Promise<void> {
  try {
    await env.DB.prepare(
      `INSERT INTO audit_logs (id, actor_user_id, action, resource_type, resource_id, metadata_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        createId('audit'),
        input.actorUserId ?? null,
        input.action,
        input.resourceType ?? null,
        input.resourceId ?? null,
        input.metadata ? JSON.stringify(input.metadata) : null,
        input.ipAddress ?? null
      )
      .run();
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', msg: 'audit_log_failed', error: String(e) }));
  }
}

export async function listAuditLogs(env: Env, limit = 50, offset = 0) {
  const { results } = await env.DB.prepare(
    `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ? OFFSET ?`
  )
    .bind(limit, offset)
    .all();
  return results ?? [];
}
