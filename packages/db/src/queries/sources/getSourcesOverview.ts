import { SOURCE_SLUGS, type ScrapeRunStatus, type SourceSlug } from '@jobfeed/shared';
import { asc, count, desc, gte, inArray, lt, ne } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { jobs } from '../../schema/jobs.ts';
import { scrapeRuns, type ScrapeRunRow } from '../../schema/scrapeRuns.ts';
import { sources, type SourceRow } from '../../schema/sources.ts';

export interface SourceLatestRunInfo {
  status: ScrapeRunStatus;
  jobsFound: number;
  jobsCreated: number;
  durationMs: number;
  errorMessage: string | null;
  createdAt: Date;
}

export interface SourceUptimePoint {
  id: number;
  status: ScrapeRunStatus;
  jobsFound: number;
  jobsCreated: number;
  durationMs: number;
  errorMessage: string | null;
  createdAt: Date;
}

export interface SourcesHealth24h {
  totalRuns: number;
  successRuns: number;
  errorRuns: number;
  successRate: number;
  jobsFound: number;
  jobsCreated: number;
  lastRunAt: Date | null;
  lastRunStatus: ScrapeRunStatus | null;
}

export interface SourcesOverviewPayload {
  sources: SourceRow[];
  jobCountsBySource: Record<SourceSlug, number>;
  recentRuns: ScrapeRunRow[];
  latestBySource: Partial<Record<SourceSlug, SourceLatestRunInfo>>;
  uptimeBySource: Partial<Record<SourceSlug, SourceUptimePoint[]>>;
  health24h: SourcesHealth24h;
}

const UPTIME_POINTS_PER_SOURCE = 12;

export async function getSourcesOverview(db: JobFeedDb): Promise<SourcesOverviewPayload> {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [sourceRows, jobCountRows, rawRecentRuns, runs24h] = await Promise.all([
    db
      .select()
      .from(sources)
      .where(inArray(sources.slug, [...SOURCE_SLUGS]))
      .orderBy(asc(sources.id)),
    db
      .select({ source: jobs.source, total: count() })
      .from(jobs)
      .where(ne(jobs.status, 'hidden'))
      .groupBy(jobs.source),
    db.select().from(scrapeRuns).orderBy(desc(scrapeRuns.createdAt)).limit(120),
    db
      .select({
        status: scrapeRuns.status,
        jobsFound: scrapeRuns.jobsFound,
        jobsCreated: scrapeRuns.jobsCreated
      })
      .from(scrapeRuns)
      .where(gte(scrapeRuns.createdAt, since24h))
  ]);

  const jobCountsBySource = SOURCE_SLUGS.reduce<Record<SourceSlug, number>>(
    (acc, slug) => {
      acc[slug] = 0;
      return acc;
    },
    { djinni: 0, dou: 0, happymonday: 0, linkedin: 0, manual: 0 }
  );

  for (const row of jobCountRows) {
    jobCountsBySource[row.source] = row.total;
  }

  const latestBySource: Partial<Record<SourceSlug, SourceLatestRunInfo>> = {};
  const uptimeBySource: Partial<Record<SourceSlug, SourceUptimePoint[]>> = {};

  for (const run of rawRecentRuns) {
    if (!latestBySource[run.source]) {
      latestBySource[run.source] = {
        status: run.status,
        jobsFound: run.jobsFound,
        jobsCreated: run.jobsCreated,
        durationMs: run.durationMs,
        errorMessage: run.errorMessage,
        createdAt: run.createdAt
      };
    }

    const list = uptimeBySource[run.source] ?? [];
    if (list.length < UPTIME_POINTS_PER_SOURCE) {
      list.push({
        id: run.id,
        status: run.status,
        jobsFound: run.jobsFound,
        jobsCreated: run.jobsCreated,
        durationMs: run.durationMs,
        errorMessage: run.errorMessage,
        createdAt: run.createdAt
      });
      uptimeBySource[run.source] = list;
    }
  }

  // Chronological order (oldest -> newest) for left-to-right uptime bar
  for (const slug of SOURCE_SLUGS) {
    if (uptimeBySource[slug]) {
      uptimeBySource[slug] = [...uptimeBySource[slug]!].reverse();
    }
  }

  let successRuns = 0;
  let errorRuns = 0;
  let jobsFound = 0;
  let jobsCreated = 0;
  for (const run of runs24h) {
    if (run.status === 'success') successRuns += 1;
    else if (run.status === 'error') errorRuns += 1;
    jobsFound += run.jobsFound;
    jobsCreated += run.jobsCreated;
  }

  const latestOverall = rawRecentRuns[0];

  return {
    sources: sourceRows,
    jobCountsBySource,
    recentRuns: rawRecentRuns.slice(0, 80),
    latestBySource,
    uptimeBySource,
    health24h: {
      totalRuns: runs24h.length,
      successRuns,
      errorRuns,
      successRate: runs24h.length > 0 ? Math.round((successRuns / runs24h.length) * 100) : 100,
      jobsFound,
      jobsCreated,
      lastRunAt: latestOverall?.createdAt ?? null,
      lastRunStatus: latestOverall?.status ?? null
    }
  };
}

export async function pruneOldScrapeRuns(
  db: JobFeedDb,
  retentionDays: number = 7
): Promise<number> {
  const cutoff = new Date(Date.now() - Math.max(1, retentionDays) * 24 * 60 * 60 * 1000);
  const deleted = await db
    .delete(scrapeRuns)
    .where(lt(scrapeRuns.createdAt, cutoff))
    .returning({ id: scrapeRuns.id });
  return deleted.length;
}
