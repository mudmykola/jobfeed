import { createDb, getWorkspaceUiPrefs } from '@jobfeed/db';
import { sanitizeTrackerUiPrefs, type AnalyticsPeriod, type TrackerUiPrefs } from '@jobfeed/shared';
import { getEnv } from '$lib/server/platform/getEnv';
import { loadTrackerPageData } from '$lib/server/services/jobsService';
import type { PageServerLoad } from './$types';

export type TrackerMainTab = 'overview' | 'funnel' | 'sources' | 'summary' | 'board';

const VALID_TABS = new Set<string>(['overview', 'funnel', 'sources', 'summary', 'board']);
const VALID_PERIODS = new Set<string>(['7d', '30d', 'all']);

export const load: PageServerLoad = async ({ platform, url, parent, cookies }) => {
  const env = getEnv(platform);
  const { profile, workspace } = await parent();
  const payload = await loadTrackerPageData(env.DB, profile, workspace?.id ?? null);

  let cookiePrefs: TrackerUiPrefs = {};
  const rawPrefsCookie = cookies.get('jobfeed_tracker_prefs');
  if (rawPrefsCookie) {
    try {
      cookiePrefs = sanitizeTrackerUiPrefs(JSON.parse(rawPrefsCookie));
    } catch {
      cookiePrefs = {};
    }
  }

  let dbPrefs: TrackerUiPrefs = {};
  if (workspace) {
    dbPrefs = await getWorkspaceUiPrefs(createDb(env.DB), workspace.id);
  }

  const initialTrackerPrefs = sanitizeTrackerUiPrefs({ ...dbPrefs, ...cookiePrefs });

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
    workspace,
    initialTrackerPrefs,
    initialUi: {
      tab: initialTab,
      period: (VALID_PERIODS.has(rawPeriod) ? rawPeriod : '30d') as AnalyticsPeriod
    }
  };
};
