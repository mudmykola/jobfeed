import type { AnalyticsPeriod } from '@jobfeed/shared';
import { getEnv } from '$lib/server/platform/getEnv';
import { parseProfileCookie } from '$lib/server/profile/parseProfileCookie';
import { loadTrackerPageData } from '$lib/server/services/jobsService';
import type { PageServerLoad } from './$types';

export type TrackerMainTab = 'overview' | 'funnel' | 'sources' | 'board';

const VALID_TABS = new Set<string>(['overview', 'funnel', 'sources', 'board']);
const VALID_PERIODS = new Set<string>(['7d', '30d', 'all']);

export const load: PageServerLoad = async ({ platform, cookies, url }) => {
  const env = getEnv(platform);
  const profile = parseProfileCookie(cookies);
  const payload = await loadTrackerPageData(env.DB, profile);

  const rawView = url.searchParams.get('view') ?? '';
  const rawTab = url.searchParams.get('tab') ?? '';
  const rawPeriod = url.searchParams.get('period') ?? '';

  let initialTab: TrackerMainTab = 'overview';
  if (rawView === 'board') {
    initialTab = 'board';
  } else if (VALID_TABS.has(rawTab)) {
    initialTab = rawTab as TrackerMainTab;
  } else if (rawTab === 'stacks' || rawTab === 'market') {
    initialTab = 'sources';
  } else if (rawTab === 'salary') {
    initialTab = 'funnel';
  }

  return {
    ...payload,
    profile,
    initialUi: {
      tab: initialTab,
      period: (VALID_PERIODS.has(rawPeriod) ? rawPeriod : '30d') as AnalyticsPeriod
    }
  };
};
