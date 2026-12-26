import { describe, expect, it } from 'vitest';
import { sanitizePathForAnalytics } from './events';

describe('analytics events helpers', () => {
  it('strips query parameters and fragments from paths to prevent syncKey leakage', () => {
    expect(sanitizePathForAnalytics('/?syncKey=JF-1234-5678-9012')).toBe('/');
    expect(sanitizePathForAnalytics('/tracker?tab=funnel&period=30d#top')).toBe('/tracker');
    expect(sanitizePathForAnalytics('sources')).toBe('/sources');
    expect(sanitizePathForAnalytics('')).toBe('/');
  });
});
