import {
  AVAILABLE_SKILLS,
  isProfileConfigured,
  scoreJobRelevance,
  type BlockerStat,
  type CandidateProfile,
  type JobRecord,
  type SkillGapStat,
  type SourceConversionStat,
  type SourceSlug,
  type TrackerAnalytics,
  type TrackerStatus
} from '@jobfeed/shared';
import { desc, ne } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { jobs } from '../../schema/jobs.ts';

const STALE_APPLIED_DAYS = 5;
const WEEKLY_GOAL_DEFAULT = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

function toUsdComparable(job: Pick<JobRecord, 'salaryMin' | 'salaryMax' | 'currency'>): number | null {
  const min = job.salaryMin;
  const max = job.salaryMax;
  if (min === null && max === null) return null;

  const mid = min !== null && max !== null ? (min + max) / 2 : (min ?? max ?? 0);
  if (mid <= 0) return null;

  if (job.currency === 'UAH') return Math.round(mid / 41);
  if (job.currency === 'EUR') return Math.round(mid * 1.08);
  return Math.round(mid);
}

function computeMedian(sortedAsc: number[]): number | null {
  if (sortedAsc.length === 0) return null;
  const mid = Math.floor(sortedAsc.length / 2);
  if (sortedAsc.length % 2 === 1) return sortedAsc[mid] ?? null;
  const a = sortedAsc[mid - 1] ?? 0;
  const b = sortedAsc[mid] ?? 0;
  return Math.round((a + b) / 2);
}

function buildSkillRegex(skill: string): RegExp {
  const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'iu');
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

  // Market Pulse (динамічно відносно профілю або по всьому ринку в нейтральному режимі)
  const hasProfile = isProfileConfigured(profile);
  const scoredPool = marketPoolJobs.map((job) => ({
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

  const skillCounts = new Map<string, number>();
  const samplePoolForSkills = targetPool.length > 0 ? targetPool : scoredPool;

  for (const entry of samplePoolForSkills) {
    const text = `${entry.job.title} ${entry.job.descriptionSnippet} ${entry.job.fullDescription ?? ''} ${entry.job.tags.join(' ')}`;
    for (const skill of AVAILABLE_SKILLS) {
      if (ownedLower.has(skill.toLowerCase())) continue;
      if (buildSkillRegex(skill).test(text)) {
        skillCounts.set(skill, (skillCounts.get(skill) ?? 0) + 1);
      }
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
        const normalizedLabel = warning.startsWith('Стоп-слово:') ? 'Стоп-слова' : warning;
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
    }
  };
}

export async function getTrackerAnalytics(
  db: JobFeedDb,
  trackerJobs: JobRecord[],
  profile: CandidateProfile | null = null
): Promise<TrackerAnalytics> {
  const poolRows = await db
    .select()
    .from(jobs)
    .where(ne(jobs.status, 'hidden'))
    .orderBy(desc(jobs.publishedAt))
    .limit(200);

  const poolJobs: JobRecord[] = poolRows.map((row) => ({
    ...row,
    tags: Array.isArray(row.tags) ? row.tags : []
  }));

  return computeTrackerAnalytics(trackerJobs, poolJobs, profile);
}
