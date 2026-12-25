import { TRACKER_STATUSES, type TrackerStatus } from '@jobfeed/shared';
import { error, json } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import { addManualJob } from '$lib/server/services/jobsService';
import { ensureWorkspace } from '$lib/server/workspace/resolveWorkspace';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, platform, cookies, url }) => {
  const env = getEnv(platform);
  const body = (await request.json().catch(() => null)) as {
    title?: string;
    company?: string;
    salaryText?: string;
    location?: string;
    url?: string;
    contact?: string;
    notes?: string;
    tags?: string[];
    status?: string;
  } | null;

  const title = body?.title?.trim() ?? '';
  const company = body?.company?.trim() ?? '';

  if (!title || !company) {
    throw error(400, 'Вкажіть назву вакансії та компанію');
  }

  const statusRaw = body?.status ?? 'saved';
  const status: TrackerStatus = (TRACKER_STATUSES as readonly string[]).includes(statusRaw)
    ? (statusRaw as TrackerStatus)
    : 'saved';

  const workspace = await ensureWorkspace(env.DB, cookies, url.protocol === 'https:');

  const created = await addManualJob(
    env.DB,
    {
      title,
      company,
      salaryText: body?.salaryText,
      location: body?.location,
      url: body?.url,
      contact: body?.contact,
      notes: body?.notes,
      tags: Array.isArray(body?.tags) ? body.tags : [],
      status
    },
    workspace.id
  );

  return json({ ok: true, job: created }, { status: 201 });
};
