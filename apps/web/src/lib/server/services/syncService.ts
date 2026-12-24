import {
  createDb,
  getActiveSources,
  getAllSources,
  getRecentScrapeRuns,
  type RecentScrapeRunSummary
} from '@jobfeed/db';
import type { ScrapeQueueMessage, ScrapeRunStatus, SourceSlug } from '@jobfeed/shared';

export type SyncRunSummary = RecentScrapeRunSummary;

export interface SyncDispatchResult {
  queued: boolean;
  sourcesCount: number;
  messagesCount: number;
  mode: 'queue' | 'local-direct';
  startedAt: number;
  message: string;
  runs?: SyncRunSummary[];
}

export interface SyncPollResult {
  runs: SyncRunSummary[];
  completedCount: number;
  totalFound: number;
  totalCreated: number;
}

interface LocalScrapeSummary {
  sourcesProcessed: number;
  totalFound: number;
  totalCreated: number;
  results: Array<{
    source: SourceSlug;
    status: ScrapeRunStatus;
    jobsFound: number;
    jobsCreated: number;
    durationMs: number;
    errorMessage: string | null;
  }>;
}

async function runLocalWorkerScript(targetSource?: SourceSlug): Promise<LocalScrapeSummary> {
  const childProcessModule = 'node:child_process';
  const utilModule = 'node:util';
  const pathModule = 'node:path';

  const { execFile } = (await import(/* @vite-ignore */ childProcessModule)) as {
    execFile: (
      file: string,
      args: string[],
      options: { cwd: string; timeout: number },
      callback: (error: Error | null, stdout: string, stderr: string) => void
    ) => void;
  };
  const { promisify } = (await import(/* @vite-ignore */ utilModule)) as {
    promisify: <T>(fn: T) => (
      file: string,
      args: string[],
      options: { cwd: string; timeout: number }
    ) => Promise<{ stdout: string; stderr: string }>;
  };
  const path = (await import(/* @vite-ignore */ pathModule)) as {
    resolve(...paths: string[]): string;
  };

  const execFileAsync = promisify(execFile);
  const workerDir = path.resolve(process.cwd(), '../scraper-worker');
  const scriptPath = path.resolve(workerDir, 'scripts/scrapeLocal.mjs');
  const scriptArgs = [scriptPath, '--json', '--pages=1'];
  if (targetSource) {
    scriptArgs.push(`--source=${targetSource}`);
  }

  const { stdout } = await execFileAsync(process.execPath, scriptArgs, {
    cwd: workerDir,
    timeout: 45_000
  });

  const lastLine = stdout.trim().split('\n').pop() ?? '{}';
  return JSON.parse(lastLine) as LocalScrapeSummary;
}

export async function triggerManualSync(
  env: App.Platform['env'],
  targetSource?: SourceSlug
): Promise<SyncDispatchResult> {
  const startedAt = Date.now();
  const db = createDb(env.DB);
  const targetSources = targetSource
    ? (await getAllSources(db)).filter((s) => s.slug === targetSource)
    : await getActiveSources(db);

  if (targetSources.length === 0) {
    return {
      queued: false,
      sourcesCount: 0,
      messagesCount: 0,
      mode: 'local-direct',
      startedAt,
      message: targetSource
        ? `Джерело "${targetSource}" не знайдено.`
        : 'Немає активних джерел для парсингу.'
    };
  }

  const messages: MessageSendRequest<ScrapeQueueMessage>[] = [];
  for (const source of targetSources) {
    const urls = source.baseUrl
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => /^https?:\/\//i.test(line));

    let linkedInSlot = 0;
    for (const targetUrl of urls) {
      const delaySeconds =
        source.slug === 'linkedin' ? Math.min(300, linkedInSlot * 60) : 0;
      if (source.slug === 'linkedin') linkedInSlot += 1;

      messages.push({
        body: {
          source: source.slug,
          page: 1,
          url: targetUrl,
          parserType: source.parserType,
          triggeredBy: 'manual',
          enqueuedAt: startedAt
        },
        ...(delaySeconds > 0 ? { delaySeconds } : {})
      });
    }
  }

  if (env.SCRAPE_QUEUE) {
    await env.SCRAPE_QUEUE.sendBatch(messages);
    return {
      queued: true,
      sourcesCount: targetSources.length,
      messagesCount: messages.length,
      mode: 'queue',
      startedAt,
      message: targetSource
        ? `Поставлено в чергу ${messages.length} URL для ${targetSources[0]?.name ?? targetSource}.`
        : `Поставлено в чергу ${messages.length} завдань парсингу.`
    };
  }

  if (import.meta.env.DEV) {
    const summary = await runLocalWorkerScript(targetSource);
    const failed = summary.results.filter((item) => item.status === 'error');
    const errorHint =
      failed.length > 0 ? ` (помилка: ${failed.map((f) => f.source).join(', ')})` : '';

    return {
      queued: true,
      sourcesCount: summary.sourcesProcessed,
      messagesCount: summary.totalFound,
      mode: 'local-direct',
      startedAt,
      message: `Знайдено ${summary.totalFound} вакансій, нових: ${summary.totalCreated}${errorHint}.`,
      runs: summary.results
    };
  }

  return {
    queued: false,
    sourcesCount: targetSources.length,
    messagesCount: 0,
    mode: 'queue',
    startedAt,
    message: 'SCRAPE_QUEUE біндинг не налаштовано у середовищі.'
  };
}

export async function getRecentSyncRuns(
  d1: D1Database,
  sinceMs: number
): Promise<SyncPollResult> {
  const db = createDb(d1);
  const { runs, completedCount } = await getRecentScrapeRuns(db, sinceMs);
  return {
    runs,
    completedCount,
    totalFound: runs.reduce((sum, r) => sum + r.jobsFound, 0),
    totalCreated: runs.reduce((sum, r) => sum + r.jobsCreated, 0)
  };
}
