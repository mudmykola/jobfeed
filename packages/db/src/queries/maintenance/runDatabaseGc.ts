import { and, asc, inArray, isNull, lt, sql } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { jobs } from '../../schema/jobs.ts';
import { retentionRollups, type RetentionRollupKind } from '../../schema/retentionRollups.ts';
import { scrapeRuns } from '../../schema/scrapeRuns.ts';
import { userJobStates } from '../../schema/userJobStates.ts';
import { workspaces } from '../../schema/workspaces.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const ROLLUP_UPSERT_CHUNK_SIZE = 10; // 7 columns * 10 = 70 bound params (< 100 D1 limit)

export interface GcPolicy {
  scrapeRunsDays: number;
  compactDescriptionDays: number;
  orphanJobsDays: number;
  softArchiveSkipsDays: number;
  hardDeleteGraceDays: number;
  emptyWorkspaceDays: number;
  batchSize: number;
  maxBatchesPerPhase: number;
}

export const DEFAULT_GC_POLICY: GcPolicy = {
  scrapeRunsDays: 14,
  compactDescriptionDays: 30,
  orphanJobsDays: 45,
  softArchiveSkipsDays: 90,
  hardDeleteGraceDays: 7,
  emptyWorkspaceDays: 14,
  batchSize: 50,
  maxBatchesPerPhase: 4
};

export interface GcCandidateCounts {
  scrapeRuns: number;
  compactDescriptions: number;
  softArchiveSkips: number;
  hardDeleteSkips: number;
  orphanJobs: number;
  emptyWorkspaces: number;
}

export interface GcExecutionCounts {
  deletedScrapeRuns: number;
  rolledUpScrapeBuckets: number;
  compactedDescriptions: number;
  softArchivedSkips: number;
  rolledUpSkipBuckets: number;
  hardDeletedSkips: number;
  deletedOrphanJobs: number;
  deletedEmptyWorkspaces: number;
}

export interface DatabaseGcReport {
  dryRun: boolean;
  policy: GcPolicy;
  candidates: GcCandidateCounts;
  executed: GcExecutionCounts;
  durationMs: number;
}

function toMonthKey(epochMs: number): string {
  const d = new Date(epochMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function cutoffDate(nowMs: number, days: number): Date {
  return new Date(nowMs - Math.max(1, days) * DAY_MS);
}

interface RollupIncrement {
  kind: RetentionRollupKind;
  scopeId: string;
  periodMonth: string;
  metricKey: string;
  count: number;
}

async function upsertRollupIncrements(
  db: JobFeedDb,
  increments: readonly RollupIncrement[],
  now: Date
): Promise<number> {
  if (increments.length === 0) return 0;

  let bucketsTouched = 0;
  for (let i = 0; i < increments.length; i += ROLLUP_UPSERT_CHUNK_SIZE) {
    const chunk = increments.slice(i, i + ROLLUP_UPSERT_CHUNK_SIZE);
    await db
      .insert(retentionRollups)
      .values(
        chunk.map((item) => ({
          bucketKey: `${item.kind}:${item.scopeId}:${item.periodMonth}:${item.metricKey}`,
          kind: item.kind,
          scopeId: item.scopeId,
          periodMonth: item.periodMonth,
          metricKey: item.metricKey,
          count: item.count,
          updatedAt: now
        }))
      )
      .onConflictDoUpdate({
        target: retentionRollups.bucketKey,
        set: {
          count: sql`${retentionRollups.count} + excluded.count`,
          updatedAt: now
        }
      });
    bucketsTouched += chunk.length;
  }

  return bucketsTouched;
}

async function countCandidates(
  db: JobFeedDb,
  policy: GcPolicy,
  nowMs: number
): Promise<GcCandidateCounts> {
  const scrapeCutoff = cutoffDate(nowMs, policy.scrapeRunsDays);
  const compactCutoff = cutoffDate(nowMs, policy.compactDescriptionDays);
  const skipCutoff = cutoffDate(nowMs, policy.softArchiveSkipsDays);
  const graceCutoff = cutoffDate(nowMs, policy.hardDeleteGraceDays);
  const orphanCutoff = cutoffDate(nowMs, policy.orphanJobsDays);
  const wsCutoff = cutoffDate(nowMs, policy.emptyWorkspaceDays);

  const [
    scrapeCountRows,
    compactCountRows,
    softSkipCountRows,
    hardSkipCountRows,
    orphanCountRows,
    wsCountRows
  ] = await Promise.all([
    db
      .select({ cnt: sql<number>`count(*)` })
      .from(scrapeRuns)
      .where(lt(scrapeRuns.createdAt, scrapeCutoff)),
    db
      .select({ cnt: sql<number>`count(*)` })
      .from(jobs)
      .where(
        and(
          sql`${jobs.fullDescription} IS NOT NULL`,
          sql`${jobs.source} != 'manual'`,
          lt(jobs.publishedAt, compactCutoff),
          sql`NOT EXISTS (
            SELECT 1 FROM user_job_states ujs
            WHERE ujs.job_id = ${jobs.id}
              AND ujs.status IN ('saved', 'applied', 'interview', 'offer')
          )`
        )
      ),
    db
      .select({ cnt: sql<number>`count(*)` })
      .from(userJobStates)
      .where(
        and(
          sql`${userJobStates.status} = 'hidden'`,
          isNull(userJobStates.archivedAt),
          sql`COALESCE(${userJobStates.skippedAt}, ${userJobStates.stageUpdatedAt}, ${userJobStates.createdAt}) < ${skipCutoff.getTime()}`
        )
      ),
    db
      .select({ cnt: sql<number>`count(*)` })
      .from(userJobStates)
      .where(
        and(
          sql`${userJobStates.status} = 'hidden'`,
          sql`${userJobStates.archivedAt} IS NOT NULL`,
          lt(userJobStates.archivedAt, graceCutoff)
        )
      ),
    db
      .select({ cnt: sql<number>`count(*)` })
      .from(jobs)
      .where(
        and(
          lt(jobs.publishedAt, orphanCutoff),
          sql`${jobs.source} != 'manual'`,
          sql`NOT EXISTS (SELECT 1 FROM user_job_states ujs WHERE ujs.job_id = ${jobs.id})`
        )
      ),
    db
      .select({ cnt: sql<number>`count(*)` })
      .from(workspaces)
      .where(
        and(
          lt(workspaces.updatedAt, wsCutoff),
          isNull(workspaces.profileJson),
          sql`NOT EXISTS (SELECT 1 FROM user_job_states ujs WHERE ujs.workspace_id = ${workspaces.id})`
        )
      )
  ]);

  return {
    scrapeRuns: Number(scrapeCountRows[0]?.cnt ?? 0),
    compactDescriptions: Number(compactCountRows[0]?.cnt ?? 0),
    softArchiveSkips: Number(softSkipCountRows[0]?.cnt ?? 0),
    hardDeleteSkips: Number(hardSkipCountRows[0]?.cnt ?? 0),
    orphanJobs: Number(orphanCountRows[0]?.cnt ?? 0),
    emptyWorkspaces: Number(wsCountRows[0]?.cnt ?? 0)
  };
}

async function rollupAndDeleteScrapeRuns(
  db: JobFeedDb,
  cutoff: Date,
  batchSize: number,
  maxBatches: number,
  now: Date
): Promise<{ deleted: number; buckets: number }> {
  let deleted = 0;
  let buckets = 0;

  for (let b = 0; b < maxBatches; b += 1) {
    const batch = await db
      .select({
        id: scrapeRuns.id,
        source: scrapeRuns.source,
        status: scrapeRuns.status,
        createdAt: scrapeRuns.createdAt
      })
      .from(scrapeRuns)
      .where(lt(scrapeRuns.createdAt, cutoff))
      .orderBy(asc(scrapeRuns.id))
      .limit(batchSize);

    if (batch.length === 0) break;

    const bucketMap = new Map<string, RollupIncrement>();
    for (const row of batch) {
      const periodMonth = toMonthKey(row.createdAt.getTime());
      const key = `${row.source}:${periodMonth}:${row.status}`;
      const existing = bucketMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        bucketMap.set(key, {
          kind: 'scrape_run',
          scopeId: row.source,
          periodMonth,
          metricKey: row.status,
          count: 1
        });
      }
    }

    buckets += await upsertRollupIncrements(db, Array.from(bucketMap.values()), now);

    const ids = batch.map((row) => row.id);
    const removed = await db
      .delete(scrapeRuns)
      .where(inArray(scrapeRuns.id, ids))
      .returning({ id: scrapeRuns.id });
    deleted += removed.length;

    if (batch.length < batchSize) break;
  }

  return { deleted, buckets };
}

async function compactOldDescriptions(
  db: JobFeedDb,
  cutoff: Date,
  batchSize: number,
  maxBatches: number
): Promise<number> {
  let totalCompacted = 0;
  const cutoffMs = cutoff.getTime();

  for (let b = 0; b < maxBatches; b += 1) {
    const updated = await db
      .update(jobs)
      .set({ fullDescription: null })
      .where(
        sql`${jobs.id} IN (
          SELECT j.id FROM jobs j
          WHERE j.full_description IS NOT NULL
            AND j.source != 'manual'
            AND j.published_at < ${cutoffMs}
            AND NOT EXISTS (
              SELECT 1 FROM user_job_states ujs
              WHERE ujs.job_id = j.id
                AND ujs.status IN ('saved', 'applied', 'interview', 'offer')
            )
          ORDER BY j.published_at ASC
          LIMIT ${batchSize}
        )`
      )
      .returning({ id: jobs.id });

    totalCompacted += updated.length;
    if (updated.length < batchSize) break;
  }

  return totalCompacted;
}

async function rollupAndSoftArchiveOldSkips(
  db: JobFeedDb,
  cutoff: Date,
  batchSize: number,
  maxBatches: number,
  now: Date
): Promise<{ archived: number; buckets: number }> {
  let archived = 0;
  let buckets = 0;
  const cutoffMs = cutoff.getTime();

  for (let b = 0; b < maxBatches; b += 1) {
    const batch = await db
      .select({
        rowid: sql<number>`rowid`,
        workspaceId: userJobStates.workspaceId,
        skipReason: userJobStates.skipReason,
        skippedAt: userJobStates.skippedAt,
        stageUpdatedAt: userJobStates.stageUpdatedAt,
        createdAt: userJobStates.createdAt
      })
      .from(userJobStates)
      .where(
        and(
          sql`${userJobStates.status} = 'hidden'`,
          isNull(userJobStates.archivedAt),
          sql`COALESCE(${userJobStates.skippedAt}, ${userJobStates.stageUpdatedAt}, ${userJobStates.createdAt}) < ${cutoffMs}`
        )
      )
      .orderBy(asc(userJobStates.skippedAt))
      .limit(batchSize);

    if (batch.length === 0) break;

    const bucketMap = new Map<string, RollupIncrement>();
    for (const row of batch) {
      const ts = (row.skippedAt ?? row.stageUpdatedAt ?? row.createdAt).getTime();
      const periodMonth = toMonthKey(ts);
      const metricKey = row.skipReason ?? 'unspecified';
      const key = `${row.workspaceId}:${periodMonth}:${metricKey}`;
      const existing = bucketMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        bucketMap.set(key, {
          kind: 'skip_reason',
          scopeId: row.workspaceId,
          periodMonth,
          metricKey,
          count: 1
        });
      }
    }

    buckets += await upsertRollupIncrements(db, Array.from(bucketMap.values()), now);

    const rowids = batch.map((row) => row.rowid);
    const marked = await db
      .update(userJobStates)
      .set({ archivedAt: now })
      .where(sql`rowid IN (${sql.join(rowids.map((id) => sql`${id}`), sql`, `)})`)
      .returning({ jobId: userJobStates.jobId });

    archived += marked.length;
    if (batch.length < batchSize) break;
  }

  return { archived, buckets };
}

async function hardDeleteArchivedSkips(
  db: JobFeedDb,
  graceCutoff: Date,
  batchSize: number,
  maxBatches: number
): Promise<number> {
  let deleted = 0;
  const graceMs = graceCutoff.getTime();

  for (let b = 0; b < maxBatches; b += 1) {
    const removed = await db
      .delete(userJobStates)
      .where(
        sql`rowid IN (
          SELECT rowid FROM user_job_states
          WHERE status = 'hidden'
            AND archived_at IS NOT NULL
            AND archived_at < ${graceMs}
          ORDER BY archived_at ASC
          LIMIT ${batchSize}
        )`
      )
      .returning({ jobId: userJobStates.jobId });

    deleted += removed.length;
    if (removed.length < batchSize) break;
  }

  return deleted;
}

async function deleteOrphanJobsBatched(
  db: JobFeedDb,
  cutoff: Date,
  batchSize: number,
  maxBatches: number
): Promise<number> {
  let deleted = 0;
  const cutoffMs = cutoff.getTime();

  for (let b = 0; b < maxBatches; b += 1) {
    const removed = await db
      .delete(jobs)
      .where(
        sql`${jobs.id} IN (
          SELECT j.id FROM jobs j
          WHERE j.published_at < ${cutoffMs}
            AND j.source != 'manual'
            AND NOT EXISTS (SELECT 1 FROM user_job_states ujs WHERE ujs.job_id = j.id)
          ORDER BY j.published_at ASC
          LIMIT ${batchSize}
        )`
      )
      .returning({ id: jobs.id });

    deleted += removed.length;
    if (removed.length < batchSize) break;
  }

  return deleted;
}

async function deleteEmptyWorkspacesBatched(
  db: JobFeedDb,
  cutoff: Date,
  batchSize: number,
  maxBatches: number
): Promise<number> {
  let deleted = 0;
  const cutoffMs = cutoff.getTime();

  for (let b = 0; b < maxBatches; b += 1) {
    const removed = await db
      .delete(workspaces)
      .where(
        sql`${workspaces.id} IN (
          SELECT w.id FROM workspaces w
          WHERE w.updated_at < ${cutoffMs}
            AND w.profile_json IS NULL
            AND NOT EXISTS (SELECT 1 FROM user_job_states ujs WHERE ujs.workspace_id = w.id)
          ORDER BY w.updated_at ASC
          LIMIT ${batchSize}
        )`
      )
      .returning({ id: workspaces.id });

    deleted += removed.length;
    if (removed.length < batchSize) break;
  }

  return deleted;
}

/**
 * Безпечний, батчевий, ідемпотентний Data Retention & Garbage Collector для Cloudflare D1:
 * - dryRun: рахує кандидатів по індексах без жодної мутації.
 * - live: виконує обмежені батчі (<= batchSize * maxBatchesPerPhase) з агрегацією у
 *   `retention_rollups`, компактуванням `full_description`, 2-фазним soft->hard delete
 *   старих `hidden`-скіпів та прибиранням сирітських вакансій і порожніх воркспейсів.
 */
export async function runDatabaseGc(
  db: JobFeedDb,
  options: {
    dryRun?: boolean;
    policy?: Partial<GcPolicy>;
    nowMs?: number;
  } = {}
): Promise<DatabaseGcReport> {
  const startedAt = Date.now();
  const dryRun = options.dryRun ?? true;
  const nowMs = options.nowMs ?? Date.now();
  const now = new Date(nowMs);

  const policy: GcPolicy = {
    ...DEFAULT_GC_POLICY,
    ...options.policy,
    batchSize: Math.min(80, Math.max(1, options.policy?.batchSize ?? DEFAULT_GC_POLICY.batchSize)),
    maxBatchesPerPhase: Math.min(
      10,
      Math.max(1, options.policy?.maxBatchesPerPhase ?? DEFAULT_GC_POLICY.maxBatchesPerPhase)
    )
  };

  const candidates = await countCandidates(db, policy, nowMs);

  const executed: GcExecutionCounts = {
    deletedScrapeRuns: 0,
    rolledUpScrapeBuckets: 0,
    compactedDescriptions: 0,
    softArchivedSkips: 0,
    rolledUpSkipBuckets: 0,
    hardDeletedSkips: 0,
    deletedOrphanJobs: 0,
    deletedEmptyWorkspaces: 0
  };

  if (!dryRun) {
    const scrapeRes = await rollupAndDeleteScrapeRuns(
      db,
      cutoffDate(nowMs, policy.scrapeRunsDays),
      policy.batchSize,
      policy.maxBatchesPerPhase,
      now
    );
    executed.deletedScrapeRuns = scrapeRes.deleted;
    executed.rolledUpScrapeBuckets = scrapeRes.buckets;

    executed.compactedDescriptions = await compactOldDescriptions(
      db,
      cutoffDate(nowMs, policy.compactDescriptionDays),
      policy.batchSize,
      policy.maxBatchesPerPhase
    );

    const softSkipRes = await rollupAndSoftArchiveOldSkips(
      db,
      cutoffDate(nowMs, policy.softArchiveSkipsDays),
      policy.batchSize,
      policy.maxBatchesPerPhase,
      now
    );
    executed.softArchivedSkips = softSkipRes.archived;
    executed.rolledUpSkipBuckets = softSkipRes.buckets;

    executed.hardDeletedSkips = await hardDeleteArchivedSkips(
      db,
      cutoffDate(nowMs, policy.hardDeleteGraceDays),
      policy.batchSize,
      policy.maxBatchesPerPhase
    );

    executed.deletedOrphanJobs = await deleteOrphanJobsBatched(
      db,
      cutoffDate(nowMs, policy.orphanJobsDays),
      policy.batchSize,
      policy.maxBatchesPerPhase
    );

    executed.deletedEmptyWorkspaces = await deleteEmptyWorkspacesBatched(
      db,
      cutoffDate(nowMs, policy.emptyWorkspaceDays),
      policy.batchSize,
      policy.maxBatchesPerPhase
    );
  }

  return {
    dryRun,
    policy,
    candidates,
    executed,
    durationMs: Math.max(0, Date.now() - startedAt)
  };
}
