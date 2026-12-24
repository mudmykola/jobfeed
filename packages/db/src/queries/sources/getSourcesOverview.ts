import { SOURCE_SLUGS, type ScrapeRunStatus, type SourceSlug } from '@jobfeed/shared';
import { asc, count, desc, gte, inArray, ne } from 'drizzle-orm';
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
  health24h: SourcesHealth24h;
}

export async function getSourcesOverview(db: JobFeedDb): Promise<SourcesOverviewPayload> {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [sourceRows, jobCountRows, recentRuns, runs24h] = await Promise.all([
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
    db.select().from(scrapeRuns).orderBy(desc(scrapeRuns.createdAt)).limit(40),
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
  for (const run of recentRuns) {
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

  const latestOverall = recentRuns[0];

  return {
    sources: sourceRows,
    jobCountsBySource,
    recentRuns,
    latestBySource,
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
