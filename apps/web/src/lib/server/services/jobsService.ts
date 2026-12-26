import {
  batchUpdateJobStatus,
  computeTrackerAnalytics,
  createDb,
  createManualJob,
  getAllSources,
  getDashboardSkipNudges,
  getJobsList,
  getJobsStats,
  getSourcesOverview,
  getTrackerJobs,
  getTrackerMarketPool,
  pruneOldScrapeRuns,
  toggleSource,
  updateJobStatus,
  updateSourceInterval,
  upsertSource,
  type CreateManualJobInput,
  type JobsListResult,
  type SourcesOverviewPayload,
  type UpdateJobPayload,
  type UpsertSourceInput
} from '@jobfeed/db';
import type {
  CandidateProfile,
  JobRecord,
  JobsFilterParams,
  JobsStats,
  JobStatus,
  SkipNudge,
  TrackerAnalytics
} from '@jobfeed/shared';

export interface DashboardPayload {
  jobs: JobsListResult;
  stats: JobsStats;
  sourcesCount: number;
  activeSourcesCount: number;
  skipNudges: SkipNudge[];
}

export interface TrackerPagePayload {
  jobs: JobRecord[];
  analytics: TrackerAnalytics;
}

export async function loadDashboardData(
  d1: D1Database,
  filters: JobsFilterParams,
  profile: CandidateProfile | null = null,
  workspaceId: string | null = null
): Promise<DashboardPayload> {
  const db = createDb(d1);
  const [jobs, stats, allSources, skipNudges] = await Promise.all([
    getJobsList(db, filters, profile, workspaceId),
    getJobsStats(db, workspaceId),
    getAllSources(db),
    getDashboardSkipNudges(db, profile, workspaceId)
  ]);

  return {
    jobs,
    stats,
    sourcesCount: allSources.length,
    activeSourcesCount: allSources.filter((s) => s.isActive).length,
    skipNudges
  };
}

export async function loadTrackerPageData(
  d1: D1Database,
  profile: CandidateProfile | null = null,
  workspaceId: string | null = null
): Promise<TrackerPagePayload> {
  const db = createDb(d1);
  const [trackerJobs, poolJobs] = await Promise.all([
    getTrackerJobs(db, profile, workspaceId),
    getTrackerMarketPool(db, workspaceId)
  ]);
  const analytics = computeTrackerAnalytics(trackerJobs, poolJobs, profile);
  return { jobs: trackerJobs, analytics };
}

export async function addManualJob(
  d1: D1Database,
  input: CreateManualJobInput,
  workspaceId: string
) {
  const db = createDb(d1);
  return createManualJob(db, input, workspaceId);
}

export async function changeJobStatus(
  d1: D1Database,
  jobId: number,
  statusOrPayload: JobStatus | UpdateJobPayload,
  workspaceId: string
) {
  const db = createDb(d1);
  return updateJobStatus(db, jobId, statusOrPayload, workspaceId);
}

export async function batchChangeJobStatus(
  d1: D1Database,
  jobIds: readonly number[],
  payload: Omit<UpdateJobPayload, 'relatedJobIds'>,
  workspaceId: string
): Promise<number> {
  const db = createDb(d1);
  return batchUpdateJobStatus(db, jobIds, payload, workspaceId);
}

export async function listSources(d1: D1Database) {
  const db = createDb(d1);
  return getAllSources(db);
}

export async function loadSourcesOverview(d1: D1Database): Promise<SourcesOverviewPayload> {
  const db = createDb(d1);
  return getSourcesOverview(db);
}

export async function setSourceActive(d1: D1Database, sourceId: number, isActive: boolean) {
  const db = createDb(d1);
  return toggleSource(db, sourceId, isActive);
}

export async function setSourceInterval(
  d1: D1Database,
  sourceId: number,
  syncIntervalMinutes: number
) {
  const db = createDb(d1);
  return updateSourceInterval(db, sourceId, syncIntervalMinutes);
}

export async function clearOldScrapeRuns(d1: D1Database, retentionDays = 7): Promise<number> {
  const db = createDb(d1);
  return pruneOldScrapeRuns(db, retentionDays);
}

export async function saveSourceConfig(d1: D1Database, input: UpsertSourceInput) {
  const db = createDb(d1);
  return upsertSource(db, input);
}
