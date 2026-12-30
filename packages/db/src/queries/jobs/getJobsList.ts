import type {
  CandidateProfile,
  Currency,
  DuplicateSourceLink,
  FreshJobStamp,
  JobRecord,
  JobSort,
  JobsFilterParams,
  JobsStats,
  JobStatus,
  ShieldFilterSummary,
  SourceSlug
} from '@jobfeed/shared';
import {
  compareShortlistPriority,
  detectActiveJobRedFlags,
  findMatchingStopWord,
  getBlockingShield,
  isProfileConfigured,
  resolveProfileShields,
  scoreJobRelevance,
  SOURCE_SLUGS,
  TRACKER_STATUSES
} from '@jobfeed/shared';
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lt,
  lte,
  ne,
  or,
  sql,
  type SQL
} from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { jobs, type JobRow } from '../../schema/jobs.ts';
import { scrapeRuns } from '../../schema/scrapeRuns.ts';
import { userJobStates, type UserJobStateRow } from '../../schema/userJobStates.ts';

function overlayWorkspaceState(
  row: Omit<JobRow, 'lastSeenAt'> & { lastSeenAt?: Date | null },
  state: UserJobStateRow | null | undefined
): JobRecord {
  return {
    ...row,
    tags: Array.isArray(row.tags) ? row.tags : [],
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
  };
}

export interface JobsListResult {
  items: JobRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  freshStamps: FreshJobStamp[];
  shieldSummary: ShieldFilterSummary;
}

const DEFAULT_PAGE_SIZE = 12;
export const STALE_FEED_DAYS = 7;
const INGEST_WAVE_BUCKET_MS = 15 * 60 * 1000;

export const PROCESSED_STATUSES: ReadonlySet<JobStatus> = new Set<JobStatus>([
  'applied',
  'interview',
  'offer',
  'rejected'
]);

export function isProcessedJobStatus(status: JobStatus): boolean {
  return PROCESSED_STATUSES.has(status);
}

/**
 * 4-рівневий пріоритет основної стрічки:
 * 0 — свіжі нерозібрані (new, <= 7 днів) -> абсолютний пріоритет зверху
 * 1 — старіші нерозібрані (new, > 7 днів) -> далі у потоці
 * 2 — шортлист (saved) -> завжди після new (Топ -> Застарілі -> Свіжі)
 * 3 — вже опрацьовані (applied/interview/offer/rejected) -> завжди вниз
 */
export function getFeedPriorityTier(
  job: Pick<JobRecord, 'status' | 'publishedAt' | 'createdAt'>,
  nowMs = Date.now()
): 0 | 1 | 2 | 3 {
  if (isProcessedJobStatus(job.status)) return 3;
  if (job.status === 'saved') return 2;

  const staleCutoffMs = nowMs - STALE_FEED_DAYS * 24 * 60 * 60 * 1000;
  const freshestTs = Math.max(job.createdAt.getTime(), job.publishedAt.getTime());
  return freshestTs >= staleCutoffMs ? 0 : 1;
}

export function sortJobsForFeed(
  items: JobRecord[],
  options: {
    sort: JobSort;
    hasProfile: boolean;
    applyTieredRanking?: boolean;
    nowMs?: number;
  }
): JobRecord[] {
  const nowMs = options.nowMs ?? Date.now();
  const applyTiered = options.applyTieredRanking ?? true;

  const compareNewest = (a: JobRecord, b: JobRecord): number => {
    const waveA = Math.floor(a.createdAt.getTime() / INGEST_WAVE_BUCKET_MS);
    const waveB = Math.floor(b.createdAt.getTime() / INGEST_WAVE_BUCKET_MS);
    if (waveB !== waveA) return waveB - waveA;

    const pubDiff = b.publishedAt.getTime() - a.publishedAt.getTime();
    if (pubDiff !== 0) return pubDiff;

    return b.id - a.id;
  };

  return [...items].sort((a, b) => {
    if (applyTiered) {
      const tierA = getFeedPriorityTier(a, nowMs);
      const tierB = getFeedPriorityTier(b, nowMs);
      if (tierA !== tierB) return tierA - tierB;
      if (tierA === 2 && options.sort === 'newest') {
        return compareShortlistPriority(a, b, nowMs);
      }
    }

    if (options.sort === 'relevance' && options.hasProfile) {
      const scoreDiff = (b.relevance?.score ?? 0) - (a.relevance?.score ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      return compareNewest(a, b);
    }

    if (options.sort === 'salary') {
      const salDiff = toUsdComparableSalary(b) - toUsdComparableSalary(a);
      if (salDiff !== 0) return salDiff;
      return compareNewest(a, b);
    }

    return compareNewest(a, b);
  });
}

const STATUS_PRIORITY: Record<JobStatus, number> = {
  offer: 6,
  interview: 5,
  applied: 4,
  saved: 3,
  new: 2,
  rejected: 1,
  hidden: 0
};

function normalizeDedupeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-zа-яіїєґ0-9]+/g, ' ')
    .trim();
}

const COMPANY_LEGAL_SUFFIXES = new Set([
  'inc',
  'llc',
  'ltd',
  'gmbh',
  'corp',
  'co',
  'lp',
  'llp',
  'sro',
  'tov',
  'тов',
  'fop',
  'фоп',
  'ukraine',
  'ua'
]);

function normalizeCompanyDedupeKey(rawCompany: string): string {
  const tokens = normalizeDedupeToken(rawCompany).split(' ').filter(Boolean);
  const cleaned = tokens.filter((t) => !COMPANY_LEGAL_SUFFIXES.has(t));
  return (cleaned.length > 0 ? cleaned : tokens).join(' ');
}

function normalizeTitleDedupeKey(rawTitle: string): string {
  return normalizeDedupeToken(rawTitle)
    .replace(/\bvue js\b|\bvuejs\b/g, 'vue')
    .replace(/\bnode js\b|\bnodejs\b/g, 'node')
    .replace(/\bnext js\b|\bnextjs\b/g, 'next')
    .replace(/\bnuxt js\b|\bnuxtjs\b/g, 'nuxt')
    .replace(/\breact js\b|\breactjs\b/g, 'react')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildCrossSourceKey(job: JobRecord): string {
  const company = normalizeCompanyDedupeKey(job.company);
  const title = normalizeTitleDedupeKey(job.title);
  if (!company || title.length < 6) return `id:${job.id}`;
  return `${company}::${title}`;
}

/**
 * Склеює однакові вакансії з різних джерел (наприклад, Djinni + DOU) в одну картку,
 * зберігаючи посилання на всі оригінали та обираючи найповніший опис і зарплату.
 */
export function mergeCrossSourceDuplicates(records: JobRecord[]): JobRecord[] {
  const byKey = new Map<string, JobRecord>();
  const ordered: JobRecord[] = [];

  for (const job of records) {
    const key = buildCrossSourceKey(job);
    const existing = byKey.get(key);

    if (!existing) {
      const initial: JobRecord = {
        ...job,
        duplicateSources: [{ source: job.source, url: job.url, jobId: job.id }]
      };
      byKey.set(key, initial);
      ordered.push(initial);
      continue;
    }

    // Не склеюємо дві різні вакансії з одного джерела
    const existingLinks = existing.duplicateSources ?? [];
    if (existingLinks.some((link) => link.source === job.source)) {
      const standalone: JobRecord = {
        ...job,
        duplicateSources: [{ source: job.source, url: job.url, jobId: job.id }]
      };
      ordered.push(standalone);
      continue;
    }

    const mergedLinks: DuplicateSourceLink[] = [
      ...existingLinks,
      { source: job.source, url: job.url, jobId: job.id }
    ];

    const preferIncomingStatus = STATUS_PRIORITY[job.status] > STATUS_PRIORITY[existing.status];
    const hasSalary = existing.salaryMin !== null || existing.salaryMax !== null;
    const incomingHasSalary = job.salaryMin !== null || job.salaryMax !== null;
    const preferIncomingDesc =
      (job.fullDescription?.length ?? 0) > (existing.fullDescription?.length ?? 0);

    const mergedTags = Array.from(new Set([...existing.tags, ...job.tags])).slice(0, 8);

    existing.duplicateSources = mergedLinks;
    existing.tags = mergedTags;
    if (!hasSalary && incomingHasSalary) {
      existing.salaryMin = job.salaryMin;
      existing.salaryMax = job.salaryMax;
      existing.currency = job.currency;
    }
    if (preferIncomingDesc && job.fullDescription) {
      existing.fullDescription = job.fullDescription;
    }
    if (!existing.location && job.location) {
      existing.location = job.location;
    }
    if (existing.experienceYears === null && job.experienceYears !== null) {
      existing.experienceYears = job.experienceYears;
    }
    if (preferIncomingStatus) {
      existing.status = job.status;
    }
    if (!existing.savedAt && job.savedAt) {
      existing.savedAt = job.savedAt;
    }
    if (!existing.saveIntent && job.saveIntent) {
      existing.saveIntent = job.saveIntent;
    }
    if (!existing.notes && job.notes) {
      existing.notes = job.notes;
    }
    if (job.publishedAt.getTime() > existing.publishedAt.getTime()) {
      existing.publishedAt = job.publishedAt;
    }
  }

  return ordered;
}

function toUsdComparableSalary(job: JobRecord): number {
  const val = job.salaryMax ?? job.salaryMin ?? 0;
  if (val <= 0) return 0;
  if (job.currency === 'UAH') return Math.round(val / 41);
  if (job.currency === 'EUR') return Math.round(val * 1.08);
  return val;
}

export async function getJobsList(
  db: JobFeedDb,
  filters: JobsFilterParams = {},
  profile: CandidateProfile | null = null,
  workspaceId: string | null = null
): Promise<JobsListResult> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, filters.pageSize ?? DEFAULT_PAGE_SIZE));
  const hasProfile = isProfileConfigured(profile);
  const sort = filters.sort ?? 'newest';
  const minScore =
    hasProfile &&
    typeof filters.minScore === 'number' &&
    Number.isFinite(filters.minScore) &&
    filters.minScore > 0
      ? filters.minScore
      : null;
  const sinceMs =
    typeof filters.since === 'number' && Number.isFinite(filters.since) && filters.since > 0
      ? filters.since
      : null;

  // Гість без простору ще не має жодних saved / applied / hidden записів
  if (!workspaceId && filters.status && filters.status !== 'all' && filters.status !== 'new') {
    return {
      items: [],
      total: 0,
      page: 1,
      pageSize,
      totalPages: 1,
      freshStamps: [],
      shieldSummary: {
        totalHidden: 0,
        byShield: {
          gamblingScam: 0,
          excludeLead: 0,
          excludeJunior: 0,
          languageMismatch: 0
        }
      }
    };
  }

  const conditions: SQL[] = [];

  if (workspaceId) {
    // Приватні ручні вакансії видимі лише власнику простору
    const visibilityClause = or(ne(jobs.source, 'manual'), isNotNull(userJobStates.jobId));
    if (visibilityClause) conditions.push(visibilityClause);

    if (filters.status && filters.status !== 'all') {
      conditions.push(sql`coalesce(${userJobStates.status}, 'new') = ${filters.status}`);
    } else {
      conditions.push(sql`coalesce(${userJobStates.status}, 'new') != 'hidden'`);
    }
  } else {
    conditions.push(ne(jobs.source, 'manual'));
  }

  if (filters.sources && filters.sources.length > 0) {
    conditions.push(inArray(jobs.source, filters.sources));
  }

  if (filters.q && filters.q.trim().length > 0) {
    const pattern = `%${filters.q.trim().toLowerCase()}%`;
    const searchClause = or(
      sql`lower(${jobs.title}) like ${pattern}`,
      sql`lower(${jobs.company}) like ${pattern}`,
      sql`lower(${jobs.descriptionSnippet}) like ${pattern}`,
      sql`lower(${jobs.fullDescription}) like ${pattern}`,
      sql`lower(${jobs.tags}) like ${pattern}`
    );
    if (searchClause) conditions.push(searchClause);
  }

  if (filters.tags && filters.tags.length > 0) {
    const tagClauses: SQL[] = [];
    for (const tag of filters.tags) {
      const pattern = `%${tag.toLowerCase()}%`;
      const tagClause = or(
        sql`lower(${jobs.tags}) like ${pattern}`,
        sql`lower(${jobs.title}) like ${pattern}`,
        sql`lower(${jobs.descriptionSnippet}) like ${pattern}`
      );
      if (tagClause) tagClauses.push(tagClause);
    }

    if (tagClauses.length > 0) {
      if (filters.tagMode === 'all') {
        conditions.push(...tagClauses);
      } else {
        const anyTagClause = or(...tagClauses);
        if (anyTagClause) conditions.push(anyTagClause);
      }
    }
  }

  if (typeof filters.experienceMax === 'number' && Number.isFinite(filters.experienceMax)) {
    const expClause = or(
      lte(jobs.experienceYears, filters.experienceMax),
      sql`${jobs.experienceYears} is null`
    );
    if (expClause) conditions.push(expClause);
  }

  if (filters.workFormat && filters.workFormat !== 'all') {
    if (filters.workFormat === 'remote') {
      const remoteClause = or(
        sql`lower(${jobs.location}) like '%віддалено%'`,
        sql`lower(${jobs.location}) like '%remote%'`,
        sql`lower(${jobs.location}) like '%весь світ%'`
      );
      if (remoteClause) conditions.push(remoteClause);
    } else if (filters.workFormat === 'hybrid') {
      const hybridClause = or(
        sql`lower(${jobs.location}) like '%гібрид%'`,
        sql`lower(${jobs.location}) like '%hybrid%'`
      );
      if (hybridClause) conditions.push(hybridClause);
    } else if (filters.workFormat === 'office') {
      const officeClause = or(
        sql`lower(${jobs.location}) like '%офіс%'`,
        sql`lower(${jobs.location}) like '%office%'`
      );
      if (officeClause) conditions.push(officeClause);
    }
  }

  if (typeof filters.salaryMin === 'number' && filters.salaryMin > 0) {
    const salaryClause = or(
      gte(jobs.salaryMax, filters.salaryMin),
      gte(jobs.salaryMin, filters.salaryMin)
    );
    if (salaryClause) conditions.push(salaryClause);
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Тягнемо обрізаний full_description (1200 символів) для швидкого скорингу пулу,
  // а повний опис довантажуємо лише для 12 карток поточної сторінки (економія CPU Workers)
  const listJobSelect = {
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
    fullDescription: sql<string | null>`substr(${jobs.fullDescription}, 1, 900)`,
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

  let normalizedRows: JobRecord[];
  if (workspaceId) {
    const joinedRows = await db
      .select({ job: listJobSelect, state: userJobStates })
      .from(jobs)
      .leftJoin(
        userJobStates,
        and(eq(userJobStates.jobId, jobs.id), eq(userJobStates.workspaceId, workspaceId))
      )
      .where(whereClause)
      .orderBy(desc(jobs.publishedAt), desc(jobs.id))
      .limit(300);

    normalizedRows = joinedRows.map((entry) => overlayWorkspaceState(entry.job, entry.state));
  } else {
    const rawRows = await db
      .select(listJobSelect)
      .from(jobs)
      .where(whereClause)
      .orderBy(desc(jobs.publishedAt), desc(jobs.id))
      .limit(300);

    normalizedRows = rawRows.map((row) => overlayWorkspaceState(row, null));
  }

  const merged = mergeCrossSourceDuplicates(normalizedRows);

  const shields = resolveProfileShields(profile);
  const shieldSummary: ShieldFilterSummary = {
    totalHidden: 0,
    byShield: {
      gamblingScam: 0,
      excludeLead: 0,
      excludeJunior: 0,
      languageMismatch: 0
    }
  };

  let enriched: JobRecord[] = merged.map((job) => {
    const redFlags = detectActiveJobRedFlags(job, profile);
    const shieldHiddenBy =
      filters.status !== 'hidden' ? getBlockingShield(redFlags, shields) : null;
    return {
      ...job,
      relevance: scoreJobRelevance(job, profile),
      redFlags,
      shieldHiddenBy
    };
  });

  // Реальне приховування вакансій із ігнор-листа профілю (title / company / tags),
  // якщо користувач явно не переглядає вкладку «Приховані»
  const activeStopWords =
    filters.status !== 'hidden' && profile?.stopWords?.length ? profile.stopWords : [];
  if (activeStopWords.length > 0) {
    enriched = enriched.filter((item) => findMatchingStopWord(item, activeStopWords) === null);
  }

  // Щити стрічки (гемблінг/скам, Lead/Junior, мовні вимоги)
  if (filters.status !== 'hidden') {
    const kept: JobRecord[] = [];
    for (const item of enriched) {
      if (item.shieldHiddenBy) {
        shieldSummary.totalHidden += 1;
        shieldSummary.byShield[item.shieldHiddenBy] += 1;
        if (filters.showShielded) {
          kept.push(item);
        }
      } else {
        kept.push(item);
      }
    }
    enriched = kept;
  }

  if (minScore !== null) {
    enriched = enriched.filter((item) => (item.relevance?.score ?? 0) >= minScore);
  }

  // Збираємо мітки всіх активних «нових» вакансій у поточній вибірці до пагінації та since-фільтра
  const freshStamps: FreshJobStamp[] = enriched
    .filter((item) => item.status === 'new')
    .map((item) => ({
      id: item.id,
      createdAt: item.createdAt.getTime(),
      source: item.source
    }));

  if (sinceMs !== null) {
    enriched = enriched.filter(
      (item) => item.status === 'new' && item.createdAt.getTime() > sinceMs
    );
  }

  const dayRange = parseUtcDayRange(filters.day);
  if (dayRange !== null) {
    const [dayStartMs, dayEndMs] = dayRange;
    enriched = enriched.filter((item) => {
      const ts = item.createdAt.getTime();
      return ts >= dayStartMs && ts < dayEndMs;
    });
  }

  const applyTieredRanking = !filters.status || filters.status === 'all';
  if (filters.status === 'saved' && sort === 'newest') {
    enriched = [...enriched].sort((a, b) => compareShortlistPriority(a, b));
  } else {
    enriched = sortJobsForFeed(enriched, {
      sort,
      hasProfile,
      applyTieredRanking
    });
  }

  const total = enriched.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const items = enriched.slice(start, start + pageSize);

  // Довантажуємо повний текст опису тільки для карток поточної сторінки
  if (items.length > 0) {
    const pageJobIds = items.map((item) => item.id);
    const fullDescRows = await db
      .select({ id: jobs.id, fullDescription: jobs.fullDescription })
      .from(jobs)
      .where(inArray(jobs.id, pageJobIds));
    const descById = new Map(fullDescRows.map((r) => [r.id, r.fullDescription]));
    for (const item of items) {
      if (descById.has(item.id)) {
        item.fullDescription = descById.get(item.id) ?? item.fullDescription;
      }
    }
  }

  return {
    items,
    total,
    page: safePage,
    pageSize,
    totalPages,
    freshStamps,
    shieldSummary
  };
}

export async function getTrackerJobs(
  db: JobFeedDb,
  profile: CandidateProfile | null = null,
  workspaceId: string | null = null
): Promise<JobRecord[]> {
  if (!workspaceId) return [];

  const rows = await db
    .select({ job: jobs, state: userJobStates })
    .from(userJobStates)
    .innerJoin(jobs, eq(userJobStates.jobId, jobs.id))
    .where(
      and(
        eq(userJobStates.workspaceId, workspaceId),
        inArray(userJobStates.status, [...TRACKER_STATUSES])
      )
    )
    .orderBy(
      desc(userJobStates.stageUpdatedAt),
      desc(userJobStates.appliedAt),
      desc(userJobStates.createdAt)
    );

  return rows.map((entry) => {
    const normalized = overlayWorkspaceState(entry.job, entry.state);
    return {
      ...normalized,
      relevance: scoreJobRelevance(normalized, profile)
    };
  });
}

/**
 * Видаляє застарілі вакансії (> maxAgeDays днів), які не мають жодної прив’язки
 * у `user_job_states` жодного простору — тримає D1 компактною без втрати збережених даних.
 */
export async function pruneOrphanedOldJobs(
  db: JobFeedDb,
  maxAgeDays = 45
): Promise<number> {
  const cutoff = new Date(Date.now() - Math.max(7, maxAgeDays) * 24 * 60 * 60 * 1000);
  const deleted = await db
    .delete(jobs)
    .where(
      and(
        lt(jobs.publishedAt, cutoff),
        ne(jobs.source, 'manual'),
        sql`NOT EXISTS (SELECT 1 FROM user_job_states ujs WHERE ujs.job_id = ${jobs.id})`
      )
    )
    .returning({ id: jobs.id });

  return deleted.length;
}

/**
 * Автоархівація: ховає непрочитані ('new') вакансії, старіші за `maxAgeDays` днів.
 */
export async function archiveStaleJobs(
  db: JobFeedDb,
  maxAgeDays = 21
): Promise<number> {
  const cutoff = new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000);
  const archived = await db
    .update(jobs)
    .set({ status: 'hidden' })
    .where(and(eq(jobs.status, 'new'), lt(jobs.publishedAt, cutoff)))
    .returning({ id: jobs.id });

  return archived.length;
}

export function countTagsFromRows(
  rows: ReadonlyArray<{ tags: string[] | null | undefined }>
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of rows) {
    if (!Array.isArray(row.tags)) continue;
    const seenInRow = new Set<string>();
    for (const rawTag of row.tags) {
      const tag = rawTag.trim();
      if (!tag) continue;
      const key = tag.toLowerCase();
      if (seenInRow.has(key)) continue;
      seenInRow.add(key);
      counts[tag] = (counts[tag] ?? 0) + 1;
    }
  }
  return counts;
}

export interface ActiveJobStatRow {
  source: SourceSlug;
  status: JobStatus;
  tags: string[] | null | undefined;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: Currency | null;
  createdAt: Date;
  appliedAt?: Date | null;
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const CALENDAR_WINDOW_DAYS = 35;

export function toUtcDayKey(ms: number): string {
  const d = new Date(ms);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function parseUtcDayRange(day: string | null | undefined): [number, number] | null {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const parts = day.split('-').map(Number);
  const year = parts[0]!;
  const month = parts[1]!;
  const date = parts[2]!;
  const startMs = Date.UTC(year, month - 1, date);
  const check = new Date(startMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== date
  ) {
    return null;
  }
  return [startMs, startMs + ONE_DAY_MS];
}

function toUsdMidpointSalary(row: {
  salaryMin: number | null;
  salaryMax: number | null;
  currency: Currency | null;
}): number | null {
  const min = row.salaryMin && row.salaryMin > 0 ? row.salaryMin : null;
  const max = row.salaryMax && row.salaryMax > 0 ? row.salaryMax : null;
  const raw = min !== null && max !== null ? (min + max) / 2 : (max ?? min);
  if (raw === null) return null;

  let usd = raw;
  if (row.currency === 'UAH') {
    usd = raw / 41;
  } else if (row.currency === 'EUR') {
    usd = raw * 1.08;
  }

  // Filter out malformed/outlier numbers so median stays meaningful
  if (usd < 200 || usd > 30000) return null;
  return usd;
}

export function summarizeActiveJobsForStats(
  rows: ReadonlyArray<ActiveJobStatRow>,
  nowMs: number = Date.now()
): Omit<JobsStats, 'dbLatencyMs' | 'lastRunAt' | 'lastRunStatus'> {
  const since24hMs = nowMs - ONE_DAY_MS;
  const trackerSet = new Set<JobStatus>(TRACKER_STATUSES);

  const bySource = SOURCE_SLUGS.reduce<Record<SourceSlug, number>>(
    (acc, slug) => {
      acc[slug] = 0;
      return acc;
    },
    { djinni: 0, dou: 0, happymonday: 0, linkedin: 0, manual: 0 }
  );

  const trackerBreakdown = {
    saved: 0,
    applied: 0,
    interview: 0,
    offer: 0
  };

  // 7 calendar UTC day buckets: index 0 = 6 days ago, index 6 = today
  const nowDate = new Date(nowMs);
  const startOfTodayUtcMs = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate()
  );
  const dailyTrend = [0, 0, 0, 0, 0, 0, 0];
  const calendarStartUtcMs = startOfTodayUtcMs - (CALENDAR_WINDOW_DAYS - 1) * ONE_DAY_MS;
  const calendarByDay: Record<string, { jobs: number; applied: number }> = {};

  let addedLast24h = 0;
  let savedCount = 0;
  const salarySamples: number[] = [];

  for (const row of rows) {
    bySource[row.source] = (bySource[row.source] ?? 0) + 1;

    const createdMs = row.createdAt.getTime();
    if (createdMs >= since24hMs) {
      addedLast24h += 1;
    }

    const dayDiff = Math.floor((startOfTodayUtcMs - createdMs) / ONE_DAY_MS);
    const bucketIndex = createdMs >= startOfTodayUtcMs ? 6 : 5 - dayDiff;
    if (bucketIndex >= 0 && bucketIndex < 7) {
      dailyTrend[bucketIndex] = (dailyTrend[bucketIndex] ?? 0) + 1;
    }

    if (createdMs >= calendarStartUtcMs && createdMs < startOfTodayUtcMs + ONE_DAY_MS) {
      const key = toUtcDayKey(createdMs);
      const entry = calendarByDay[key] ?? { jobs: 0, applied: 0 };
      entry.jobs += 1;
      calendarByDay[key] = entry;
    }

    if (row.appliedAt) {
      const appliedMs = row.appliedAt.getTime();
      if (appliedMs >= calendarStartUtcMs && appliedMs < startOfTodayUtcMs + ONE_DAY_MS) {
        const key = toUtcDayKey(appliedMs);
        const entry = calendarByDay[key] ?? { jobs: 0, applied: 0 };
        entry.applied += 1;
        calendarByDay[key] = entry;
      }
    }

    if (trackerSet.has(row.status)) {
      savedCount += 1;
    }
    if (row.status === 'saved') trackerBreakdown.saved += 1;
    else if (row.status === 'applied') trackerBreakdown.applied += 1;
    else if (row.status === 'interview') trackerBreakdown.interview += 1;
    else if (row.status === 'offer') trackerBreakdown.offer += 1;

    const usdSalary = toUsdMidpointSalary(row);
    if (usdSalary !== null) {
      salarySamples.push(usdSalary);
    }
  }

  let medianSalaryUsd: number | null = null;
  if (salarySamples.length > 0) {
    salarySamples.sort((a, b) => a - b);
    const mid = Math.floor(salarySamples.length / 2);
    const rawMedian =
      salarySamples.length % 2 === 0
        ? ((salarySamples[mid - 1] ?? 0) + (salarySamples[mid] ?? 0)) / 2
        : (salarySamples[mid] ?? 0);
    medianSalaryUsd = Math.round(rawMedian / 50) * 50;
  }

  return {
    total: rows.length,
    addedLast24h,
    savedCount,
    trackerBreakdown,
    bySource,
    byTag: countTagsFromRows(rows),
    dailyTrend,
    calendarByDay,
    medianSalaryUsd,
    salarySampleCount: salarySamples.length
  };
}

export async function getJobsStats(
  db: JobFeedDb,
  workspaceId: string | null = null
): Promise<JobsStats> {
  const startedAt = Date.now();

  const [activeRows, latestRunRows] = await Promise.all([
    workspaceId
      ? db
          .select({
            source: jobs.source,
            status: userJobStates.status,
            tags: jobs.tags,
            salaryMin: jobs.salaryMin,
            salaryMax: jobs.salaryMax,
            currency: jobs.currency,
            createdAt: jobs.createdAt,
            appliedAt: userJobStates.appliedAt
          })
          .from(jobs)
          .leftJoin(
            userJobStates,
            and(eq(userJobStates.jobId, jobs.id), eq(userJobStates.workspaceId, workspaceId))
          )
          .where(
            and(
              or(ne(jobs.source, 'manual'), isNotNull(userJobStates.jobId)),
              sql`coalesce(${userJobStates.status}, 'new') != 'hidden'`
            )
          )
          .orderBy(desc(jobs.createdAt))
          .limit(500)
          .then((rows) =>
            rows.map<ActiveJobStatRow>((r) => ({
              source: r.source,
              status: r.status ?? 'new',
              tags: r.tags,
              salaryMin: r.salaryMin,
              salaryMax: r.salaryMax,
              currency: r.currency,
              createdAt: r.createdAt,
              appliedAt: r.appliedAt
            }))
          )
      : db
          .select({
            source: jobs.source,
            tags: jobs.tags,
            salaryMin: jobs.salaryMin,
            salaryMax: jobs.salaryMax,
            currency: jobs.currency,
            createdAt: jobs.createdAt
          })
          .from(jobs)
          .where(ne(jobs.source, 'manual'))
          .orderBy(desc(jobs.createdAt))
          .limit(500)
          .then((rows) =>
            rows.map<ActiveJobStatRow>((r) => ({
              source: r.source,
              status: 'new',
              tags: r.tags,
              salaryMin: r.salaryMin,
              salaryMax: r.salaryMax,
              currency: r.currency,
              createdAt: r.createdAt
            }))
          ),
    db.select().from(scrapeRuns).orderBy(desc(scrapeRuns.createdAt)).limit(1)
  ]);

  const dbLatencyMs = Math.max(1, Date.now() - startedAt);
  const summary = summarizeActiveJobsForStats(activeRows, Date.now());
  const latestRun = latestRunRows[0];

  return {
    ...summary,
    dbLatencyMs,
    lastRunAt: latestRun?.createdAt ?? null,
    lastRunStatus: latestRun?.status ?? null
  };
}
