-- DriveWave initial schema

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  driver_type TEXT,
  city TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'vi',
  default_drive_duration_minutes INTEGER NOT NULL DEFAULT 30,
  premium_status TEXT NOT NULL DEFAULT 'free',
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS user_topic_preferences (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  weight REAL NOT NULL DEFAULT 1.0,
  PRIMARY KEY (user_id, topic_id)
);

CREATE TABLE IF NOT EXISTS drive_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  city TEXT,
  route_label TEXT,
  mood TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  ended_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_drive_sessions_user ON drive_sessions(user_id);

CREATE TABLE IF NOT EXISTS content_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  source_name TEXT,
  source_url TEXT,
  content_type TEXT NOT NULL,
  topic_id TEXT REFERENCES topics(id),
  summary_text TEXT,
  transcript_text TEXT,
  audio_r2_key TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 60,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  published_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_content_status ON content_items(status);
CREATE INDEX IF NOT EXISTS idx_content_topic ON content_items(topic_id);

CREATE TABLE IF NOT EXISTS feed_items (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES drive_sessions(id) ON DELETE CASCADE,
  content_item_id TEXT REFERENCES content_items(id),
  position INTEGER NOT NULL,
  reason TEXT,
  is_sponsored INTEGER NOT NULL DEFAULT 0,
  segment_type TEXT NOT NULL DEFAULT 'content'
);

CREATE INDEX IF NOT EXISTS idx_feed_session ON feed_items(session_id);

CREATE TABLE IF NOT EXISTS listen_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES drive_sessions(id),
  content_item_id TEXT REFERENCES content_items(id),
  event_type TEXT NOT NULL,
  position_seconds INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_listen_events_user ON listen_events(user_id);

CREATE TABLE IF NOT EXISTS saved_items (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_item_id TEXT NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, content_item_id)
);

CREATE TABLE IF NOT EXISTS sponsor_campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sponsor_name TEXT NOT NULL,
  target_topic_id TEXT REFERENCES topics(id),
  content_item_id TEXT REFERENCES content_items(id),
  status TEXT NOT NULL DEFAULT 'draft',
  start_date TEXT,
  end_date TEXT,
  frequency_cap INTEGER NOT NULL DEFAULT 1
);
