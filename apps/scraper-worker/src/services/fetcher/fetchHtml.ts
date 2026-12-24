export interface FetchHtmlOptions {
  timeoutMs?: number;
  userAgent?: string;
  headers?: Record<string, string>;
}

const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';

export function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

export function parseRetryAfterSeconds(
  rawHeader: string | null | undefined,
  nowMs = Date.now()
): number | undefined {
  if (!rawHeader) return undefined;
  const trimmed = rawHeader.trim();
  if (!trimmed) return undefined;

  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
  }

  const targetMs = Date.parse(trimmed);
  if (!Number.isNaN(targetMs)) {
    const diffSec = Math.ceil((targetMs - nowMs) / 1000);
    return diffSec > 0 ? diffSec : undefined;
  }

  return undefined;
}

export class HttpFetchError extends Error {
  readonly status: number;
  readonly url: string;
  readonly retryable: boolean;
  readonly retryAfterSeconds?: number;

  constructor(status: number, url: string, detail?: string, retryAfterSeconds?: number) {
    super(detail ? `HTTP ${status} while fetching ${url} (${detail})` : `HTTP ${status} while fetching ${url}`);
    this.name = 'HttpFetchError';
    this.status = status;
    this.url = url;
    this.retryable = isRetryableHttpStatus(status);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function isRetryableError(error: unknown): boolean {
  if (error instanceof HttpFetchError) {
    return error.retryable;
  }
  return true;
}

export async function fetchHtml(
  url: string,
  options: FetchHtmlOptions = {}
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
  const isFeed = /\/feeds\/|\.(?:rss|xml)(?:\?|$)/i.test(url);

  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': options.userAgent ?? DEFAULT_USER_AGENT,
        Accept: isFeed
          ? 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8'
          : 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'uk-UA,uk;q=0.9,en-US;q=0.8,en;q=0.7',
        ...(options.headers ?? {})
      }
    });

    if (!response.ok) {
      const serverHeader = response.headers.get('server');
      const cfMitigated = response.headers.get('cf-mitigated');
      const detail = [serverHeader, cfMitigated].filter(Boolean).join(', ') || undefined;
      const retryAfterSeconds = parseRetryAfterSeconds(response.headers.get('retry-after'));
      throw new HttpFetchError(response.status, url, detail, retryAfterSeconds);
    }

    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}
