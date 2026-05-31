import { describe, it, expect } from 'vitest';
import { normalizeCityName } from '../src/services/location-service';

describe('location-service', () => {
  it('normalizes common Vietnamese city aliases', () => {
    expect(normalizeCityName('Ho Chi Minh City')).toBe('TP.HCM');
    expect(normalizeCityName('Hanoi')).toBe('Hà Nội');
    expect(normalizeCityName('Da Nang')).toBe('Đà Nẵng');
    expect(normalizeCityName('TP.HCM')).toBe('TP.HCM');
  });
});
