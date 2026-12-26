import { describe, expect, it } from 'vitest';
import { buildGa4Event, isValidGa4Id } from './stream';

describe('ga4 helpers', () => {
  it('validates GA4 Measurement IDs strictly', () => {
    expect(isValidGa4Id('G-FXRCN177PZ')).toBe(true);
    expect(isValidGa4Id(' g-fxrcn177pz ')).toBe(true);
    expect(isValidGa4Id('GTM-5TNL7HJX')).toBe(false);
    expect(isValidGa4Id('')).toBe(false);
    expect(isValidGa4Id(null)).toBe(false);
    expect(isValidGa4Id('G-FXRCN177PZ&evil=1')).toBe(false);
  });

  it('maps page_viewed to standard GA4 page_view with sanitized page_location', () => {
    const mapped = buildGa4Event(
      'page_viewed',
      {
        path: '/tracker',
        locale: 'uk',
        theme: 'light',
        has_profile: true,
        has_workspace: true
      },
      'https://jobfeed.pp.ua/'
    );

    expect(mapped).toEqual({
      eventName: 'page_view',
      params: {
        page_path: '/tracker',
        page_location: 'https://jobfeed.pp.ua/tracker',
        locale: 'uk',
        theme: 'light',
        has_profile: true,
        has_workspace: true
      }
    });
  });

  it('forwards custom product events 1-to-1 with Amplitude', () => {
    const mapped = buildGa4Event('job_applied', {
      source: 'djinni',
      match_score: 92,
      had_salary: true,
      from_shortlist: false
    });

    expect(mapped.eventName).toBe('job_applied');
    expect(mapped.params).toEqual({
      source: 'djinni',
      match_score: 92,
      had_salary: true,
      from_shortlist: false
    });
  });
});
