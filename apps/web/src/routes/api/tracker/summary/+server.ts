import { createDb, getTrackerAnnualSummary } from '@jobfeed/db';
import type { AnnualSummaryYear } from '@jobfeed/shared';
import { json } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import { resolveCurrentWorkspace } from '$lib/server/workspace/resolveWorkspace';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, platform, cookies }) => {
  const env = getEnv(platform);
  const rawYear = url.searchParams.get('year')?.trim() ?? '';

  let year: AnnualSummaryYear = new Date().getUTCFullYear();
  if (rawYear === 'all') {
    year = 'all';
  } else if (/^\d{4}$/.test(rawYear)) {
    const parsed = Number(rawYear);
    if (parsed >= 2020 && parsed <= 2100) {
      year = parsed;
    }
  }

  const { workspace, profile } = await resolveCurrentWorkspace(env.DB, cookies);
  const db = createDb(env.DB);

  const summary = await getTrackerAnnualSummary(db, {
    workspaceId: workspace?.id ?? null,
    profile,
    year
  });

  return json(summary);
};
