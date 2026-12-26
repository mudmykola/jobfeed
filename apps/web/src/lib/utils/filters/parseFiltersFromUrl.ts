import {
  SOURCE_SLUGS,
  type JobSort,
  type JobStatus,
  type JobsFilterParams,
  type SourceSlug,
  type TagMatchMode,
  type WorkFormat
} from '@jobfeed/shared';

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

  const dayRaw = url.searchParams.get('day')?.trim() ?? '';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(dayRaw) ? dayRaw : null;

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
    day,
    showShielded,
    page,
    pageSize
  };
}
