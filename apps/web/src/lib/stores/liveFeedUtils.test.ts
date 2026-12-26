import { describe, expect, it } from 'vitest';
import {
  buildLiveWebSocketUrl,
  computeReconnectDelayMs,
  shouldAutoPullNewJobs
} from './liveFeedUtils.ts';

describe('liveFeedUtils', () => {
  it('builds wss:// URL on production domain and skips WebSocket on localhost', () => {
    expect(
      buildLiveWebSocketUrl({
        protocol: 'https:',
        host: 'jobfeed.pp.ua',
        hostname: 'jobfeed.pp.ua'
      })
    ).toBe('wss://jobfeed.pp.ua/api/live');

    expect(
      buildLiveWebSocketUrl({
        protocol: 'http:',
        host: 'localhost:5173',
        hostname: 'localhost'
      })
    ).toBeNull();
  });

  it('caps reconnect backoff cleanly', () => {
    expect(computeReconnectDelayMs(0)).toBe(2000);
    expect(computeReconnectDelayMs(1)).toBe(5000);
    expect(computeReconnectDelayMs(2)).toBe(12000);
    expect(computeReconnectDelayMs(10)).toBe(30000);
  });

  it('auto-pulls only on top of / when visible and no overlay is blocking user', () => {
    expect(
      shouldAutoPullNewJobs({
        pathname: '/',
        scrollY: 0,
        hasOverlayOpen: false,
        isPageHidden: false
      })
    ).toBe(true);

    expect(
      shouldAutoPullNewJobs({
        pathname: '/',
        scrollY: 320,
        hasOverlayOpen: false,
        isPageHidden: false
      })
    ).toBe(false);

    expect(
      shouldAutoPullNewJobs({
        pathname: '/',
        scrollY: 0,
        hasOverlayOpen: true,
        isPageHidden: false
      })
    ).toBe(false);

    expect(
      shouldAutoPullNewJobs({
        pathname: '/tracker',
        scrollY: 0,
        hasOverlayOpen: false,
        isPageHidden: false
      })
    ).toBe(false);
  });
});
