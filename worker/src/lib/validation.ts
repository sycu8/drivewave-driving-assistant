import { AppError } from './errors';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string {
  const trimmed = email.trim().toLowerCase();
  if (!EMAIL_RE.test(trimmed)) throw new AppError(400, 'Email không hợp lệ', 'INVALID_EMAIL');
  return trimmed;
}

export function validatePassword(password: string, isSignup = false): void {
  if (!password || password.length < 8) {
    throw new AppError(400, 'Mật khẩu tối thiểu 8 ký tự', 'WEAK_PASSWORD');
  }
  if (isSignup && password.length > 128) {
    throw new AppError(400, 'Mật khẩu quá dài', 'WEAK_PASSWORD');
  }
}

export function validateName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 80) {
    throw new AppError(400, 'Họ tên phải từ 2–80 ký tự', 'INVALID_NAME');
  }
  return trimmed;
}

export function sanitizeText(input: string, maxLen = 2000): string {
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').trim().slice(0, maxLen);
}

export function parsePagination(c: { req: { query: (k: string) => string | undefined } }) {
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit') ?? '20', 10) || 20));
  const offset = Math.max(0, parseInt(c.req.query('offset') ?? '0', 10) || 0);
  return { limit, offset };
}
