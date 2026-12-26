import { describe, expect, it } from 'vitest';
import { buildGtmPayload, isValidGtmId } from './gtm';

describe('gtm helpers', () => {
  it('validates GTM container IDs strictly', () => {
    expect(isValidGtmId('GTM-5TNL7HJX')).toBe(true);
    expect(isValidGtmId(' gtm-5tnl7hjx ')).toBe(true);
    expect(isValidGtmId('G-12345678')).toBe(false);
    expect(isValidGtmId('')).toBe(false);
    expect(isValidGtmId(null)).toBe(false);
    expect(isValidGtmId('GTM-5TNL7HJX&evil=1')).toBe(false);
  });

  it('builds clean dataLayer payloads with sanitized page_location for page_viewed', () => {
    const payload = buildGtmPayload(
      'page_viewed',
      {
        path: '/tracker',
        locale: 'uk',
        theme: 'dark',
        has_profile: true,
        has_workspace: true
      },
      { origin: 'https://jobfeed.pp.ua/', userId: 'ws_12345' }
    );

    expect(payload).toEqual({
      event: 'page_viewed',
      path: '/tracker',
      page_path: '/tracker',
      page_location: 'https://jobfeed.pp.ua/tracker',
      locale: 'uk',
      theme: 'dark',
      has_profile: true,
      has_workspace: true,
      user_id: 'ws_12345'
    });
  });

  it('forwards product events cleanly without leaking page_location', () => {
    const payload = buildGtmPayload(
      'job_applied',
      {
        source: 'djinni',
        match_score: 88,
        had_salary: true,
        from_shortlist: true
      },
      { userId: 'ws_12345' }
    );

    expect(payload.event).toBe('job_applied');
    expect(payload.source).toBe('djinni');
    expect(payload.user_id).toBe('ws_12345');
    expect(payload.page_location).toBeUndefined();
  });
});
