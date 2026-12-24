import type { ScrapeRunStatus, SourceSlug } from '@jobfeed/shared';
import { desc, gte } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { scrapeRuns } from '../../schema/scrapeRuns.ts';

export interface RecentScrapeRunSummary {
  source: SourceSlug;
  status: ScrapeRunStatus;
  jobsFound: number;
  jobsCreated: number;
  durationMs: number;
  tasksCompleted?: number;
  errorMessage: string | null;
}

export async function getRecentScrapeRuns(
  db: JobFeedDb,
  sinceMs: number
): Promise<{ runs: RecentScrapeRunSummary[]; completedCount: number }> {
  const sinceDate = new Date(Math.max(0, sinceMs));

  const rows = await db
    .select()
    .from(scrapeRuns)
    .where(gte(scrapeRuns.createdAt, sinceDate))
    .orderBy(desc(scrapeRuns.createdAt))
    .limit(50);

  const bySource = new Map<SourceSlug, RecentScrapeRunSummary>();
  for (const row of rows) {
    const existing = bySource.get(row.source);
    if (!existing) {
      bySource.set(row.source, {
        source: row.source,
        status: row.status,
        jobsFound: row.jobsFound,
        jobsCreated: row.jobsCreated,
        durationMs: row.durationMs,
        tasksCompleted: 1,
        errorMessage: row.errorMessage
      });
    } else {
      existing.jobsFound += row.jobsFound;
      existing.jobsCreated += row.jobsCreated;
      existing.durationMs += row.durationMs;
      existing.tasksCompleted = (existing.tasksCompleted ?? 1) + 1;
      if (row.status === 'success') existing.status = 'success';
      if (!existing.errorMessage && row.errorMessage) existing.errorMessage = row.errorMessage;
    }
  }

  return {
    runs: Array.from(bySource.values()),
    completedCount: rows.length
  };
}
