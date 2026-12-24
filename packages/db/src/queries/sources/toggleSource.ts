import type { SourceSlug } from '@jobfeed/shared';
import { eq } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { sources, type SourceRow } from '../../schema/sources.ts';

export async function toggleSource(
  db: JobFeedDb,
  sourceId: number,
  isActive: boolean
): Promise<SourceRow | null> {
  const updated = await db
    .update(sources)
    .set({ isActive })
    .where(eq(sources.id, sourceId))
    .returning();

  return updated[0] ?? null;
}

export async function markSourceSynced(
  db: JobFeedDb,
  slug: SourceSlug,
  syncedAt = new Date()
): Promise<void> {
  await db
    .update(sources)
    .set({ lastSyncedAt: syncedAt })
    .where(eq(sources.slug, slug));
}
