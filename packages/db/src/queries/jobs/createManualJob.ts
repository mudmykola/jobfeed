import {
  computePrecomputedRedFlagMeta,
  detectWorkFormat,
  extractJobSkills,
  parseSalaryRange,
  type Currency,
  type JobRecord,
  type TrackerStatus
} from '@jobfeed/shared';
import type { JobFeedDb } from '../../client/createDb.ts';
import { jobs } from '../../schema/jobs.ts';
import { sources } from '../../schema/sources.ts';
import { userJobStates } from '../../schema/userJobStates.ts';

export interface CreateManualJobInput {
  title: string;
  company: string;
  salaryText?: string;
  location?: string;
  url?: string;
  contact?: string;
  notes?: string;
  tags?: string[];
  status?: TrackerStatus;
}

export async function createManualJob(
  db: JobFeedDb,
  input: CreateManualJobInput,
  workspaceId: string
): Promise<JobRecord> {
  // Гарантуємо наявність системного джерела 'manual' для FK
  await db
    .insert(sources)
    .values({
      slug: 'manual',
      name: 'Вручну',
      baseUrl: 'https://t.me',
      isActive: false,
      parserType: 'html'
    })
    .onConflictDoNothing({ target: sources.slug });

  const now = new Date();
  const status: TrackerStatus = input.status ?? 'saved';
  const parsedSalary = parseSalaryRange(input.salaryText);
  const externalId = `manual-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`;

  const cleanNotes = input.notes?.trim() || null;
  const cleanContact = input.contact?.trim() || null;
  const cleanLocation = input.location?.trim() || 'Віддалено';
  const rawUrl = input.url?.trim() || '';
  let cleanUrl = 'https://t.me';
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        cleanUrl = parsed.toString();
      }
    } catch {
      cleanUrl = 'https://t.me';
    }
  }

  const savedAt = status === 'saved' ? now : null;
  const appliedAt =
    status === 'applied' || status === 'interview' || status === 'offer' ? now : null;

  const cleanTags = (input.tags ?? []).map((t) => t.trim()).filter(Boolean).slice(0, 8);
  const cleanSnippet = cleanNotes ?? `${input.title.trim()} — ${input.company.trim()}`;
  const metaInput = {
    title: input.title.trim(),
    company: input.company.trim(),
    location: cleanLocation,
    experienceYears: null,
    tags: cleanTags,
    descriptionSnippet: cleanSnippet,
    fullDescription: cleanNotes
  };

  const inserted = await db
    .insert(jobs)
    .values({
      source: 'manual',
      externalId,
      title: metaInput.title,
      company: metaInput.company,
      salaryMin: parsedSalary?.min ?? null,
      salaryMax: parsedSalary?.max ?? null,
      currency: (parsedSalary?.currency ?? null) as Currency | null,
      location: cleanLocation,
      experienceYears: null,
      tags: cleanTags,
      descriptionSnippet: cleanSnippet,
      fullDescription: cleanNotes,
      url: cleanUrl,
      status: 'new',
      notes: null,
      contact: null,
      appliedAt: null,
      stageUpdatedAt: null,
      publishedAt: now,
      createdAt: now,
      extractedSkills: extractJobSkills(metaInput),
      workFormat: detectWorkFormat(cleanLocation, cleanSnippet),
      redFlagMeta: computePrecomputedRedFlagMeta(metaInput)
    })
    .returning();

  const row = inserted[0]!;

  await db.insert(userJobStates).values({
    workspaceId,
    jobId: row.id,
    status,
    notes: cleanNotes,
    contact: cleanContact,
    skipReason: null,
    skippedAt: null,
    savedAt,
    saveIntent: null,
    appliedAt,
    firstResponseAt: null,
    stageUpdatedAt: now,
    createdAt: now
  });

  return {
    ...row,
    tags: Array.isArray(row.tags) ? row.tags : [],
    status,
    notes: cleanNotes,
    contact: cleanContact,
    skipReason: null,
    skippedAt: null,
    savedAt,
    saveIntent: null,
    appliedAt,
    firstResponseAt: null,
    stageUpdatedAt: now
  };
}
