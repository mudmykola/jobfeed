import type {
  JobSort,
  JobStatus,
  JobsFilterParams,
  SourceSlug,
  TagMatchMode,
  WorkFormat
} from '@jobfeed/shared';
import { SOURCE_SLUGS } from '@jobfeed/shared';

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

export function parseFiltersFromUrl(url: URL): JobsFilterParams {
  const q = url.searchParams.get('q')?.trim() || undefined;

  const sourcesRaw = url.searchParams.get('sources');
  const sources = sourcesRaw
    ? sourcesRaw
        .split(',')
        .map((s) => s.trim())
        .filter((s): s is SourceSlug => (SOURCE_SLUGS as readonly string[]).includes(s))
    : undefined;

  const tagsRaw = url.searchParams.get('tags');
  const tags = tagsRaw
    ? tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : undefined;

  const tagModeRaw = url.searchParams.get('tagMode');
  const tagMode: TagMatchMode = tagModeRaw === 'all' ? 'all' : 'any';

  const expRaw = url.searchParams.get('exp');
  const experienceMax =
    expRaw !== null && expRaw !== '' && Number.isFinite(Number(expRaw))
      ? Number(expRaw)
      : null;

  const formatRaw = url.searchParams.get('format');
  const workFormat: WorkFormat =
    formatRaw === 'remote' || formatRaw === 'hybrid' || formatRaw === 'office'
      ? formatRaw
      : 'all';

  const salaryRaw = url.searchParams.get('salaryMin');
  const salaryMin =
    salaryRaw !== null && salaryRaw !== '' && Number.isFinite(Number(salaryRaw))
      ? Number(salaryRaw)
      : null;

  const statusRaw = url.searchParams.get('status');
  const status: JobStatus | 'all' =
    statusRaw === 'new' ||
    statusRaw === 'saved' ||
    statusRaw === 'applied' ||
    statusRaw === 'interview' ||
    statusRaw === 'offer' ||
    statusRaw === 'rejected' ||
    statusRaw === 'hidden'
      ? statusRaw
      : 'all';

  const sortRaw = url.searchParams.get('sort');
  const sort: JobSort | undefined =
    sortRaw === 'relevance' || sortRaw === 'newest' || sortRaw === 'salary'
      ? sortRaw
      : undefined;

  const minScoreRaw = url.searchParams.get('minScore');
  const minScore =
    minScoreRaw !== null && minScoreRaw !== '' && Number.isFinite(Number(minScoreRaw))
      ? Number(minScoreRaw)
      : null;

  const sinceRaw = url.searchParams.get('since');
  const since =
    sinceRaw !== null && sinceRaw !== '' && Number.isFinite(Number(sinceRaw)) && Number(sinceRaw) > 0
      ? Math.floor(Number(sinceRaw))
      : null;

  const showShielded = url.searchParams.get('showShielded') === '1';

  const pageRaw = Number(url.searchParams.get('page') ?? '1');
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;

  const pageSizeRaw = Number(url.searchParams.get('pageSize') ?? '12');
  const pageSize =
    pageSizeRaw === 12 || pageSizeRaw === 24 || pageSizeRaw === 50 ? pageSizeRaw : 12;

  return {
    q,
    sources,
    tags,
    tagMode,
    experienceMax,
    workFormat,
    salaryMin,
    status,
    sort,
    minScore,
    since,
    showShielded,
    page,
    pageSize
  };
}
