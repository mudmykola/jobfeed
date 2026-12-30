import { SOURCE_SLUGS } from '../../constants/sources.ts';
import {
  POST_APPLY_SKIP_REASONS,
  PRE_APPLY_SKIP_REASONS,
  SAVE_INTENTS,
  SAVE_INTENT_SHORT_LABELS,
  SKIP_REASON_LABELS,
  SKIP_REASON_SHORT_LABELS,
  SKIP_REASONS,
  type AnalyticsPeriod,
  type DailyActivityPoint,
  type FunnelStageStat,
  type JobStatus,
  type MarketJobPoint,
  type RoleConversionStat,
  type SalaryComparisonStat,
  type SaveIntent,
  type ShortlistInsights,
  type SkipNudge,
  type SkipReason,
  type SkipReasonStat,
  type SourceQualityStat,
  type TrackerBentoInsights
} from '../../types/job.ts';
import type { CandidateProfile } from '../../types/profile.ts';
import type { SourceSlug } from '../../types/source.ts';
import { GHOSTING_WAIT_DAYS } from '../freshness/appliedElapsed.ts';
import { SAVED_AGING_WARN_DAYS, SAVED_EXPIRING_DAYS } from '../freshness/savedAging.ts';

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

function computeMedianDecimal(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const raw =
    sorted.length % 2 === 1
      ? sorted[mid]!
      : (sorted[mid - 1]! + sorted[mid]!) / 2;
  return Math.round(raw * 10) / 10;
}

function getEffectiveTimestampMs(point: MarketJobPoint): number {
  if (point.status === 'hidden') {
    return point.skippedAtMs ?? point.stageUpdatedAtMs ?? point.createdAtMs;
  }
  if (
    point.status === 'applied' ||
    point.status === 'interview' ||
    point.status === 'offer' ||
    point.status === 'rejected'
  ) {
    return point.stageUpdatedAtMs ?? point.appliedAtMs ?? point.createdAtMs;
  }
  if (point.status === 'saved') {
    return point.savedAtMs ?? point.stageUpdatedAtMs ?? point.createdAtMs;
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

function buildReasonStats(
  map: Map<SkipReason | 'unspecified', number>,
  allowedReasons: readonly SkipReason[],
  total: number
): SkipReasonStat[] {
  const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 100) : 0);
  return [
    ...allowedReasons
      .map((reason) => ({
        reason,
        label: SKIP_REASON_SHORT_LABELS[reason],
        count: map.get(reason) ?? 0,
        share: pct(map.get(reason) ?? 0, total)
      }))
      .filter((r) => r.count > 0),
    ...(map.get('unspecified')
      ? [
          {
            reason: 'unspecified' as const,
            label: 'Без причини',
            count: map.get('unspecified') ?? 0,
            share: pct(map.get('unspecified') ?? 0, total)
          }
        ]
      : [])
  ].sort((a, b) => {
    if (a.reason === 'unspecified') return 1;
    if (b.reason === 'unspecified') return -1;
    return b.count - a.count;
  });
}

/**
 * Визначає повторювані патерни скіпів (теги або компанії) та токсичні компанії,
 * щоб запропонувати користувачу додати шум в ігнор-лист профілю.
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
  const companyCounts = new Map<
    string,
    { display: string; count: number; hasToxic: boolean; hasGamblingScam: boolean }
  >();

  for (const p of points) {
    if (p.status !== 'hidden' && p.status !== 'rejected') continue;
    const ts = p.skippedAtMs ?? p.stageUpdatedAtMs ?? p.createdAtMs;

    if (p.status === 'hidden' && ts >= cutoff14d) {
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
        const entry = companyCounts.get(key) ?? {
          display: cleanCo,
          count: 0,
          hasToxic: false,
          hasGamblingScam: false
        };
        entry.count += 1;
        if (p.skipReason === 'toxic') entry.hasToxic = true;
        if (p.skipReason === 'gambling_scam') entry.hasGamblingScam = true;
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
    if (entry.hasToxic || entry.hasGamblingScam || entry.count >= 3) {
      nudges.push({
        kind: 'company',
        value: entry.display,
        count: entry.count,
        reasonLabel: entry.hasToxic
          ? SKIP_REASON_LABELS.toxic
          : entry.hasGamblingScam
            ? SKIP_REASON_LABELS.gambling_scam
            : 'повторні скіпи компанії'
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

  const totalDiscovered = filtered.length;
  let totalReviewed = 0;
  let totalSkipped = 0;
  let totalSaved = 0;
  let totalApplied = 0;
  let totalInterviews = 0;
  let totalOffers = 0;
  let totalRejected = 0;
  let totalPreApplySkipped = 0;
  let totalPostApplyClosed = 0;
  let totalEverApplied = 0;
  let ghostingCount = 0;

  const allReasonMap = new Map<SkipReason | 'unspecified', number>();
  const preReasonMap = new Map<SkipReason | 'unspecified', number>();
  const postReasonMap = new Map<SkipReason | 'unspecified', number>();
  const skippedTagMap = new Map<string, { display: string; count: number }>();
  const skippedCompanyMap = new Map<string, { display: string; count: number }>();

  const appliedSalaries: number[] = [];
  const savedSalaries: number[] = [];
  const skippedSalaries: number[] = [];
  const responseDaysList: number[] = [];
  const activeWaitDaysList: number[] = [];
  const ghostCandidateIds: number[] = [];

  // Shortlist (saved) lifecycle tracking
  let everSavedCount = 0;
  let savedToAppliedCount = 0;
  let savedToSkippedCount = 0;
  let agingWarningCount = 0;
  let expiringCount = 0;
  const expiringJobIds: number[] = [];
  const agingJobIds: number[] = [];
  const timeToApplyHoursList: number[] = [];
  const intentCounts = new Map<SaveIntent | 'none', number>();

  const sourceAcc = new Map<
    SourceSlug,
    {
      total: number;
      reviewed: number;
      relevantCount: number;
      skippedCount: number;
      saved: number;
      applied: number;
      everApplied: number;
      ghosted: number;
      interviews: number;
      offers: number;
      shieldedCount: number;
      salaries: number[];
      responseDays: number[];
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
      everApplied: 0,
      ghosted: 0,
      interviews: 0,
      offers: 0,
      shieldedCount: 0,
      salaries: [],
      responseDays: []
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
    const isNativeSubmitted = SUBMITTED_STATUSES.has(p.status);
    const isInterview = p.status === 'interview' || p.status === 'offer';
    const hadApplied =
      Boolean(p.appliedAtMs) ||
      isNativeSubmitted ||
      (p.skipReason ? POST_APPLY_REASON_SET.has(p.skipReason) : false);
    const isClosedPostApply =
      hadApplied && (p.status === 'hidden' || p.status === 'rejected');
    const isPreApplySkip = !hadApplied && p.status === 'hidden';
    const isSubmitted = isNativeSubmitted || isClosedPostApply;
    const isRelevant = p.status === 'saved' || isSubmitted;

    if (isReviewed) totalReviewed += 1;
    if (isPreApplySkip) totalSkipped += 1;
    if (p.status === 'saved') totalSaved += 1;
    if (isSubmitted) totalApplied += 1;
    if (isInterview) totalInterviews += 1;
    if (p.status === 'offer') totalOffers += 1;
    if (isClosedPostApply) totalRejected += 1;
    if (hadApplied) totalEverApplied += 1;

    // Shortlist (saved) lifecycle metrics
    const wasEverSaved = p.status === 'saved' || Boolean(p.savedAtMs);
    if (wasEverSaved) {
      everSavedCount += 1;
      const savedTs = p.savedAtMs ?? (p.status === 'saved' ? (p.stageUpdatedAtMs ?? p.createdAtMs) : null);

      if (p.status === 'saved') {
        const intentKey: SaveIntent | 'none' = p.saveIntent ?? 'none';
        intentCounts.set(intentKey, (intentCounts.get(intentKey) ?? 0) + 1);
        if (savedTs) {
          const savedDays = Math.max(0, (nowMs - savedTs) / DAY_MS);
          if (savedDays >= SAVED_EXPIRING_DAYS) {
            expiringCount += 1;
            expiringJobIds.push(p.id);
            agingJobIds.push(p.id);
          } else if (savedDays >= SAVED_AGING_WARN_DAYS) {
            agingWarningCount += 1;
            agingJobIds.push(p.id);
          }
        }
      } else if (hadApplied) {
        savedToAppliedCount += 1;
        const appliedForLag = p.appliedAtMs ?? p.stageUpdatedAtMs;
        if (savedTs && appliedForLag && appliedForLag >= savedTs) {
          const lagHours = (appliedForLag - savedTs) / (60 * 60 * 1000);
          timeToApplyHoursList.push(lagHours);
        }
      } else if (p.status === 'hidden') {
        savedToSkippedCount += 1;
      }
    }

    // Response speed & active wait tracking
    const appliedTs = p.appliedAtMs ?? (isSubmitted ? (p.stageUpdatedAtMs ?? p.createdAtMs) : null);
    let isGhosted = p.skipReason === 'ghosting';

    if (p.status === 'applied' && appliedTs) {
      const waitDays = Math.max(0, (nowMs - appliedTs) / DAY_MS);
      activeWaitDaysList.push(waitDays);
      if (waitDays >= GHOSTING_WAIT_DAYS) {
        isGhosted = true;
        ghostCandidateIds.push(p.id);
      }
    }

    if (isGhosted) {
      ghostingCount += 1;
    }

    let responseDays: number | null = null;
    if (appliedTs && p.firstResponseAtMs && p.firstResponseAtMs >= appliedTs) {
      responseDays = (p.firstResponseAtMs - appliedTs) / DAY_MS;
      responseDaysList.push(responseDays);
    }

    // Salary comparison
    if (p.salaryUsd !== null && p.salaryUsd > 0) {
      if (isSubmitted) appliedSalaries.push(p.salaryUsd);
      else if (p.status === 'saved') savedSalaries.push(p.salaryUsd);
      else if (isPreApplySkip) skippedSalaries.push(p.salaryUsd);
    }

    // Source quality
    const src = sourceAcc.get(p.source) ?? {
      total: 0,
      reviewed: 0,
      relevantCount: 0,
      skippedCount: 0,
      saved: 0,
      applied: 0,
      everApplied: 0,
      ghosted: 0,
      interviews: 0,
      offers: 0,
      shieldedCount: 0,
      salaries: [],
      responseDays: []
    };
    src.total += 1;
    if (isReviewed) src.reviewed += 1;
    if (isRelevant) src.relevantCount += 1;
    if (isPreApplySkip) src.skippedCount += 1;
    if (p.status === 'saved') src.saved += 1;
    if (isSubmitted) src.applied += 1;
    if (hadApplied) src.everApplied += 1;
    if (isGhosted) src.ghosted += 1;
    if (isInterview) src.interviews += 1;
    if (p.status === 'offer') src.offers += 1;
    if ((p.redFlagKinds?.length ?? 0) > 0) src.shieldedCount += 1;
    if (p.salaryUsd !== null && p.salaryUsd > 0 && p.status !== 'hidden') {
      src.salaries.push(p.salaryUsd);
    }
    if (responseDays !== null) {
      src.responseDays.push(responseDays);
    }
    sourceAcc.set(p.source, src);

    // Role bucket
    const bucket = classifyRoleBucket(p);
    const roleEntry = roleAcc.get(bucket.id)!;
    roleEntry.total += 1;
    if (isPreApplySkip) roleEntry.skipped += 1;
    if (isSubmitted) roleEntry.applied += 1;
    if (isInterview) roleEntry.interviews += 1;
    if (p.salaryUsd !== null && p.salaryUsd > 0 && !isPreApplySkip) {
      roleEntry.salaries.push(p.salaryUsd);
    }

    // Skip & Post-apply outcome reasons
    if (isPreApplySkip) {
      const rKey: SkipReason | 'unspecified' = p.skipReason ?? 'unspecified';
      allReasonMap.set(rKey, (allReasonMap.get(rKey) ?? 0) + 1);
    }

    if (isPreApplySkip) {
      totalPreApplySkipped += 1;
      const rKey: SkipReason | 'unspecified' = p.skipReason ?? 'unspecified';
      preReasonMap.set(rKey, (preReasonMap.get(rKey) ?? 0) + 1);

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
    }

    if (isClosedPostApply) {
      totalPostApplyClosed += 1;
      const rKey: SkipReason | 'unspecified' = p.skipReason ?? 'unspecified';
      postReasonMap.set(rKey, (postReasonMap.get(rKey) ?? 0) + 1);
    }

    if (p.status === 'hidden' || p.skipReason === 'toxic') {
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

  const skipReasons = buildReasonStats(allReasonMap, SKIP_REASONS, totalSkipped);
  const preApplyReasons = buildReasonStats(preReasonMap, PRE_APPLY_SKIP_REASONS, totalPreApplySkipped);
  const postApplyReasons = buildReasonStats(postReasonMap, POST_APPLY_SKIP_REASONS, totalPostApplyClosed);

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
      ghostingRate: pct(s.ghosted, s.everApplied),
      medianResponseDays: computeMedianDecimal(s.responseDays),
      shieldedCount: s.shieldedCount,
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

  const nudges = computeSkipNudges(allPoints, options.profile?.stopWords ?? [], nowMs);

  const avgActiveWaitDays =
    activeWaitDaysList.length > 0
      ? Math.round(
          (activeWaitDaysList.reduce((acc, v) => acc + v, 0) / activeWaitDaysList.length) * 10
        ) / 10
      : null;

  const shortlist: ShortlistInsights = {
    currentSavedCount: totalSaved,
    everSavedCount,
    savedToAppliedCount,
    savedToSkippedCount,
    savedToAppliedRate: pct(savedToAppliedCount, everSavedCount),
    savedToSkippedRate: pct(savedToSkippedCount, everSavedCount),
    medianTimeToApplyHours: computeMedianDecimal(timeToApplyHoursList),
    timeToApplySamples: timeToApplyHoursList.length,
    agingWarningCount,
    expiringCount,
    expiringJobIds,
    agingJobIds,
    byIntent: [
      ...SAVE_INTENTS.map((intent) => ({
        intent,
        label: SAVE_INTENT_SHORT_LABELS[intent],
        count: intentCounts.get(intent) ?? 0
      })).filter((item) => item.count > 0),
      ...(intentCounts.get('none')
        ? [
            {
              intent: 'none' as const,
              label: 'Без тегу',
              count: intentCounts.get('none') ?? 0
            }
          ]
        : [])
    ]
  };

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
    ghostingCount,
    ghostingRate: pct(ghostingCount, totalEverApplied),
    medianResponseDays: computeMedianDecimal(responseDaysList),
    responseSamples: responseDaysList.length,
    avgActiveWaitDays,
    activeWaitingCount: activeWaitDaysList.length,
    ghostCandidateIds,
    funnel,
    skipReasons,
    preApplyReasons,
    postApplyReasons,
    totalPreApplySkipped,
    totalPostApplyClosed,
    sourceQuality,
    dailyActivity: Array.from(activityMap.values()),
    roleConversion,
    salaryComparison,
    topSkippedTags,
    topSkippedCompanies,
    nudges,
    shortlist
  };
}
