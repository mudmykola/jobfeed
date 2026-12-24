/// <reference types="@cloudflare/workers-types" />
import type { ScrapeQueueMessage } from '@jobfeed/shared';

declare global {
  namespace App {
    interface Platform {
      env: {
        DB: D1Database;
        JOBFEED_DEDUP_KV?: KVNamespace;
        SCRAPE_QUEUE?: Queue<ScrapeQueueMessage>;
      };
      ctx: ExecutionContext;
      caches: CacheStorage;
    }
  }
}

export {};
