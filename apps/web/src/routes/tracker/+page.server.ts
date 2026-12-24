import {
  SOURCE_SLUGS,
  type AnalyticsPeriod,
  type AnalyticsSegment,
  type SourceSlug
} from '@jobfeed/shared';
import { getEnv } from '$lib/server/platform/getEnv';
import { parseProfileCookie } from '$lib/server/profile/parseProfileCookie';
import { loadTrackerPageData } from '$lib/server/services/jobsService';
import type { PageServerLoad } from './$types';

const VALID_VIEWS = new Set(['board', 'analytics']);
const VALID_TABS = new Set(['stacks', 'salary', 'market', 'funnel']);
const VALID_SEGMENTS = new Set(['all', 'profile', 'tracker']);
const VALID_PERIODS = new Set(['7d', '30d', 'all']);
const VALID_SOURCES = new Set<string>(['all', ...SOURCE_SLUGS]);

export const load: PageServerLoad = async ({ platform, cookies, url }) => {
  const env = getEnv(platform);
  const profile = parseProfileCookie(cookies);
  const payload = await loadTrackerPageData(env.DB, profile);

  const rawView = url.searchParams.get('view') ?? '';
  const rawTab = url.searchParams.get('tab') ?? '';
  const rawSegment = url.searchParams.get('segment') ?? '';
  const rawSource = url.searchParams.get('source') ?? '';
  const rawPeriod = url.searchParams.get('period') ?? '';

  return {
    ...payload,
    profile,
    initialUi: {
      view: (VALID_VIEWS.has(rawView) ? rawView : 'analytics') as 'board' | 'analytics',
      tab: (VALID_TABS.has(rawTab) ? rawTab : 'stacks') as
        | 'stacks'
        | 'salary'
        | 'market'
        | 'funnel',
      segment: (VALID_SEGMENTS.has(rawSegment) ? rawSegment : 'all') as AnalyticsSegment,
      source: (VALID_SOURCES.has(rawSource) ? rawSource : 'all') as SourceSlug | 'all',
      period: (VALID_PERIODS.has(rawPeriod) ? rawPeriod : 'all') as AnalyticsPeriod
    }
  };
};
