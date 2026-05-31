import { describe, it, expect } from 'vitest';
import { planFeedSegments, rotateContentPool } from '../src/feed/engine';
import type { ContentItem } from '@drivewave/shared';

const mockContent = (id: string, secs = 60): ContentItem => ({
  id,
  title: `Item ${id}`,
  sourceName: 'Test',
  sourceUrl: null,
  contentType: 'briefing',
  topicId: 'topic-news',
  summaryText: 'Summary',
  transcriptText: 'Transcript',
  audioR2Key: null,
  durationSeconds: secs,
  status: 'published',
  publishedAt: new Date().toISOString(),
});

describe('planFeedSegments', () => {
  it('excludes sponsored content for premium users', () => {
    const segments = planFeedSegments({
      rankedContent: [mockContent('c1'), mockContent('c2')],
      targetSeconds: 600,
      sponsoredContent: mockContent('ad1', 30),
      sponsoredAllowed: false,
      sponsoredImpressionsToday: 0,
      frequencyCap: 1,
      introText: 'Intro',
      weatherSummary: 'Weather',
      trafficSummary: 'Traffic',
      weatherIsMock: true,
      trafficIsMock: true,
      city: 'TP.HCM',
      weatherProvider: 'mock',
      trafficProvider: 'mock',
    });
    expect(segments.some((s) => s.isSponsored)).toBe(false);
  });

  it('inserts sponsored when eligible and under frequency cap', () => {
    const segments = planFeedSegments({
      rankedContent: [mockContent('c1', 120), mockContent('c2', 120), mockContent('c3', 120)],
      targetSeconds: 600,
      sponsoredContent: mockContent('ad1', 30),
      sponsoredAllowed: true,
      sponsoredImpressionsToday: 0,
      frequencyCap: 1,
      introText: 'Intro',
      weatherSummary: 'Weather',
      trafficSummary: 'Traffic',
      weatherIsMock: true,
      trafficIsMock: true,
      city: 'TP.HCM',
      weatherProvider: 'mock',
      trafficProvider: 'mock',
    });
    expect(segments.some((s) => s.isSponsored)).toBe(true);
  });

  it('respects frequency cap', () => {
    const segments = planFeedSegments({
      rankedContent: [mockContent('c1', 120), mockContent('c2', 120), mockContent('c3', 120)],
      targetSeconds: 600,
      sponsoredContent: mockContent('ad1', 30),
      sponsoredAllowed: true,
      sponsoredImpressionsToday: 1,
      frequencyCap: 1,
      introText: 'Intro',
      weatherSummary: 'Weather',
      trafficSummary: 'Traffic',
      weatherIsMock: true,
      trafficIsMock: true,
      city: 'TP.HCM',
      weatherProvider: 'mock',
      trafficProvider: 'mock',
    });
    expect(segments.some((s) => s.isSponsored)).toBe(false);
  });

  it('skips weather and traffic on feed round 2+', () => {
    const segments = planFeedSegments({
      rankedContent: [mockContent('c1')],
      targetSeconds: 600,
      sponsoredContent: null,
      sponsoredAllowed: false,
      sponsoredImpressionsToday: 0,
      frequencyCap: 1,
      introText: 'Tiếp theo',
      weatherSummary: 'Weather',
      trafficSummary: 'Traffic',
      weatherIsMock: true,
      trafficIsMock: true,
      city: 'TP.HCM',
      weatherProvider: 'mock',
      trafficProvider: 'mock',
      feedRound: 2,
    });
    expect(segments.some((s) => s.segmentType === 'weather')).toBe(false);
    expect(segments.some((s) => s.segmentType === 'traffic')).toBe(false);
    expect(segments[0].segmentType).toBe('intro');
  });
});

describe('rotateContentPool', () => {
  it('rotates order by feed round', () => {
    const pool = [mockContent('a'), mockContent('b'), mockContent('c')];
    const r2 = rotateContentPool(pool, 2);
    expect(r2.map((i) => i.id)).toEqual(['b', 'c', 'a']);
  });
});

describe('auth roles', () => {
  it('isAdminRole recognizes admin variants', async () => {
    const { isAdminRole } = await import('../src/lib/auth');
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('content_admin')).toBe(true);
    expect(isAdminRole('super_admin')).toBe(true);
    expect(isAdminRole('user')).toBe(false);
  });
});

describe('validation', () => {
  it('rejects weak passwords', async () => {
    const { validatePassword } = await import('../src/lib/validation');
    const { AppError } = await import('../src/lib/errors');
    expect(() => validatePassword('short')).toThrow(AppError);
    expect(() => validatePassword('longenough')).not.toThrow();
  });
});
