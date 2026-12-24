import type { SourceSlug } from './source.ts';

export type JobStatus =
  | 'new'
  | 'saved'
  | 'applied'
  | 'interview'
  | 'offer'
  | 'rejected'
  | 'hidden';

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
  appliedAt: Date | null;
  stageUpdatedAt: Date | null;
  createdAt: Date;
  relevance?: JobRelevance | null;
  duplicateSources?: DuplicateSourceLink[];
}

export interface FreshJobStamp {
  id: number;
  createdAt: number;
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
}
