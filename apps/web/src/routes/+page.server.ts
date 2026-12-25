import { getEnv } from '$lib/server/platform/getEnv';
import { loadDashboardData } from '$lib/server/services/jobsService';
import { parseFiltersFromUrl } from '$lib/stores/jobsFilter.svelte';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, platform, parent }) => {
  const env = getEnv(platform);
  const { profile, workspace } = await parent();
  const filters = parseFiltersFromUrl(url);
  const dashboard = await loadDashboardData(env.DB, filters, profile, workspace?.id ?? null);

  return {
    ...dashboard,
    filters,
    profile,
    workspace
  };
};
