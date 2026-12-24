import { SOURCE_SLUGS, type ParserType, type SourceSlug } from '@jobfeed/shared';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { sources, type SourceRow } from '../../schema/sources.ts';

export async function getActiveSources(db: JobFeedDb): Promise<SourceRow[]> {
  return db
    .select()
    .from(sources)
    .where(and(eq(sources.isActive, true), inArray(sources.slug, [...SOURCE_SLUGS])))
    .orderBy(asc(sources.id));
}

export async function getAllSources(db: JobFeedDb): Promise<SourceRow[]> {
  return db
    .select()
    .from(sources)
    .where(inArray(sources.slug, [...SOURCE_SLUGS]))
    .orderBy(asc(sources.id));
}

export async function getSourceBySlug(
  db: JobFeedDb,
  slug: SourceSlug
): Promise<SourceRow | null> {
  const rows = await db
    .select()
    .from(sources)
    .where(eq(sources.slug, slug))
    .limit(1);

  return rows[0] ?? null;
}

export interface UpsertSourceInput {
  slug: SourceSlug;
  name: string;
  baseUrl: string;
  parserType: ParserType;
  syncIntervalMinutes?: number;
  isActive?: boolean;
}

export async function upsertSource(
  db: JobFeedDb,
  input: UpsertSourceInput
): Promise<SourceRow | null> {
  const existing = await db
    .select()
    .from(sources)
    .where(eq(sources.slug, input.slug))
    .limit(1);

  if (existing[0]) {
    const updated = await db
      .update(sources)
      .set({
        name: input.name,
        baseUrl: input.baseUrl,
        parserType: input.parserType,
        syncIntervalMinutes: input.syncIntervalMinutes ?? existing[0].syncIntervalMinutes,
        isActive: input.isActive ?? existing[0].isActive
      })
      .where(eq(sources.id, existing[0].id))
      .returning();

    return updated[0] ?? null;
  }

  const inserted = await db
    .insert(sources)
    .values({
      slug: input.slug,
      name: input.name,
      baseUrl: input.baseUrl,
      parserType: input.parserType,
      syncIntervalMinutes: input.syncIntervalMinutes ?? 60,
      isActive: input.isActive ?? true
    })
    .returning();

  return inserted[0] ?? null;
}
