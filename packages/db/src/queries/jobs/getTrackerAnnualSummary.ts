import {
  computeAnnualSummary,
  detectWorkFormat,
  extractJobSkills,
  type AnnualSummaryPayload,
  type AnnualSummaryRollupPoint,
  type AnnualSummaryYear,
  type CandidateProfile,
  type JobStatus,
  type MarketJobPoint,
  type SkipReason,
  type SourceSlug
} from '@jobfeed/shared';
import { and, desc, eq } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { jobs } from '../../schema/jobs.ts';
import { retentionRollups } from '../../schema/retentionRollups.ts';
import { userJobStates } from '../../schema/userJobStates.ts';

const ANNUAL_POOL_LIMIT = 1500;

function toUsdComparable(
  salaryMin: number | null,
  salaryMax: number | null,
  currency: string | null
): number | null {
  const min = salaryMin && salaryMin > 0 ? salaryMin : null;
  const max = salaryMax && salaryMax > 0 ? salaryMax : null;
  if (min === null && max === null) return null;

  const mid = min !== null && max !== null ? (min + max) / 2 : (min ?? max ?? 0);
  if (mid <= 0) return null;

  let usd = mid;
  if (currency === 'UAH') usd = mid / 41;
  else if (currency === 'EUR') usd = mid * 1.08;

  if (usd < 200 || usd > 30000) return null;
  return Math.round(usd);
}

/**
 * Лінивий річний / довгостроковий звіт для вкладки «Підсумки» у /tracker.
 * Поєднує живі записи D1 (pre-computed `extracted_skills`) та історичні агрегати
 * з `retention_rollups`, щоб дані старше 90 днів не губилися після нічного GC.
 */
export async function getTrackerAnnualSummary(
  db: JobFeedDb,
  options: {
    workspaceId: string | null;
    profile: CandidateProfile | null;
    year?: AnnualSummaryYear;
  }
): Promise<AnnualSummaryPayload> {
  const { workspaceId, profile, year = new Date().getUTCFullYear() } = options;

  const [jobRows, rollupRows] = await Promise.all([
    workspaceId
      ? db
          .select({
            id: jobs.id,
            source: jobs.source,
            title: jobs.title,
            company: jobs.company,
            salaryMin: jobs.salaryMin,
            salaryMax: jobs.salaryMax,
            currency: jobs.currency,
            location: jobs.location,
            experienceYears: jobs.experienceYears,
            tags: jobs.tags,
            descriptionSnippet: jobs.descriptionSnippet,
            extractedSkills: jobs.extractedSkills,
            workFormat: jobs.workFormat,
            createdAt: jobs.createdAt,
            stateStatus: userJobStates.status,
            skipReason: userJobStates.skipReason,
            skippedAt: userJobStates.skippedAt,
            appliedAt: userJobStates.appliedAt,
            firstResponseAt: userJobStates.firstResponseAt,
            savedAt: userJobStates.savedAt,
            saveIntent: userJobStates.saveIntent,
            stageUpdatedAt: userJobStates.stageUpdatedAt
          })
          .from(jobs)
          .leftJoin(
            userJobStates,
            and(eq(userJobStates.jobId, jobs.id), eq(userJobStates.workspaceId, workspaceId))
          )
          .orderBy(desc(jobs.createdAt))
          .limit(ANNUAL_POOL_LIMIT)
      : db
          .select({
            id: jobs.id,
            source: jobs.source,
            title: jobs.title,
            company: jobs.company,
            salaryMin: jobs.salaryMin,
            salaryMax: jobs.salaryMax,
            currency: jobs.currency,
            location: jobs.location,
            experienceYears: jobs.experienceYears,
            tags: jobs.tags,
            descriptionSnippet: jobs.descriptionSnippet,
            extractedSkills: jobs.extractedSkills,
            workFormat: jobs.workFormat,
            createdAt: jobs.createdAt
          })
          .from(jobs)
          .orderBy(desc(jobs.createdAt))
          .limit(ANNUAL_POOL_LIMIT),
    workspaceId
      ? db
          .select({
            periodMonth: retentionRollups.periodMonth,
            metricKey: retentionRollups.metricKey,
            count: retentionRollups.count
          })
          .from(retentionRollups)
          .where(
            and(
              eq(retentionRollups.kind, 'skip_reason'),
              eq(retentionRollups.scopeId, workspaceId)
            )
          )
      : Promise.resolve([])
  ]);

  const points: MarketJobPoint[] = jobRows.map((row) => {
    const tags = Array.isArray(row.tags) ? row.tags : [];
    const skills =
      Array.isArray(row.extractedSkills) && row.extractedSkills.length > 0
        ? row.extractedSkills
        : extractJobSkills({
            title: row.title,
            tags,
            descriptionSnippet: row.descriptionSnippet,
            fullDescription: null
          });

    const stateRow = row as {
      stateStatus?: JobStatus | null;
      skipReason?: SkipReason | null;
      skippedAt?: Date | null;
      appliedAt?: Date | null;
      firstResponseAt?: Date | null;
      savedAt?: Date | null;
      saveIntent?: MarketJobPoint['saveIntent'];
      stageUpdatedAt?: Date | null;
    };

    return {
      id: row.id,
      source: row.source as SourceSlug,
      title: row.title,
      company: row.company,
      status: stateRow.stateStatus ?? 'new',
      skipReason: stateRow.skipReason ?? null,
      skippedAtMs: stateRow.skippedAt ? stateRow.skippedAt.getTime() : null,
      appliedAtMs: stateRow.appliedAt ? stateRow.appliedAt.getTime() : null,
      firstResponseAtMs: stateRow.firstResponseAt ? stateRow.firstResponseAt.getTime() : null,
      savedAtMs: stateRow.savedAt ? stateRow.savedAt.getTime() : null,
      saveIntent: stateRow.saveIntent ?? null,
      stageUpdatedAtMs: stateRow.stageUpdatedAt ? stateRow.stageUpdatedAt.getTime() : null,
      skills,
      salaryUsd: toUsdComparable(row.salaryMin, row.salaryMax, row.currency),
      workFormat: row.workFormat ?? detectWorkFormat(row.location, row.descriptionSnippet),
      experienceYears: row.experienceYears,
      relevanceScore: null,
      warnings: [],
      createdAtMs: row.createdAt.getTime()
    };
  });

  const rollups: AnnualSummaryRollupPoint[] = rollupRows.map((r) => ({
    periodMonth: r.periodMonth,
    metricKey: r.metricKey,
    count: r.count
  }));

  return computeAnnualSummary(points, rollups, { year, profile });
}
