import {
  POST_APPLY_SKIP_REASONS,
  type AnnualCompanyStat,
  type AnnualSalaryBand,
  type AnnualStackStat,
  type AnnualSummaryPayload,
  type AnnualSummaryRollupPoint,
  type AnnualSummaryYear,
  type JobStatus,
  type MarketJobPoint,
  type MonthlySummaryPoint
} from '../../types/job.ts';
import type { CandidateProfile } from '../../types/profile.ts';
import { GHOSTING_WAIT_DAYS } from '../freshness/appliedElapsed.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const SUBMITTED_STATUSES = new Set<JobStatus>(['applied', 'interview', 'offer', 'rejected']);
const REVIEWED_STATUSES = new Set<JobStatus>([
  'hidden',
  'saved',
  'applied',
  'interview',
  'offer',
  'rejected'
]);
const POST_APPLY_REASON_SET = new Set<string>(POST_APPLY_SKIP_REASONS);
const GENERIC_SKILLS = new Set([
  'remote',
  'віддалено',
  'frontend',
  'front-end',
  'backend',
  'fullstack',
  'full-stack',
  'git',
  'html',
  'css'
]);

const MONTH_SHORT_UK = [
  'Січ',
  'Лют',
  'Бер',
  'Кві',
  'Тра',
  'Чер',
  'Лип',
  'Сер',
  'Вер',
  'Жов',
  'Лис',
  'Гру'
] as const;

function computePercentile(sortedAsc: number[], p: number): number | null {
  if (sortedAsc.length === 0) return null;
  if (sortedAsc.length === 1) return Math.round(sortedAsc[0]!);
  const idx = (sortedAsc.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return Math.round(sortedAsc[lo]!);
  const weight = idx - lo;
  return Math.round(sortedAsc[lo]! * (1 - weight) + sortedAsc[hi]! * weight);
}

function buildSalaryBand(values: number[]): AnnualSalaryBand {
  if (values.length === 0) {
    return { p25: null, median: null, p75: null, count: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  return {
    p25: computePercentile(sorted, 0.25),
    median: computePercentile(sorted, 0.5),
    p75: computePercentile(sorted, 0.75),
    count: sorted.length
  };
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function toMonthKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-');
  const monthIdx = Number(parts[1]) - 1;
  const name = MONTH_SHORT_UK[monthIdx] ?? monthKey;
  return name;
}

function getActionTimestampMs(point: MarketJobPoint): number {
  if (point.status === 'hidden') {
    return point.skippedAtMs ?? point.stageUpdatedAtMs ?? point.createdAtMs;
  }
  if (SUBMITTED_STATUSES.has(point.status)) {
    return point.appliedAtMs ?? point.stageUpdatedAtMs ?? point.createdAtMs;
  }
  if (point.status === 'saved') {
    return point.savedAtMs ?? point.stageUpdatedAtMs ?? point.createdAtMs;
  }
  return point.createdAtMs;
}

function buildMonthKeys(year: AnnualSummaryYear, nowMs: number): string[] {
  if (typeof year === 'number') {
    return Array.from({ length: 12 }, (_, idx) => `${year}-${String(idx + 1).padStart(2, '0')}`);
  }
  const now = new Date(nowMs);
  const baseYear = now.getUTCFullYear();
  const baseMonth = now.getUTCMonth();
  const keys: string[] = [];
  for (let offset = 11; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(baseYear, baseMonth - offset, 1));
    keys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

export function computeAnnualSummary(
  points: MarketJobPoint[],
  rollups: AnnualSummaryRollupPoint[] = [],
  options: {
    year?: AnnualSummaryYear;
    profile?: CandidateProfile | null;
    nowMs?: number;
  } = {}
): AnnualSummaryPayload {
  const nowMs = options.nowMs ?? Date.now();
  const currentYear = new Date(nowMs).getUTCFullYear();
  const year: AnnualSummaryYear = options.year ?? currentYear;

  const yearSet = new Set<number>([currentYear]);
  for (const p of points) {
    yearSet.add(new Date(getActionTimestampMs(p)).getUTCFullYear());
  }
  for (const r of rollups) {
    const y = Number(r.periodMonth.slice(0, 4));
    if (Number.isInteger(y) && y >= 2020 && y <= 2100) yearSet.add(y);
  }
  const availableYears = Array.from(yearSet).sort((a, b) => b - a);

  const coreSkillsLower = new Set(
    (options.profile?.coreSkills ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean)
  );
  const userAllSkillsLower = new Set([
    ...coreSkillsLower,
    ...(options.profile?.secondarySkills ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean)
  ]);

  const monthKeys = buildMonthKeys(year, nowMs);
  const monthMap = new Map<
    string,
    {
      discovered: number;
      applied: number;
      interviews: number;
      skipped: number;
      salaries: number[];
    }
  >();
  for (const key of monthKeys) {
    monthMap.set(key, {
      discovered: 0,
      applied: 0,
      interviews: 0,
      skipped: 0,
      salaries: []
    });
  }

  let discovered = 0;
  let reviewed = 0;
  let saved = 0;
  let applied = 0;
  let interviews = 0;
  let offers = 0;
  let rejected = 0;
  let preSkipped = 0;
  let respondedCount = 0;
  let ghostedCount = 0;
  let archivedSkips = 0;

  const marketSalaries: number[] = [];
  const appliedSalaries: number[] = [];
  const interviewSalaries: number[] = [];

  const stackAcc = new Map<
    string,
    {
      display: string;
      marketCount: number;
      appliedCount: number;
      interviewCount: number;
      salaries: number[];
    }
  >();

  const companyAcc = new Map<
    string,
    {
      display: string;
      totalJobs: number;
      appliedCount: number;
      interviewCount: number;
      offerCount: number;
      ghostedOrToxicCount: number;
      salaries: number[];
    }
  >();

  for (const p of points) {
    const actionMs = getActionTimestampMs(p);
    const actionYear = new Date(actionMs).getUTCFullYear();
    const createdYear = new Date(p.createdAtMs).getUTCFullYear();
    if (typeof year === 'number' && actionYear !== year && createdYear !== year) {
      continue;
    }

    const createdMonthKey = toMonthKey(p.createdAtMs);
    const actionMonthKey = toMonthKey(actionMs);
    const createdBucket = monthMap.get(createdMonthKey);
    if (createdBucket && (typeof year !== 'number' || createdYear === year)) {
      createdBucket.discovered += 1;
      if (p.salaryUsd !== null && p.salaryUsd > 0) {
        createdBucket.salaries.push(p.salaryUsd);
      }
    }

    if (typeof year !== 'number' || createdYear === year) {
      discovered += 1;
      if (p.salaryUsd !== null && p.salaryUsd > 0) {
        marketSalaries.push(p.salaryUsd);
      }
    }

    const isNativeSubmitted = SUBMITTED_STATUSES.has(p.status);
    const hadApplied =
      Boolean(p.appliedAtMs) ||
      isNativeSubmitted ||
      (p.skipReason ? POST_APPLY_REASON_SET.has(p.skipReason) : false);
    const isClosedPostApply = hadApplied && (p.status === 'hidden' || p.status === 'rejected');
    const isPreApplySkip = !hadApplied && p.status === 'hidden';
    const isSubmitted = isNativeSubmitted || isClosedPostApply;
    const isInterview = p.status === 'interview' || p.status === 'offer';

    const matchesActionYear = typeof year !== 'number' || actionYear === year;
    if (matchesActionYear) {
      if (REVIEWED_STATUSES.has(p.status)) reviewed += 1;
      if (p.status === 'saved') saved += 1;
      if (isSubmitted) applied += 1;
      if (isInterview) interviews += 1;
      if (p.status === 'offer') offers += 1;
      if (isClosedPostApply) rejected += 1;
      if (isPreApplySkip) preSkipped += 1;

      if (p.firstResponseAtMs || isInterview) {
        respondedCount += 1;
      }
      const appliedTs = p.appliedAtMs ?? (isSubmitted ? p.stageUpdatedAtMs ?? p.createdAtMs : null);
      const isGhosted =
        p.skipReason === 'ghosting' ||
        (p.status === 'applied' &&
          appliedTs !== null &&
          (nowMs - appliedTs) / DAY_MS >= GHOSTING_WAIT_DAYS);
      if (isGhosted) ghostedCount += 1;

      if (p.salaryUsd !== null && p.salaryUsd > 0) {
        if (isSubmitted) appliedSalaries.push(p.salaryUsd);
        if (isInterview) interviewSalaries.push(p.salaryUsd);
      }

      const actionBucket = monthMap.get(actionMonthKey);
      if (actionBucket) {
        if (isSubmitted) actionBucket.applied += 1;
        if (isInterview) actionBucket.interviews += 1;
        if (isPreApplySkip) actionBucket.skipped += 1;
      }
    }

    // Stack aggregation
    const seenSkills = new Set<string>();
    for (const rawSkill of p.skills) {
      const clean = rawSkill.trim();
      const key = clean.toLowerCase();
      if (!clean || GENERIC_SKILLS.has(key) || seenSkills.has(key)) continue;
      seenSkills.add(key);
      const entry = stackAcc.get(key) ?? {
        display: clean,
        marketCount: 0,
        appliedCount: 0,
        interviewCount: 0,
        salaries: []
      };
      if (typeof year !== 'number' || createdYear === year) {
        entry.marketCount += 1;
        if (p.salaryUsd !== null && p.salaryUsd > 0) {
          entry.salaries.push(p.salaryUsd);
        }
      }
      if (matchesActionYear) {
        if (isSubmitted) entry.appliedCount += 1;
        if (isInterview) entry.interviewCount += 1;
      }
      stackAcc.set(key, entry);
    }

    // Company aggregation
    const companyClean = p.company.trim();
    if (companyClean) {
      const compKey = companyClean.toLowerCase();
      const comp = companyAcc.get(compKey) ?? {
        display: companyClean,
        totalJobs: 0,
        appliedCount: 0,
        interviewCount: 0,
        offerCount: 0,
        ghostedOrToxicCount: 0,
        salaries: []
      };
      if (typeof year !== 'number' || createdYear === year) {
        comp.totalJobs += 1;
        if (p.salaryUsd !== null && p.salaryUsd > 0) {
          comp.salaries.push(p.salaryUsd);
        }
      }
      if (matchesActionYear) {
        if (isSubmitted) comp.appliedCount += 1;
        if (isInterview) comp.interviewCount += 1;
        if (p.status === 'offer') comp.offerCount += 1;
        const appliedTs = p.appliedAtMs ?? (isSubmitted ? p.stageUpdatedAtMs ?? p.createdAtMs : null);
        const isCompGhosted =
          p.skipReason === 'ghosting' ||
          p.skipReason === 'toxic' ||
          (p.status === 'applied' &&
            appliedTs !== null &&
            (nowMs - appliedTs) / DAY_MS >= GHOSTING_WAIT_DAYS);
        if (isCompGhosted) comp.ghostedOrToxicCount += 1;
      }
      companyAcc.set(compKey, comp);
    }
  }

  // Merge historical archived skip rollups (for >90d GC-pruned skips)
  for (const r of rollups) {
    const rYear = Number(r.periodMonth.slice(0, 4));
    if (typeof year === 'number' && rYear !== year) continue;
    archivedSkips += r.count;
    preSkipped += r.count;
    reviewed += r.count;
    const bucket = monthMap.get(r.periodMonth);
    if (bucket) {
      bucket.skipped += r.count;
    }
  }

  const monthly: MonthlySummaryPoint[] = monthKeys.map((monthKey) => {
    const b = monthMap.get(monthKey)!;
    const sortedSal = [...b.salaries].sort((a, bVal) => a - bVal);
    return {
      monthKey,
      label: formatMonthLabel(monthKey),
      discovered: b.discovered,
      applied: b.applied,
      interviews: b.interviews,
      skipped: b.skipped,
      medianSalaryUsd: computePercentile(sortedSal, 0.5)
    };
  });

  const allStacks: AnnualStackStat[] = Array.from(stackAcc.entries())
    .map(([key, item]) => {
      const sortedSal = [...item.salaries].sort((a, b) => a - b);
      return {
        skill: item.display,
        marketCount: item.marketCount,
        appliedCount: item.appliedCount,
        interviewCount: item.interviewCount,
        interviewRatePct: pct(item.interviewCount, item.appliedCount),
        medianSalaryUsd: computePercentile(sortedSal, 0.5),
        isUserCore: coreSkillsLower.has(key)
      };
    })
    .filter((s) => s.marketCount > 0 || s.appliedCount > 0);

  const topDemanded = [...allStacks]
    .sort((a, b) => b.marketCount - a.marketCount || b.appliedCount - a.appliedCount)
    .slice(0, 8);

  const topGaps = allStacks
    .filter((s) => !userAllSkillsLower.has(s.skill.toLowerCase()) && s.marketCount >= 2)
    .sort((a, b) => b.marketCount - a.marketCount)
    .slice(0, 6)
    .map((s) => ({
      skill: s.skill,
      marketCount: s.marketCount,
      medianSalaryUsd: s.medianSalaryUsd
    }));

  const topPayingStacks = allStacks
    .filter((s) => s.medianSalaryUsd !== null && s.marketCount >= 2)
    .sort((a, b) => (b.medianSalaryUsd ?? 0) - (a.medianSalaryUsd ?? 0))
    .slice(0, 6)
    .map((s) => ({
      skill: s.skill,
      medianUsd: s.medianSalaryUsd!,
      count: s.marketCount
    }));

  const allCompanies: AnnualCompanyStat[] = Array.from(companyAcc.values()).map((c) => {
    const sortedSal = [...c.salaries].sort((a, b) => a - b);
    return {
      company: c.display,
      totalJobs: c.totalJobs,
      appliedCount: c.appliedCount,
      interviewCount: c.interviewCount,
      offerCount: c.offerCount,
      ghostedOrToxicCount: c.ghostedOrToxicCount,
      medianSalaryUsd: computePercentile(sortedSal, 0.5)
    };
  });

  const mostActive = [...allCompanies]
    .filter((c) => c.totalJobs > 0)
    .sort((a, b) => b.totalJobs - a.totalJobs || (b.medianSalaryUsd ?? 0) - (a.medianSalaryUsd ?? 0))
    .slice(0, 5);

  const highestPaying = [...allCompanies]
    .filter((c) => c.medianSalaryUsd !== null)
    .sort((a, b) => (b.medianSalaryUsd ?? 0) - (a.medianSalaryUsd ?? 0) || b.totalJobs - a.totalJobs)
    .slice(0, 5);

  const bestConversion = [...allCompanies]
    .filter((c) => c.interviewCount > 0 || c.offerCount > 0 || c.appliedCount > 0)
    .sort(
      (a, b) =>
        b.offerCount - a.offerCount ||
        b.interviewCount - a.interviewCount ||
        b.appliedCount - a.appliedCount
    )
    .slice(0, 5);

  const mostIgnored = [...allCompanies]
    .filter((c) => c.ghostedOrToxicCount > 0)
    .sort((a, b) => b.ghostedOrToxicCount - a.ghostedOrToxicCount || b.appliedCount - a.appliedCount)
    .slice(0, 5);

  return {
    year,
    availableYears,
    totals: {
      discovered,
      reviewed,
      saved,
      applied,
      interviews,
      offers,
      rejected,
      preSkipped,
      archivedSkips,
      responseRatePct: pct(respondedCount, applied),
      ghostingRatePct: pct(ghostedCount, applied)
    },
    monthly,
    salary: {
      market: buildSalaryBand(marketSalaries),
      applied: buildSalaryBand(appliedSalaries),
      interviews: buildSalaryBand(interviewSalaries),
      topPayingStacks
    },
    stacks: {
      topDemanded,
      topGaps
    },
    companies: {
      mostActive,
      highestPaying,
      bestConversion,
      mostIgnored
    }
  };
}
