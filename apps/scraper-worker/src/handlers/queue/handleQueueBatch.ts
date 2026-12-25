import type { BrowserWorker } from '@cloudflare/puppeteer';
import { clearSourceCooldown, createDb, getSourceBySlug, setSourceCooldown } from '@jobfeed/db';
import type { NormalizedJob, ScrapeQueueMessage } from '@jobfeed/shared';
import { getParser } from '../../parsers/core/parserRegistry.ts';
import {
  filterNewJobsWithKv,
  markJobsSeenInKv
} from '../../services/deduplication/kvDedupService.ts';
import { fetchBrowser } from '../../services/fetcher/fetchBrowser.ts';
import { fetchHtml, HttpFetchError, isRetryableError } from '../../services/fetcher/fetchHtml.ts';
import { fetchLinkedInViaJSearch } from '../../services/fetcher/fetchJSearch.ts';
import {
  computeCooldownDurationMs,
  fetchLinkedInHtml,
  type LinkedInFetchStrategy
} from '../../services/fetcher/fetchLinkedIn.ts';
import { fetchRssViaJson, isDouRssFeedUrl } from '../../services/fetcher/fetchRssViaJson.ts';
import { saveParsedJobs } from '../../services/storage/saveParsedJobs.ts';

export interface QueueHandlerEnv {
  DB: D1Database;
  JOBFEED_DEDUP_KV: KVNamespace;
  BROWSER?: BrowserWorker;
  RSS2JSON_API_KEY?: string;
  JSEARCH_API_KEY?: string;
}

export async function handleQueueBatch(
  batch: MessageBatch<ScrapeQueueMessage>,
  env: QueueHandlerEnv
): Promise<void> {
  const db = createDb(env.DB);

  for (const message of batch.messages) {
    const payload = message.body;
    const startedAt = Date.now();

    try {
      const parser = getParser(payload.source);
      if (!parser) {
        await saveParsedJobs({
          d1: env.DB,
          source: payload.source,
          jobsFound: 0,
          newJobs: [],
          durationMs: Date.now() - startedAt,
          status: 'partial',
          errorMessage: `Парсер для джерела "${payload.source}" не зареєстровано`
        });
        message.ack();
        continue;
      }

      // Не добиваємо джерело, якщо попередній URL у черзі щойно активував cooldown після 429
      const sourceRow = await getSourceBySlug(db, payload.source);
      if (sourceRow?.cooldownUntil && sourceRow.cooldownUntil.getTime() > Date.now()) {
        message.ack();
        continue;
      }

      let fetchUrl = payload.url;
      let html: string;
      let linkedInStrategy: LinkedInFetchStrategy | 'jsearch' | null = null;

      if (payload.source === 'linkedin') {
        if (env.JSEARCH_API_KEY?.trim()) {
          html = await fetchLinkedInViaJSearch(payload.url, {
            apiKey: env.JSEARCH_API_KEY
          });
          linkedInStrategy = 'jsearch';
        } else {
          const linkedInResult = await fetchLinkedInHtml(payload.url);
          html = linkedInResult.html;
          fetchUrl = linkedInResult.resolvedUrl;
          linkedInStrategy = linkedInResult.strategy;
        }
      } else if (payload.parserType === 'browser') {
        html = await fetchBrowser(env.BROWSER, fetchUrl);
      } else if (payload.source === 'dou' && isDouRssFeedUrl(fetchUrl)) {
        html = await fetchRssViaJson(fetchUrl, {
          apiKey: env.RSS2JSON_API_KEY,
          count: 25
        });
      } else {
        html = await fetchHtml(fetchUrl);
      }

      const parsedJobs = parser.parse(html, fetchUrl);
      const uniqueJobs = await filterNewJobsWithKv(env.JOBFEED_DEDUP_KV, parsedJobs);

      // Якщо для LinkedIn спрацював SSR/Browser fallback через 429 на guest API —
      // не смикаємо guest detail endpoint, щоб не спровокувати повторний rate-limit
      const shouldEnrich =
        Boolean(parser.enrichJobFromDetailHtml) &&
        uniqueJobs.length > 0 &&
        !(payload.source === 'linkedin' && linkedInStrategy !== 'guest');

      const enrichedJobs = shouldEnrich
        ? await enrichNewJobsWithDetails(
            uniqueJobs,
            (job) => (parser.getDetailFetchUrl ? parser.getDetailFetchUrl(job) : job.url),
            (job, detailHtml) => parser.enrichJobFromDetailHtml!(job, detailHtml),
            {
              maxEnrichments: payload.source === 'linkedin' ? 3 : 10,
              delayMs: payload.source === 'linkedin' ? 2000 : 0
            }
          )
        : uniqueJobs;

      await saveParsedJobs({
        d1: env.DB,
        source: payload.source,
        jobsFound: parsedJobs.length,
        newJobs: enrichedJobs,
        durationMs: Date.now() - startedAt,
        status: 'success'
      });

      await clearSourceCooldown(db, payload.source);

      await markJobsSeenInKv(env.JOBFEED_DEDUP_KV, enrichedJobs);
      message.ack();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown scraper error';

      await saveParsedJobs({
        d1: env.DB,
        source: payload.source,
        jobsFound: 0,
        newJobs: [],
        durationMs: Date.now() - startedAt,
        status: 'error',
        errorMessage
      });

      if (error instanceof HttpFetchError && error.status === 429) {
        // При HTTP 429 ставимо джерело на авто-cooldown (з урахуванням Retry-After або 2 год)
        const cooldownMs = computeCooldownDurationMs(error);
        const cooldownUntil = new Date(Date.now() + cooldownMs);
        await setSourceCooldown(db, payload.source, cooldownUntil);
        message.ack();
      } else if (isRetryableError(error)) {
        const retryDelay = payload.source === 'linkedin' ? 90 : 60;
        message.retry({ delaySeconds: retryDelay });
      } else {
        message.ack();
      }
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function enrichNewJobsWithDetails(
  jobs: NormalizedJob[],
  resolveDetailUrl: (job: NormalizedJob) => string,
  enrich: (job: NormalizedJob, detailHtml: string) => NormalizedJob,
  options: { maxEnrichments?: number; delayMs?: number } = {}
): Promise<NormalizedJob[]> {
  const maxEnrichments = options.maxEnrichments ?? 10;
  const delayMs = options.delayMs ?? 0;
  const results: NormalizedJob[] = [];
  let fetchedCount = 0;
  let rateLimited = false;

  for (const job of jobs) {
    if (rateLimited || job.fullDescription || fetchedCount >= maxEnrichments) {
      results.push(job);
      continue;
    }

    if (delayMs > 0 && fetchedCount > 0) {
      await sleep(delayMs);
    }

    fetchedCount += 1;
    try {
      const detailUrl = resolveDetailUrl(job);
      const detailHtml = await fetchHtml(detailUrl, { timeoutMs: 8_000 });
      results.push(enrich(job, detailHtml));
    } catch (error) {
      // Якщо джерело повернуло 429 — припиняємо дотягування решти деталей у цьому батчі
      if (error instanceof HttpFetchError && error.status === 429) {
        rateLimited = true;
      }
      results.push(job);
    }
  }

  return results;
}
