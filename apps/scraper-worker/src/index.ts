import type { BrowserWorker } from '@cloudflare/puppeteer';
import type { ScrapeQueueMessage } from '@jobfeed/shared';
import { handleIngest } from './handlers/ingest/handleIngest.ts';
import { runDirectScrape } from './handlers/local/runDirectScrape.ts';
import { handleQueueBatch } from './handlers/queue/handleQueueBatch.ts';
import { handleCron } from './handlers/scheduled/handleCron.ts';
import { requireBearerToken } from './services/auth/verifyBearerToken.ts';

export interface ScraperWorkerEnv {
  DB: D1Database;
  JOBFEED_DEDUP_KV: KVNamespace;
  SCRAPE_QUEUE: Queue<ScrapeQueueMessage>;
  BROWSER?: BrowserWorker;
  INGEST_TOKEN?: string;
  RSS2JSON_API_KEY?: string;
  JSEARCH_API_KEY?: string;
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

    return Response.json({ error: 'Not Found' }, { status: 404 });
  },

  async scheduled(
    _controller: ScheduledController,
    env: ScraperWorkerEnv,
    ctx: ExecutionContext
  ): Promise<void> {
    ctx.waitUntil(handleCron(env.DB, env.SCRAPE_QUEUE, 'cron'));
  },

  async queue(
    batch: MessageBatch<ScrapeQueueMessage>,
    env: ScraperWorkerEnv
  ): Promise<void> {
    await handleQueueBatch(batch, env);
  }
} satisfies ExportedHandler<ScraperWorkerEnv, ScrapeQueueMessage>;
