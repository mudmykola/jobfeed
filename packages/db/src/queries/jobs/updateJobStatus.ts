import type { InterviewStage, JobRecord, JobStatus, SaveIntent, SkipReason } from '@jobfeed/shared';
import { and, eq } from 'drizzle-orm';
import type { JobFeedDb } from '../../client/createDb.ts';
import { jobs } from '../../schema/jobs.ts';
import { userJobStates } from '../../schema/userJobStates.ts';

export interface UpdateJobPayload {
  status?: JobStatus;
  skipReason?: SkipReason | null;
  saveIntent?: SaveIntent | null;
  notes?: string | null;
  contact?: string | null;
  followUpAt?: Date | null;
  interviewStage?: InterviewStage | null;
  relatedJobIds?: number[];
}

const RESPONSE_STATUSES = new Set<JobStatus>(['interview', 'offer', 'rejected']);

async function applySingleJobStatusUpdate(
  db: JobFeedDb,
  jobId: number,
  payload: Omit<UpdateJobPayload, 'relatedJobIds'>,
  workspaceId: string
): Promise<JobRecord | null> {
  const jobRows = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
  const job = jobRows[0];
  if (!job) return null;

  const existingStateRows = await db
    .select()
    .from(userJobStates)
    .where(and(eq(userJobStates.workspaceId, workspaceId), eq(userJobStates.jobId, jobId)))
    .limit(1);
  const existing = existingStateRows[0];

  const now = new Date();
  let nextStatus: JobStatus = existing?.status ?? 'new';
  let nextNotes: string | null = existing?.notes ?? null;
  let nextContact: string | null = existing?.contact ?? null;
  let nextSkipReason: SkipReason | null = existing?.skipReason ?? null;
  let nextSkippedAt: Date | null = existing?.skippedAt ?? null;
  let nextSavedAt: Date | null = existing?.savedAt ?? null;
  let nextSaveIntent: SaveIntent | null = existing?.saveIntent ?? null;
  let nextAppliedAt: Date | null = existing?.appliedAt ?? null;
  let nextFirstResponseAt: Date | null = existing?.firstResponseAt ?? null;
  let nextFollowUpAt: Date | null = existing?.followUpAt ?? null;
  let nextInterviewStage: InterviewStage | null = existing?.interviewStage ?? null;
  let nextStageUpdatedAt: Date | null = existing?.stageUpdatedAt ?? null;

  let changed = false;

  if (payload.status !== undefined) {
    changed = true;
    nextStatus = payload.status;
    nextStageUpdatedAt = now;

    if (payload.status === 'saved') {
      nextSavedAt = nextSavedAt ?? now;
      nextSkipReason = null;
      nextSkippedAt = null;
    } else if (payload.status === 'new') {
      // Чистий відкат назад у new (Undo / роззбереження) стирає мітки шортлиста й скіпу
      nextSavedAt = null;
      nextSaveIntent = null;
      nextSkipReason = null;
      nextSkippedAt = null;
      nextFollowUpAt = null;
      nextInterviewStage = null;
    } else if (payload.status === 'applied') {
      // Зберігаємо nextSavedAt / nextSaveIntent недоторканими для аналітики Saved -> Applied
      nextAppliedAt = nextAppliedAt ?? now;
      nextFirstResponseAt = null;
      nextSkipReason = null;
      nextSkippedAt = null;
    } else if (payload.status === 'hidden') {
      // Зберігаємо nextSavedAt / nextSaveIntent для аналітики Saved -> Skipped
      nextSkippedAt = now;
    } else if (payload.status === 'rejected') {
      if (nextAppliedAt && !nextFirstResponseAt && payload.skipReason !== 'ghosting') {
        nextFirstResponseAt = now;
      }
      nextSkippedAt = nextSkippedAt ?? now;
    } else {
      if (RESPONSE_STATUSES.has(payload.status) && nextAppliedAt && !nextFirstResponseAt) {
        nextFirstResponseAt = now;
      }
      nextSkipReason = null;
      nextSkippedAt = null;
    }
  }

  if (payload.skipReason !== undefined) {
    changed = true;
    nextSkipReason = payload.skipReason;
    if (payload.skipReason === 'ghosting') {
      nextFirstResponseAt = null;
    }
    if (payload.skipReason !== null && payload.status === undefined) {
      nextStageUpdatedAt = now;
    }
  }

  if (payload.saveIntent !== undefined) {
    changed = true;
    nextSaveIntent = payload.saveIntent;
    if (nextStatus === 'saved' && !nextSavedAt) {
      nextSavedAt = now;
    }
    if (payload.saveIntent !== null && payload.status === undefined) {
      nextStageUpdatedAt = now;
    }
  }

  if (payload.notes !== undefined) {
    changed = true;
    const trimmed = payload.notes?.trim() ?? '';
    nextNotes = trimmed.length > 0 ? trimmed : null;
  }

  if (payload.contact !== undefined) {
    changed = true;
    const trimmed = payload.contact?.trim() ?? '';
    nextContact = trimmed.length > 0 ? trimmed : null;
  }

  if (payload.followUpAt !== undefined) {
    changed = true;
    nextFollowUpAt = payload.followUpAt;
    if (payload.status === undefined) {
      nextStageUpdatedAt = now;
    }
  }

  if (payload.interviewStage !== undefined) {
    changed = true;
    nextInterviewStage = payload.interviewStage;
    if (payload.status === undefined) {
      nextStageUpdatedAt = now;
    }
  }

  if (changed) {
    const isCleanDefaultState =
      nextStatus === 'new' &&
      nextNotes === null &&
      nextContact === null &&
      nextSkipReason === null &&
      nextSkippedAt === null &&
      nextSavedAt === null &&
      nextSaveIntent === null &&
      nextAppliedAt === null &&
      nextFirstResponseAt === null &&
      nextFollowUpAt === null &&
      nextInterviewStage === null &&
      job.source !== 'manual';

    if (isCleanDefaultState) {
      await db
        .delete(userJobStates)
        .where(and(eq(userJobStates.workspaceId, workspaceId), eq(userJobStates.jobId, jobId)));
      nextStageUpdatedAt = null;
    } else {
      await db
        .insert(userJobStates)
        .values({
          workspaceId,
          jobId,
          status: nextStatus,
          notes: nextNotes,
          contact: nextContact,
          skipReason: nextSkipReason,
          skippedAt: nextSkippedAt,
          savedAt: nextSavedAt,
          saveIntent: nextSaveIntent,
          appliedAt: nextAppliedAt,
          firstResponseAt: nextFirstResponseAt,
          followUpAt: nextFollowUpAt,
          interviewStage: nextInterviewStage,
          stageUpdatedAt: nextStageUpdatedAt ?? now,
          archivedAt: null,
          createdAt: existing?.createdAt ?? now
        })
        .onConflictDoUpdate({
          target: [userJobStates.workspaceId, userJobStates.jobId],
          set: {
            status: nextStatus,
            notes: nextNotes,
            contact: nextContact,
            skipReason: nextSkipReason,
            skippedAt: nextSkippedAt,
            savedAt: nextSavedAt,
            saveIntent: nextSaveIntent,
            appliedAt: nextAppliedAt,
            firstResponseAt: nextFirstResponseAt,
            followUpAt: nextFollowUpAt,
            interviewStage: nextInterviewStage,
            stageUpdatedAt: nextStageUpdatedAt ?? now,
            archivedAt: null
          }
        });
    }
  }

  return {
    ...job,
    tags: Array.isArray(job.tags) ? job.tags : [],
    status: nextStatus,
    notes: nextNotes,
    contact: nextContact,
    skipReason: nextSkipReason,
    skippedAt: nextSkippedAt,
    savedAt: nextSavedAt,
    saveIntent: nextSaveIntent,
    appliedAt: nextAppliedAt,
    firstResponseAt: nextFirstResponseAt,
    followUpAt: nextFollowUpAt,
    interviewStage: nextInterviewStage,
    stageUpdatedAt: nextStageUpdatedAt
  };
}

export async function updateJobStatus(
  db: JobFeedDb,
  jobId: number,
  statusOrPayload: JobStatus | UpdateJobPayload,
  workspaceId: string
): Promise<JobRecord | null> {
  const payload: UpdateJobPayload =
    typeof statusOrPayload === 'string' ? { status: statusOrPayload } : statusOrPayload;

  const { relatedJobIds, ...singlePayload } = payload;
  const primary = await applySingleJobStatusUpdate(db, jobId, singlePayload, workspaceId);
  if (!primary) return null;

  if (
    relatedJobIds &&
    relatedJobIds.length > 0 &&
    (singlePayload.status !== undefined ||
      singlePayload.skipReason !== undefined ||
      singlePayload.saveIntent !== undefined)
  ) {
    const uniqueRelated = Array.from(
      new Set(
        relatedJobIds.filter((id) => Number.isInteger(id) && id > 0 && id !== jobId)
      )
    ).slice(0, 10);

    for (const relatedId of uniqueRelated) {
      await applySingleJobStatusUpdate(
        db,
        relatedId,
        {
          status: singlePayload.status,
          skipReason: singlePayload.skipReason,
          saveIntent: singlePayload.saveIntent
        },
        workspaceId
      );
    }
  }

  return primary;
}

export async function batchUpdateJobStatus(
  db: JobFeedDb,
  jobIds: readonly number[],
  payload: Omit<UpdateJobPayload, 'relatedJobIds'>,
  workspaceId: string
): Promise<number> {
  const uniqueIds = Array.from(
    new Set(jobIds.filter((id) => Number.isInteger(id) && id > 0))
  ).slice(0, 50);

  let updatedCount = 0;
  for (const id of uniqueIds) {
    const res = await applySingleJobStatusUpdate(db, id, payload, workspaceId);
    if (res) updatedCount += 1;
  }
  return updatedCount;
}
