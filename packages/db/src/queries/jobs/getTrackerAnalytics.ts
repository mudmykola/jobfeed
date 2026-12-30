import {
  AVAILABLE_SKILLS,
  computeSkipNudges,
  detectAllJobRedFlags,
  detectWorkFormat,
  extractJobSkills,
  isProfileConfigured,
  scoreJobRelevance,
  type BlockerStat,
  type CandidateProfile,
  type JobRecord,
  type MarketJobPoint,
  type SkillGapStat,
  type SkipNudge,
  type SourceConversionStat,
  type SourceSlug,
  type TrackerAnalytics,
  type TrackerStatus
} from '@jobfeed/shared';
import { and, desc, eq, isNotNull, ne, or, sql } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { jobs } from '../../schema/jobs.ts';
import { userJobStates } from '../../schema/userJobStates.ts';

const STALE_APPLIED_DAYS = 5;
const WEEKLY_GOAL_DEFAULT = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

function toUsdComparable(job: Pick<JobRecord, 'salaryMin' | 'salaryMax' | 'currency'>): number | null {
  const min = job.salaryMin && job.salaryMin > 0 ? job.salaryMin : null;
  const max = job.salaryMax && job.salaryMax > 0 ? job.salaryMax : null;
  if (min === null && max === null) return null;

  const mid = min !== null && max !== null ? (min + max) / 2 : (min ?? max ?? 0);
  if (mid <= 0) return null;

  let usd = mid;
  if (job.currency === 'UAH') usd = mid / 41;
  else if (job.currency === 'EUR') usd = mid * 1.08;

  if (usd < 200 || usd > 30000) return null;
  return Math.round(usd);
}

function computeMedian(sortedAsc: number[]): number | null {
  if (sortedAsc.length === 0) return null;
  const mid = Math.floor(sortedAsc.length / 2);
  if (sortedAsc.length % 2 === 1) return sortedAsc[mid] ?? null;
  const a = sortedAsc[mid - 1] ?? 0;
  const b = sortedAsc[mid] ?? 0;
  return Math.round((a + b) / 2);
}

function getNormalizedSkills(job: JobRecord): string[] {
  if (Array.isArray(job.extractedSkills) && job.extractedSkills.length > 0) {
    return job.extractedSkills;
  }
  return extractJobSkills(job);
}

export function computeTrackerAnalytics(
  trackerJobs: JobRecord[],
  marketPoolJobs: JobRecord[],
  profile: CandidateProfile | null,
  now = new Date()
): TrackerAnalytics {
  const counts: Record<TrackerStatus, number> = {
    saved: 0,
    applied: 0,
    interview: 0,
    offer: 0,
    rejected: 0
  };

  const staleJobIds: number[] = [];
  let weeklyApplied = 0;

  const sourceMap = new Map<SourceSlug, SourceConversionStat>();
  const nowMs = now.getTime();
  const weekAgoMs = nowMs - 7 * DAY_MS;

  for (const job of trackerJobs) {
    if (job.status in counts) {
      counts[job.status as TrackerStatus] += 1;
    }

    const stageTime = (job.stageUpdatedAt ?? job.appliedAt ?? job.createdAt).getTime();

    if (job.status === 'applied' && nowMs - stageTime >= STALE_APPLIED_DAYS * DAY_MS) {
      staleJobIds.push(job.id);
    }

    const isSubmitted =
      job.status === 'applied' ||
      job.status === 'interview' ||
      job.status === 'offer' ||
      job.status === 'rejected';

    if (isSubmitted) {
      const submittedTime = (job.appliedAt ?? job.stageUpdatedAt ?? job.createdAt).getTime();
      if (submittedTime >= weekAgoMs) {
        weeklyApplied += 1;
      }
    }

    const stat = sourceMap.get(job.source) ?? {
      source: job.source,
      total: 0,
      applied: 0,
      interviews: 0,
      offers: 0
    };
    stat.total += 1;
    if (isSubmitted) stat.applied += 1;
    if (job.status === 'interview' || job.status === 'offer') stat.interviews += 1;
    if (job.status === 'offer') stat.offers += 1;
    sourceMap.set(job.source, stat);
  }

  const totalSubmitted = counts.applied + counts.interview + counts.offer + counts.rejected;
  const responses = counts.interview + counts.offer + counts.rejected;
  const interviewsReached = counts.interview + counts.offer;

  const responseRate = totalSubmitted > 0 ? Math.round((responses / totalSubmitted) * 100) : 0;
  const interviewRate =
    totalSubmitted > 0 ? Math.round((interviewsReached / totalSubmitted) * 100) : 0;

  // Market Pulse (рахуємо тільки по активним не-прихованим вакансіям)
  const hasProfile = isProfileConfigured(profile);
  const activeMarketPool = marketPoolJobs.filter((job) => job.status !== 'hidden');
  const scoredPool = activeMarketPool.map((job) => ({
    job,
    relevance: job.relevance ?? scoreJobRelevance(job, profile)
  }));

  const targetPool = hasProfile
    ? scoredPool.filter((entry) => (entry.relevance?.score ?? 0) >= 40)
    : scoredPool;

  const salariesUsd = targetPool
    .map((entry) => toUsdComparable(entry.job))
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b);

  // Skill Gap Radar: технології, які часто зустрічаються в цільових вакансіях, але відсутні у профілі
  const ownedLower = new Set(
    hasProfile
      ? [...profile.coreSkills, ...profile.secondarySkills].map((s) => s.toLowerCase())
      : []
  );

  // Попередньо беремо скіли (O(1) із пре-обчисленого `extracted_skills` або швидкий fallback)
  const skillsById = new Map<number, string[]>();
  for (const job of marketPoolJobs) {
    skillsById.set(job.id, getNormalizedSkills(job));
  }

  const skillCounts = new Map<string, number>();
  const samplePoolForSkills = targetPool.length > 0 ? targetPool : scoredPool;

  for (const entry of samplePoolForSkills) {
    const jobSkills = skillsById.get(entry.job.id) ?? [];
    for (const skill of jobSkills) {
      if (ownedLower.has(skill.toLowerCase())) continue;
      if (!AVAILABLE_SKILLS.includes(skill)) continue;
      skillCounts.set(skill, (skillCounts.get(skill) ?? 0) + 1);
    }
  }

  const skillGaps: SkillGapStat[] = Array.from(skillCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([skill, count]) => ({
      skill,
      count,
      percent:
        samplePoolForSkills.length > 0
          ? Math.round((count / samplePoolForSkills.length) * 100)
          : 0
    }));

  // Головні блокери (агрегація warnings по пулу)
  const blockerCounts = new Map<string, number>();
  if (hasProfile) {
    for (const entry of scoredPool) {
      for (const warning of entry.relevance?.warnings ?? []) {
        const normalizedLabel =
          warning.startsWith('Стоп-слово:') || warning.startsWith('Ігнор-лист:')
            ? 'Ігнор-лист'
            : warning;
        blockerCounts.set(normalizedLabel, (blockerCounts.get(normalizedLabel) ?? 0) + 1);
      }
    }
  }

  const blockers: BlockerStat[] = Array.from(blockerCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, count]) => ({
      label,
      count,
      percent: scoredPool.length > 0 ? Math.round((count / scoredPool.length) * 100) : 0
    }));

  // marketPoints включає також hidden (скіпнуті) вакансії для повної воронки та аналізу шуму
  const relevanceById = new Map(scoredPool.map((entry) => [entry.job.id, entry.relevance]));
  const marketPoints: MarketJobPoint[] = marketPoolJobs.map((job) => {
    const relevance =
      relevanceById.get(job.id) ??
      (job.status === 'hidden' ? null : (job.relevance ?? scoreJobRelevance(job, profile)));

    const redFlagKinds = detectAllJobRedFlags(job, profile).map((f) => f.kind);

    return {
      id: job.id,
      source: job.source,
      title: job.title,
      company: job.company,
      status: job.status,
      skipReason: job.skipReason ?? null,
      skippedAtMs: job.skippedAt ? job.skippedAt.getTime() : null,
      savedAtMs: job.savedAt ? job.savedAt.getTime() : null,
      saveIntent: job.saveIntent ?? null,
      appliedAtMs: job.appliedAt ? job.appliedAt.getTime() : null,
      firstResponseAtMs: job.firstResponseAt ? job.firstResponseAt.getTime() : null,
      stageUpdatedAtMs: job.stageUpdatedAt ? job.stageUpdatedAt.getTime() : null,
      skills: skillsById.get(job.id) ?? [],
      salaryUsd: toUsdComparable(job),
      workFormat: job.workFormat ?? detectWorkFormat(job.location, job.descriptionSnippet),
      experienceYears: job.experienceYears,
      relevanceScore: relevance?.score ?? null,
      warnings: relevance?.warnings ?? [],
      redFlagKinds,
      createdAtMs: job.createdAt.getTime()
    };
  });

  return {
    counts,
    totalInTracker: trackerJobs.length,
    totalSubmitted,
    responseRate,
    interviewRate,
    staleCount: staleJobIds.length,
    staleJobIds,
    weeklyApplied,
    weeklyGoal: WEEKLY_GOAL_DEFAULT,
    bySource: Array.from(sourceMap.values()).sort((a, b) => b.total - a.total),
    marketPulse: {
      totalPool: scoredPool.length,
      matchedPool: targetPool.length,
      hasProfile,
      salarySamples: salariesUsd.length,
      minSalaryUsd: salariesUsd[0] ?? null,
      medianSalaryUsd: computeMedian(salariesUsd),
      maxSalaryUsd: salariesUsd[salariesUsd.length - 1] ?? null,
      skillGaps,
      blockers
    },
    marketPoints
  };
}

const analyticsJobSelect = {
  id: jobs.id,
  source: jobs.source,
  externalId: jobs.externalId,
  title: jobs.title,
  company: jobs.company,
  salaryMin: jobs.salaryMin,
  salaryMax: jobs.salaryMax,
  currency: jobs.currency,
  location: jobs.location,
  experienceYears: jobs.experienceYears,
  tags: jobs.tags,
  descriptionSnippet: jobs.descriptionSnippet,
  fullDescription: sql<string | null>`substr(${jobs.fullDescription}, 1, 650)`,
  url: jobs.url,
  status: jobs.status,
  notes: jobs.notes,
  contact: jobs.contact,
  skipReason: jobs.skipReason,
  skippedAt: jobs.skippedAt,
  appliedAt: jobs.appliedAt,
  firstResponseAt: jobs.firstResponseAt,
  stageUpdatedAt: jobs.stageUpdatedAt,
  publishedAt: jobs.publishedAt,
  createdAt: jobs.createdAt,
  extractedSkills: jobs.extractedSkills,
  workFormat: jobs.workFormat,
  redFlagMeta: jobs.redFlagMeta
};

/**
 * Незалежний D1-запит ринкового пулу (до 500 останніх вакансій) — може запускатися
 * паралельно з `getTrackerJobs()` через `Promise.all`, прибираючи 1 D1 waterfall round-trip.
 */
export async function getTrackerMarketPool(
  db: JobFeedDb,
  workspaceId: string | null = null
): Promise<JobRecord[]> {
  if (workspaceId) {
    const joinedRows = await db
      .select({ job: analyticsJobSelect, state: userJobStates })
      .from(jobs)
      .leftJoin(
        userJobStates,
        and(eq(userJobStates.jobId, jobs.id), eq(userJobStates.workspaceId, workspaceId))
      )
      .where(or(ne(jobs.source, 'manual'), isNotNull(userJobStates.jobId)))
      .orderBy(desc(jobs.publishedAt))
      .limit(500);

    return joinedRows.map(({ job, state }) => ({
      ...job,
      tags: Array.isArray(job.tags) ? job.tags : [],
      status: state?.status ?? 'new',
      notes: state?.notes ?? null,
      contact: state?.contact ?? null,
      skipReason: state?.skipReason ?? null,
      skippedAt: state?.skippedAt ?? null,
      savedAt: state?.savedAt ?? null,
      saveIntent: state?.saveIntent ?? null,
      appliedAt: state?.appliedAt ?? null,
      firstResponseAt: state?.firstResponseAt ?? null,
      followUpAt: state?.followUpAt ?? null,
      interviewStage: state?.interviewStage ?? null,
      stageUpdatedAt: state?.stageUpdatedAt ?? null
    }));
  }

  const poolRows = await db
    .select(analyticsJobSelect)
    .from(jobs)
    .where(ne(jobs.source, 'manual'))
    .orderBy(desc(jobs.publishedAt))
    .limit(500);

  return poolRows.map((row) => ({
    ...row,
    tags: Array.isArray(row.tags) ? row.tags : [],
    status: 'new',
    notes: null,
    contact: null,
    skipReason: null,
    skippedAt: null,
    savedAt: null,
    saveIntent: null,
    appliedAt: null,
    firstResponseAt: null,
    stageUpdatedAt: null
  }));
}

export async function getTrackerAnalytics(
  db: JobFeedDb,
  trackerJobs: JobRecord[],
  profile: CandidateProfile | null = null,
  workspaceId: string | null = null
): Promise<TrackerAnalytics> {
  const poolJobs = await getTrackerMarketPool(db, workspaceId);
  return computeTrackerAnalytics(trackerJobs, poolJobs, profile);
}

/**
 * Легкий запит для головної стрічки: виявляє теги/компанії, які користувач
 * регулярно скіпає, щоб запропонувати додати їх у ігнор-лист профілю.
 */
export async function getDashboardSkipNudges(
  db: JobFeedDb,
  profile: CandidateProfile | null = null,
  workspaceId: string | null = null
): Promise<SkipNudge[]> {
  if (!workspaceId) return [];

  const hiddenRows = await db
    .select({
      job: {
        id: jobs.id,
        source: jobs.source,
        externalId: jobs.externalId,
        title: jobs.title,
        company: jobs.company,
        salaryMin: jobs.salaryMin,
        salaryMax: jobs.salaryMax,
        currency: jobs.currency,
        location: jobs.location,
        experienceYears: jobs.experienceYears,
        tags: jobs.tags,
        descriptionSnippet: jobs.descriptionSnippet,
        url: jobs.url,
        publishedAt: jobs.publishedAt,
        createdAt: jobs.createdAt,
        extractedSkills: jobs.extractedSkills,
        workFormat: jobs.workFormat,
        redFlagMeta: jobs.redFlagMeta
      },
      state: userJobStates
    })
    .from(userJobStates)
    .innerJoin(jobs, eq(userJobStates.jobId, jobs.id))
    .where(and(eq(userJobStates.workspaceId, workspaceId), eq(userJobStates.status, 'hidden')))
    .orderBy(desc(userJobStates.skippedAt), desc(userJobStates.stageUpdatedAt))
    .limit(200);

  if (hiddenRows.length === 0) return [];

  const points: MarketJobPoint[] = hiddenRows.map(({ job, state }) => {
    const tags = Array.isArray(job.tags) ? job.tags : [];
    const record: JobRecord = {
      ...job,
      fullDescription: null,
      tags,
      status: state.status,
      notes: state.notes,
      contact: state.contact,
      skipReason: state.skipReason,
      skippedAt: state.skippedAt,
      appliedAt: state.appliedAt,
      firstResponseAt: state.firstResponseAt,
      stageUpdatedAt: state.stageUpdatedAt
    };
    return {
      id: job.id,
      source: job.source,
      title: job.title,
      company: job.company,
      status: state.status,
      skipReason: state.skipReason ?? null,
      skippedAtMs: state.skippedAt ? state.skippedAt.getTime() : null,
      appliedAtMs: null,
      stageUpdatedAtMs: state.stageUpdatedAt ? state.stageUpdatedAt.getTime() : null,
      skills: getNormalizedSkills(record),
      salaryUsd: toUsdComparable(record),
      workFormat: job.workFormat ?? detectWorkFormat(job.location, job.descriptionSnippet),
      experienceYears: job.experienceYears,
      relevanceScore: null,
      warnings: [],
      createdAtMs: job.createdAt.getTime()
    };
  });

  return computeSkipNudges(points, profile?.stopWords ?? []);
}
