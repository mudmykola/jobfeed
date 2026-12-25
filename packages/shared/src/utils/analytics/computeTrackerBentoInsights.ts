import { SOURCE_SLUGS } from '../../constants/sources.ts';
import {
  SKIP_REASON_LABELS,
  SKIP_REASONS,
  type AnalyticsPeriod,
  type DailyActivityPoint,
  type FunnelStageStat,
  type JobStatus,
  type MarketJobPoint,
  type RoleConversionStat,
  type SalaryComparisonStat,
  type SkipNudge,
  type SkipReason,
  type SkipReasonStat,
  type SourceQualityStat,
  type TrackerBentoInsights
} from '../../types/job.ts';
import type { CandidateProfile } from '../../types/profile.ts';
import type { SourceSlug } from '../../types/source.ts';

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

const GENERIC_TAGS = new Set([
  'remote',
  'віддалено',
  'frontend',
  'front-end',
  'backend',
  'fullstack',
  'full-stack',
  'javascript',
  'typescript',
  'html',
  'css',
  'git'
]);

function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return Math.round(sorted[mid]!);
  return Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

function getEffectiveTimestampMs(point: MarketJobPoint): number {
  if (point.status === 'hidden') {
    return point.skippedAtMs ?? point.stageUpdatedAtMs ?? point.createdAtMs;
  }
  if (point.status === 'applied' || point.status === 'interview' || point.status === 'offer' || point.status === 'rejected') {
    return point.stageUpdatedAtMs ?? point.appliedAtMs ?? point.createdAtMs;
  }
  if (point.status === 'saved') {
    return point.stageUpdatedAtMs ?? point.createdAtMs;
  }
  return point.createdAtMs;
}

function formatDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDayShort(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}.${m}`;
}

interface RoleBucketDef {
  id: string;
  label: string;
  match: (text: string) => boolean;
}

const ROLE_BUCKETS: readonly RoleBucketDef[] = [
  {
    id: 'shopify',
    label: 'Shopify / Liquid',
    match: (t) => /\b(shopify|liquid|hydrogen)\b/i.test(t)
  },
  {
    id: 'vue-nuxt',
    label: 'Vue / Nuxt',
    match: (t) => /\b(vue|nuxt|pinia)\b/i.test(t)
  },
  {
    id: 'react-next',
    label: 'React / Next.js',
    match: (t) => /\b(react|next\.?js|redux)\b/i.test(t)
  },
  {
    id: 'fullstack',
    label: 'Fullstack / Node',
    match: (t) => /\b(full[\s-]?stack|node\.?js|nest\.?js|express)\b/i.test(t)
  },
  {
    id: 'other',
    label: 'Інші ролі',
    match: () => true
  }
];

function classifyRoleBucket(point: MarketJobPoint): RoleBucketDef {
  const haystack = `${point.title ?? ''} ${point.skills.join(' ')}`;
  for (const bucket of ROLE_BUCKETS) {
    if (bucket.match(haystack)) return bucket;
  }
  return ROLE_BUCKETS[ROLE_BUCKETS.length - 1]!;
}

/**
 * Визначає повторювані патерни скіпів (теги або компанії),
 * щоб запропонувати користувачу додати шум у мінус-слова профілю.
 */
export function computeSkipNudges(
  points: readonly MarketJobPoint[],
  excludedKeywords: readonly string[] = [],
  nowMs = Date.now()
): SkipNudge[] {
  const excludedSet = new Set(excludedKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean));
  const cutoff14d = nowMs - 14 * DAY_MS;
  const cutoff30d = nowMs - 30 * DAY_MS;

  const stackTagCounts = new Map<string, { display: string; stackCount: number; totalCount: number }>();
  const companyCounts = new Map<string, { display: string; count: number }>();

  for (const p of points) {
    if (p.status !== 'hidden') continue;
    const ts = p.skippedAtMs ?? p.stageUpdatedAtMs ?? p.createdAtMs;

    if (ts >= cutoff14d) {
      const seenInJob = new Set<string>();
      for (const rawSkill of p.skills) {
        const clean = rawSkill.trim();
        const key = clean.toLowerCase();
        if (!clean || key.length < 2 || GENERIC_TAGS.has(key) || excludedSet.has(key)) continue;
        if (seenInJob.has(key)) continue;
        seenInJob.add(key);

        const entry = stackTagCounts.get(key) ?? { display: clean, stackCount: 0, totalCount: 0 };
        entry.totalCount += 1;
        if (p.skipReason === 'stack') entry.stackCount += 1;
        stackTagCounts.set(key, entry);
      }
    }

    if (ts >= cutoff30d && p.company.trim()) {
      const cleanCo = p.company.trim();
      const key = cleanCo.toLowerCase();
      if (!excludedSet.has(key)) {
        const entry = companyCounts.get(key) ?? { display: cleanCo, count: 0 };
        entry.count += 1;
        companyCounts.set(key, entry);
      }
    }
  }

  const nudges: SkipNudge[] = [];

  for (const entry of stackTagCounts.values()) {
    if (entry.stackCount >= 3 || entry.totalCount >= 4) {
      nudges.push({
        kind: 'tag',
        value: entry.display,
        count: entry.stackCount >= 3 ? entry.stackCount : entry.totalCount,
        reasonLabel: entry.stackCount >= 3 ? SKIP_REASON_LABELS.stack : 'часті скіпи'
      });
    }
  }

  for (const entry of companyCounts.values()) {
    if (entry.count >= 3) {
      nudges.push({
        kind: 'company',
        value: entry.display,
        count: entry.count,
        reasonLabel: 'повторні скіпи компанії'
      });
    }
  }

  return nudges.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)).slice(0, 3);
}

export function computeTrackerBentoInsights(
  allPoints: readonly MarketJobPoint[],
  options: {
    period: AnalyticsPeriod;
    profile?: CandidateProfile | null;
    nowMs?: number;
  }
): TrackerBentoInsights {
  const nowMs = options.nowMs ?? Date.now();
  const periodCutoffMs =
    options.period === '7d'
      ? nowMs - 7 * DAY_MS
      : options.period === '30d'
        ? nowMs - 30 * DAY_MS
        : 0;

  const filtered =
    periodCutoffMs > 0
      ? allPoints.filter((p) => {
          const effectiveTs = getEffectiveTimestampMs(p);
          return effectiveTs >= periodCutoffMs || p.createdAtMs >= periodCutoffMs;
        })
      : allPoints;

  let totalDiscovered = filtered.length;
  let totalReviewed = 0;
  let totalSkipped = 0;
  let totalSaved = 0;
  let totalApplied = 0;
  let totalInterviews = 0;
  let totalOffers = 0;
  let totalRejected = 0;

  const reasonMap = new Map<SkipReason | 'unspecified', number>();
  const skippedTagMap = new Map<string, { display: string; count: number }>();
  const skippedCompanyMap = new Map<string, { display: string; count: number }>();

  const appliedSalaries: number[] = [];
  const savedSalaries: number[] = [];
  const skippedSalaries: number[] = [];

  const sourceAcc = new Map<
    SourceSlug,
    {
      total: number;
      reviewed: number;
      relevantCount: number;
      skippedCount: number;
      saved: number;
      applied: number;
      interviews: number;
      offers: number;
      salaries: number[];
    }
  >();

  for (const slug of SOURCE_SLUGS) {
    sourceAcc.set(slug, {
      total: 0,
      reviewed: 0,
      relevantCount: 0,
      skippedCount: 0,
      saved: 0,
      applied: 0,
      interviews: 0,
      offers: 0,
      salaries: []
    });
  }

  const roleAcc = new Map<
    string,
    {
      label: string;
      total: number;
      skipped: number;
      applied: number;
      interviews: number;
      salaries: number[];
    }
  >();
  for (const def of ROLE_BUCKETS) {
    roleAcc.set(def.id, {
      label: def.label,
      total: 0,
      skipped: 0,
      applied: 0,
      interviews: 0,
      salaries: []
    });
  }

  const activityDays = options.period === '7d' ? 7 : 14;
  const activityMap = new Map<string, DailyActivityPoint>();
  for (let i = activityDays - 1; i >= 0; i -= 1) {
    const d = new Date(nowMs - i * DAY_MS);
    const key = formatDayKey(d);
    activityMap.set(key, {
      dateKey: key,
      label: formatDayShort(d),
      applied: 0,
      saved: 0,
      skipped: 0,
      total: 0
    });
  }

  for (const p of filtered) {
    const isReviewed = REVIEWED_STATUSES.has(p.status);
    const isSubmitted = SUBMITTED_STATUSES.has(p.status);
    const isRelevant = p.status === 'saved' || isSubmitted;
    const isInterview = p.status === 'interview' || p.status === 'offer';

    if (isReviewed) totalReviewed += 1;
    if (p.status === 'hidden') totalSkipped += 1;
    if (p.status === 'saved') totalSaved += 1;
    if (isSubmitted) totalApplied += 1;
    if (isInterview) totalInterviews += 1;
    if (p.status === 'offer') totalOffers += 1;
    if (p.status === 'rejected') totalRejected += 1;

    // Salary comparison
    if (p.salaryUsd !== null && p.salaryUsd > 0) {
      if (isSubmitted) appliedSalaries.push(p.salaryUsd);
      else if (p.status === 'saved') savedSalaries.push(p.salaryUsd);
      else if (p.status === 'hidden') skippedSalaries.push(p.salaryUsd);
    }

    // Source quality
    const src = sourceAcc.get(p.source) ?? {
      total: 0,
      reviewed: 0,
      relevantCount: 0,
      skippedCount: 0,
      saved: 0,
      applied: 0,
      interviews: 0,
      offers: 0,
      salaries: []
    };
    src.total += 1;
    if (isReviewed) src.reviewed += 1;
    if (isRelevant) src.relevantCount += 1;
    if (p.status === 'hidden') src.skippedCount += 1;
    if (p.status === 'saved') src.saved += 1;
    if (isSubmitted) src.applied += 1;
    if (isInterview) src.interviews += 1;
    if (p.status === 'offer') src.offers += 1;
    if (p.salaryUsd !== null && p.salaryUsd > 0 && p.status !== 'hidden') {
      src.salaries.push(p.salaryUsd);
    }
    sourceAcc.set(p.source, src);

    // Role bucket
    const bucket = classifyRoleBucket(p);
    const roleEntry = roleAcc.get(bucket.id)!;
    roleEntry.total += 1;
    if (p.status === 'hidden') roleEntry.skipped += 1;
    if (isSubmitted) roleEntry.applied += 1;
    if (isInterview) roleEntry.interviews += 1;
    if (p.salaryUsd !== null && p.salaryUsd > 0 && p.status !== 'hidden') {
      roleEntry.salaries.push(p.salaryUsd);
    }

    // Skip details
    if (p.status === 'hidden') {
      const rKey: SkipReason | 'unspecified' = p.skipReason ?? 'unspecified';
      reasonMap.set(rKey, (reasonMap.get(rKey) ?? 0) + 1);

      const seenTag = new Set<string>();
      for (const rawSkill of p.skills) {
        const clean = rawSkill.trim();
        const key = clean.toLowerCase();
        if (!clean || GENERIC_TAGS.has(key) || seenTag.has(key)) continue;
        seenTag.add(key);
        const cur = skippedTagMap.get(key) ?? { display: clean, count: 0 };
        cur.count += 1;
        skippedTagMap.set(key, cur);
      }

      if (p.company.trim()) {
        const cleanCo = p.company.trim();
        const key = cleanCo.toLowerCase();
        const cur = skippedCompanyMap.get(key) ?? { display: cleanCo, count: 0 };
        cur.count += 1;
        skippedCompanyMap.set(key, cur);
      }
    }

    // Daily activity bucket
    if (isReviewed) {
      const dayKey = formatDayKey(new Date(getEffectiveTimestampMs(p)));
      const dayPoint = activityMap.get(dayKey);
      if (dayPoint) {
        if (p.status === 'hidden') dayPoint.skipped += 1;
        else if (p.status === 'saved') dayPoint.saved += 1;
        else if (isSubmitted) dayPoint.applied += 1;
        dayPoint.total += 1;
      }
    }
  }

  const totalPositiveTrack = totalSaved + totalApplied;
  const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 100) : 0);

  const funnel: FunnelStageStat[] = [
    {
      id: 'discovered',
      label: 'Знайдено',
      count: totalDiscovered,
      shareOfDiscovered: totalDiscovered > 0 ? 100 : 0,
      conversionFromPrev: null
    },
    {
      id: 'reviewed',
      label: 'Опрацьовано',
      count: totalReviewed,
      shareOfDiscovered: pct(totalReviewed, totalDiscovered),
      conversionFromPrev: pct(totalReviewed, totalDiscovered)
    },
    {
      id: 'saved',
      label: 'Релевантні (в роботі)',
      count: totalPositiveTrack,
      shareOfDiscovered: pct(totalPositiveTrack, totalDiscovered),
      conversionFromPrev: pct(totalPositiveTrack, totalReviewed)
    },
    {
      id: 'applied',
      label: 'Подано',
      count: totalApplied,
      shareOfDiscovered: pct(totalApplied, totalDiscovered),
      conversionFromPrev: pct(totalApplied, totalPositiveTrack)
    },
    {
      id: 'interview',
      label: 'Співбесіда',
      count: totalInterviews,
      shareOfDiscovered: pct(totalInterviews, totalDiscovered),
      conversionFromPrev: pct(totalInterviews, totalApplied)
    },
    {
      id: 'offer',
      label: 'Оффер',
      count: totalOffers,
      shareOfDiscovered: pct(totalOffers, totalDiscovered),
      conversionFromPrev: pct(totalOffers, totalInterviews)
    }
  ];

  const skipReasons: SkipReasonStat[] = [
    ...SKIP_REASONS.map((reason) => ({
      reason,
      label: SKIP_REASON_LABELS[reason],
      count: reasonMap.get(reason) ?? 0,
      share: pct(reasonMap.get(reason) ?? 0, totalSkipped)
    })).filter((r) => r.count > 0),
    ...(reasonMap.get('unspecified')
      ? [
          {
            reason: 'unspecified' as const,
            label: 'Без причини',
            count: reasonMap.get('unspecified') ?? 0,
            share: pct(reasonMap.get('unspecified') ?? 0, totalSkipped)
          }
        ]
      : [])
  ].sort((a, b) => {
    if (a.reason === 'unspecified') return 1;
    if (b.reason === 'unspecified') return -1;
    return b.count - a.count;
  });

  const topExplicitReason = skipReasons.find((r) => r.reason !== 'unspecified') ?? skipReasons[0];

  const sourceQuality: SourceQualityStat[] = Array.from(sourceAcc.entries())
    .filter(([, s]) => s.total > 0)
    .map(([source, s]) => ({
      source,
      total: s.total,
      reviewed: s.reviewed,
      relevantCount: s.relevantCount,
      skippedCount: s.skippedCount,
      signalRate: pct(s.relevantCount, s.reviewed),
      noiseRate: pct(s.skippedCount, s.reviewed),
      saved: s.saved,
      applied: s.applied,
      interviews: s.interviews,
      offers: s.offers,
      medianSalaryUsd: computeMedian(s.salaries)
    }))
    .sort((a, b) => b.total - a.total);

  const roleConversion: RoleConversionStat[] = Array.from(roleAcc.entries())
    .filter(([, r]) => r.total > 0)
    .map(([id, r]) => ({
      id,
      label: r.label,
      total: r.total,
      skipped: r.skipped,
      applied: r.applied,
      interviews: r.interviews,
      interviewRate: pct(r.interviews, r.applied),
      medianSalaryUsd: computeMedian(r.salaries)
    }))
    .sort((a, b) => b.applied - a.applied || b.total - a.total);

  const salaryComparison: SalaryComparisonStat = {
    appliedMedianUsd: computeMedian(appliedSalaries),
    appliedSamples: appliedSalaries.length,
    savedMedianUsd: computeMedian(savedSalaries),
    savedSamples: savedSalaries.length,
    skippedMedianUsd: computeMedian(skippedSalaries),
    skippedSamples: skippedSalaries.length
  };

  const topSkippedTags = Array.from(skippedTagMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((e) => ({ tag: e.display, count: e.count }));

  const topSkippedCompanies = Array.from(skippedCompanyMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((e) => ({ company: e.display, count: e.count }));

  const nudges = computeSkipNudges(
    allPoints,
    options.profile?.stopWords ?? [],
    nowMs
  );

  return {
    period: options.period,
    totalDiscovered,
    totalReviewed,
    totalSkipped,
    totalSaved,
    totalApplied,
    totalInterviews,
    totalOffers,
    totalRejected,
    skipRate: pct(totalSkipped, totalReviewed),
    applyRate: pct(totalApplied, totalReviewed),
    interviewRate: pct(totalInterviews, totalApplied),
    topSkipReasonLabel: topExplicitReason?.label ?? null,
    topSkipReasonShare: topExplicitReason?.share ?? 0,
    funnel,
    skipReasons,
    sourceQuality,
    dailyActivity: Array.from(activityMap.values()),
    roleConversion,
    salaryComparison,
    topSkippedTags,
    topSkippedCompanies,
    nudges
  };
}
