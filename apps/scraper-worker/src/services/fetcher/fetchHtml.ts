export interface FetchHtmlOptions {
  timeoutMs?: number;
  userAgent?: string;
}

const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

export class HttpFetchError extends Error {
  readonly status: number;
  readonly url: string;
  readonly retryable: boolean;

  constructor(status: number, url: string, detail?: string) {
    super(detail ? `HTTP ${status} while fetching ${url} (${detail})` : `HTTP ${status} while fetching ${url}`);
    this.name = 'HttpFetchError';
    this.status = status;
    this.url = url;
    this.retryable = isRetryableHttpStatus(status);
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
        'Accept-Language': 'uk-UA,uk;q=0.9,en-US;q=0.8,en;q=0.7'
      }
    });

    if (!response.ok) {
      const serverHeader = response.headers.get('server');
      const cfMitigated = response.headers.get('cf-mitigated');
      const detail = [serverHeader, cfMitigated].filter(Boolean).join(', ') || undefined;
      throw new HttpFetchError(response.status, url, detail);
    }

    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}
