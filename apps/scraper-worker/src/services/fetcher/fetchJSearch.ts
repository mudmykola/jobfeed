import { HttpFetchError, parseRetryAfterSeconds } from './fetchHtml.ts';

export interface FetchJSearchOptions {
  apiKey: string;
  apiHost?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export interface JSearchRequestParams {
  query: string;
  num_pages: string;
  date_posted: 'all' | 'today' | '3days' | 'week' | 'month';
  work_from_home?: 'true';
  country?: string;
}

interface JSearchEnvelope {
  status?: string;
  error?: { message?: string } | string;
  message?: string;
  data?: unknown;
}

const COUNTRY_NAME_TO_ISO: Record<string, string> = {
  ukraine: 'ua',
  україна: 'ua',
  poland: 'pl',
  germany: 'de',
  'european union': 'de',
  europe: 'de',
  'united kingdom': 'gb',
  uk: 'gb',
  'united states': 'us',
  usa: 'us',
  canada: 'ca',
  netherlands: 'nl',
  spain: 'es',
  portugal: 'pt'
};

function mapLinkedInTimeRangeToDatePosted(
  rawTpr: string | null
): 'all' | 'today' | '3days' | 'week' | 'month' {
  if (!rawTpr) return 'week';
  const match = rawTpr.match(/r(\d+)/i);
  if (!match?.[1]) return 'week';

  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds) || seconds <= 0) return 'week';
  if (seconds <= 86_400) return 'today';
  if (seconds <= 259_200) return '3days';
  if (seconds <= 604_800) return 'week';
  return 'month';
}

function extractApiErrorDetail(rawText: string): string | null {
  try {
    const parsed = JSON.parse(rawText) as { message?: unknown; error?: unknown };
    if (typeof parsed.message === 'string' && parsed.message.trim()) {
      return parsed.message.trim().slice(0, 140);
    }
    if (typeof parsed.error === 'string' && parsed.error.trim()) {
      return parsed.error.trim().slice(0, 140);
    }
  } catch {
    // plain text body
  }
  const plain = rawText.replace(/\s+/g, ' ').trim();
  return plain ? plain.slice(0, 120) : null;
}

/**
 * Конвертує збережений у /sources URL пошуку LinkedIn
 * у параметри запиту для JSearch API `/search-v2` (Google for Jobs / LinkedIn).
 */
export function buildJSearchRequestParams(linkedInUrl: string): JSearchRequestParams {
  let keywords = 'Frontend Developer';
  let location = '';
  let isRemote = false;
  let datePosted: 'all' | 'today' | '3days' | 'week' | 'month' = 'week';

  try {
    const parsed = new URL(linkedInUrl);
    const rawKeywords = parsed.searchParams.get('keywords')?.trim();
    if (rawKeywords) keywords = rawKeywords;

    location = parsed.searchParams.get('location')?.trim() ?? '';

    const workType = parsed.searchParams.get('f_WT') ?? '';
    isRemote = workType.split(',').includes('2');

    datePosted = mapLinkedInTimeRangeToDatePosted(parsed.searchParams.get('f_TPR'));
  } catch {
    // Fallback до дефолтних параметрів при невалідному URL
  }

  const normalizedLocation = /^european\s+union$/i.test(location) ? 'Europe' : location;
  const baseQuery = normalizedLocation ? `${keywords} in ${normalizedLocation}` : keywords;
  const query = /\bvia\s+linkedin\b/i.test(baseQuery) ? baseQuery : `${baseQuery} via linkedin`;
  const country = location ? COUNTRY_NAME_TO_ISO[location.toLowerCase()] : undefined;

  return {
    query,
    num_pages: '1',
    date_posted: datePosted,
    ...(isRemote ? { work_from_home: 'true' as const } : {}),
    ...(country ? { country } : {})
  };
}

/**
 * Завантажує вакансії (включно з LinkedIn) через JSearch API `/search-v2` на RapidAPI.
 * Працює стабільно з Cloudflare Workers без HTTP 429 від LinkedIn AS13335.
 */
export async function fetchLinkedInViaJSearch(
  linkedInUrl: string,
  options: FetchJSearchOptions
): Promise<string> {
  const apiKey = options.apiKey.trim();
  if (!apiKey) {
    throw new HttpFetchError(401, linkedInUrl, 'jsearch: missing JSEARCH_API_KEY');
  }

  const apiHost = (options.apiHost ?? 'jsearch.p.rapidapi.com').trim();
  const params = buildJSearchRequestParams(linkedInUrl);
  const endpoint = new URL(`https://${apiHost}/search-v2`);

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      endpoint.searchParams.set(key, value);
    }
  }

  const fetchImpl = options.fetchFn ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);

  try {
    const response = await fetchImpl(endpoint.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'x-rapidapi-key': apiKey,
        'x-rapidapi-host': apiHost
      }
    });

    if (!response.ok) {
      const retryAfterSeconds = parseRetryAfterSeconds(response.headers.get('retry-after'));
      const bodyText = await response.text().catch(() => '');
      const reason = extractApiErrorDetail(bodyText);
      const detail = reason ? `jsearch/rapidapi: ${reason}` : 'jsearch/rapidapi';
      throw new HttpFetchError(response.status, linkedInUrl, detail, retryAfterSeconds);
    }

    const rawText = await response.text();
    let envelope: JSearchEnvelope;
    try {
      envelope = JSON.parse(rawText) as JSearchEnvelope;
    } catch {
      throw new HttpFetchError(502, linkedInUrl, 'jsearch invalid JSON');
    }

    if (envelope.status && envelope.status.toUpperCase() !== 'OK') {
      const errMsg =
        typeof envelope.error === 'string'
          ? envelope.error
          : envelope.error?.message ?? envelope.message ?? envelope.status;
      throw new HttpFetchError(422, linkedInUrl, `jsearch: ${errMsg}`);
    }

    return rawText;
  } finally {
    clearTimeout(timeout);
  }
}
