import {
  normalizeLinkedInSearchUrl,
  toPublicLinkedInSearchUrl
} from '../../parsers/linkedin/LinkedInParser.ts';
import { fetchHtml, HttpFetchError } from './fetchHtml.ts';

export type LinkedInFetchStrategy = 'guest' | 'ssr' | 'guest-retry';

export interface LinkedInFetchResult {
  html: string;
  resolvedUrl: string;
  strategy: LinkedInFetchStrategy;
}

export interface FetchLinkedInOptions {
  fetchHtmlFn?: typeof fetchHtml;
  sleepFn?: (ms: number) => Promise<void>;
}

const DEFAULT_COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2 години
const MIN_COOLDOWN_MS = 30 * 60 * 1000; // 30 хв
const MAX_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 годин

const ALT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:136.0) Gecko/20100101 Firefox/136.0';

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
 * 3-крокова pure-HTTP стратегія завантаження публічної видачі LinkedIn (< 5с у найгіршому випадку,
 * без важкого Browser Rendering, який на Free-плані зависає на 180с або бʼється в session rate-limit):
 * 1. Публічний guest API (`/jobs-guest/jobs/api/seeMoreJobPostings/search`) — ~40 КБ.
 * 2. При HTTP 429 (через 1.2с) — публічна SSR-сторінка (`/jobs/search/`), що має ті самі `.base-search-card`.
 * 3. При HTTP 429 на обох (через 2.2с) — одна повторна спроба guest API (часто проходить на свіжому egress-зʼєднанні).
 * Якщо всі 3 спроби повертають 429 — прокидає HttpFetchError(429) для чистого cooldown у D1.
 */
export async function fetchLinkedInHtml(
  rawUrl: string,
  options: FetchLinkedInOptions = {}
): Promise<LinkedInFetchResult> {
  const htmlFetcher = options.fetchHtmlFn ?? fetchHtml;
  const sleep = options.sleepFn ?? defaultSleep;

  const guestUrl = normalizeLinkedInSearchUrl(rawUrl);
  const publicUrl = toPublicLinkedInSearchUrl(rawUrl);

  let lastError: unknown;

  // Step 1: Guest API
  try {
    const html = await htmlFetcher(guestUrl, {
      timeoutMs: 12_000,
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

  // Step 2: Public SSR search page (/jobs/search/)
  if (publicUrl !== guestUrl) {
    await sleep(1_200);
    try {
      const html = await htmlFetcher(publicUrl, {
        timeoutMs: 12_000,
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

  // Step 3: One polite retry on guest API after short backoff
  await sleep(2_200);
  try {
    const html = await htmlFetcher(guestUrl, {
      timeoutMs: 12_000,
      userAgent: ALT_USER_AGENT,
      headers: {
        Referer: publicUrl,
        'Cache-Control': 'no-cache'
      }
    });
    return { html, resolvedUrl: guestUrl, strategy: 'guest-retry' };
  } catch (error) {
    lastError = error;
  }

  throw lastError;
}
