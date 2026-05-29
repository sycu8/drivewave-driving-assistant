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

export function handleError(c: Context, err: unknown) {
  if (err instanceof AppError) {
    return c.json(
      { error: err.message, code: err.code },
      err.status as 400 | 401 | 403 | 404 | 409 | 500
    );
  }
  if (err instanceof Error) {
    if (err.message === 'UNAUTHORIZED') {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    if (err.message === 'FORBIDDEN') {
      return c.json({ error: 'Forbidden' }, 403);
    }
    if (err.message === 'NOT_FOUND') {
      return c.json({ error: 'Not found' }, 404);
    }
  }
  console.error(err);
  return c.json({ error: 'Internal server error' }, 500);
}
