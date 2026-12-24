import type { JobStatus } from '@jobfeed/shared';
import { error, json } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import { changeJobStatus } from '$lib/server/services/jobsService';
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

export const PATCH: RequestHandler = async ({ params, request, platform }) => {
  const env = getEnv(platform);
  const jobId = Number(params.id);

  if (!Number.isInteger(jobId) || jobId <= 0) {
    throw error(400, 'Некоректний ідентифікатор вакансії');
  }

  const body = (await request.json().catch(() => null)) as {
    status?: string;
    notes?: string | null;
    contact?: string | null;
  } | null;

  if (
    !body ||
    (body.status === undefined && body.notes === undefined && body.contact === undefined)
  ) {
    throw error(400, 'Передайте status, notes або contact для оновлення');
  }

  let validatedStatus: JobStatus | undefined;
  if (body.status !== undefined) {
    if (!(ALLOWED_STATUSES as readonly string[]).includes(body.status)) {
      throw error(400, 'Некоректний статус вакансії');
    }
    validatedStatus = body.status as JobStatus;
  }

  const updated = await changeJobStatus(env.DB, jobId, {
    status: validatedStatus,
    notes: body.notes,
    contact: body.contact
  });

  if (!updated) {
    throw error(404, 'Вакансію не знайдено');
  }

  return json({ ok: true, job: updated });
};
