import { HttpFetchError } from './fetchHtml.ts';

export interface FetchRssViaJsonOptions {
  apiKey?: string;
  count?: number;
  timeoutMs?: number;
}

interface Rss2JsonEnvelope {
  status?: string;
  message?: string;
  items?: unknown[];
}

export function isDouRssFeedUrl(url: string): boolean {
  return /^https:\/\/jobs\.dou\.ua\/vacancies\/feeds\//i.test(url.trim());
}

/**
 * Отримує публічний RSS-фід у форматі JSON через api.rss2json.com.
 * Використовується у Cloudflare Workers для DOU RSS, оскільки зона dou.ua
 * блокує прямі subrequest-и з мережі Cloudflare Workers (HTTP 403).
 */
export async function fetchRssViaJson(
  rssUrl: string,
  options: FetchRssViaJsonOptions = {}
): Promise<string> {
  const endpoint = new URL('https://api.rss2json.com/v1/api.json');
  endpoint.searchParams.set('rss_url', rssUrl);

  if (options.apiKey?.trim()) {
    endpoint.searchParams.set('api_key', options.apiKey.trim());
    if (options.count && options.count > 0) {
      endpoint.searchParams.set('count', String(options.count));
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);

  try {
    const response = await fetch(endpoint.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'JobFeed-Worker/1.0'
      }
    });

    if (!response.ok) {
      const serverHeader = response.headers.get('server') ?? undefined;
      throw new HttpFetchError(response.status, rssUrl, serverHeader ? `rss2json/${serverHeader}` : 'rss2json');
    }

    const rawText = await response.text();
    let parsed: Rss2JsonEnvelope;
    try {
      parsed = JSON.parse(rawText) as Rss2JsonEnvelope;
    } catch {
      throw new HttpFetchError(502, rssUrl, 'rss2json invalid JSON');
    }

    if (parsed.status !== 'ok') {
      const msg = parsed.message ?? 'unknown rss2json error';
      // Порожній RSS-фід (наприклад, коли на DOU 0 вакансій за ключовим словом Nuxt/Liquid)
      if (/no\s+items|empty|0\s+items/i.test(msg)) {
        return JSON.stringify({ status: 'ok', items: [] });
      }
      if (/rate\s*limit|too\s+many/i.test(msg)) {
        throw new HttpFetchError(429, rssUrl, `rss2json: ${msg}`);
      }
      throw new HttpFetchError(422, rssUrl, `rss2json: ${msg}`);
    }

    return rawText;
  } finally {
    clearTimeout(timeout);
  }
}
