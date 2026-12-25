import type { SourceSlug } from './source.ts';

export type JobStatus =
  | 'new'
  | 'saved'
  | 'applied'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'hidden';

export type SkipReason = 'stack' | 'salary' | 'format' | 'company';

export const SKIP_REASONS: readonly SkipReason[] = [
  'stack',
  'salary',
  'format',
  'company'
] as const;

export const SKIP_REASON_LABELS: Record<SkipReason, string> = {
  stack: 'Не мій стек',
  salary: 'Мала ЗП',
  format: 'Не той формат',
  company: 'Компанія / дубль'
};

export type TrackerStatus = 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';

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
  appliedAt: Date | null;
  stageUpdatedAt: Date | null;
  createdAt: Date;
  relevance?: JobRelevance | null;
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
  page?: number;
  pageSize?: number;
}

export interface TrackerFunnelBreakdown {
  saved: number;
  applied: number;
  interview: number;
  offer: number;
}

export interface JobsStats {
  total: number;
  addedLast24h: number;
  savedCount: number;
  trackerBreakdown: TrackerFunnelBreakdown;
  bySource: Record<SourceSlug, number>;
  byTag: Record<string, number>;
  dailyTrend: number[];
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
  appliedAtMs?: number | null;
  stageUpdatedAtMs?: number | null;
  skills: string[];
  salaryUsd: number | null;
  workFormat: AnalyticsWorkFormat;
  experienceYears: number | null;
  relevanceScore: number | null;
  warnings: string[];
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
  funnel: FunnelStageStat[];
  skipReasons: SkipReasonStat[];
  sourceQuality: SourceQualityStat[];
  dailyActivity: DailyActivityPoint[];
  roleConversion: RoleConversionStat[];
  salaryComparison: SalaryComparisonStat;
  topSkippedTags: Array<{ tag: string; count: number }>;
  topSkippedCompanies: Array<{ company: string; count: number }>;
  nudges: SkipNudge[];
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
