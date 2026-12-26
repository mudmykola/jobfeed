import type { BrowserWorker } from '@cloudflare/puppeteer';
import { notifySlackWithDedup, type ScrapeQueueMessage } from '@jobfeed/shared';
import {
  FeedRealtimeHub,
  GLOBAL_REALTIME_HUB_NAME
} from './durable/FeedRealtimeHub.ts';
import { handleIngest } from './handlers/ingest/handleIngest.ts';
import { runDirectScrape } from './handlers/local/runDirectScrape.ts';
import {
  handleMaintenanceGc,
  MAINTENANCE_GC_CRON
} from './handlers/maintenance/handleMaintenanceGc.ts';
import {
  handleWebWatchdog,
  WEB_WATCHDOG_CRON
} from './handlers/monitoring/handleWebWatchdog.ts';
import { handleQueueBatch } from './handlers/queue/handleQueueBatch.ts';
import { handleCron } from './handlers/scheduled/handleCron.ts';
import { requireBearerToken } from './services/auth/verifyBearerToken.ts';

export { FeedRealtimeHub };

export interface ScraperWorkerEnv {
  DB: D1Database;
  JOBFEED_DEDUP_KV: KVNamespace;
  SCRAPE_QUEUE: Queue<ScrapeQueueMessage>;
  FEED_REALTIME_HUB?: DurableObjectNamespace;
  BROWSER?: BrowserWorker;
  INGEST_TOKEN?: string;
  RSS2JSON_API_KEY?: string;
  JSEARCH_API_KEY?: string;
  SLACK_WEBHOOK_URL?: string;
  WEB_APP_URL?: string;
  WEB_SERVICE?: Fetcher;
}

export default {
  async fetch(request: Request, env: ScraperWorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return Response.json({
        ok: true,
        service: 'jobfeed-scraper-worker',
        timestamp: new Date().toISOString()
      });
    }

    if (request.method === 'GET' && url.pathname === '/realtime/ws') {
      if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 });
      }
      if (!env.FEED_REALTIME_HUB) {
        return new Response('Realtime hub not configured', { status: 503 });
      }
      const id = env.FEED_REALTIME_HUB.idFromName(GLOBAL_REALTIME_HUB_NAME);
      return env.FEED_REALTIME_HUB.get(id).fetch(request);
    }

    if (request.method === 'GET' && url.pathname === '/realtime/status') {
      if (!env.FEED_REALTIME_HUB) {
        return Response.json({ ok: false, error: 'Realtime hub not configured' }, { status: 503 });
      }
      const id = env.FEED_REALTIME_HUB.idFromName(GLOBAL_REALTIME_HUB_NAME);
      return env.FEED_REALTIME_HUB.get(id).fetch('https://realtime-hub.internal/status');
    }

    if (request.method === 'POST' && url.pathname === '/trigger') {
      const authError = requireBearerToken(request, env.INGEST_TOKEN);
      if (authError) return authError;
      const dispatch = await handleCron(env.DB, env.SCRAPE_QUEUE, 'manual');
      return Response.json({ ok: true, ...dispatch });
    }

    if (request.method === 'POST' && url.pathname === '/scrape-now') {
      const authError = requireBearerToken(request, env.INGEST_TOKEN);
      if (authError) return authError;
      const summary = await runDirectScrape(env.DB, { pagesPerSource: 1 });
      return Response.json({ ok: true, ...summary });
    }

    if (request.method === 'POST' && url.pathname === '/ingest') {
      return handleIngest(request, env);
    }

    if (request.method === 'POST' && url.pathname === '/maintenance/gc') {
      const authError = requireBearerToken(request, env.INGEST_TOKEN);
      if (authError) return authError;
      // Safe-by-default: dryRun=true, доки явно не передано ?dryRun=false
      const dryRun = url.searchParams.get('dryRun') !== 'false';
      const report = await handleMaintenanceGc(env.DB, {
        dryRun,
        triggeredBy: 'manual'
      });
      return Response.json({ ok: true, ...report });
    }

    if (request.method === 'POST' && url.pathname === '/maintenance/watchdog') {
      const authError = requireBearerToken(request, env.INGEST_TOKEN);
      if (authError) return authError;
      const report = await handleWebWatchdog({
        webAppUrl: env.WEB_APP_URL,
        webService: env.WEB_SERVICE,
        webhookUrl: env.SLACK_WEBHOOK_URL,
        kv: env.JOBFEED_DEDUP_KV
      });
      return Response.json(report, { status: report.ok ? 200 : 503 });
    }

    if (request.method === 'POST' && url.pathname === '/maintenance/test-alert') {
      const authError = requireBearerToken(request, env.INGEST_TOKEN);
      if (authError) return authError;
      const result = await notifySlackWithDedup({
        webhookUrl: env.SLACK_WEBHOOK_URL,
        kv: env.JOBFEED_DEDUP_KV,
        payload: {
          service: 'jobfeed-scraper-worker',
          severity: 'resolved',
          title: 'Тестовий алерт JobFeed',
          message: 'Інтеграція зі Slack працює. Сповіщення про 5xx, Error 1102, падіння парсерів та GC активні.',
          fingerprint: 'manual:test-alert',
          bypassDedup: true,
          actionUrl: env.WEB_APP_URL || 'https://jobfeed.pp.ua',
          actionLabel: 'Відкрити JobFeed'
        }
      });
      return Response.json({ ok: result.sent, result }, { status: result.sent ? 200 : 502 });
    }

    return Response.json({ error: 'Not Found' }, { status: 404 });
  },

  async scheduled(
    controller: ScheduledController,
    env: ScraperWorkerEnv,
    ctx: ExecutionContext
  ): Promise<void> {
    if (controller.cron === WEB_WATCHDOG_CRON) {
      ctx.waitUntil(
        handleWebWatchdog({
          webAppUrl: env.WEB_APP_URL,
          webService: env.WEB_SERVICE,
          webhookUrl: env.SLACK_WEBHOOK_URL,
          kv: env.JOBFEED_DEDUP_KV
        })
      );
      return;
    }

    if (controller.cron === MAINTENANCE_GC_CRON) {
      ctx.waitUntil(
        handleMaintenanceGc(env.DB, {
          dryRun: false,
          triggeredBy: 'cron'
        }).catch(async (err) => {
          const msg = err instanceof Error ? err.message : String(err);
          await notifySlackWithDedup({
            webhookUrl: env.SLACK_WEBHOOK_URL,
            kv: env.JOBFEED_DEDUP_KV,
            payload: {
              service: 'jobfeed-scraper-worker',
              severity: 'critical',
              title: 'Помилка нічного Data Retention GC (03:00 UTC)',
              message: msg,
              fingerprint: 'gc:nightly-error',
              cooldownSeconds: 3600
            }
          });
          throw err;
        })
      );
      return;
    }

    ctx.waitUntil(
      handleCron(env.DB, env.SCRAPE_QUEUE, 'cron').catch(async (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        await notifySlackWithDedup({
          webhookUrl: env.SLACK_WEBHOOK_URL,
          kv: env.JOBFEED_DEDUP_KV,
          payload: {
            service: 'jobfeed-scraper-worker',
            severity: 'critical',
            title: 'Помилка щогодинного Cron-диспетчера парсингу',
            message: msg,
            fingerprint: 'cron:hourly-dispatch-error',
            cooldownSeconds: 3600
          }
        });
        throw err;
      })
    );
  },

  async queue(
    batch: MessageBatch<ScrapeQueueMessage>,
    env: ScraperWorkerEnv
  ): Promise<void> {
    await handleQueueBatch(batch, env);
  }
} satisfies ExportedHandler<ScraperWorkerEnv, ScrapeQueueMessage>;
