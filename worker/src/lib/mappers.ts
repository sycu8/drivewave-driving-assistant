import type {
  ContentItem,
  ContentStatus,
  DriveSession,
  FeedItem,
  ListenEvent,
  ListenEventType,
  Mood,
  PremiumStatus,
  Topic,
  User,
  UserProfile,
} from '@drivewave/shared';

export function mapUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role === 'admin' ? 'admin' : 'user',
    createdAt: String(row.created_at),
  };
}

export function mapProfile(row: Record<string, unknown>): UserProfile {
  return {
    userId: String(row.user_id),
    driverType: (row.driver_type as UserProfile['driverType']) ?? null,
    city: row.city ? String(row.city) : null,
    preferredLanguage: (row.preferred_language === 'en' ? 'en' : 'vi') as import('@drivewave/shared').PreferredLanguage,
    defaultDriveDurationMinutes: Number(row.default_drive_duration_minutes ?? 30),
    premiumStatus: (row.premium_status as PremiumStatus) ?? 'free',
    onboardingCompleted: Boolean(row.onboarding_completed),
  };
}

export function mapTopic(row: Record<string, unknown>): Topic {
  return {
    id: String(row.id),
    name: String(row.name),
    category: String(row.category),
    isActive: Boolean(row.is_active),
  };
}

export function mapContent(row: Record<string, unknown>): ContentItem {
  return {
    id: String(row.id),
    title: String(row.title),
    sourceName: row.source_name ? String(row.source_name) : null,
    sourceUrl: row.source_url ? String(row.source_url) : null,
    contentType: String(row.content_type),
    topicId: row.topic_id ? String(row.topic_id) : null,
    summaryText: row.summary_text ? String(row.summary_text) : null,
    transcriptText: row.transcript_text ? String(row.transcript_text) : null,
    audioR2Key: row.audio_r2_key ? String(row.audio_r2_key) : null,
    durationSeconds: Number(row.duration_seconds ?? 60),
    status: row.status as ContentStatus,
    publishedAt: row.published_at ? String(row.published_at) : null,
  };
}

export function mapSession(row: Record<string, unknown>): DriveSession {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    city: row.city ? String(row.city) : null,
    routeLabel: row.route_label ? String(row.route_label) : null,
    mood: row.mood as Mood,
    durationMinutes: Number(row.duration_minutes),
    startedAt: String(row.started_at),
    endedAt: row.ended_at ? String(row.ended_at) : null,
  };
}

export function mapFeedItem(row: Record<string, unknown>, content?: ContentItem): FeedItem {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    contentItemId: row.content_item_id ? String(row.content_item_id) : null,
    position: Number(row.position),
    reason: String(row.reason ?? ''),
    isSponsored: Boolean(row.is_sponsored),
    segmentType: (row.segment_type as FeedItem['segmentType']) ?? 'content',
    content,
  };
}

export function mapListenEvent(row: Record<string, unknown>): ListenEvent {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    sessionId: row.session_id ? String(row.session_id) : null,
    contentItemId: row.content_item_id ? String(row.content_item_id) : null,
    eventType: row.event_type as ListenEventType,
    positionSeconds: row.position_seconds != null ? Number(row.position_seconds) : null,
    createdAt: String(row.created_at),
  };
}
