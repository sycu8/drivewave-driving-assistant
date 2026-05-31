import type { DriverType, PremiumStatus, TopicPreference, User, UserProfile } from '@drivewave/shared';
import type { Env } from '../env';
import { hashPassword } from '../lib/crypto';
import { AppError } from '../lib/errors';
import { createId } from '../lib/id';
import { mapProfile, mapUser } from '../lib/mappers';
import { getEntitlementsFromDb } from './subscription-service';

export async function createUser(
  env: Env,
  input: { email: string; password: string; name: string; role?: 'user' | 'admin' }
): Promise<User> {
  const id = createId('user');
  const passwordHash = await hashPassword(input.password);
  await env.DB.prepare(
    `INSERT INTO users (id, email, password_hash, name, role) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(id, input.email.toLowerCase(), passwordHash, input.name, input.role ?? 'user')
    .run();

  await env.DB.prepare(
    `INSERT INTO user_profiles (user_id) VALUES (?)`
  )
    .bind(id)
    .run();

  const row = await env.DB.prepare(`SELECT * FROM users WHERE id = ?`).bind(id).first();
  return mapUser(row as Record<string, unknown>);
}

export async function findUserByEmail(env: Env, email: string): Promise<(User & { passwordHash: string }) | null> {
  const row = await env.DB.prepare(`SELECT * FROM users WHERE email = ?`)
    .bind(email.toLowerCase())
    .first<Record<string, unknown>>();
  if (!row) return null;
  return { ...mapUser(row), passwordHash: String(row.password_hash) };
}

export async function getProfile(env: Env, userId: string): Promise<UserProfile | null> {
  const row = await env.DB.prepare(`SELECT * FROM user_profiles WHERE user_id = ?`)
    .bind(userId)
    .first<Record<string, unknown>>();
  return row ? mapProfile(row) : null;
}

export async function updateProfile(
  env: Env,
  userId: string,
  input: Partial<{
    driverType: DriverType;
    city: string;
    preferredLanguage: string;
    defaultDriveDurationMinutes: number;
    premiumStatus: PremiumStatus;
    onboardingCompleted: boolean;
    name: string;
  }>
): Promise<UserProfile> {
  if (input.name) {
    await env.DB.prepare(`UPDATE users SET name = ?, updated_at = datetime('now') WHERE id = ?`)
      .bind(input.name, userId)
      .run();
  }

  const fields: string[] = [];
  const values: unknown[] = [];
  if (input.driverType !== undefined) {
    fields.push('driver_type = ?');
    values.push(input.driverType);
  }
  if (input.city !== undefined) {
    fields.push('city = ?');
    values.push(input.city);
  }
  if (input.preferredLanguage !== undefined) {
    fields.push('preferred_language = ?');
    values.push(input.preferredLanguage);
  }
  if (input.defaultDriveDurationMinutes !== undefined) {
    fields.push('default_drive_duration_minutes = ?');
    values.push(input.defaultDriveDurationMinutes);
  }
  if (input.premiumStatus !== undefined) {
    throw new AppError(403, 'Không thể tự thay đổi gói Premium. Dùng /api/subscription/upgrade.', 'PREMIUM_LOCKED');
  }
  if (input.onboardingCompleted !== undefined) {
    fields.push('onboarding_completed = ?');
    values.push(input.onboardingCompleted ? 1 : 0);
  }
  if (fields.length) {
    fields.push(`updated_at = datetime('now')`);
    await env.DB.prepare(
      `UPDATE user_profiles SET ${fields.join(', ')} WHERE user_id = ?`
    )
      .bind(...values, userId)
      .run();
  }

  const profile = await getProfile(env, userId);
  if (!profile) throw new Error('PROFILE_NOT_FOUND');
  return profile;
}

export async function setTopicPreferences(
  env: Env,
  userId: string,
  preferences: TopicPreference[]
): Promise<void> {
  await env.DB.prepare(`DELETE FROM user_topic_preferences WHERE user_id = ?`).bind(userId).run();
  for (const pref of preferences) {
    await env.DB.prepare(
      `INSERT INTO user_topic_preferences (user_id, topic_id, weight) VALUES (?, ?, ?)`
    )
      .bind(userId, pref.topicId, pref.weight)
      .run();
  }
}

export async function getTopicPreferences(env: Env, userId: string): Promise<TopicPreference[]> {
  const { results } = await env.DB.prepare(
    `SELECT topic_id, weight FROM user_topic_preferences WHERE user_id = ?`
  )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (results ?? []).map((r) => ({
    topicId: String(r.topic_id),
    weight: Number(r.weight),
  }));
}

export async function getEntitlements(profile: UserProfile, env?: Env, userId?: string) {
  if (env && userId) {
    return getEntitlementsFromDb(env, userId, profile.premiumStatus);
  }
  const isPremium = profile.premiumStatus === 'premium';
  return {
    premiumStatus: profile.premiumStatus,
    adsEnabled: !isPremium,
    maxSessionMinutes: isPremium ? 120 : 60,
    sponsoredSlotsAllowed: !isPremium,
  };
}
