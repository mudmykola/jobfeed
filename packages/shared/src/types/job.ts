import type { KnownLanguageCode, ShieldKey } from './profile.ts';
import type { SourceSlug } from './source.ts';

export type JobStatus =
  | 'new'
  | 'saved'
  | 'applied'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'hidden';

export type PreApplySkipReason =
  | 'stack'
  | 'salary'
  | 'format'
  | 'level'
  | 'language'
  | 'gambling_scam'
  | 'company';
export type PostApplySkipReason = 'ghosting' | 'toxic' | 'bad_terms' | 'rejected_hr' | 'closed';
export type SkipReason = PreApplySkipReason | PostApplySkipReason;

export const PRE_APPLY_SKIP_REASONS: readonly PreApplySkipReason[] = [
  'stack',
  'salary',
  'format',
  'level',
  'language',
  'gambling_scam',
  'company'
] as const;

export const POST_APPLY_SKIP_REASONS: readonly PostApplySkipReason[] = [
  'ghosting',
  'toxic',
  'bad_terms',
  'rejected_hr',
  'closed'
] as const;

export const SKIP_REASONS: readonly SkipReason[] = [
  ...PRE_APPLY_SKIP_REASONS,
  ...POST_APPLY_SKIP_REASONS
] as const;

export const SKIP_REASON_LABELS: Record<SkipReason, string> = {
  stack: 'Не мій стек',
  salary: 'Мала ЗП',
  format: 'Не той формат',
  level: 'Не той рівень (Lead / Junior)',
  language: 'Мова не підходить (EN/DE…)',
  gambling_scam: 'Гемблінг / Скам / Сіра ніша',
  company: 'Компанія / дубль',
  ghosting: 'Ігнор / довго без відповіді',
  toxic: 'Токсична компанія',
  bad_terms: 'Погані умови / ЗП',
  rejected_hr: 'Відмова після етапу',
  closed: 'Позицію закрили'
};

export const SKIP_REASON_SHORT_LABELS: Record<SkipReason, string> = {
  stack: 'Не мій стек',
  salary: 'Мала ЗП',
  format: 'Не той формат',
  level: 'Рівень / Лід',
  language: 'Мова (EN/DE…)',
  gambling_scam: 'Гемблінг / Скам',
  company: 'Компанія / дубль',
  ghosting: 'Ігнор / тиша',
  toxic: 'Токсична компанія',
  bad_terms: 'Погані умови',
  rejected_hr: 'Відмова',
  closed: 'Закрили позицію'
};

export type SaveIntent = 'top' | 'tailor_cv' | 'research' | 'later';

export const SAVE_INTENTS: readonly SaveIntent[] = [
  'top',
  'tailor_cv',
  'research',
  'later'
] as const;

export const SAVE_INTENT_LABELS: Record<SaveIntent, string> = {
  top: 'Топ-пріоритет',
  tailor_cv: 'Підлаштувати CV',
  research: 'Перевірити компанію',
  later: 'На вечір'
};

export const SAVE_INTENT_SHORT_LABELS: Record<SaveIntent, string> = {
  top: 'Топ',
  tailor_cv: 'Під CV',
  research: 'Компанія',
  later: 'На вечір'
};

export const SAVE_INTENT_PRIORITY: Record<SaveIntent, number> = {
  top: 4,
  tailor_cv: 3,
  research: 2,
  later: 1
};

export type JobRedFlagKind =
  | 'gambling'
  | 'scam'
  | 'lead'
  | 'junior'
  | 'language_en'
  | 'language_other';

export interface JobRedFlag {
  kind: JobRedFlagKind;
  shield: ShieldKey;
  label: string;
  detail: string;
  severity: 'danger' | 'warning';
}

export interface ShieldFilterSummary {
  totalHidden: number;
  byShield: Record<ShieldKey, number>;
}

export interface PrecomputedRedFlagMeta {
  domainFlag: 'gambling' | 'scam' | null;
  seniorityFlag: 'lead' | 'junior' | null;
  requiredEnglishRank: 2 | 3 | 4 | null;
  foreignLanguages: KnownLanguageCode[];
}

export type TrackerStatus = 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';

export const INTERVIEW_STAGES = ['hr', 'tech', 'task', 'final', 'custom'] as const;
export type InterviewStage = (typeof INTERVIEW_STAGES)[number];

export type ActiveTrackerStatus = 'saved' | 'applied' | 'interview' | 'offer';

export type Currency = 'USD' | 'UAH' | 'EUR';

export type WorkFormat = 'all' | 'remote' | 'hybrid' | 'office';

export type JobSort = 'relevance' | 'newest' | 'salary';

export type TagMatchMode = 'any' | 'all';

export type RelevanceTier = 'high' | 'medium' | 'low';

export interface JobRelevance {
  score: number;
  tier: RelevanceTier;
  matchedSkills: string[];
  warnings: string[];
}

export interface DuplicateSourceLink {
  source: SourceSlug;
  url: string;
  jobId: number;
}

export interface SalaryRange {
  min: number | null;
  max: number | null;
  currency: Currency;
}

export interface NormalizedJob {
  source: SourceSlug;
  externalId: string;
  title: string;
  company: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: Currency | null;
  location: string | null;
  experienceYears: number | null;
  tags: string[];
  descriptionSnippet: string;
  fullDescription: string | null;
  url: string;
  publishedAt: Date;
}

export interface JobRecord extends NormalizedJob {
  id: number;
  status: JobStatus;
  notes: string | null;
  contact: string | null;
  skipReason?: SkipReason | null;
  skippedAt?: Date | null;
  savedAt?: Date | null;
  saveIntent?: SaveIntent | null;
  appliedAt: Date | null;
  firstResponseAt?: Date | null;
  followUpAt?: Date | null;
  interviewStage?: InterviewStage | null;
  stageUpdatedAt: Date | null;
  lastSeenAt?: Date | null;
  createdAt: Date;
  extractedSkills?: string[] | null;
  workFormat?: AnalyticsWorkFormat | null;
  redFlagMeta?: PrecomputedRedFlagMeta | null;
  relevance?: JobRelevance | null;
  redFlags?: JobRedFlag[];
  shieldHiddenBy?: ShieldKey | null;
  duplicateSources?: DuplicateSourceLink[];
}

export type FreshnessLevel = 'none' | 'new' | 'just-in';

export interface FreshJobStamp {
  id: number;
  createdAt: number;
  source: SourceSlug;
}

export interface JobsFilterParams {
  q?: string;
  sources?: SourceSlug[];
  tags?: string[];
  tagMode?: TagMatchMode;
  experienceMax?: number | null;
  workFormat?: WorkFormat;
  salaryMin?: number | null;
  status?: JobStatus | 'all';
  sort?: JobSort;
  minScore?: number | null;
  since?: number | null;
  day?: string | null;
  showShielded?: boolean;
  page?: number;
  pageSize?: number;
}

export interface TrackerFunnelBreakdown {
  saved: number;
  applied: number;
  interview: number;
  offer: number;
}

export interface CalendarDayStat {
  jobs: number;
  applied: number;
}

export interface JobsStats {
  total: number;
  addedLast24h: number;
  savedCount: number;
  trackerBreakdown: TrackerFunnelBreakdown;
  bySource: Record<SourceSlug, number>;
  byTag: Record<string, number>;
  dailyTrend: number[];
  calendarByDay?: Record<string, CalendarDayStat>;
  medianSalaryUsd: number | null;
  salarySampleCount: number;
  dbLatencyMs: number;
  lastRunAt: Date | null;
  lastRunStatus: 'success' | 'partial' | 'error' | null;
}

export interface SourceConversionStat {
  source: SourceSlug;
  total: number;
  applied: number;
  interviews: number;
  offers: number;
}

export interface SkillGapStat {
  skill: string;
  count: number;
  percent: number;
}

export interface BlockerStat {
  label: string;
  count: number;
  percent: number;
}

export interface MarketPulseAnalytics {
  totalPool: number;
  matchedPool: number;
  hasProfile: boolean;
  salarySamples: number;
  minSalaryUsd: number | null;
  medianSalaryUsd: number | null;
  maxSalaryUsd: number | null;
  skillGaps: SkillGapStat[];
  blockers: BlockerStat[];
}

export type AnalyticsSegment = 'all' | 'profile' | 'tracker';
export type AnalyticsPeriod = '7d' | '30d' | 'all';
export type AnalyticsWorkFormat = 'remote' | 'hybrid' | 'office' | 'unknown';

export interface MarketJobPoint {
  id: number;
  source: SourceSlug;
  title?: string;
  company: string;
  status: JobStatus;
  skipReason?: SkipReason | null;
  skippedAtMs?: number | null;
  savedAtMs?: number | null;
  saveIntent?: SaveIntent | null;
  appliedAtMs?: number | null;
  firstResponseAtMs?: number | null;
  stageUpdatedAtMs?: number | null;
  skills: string[];
  salaryUsd: number | null;
  workFormat: AnalyticsWorkFormat;
  experienceYears: number | null;
  relevanceScore: number | null;
  warnings: string[];
  redFlagKinds?: JobRedFlagKind[];
  createdAtMs: number;
}

export interface FunnelStageStat {
  id: 'discovered' | 'reviewed' | 'skipped' | 'saved' | 'applied' | 'interview' | 'offer';
  label: string;
  count: number;
  shareOfDiscovered: number;
  conversionFromPrev: number | null;
}

export interface SkipReasonStat {
  reason: SkipReason | 'unspecified';
  label: string;
  count: number;
  share: number;
}

export interface SourceQualityStat {
  source: SourceSlug;
  total: number;
  reviewed: number;
  relevantCount: number;
  skippedCount: number;
  signalRate: number;
  noiseRate: number;
  saved: number;
  applied: number;
  interviews: number;
  offers: number;
  ghostingRate: number;
  medianResponseDays: number | null;
  shieldedCount?: number;
  medianSalaryUsd: number | null;
}

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  applied: number;
  saved: number;
  skipped: number;
  total: number;
}

export interface RoleConversionStat {
  id: string;
  label: string;
  total: number;
  skipped: number;
  applied: number;
  interviews: number;
  interviewRate: number;
  medianSalaryUsd: number | null;
}

export interface SalaryComparisonStat {
  appliedMedianUsd: number | null;
  appliedSamples: number;
  savedMedianUsd: number | null;
  savedSamples: number;
  skippedMedianUsd: number | null;
  skippedSamples: number;
}

export interface SkipNudge {
  kind: 'tag' | 'company';
  value: string;
  count: number;
  reasonLabel: string;
}

export interface ShortlistIntentStat {
  intent: SaveIntent | 'none';
  label: string;
  count: number;
}

export interface ShortlistInsights {
  currentSavedCount: number;
  everSavedCount: number;
  savedToAppliedCount: number;
  savedToSkippedCount: number;
  savedToAppliedRate: number;
  savedToSkippedRate: number;
  medianTimeToApplyHours: number | null;
  timeToApplySamples: number;
  agingWarningCount: number;
  expiringCount: number;
  expiringJobIds: number[];
  agingJobIds: number[];
  byIntent: ShortlistIntentStat[];
}

export interface TrackerBentoInsights {
  period: AnalyticsPeriod;
  totalDiscovered: number;
  totalReviewed: number;
  totalSkipped: number;
  totalSaved: number;
  totalApplied: number;
  totalInterviews: number;
  totalOffers: number;
  totalRejected: number;
  skipRate: number;
  applyRate: number;
  interviewRate: number;
  topSkipReasonLabel: string | null;
  topSkipReasonShare: number;
  ghostingCount: number;
  ghostingRate: number;
  medianResponseDays: number | null;
  responseSamples: number;
  avgActiveWaitDays: number | null;
  activeWaitingCount: number;
  ghostCandidateIds: number[];
  funnel: FunnelStageStat[];
  skipReasons: SkipReasonStat[];
  preApplyReasons: SkipReasonStat[];
  postApplyReasons: SkipReasonStat[];
  totalPreApplySkipped: number;
  totalPostApplyClosed: number;
  sourceQuality: SourceQualityStat[];
  dailyActivity: DailyActivityPoint[];
  roleConversion: RoleConversionStat[];
  salaryComparison: SalaryComparisonStat;
  topSkippedTags: Array<{ tag: string; count: number }>;
  topSkippedCompanies: Array<{ company: string; count: number }>;
  nudges: SkipNudge[];
  shortlist: ShortlistInsights;
}

export interface StackMarketStat {
  skill: string;
  count: number;
  percent: number;
  medianSalaryUsd: number | null;
  p25SalaryUsd: number | null;
  p75SalaryUsd: number | null;
  salarySamples: number;
  remotePercent: number;
  bySource: Partial<Record<SourceSlug, number>>;
  isProfileSkill: boolean;
}

export interface StackPairStat {
  left: string;
  right: string;
  count: number;
  percent: number;
}

export interface SalaryQuartiles {
  samples: number;
  disclosureRate: number;
  min: number | null;
  p25: number | null;
  median: number | null;
  p75: number | null;
  max: number | null;
}

export interface SalaryBucketStat {
  id: string;
  label: string;
  count: number;
  percent: number;
}

export interface SourceSalaryStat {
  source: SourceSlug;
  total: number;
  salarySamples: number;
  disclosureRate: number;
  medianSalaryUsd: number | null;
  remotePercent: number;
}

export interface WorkFormatStat {
  format: AnalyticsWorkFormat;
  label: string;
  count: number;
  percent: number;
}

export interface ExperienceSalaryStat {
  id: string;
  label: string;
  count: number;
  percent: number;
  medianSalaryUsd: number | null;
  salarySamples: number;
}

export interface DailyVolumePoint {
  dateKey: string;
  label: string;
  weekday: string;
  count: number;
}

export interface CompanyActivityStat {
  company: string;
  count: number;
  sources: SourceSlug[];
  medianSalaryUsd: number | null;
  remoteCount: number;
}

export interface MarketInsights {
  totalInSlice: number;
  totalPool: number;
  quartiles: SalaryQuartiles;
  salaryBuckets: SalaryBucketStat[];
  stacks: StackMarketStat[];
  stackPairs: StackPairStat[];
  bySource: SourceSalaryStat[];
  workFormats: WorkFormatStat[];
  experience: ExperienceSalaryStat[];
  dailyVolume: DailyVolumePoint[];
  topCompanies: CompanyActivityStat[];
  skillGaps: SkillGapStat[];
  blockers: BlockerStat[];
}

export interface TrackerAnalytics {
  counts: Record<TrackerStatus, number>;
  totalInTracker: number;
  totalSubmitted: number;
  responseRate: number;
  interviewRate: number;
  staleCount: number;
  staleJobIds: number[];
  weeklyApplied: number;
  weeklyGoal: number;
  bySource: SourceConversionStat[];
  marketPulse: MarketPulseAnalytics;
  marketPoints: MarketJobPoint[];
}

export type AnnualSummaryYear = 'all' | number;

export interface AnnualSalaryBand {
  p25: number | null;
  median: number | null;
  p75: number | null;
  count: number;
}

export interface MonthlySummaryPoint {
  monthKey: string;
  label: string;
  discovered: number;
  applied: number;
  interviews: number;
  skipped: number;
  medianSalaryUsd: number | null;
}

export interface AnnualStackStat {
  skill: string;
  marketCount: number;
  appliedCount: number;
  interviewCount: number;
  interviewRatePct: number;
  medianSalaryUsd: number | null;
  isUserCore: boolean;
}

export interface AnnualCompanyStat {
  company: string;
  totalJobs: number;
  appliedCount: number;
  interviewCount: number;
  offerCount: number;
  ghostedOrToxicCount: number;
  medianSalaryUsd: number | null;
}

export interface AnnualSummaryRollupPoint {
  periodMonth: string;
  metricKey: string;
  count: number;
}

export interface AnnualSummaryPayload {
  year: AnnualSummaryYear;
  availableYears: number[];
  totals: {
    discovered: number;
    reviewed: number;
    saved: number;
    applied: number;
    interviews: number;
    offers: number;
    rejected: number;
    preSkipped: number;
    archivedSkips: number;
    responseRatePct: number;
    ghostingRatePct: number;
  };
  monthly: MonthlySummaryPoint[];
  salary: {
    market: AnnualSalaryBand;
    applied: AnnualSalaryBand;
    interviews: AnnualSalaryBand;
    topPayingStacks: Array<{ skill: string; medianUsd: number; count: number }>;
  };
  stacks: {
    topDemanded: AnnualStackStat[];
    topGaps: Array<{ skill: string; marketCount: number; medianSalaryUsd: number | null }>;
  };
  companies: {
    mostActive: AnnualCompanyStat[];
    highestPaying: AnnualCompanyStat[];
    bestConversion: AnnualCompanyStat[];
    mostIgnored: AnnualCompanyStat[];
  };
}
