import type { BrowserWorker } from '@cloudflare/puppeteer';
import {
  clearSourceCooldown,
  createDb,
  getSourceBySlug,
  getSubscribedAlertWorkspaces,
  setSourceCooldown,
  touchJobsLastSeen
} from '@jobfeed/db';
import {
  detectActiveJobRedFlags,
  notifySlackWithDedup,
  scoreJobRelevance,
  type NormalizedJob,
  type ScrapeQueueMessage
} from '@jobfeed/shared';
import { broadcastScrapeRunEvent } from '../../durable/FeedRealtimeHub.ts';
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
  FEED_REALTIME_HUB?: DurableObjectNamespace;
  BROWSER?: BrowserWorker;
  RSS2JSON_API_KEY?: string;
  JSEARCH_API_KEY?: string;
  SLACK_WEBHOOK_URL?: string;
  WEB_APP_URL?: string;
}

const ZERO_JOBS_ALERT_THRESHOLD = 3;
const ZERO_STREAK_TTL_SECONDS = 60 * 60 * 24;
const DEFAULT_WEB_URL = 'https://jobfeed.pp.ua';

function buildZeroStreakKey(source: string): string {
  return `alert:zero_streak:${source}`;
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

      const enrichment = shouldEnrich
        ? await enrichNewJobsWithDetails(
            uniqueJobs,
            (job) => (parser.getDetailFetchUrl ? parser.getDetailFetchUrl(job) : job.url),
            (job, detailHtml) => parser.enrichJobFromDetailHtml!(job, detailHtml),
            {
              maxEnrichments: payload.source === 'linkedin' ? 3 : 10,
              delayMs: payload.source === 'linkedin' ? 2000 : 0
            }
          )
        : { jobs: uniqueJobs, rateLimitError: null };

      const enrichedJobs = enrichment.jobs;
      const durationMs = Date.now() - startedAt;
      const saved = await saveParsedJobs({
        d1: env.DB,
        source: payload.source,
        jobsFound: parsedJobs.length,
        newJobs: enrichedJobs,
        durationMs,
        status: enrichment.rateLimitError ? 'partial' : 'success',
        errorMessage: enrichment.rateLimitError
          ? 'HTTP 429 під час дотягування деталей вакансій'
          : undefined
      });

      if (parsedJobs.length > 0) {
        await touchJobsLastSeen(
          db,
          payload.source,
          parsedJobs.map((j) => j.externalId)
        );
      }

      if (enrichment.rateLimitError) {
        const cooldownMs = computeCooldownDurationMs(enrichment.rateLimitError);
        await setSourceCooldown(db, payload.source, new Date(Date.now() + cooldownMs));
      } else {
        await clearSourceCooldown(db, payload.source);
      }
      await markJobsSeenInKv(env.JOBFEED_DEDUP_KV, enrichedJobs);
      if (saved.jobsCreated > 0 && enrichedJobs.length > 0) {
        await notifySubscribedWorkspaces(db, enrichedJobs, payload.source);
      }
      await broadcastScrapeRunEvent(env.FEED_REALTIME_HUB, {
        type: 'scrape_run',
        source: payload.source,
        status: 'success',
        jobsFound: parsedJobs.length,
        jobsCreated: saved.jobsCreated,
        durationMs,
        finishedAt: Date.now()
      });

      const sourcesPageUrl = `${(env.WEB_APP_URL || DEFAULT_WEB_URL).replace(/\/+$/, '')}/sources`;
      const zeroKey = buildZeroStreakKey(payload.source);

      if (parsedJobs.length > 0) {
        // Скидаємо лічильник нульових прогонів та закриваємо відкриті інциденти джерела (🟢 Resolved)
        await env.JOBFEED_DEDUP_KV.delete(zeroKey);
        if (env.SLACK_WEBHOOK_URL) {
          await Promise.all([
            notifySlackWithDedup({
              webhookUrl: env.SLACK_WEBHOOK_URL,
              kv: env.JOBFEED_DEDUP_KV,
              payload: {
                service: 'jobfeed-scraper-worker',
                severity: 'resolved',
                title: `Джерело ${payload.source} відновило роботу`,
                message: `Успішний збір: знайдено ${parsedJobs.length} вакансій (нових: ${enrichedJobs.length}).`,
                fingerprint: `scraper:${payload.source}`,
                actionUrl: sourcesPageUrl,
                actionLabel: 'Відкрити /sources'
              }
            }),
            notifySlackWithDedup({
              webhookUrl: env.SLACK_WEBHOOK_URL,
              kv: env.JOBFEED_DEDUP_KV,
              payload: {
                service: 'jobfeed-scraper-worker',
                severity: 'resolved',
                title: `Парсер ${payload.source} знову знаходить вакансії`,
                message: `Знайдено ${parsedJobs.length} вакансій після серії нульових запусків.`,
                fingerprint: `scraper:${payload.source}:zero-jobs`,
                actionUrl: sourcesPageUrl,
                actionLabel: 'Відкрити /sources'
              }
            })
          ]);
        }
      } else if (env.SLACK_WEBHOOK_URL) {
        // Тиха поломка селекторів: HTTP 200, але 3 запуски поспіль 0 вакансій
        const prevStreak = Number((await env.JOBFEED_DEDUP_KV.get(zeroKey)) ?? '0') || 0;
        const nextStreak = prevStreak + 1;
        await env.JOBFEED_DEDUP_KV.put(zeroKey, String(nextStreak), {
          expirationTtl: ZERO_STREAK_TTL_SECONDS
        });

        if (nextStreak >= ZERO_JOBS_ALERT_THRESHOLD) {
          await notifySlackWithDedup({
            webhookUrl: env.SLACK_WEBHOOK_URL,
            kv: env.JOBFEED_DEDUP_KV,
            payload: {
              service: 'jobfeed-scraper-worker',
              severity: 'warning',
              title: `Тиха поломка парсера: ${payload.source} повернув 0 вакансій (${nextStreak}× поспіль)`,
              message:
                'Сторінка завантажилась без HTTP-помилки, але парсер не витягнув жодної вакансії. Ймовірно змінились CSS-селектори або формат відповіді.',
              fingerprint: `scraper:${payload.source}:zero-jobs`,
              cooldownSeconds: 60 * 60 * 6,
              fields: [
                { label: 'Джерело', value: payload.source },
                { label: 'Нульових запусків підряд', value: String(nextStreak) },
                { label: 'URL', value: payload.url }
              ],
              actionUrl: sourcesPageUrl,
              actionLabel: 'Перевірити /sources'
            }
          });
        }
      }

      message.ack();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown scraper error';
      const sourcesPageUrl = `${(env.WEB_APP_URL || DEFAULT_WEB_URL).replace(/\/+$/, '')}/sources`;

      const durationMs = Date.now() - startedAt;
      await saveParsedJobs({
        d1: env.DB,
        source: payload.source,
        jobsFound: 0,
        newJobs: [],
        durationMs,
        status: 'error',
        errorMessage
      });

      await broadcastScrapeRunEvent(env.FEED_REALTIME_HUB, {
        type: 'scrape_run',
        source: payload.source,
        status: 'error',
        jobsFound: 0,
        jobsCreated: 0,
        durationMs,
        finishedAt: Date.now()
      });

      if (error instanceof HttpFetchError && error.status === 429) {
        // При HTTP 429 ставимо джерело на авто-cooldown (з урахуванням Retry-After або 2 год)
        const cooldownMs = computeCooldownDurationMs(error);
        const cooldownUntil = new Date(Date.now() + cooldownMs);
        await setSourceCooldown(db, payload.source, cooldownUntil);

        if (env.SLACK_WEBHOOK_URL) {
          await notifySlackWithDedup({
            webhookUrl: env.SLACK_WEBHOOK_URL,
            kv: env.JOBFEED_DEDUP_KV,
            payload: {
              service: 'jobfeed-scraper-worker',
              severity: 'warning',
              title: `Rate-Limit (HTTP 429) на джерелі ${payload.source}`,
              message: errorMessage,
              fingerprint: `scraper:${payload.source}`,
              cooldownSeconds: 7200,
              fields: [
                { label: 'Джерело', value: payload.source },
                { label: 'Cooldown до', value: cooldownUntil.toISOString() }
              ],
              actionUrl: sourcesPageUrl,
              actionLabel: 'Відкрити /sources'
            }
          });
        }
        message.ack();
      } else if (isRetryableError(error)) {
        // Шлемо алерт лише коли вичерпуються ретраї (attempts >= 3), щоб не реагувати на разовий мережевий глітч
        if (env.SLACK_WEBHOOK_URL && (message.attempts ?? 1) >= 3) {
          await notifySlackWithDedup({
            webhookUrl: env.SLACK_WEBHOOK_URL,
            kv: env.JOBFEED_DEDUP_KV,
            payload: {
              service: 'jobfeed-scraper-worker',
              severity: 'critical',
              title: `Парсер ${payload.source} впав після ${message.attempts} спроб`,
              message: errorMessage,
              fingerprint: `scraper:${payload.source}`,
              cooldownSeconds: 7200,
              fields: [
                { label: 'Джерело', value: payload.source },
                { label: 'Спроба', value: String(message.attempts) },
                { label: 'URL', value: payload.url }
              ],
              actionUrl: sourcesPageUrl,
              actionLabel: 'Відкрити /sources'
            }
          });
        }
        const retryDelay = payload.source === 'linkedin' ? 90 : 60;
        message.retry({ delaySeconds: retryDelay });
      } else {
        if (env.SLACK_WEBHOOK_URL) {
          await notifySlackWithDedup({
            webhookUrl: env.SLACK_WEBHOOK_URL,
            kv: env.JOBFEED_DEDUP_KV,
            payload: {
              service: 'jobfeed-scraper-worker',
              severity: 'critical',
              title: `Помилка парсера ${payload.source}`,
              message: errorMessage,
              fingerprint: `scraper:${payload.source}`,
              cooldownSeconds: 7200,
              fields: [
                { label: 'Джерело', value: payload.source },
                { label: 'URL', value: payload.url }
              ],
              actionUrl: sourcesPageUrl,
              actionLabel: 'Відкрити /sources'
            }
          });
        }
        message.ack();
      }
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function notifySubscribedWorkspaces(
  db: ReturnType<typeof createDb>,
  jobs: NormalizedJob[],
  source: string
): Promise<void> {
  const subscribed = await getSubscribedAlertWorkspaces(db);

  const tasks: Promise<void>[] = [];
  for (const { profile } of subscribed) {
    const webhookUrl = profile.alertWebhookUrl?.trim();
    if (!webhookUrl) continue;

    const highMatches = jobs.filter((job) => {
      const redFlags = detectActiveJobRedFlags(job, profile);
      const hiddenByShield = redFlags.some((f) => profile.shields?.[f.shield] === 'hide');
      if (hiddenByShield) return false;
      const rel = scoreJobRelevance(job, profile);
      return rel?.tier === 'high';
    });

    if (highMatches.length === 0) continue;

    const lines = highMatches
      .slice(0, 3)
      .map((j) => `• ${j.title} — ${j.company} (${j.url})`);
    const text = `JobFeed (${source}): ${highMatches.length} нових high-match вакансій\n${lines.join('\n')}`;

    tasks.push(
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, content: text }),
        signal: AbortSignal.timeout(4_000)
      })
        .then(() => undefined)
        .catch(() => undefined)
    );
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}

async function enrichNewJobsWithDetails(
  jobs: NormalizedJob[],
  resolveDetailUrl: (job: NormalizedJob) => string,
  enrich: (job: NormalizedJob, detailHtml: string) => NormalizedJob,
  options: { maxEnrichments?: number; delayMs?: number } = {}
): Promise<{ jobs: NormalizedJob[]; rateLimitError: HttpFetchError | null }> {
  const maxEnrichments = options.maxEnrichments ?? 10;
  const delayMs = options.delayMs ?? 0;
  const results: NormalizedJob[] = [];
  let fetchedCount = 0;
  let rateLimitError: HttpFetchError | null = null;

  for (const job of jobs) {
    if (rateLimitError || job.fullDescription || fetchedCount >= maxEnrichments) {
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
        rateLimitError = error;
      }
      results.push(job);
    }
  }

  return { jobs: results, rateLimitError };
}
