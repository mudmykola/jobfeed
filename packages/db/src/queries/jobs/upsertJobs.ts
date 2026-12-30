import {
  computePrecomputedRedFlagMeta,
  detectWorkFormat,
  extractJobSkills,
  type NormalizedJob
} from '@jobfeed/shared';
import { and, gte, inArray } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { jobs } from '../../schema/jobs.ts';

/**
 * Cloudflare D1 обмежує кількість bound-параметрів на один SQL-запит (100).
 * Кожен запис jobs має 19 полів (включно з пре-обчисленими метаданими),
 * тому чанк 5 рядків (95 параметрів) безпечно вкладається у ліміт.
 */
const DEFAULT_CHUNK_SIZE = 5;

export interface UpsertJobsResult {
  attempted: number;
  inserted: number;
}

function buildSemanticJobKey(source: string, company: string, title: string): string | null {
  const normCompany = company.toLowerCase().replace(/\s+/g, ' ').trim();
  const normTitle = title.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!normCompany || normTitle.length < 4) return null;
  return `${source}::${normCompany}::${normTitle}`;
}

export async function upsertJobs(
  db: JobFeedDb,
  items: NormalizedJob[],
  chunkSize = DEFAULT_CHUNK_SIZE
): Promise<UpsertJobsResult> {
  if (items.length === 0) {
    return { attempted: 0, inserted: 0 };
  }

  // Семантичний захист від дублікатів у межах джерела (ротація JSearch job_id, репости URL):
  // обмежуємо вибірку 45-денним вікном, щоб не сканувати всю таблицю jobs у D1 на кожному батчі.
  const incomingSources = Array.from(new Set(items.map((item) => item.source)));
  const semanticLookbackDate = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);
  const existingRows = await db
    .select({
      source: jobs.source,
      company: jobs.company,
      title: jobs.title
    })
    .from(jobs)
    .where(and(inArray(jobs.source, incomingSources), gte(jobs.createdAt, semanticLookbackDate)));

  const seenSemanticKeys = new Set<string>();
  for (const row of existingRows) {
    const key = buildSemanticJobKey(row.source, row.company, row.title);
    if (key) seenSemanticKeys.add(key);
  }

  const freshItems: NormalizedJob[] = [];
  for (const item of items) {
    const key = buildSemanticJobKey(item.source, item.company, item.title);
    if (key && seenSemanticKeys.has(key)) {
      continue;
    }
    if (key) seenSemanticKeys.add(key);
    freshItems.push(item);
  }

  const now = new Date();
  let inserted = 0;

  for (let i = 0; i < freshItems.length; i += chunkSize) {
    const chunk = freshItems.slice(i, i + chunkSize).map((item) => ({
      source: item.source,
      externalId: item.externalId,
      title: item.title,
      company: item.company,
      salaryMin: item.salaryMin,
      salaryMax: item.salaryMax,
      currency: item.currency,
      location: item.location,
      experienceYears: item.experienceYears,
      tags: item.tags,
      descriptionSnippet: item.descriptionSnippet,
      fullDescription: item.fullDescription,
      url: item.url,
      status: 'new' as const,
      publishedAt: item.publishedAt,
      createdAt: now,
      extractedSkills: extractJobSkills(item),
      workFormat: detectWorkFormat(item.location, item.descriptionSnippet),
      redFlagMeta: computePrecomputedRedFlagMeta(item)
    }));

    const result = await db
      .insert(jobs)
      .values(chunk)
      .onConflictDoNothing({ target: [jobs.source, jobs.externalId] })
      .returning({ id: jobs.id });

    inserted += result.length;
  }

  return {
    attempted: items.length,
    inserted
  };
}
