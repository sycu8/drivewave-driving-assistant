export type UserRole = 'user' | 'premium_user' | 'content_admin' | 'super_admin' | 'admin';

export type AnalyticsEventName =
  | 'user_signed_up'
  | 'onboarding_started'
  | 'onboarding_completed'
  | 'drive_session_started'
  | 'feed_generated'
  | 'content_played'
  | 'content_skipped'
  | 'content_completed'
  | 'content_saved'
  | 'voice_command_used'
  | 'weather_requested'
  | 'traffic_requested'
  | 'ad_impression'
  | 'ad_skipped'
  | 'premium_page_viewed'
  | 'premium_upgrade_started'
  | 'premium_activated'
  | 'session_completed'
  | 'feedback_submitted';

export interface ApiErrorBody {
  error: string;
  code?: string;
  requestId?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export type PreferredLanguage = 'vi' | 'en';

export type DriverType =
  | 'commuter'
  | 'ride_hailing'
  | 'taxi'
  | 'truck_logistics'
  | 'office_daily';

export type Mood = 'calm' | 'focused' | 'energetic' | 'news_heavy' | 'light';

export type PremiumStatus = 'free' | 'premium';

export type ContentStatus = 'draft' | 'published' | 'archived';

export type ListenEventType =
  | 'play'
  | 'pause'
  | 'complete'
  | 'skip'
  | 'save'
  | 'seek';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export interface UserProfile {
  userId: string;
  driverType: DriverType | null;
  city: string | null;
  preferredLanguage: PreferredLanguage;
  defaultDriveDurationMinutes: number;
  premiumStatus: PremiumStatus;
  onboardingCompleted: boolean;
}

export interface Topic {
  id: string;
  name: string;
  category: string;
  isActive: boolean;
}

export interface TopicPreference {
  topicId: string;
  weight: number;
}

export interface ContentItem {
  id: string;
  title: string;
  sourceName: string | null;
  sourceUrl: string | null;
  contentType: string;
  topicId: string | null;
  summaryText: string | null;
  transcriptText: string | null;
  audioR2Key: string | null;
  durationSeconds: number;
  status: ContentStatus;
  publishedAt: string | null;
}

export interface FeedItem {
  id: string;
  sessionId: string;
  contentItemId: string | null;
  position: number;
  reason: string;
  isSponsored: boolean;
  segmentType: 'content' | 'weather' | 'traffic' | 'intro' | 'sponsored';
  content?: ContentItem;
}

export interface DriveSession {
  id: string;
  userId: string;
  city: string | null;
  routeLabel: string | null;
  mood: Mood;
  durationMinutes: number;
  startedAt: string;
  endedAt: string | null;
}

export interface ListenEvent {
  id: string;
  userId: string;
  sessionId: string | null;
  contentItemId: string | null;
  eventType: ListenEventType;
  positionSeconds: number | null;
  createdAt: string;
}

export interface WeatherContext {
  provider: string;
  isMock: boolean;
  city: string;
  summary: string;
  temperatureC: number | null;
  updatedAt: string;
}

export interface TrafficContext {
  provider: string;
  isMock: boolean;
  city: string;
  routeLabel: string | null;
  summary: string;
  congestionLevel: 'low' | 'medium' | 'high';
  updatedAt: string;
}

export interface VoiceCommandResult {
  action: string;
  message: string;
  payload?: Record<string, unknown>;
}

export interface Entitlements {
  premiumStatus: PremiumStatus;
  adsEnabled: boolean;
  maxSessionMinutes: number;
  sponsoredSlotsAllowed: boolean;
}
