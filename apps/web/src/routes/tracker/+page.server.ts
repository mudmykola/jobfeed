import { getEnv } from '$lib/server/platform/getEnv';
import { parseProfileCookie } from '$lib/server/profile/parseProfileCookie';
import { loadTrackerPageData } from '$lib/server/services/jobsService';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ platform, cookies }) => {
  const env = getEnv(platform);
  const profile = parseProfileCookie(cookies);
  return loadTrackerPageData(env.DB, profile);
};
