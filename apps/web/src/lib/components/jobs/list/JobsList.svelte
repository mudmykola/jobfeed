<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    computeSavedAging,
    findFreshBoundaryIndex,
    type FreshnessLevel,
    type JobRecord,
    type JobSort,
    type JobStatus,
    type PresetFilterSnapshot,
    type ShieldFilterSummary,
    type SkipNudge,
    type SourceSlug,
    type StackPreset,
    type UnseenSummary
  } from '@jobfeed/shared';
  import {
    ArrowRight,
    Bookmark,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Flame,
    Keyboard,
    Trash2
  } from 'lucide-svelte';
  import BrandLoader from '$lib/components/ui/loader/BrandLoader.svelte';
  import Select from '$lib/components/ui/select/Select.svelte';
  import { useI18n } from '$lib/i18n';
  import type { MarkAllSeenUndoSnapshot } from '$lib/stores/visitWatermark.svelte';
  import JobCard from '../card/JobCard.svelte';
  import JobsListSkeleton from '../skeleton/JobsListSkeleton.svelte';
  import JobsCompactSection from './JobsCompactSection.svelte';
  import JobsEmptyState from './JobsEmptyState.svelte';
  import JobsFreshBanner from './JobsFreshBanner.svelte';
  import JobsInboxZeroHub from './JobsInboxZeroHub.svelte';
  import JobsPagination from './JobsPagination.svelte';
  import JobsPresetsBar, { type FilterChipRemoveAction } from './JobsPresetsBar.svelte';
  import JobsShieldBanner from './JobsShieldBanner.svelte';
  import SkipNudgeBanner from './SkipNudgeBanner.svelte';

  const PROCESSED_STATUS_SET = new Set<JobStatus>(['applied', 'interview', 'offer', 'rejected']);
  const STALE_CUTOFF_MS = 7 * 24 * 60 * 60 * 1000;

  interface Props {
    items: JobRecord[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    sort: JobSort;
    statusFilter: JobStatus | 'all';
    hasProfile: boolean;
    filterState: PresetFilterSnapshot;
    pendingPresetId?: string | null;
    isLast24hActive?: boolean;
    savedCount?: number;
    medianSalaryUsd?: number | null;
    activeSourcesCount?: number;
    sourcesCount?: number;
    lastRunAt?: Date | null;
    cleaningExpired?: boolean;
    focusedIndex: number;
    selectedJobId?: number | null;
    busyJobId: number | null;
    exitingJobIds?: ReadonlySet<number>;
    activeSkipNudge?: SkipNudge | null;
    nudgeBusy?: boolean;
    hasActiveFilters: boolean;
    unseenSummary: UnseenSummary;
    watermarkMs: number;
    undoSnapshot: MarkAllSeenUndoSnapshot | null;
    onlyNewActive?: boolean;
    shieldSummary?: ShieldFilterSummary;
    showShielded?: boolean;
    isFiltering?: boolean;
    showSkeleton?: boolean;
    getJobFreshness?: (job: JobRecord) => FreshnessLevel;
    onSelect: (job: JobRecord) => void;
    onStatusChange: (jobId: number, status: JobStatus) => void;
    onMarkJobRead?: (jobId: number) => void;
    onAcceptSkipNudge?: (nudge: SkipNudge) => void;
    onDismissSkipNudge?: (nudge: SkipNudge) => void;
    onToggleShowShielded?: () => void;
    onTagClick: (tag: string) => void;
    onSortChange: (nextSort: JobSort) => void;
    onPresetSelect: (preset: StackPreset) => void;
    onToggleShortlist?: () => void;
    onOpenSkipped?: () => void;
    onCleanupExpiredSaved?: (jobIds: number[]) => void;
    onRemoveFilterChip: (action: FilterChipRemoveAction) => void;
    onToggleOnlyNew?: () => void;
    onMarkAllSeen?: () => void;
    onUndoMarkAllSeen?: () => void;
    onSelectFreshSource?: (source: SourceSlug) => void;
    onPageChange: (nextPage: number) => void;
    onPageSizeChange: (nextSize: number) => void;
    onResetFilters: () => void;
    onOpenShortcuts: () => void;
    quickStartSlot?: Snippet;
  }

  let {
    items,
    total,
    page,
    pageSize,
    totalPages,
    sort,
    statusFilter,
    hasProfile,
    filterState,
    pendingPresetId = null,
    isLast24hActive = false,
    savedCount = 0,
    medianSalaryUsd = null,
    activeSourcesCount = 0,
    sourcesCount = 0,
    lastRunAt = null,
    cleaningExpired = false,
    focusedIndex,
    selectedJobId = null,
    busyJobId,
    exitingJobIds = new Set<number>(),
    activeSkipNudge = null,
    nudgeBusy = false,
    hasActiveFilters,
    unseenSummary,
    watermarkMs,
    undoSnapshot,
    onlyNewActive = false,
    shieldSummary,
    showShielded = false,
    isFiltering = false,
    showSkeleton = false,
    getJobFreshness,
    onSelect,
    onStatusChange,
    onMarkJobRead,
    onAcceptSkipNudge,
    onDismissSkipNudge,
    onToggleShowShielded,
    onTagClick,
    onSortChange,
    onPresetSelect,
    onToggleShortlist,
    onOpenSkipped,
    onCleanupExpiredSaved,
    onRemoveFilterChip,
    onToggleOnlyNew,
    onMarkAllSeen,
    onUndoMarkAllSeen,
    onSelectFreshSource,
    onPageChange,
    onPageSizeChange,
    onResetFilters,
    onOpenShortcuts,
    quickStartSlot
  }: Props = $props();

  const i18n = useI18n();

  const useAdaptiveSections = $derived(statusFilter === 'all' && !onlyNewActive);

  const focusedJobId = $derived(
    focusedIndex >= 0 && focusedIndex < items.length ? items[focusedIndex]!.id : null
  );

  const newJobs = $derived(
    useAdaptiveSections ? items.filter((item) => item.status === 'new') : items
  );

  const savedJobsInFeed = $derived(
    useAdaptiveSections ? items.filter((item) => item.status === 'saved') : []
  );

  const processedJobsInFeed = $derived(
    useAdaptiveSections ? items.filter((item) => PROCESSED_STATUS_SET.has(item.status)) : []
  );

  const itemFreshness = $derived<FreshnessLevel[]>(
    newJobs.map((job) => (getJobFreshness ? getJobFreshness(job) : 'none'))
  );

  const firstSeenBoundaryIndex = $derived.by(() => {
    if (sort !== 'newest' || onlyNewActive) return -1;
    const idx = findFreshBoundaryIndex(itemFreshness);
    if (idx <= 0) return -1;
    return idx;
  });

  const showInboxZeroBanner = $derived(
    useAdaptiveSections && page === 1 && newJobs.length === 0 && items.length > 0
  );

  const shortlistSummary = $derived.by(() => {
    if (statusFilter !== 'saved') return null;
    let topCount = 0;
    const expiringIds: number[] = [];
    for (const job of items) {
      if (job.saveIntent === 'top') topCount += 1;
      const aging = computeSavedAging(job);
      if (aging?.isExpiring) expiringIds.push(job.id);
    }
    return { topCount, expiringIds };
  });

  function isProcessed(job: JobRecord): boolean {
    return statusFilter === 'all' && PROCESSED_STATUS_SET.has(job.status);
  }

  function isStale(job: JobRecord): boolean {
    if (statusFilter !== 'all' || PROCESSED_STATUS_SET.has(job.status)) return false;
    const newestTs = Math.max(
      new Date(job.createdAt).getTime(),
      new Date(job.publishedAt).getTime()
    );
    return Date.now() - newestTs > STALE_CUTOFF_MS;
  }
</script>

<div id="jobs-feed-top" class="jobs-list min-w-0 flex-1 space-y-3 scroll-mt-[76px]">
  <div class="jobs-list__header flex flex-wrap items-center justify-between gap-2 px-0.5">
    <div class="jobs-list__title-group flex items-center gap-2">
      <h1 class="jobs-list__title text-sm font-semibold text-primary">{i18n.m.feed.title}</h1>
      <span class="jobs-list__count font-mono tabular-nums text-xs text-text-muted">
        ({total})
      </span>
      {#if isFiltering}
        <span class="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-2 py-0.5 text-[10.5px] font-medium text-accent">
          <BrandLoader variant="bars" size="xs" label={i18n.m.feed.updatingLabel} />
          <span>{i18n.m.common.updating}</span>
        </span>
      {/if}
    </div>

    <div class="jobs-list__controls flex flex-wrap items-center gap-2">
      {#if totalPages > 1}
        <div
          class="jobs-list__mini-pager inline-flex items-center rounded-control border border-border-subtle bg-surface"
          aria-label={i18n.m.feed.quickPagerAria}
        >
          <button
            type="button"
            disabled={page <= 1}
            onclick={() => onPageChange(page - 1)}
            aria-label={i18n.m.feed.prevPage}
            class="jobs-list__mini-prev inline-flex h-8 w-7 items-center justify-center text-secondary hover:bg-surface-hover hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft class="h-3.5 w-3.5" />
          </button>
          <span class="jobs-list__mini-status px-1.5 font-mono tabular-nums text-[11px] text-secondary">
            <strong class="text-primary">{page}</strong>/{totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onclick={() => onPageChange(page + 1)}
            aria-label={i18n.m.feed.nextPage}
            class="jobs-list__mini-next inline-flex h-8 w-7 items-center justify-center text-secondary hover:bg-surface-hover hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight class="h-3.5 w-3.5" />
          </button>
        </div>
      {/if}

      <button
        type="button"
        onclick={onOpenShortcuts}
        title={i18n.m.feed.shortcutsTitle}
        class="jobs-list__shortcuts-btn hidden h-8 items-center gap-1 rounded-control border border-border-subtle bg-surface px-2 text-xs text-secondary transition-colors hover:bg-surface-hover hover:text-primary sm:inline-flex cursor-pointer"
      >
        <Keyboard class="h-3.5 w-3.5" />
        <span class="font-mono text-[11px]">?</span>
      </button>

      <div class="jobs-list__sort flex items-center gap-2">
        <label for="jobs-sort" class="jobs-list__sort-label hidden text-xs text-secondary sm:inline">
          {i18n.m.feed.sortLabel}
        </label>
        <Select
          id="jobs-sort"
          value={sort}
          onchange={(e) => onSortChange((e.currentTarget as HTMLSelectElement).value as JobSort)}
          class="jobs-list__sort-select h-8 w-auto min-w-[155px] text-xs"
        >
          <option value="newest">{i18n.m.feed.sortNewest}</option>
          {#if hasProfile}
            <option value="relevance">{i18n.m.feed.sortRelevance}</option>
          {/if}
          <option value="salary">{i18n.m.feed.sortSalary}</option>
        </Select>
      </div>
    </div>
  </div>

  <JobsPresetsBar
    {filterState}
    {hasProfile}
    {pendingPresetId}
    {isLast24hActive}
    {savedCount}
    {onToggleShortlist}
    {onPresetSelect}
    onRemoveChip={onRemoveFilterChip}
    onResetAll={onResetFilters}
  />

  {#if statusFilter === 'saved' && shortlistSummary}
    <div class="shortlist-triage-bar flex flex-wrap items-center justify-between gap-2 rounded-card border border-sky-500/30 bg-sky-500/8 px-3 py-2 text-xs">
      <div class="flex flex-wrap items-center gap-2 text-secondary">
        <span class="inline-flex items-center gap-1.5 font-medium text-sky-200">
          <Bookmark class="h-3.5 w-3.5 text-sky-400" />
          <span>{i18n.m.shortlist.barTitle}</span>
        </span>
        <span class="text-border-strong">·</span>
        <span class="text-[11px] text-text-muted">
          {i18n.m.shortlist.sortPrefix}
          <strong class="text-secondary">{i18n.m.shortlist.sortOrder}</strong>
        </span>
        {#if shortlistSummary.topCount > 0}
          <span class="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/12 px-1.5 py-0.5 font-mono text-[10.5px] text-amber-300">
            <Flame class="h-2.5 w-2.5" />
            <span>{i18n.fmt(i18n.m.shortlist.topBadge, { count: shortlistSummary.topCount })}</span>
          </span>
        {/if}
      </div>

      <div class="flex items-center gap-2">
        {#if shortlistSummary.expiringIds.length > 0 && onCleanupExpiredSaved}
          <button
            type="button"
            disabled={cleaningExpired}
            onclick={() => onCleanupExpiredSaved(shortlistSummary.expiringIds)}
            class="inline-flex h-7 items-center gap-1.5 rounded-control border border-rose-500/40 bg-rose-500/15 px-2.5 text-[11px] font-medium text-rose-200 transition-colors hover:bg-rose-500/25 disabled:opacity-50 cursor-pointer"
          >
            <Trash2 class="h-3 w-3" />
            <span>
              {i18n.fmt(i18n.m.shortlist.cleanExpired, { count: shortlistSummary.expiringIds.length })}
            </span>
          </button>
        {/if}
        <a
          href="/tracker?tab=board"
          class="inline-flex h-7 items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary"
        >
          <span>{i18n.m.shortlist.kanbanLink}</span>
          <ArrowRight class="h-3 w-3" />
        </a>
      </div>
    </div>
  {/if}

  {#if quickStartSlot}
    {@render quickStartSlot()}
  {/if}

  <JobsFreshBanner
    {unseenSummary}
    {watermarkMs}
    {onlyNewActive}
    selectedSources={filterState.sources}
    {undoSnapshot}
    {onToggleOnlyNew}
    {onMarkAllSeen}
    {onUndoMarkAllSeen}
    onSelectSource={onSelectFreshSource}
  />

  {#if shieldSummary && onToggleShowShielded}
    <JobsShieldBanner
      summary={shieldSummary}
      {showShielded}
      {onToggleShowShielded}
    />
  {/if}

  {#if activeSkipNudge && onAcceptSkipNudge && onDismissSkipNudge}
    <SkipNudgeBanner
      nudge={activeSkipNudge}
      busy={nudgeBusy}
      onAccept={onAcceptSkipNudge}
      onDismiss={onDismissSkipNudge}
    />
  {/if}

  {#if showSkeleton}
    <JobsListSkeleton count={Math.min(6, pageSize)} />
  {:else if items.length === 0}
    <JobsEmptyState {hasActiveFilters} onReset={onResetFilters} />
  {:else}
    <div
      class="jobs-list__items content-reveal--lift space-y-2.5 transition-opacity duration-150 {isFiltering ? 'opacity-70 pointer-events-none' : 'opacity-100'}"
    >
      {#if showInboxZeroBanner}
        <div
          class="jobs-inbox-zero flex flex-wrap items-center justify-between gap-2.5 rounded-card border border-emerald-500/25 bg-emerald-500/[0.06] px-3.5 py-2.5"
        >
          <div class="flex min-w-0 items-center gap-2.5">
            <span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-500/35 bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 class="h-4 w-4" />
            </span>
            <div class="min-w-0">
              <p class="text-xs font-semibold text-primary">{i18n.m.feed.inboxZeroTitle}</p>
              <p class="text-[11px] text-secondary">
                {savedJobsInFeed.length > 0
                  ? i18n.m.feed.inboxZeroDesc
                  : i18n.m.feed.inboxZeroDescNoSaved}
              </p>
            </div>
          </div>

          <div class="flex shrink-0 items-center gap-1.5">
            {#if savedCount > 0 && onToggleShortlist}
              <button
                type="button"
                onclick={onToggleShortlist}
                class="inline-flex h-7 items-center gap-1.5 rounded-control border border-sky-500/35 bg-sky-500/12 px-2.5 text-[11px] font-medium text-sky-400 transition-colors hover:bg-sky-500/22 cursor-pointer"
              >
                <Bookmark class="h-3 w-3" />
                <span>{i18n.m.shortlist.chipLabel} ({savedCount})</span>
              </button>
            {/if}
            <a
              href="/tracker"
              class="inline-flex h-7 items-center gap-1 rounded-control border border-border-subtle bg-surface px-2.5 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary"
            >
              <span>{i18n.m.feed.inboxZeroDashboardBtn}</span>
              <ArrowRight class="h-3 w-3" />
            </a>
          </div>
        </div>
      {/if}

      {#each newJobs as job, idx (job.id)}
        {#if firstSeenBoundaryIndex === idx}
          <div
            class="jobs-list__divider jobs-list__divider--seen flex items-center gap-3 py-1"
            role="separator"
          >
            <span class="h-px flex-1 bg-border-subtle"></span>
            <span class="jobs-list__divider-label text-[10.5px] font-medium uppercase tracking-wider text-text-muted">
              {i18n.m.feed.dividerSeen}
            </span>
            <span class="h-px flex-1 bg-border-subtle"></span>
          </div>
        {/if}

        <JobCard
          {job}
          active={focusedJobId === job.id}
          selected={selectedJobId === job.id}
          exiting={exitingJobIds.has(job.id)}
          freshness={itemFreshness[idx]}
          isProcessed={isProcessed(job)}
          isStale={isStale(job)}
          searchQuery={filterState.q}
          {medianSalaryUsd}
          busy={busyJobId === job.id}
          {onSelect}
          {onStatusChange}
          onMarkRead={onMarkJobRead}
          {onTagClick}
        />
      {/each}

      {#if savedJobsInFeed.length > 0}
        <JobsCompactSection
          variant="saved"
          jobs={savedJobsInFeed}
          totalCount={savedCount}
          defaultMode={newJobs.length === 0 ? 'preview' : 'collapsed'}
          {focusedJobId}
          {selectedJobId}
          {busyJobId}
          {exitingJobIds}
          {onSelect}
          {onStatusChange}
          onExternalOpen={onMarkJobRead}
          onOpenFullShortlist={onToggleShortlist}
        />
      {/if}

      {#if processedJobsInFeed.length > 0}
        <JobsCompactSection
          variant="processed"
          jobs={processedJobsInFeed}
          defaultMode={newJobs.length === 0 && savedJobsInFeed.length === 0 ? 'preview' : 'collapsed'}
          {focusedJobId}
          {selectedJobId}
          {busyJobId}
          {exitingJobIds}
          {onSelect}
          {onStatusChange}
          onExternalOpen={onMarkJobRead}
        />
      {/if}

      {#if showInboxZeroBanner}
        <JobsInboxZeroHub
          {activeSourcesCount}
          {sourcesCount}
          {lastRunAt}
          {hasActiveFilters}
          {shieldSummary}
          {showShielded}
          processedJobs={processedJobsInFeed}
          {onToggleShowShielded}
          {onResetFilters}
          {onOpenSkipped}
          onSelectJob={onSelect}
        />
      {/if}
    </div>

    <JobsPagination
      {page}
      {pageSize}
      {totalPages}
      {total}
      {onPageChange}
      {onPageSizeChange}
    />
  {/if}
</div>
