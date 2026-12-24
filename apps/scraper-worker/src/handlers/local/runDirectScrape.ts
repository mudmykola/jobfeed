import {
  clearSourceCooldown,
  createDb,
  getActiveSources,
  getAllSources,
  setSourceCooldown
} from '@jobfeed/db';
import type { NormalizedJob, SourceSlug } from '@jobfeed/shared';
import { getParser } from '../../parsers/core/parserRegistry.ts';
import { fetchHtml, HttpFetchError } from '../../services/fetcher/fetchHtml.ts';
import { fetchLinkedInHtml } from '../../services/fetcher/fetchLinkedIn.ts';
import { saveParsedJobs } from '../../services/storage/saveParsedJobs.ts';
import { splitSourceUrls } from '../scheduled/handleCron.ts';

export interface DirectScrapeSourceResult {
  source: SourceSlug;
  status: 'success' | 'partial' | 'error';
  jobsFound: number;
  jobsCreated: number;
  durationMs: number;
  errorMessage: string | null;
}

export interface DirectScrapeSummary {
  sourcesProcessed: number;
  totalFound: number;
  totalCreated: number;
  results: DirectScrapeSourceResult[];
}

function buildPagedUrl(baseUrl: string, page: number): string {
  if (page <= 1) return baseUrl;
  const parsed = new URL(baseUrl);
  parsed.searchParams.set('page', String(page));
  return parsed.toString();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Виконує прямий парсинг активних HTML-джерел (використовується для локального запуску
 * без Cloudflare Queues або ручної перевірки окремого парсера).
 */
export async function runDirectScrape(
  d1: D1Database,
  options: { pagesPerSource?: number; sourceSlug?: SourceSlug } = {}
): Promise<DirectScrapeSummary> {
  const pagesPerSource = Math.max(1, options.pagesPerSource ?? 1);
  const db = createDb(d1);
  const targetSources = options.sourceSlug
    ? (await getAllSources(db)).filter((s) => s.slug === options.sourceSlug)
    : await getActiveSources(db);
  const results: DirectScrapeSourceResult[] = [];

  for (const source of targetSources) {
    const startedAt = Date.now();
    const parser = getParser(source.slug);

    if (!parser || source.parserType === 'browser') {
      const msg =
        source.parserType === 'browser'
          ? 'Джерело потребує Cloudflare Browser Rendering (env.BROWSER)'
          : `Парсер для "${source.slug}" не зареєстровано`;

      await saveParsedJobs({
        d1,
        source: source.slug,
        jobsFound: 0,
        newJobs: [],
        durationMs: Date.now() - startedAt,
        status: 'partial',
        errorMessage: msg
      });

      results.push({
        source: source.slug,
        status: 'partial',
        jobsFound: 0,
        jobsCreated: 0,
        durationMs: Date.now() - startedAt,
        errorMessage: msg
      });
      continue;
    }

    try {
      const collected: NormalizedJob[] = [];
      const seenIds = new Set<string>();
      const urls = splitSourceUrls(source.baseUrl);
      let urlIndex = 0;

      for (const targetUrl of urls) {
        if (source.slug === 'linkedin' && urlIndex > 0) {
          await sleep(1500);
        }
        urlIndex += 1;

        for (let page = 1; page <= pagesPerSource; page += 1) {
          const pagedUrl = buildPagedUrl(targetUrl, page);
          let html: string;
          let fetchUrl = pagedUrl;
          if (source.slug === 'linkedin') {
            const linkedInRes = await fetchLinkedInHtml(pagedUrl);
            html = linkedInRes.html;
            fetchUrl = linkedInRes.resolvedUrl;
          } else {
            html = await fetchHtml(pagedUrl);
          }
          const parsed = parser.parse(html, fetchUrl);

          for (const job of parsed) {
            if (!seenIds.has(job.externalId)) {
              seenIds.add(job.externalId);
              collected.push(job);
            }
          }
        }
      }

      // Локальне збагачення деталей (обмежене, щоб не перевищувати rate-limit)
      const enriched: NormalizedJob[] = [];
      let enrichedCount = 0;
      let rateLimited = false;
      const maxEnrichments = source.slug === 'linkedin' ? 3 : 6;

      for (const job of collected) {
        if (
          !parser.enrichJobFromDetailHtml ||
          rateLimited ||
          job.fullDescription ||
          enrichedCount >= maxEnrichments
        ) {
          enriched.push(job);
          continue;
        }
        if (source.slug === 'linkedin' && enrichedCount > 0) {
          await sleep(900);
        }
        enrichedCount += 1;
        try {
          const detailUrl = parser.getDetailFetchUrl ? parser.getDetailFetchUrl(job) : job.url;
          const detailHtml = await fetchHtml(detailUrl, { timeoutMs: 8_000 });
          enriched.push(parser.enrichJobFromDetailHtml(job, detailHtml));
        } catch (detailErr) {
          if (detailErr instanceof HttpFetchError && detailErr.status === 429) {
            rateLimited = true;
          }
          enriched.push(job);
        }
      }

      const durationMs = Date.now() - startedAt;
      const saved = await saveParsedJobs({
        d1,
        source: source.slug,
        jobsFound: enriched.length,
        newJobs: enriched,
        durationMs,
        status: 'success'
      });

      await clearSourceCooldown(db, source.slug);

      results.push({
        source: source.slug,
        status: 'success',
        jobsFound: enriched.length,
        jobsCreated: saved.jobsCreated,
        durationMs,
        errorMessage: null
      });
    } catch (err) {
      const durationMs = Date.now() - startedAt;
      const errorMessage = err instanceof Error ? err.message : 'Unknown scrape error';

      await saveParsedJobs({
        d1,
        source: source.slug,
        jobsFound: 0,
        newJobs: [],
        durationMs,
        status: 'error',
        errorMessage
      });

      if (err instanceof HttpFetchError && err.status === 429) {
        await setSourceCooldown(db, source.slug, new Date(Date.now() + 2 * 60 * 60 * 1000));
      }

      results.push({
        source: source.slug,
        status: 'error',
        jobsFound: 0,
        jobsCreated: 0,
        durationMs,
        errorMessage
      });
    }
  }

  return {
    sourcesProcessed: results.length,
    totalFound: results.reduce((sum, item) => sum + item.jobsFound, 0),
    totalCreated: results.reduce((sum, item) => sum + item.jobsCreated, 0),
    results
  };
}
