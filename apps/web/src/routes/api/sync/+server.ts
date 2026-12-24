import { SOURCE_SLUGS, type SourceSlug } from '@jobfeed/shared';
import { json } from '@sveltejs/kit';
import { getEnv } from '$lib/server/platform/getEnv';
import { getRecentSyncRuns, triggerManualSync } from '$lib/server/services/syncService';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, platform }) => {
  const env = getEnv(platform);
  let targetSource: SourceSlug | undefined;

  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      const body = (await request.json()) as { source?: unknown };
      if (
        typeof body.source === 'string' &&
        (SOURCE_SLUGS as readonly string[]).includes(body.source)
      ) {
        targetSource = body.source as SourceSlug;
      }
    } catch {
      // Empty or non-JSON body defaults to syncing all active sources
    }
  }

  const result = await triggerManualSync(env, targetSource);
  return json(result);
};

export const GET: RequestHandler = async ({ url, platform }) => {
  const env = getEnv(platform);
  const sinceRaw = Number(url.searchParams.get('since') ?? '0');
  const sinceMs = Number.isFinite(sinceRaw) && sinceRaw > 0 ? sinceRaw : Date.now() - 60_000;
  const result = await getRecentSyncRuns(env.DB, sinceMs);
  return json(result);
};
