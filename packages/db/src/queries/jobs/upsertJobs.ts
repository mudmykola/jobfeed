import {
  computePrecomputedRedFlagMeta,
  detectWorkFormat,
  extractJobSkills,
  type NormalizedJob
} from '@jobfeed/shared';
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

export async function upsertJobs(
  db: JobFeedDb,
  items: NormalizedJob[],
  chunkSize = DEFAULT_CHUNK_SIZE
): Promise<UpsertJobsResult> {
  if (items.length === 0) {
    return { attempted: 0, inserted: 0 };
  }

  const now = new Date();
  let inserted = 0;

  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize).map((item) => ({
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
