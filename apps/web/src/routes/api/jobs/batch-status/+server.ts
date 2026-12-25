import { SKIP_REASONS, type JobStatus, type SkipReason } from '@jobfeed/shared';
import { error, json } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import { batchChangeJobStatus } from '$lib/server/services/jobsService';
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

export const POST: RequestHandler = async ({ request, platform, cookies, url }) => {
  const env = getEnv(platform);
  const body = (await request.json().catch(() => null)) as {
    jobIds?: unknown;
    status?: string;
    skipReason?: string | null;
  } | null;

  if (!body || !Array.isArray(body.jobIds) || typeof body.status !== 'string') {
    throw error(400, 'Передайте масив jobIds та цільовий status');
  }

  if (!(ALLOWED_STATUSES as readonly string[]).includes(body.status)) {
    throw error(400, 'Некоректний статус вакансії');
  }

  const jobIds = Array.from(
    new Set(
      body.jobIds
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0)
    )
  ).slice(0, 50);

  if (jobIds.length === 0) {
    throw error(400, 'Список jobIds порожній');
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

  const workspace = await ensureWorkspace(env.DB, cookies, url.protocol === 'https:');
  const updatedCount = await batchChangeJobStatus(
    env.DB,
    jobIds,
    {
      status: body.status as JobStatus,
      ...(validatedSkipReason !== undefined ? { skipReason: validatedSkipReason } : {})
    },
    workspace.id
  );

  return json({ ok: true, updatedCount });
};
