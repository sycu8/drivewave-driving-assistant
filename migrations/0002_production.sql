-- DriveWave production schema upgrade

-- Extended roles: user, premium_user, content_admin, super_admin (stored in users.role)
-- Legacy 'admin' maps to content_admin in application code

CREATE TABLE IF NOT EXISTS subscription_plans (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  price_vnd INTEGER NOT NULL DEFAULT 0,
  billing_period TEXT NOT NULL DEFAULT 'monthly',
  max_session_minutes INTEGER NOT NULL DEFAULT 45,
  ads_enabled INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_entitlements (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan_id TEXT REFERENCES subscription_plans(id),
  premium_status TEXT NOT NULL DEFAULT 'free',
  ads_enabled INTEGER NOT NULL DEFAULT 1,
  max_session_minutes INTEGER NOT NULL DEFAULT 45,
  grace_until TEXT,
  source TEXT NOT NULL DEFAULT 'default',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payment_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_event_id TEXT,
  idempotency_key TEXT UNIQUE,
  event_type TEXT NOT NULL,
  plan_id TEXT,
  amount_vnd INTEGER,
  status TEXT NOT NULL DEFAULT 'pending',
  payload_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_payment_events_user ON payment_events(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_events_status ON payment_events(status);

CREATE TABLE IF NOT EXISTS sponsor_impressions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  campaign_id TEXT NOT NULL REFERENCES sponsor_campaigns(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES drive_sessions(id),
  content_item_id TEXT REFERENCES content_items(id),
  event_type TEXT NOT NULL DEFAULT 'impression',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sponsor_impressions_user ON sponsor_impressions(user_id);
CREATE INDEX IF NOT EXISTS idx_sponsor_impressions_campaign ON sponsor_impressions(campaign_id);
CREATE INDEX IF NOT EXISTS idx_sponsor_impressions_created ON sponsor_impressions(created_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  metadata_json TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS ai_generation_jobs (
  id TEXT PRIMARY KEY,
  content_item_id TEXT REFERENCES content_items(id) ON DELETE CASCADE,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  error_message TEXT,
  result_r2_key TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ai_jobs_content ON ai_generation_jobs(content_item_id);
CREATE INDEX IF NOT EXISTS idx_ai_jobs_status ON ai_generation_jobs(status);

CREATE TABLE IF NOT EXISTS content_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'manual',
  base_url TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  event_name TEXT NOT NULL,
  properties_json TEXT,
  session_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_analytics_event_name ON analytics_events(event_name);
CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at);

-- Additional indexes for production queries
CREATE INDEX IF NOT EXISTS idx_listen_events_session ON listen_events(session_id);
CREATE INDEX IF NOT EXISTS idx_listen_events_content ON listen_events(content_item_id);
CREATE INDEX IF NOT EXISTS idx_listen_events_created ON listen_events(created_at);
CREATE INDEX IF NOT EXISTS idx_content_created ON content_items(created_at);
CREATE INDEX IF NOT EXISTS idx_profiles_premium ON user_profiles(premium_status);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON sponsor_campaigns(status);
CREATE INDEX IF NOT EXISTS idx_feed_content ON feed_items(content_item_id);

-- Sponsor campaign targeting extensions
ALTER TABLE sponsor_campaigns ADD COLUMN target_city TEXT;
ALTER TABLE sponsor_campaigns ADD COLUMN target_driver_type TEXT;

-- Seed default subscription plans
INSERT OR IGNORE INTO subscription_plans (id, code, name, price_vnd, max_session_minutes, ads_enabled)
VALUES
  ('plan_free', 'free', 'DriveWave Free', 0, 60, 1),
  ('plan_premium', 'premium', 'DriveWave Premium', 99000, 120, 0);

INSERT OR IGNORE INTO app_config (key, value_json) VALUES
  ('feature_flags', '{"turnstile_enabled":false,"demo_premium_upgrade":true,"mock_weather_traffic":true}'),
  ('rate_limits', '{"auth_per_minute":10,"tts_per_minute":20,"feed_per_minute":5,"voice_per_minute":30}');
