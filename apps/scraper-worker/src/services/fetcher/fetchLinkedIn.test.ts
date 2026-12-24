import type { BrowserWorker } from '@cloudflare/puppeteer';
import { describe, expect, it, vi } from 'vitest';
import { HttpFetchError, parseRetryAfterSeconds } from './fetchHtml.ts';
import { computeCooldownDurationMs, fetchLinkedInHtml } from './fetchLinkedIn.ts';

describe('fetchLinkedInHtml', () => {
  const rawUrl =
    'https://www.linkedin.com/jobs/search/?keywords=Shopify%20Liquid&location=Ukraine&f_WT=2&f_TPR=r604800';
  const noopSleep = async () => {};

  it('uses guest API directly when it succeeds', async () => {
    const fetchHtmlFn = vi.fn().mockResolvedValue('<li>guest cards</li>');
    const fetchBrowserFn = vi.fn();

    const result = await fetchLinkedInHtml(rawUrl, {
      fetchHtmlFn,
      fetchBrowserFn,
      sleepFn: noopSleep
    });

    expect(result.strategy).toBe('guest');
    expect(result.resolvedUrl).toContain('/jobs-guest/jobs/api/seeMoreJobPostings/search');
    expect(result.html).toBe('<li>guest cards</li>');
    expect(fetchHtmlFn).toHaveBeenCalledTimes(1);
    expect(fetchBrowserFn).not.toHaveBeenCalled();
  });

  it('falls back to public SSR /jobs/search/ when guest API returns HTTP 429', async () => {
    const fetchHtmlFn = vi
      .fn()
      .mockRejectedValueOnce(new HttpFetchError(429, 'guest-url', 'cloudflare'))
      .mockResolvedValueOnce('<html>ssr cards</html>');
    const fetchBrowserFn = vi.fn();

    const result = await fetchLinkedInHtml(rawUrl, {
      fetchHtmlFn,
      fetchBrowserFn,
      sleepFn: noopSleep
    });

    expect(result.strategy).toBe('ssr');
    expect(result.resolvedUrl).toBe(rawUrl);
    expect(result.html).toBe('<html>ssr cards</html>');
    expect(fetchHtmlFn).toHaveBeenCalledTimes(2);
    expect(fetchBrowserFn).not.toHaveBeenCalled();
  });

  it('falls back to Browser Rendering when both guest API and SSR return HTTP 429', async () => {
    const fetchHtmlFn = vi
      .fn()
      .mockRejectedValueOnce(new HttpFetchError(429, 'guest-url', 'cloudflare'))
      .mockRejectedValueOnce(new HttpFetchError(429, 'ssr-url', 'cloudflare'));
    const fetchBrowserFn = vi.fn().mockResolvedValue('<html>browser cards</html>');
    const fakeBrowser = {} as BrowserWorker;

    const result = await fetchLinkedInHtml(rawUrl, {
      browser: fakeBrowser,
      fetchHtmlFn,
      fetchBrowserFn,
      sleepFn: noopSleep
    });

    expect(result.strategy).toBe('browser');
    expect(result.resolvedUrl).toBe(rawUrl);
    expect(result.html).toBe('<html>browser cards</html>');
    expect(fetchBrowserFn).toHaveBeenCalledTimes(1);
  });

  it('does not fall back on non-429 errors (e.g. HTTP 404)', async () => {
    const fetchHtmlFn = vi.fn().mockRejectedValueOnce(new HttpFetchError(404, 'guest-url'));
    const fetchBrowserFn = vi.fn();

    await expect(
      fetchLinkedInHtml(rawUrl, {
        browser: {} as BrowserWorker,
        fetchHtmlFn,
        fetchBrowserFn,
        sleepFn: noopSleep
      })
    ).rejects.toMatchObject({ status: 404 });

    expect(fetchHtmlFn).toHaveBeenCalledTimes(1);
    expect(fetchBrowserFn).not.toHaveBeenCalled();
  });

  it('parses Retry-After and clamps cooldown duration between 30m and 6h', () => {
    const now = Date.UTC(2026, 11, 24, 22, 0, 0);
    expect(parseRetryAfterSeconds('3600', now)).toBe(3600);
    expect(parseRetryAfterSeconds('Thu, 24 Dec 2026 22:10:00 GMT', now)).toBe(600);

    const shortErr = new HttpFetchError(429, rawUrl, 'cloudflare', 60);
    expect(computeCooldownDurationMs(shortErr)).toBe(30 * 60 * 1000);

    const midErr = new HttpFetchError(429, rawUrl, 'cloudflare', 5400);
    expect(computeCooldownDurationMs(midErr)).toBe(5400 * 1000);

    const longErr = new HttpFetchError(429, rawUrl, 'cloudflare', 86400);
    expect(computeCooldownDurationMs(longErr)).toBe(6 * 60 * 60 * 1000);

    const noHeaderErr = new HttpFetchError(429, rawUrl, 'cloudflare');
    expect(computeCooldownDurationMs(noHeaderErr)).toBe(2 * 60 * 60 * 1000);
  });
});
