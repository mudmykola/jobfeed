import {
  createDb,
  markSourceSynced,
  scrapeRuns,
  upsertJobs
} from '@jobfeed/db';
import type { NormalizedJob, ScrapeRunStatus, SourceSlug } from '@jobfeed/shared';

export interface SaveParsedJobsInput {
  d1: D1Database;
  source: SourceSlug;
  jobsFound: number;
  newJobs: NormalizedJob[];
  durationMs: number;
  status?: ScrapeRunStatus;
  errorMessage?: string | null;
}

export interface SaveParsedJobsOutput {
  jobsCreated: number;
}

export async function saveParsedJobs(
  input: SaveParsedJobsInput
): Promise<SaveParsedJobsOutput> {
  const db = createDb(input.d1);

  const upsertResult =
    input.newJobs.length > 0
      ? await upsertJobs(db, input.newJobs)
      : { attempted: 0, inserted: 0 };

  const status: ScrapeRunStatus = input.status ?? 'success';

  await db.insert(scrapeRuns).values({
    source: input.source,
    status,
    jobsFound: input.jobsFound,
    jobsCreated: upsertResult.inserted,
    durationMs: Math.max(0, Math.round(input.durationMs)),
    errorMessage: input.errorMessage ?? null,
    createdAt: new Date()
  });

  if (status !== 'error') {
    await markSourceSynced(db, input.source);
  }

  return { jobsCreated: upsertResult.inserted };
}
