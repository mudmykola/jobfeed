import { getEnv } from '$lib/server/platform/getEnv';
import { parseProfileCookie } from '$lib/server/profile/parseProfileCookie';
import { loadDashboardData } from '$lib/server/services/jobsService';
import { parseFiltersFromUrl } from '$lib/stores/jobsFilter.svelte';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, platform, cookies }) => {
  const env = getEnv(platform);
  const profile = parseProfileCookie(cookies);
  const filters = parseFiltersFromUrl(url);
  const dashboard = await loadDashboardData(env.DB, filters, profile);

  return {
    ...dashboard,
    filters,
    profile
  };
};
