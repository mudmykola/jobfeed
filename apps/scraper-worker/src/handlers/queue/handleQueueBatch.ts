import type { BrowserWorker } from '@cloudflare/puppeteer';
import { clearSourceCooldown, createDb, setSourceCooldown } from '@jobfeed/db';
import type { NormalizedJob, ScrapeQueueMessage } from '@jobfeed/shared';
import { getParser } from '../../parsers/core/parserRegistry.ts';
import { normalizeLinkedInSearchUrl } from '../../parsers/linkedin/LinkedInParser.ts';
import {
  filterNewJobsWithKv,
  markJobsSeenInKv
} from '../../services/deduplication/kvDedupService.ts';
import { fetchBrowser } from '../../services/fetcher/fetchBrowser.ts';
import { fetchHtml, HttpFetchError, isRetryableError } from '../../services/fetcher/fetchHtml.ts';
import { fetchRssViaJson, isDouRssFeedUrl } from '../../services/fetcher/fetchRssViaJson.ts';
import { saveParsedJobs } from '../../services/storage/saveParsedJobs.ts';

export interface QueueHandlerEnv {
  DB: D1Database;
  JOBFEED_DEDUP_KV: KVNamespace;
  BROWSER?: BrowserWorker;
  RSS2JSON_API_KEY?: string;
}

export async function handleQueueBatch(
  batch: MessageBatch<ScrapeQueueMessage>,
  env: QueueHandlerEnv
): Promise<void> {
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

      const fetchUrl =
        payload.source === 'linkedin'
          ? normalizeLinkedInSearchUrl(payload.url)
          : payload.url;

      const html =
        payload.parserType === 'browser'
          ? await fetchBrowser(env.BROWSER, fetchUrl)
          : payload.source === 'dou' && isDouRssFeedUrl(fetchUrl)
            ? await fetchRssViaJson(fetchUrl, {
                apiKey: env.RSS2JSON_API_KEY,
                count: 25
              })
            : await fetchHtml(fetchUrl);

      const parsedJobs = parser.parse(html, fetchUrl);
      const uniqueJobs = await filterNewJobsWithKv(env.JOBFEED_DEDUP_KV, parsedJobs);

      const enrichedJobs =
        parser.enrichJobFromDetailHtml && uniqueJobs.length > 0
          ? await enrichNewJobsWithDetails(
              uniqueJobs,
              (job) => (parser.getDetailFetchUrl ? parser.getDetailFetchUrl(job) : job.url),
              (job, detailHtml) => parser.enrichJobFromDetailHtml!(job, detailHtml),
              {
                maxEnrichments: payload.source === 'linkedin' ? 5 : 10,
                delayMs: payload.source === 'linkedin' ? 1200 : 0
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

      const db = createDb(env.DB);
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
        // При HTTP 429 ставимо джерело на авто-cooldown 2 години замість нескінченного шторму ретраїв
        const db = createDb(env.DB);
        const cooldownUntil = new Date(Date.now() + 2 * 60 * 60 * 1000);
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
