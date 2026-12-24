<script lang="ts">
  import {
    STACK_PRESETS,
    type JobRecord,
    type JobSort,
    type JobStatus,
    type StackPreset
  } from '@jobfeed/shared';
  import { CheckCheck, ChevronLeft, ChevronRight, Keyboard, Sparkles } from 'lucide-svelte';
  import Select from '$lib/components/ui/select/Select.svelte';
  import JobCard from '../card/JobCard.svelte';
  import JobsEmptyState from './JobsEmptyState.svelte';
  import JobsPagination from './JobsPagination.svelte';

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
    activeTags: string[];
    activeFormat: string;
    activeMinScore: number | null;
    focusedIndex: number;
    selectedJobId?: number | null;
    busyJobId: number | null;
    hasActiveFilters: boolean;
    unseenNewCount?: number;
    onlyNewActive?: boolean;
    isJobNew?: (job: JobRecord) => boolean;
    onSelect: (job: JobRecord) => void;
    onStatusChange: (jobId: number, status: JobStatus) => void;
    onTagClick: (tag: string) => void;
    onSortChange: (nextSort: JobSort) => void;
    onPresetSelect: (preset: StackPreset) => void;
    onToggleOnlyNew?: () => void;
    onMarkAllSeen?: () => void;
    onPageChange: (nextPage: number) => void;
    onPageSizeChange: (nextSize: number) => void;
    onResetFilters: () => void;
    onOpenShortcuts: () => void;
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
    activeTags,
    activeFormat,
    activeMinScore,
    focusedIndex,
    selectedJobId = null,
    busyJobId,
    hasActiveFilters,
    unseenNewCount = 0,
    onlyNewActive = false,
    isJobNew,
    onSelect,
    onStatusChange,
    onTagClick,
    onSortChange,
    onPresetSelect,
    onToggleOnlyNew,
    onMarkAllSeen,
    onPageChange,
    onPageSizeChange,
    onResetFilters,
    onOpenShortcuts
  }: Props = $props();

  const visiblePresets = $derived(
    STACK_PRESETS.filter((preset) => !preset.requiresProfile || hasProfile)
  );

  const firstProcessedIndex = $derived.by(() => {
    if (statusFilter !== 'all') return -1;
    return items.findIndex((item) => PROCESSED_STATUS_SET.has(item.status));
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

  function isPresetActive(preset: StackPreset): boolean {
    if (onlyNewActive) return false;
    const presetTags = preset.tags ?? [];
    const sameTags =
      presetTags.length === activeTags.length &&
      presetTags.every((t) => activeTags.includes(t));
    const sameFormat = (preset.workFormat ?? 'all') === activeFormat;
    const sameScore = (preset.minScore ?? null) === activeMinScore;
    return sameTags && sameFormat && sameScore;
  }
</script>

<div id="jobs-feed-top" class="jobs-list min-w-0 flex-1 space-y-3 scroll-mt-[76px]">
  <div class="jobs-list__header flex flex-wrap items-center justify-between gap-2 px-0.5">
    <div class="jobs-list__title-group flex items-center gap-2">
      <h1 class="jobs-list__title text-sm font-semibold text-primary">Стрічка вакансій</h1>
      <span class="jobs-list__count font-mono tabular-nums text-xs text-text-muted">
        ({total})
      </span>
    </div>

    <div class="jobs-list__controls flex flex-wrap items-center gap-2">
      {#if totalPages > 1}
        <div
          class="jobs-list__mini-pager inline-flex items-center rounded-control border border-border-subtle bg-surface"
          aria-label="Швидке перемикання сторінок"
        >
          <button
            type="button"
            disabled={page <= 1}
            onclick={() => onPageChange(page - 1)}
            aria-label="Попередня сторінка"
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
            aria-label="Наступна сторінка"
            class="jobs-list__mini-next inline-flex h-8 w-7 items-center justify-center text-secondary hover:bg-surface-hover hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight class="h-3.5 w-3.5" />
          </button>
        </div>
      {/if}

      <button
        type="button"
        onclick={onOpenShortcuts}
        title="Клавіатурні шорткати (?)"
        class="jobs-list__shortcuts-btn hidden h-8 items-center gap-1 rounded-control border border-border-subtle bg-surface px-2 text-xs text-secondary transition-colors hover:bg-surface-hover hover:text-primary sm:inline-flex cursor-pointer"
      >
        <Keyboard class="h-3.5 w-3.5" />
        <span class="font-mono text-[11px]">?</span>
      </button>

      <div class="jobs-list__sort flex items-center gap-2">
        <label for="jobs-sort" class="jobs-list__sort-label hidden text-xs text-secondary sm:inline">
          Сортування:
        </label>
        <Select
          id="jobs-sort"
          value={sort}
          onchange={(e) => onSortChange((e.currentTarget as HTMLSelectElement).value as JobSort)}
          class="jobs-list__sort-select h-8 w-auto min-w-[155px] text-xs"
        >
          <option value="newest">Спочатку нові</option>
          {#if hasProfile}
            <option value="relevance">За профілем (%)</option>
          {/if}
          <option value="salary">За зарплатою</option>
        </Select>
      </div>
    </div>
  </div>

  <div class="jobs-list__presets flex flex-wrap items-center gap-1.5" role="group" aria-label="Швидкі пресети">
    {#each visiblePresets as preset}
      <button
        type="button"
        onclick={() => onPresetSelect(preset)}
        class="jobs-list__preset {isPresetActive(preset) ? 'jobs-list__preset--active border-accent bg-accent-soft text-accent' : 'border-border-subtle bg-surface text-secondary hover:border-border-strong hover:text-primary'} rounded-control border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        {preset.label}
      </button>
    {/each}
  </div>

  {#if unseenNewCount > 0 || onlyNewActive}
    <div
      class="jobs-list__new-banner flex flex-wrap items-center justify-between gap-2 rounded-card border border-emerald-500/35 bg-gradient-to-r from-emerald-500/[0.12] via-emerald-500/[0.05] to-surface px-3.5 py-2 text-xs shadow-[0_0_20px_-10px_rgba(16,185,129,0.4)]"
      role="status"
      aria-live="polite"
    >
      <div class="jobs-list__new-summary flex items-center gap-2">
        <span class="jobs-list__new-dot h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
        <span class="jobs-list__new-text text-primary">
          {#if unseenNewCount > 0}
            <strong class="font-mono tabular-nums text-emerald-300">{unseenNewCount}</strong>
            <span>нових з останнього візиту</span>
          {:else}
            <span>Усі нові вакансії переглянуто</span>
          {/if}
        </span>
      </div>

      <div class="jobs-list__new-actions flex items-center gap-1.5">
        {#if onToggleOnlyNew}
          <button
            type="button"
            onclick={onToggleOnlyNew}
            class="jobs-list__only-new-btn {onlyNewActive ? 'jobs-list__only-new-btn--active border-emerald-400/60 bg-emerald-500/20 text-emerald-200' : 'border-emerald-500/30 bg-canvas/70 text-emerald-300 hover:bg-emerald-500/15'} inline-flex h-7 items-center gap-1 rounded-control border px-2.5 text-[11px] font-medium transition-colors cursor-pointer"
          >
            <Sparkles class="h-3 w-3" />
            <span>{onlyNewActive ? 'Показати всі' : 'Тільки нові'}</span>
          </button>
        {/if}

        {#if onMarkAllSeen && unseenNewCount > 0}
          <button
            type="button"
            onclick={onMarkAllSeen}
            class="jobs-list__mark-seen-btn inline-flex h-7 items-center gap-1 rounded-control border border-border-subtle bg-surface/80 px-2.5 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary cursor-pointer"
          >
            <CheckCheck class="h-3.5 w-3.5" />
            <span>Прочитано</span>
          </button>
        {/if}
      </div>
    </div>
  {/if}

  {#if items.length === 0}
    <JobsEmptyState {hasActiveFilters} onReset={onResetFilters} />
  {:else}
    <div class="jobs-list__items space-y-2.5">
      {#each items as job, idx (job.id)}
        {#if firstProcessedIndex === idx && idx > 0}
          <div class="jobs-list__divider flex items-center gap-3 py-1.5" role="separator">
            <span class="h-px flex-1 bg-border-subtle"></span>
            <span class="jobs-list__divider-label text-[11px] font-medium uppercase tracking-wider text-text-muted">
              Вже опрацьовані
            </span>
            <span class="h-px flex-1 bg-border-subtle"></span>
          </div>
        {/if}

        <JobCard
          {job}
          active={focusedIndex === idx}
          selected={selectedJobId === job.id}
          isNew={isJobNew ? isJobNew(job) : false}
          isProcessed={isProcessed(job)}
          isStale={isStale(job)}
          busy={busyJobId === job.id}
          {onSelect}
          {onStatusChange}
          {onTagClick}
        />
      {/each}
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
