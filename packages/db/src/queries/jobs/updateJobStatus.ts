import type { JobStatus, SkipReason } from '@jobfeed/shared';
import { eq } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { jobs, type JobRow } from '../../schema/jobs.ts';

export interface UpdateJobPayload {
  status?: JobStatus;
  skipReason?: SkipReason | null;
  notes?: string | null;
  contact?: string | null;
}

const RESPONSE_STATUSES = new Set<JobStatus>(['interview', 'offer', 'rejected']);

export async function updateJobStatus(
  db: JobFeedDb,
  jobId: number,
  statusOrPayload: JobStatus | UpdateJobPayload
): Promise<JobRow | null> {
  const payload: UpdateJobPayload =
    typeof statusOrPayload === 'string' ? { status: statusOrPayload } : statusOrPayload;

  const existingRows = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
  const existing = existingRows[0];
  if (!existing) return null;

  const patch: Partial<typeof jobs.$inferInsert> = {};
  const now = new Date();

  if (payload.status !== undefined) {
    patch.status = payload.status;
    patch.stageUpdatedAt = now;

    if (payload.status === 'applied') {
      // Зберігаємо початковий час відгуку, якщо він вже був зафіксований
      patch.appliedAt = existing.appliedAt ?? now;
      patch.skipReason = null;
      patch.skippedAt = null;
    } else if (payload.status === 'hidden') {
      patch.skippedAt = now;
    } else if (payload.status === 'rejected') {
      if (existing.appliedAt && !existing.firstResponseAt && payload.skipReason !== 'ghosting') {
        patch.firstResponseAt = now;
      }
      patch.skippedAt = existing.skippedAt ?? now;
    } else {
      // Повернення у new / saved / interview / offer
      if (
        RESPONSE_STATUSES.has(payload.status) &&
        existing.appliedAt &&
        !existing.firstResponseAt
      ) {
        patch.firstResponseAt = now;
      }
      patch.skipReason = null;
      patch.skippedAt = null;
    }
  }

  if (payload.skipReason !== undefined) {
    patch.skipReason = payload.skipReason;
    if (payload.skipReason === 'ghosting') {
      // При ігнорі реальної відповіді не було — чистимо помилковий firstResponseAt
      patch.firstResponseAt = null;
    }
    if (payload.skipReason !== null && payload.status === undefined) {
      patch.stageUpdatedAt = now;
    }
  }

  if (payload.notes !== undefined) {
    const trimmed = payload.notes?.trim() ?? '';
    patch.notes = trimmed.length > 0 ? trimmed : null;
  }

  if (payload.contact !== undefined) {
    const trimmed = payload.contact?.trim() ?? '';
    patch.contact = trimmed.length > 0 ? trimmed : null;
  }

  if (Object.keys(patch).length === 0) {
    return existing;
  }

  const updated = await db
    .update(jobs)
    .set(patch)
    .where(eq(jobs.id, jobId))
    .returning();

  return updated[0] ?? null;
}
