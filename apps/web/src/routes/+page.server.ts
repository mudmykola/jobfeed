import { getEnv } from '$lib/server/platform/getEnv';
import { loadDashboardData } from '$lib/server/services/jobsService';
import { parseFiltersFromUrl } from '$lib/stores/jobsFilter.svelte';
import type { PageServerLoad } from './$types';

const WATERMARK_COOKIE_NAME = 'jobfeed_watermark';

export const load: PageServerLoad = async ({ url, platform, parent, cookies }) => {
  const env = getEnv(platform);
  const { profile, workspace } = await parent();
  const filters = parseFiltersFromUrl(url);
  const dashboard = await loadDashboardData(env.DB, filters, profile, workspace?.id ?? null);

  const rawWatermark = cookies.get(WATERMARK_COOKIE_NAME);
  const parsedWatermark = rawWatermark ? Number(rawWatermark) : 0;
  const initialWatermarkMs =
    Number.isFinite(parsedWatermark) && parsedWatermark > 0 ? parsedWatermark : 0;

  return {
    ...dashboard,
    filters,
    profile,
    workspace,
    initialWatermarkMs
  };
};
