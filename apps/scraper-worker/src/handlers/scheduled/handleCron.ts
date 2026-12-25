import {
  createDb,
  getActiveSources,
  pruneOldScrapeRuns,
  pruneOrphanedOldJobs,
  type SourceRow
} from '@jobfeed/db';
import type { ScrapeQueueMessage } from '@jobfeed/shared';

const PAGES_PER_SOURCE = 1;
const ORPHAN_JOB_MAX_AGE_DAYS = 45;
const RUN_LOGS_RETENTION_DAYS = 7;
const CRON_JITTER_TOLERANCE_MINUTES = 5;

export interface CronDispatchResult {
  sourcesCount: number;
  skippedCount: number;
  messagesEnqueued: number;
  archivedCount: number;
  prunedRunsCount: number;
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

export function shouldDispatchSourceInCron(
  source: Pick<SourceRow, 'syncIntervalMinutes' | 'cooldownUntil' | 'lastSyncedAt'>,
  nowMs: number = Date.now()
): { dispatch: boolean; reason: 'ready' | 'cooldown' | 'interval' } {
  if (source.cooldownUntil && source.cooldownUntil.getTime() > nowMs) {
    return { dispatch: false, reason: 'cooldown' };
  }

  const intervalMinutes = Math.max(60, source.syncIntervalMinutes || 60);
  if (source.lastSyncedAt) {
    const elapsedMs = nowMs - source.lastSyncedAt.getTime();
    const minWaitMs = Math.max(0, intervalMinutes - CRON_JITTER_TOLERANCE_MINUTES) * 60_000;
    if (elapsedMs < minWaitMs) {
      return { dispatch: false, reason: 'interval' };
    }
  }

  return { dispatch: true, reason: 'ready' };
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
  const [activeSources, archivedCount, prunedRunsCount] = await Promise.all([
    getActiveSources(db),
    triggeredBy === 'cron' ? pruneOrphanedOldJobs(db, ORPHAN_JOB_MAX_AGE_DAYS) : Promise.resolve(0),
    triggeredBy === 'cron' ? pruneOldScrapeRuns(db, RUN_LOGS_RETENTION_DAYS) : Promise.resolve(0)
  ]);

  const messages: MessageSendRequest<ScrapeQueueMessage>[] = [];
  const enqueuedAt = Date.now();
  let dispatchedSources = 0;
  let skippedCount = 0;

  for (const source of activeSources) {
    if (triggeredBy === 'cron') {
      const check = shouldDispatchSourceInCron(source, enqueuedAt);
      if (!check.dispatch) {
        skippedCount += 1;
        continue;
      }
    }

    dispatchedSources += 1;
    const urls = splitSourceUrls(source.baseUrl);
    let linkedInSlot = 0;

    for (const targetUrl of urls) {
      for (let page = 1; page <= PAGES_PER_SOURCE; page += 1) {
        const delaySeconds =
          source.slug === 'linkedin' ? Math.min(300, linkedInSlot * 60) : 0;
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
    sourcesCount: dispatchedSources,
    skippedCount,
    messagesEnqueued: messages.length,
    archivedCount,
    prunedRunsCount
  };
}
