import { archiveStaleJobs, createDb, getActiveSources } from '@jobfeed/db';
import type { ScrapeQueueMessage } from '@jobfeed/shared';

const PAGES_PER_SOURCE = 1;
const STALE_JOB_MAX_AGE_DAYS = 21;

export interface CronDispatchResult {
  sourcesCount: number;
  messagesEnqueued: number;
  archivedCount: number;
}

export function splitSourceUrls(rawBaseUrl: string): string[] {
  const unique = new Set<string>();
  for (const line of rawBaseUrl.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      unique.add(trimmed);
    }
  }
  return Array.from(unique);
}

function buildPagedUrl(baseUrl: string, page: number): string {
  if (page <= 1) return baseUrl;
  const parsed = new URL(baseUrl);
  parsed.searchParams.set('page', String(page));
  return parsed.toString();
}

export async function handleCron(
  d1: D1Database,
  queue: Queue<ScrapeQueueMessage>,
  triggeredBy: 'cron' | 'manual' = 'cron'
): Promise<CronDispatchResult> {
  const db = createDb(d1);
  const [activeSources, archivedCount] = await Promise.all([
    getActiveSources(db),
    triggeredBy === 'cron' ? archiveStaleJobs(db, STALE_JOB_MAX_AGE_DAYS) : Promise.resolve(0)
  ]);

  const messages: MessageSendRequest<ScrapeQueueMessage>[] = [];
  const enqueuedAt = Date.now();

  for (const source of activeSources) {
    const urls = splitSourceUrls(source.baseUrl);
    let linkedInSlot = 0;

    for (const targetUrl of urls) {
      for (let page = 1; page <= PAGES_PER_SOURCE; page += 1) {
        const delaySeconds =
          source.slug === 'linkedin' ? Math.min(120, linkedInSlot * 20) : 0;
        if (source.slug === 'linkedin') linkedInSlot += 1;

        messages.push({
          body: {
            source: source.slug,
            page,
            url: buildPagedUrl(targetUrl, page),
            parserType: source.parserType,
            triggeredBy,
            enqueuedAt
          },
          ...(delaySeconds > 0 ? { delaySeconds } : {})
        });
      }
    }
  }

  if (messages.length > 0) {
    await queue.sendBatch(messages);
  }

  return {
    sourcesCount: activeSources.length,
    messagesEnqueued: messages.length,
    archivedCount
  };
}
