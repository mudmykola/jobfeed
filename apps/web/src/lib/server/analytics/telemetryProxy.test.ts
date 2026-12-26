import { describe, expect, it } from 'vitest';
import {
  MAX_TELEMETRY_BODY_BYTES,
  isAllowedTelemetryOrigin,
  prepareAmplitudePayload,
  resolveAmplitudeEndpoint
} from './telemetryProxy';

describe('telemetryProxy', () => {
  it('defaults to EU data residency and supports explicit US override', () => {
    expect(resolveAmplitudeEndpoint(undefined)).toBe('https://api.eu.amplitude.com/2/httpapi');
    expect(resolveAmplitudeEndpoint('EU')).toBe('https://api.eu.amplitude.com/2/httpapi');
    expect(resolveAmplitudeEndpoint('us')).toBe('https://api2.amplitude.com/2/httpapi');
  });

  it('allows only same-origin requests and blocks cross-origin or headerless abuse', () => {
    const targetUrl = new URL('https://jobfeed.pp.ua/api/telemetry');

    const sameOriginReq = new Request(targetUrl, {
      method: 'POST',
      headers: { Origin: 'https://jobfeed.pp.ua' }
    });
    expect(isAllowedTelemetryOrigin(sameOriginReq, targetUrl)).toBe(true);

    const refererOnlyReq = new Request(targetUrl, {
      method: 'POST',
      headers: { Referer: 'https://jobfeed.pp.ua/tracker' }
    });
    expect(isAllowedTelemetryOrigin(refererOnlyReq, targetUrl)).toBe(true);

    const foreignReq = new Request(targetUrl, {
      method: 'POST',
      headers: { Origin: 'https://evil.example' }
    });
    expect(isAllowedTelemetryOrigin(foreignReq, targetUrl)).toBe(false);

    const emptyReq = new Request(targetUrl, { method: 'POST' });
    expect(isAllowedTelemetryOrigin(emptyReq, targetUrl)).toBe(false);
  });

  it('replaces placeholder api_key with server secret and strips syncKey from event properties', () => {
    const raw = JSON.stringify({
      api_key: 'jobfeed-first-party-proxy',
      events: [
        {
          event_type: 'page_viewed',
          user_id: 'ws_abc123',
          event_properties: {
            path: '/',
            ref: 'https://jobfeed.pp.ua/?syncKey=JF-1111-2222-3333&tab=board',
            syncKey: 'JF-1111-2222-3333'
          }
        }
      ]
    });

    const res = prepareAmplitudePayload(raw, 'real_secret_key_123');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const parsed = JSON.parse(res.body);
    expect(parsed.api_key).toBe('real_secret_key_123');
    expect(parsed.events[0].event_properties.syncKey).toBeUndefined();
    expect(parsed.events[0].event_properties.ref).toBe(
      'https://jobfeed.pp.ua/?syncKey=[redacted]&tab=board'
    );
  });

  it('rejects oversized or malformed payloads', () => {
    const huge = 'x'.repeat(MAX_TELEMETRY_BODY_BYTES + 10);
    expect(prepareAmplitudePayload(huge, 'k')).toMatchObject({ ok: false, status: 413 });
    expect(prepareAmplitudePayload('{bad', 'k')).toMatchObject({ ok: false, status: 400 });
    expect(prepareAmplitudePayload(JSON.stringify({ events: [] }), 'k')).toMatchObject({
      ok: false,
      status: 400
    });
  });
});
