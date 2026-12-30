import {
  INTERVIEW_STAGES,
  SAVE_INTENTS,
  SKIP_REASONS,
  type InterviewStage,
  type JobStatus,
  type SaveIntent,
  type SkipReason
} from '@jobfeed/shared';
import { error, json } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import { changeJobStatus } from '$lib/server/services/jobsService';
import { ensureWorkspace } from '$lib/server/workspace/resolveWorkspace';
import type { RequestHandler } from './$types';

const ALLOWED_STATUSES: readonly JobStatus[] = [
  'new',
  'saved',
  'applied',
  'interview',
  'offer',
  'rejected',
  'hidden'
];

export const PATCH: RequestHandler = async ({ params, request, platform, cookies, url }) => {
  const env = getEnv(platform);
  const jobId = Number(params.id);

  if (!Number.isInteger(jobId) || jobId <= 0) {
    throw error(400, 'Некоректний ідентифікатор вакансії');
  }

  const body = (await request.json().catch(() => null)) as {
    status?: string;
    skipReason?: string | null;
    saveIntent?: string | null;
    notes?: string | null;
    contact?: string | null;
    followUpAt?: string | number | null;
    interviewStage?: string | null;
    relatedJobIds?: unknown;
  } | null;

  if (
    !body ||
    (body.status === undefined &&
      body.skipReason === undefined &&
      body.saveIntent === undefined &&
      body.notes === undefined &&
      body.contact === undefined &&
      body.followUpAt === undefined &&
      body.interviewStage === undefined)
  ) {
    throw error(400, 'Передайте хоча б одне поле для оновлення');
  }

  let validatedStatus: JobStatus | undefined;
  if (body.status !== undefined) {
    if (!(ALLOWED_STATUSES as readonly string[]).includes(body.status)) {
      throw error(400, 'Некоректний статус вакансії');
    }
    validatedStatus = body.status as JobStatus;
  }

  let validatedSkipReason: SkipReason | null | undefined;
  if (body.skipReason !== undefined) {
    if (body.skipReason === null) {
      validatedSkipReason = null;
    } else if ((SKIP_REASONS as readonly string[]).includes(body.skipReason)) {
      validatedSkipReason = body.skipReason as SkipReason;
    } else {
      throw error(400, 'Некоректна причина скіпу');
    }
  }

  let validatedSaveIntent: SaveIntent | null | undefined;
  if (body.saveIntent !== undefined) {
    if (body.saveIntent === null) {
      validatedSaveIntent = null;
    } else if ((SAVE_INTENTS as readonly string[]).includes(body.saveIntent)) {
      validatedSaveIntent = body.saveIntent as SaveIntent;
    } else {
      throw error(400, 'Некоректний намір збереження');
    }
  }

  let validatedRelatedJobIds: number[] | undefined;
  if (Array.isArray(body.relatedJobIds)) {
    const clean = Array.from(
      new Set(
        body.relatedJobIds
          .map((item) => Number(item))
          .filter((id) => Number.isInteger(id) && id > 0 && id !== jobId)
      )
    ).slice(0, 10);
    if (clean.length > 0) {
      validatedRelatedJobIds = clean;
    }
  }

  let validatedFollowUpAt: Date | null | undefined;
  if (body.followUpAt !== undefined) {
    if (body.followUpAt === null || body.followUpAt === '') {
      validatedFollowUpAt = null;
    } else {
      const parsed = new Date(body.followUpAt);
      if (Number.isNaN(parsed.getTime())) {
        throw error(400, 'Некоректна дата follow-up');
      }
      validatedFollowUpAt = parsed;
    }
  }

  let validatedInterviewStage: InterviewStage | null | undefined;
  if (body.interviewStage !== undefined) {
    if (body.interviewStage === null || body.interviewStage === '') {
      validatedInterviewStage = null;
    } else if ((INTERVIEW_STAGES as readonly string[]).includes(body.interviewStage)) {
      validatedInterviewStage = body.interviewStage as InterviewStage;
    } else {
      throw error(400, 'Некоректний етап співбесіди');
    }
  }

  const workspace = await ensureWorkspace(env.DB, cookies, url.protocol === 'https:');

  const updated = await changeJobStatus(
    env.DB,
    jobId,
    {
      status: validatedStatus,
      skipReason: validatedSkipReason,
      saveIntent: validatedSaveIntent,
      notes: body.notes,
      contact: body.contact,
      followUpAt: validatedFollowUpAt,
      interviewStage: validatedInterviewStage,
      relatedJobIds: validatedRelatedJobIds
    },
    workspace.id
  );

  if (!updated) {
    throw error(404, 'Вакансію не знайдено');
  }

  return json({ ok: true, job: updated });
};
