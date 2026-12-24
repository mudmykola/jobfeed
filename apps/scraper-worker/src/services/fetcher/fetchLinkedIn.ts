import type { BrowserWorker } from '@cloudflare/puppeteer';
import {
  normalizeLinkedInSearchUrl,
  toPublicLinkedInSearchUrl
} from '../../parsers/linkedin/LinkedInParser.ts';
import { fetchBrowser } from './fetchBrowser.ts';
import { fetchHtml, HttpFetchError } from './fetchHtml.ts';

export type LinkedInFetchStrategy = 'guest' | 'ssr' | 'browser';

export interface LinkedInFetchResult {
  html: string;
  resolvedUrl: string;
  strategy: LinkedInFetchStrategy;
}

export interface FetchLinkedInOptions {
  browser?: BrowserWorker;
  fetchHtmlFn?: typeof fetchHtml;
  fetchBrowserFn?: typeof fetchBrowser;
  sleepFn?: (ms: number) => Promise<void>;
}

const DEFAULT_COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2 години
const MIN_COOLDOWN_MS = 30 * 60 * 1000; // 30 хв
const MAX_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 годин

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function computeCooldownDurationMs(
  error: HttpFetchError,
  defaultMs = DEFAULT_COOLDOWN_MS
): number {
  if (error.retryAfterSeconds && error.retryAfterSeconds > 0) {
    const requestedMs = error.retryAfterSeconds * 1000;
    return Math.min(MAX_COOLDOWN_MS, Math.max(MIN_COOLDOWN_MS, requestedMs));
  }
  return defaultMs;
}

/**
 * 3-рівнева стратегія завантаження публічної видачі LinkedIn без обходу антибот-захисту:
 * 1. Публічний guest API (`/jobs-guest/jobs/api/seeMoreJobPostings/search`) — найлегший (~40 КБ).
 * 2. При HTTP 429 — публічна SSR-сторінка (`/jobs/search/`), що містить ті самі `.base-search-card`.
 * 3. При HTTP 429 на обох — Cloudflare Browser Rendering (`env.BROWSER`), якщо підключено.
 * Якщо всі рівні повертають 429 (або будь-яку іншу помилку) — прокидає HttpFetchError для cooldown.
 */
export async function fetchLinkedInHtml(
  rawUrl: string,
  options: FetchLinkedInOptions = {}
): Promise<LinkedInFetchResult> {
  const htmlFetcher = options.fetchHtmlFn ?? fetchHtml;
  const browserFetcher = options.fetchBrowserFn ?? fetchBrowser;
  const sleep = options.sleepFn ?? defaultSleep;

  const guestUrl = normalizeLinkedInSearchUrl(rawUrl);
  const publicUrl = toPublicLinkedInSearchUrl(rawUrl);

  let lastError: unknown;

  // Tier 1: Guest API
  try {
    const html = await htmlFetcher(guestUrl, {
      headers: {
        Referer: publicUrl,
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    return { html, resolvedUrl: guestUrl, strategy: 'guest' };
  } catch (error) {
    lastError = error;
    if (!(error instanceof HttpFetchError) || error.status !== 429) {
      throw error;
    }
  }

  // Tier 2: Public SSR search page (/jobs/search/)
  if (publicUrl !== guestUrl) {
    await sleep(450);
    try {
      const html = await htmlFetcher(publicUrl, {
        headers: {
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Sec-Fetch-User': '?1',
          'Upgrade-Insecure-Requests': '1'
        }
      });
      return { html, resolvedUrl: publicUrl, strategy: 'ssr' };
    } catch (error) {
      lastError = error;
      if (!(error instanceof HttpFetchError) || error.status !== 429) {
        throw error;
      }
    }
  }

  // Tier 3: Cloudflare Browser Rendering (env.BROWSER)
  if (options.browser) {
    await sleep(450);
    const html = await browserFetcher(options.browser, publicUrl, {
      waitUntil: 'domcontentloaded',
      timeoutMs: 25_000
    });
    return { html, resolvedUrl: publicUrl, strategy: 'browser' };
  }

  throw lastError;
}
