import type { Entitlements, PremiumStatus } from '@drivewave/shared';
import type { Env } from '../env';
import { AppError } from '../lib/errors';
import { loadRuntimeConfig } from '../lib/config';

export async function ensureUserEntitlementRow(env: Env, userId: string): Promise<void> {
  await env.DB.prepare(
    `INSERT OR IGNORE INTO user_entitlements (user_id, plan_id, premium_status, ads_enabled, max_session_minutes, source)
     SELECT ?, 'plan_free', premium_status,
       CASE WHEN premium_status = 'premium' THEN 0 ELSE 1 END,
       CASE WHEN premium_status = 'premium' THEN 120 ELSE 60 END,
       'profile_sync'
     FROM user_profiles WHERE user_id = ?`
  )
    .bind(userId, userId)
    .run();
}

export async function getEntitlementsFromDb(env: Env, userId: string, profilePremium: PremiumStatus): Promise<Entitlements> {
  await ensureUserEntitlementRow(env, userId);
  const row = await env.DB.prepare(`SELECT * FROM user_entitlements WHERE user_id = ?`)
    .bind(userId)
    .first<Record<string, unknown>>();

  const premiumStatus = (row?.premium_status as PremiumStatus) ?? profilePremium;
  const isPremium = premiumStatus === 'premium';
  const graceUntil = row?.grace_until ? String(row.grace_until) : null;
  const inGrace = graceUntil ? new Date(graceUntil) > new Date() : false;
  const effectivePremium = isPremium || inGrace;

  return {
    premiumStatus: effectivePremium ? 'premium' : 'free',
    adsEnabled: !effectivePremium,
    maxSessionMinutes: effectivePremium ? Number(row?.max_session_minutes ?? 120) : Number(row?.max_session_minutes ?? 60),
    sponsoredSlotsAllowed: !effectivePremium,
  };
}

/** Demo/staging upgrade — blocked in production unless DEMO_PREMIUM_UPGRADE=true */
export async function demoUpgradePremium(env: Env, userId: string): Promise<Entitlements> {
  const config = loadRuntimeConfig(env);
  if (!config.demoPremiumUpgrade) {
    throw new AppError(403, 'Nâng cấp Premium qua thanh toán chưa khả dụng.', 'PREMIUM_PAYMENT_REQUIRED');
  }

  await env.DB.prepare(
    `UPDATE user_profiles SET premium_status = 'premium', updated_at = datetime('now') WHERE user_id = ?`
  )
    .bind(userId)
    .run();

  await env.DB.prepare(
    `INSERT INTO user_entitlements (user_id, plan_id, premium_status, ads_enabled, max_session_minutes, source, updated_at)
     VALUES (?, 'plan_premium', 'premium', 0, 120, 'demo', datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       plan_id = 'plan_premium',
       premium_status = 'premium',
       ads_enabled = 0,
       max_session_minutes = 120,
       source = 'demo',
       updated_at = datetime('now')`
  )
    .bind(userId)
    .run();

  return {
    premiumStatus: 'premium',
    adsEnabled: false,
    maxSessionMinutes: 120,
    sponsoredSlotsAllowed: false,
  };
}

export async function demoDowngradeFree(env: Env, userId: string): Promise<Entitlements> {
  const config = loadRuntimeConfig(env);
  if (!config.demoPremiumUpgrade) {
    throw new AppError(403, 'Thao tác này chỉ khả dụng trong môi trường demo.', 'DEMO_ONLY');
  }

  await env.DB.prepare(
    `UPDATE user_profiles SET premium_status = 'free', updated_at = datetime('now') WHERE user_id = ?`
  )
    .bind(userId)
    .run();

  await env.DB.prepare(
    `UPDATE user_entitlements SET plan_id = 'plan_free', premium_status = 'free', ads_enabled = 1,
     max_session_minutes = 60, source = 'demo', updated_at = datetime('now') WHERE user_id = ?`
  )
    .bind(userId)
    .run();

  return {
    premiumStatus: 'free',
    adsEnabled: true,
    maxSessionMinutes: 60,
    sponsoredSlotsAllowed: true,
  };
}

export async function listSubscriptionPlans(env: Env) {
  const { results } = await env.DB.prepare(
    `SELECT * FROM subscription_plans WHERE is_active = 1 ORDER BY price_vnd ASC`
  ).all();
  return results ?? [];
}
