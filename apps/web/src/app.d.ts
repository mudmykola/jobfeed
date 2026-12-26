/// <reference types="@cloudflare/workers-types" />
import type { ScrapeQueueMessage } from '@jobfeed/shared';

declare global {
  namespace App {
    interface Platform {
      env: {
        DB: D1Database;
        JOBFEED_DEDUP_KV?: KVNamespace;
        SCRAPE_QUEUE?: Queue<ScrapeQueueMessage>;
        SCRAPER_WORKER?: Fetcher;
        SLACK_WEBHOOK_URL?: string;
        WEB_APP_URL?: string;
        AMPLITUDE_API_KEY?: string;
        AMPLITUDE_SERVER_ZONE?: string;
        CLARITY_PROJECT_ID?: string;
        GA4_MEASUREMENT_ID?: string;
      };
      ctx: ExecutionContext;
      caches: CacheStorage;
    }
  }
}

export {};
