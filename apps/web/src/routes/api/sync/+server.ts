import { json } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import { getRecentSyncRuns, triggerManualSync } from '$lib/server/services/syncService';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ platform }) => {
  const env = getEnv(platform);
  const result = await triggerManualSync(env);
  return json(result);
};

export const GET: RequestHandler = async ({ url, platform }) => {
  const env = getEnv(platform);
  const sinceRaw = Number(url.searchParams.get('since') ?? '0');
  const sinceMs = Number.isFinite(sinceRaw) && sinceRaw > 0 ? sinceRaw : Date.now() - 60_000;
  const result = await getRecentSyncRuns(env.DB, sinceMs);
  return json(result);
};
