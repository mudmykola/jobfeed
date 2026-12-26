import type {
  JobSort,
  JobStatus,
  SourceSlug,
  TagMatchMode,
  WorkFormat
} from '@jobfeed/shared';
export { parseFiltersFromUrl } from '$lib/utils/filters/parseFiltersFromUrl';

export interface JobsFilterState {
  q: string;
  sources: SourceSlug[];
  tags: string[];
  tagMode: TagMatchMode;
  experienceMax: number | null;
  workFormat: WorkFormat;
  salaryMin: number;
  status: JobStatus | 'all';
  sort: JobSort;
  minScore: number | null;
  since: number | null;
  day: string | null;
  showShielded: boolean;
  page: number;
  pageSize: number;
}

export function createJobsFilterState(initial?: Partial<JobsFilterState>) {
  let state = $state<JobsFilterState>({
    q: initial?.q ?? '',
    sources: initial?.sources ?? [],
    tags: initial?.tags ?? [],
    tagMode: initial?.tagMode ?? 'any',
    experienceMax: initial?.experienceMax ?? null,
    workFormat: initial?.workFormat ?? 'all',
    salaryMin: initial?.salaryMin ?? 0,
    status: initial?.status ?? 'all',
    sort: initial?.sort ?? 'newest',
    minScore: initial?.minScore ?? null,
    since: initial?.since ?? null,
    day: initial?.day ?? null,
    showShielded: initial?.showShielded ?? false,
    page: initial?.page ?? 1,
    pageSize: initial?.pageSize ?? 12
  });

  function syncFrom(next: Partial<JobsFilterState>) {
    state.q = next.q ?? '';
    state.sources = next.sources ?? [];
    state.tags = next.tags ?? [];
    state.tagMode = next.tagMode ?? 'any';
    state.experienceMax = next.experienceMax ?? null;
    state.workFormat = next.workFormat ?? 'all';
    state.salaryMin = next.salaryMin ?? 0;
    state.status = next.status ?? 'all';
    state.sort = next.sort ?? 'newest';
    state.minScore = next.minScore ?? null;
    state.since = next.since ?? null;
    state.day = next.day ?? null;
    state.showShielded = next.showShielded ?? false;
    state.page = next.page ?? 1;
    state.pageSize = next.pageSize ?? 12;
  }

  function toSearchParams(defaultSort: JobSort = 'newest'): URLSearchParams {
    const params = new URLSearchParams();
    if (state.q.trim()) params.set('q', state.q.trim());
    if (state.sources.length > 0) params.set('sources', state.sources.join(','));
    if (state.tags.length > 0) {
      params.set('tags', state.tags.join(','));
      if (state.tagMode === 'all') params.set('tagMode', 'all');
    }
    if (state.experienceMax !== null) params.set('exp', String(state.experienceMax));
    if (state.workFormat !== 'all') params.set('format', state.workFormat);
    if (state.salaryMin > 0) params.set('salaryMin', String(state.salaryMin));
    if (state.status !== 'all') params.set('status', state.status);
    if (state.sort !== defaultSort) params.set('sort', state.sort);
    if (state.minScore !== null && state.minScore > 0) {
      params.set('minScore', String(state.minScore));
    }
    if (state.since !== null && state.since > 0) {
      params.set('since', String(state.since));
    }
    if (state.day) {
      params.set('day', state.day);
    }
    if (state.showShielded) {
      params.set('showShielded', '1');
    }
    if (state.pageSize !== 12) params.set('pageSize', String(state.pageSize));
    if (state.page > 1) params.set('page', String(state.page));
    return params;
  }

  function reset() {
    syncFrom({});
  }

  const activeFilterCount = $derived.by(() => {
    let count = 0;
    if (state.q.trim()) count += 1;
    if (state.sources.length > 0) count += state.sources.length;
    if (state.tags.length > 0) count += state.tags.length;
    if (state.experienceMax !== null) count += 1;
    if (state.workFormat !== 'all') count += 1;
    if (state.salaryMin > 0) count += 1;
    if (state.status !== 'all') count += 1;
    if (state.minScore !== null && state.minScore > 0) count += 1;
    if (state.day) count += 1;
    return count;
  });

  return {
    get state() {
      return state;
    },
    get activeFilterCount() {
      return activeFilterCount;
    },
    syncFrom,
    toSearchParams,
    reset
  };
}
