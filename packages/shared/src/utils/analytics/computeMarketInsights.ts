import { SOURCE_SLUGS, TRACKER_STATUSES } from '../../constants/sources.ts';
import type {
  AnalyticsPeriod,
  AnalyticsSegment,
  AnalyticsWorkFormat,
  BlockerStat,
  CompanyActivityStat,
  DailyVolumePoint,
  ExperienceSalaryStat,
  JobStatus,
  MarketInsights,
  MarketJobPoint,
  SalaryBucketStat,
  SkillGapStat,
  SourceSalaryStat,
  StackMarketStat,
  StackPairStat,
  WorkFormatStat
} from '../../types/job.ts';
import type { CandidateProfile } from '../../types/profile.ts';
import type { SourceSlug } from '../../types/source.ts';
import { isProfileConfigured } from '../matching/scoreJobRelevance.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const TRACKER_STATUS_SET = new Set<JobStatus>(TRACKER_STATUSES);
const UK_WEEKDAYS = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] as const;

export interface MarketInsightsOptions {
  segment?: AnalyticsSegment;
  source?: SourceSlug | 'all';
  period?: AnalyticsPeriod;
  profile?: CandidateProfile | null;
  nowMs?: number;
}

export function detectWorkFormat(
  location: string | null | undefined,
  text?: string | null
): AnalyticsWorkFormat {
  const combined = `${location ?? ''} ${text ?? ''}`.toLowerCase();
  if (combined.includes('гібрид') || combined.includes('hybrid')) return 'hybrid';
  if (
    combined.includes('віддален') ||
    combined.includes('remote') ||
    combined.includes('дистанц') ||
    combined.includes('worldwide') ||
    combined.includes('з будь-якої точки')
  ) {
    return 'remote';
  }
  if (
    combined.includes('офіс') ||
    combined.includes('office') ||
    combined.includes('on-site') ||
    combined.includes('onsite')
  ) {
    return 'office';
  }
  return 'unknown';
}

export function computePercentile(sortedAsc: ReadonlyArray<number>, p: number): number | null {
  if (sortedAsc.length === 0) return null;
  if (sortedAsc.length === 1) return Math.round(sortedAsc[0]!);
  const clamped = Math.max(0, Math.min(1, p));
  const index = clamped * (sortedAsc.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return Math.round(sortedAsc[lower]!);
  const weight = index - lower;
  return Math.round(sortedAsc[lower]! * (1 - weight) + sortedAsc[upper]! * weight);
}

const SALARY_BUCKETS: ReadonlyArray<{
  id: string;
  label: string;
  min: number;
  max: number;
}> = [
  { id: 'under-1500', label: '< $1.5k', min: 0, max: 1500 },
  { id: '1500-2500', label: '$1.5–2.5k', min: 1500, max: 2500 },
  { id: '2500-3500', label: '$2.5–3.5k', min: 2500, max: 3500 },
  { id: '3500-5000', label: '$3.5–5k', min: 3500, max: 5000 },
  { id: '5000-plus', label: '$5k+', min: 5000, max: Number.POSITIVE_INFINITY }
];

const EXPERIENCE_BUCKETS: ReadonlyArray<{
  id: string;
  label: string;
  matches: (years: number) => boolean;
}> = [
  { id: '0-1', label: '0–1 р.', matches: (y) => y <= 1 },
  { id: '2-3', label: '2–3 р.', matches: (y) => y >= 2 && y <= 3 },
  { id: '4-5', label: '4–5 р.', matches: (y) => y >= 4 && y <= 5 },
  { id: '6+', label: '6+ р.', matches: (y) => y >= 6 }
];

const WORK_FORMAT_LABELS: Record<AnalyticsWorkFormat, string> = {
  remote: 'Віддалено',
  hybrid: 'Гібрид',
  office: 'Офіс',
  unknown: 'Не вказано'
};

function isMeaningfulCompany(name: string): boolean {
  const clean = name.trim().toLowerCase();
  if (clean.length < 2) return false;
  return (
    clean !== 'компанія не вказана' &&
    clean !== 'unknown' &&
    clean !== 'n/a' &&
    clean !== 'не вказано'
  );
}

export function computeMarketInsights(
  allPoints: ReadonlyArray<MarketJobPoint>,
  options: MarketInsightsOptions = {}
): MarketInsights {
  const segment = options.segment ?? 'all';
  const sourceFilter = options.source ?? 'all';
  const period = options.period ?? 'all';
  const profile = options.profile ?? null;
  const nowMs = options.nowMs ?? Date.now();
  const hasProfile = isProfileConfigured(profile);

  const periodCutoffMs =
    period === '7d' ? nowMs - 7 * DAY_MS : period === '30d' ? nowMs - 30 * DAY_MS : 0;

  const slice = allPoints.filter((point) => {
    if (sourceFilter !== 'all' && point.source !== sourceFilter) return false;
    if (periodCutoffMs > 0 && point.createdAtMs < periodCutoffMs) return false;

    if (segment === 'tracker') {
      return TRACKER_STATUS_SET.has(point.status);
    }
    if (segment === 'profile' && hasProfile) {
      return (point.relevanceScore ?? 0) >= 40;
    }
    return true;
  });

  const totalInSlice = slice.length;
  const ownedSkillsLower = new Set(
    hasProfile
      ? [...profile.coreSkills, ...profile.secondarySkills].map((s) => s.toLowerCase())
      : []
  );

  // 1. Salary quartiles & histogram buckets
  const allSalaries = slice
    .map((p) => p.salaryUsd)
    .filter((v): v is number => v !== null && v > 0)
    .sort((a, b) => a - b);

  const quartiles = {
    samples: allSalaries.length,
    disclosureRate: totalInSlice > 0 ? Math.round((allSalaries.length / totalInSlice) * 100) : 0,
    min: allSalaries[0] ?? null,
    p25: computePercentile(allSalaries, 0.25),
    median: computePercentile(allSalaries, 0.5),
    p75: computePercentile(allSalaries, 0.75),
    max: allSalaries[allSalaries.length - 1] ?? null
  };

  const salaryBuckets: SalaryBucketStat[] = SALARY_BUCKETS.map((bucket) => {
    const count = allSalaries.filter((v) => v >= bucket.min && v < bucket.max).length;
    return {
      id: bucket.id,
      label: bucket.label,
      count,
      percent: allSalaries.length > 0 ? Math.round((count / allSalaries.length) * 100) : 0
    };
  });

  // 2. Stack technology breakdown + per-stack salaries & co-occurring pairs
  const stackAcc = new Map<
    string,
    {
      skill: string;
      count: number;
      salaries: number[];
      remoteCount: number;
      bySource: Partial<Record<SourceSlug, number>>;
    }
  >();
  const pairCounts = new Map<string, { left: string; right: string; count: number }>();

  for (const point of slice) {
    const uniqueSkills = Array.from(new Set(point.skills)).sort((a, b) => a.localeCompare(b));

    for (const skill of uniqueSkills) {
      const entry = stackAcc.get(skill) ?? {
        skill,
        count: 0,
        salaries: [],
        remoteCount: 0,
        bySource: {}
      };
      entry.count += 1;
      if (point.salaryUsd !== null && point.salaryUsd > 0) {
        entry.salaries.push(point.salaryUsd);
      }
      if (point.workFormat === 'remote') {
        entry.remoteCount += 1;
      }
      entry.bySource[point.source] = (entry.bySource[point.source] ?? 0) + 1;
      stackAcc.set(skill, entry);
    }

    // Track co-occurring pairs (cap per job to avoid quadratic explosion on giant tag lists)
    const pairSkills = uniqueSkills.slice(0, 10);
    for (let i = 0; i < pairSkills.length; i++) {
      for (let j = i + 1; j < pairSkills.length; j++) {
        const left = pairSkills[i]!;
        const right = pairSkills[j]!;
        const key = `${left}::${right}`;
        const pair = pairCounts.get(key) ?? { left, right, count: 0 };
        pair.count += 1;
        pairCounts.set(key, pair);
      }
    }
  }

  const stacks: StackMarketStat[] = Array.from(stackAcc.values())
    .sort((a, b) => b.count - a.count || b.salaries.length - a.salaries.length)
    .slice(0, 14)
    .map((entry) => {
      const sortedSal = [...entry.salaries].sort((a, b) => a - b);
      return {
        skill: entry.skill,
        count: entry.count,
        percent: totalInSlice > 0 ? Math.round((entry.count / totalInSlice) * 100) : 0,
        medianSalaryUsd: computePercentile(sortedSal, 0.5),
        p25SalaryUsd: computePercentile(sortedSal, 0.25),
        p75SalaryUsd: computePercentile(sortedSal, 0.75),
        salarySamples: sortedSal.length,
        remotePercent: entry.count > 0 ? Math.round((entry.remoteCount / entry.count) * 100) : 0,
        bySource: entry.bySource,
        isProfileSkill: ownedSkillsLower.has(entry.skill.toLowerCase())
      };
    });

  const stackPairs: StackPairStat[] = Array.from(pairCounts.values())
    .filter((pair) => pair.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map((pair) => ({
      ...pair,
      percent: totalInSlice > 0 ? Math.round((pair.count / totalInSlice) * 100) : 0
    }));

  // 3. Source salary & remote breakdown
  const bySource: SourceSalaryStat[] = SOURCE_SLUGS.map((slug) => {
    const items = slice.filter((p) => p.source === slug);
    const sals = items
      .map((p) => p.salaryUsd)
      .filter((v): v is number => v !== null && v > 0)
      .sort((a, b) => a - b);
    const remoteCount = items.filter((p) => p.workFormat === 'remote').length;
    return {
      source: slug,
      total: items.length,
      salarySamples: sals.length,
      disclosureRate: items.length > 0 ? Math.round((sals.length / items.length) * 100) : 0,
      medianSalaryUsd: computePercentile(sals, 0.5),
      remotePercent: items.length > 0 ? Math.round((remoteCount / items.length) * 100) : 0
    };
  }).filter((row) => row.total > 0);

  // 4. Work format breakdown
  const formatCounts: Record<AnalyticsWorkFormat, number> = {
    remote: 0,
    hybrid: 0,
    office: 0,
    unknown: 0
  };
  for (const point of slice) {
    formatCounts[point.workFormat] += 1;
  }
  const workFormats: WorkFormatStat[] = (
    ['remote', 'hybrid', 'office', 'unknown'] as const
  )
    .map((format) => ({
      format,
      label: WORK_FORMAT_LABELS[format],
      count: formatCounts[format],
      percent: totalInSlice > 0 ? Math.round((formatCounts[format] / totalInSlice) * 100) : 0
    }))
    .filter((item) => item.count > 0);

  // 5. Experience vs salary
  const withExperience = slice.filter((p) => p.experienceYears !== null);
  const experience: ExperienceSalaryStat[] = EXPERIENCE_BUCKETS.map((bucket) => {
    const matching = withExperience.filter((p) => bucket.matches(p.experienceYears!));
    const sals = matching
      .map((p) => p.salaryUsd)
      .filter((v): v is number => v !== null && v > 0)
      .sort((a, b) => a - b);
    return {
      id: bucket.id,
      label: bucket.label,
      count: matching.length,
      percent:
        withExperience.length > 0 ? Math.round((matching.length / withExperience.length) * 100) : 0,
      medianSalaryUsd: computePercentile(sals, 0.5),
      salarySamples: sals.length
    };
  });

  // 6. 14-day daily volume timeline
  const nowDate = new Date(nowMs);
  const startOfTodayUtcMs = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate()
  );
  const dailyVolume: DailyVolumePoint[] = Array.from({ length: 14 }, (_, idx) => {
    const dayStartMs = startOfTodayUtcMs - (13 - idx) * DAY_MS;
    const d = new Date(dayStartMs);
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    return {
      dateKey: `${d.getUTCFullYear()}-${mm}-${dd}`,
      label: `${dd}.${mm}`,
      weekday: UK_WEEKDAYS[d.getUTCDay()] ?? '',
      count: 0
    };
  });

  for (const point of slice) {
    const dayDiff = Math.floor((startOfTodayUtcMs - point.createdAtMs) / DAY_MS);
    const bucketIdx = point.createdAtMs >= startOfTodayUtcMs ? 13 : 12 - dayDiff;
    if (bucketIdx >= 0 && bucketIdx < 14) {
      dailyVolume[bucketIdx]!.count += 1;
    }
  }

  // 7. Top hiring companies
  const companyMap = new Map<
    string,
    {
      company: string;
      count: number;
      sources: Set<SourceSlug>;
      salaries: number[];
      remoteCount: number;
    }
  >();

  for (const point of slice) {
    if (!isMeaningfulCompany(point.company)) continue;
    const key = point.company.trim().toLowerCase();
    const existing = companyMap.get(key) ?? {
      company: point.company.trim(),
      count: 0,
      sources: new Set<SourceSlug>(),
      salaries: [],
      remoteCount: 0
    };
    existing.count += 1;
    existing.sources.add(point.source);
    if (point.salaryUsd !== null && point.salaryUsd > 0) {
      existing.salaries.push(point.salaryUsd);
    }
    if (point.workFormat === 'remote') {
      existing.remoteCount += 1;
    }
    companyMap.set(key, existing);
  }

  const topCompanies: CompanyActivityStat[] = Array.from(companyMap.values())
    .sort((a, b) => b.count - a.count || b.salaries.length - a.salaries.length)
    .slice(0, 8)
    .map((entry) => ({
      company: entry.company,
      count: entry.count,
      sources: Array.from(entry.sources),
      medianSalaryUsd: computePercentile(
        [...entry.salaries].sort((a, b) => a - b),
        0.5
      ),
      remoteCount: entry.remoteCount
    }));

  // 8. Skill gaps & blockers inside the active slice
  const skillGaps: SkillGapStat[] = Array.from(stackAcc.values())
    .filter((entry) => !ownedSkillsLower.has(entry.skill.toLowerCase()))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((entry) => ({
      skill: entry.skill,
      count: entry.count,
      percent: totalInSlice > 0 ? Math.round((entry.count / totalInSlice) * 100) : 0
    }));

  const blockerMap = new Map<string, number>();
  for (const point of slice) {
    for (const warning of point.warnings) {
      const normalized = warning.startsWith('Стоп-слово:') ? 'Стоп-слова' : warning;
      blockerMap.set(normalized, (blockerMap.get(normalized) ?? 0) + 1);
    }
  }
  const blockers: BlockerStat[] = Array.from(blockerMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, count]) => ({
      label,
      count,
      percent: totalInSlice > 0 ? Math.round((count / totalInSlice) * 100) : 0
    }));

  return {
    totalInSlice,
    totalPool: allPoints.length,
    quartiles,
    salaryBuckets,
    stacks,
    stackPairs,
    bySource,
    workFormats,
    experience,
    dailyVolume,
    topCompanies,
    skillGaps,
    blockers
  };
}
