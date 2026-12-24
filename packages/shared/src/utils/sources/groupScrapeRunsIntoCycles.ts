import type { ScrapeRunStatus } from '../../types/queue.ts';
import type { SourceSlug } from '../../types/source.ts';

export interface RawScrapeRunEntry {
  id: number;
  source: SourceSlug;
  status: ScrapeRunStatus;
  jobsFound: number;
  jobsCreated: number;
  durationMs: number;
  errorMessage: string | null;
  createdAt: Date;
}

export interface CycleSourceSummary {
  source: SourceSlug;
  tasks: number;
  ok: number;
  errors: number;
  jobsFound: number;
  jobsCreated: number;
  durationMs: number;
  lastError: string | null;
}

export interface ScrapeCycleGroup<T extends RawScrapeRunEntry = RawScrapeRunEntry> {
  id: string;
  startedAt: Date;
  endedAt: Date;
  totalTasks: number;
  successTasks: number;
  partialTasks: number;
  errorTasks: number;
  jobsFound: number;
  jobsCreated: number;
  totalDurationMs: number;
  bySource: CycleSourceSummary[];
  runs: T[];
}

const DEFAULT_CYCLE_GAP_MS = 6 * 60 * 1000;

export function groupScrapeRunsIntoCycles<T extends RawScrapeRunEntry>(
  runsDesc: ReadonlyArray<T>,
  maxGapMs: number = DEFAULT_CYCLE_GAP_MS
): ScrapeCycleGroup<T>[] {
  if (runsDesc.length === 0) return [];

  const sorted = [...runsDesc].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );

  const buckets: T[][] = [];
  let current: T[] = [];

  for (const run of sorted) {
    if (current.length === 0) {
      current.push(run);
      continue;
    }

    const prevRun = current[current.length - 1]!;
    const gap = Math.abs(prevRun.createdAt.getTime() - run.createdAt.getTime());
    if (gap <= maxGapMs) {
      current.push(run);
    } else {
      buckets.push(current);
      current = [run];
    }
  }

  if (current.length > 0) {
    buckets.push(current);
  }

  return buckets.map((bucket) => {
    const endedAt = bucket[0]!.createdAt;
    const startedAt = bucket[bucket.length - 1]!.createdAt;

    let successTasks = 0;
    let partialTasks = 0;
    let errorTasks = 0;
    let jobsFound = 0;
    let jobsCreated = 0;
    let totalDurationMs = 0;

    const sourceMap = new Map<SourceSlug, CycleSourceSummary>();

    for (const run of bucket) {
      if (run.status === 'success') successTasks += 1;
      else if (run.status === 'partial') partialTasks += 1;
      else errorTasks += 1;

      jobsFound += run.jobsFound;
      jobsCreated += run.jobsCreated;
      totalDurationMs += run.durationMs;

      const entry = sourceMap.get(run.source) ?? {
        source: run.source,
        tasks: 0,
        ok: 0,
        errors: 0,
        jobsFound: 0,
        jobsCreated: 0,
        durationMs: 0,
        lastError: null
      };
      entry.tasks += 1;
      if (run.status === 'success') entry.ok += 1;
      else if (run.status === 'error') entry.errors += 1;
      entry.jobsFound += run.jobsFound;
      entry.jobsCreated += run.jobsCreated;
      entry.durationMs += run.durationMs;
      if (!entry.lastError && run.errorMessage) {
        entry.lastError = run.errorMessage;
      }
      sourceMap.set(run.source, entry);
    }

    return {
      id: `cycle-${endedAt.getTime()}-${bucket[0]!.id}`,
      startedAt,
      endedAt,
      totalTasks: bucket.length,
      successTasks,
      partialTasks,
      errorTasks,
      jobsFound,
      jobsCreated,
      totalDurationMs,
      bySource: Array.from(sourceMap.values()),
      runs: bucket
    };
  });
}
