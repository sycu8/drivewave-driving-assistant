import { describe, expect, it } from 'vitest';
import { rankContentForUser } from '../src/ai/adapter';
import { rotateContentPool } from '../src/feed/engine';
import type { ContentItem, UserProfile } from '@drivewave/shared';

const profile: UserProfile = {
  userId: 'user-1',
  driverType: 'ride_hailing',
  city: 'TP.HCM',
  preferredLanguage: 'vi',
  defaultDriveDurationMinutes: 30,
  premiumStatus: 'free',
  onboardingCompleted: true,
};

const items: ContentItem[] = [
  {
    id: 'a',
    title: 'News',
    sourceName: null,
    sourceUrl: null,
    contentType: 'briefing',
    topicId: 'topic-news',
    summaryText: 'news',
    transcriptText: null,
    audioR2Key: null,
    durationSeconds: 60,
    status: 'published',
    publishedAt: new Date().toISOString(),
  },
  {
    id: 'b',
    title: 'Music',
    sourceName: null,
    sourceUrl: null,
    contentType: 'music',
    topicId: 'topic-music',
    summaryText: 'music',
    transcriptText: null,
    audioR2Key: null,
    durationSeconds: 60,
    status: 'published',
    publishedAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'c',
    title: 'Driver tips',
    sourceName: null,
    sourceUrl: null,
    contentType: 'tips',
    topicId: 'topic-grab-tips',
    summaryText: 'tips',
    transcriptText: null,
    audioR2Key: null,
    durationSeconds: 60,
    status: 'published',
    publishedAt: new Date().toISOString(),
  },
];

describe('rankContentForUser', () => {
  it('prioritizes preferred topics and mood', () => {
    const ranked = rankContentForUser(
      profile,
      items,
      { city: 'TP.HCM', mood: 'news_heavy', durationMinutes: 30 },
      new Map([
        ['topic-news', 1],
        ['topic-music', 0.2],
      ]),
      new Set()
    );
    expect(ranked[0].topicId).toBe('topic-news');
  });

  it('boosts grab tips for ride-hailing drivers', () => {
    const ranked = rankContentForUser(
      profile,
      items,
      { city: 'TP.HCM', mood: 'calm', durationMinutes: 30 },
      new Map([['topic-grab-tips', 1], ['topic-music', 1]]),
      new Set()
    );
    expect(ranked.some((i) => i.id === 'c')).toBe(true);
  });

  it('excludes skipped content', () => {
    const ranked = rankContentForUser(
      profile,
      items,
      { city: 'TP.HCM', mood: 'calm', durationMinutes: 30 },
      new Map(),
      new Set(['a'])
    );
    expect(ranked.find((i) => i.id === 'a')).toBeUndefined();
  });
});

describe('rotateContentPool (engine)', () => {
  it('returns same pool when only one item', () => {
    const single = [items[0]];
    expect(rotateContentPool(single, 3)).toHaveLength(1);
  });
});
