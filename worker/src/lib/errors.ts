import type { Context } from 'hono';

export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string
  ) {
    super(message);
  }
}

export interface ApiErrorBody {
  error: string;
  code?: string;
  requestId?: string;
}

export function handleError(c: Context, err: unknown) {
  const requestId = c.get('requestId') as string | undefined;

  if (err instanceof AppError) {
    return c.json(
      { error: err.message, code: err.code, requestId } satisfies ApiErrorBody,
      err.status as 400 | 401 | 403 | 404 | 409 | 429 | 500 | 503
    );
  }
  if (err instanceof Error) {
    if (err.message === 'UNAUTHORIZED') {
      return c.json({ error: 'Unauthorized', code: 'UNAUTHORIZED', requestId }, 401);
    }
    if (err.message === 'FORBIDDEN') {
      return c.json({ error: 'Forbidden', code: 'FORBIDDEN', requestId }, 403);
    }
    if (err.message === 'NOT_FOUND') {
      return c.json({ error: 'Not found', code: 'NOT_FOUND', requestId }, 404);
    }
  }
  console.error(JSON.stringify({ level: 'error', requestId, error: String(err) }));
  return c.json(
    { error: 'Đã xảy ra lỗi. Vui lòng thử lại.', code: 'INTERNAL_ERROR', requestId },
    500
  );
}
