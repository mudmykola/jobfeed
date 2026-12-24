<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation';
  import type { JobRecord, JobSort, JobStatus, SourceSlug, StackPreset } from '@jobfeed/shared';
  import { ArrowUp } from 'lucide-svelte';
  import FiltersSidebar from '$lib/components/filters/FiltersSidebar.svelte';
  import JobDetailsDrawer from '$lib/components/jobs/details/JobDetailsDrawer.svelte';
  import JobDetailsPanel from '$lib/components/jobs/details/JobDetailsPanel.svelte';
  import JobsList from '$lib/components/jobs/list/JobsList.svelte';
  import ShortcutsHelpModal from '$lib/components/jobs/list/ShortcutsHelpModal.svelte';
  import StatsGrid from '$lib/components/stats/StatsGrid.svelte';
  import { createJobsFilterState } from '$lib/stores/jobsFilter.svelte';
  import { createVisitWatermark } from '$lib/stores/visitWatermark.svelte';
  import type { PageData } from './$types';

  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();

  const hasProfile = $derived(data.profile !== null);
  const defaultSort: JobSort = 'newest';

  const filterStore = createJobsFilterState();
  const visitWatermark = createVisitWatermark();

  let drawerJob = $state<JobRecord | null>(null);
  let previewJobId = $state<number | null>(null);
  let busyJobId = $state<number | null>(null);
  let focusedIndex = $state(-1);
  let shortcutsOpen = $state(false);
  let scrollY = $state(0);
  let innerWidth = $state(0);
  let last24hSinceMs = $state<number | null>(null);

  const isSplitView = $derived(innerWidth >= 1280);
  const onlyNewActive = $derived(filterStore.state.since !== null);
  const isLast24hActive = $derived(
    filterStore.state.since !== null &&
      (filterStore.state.since === last24hSinceMs ||
        Math.abs(Date.now() - filterStore.state.since - 24 * 60 * 60 * 1000) <= 15 * 60 * 1000)
  );
  const totalActiveFilters = $derived(filterStore.activeFilterCount + (onlyNewActive ? 1 : 0));
  const unseenNewCount = $derived(visitWatermark.countUnseen(data.jobs.freshStamps));

  const previewJob = $derived.by(() => {
    if (data.jobs.items.length === 0) return null;
    if (previewJobId !== null) {
      const matched = data.jobs.items.find((item) => item.id === previewJobId);
      if (matched) return matched;
    }
    return data.jobs.items[0] ?? null;
  });

  $effect(() => {
    visitWatermark.init();

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        visitWatermark.persistVisitEnd();
      }
    };
    const handlePageHide = () => {
      visitWatermark.persistVisitEnd();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  });

  $effect(() => {
    filterStore.syncFrom({
      q: data.filters.q ?? '',
      sources: data.filters.sources ?? [],
      tags: data.filters.tags ?? [],
      tagMode: data.filters.tagMode ?? 'any',
      experienceMax: data.filters.experienceMax ?? null,
      workFormat: data.filters.workFormat ?? 'all',
      salaryMin: data.filters.salaryMin ?? 0,
      status: data.filters.status ?? 'all',
      sort: data.filters.sort ?? defaultSort,
      minScore: data.filters.minScore ?? null,
      since: data.filters.since ?? null,
      page: data.filters.page ?? 1,
      pageSize: data.filters.pageSize ?? 12
    });

    if (focusedIndex >= data.jobs.items.length) {
      focusedIndex = data.jobs.items.length > 0 ? 0 : -1;
    }

    if (drawerJob) {
      const updated = data.jobs.items.find((item) => item.id === drawerJob?.id);
      if (updated) drawerJob = updated;
    }
  });

  function scrollToFeedTop() {
    const el = document.getElementById('jobs-feed-top');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async function navigateWithFilters(resetPage = true, scrollFeed = false) {
    if (resetPage) filterStore.state.page = 1;
    const query = filterStore.toSearchParams(defaultSort).toString();
    await goto(query ? `/?${query}` : '/', { keepFocus: true, noScroll: true });
    if (scrollFeed) {
      scrollToFeedTop();
    }
  }

  function handleReset() {
    filterStore.reset();
    filterStore.state.sort = defaultSort;
    previewJobId = null;
    goto('/', { noScroll: true });
  }

  function handleToggleOnlyNew() {
    last24hSinceMs = null;
    if (filterStore.state.since !== null) {
      filterStore.state.since = null;
    } else if (visitWatermark.watermarkMs > 0) {
      filterStore.state.since = visitWatermark.watermarkMs;
    }
    previewJobId = null;
    navigateWithFilters(true, false);
  }

  function handleToggleLast24h() {
    if (isLast24hActive) {
      filterStore.state.since = null;
      last24hSinceMs = null;
    } else {
      const targetSince = Math.floor((Date.now() - 24 * 60 * 60 * 1000) / 60000) * 60000;
      last24hSinceMs = targetSince;
      filterStore.state.since = targetSince;
    }
    previewJobId = null;
    navigateWithFilters(true, false);
  }

  function handleStatsSelectSource(slug: SourceSlug) {
    const isOnlyThis =
      filterStore.state.sources.length === 1 && filterStore.state.sources[0] === slug;
    filterStore.state.sources = isOnlyThis ? [] : [slug];
    previewJobId = null;
    navigateWithFilters(true, false);
  }

  function handleStatsClearSources() {
    filterStore.state.sources = [];
    previewJobId = null;
    navigateWithFilters(true, false);
  }

  function handleMarkAllSeen() {
    visitWatermark.markAllSeen();
    if (filterStore.state.since !== null) {
      filterStore.state.since = null;
      navigateWithFilters(true, false);
    }
  }

  function handlePageChange(nextPage: number) {
    if (nextPage < 1 || nextPage > data.jobs.totalPages || nextPage === data.jobs.page) return;
    filterStore.state.page = nextPage;
    focusedIndex = -1;
    previewJobId = null;
    navigateWithFilters(false, true);
  }

  function handlePageSizeChange(nextSize: number) {
    filterStore.state.pageSize = nextSize;
    focusedIndex = -1;
    previewJobId = null;
    navigateWithFilters(true, true);
  }

  function handleSortChange(nextSort: JobSort) {
    filterStore.state.sort = nextSort;
    previewJobId = null;
    navigateWithFilters(true, false);
  }

  function handlePresetSelect(preset: StackPreset) {
    filterStore.state.since = null;
    filterStore.state.tags = [...(preset.tags ?? [])];
    filterStore.state.workFormat = preset.workFormat ?? 'all';
    filterStore.state.minScore = preset.minScore ?? null;
    previewJobId = null;
    navigateWithFilters(true, false);
  }

  function handleTagClick(tag: string) {
    if (!filterStore.state.tags.includes(tag)) {
      filterStore.state.tags = [...filterStore.state.tags, tag];
      navigateWithFilters(true, false);
    }
  }

  function handleSelectJob(job: JobRecord) {
    previewJobId = job.id;
    visitWatermark.markRead(job.id);

    const idx = data.jobs.items.findIndex((item) => item.id === job.id);
    if (idx >= 0) focusedIndex = idx;

    if (!isSplitView) {
      drawerJob = job;
    }
  }

  async function handleStatusChange(jobId: number, status: JobStatus) {
    if (busyJobId !== null) return;
    busyJobId = jobId;
    visitWatermark.markRead(jobId);

    try {
      const response = await fetch(`/api/jobs/${jobId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (response.ok) {
        if (drawerJob?.id === jobId) {
          drawerJob = { ...drawerJob, status };
        }
        await invalidateAll();
      }
    } finally {
      busyJobId = null;
    }
  }

  async function handleSaveDetails(
    jobId: number,
    payload: { notes: string; contact: string }
  ) {
    const response = await fetch(`/api/jobs/${jobId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (response.ok) {
      if (drawerJob?.id === jobId) {
        drawerJob = {
          ...drawerJob,
          notes: payload.notes.trim() || null,
          contact: payload.contact.trim() || null
        };
      }
      await invalidateAll();
    }
  }

  function scrollFocusedCardIntoView(index: number) {
    const targetJob = data.jobs.items[index];
    if (!targetJob) return;
    const el = document.querySelector(`[data-job-id="${targetJob.id}"]`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function handleGlobalKeydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null;
    const isTyping =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if (event.key === 'Escape') {
      if (shortcutsOpen) {
        shortcutsOpen = false;
      } else if (drawerJob) {
        drawerJob = null;
      } else {
        focusedIndex = -1;
      }
      return;
    }

    if (isTyping || event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === '?') {
      event.preventDefault();
      shortcutsOpen = !shortcutsOpen;
      return;
    }

    if (event.key === '/') {
      event.preventDefault();
      const input = document.getElementById('global-job-search') as HTMLInputElement | null;
      input?.focus();
      input?.select();
      return;
    }

    if (event.key === '[') {
      event.preventDefault();
      handlePageChange(data.jobs.page - 1);
      return;
    }

    if (event.key === ']') {
      event.preventDefault();
      handlePageChange(data.jobs.page + 1);
      return;
    }

    const totalItems = data.jobs.items.length;
    if (totalItems === 0) return;

    if (event.key === 'j' || event.key === 'J' || event.key === 'ArrowDown') {
      event.preventDefault();
      focusedIndex = focusedIndex < totalItems - 1 ? focusedIndex + 1 : 0;
      const nextJob = data.jobs.items[focusedIndex];
      previewJobId = nextJob?.id ?? null;
      if (nextJob) visitWatermark.markRead(nextJob.id);
      scrollFocusedCardIntoView(focusedIndex);
      return;
    }

    if (event.key === 'k' || event.key === 'K' || event.key === 'ArrowUp') {
      event.preventDefault();
      focusedIndex = focusedIndex > 0 ? focusedIndex - 1 : totalItems - 1;
      const prevJob = data.jobs.items[focusedIndex];
      previewJobId = prevJob?.id ?? null;
      if (prevJob) visitWatermark.markRead(prevJob.id);
      scrollFocusedCardIntoView(focusedIndex);
      return;
    }

    const activeJob =
      focusedIndex >= 0
        ? data.jobs.items[focusedIndex]
        : drawerJob ?? (isSplitView ? previewJob : null);
    if (!activeJob) return;

    if (event.key === 'Enter') {
      event.preventDefault();
      drawerJob = activeJob;
      visitWatermark.markRead(activeJob.id);
    } else if (event.key === 's' || event.key === 'S') {
      event.preventDefault();
      handleStatusChange(activeJob.id, activeJob.status === 'saved' ? 'new' : 'saved');
    } else if (event.key === 'a' || event.key === 'A') {
      event.preventDefault();
      handleStatusChange(activeJob.id, activeJob.status === 'applied' ? 'new' : 'applied');
    } else if (event.key === 'h' || event.key === 'H') {
      event.preventDefault();
      handleStatusChange(activeJob.id, activeJob.status === 'hidden' ? 'new' : 'hidden');
    }
  }
</script>

<svelte:window bind:scrollY bind:innerWidth onkeydown={handleGlobalKeydown} />

<div class="dashboard-page space-y-5">
  <StatsGrid
    stats={data.stats}
    filteredTotal={data.jobs.total}
    hasActiveFilters={totalActiveFilters > 0}
    activeSourcesCount={data.activeSourcesCount}
    sourcesCount={data.sourcesCount}
    selectedSources={filterStore.state.sources}
    {isLast24hActive}
    onSelectSource={handleStatsSelectSource}
    onClearSources={handleStatsClearSources}
    onToggleLast24h={handleToggleLast24h}
  />

  <div class="dashboard-page__content flex flex-col gap-5 lg:flex-row">
    <FiltersSidebar
      bind:q={filterStore.state.q}
      bind:sources={filterStore.state.sources}
      bind:tags={filterStore.state.tags}
      bind:tagMode={filterStore.state.tagMode}
      bind:experienceMax={filterStore.state.experienceMax}
      bind:workFormat={filterStore.state.workFormat}
      bind:salaryMin={filterStore.state.salaryMin}
      bind:status={filterStore.state.status}
      bind:minScore={filterStore.state.minScore}
      {hasProfile}
      profileCoreSkills={data.profile?.coreSkills ?? []}
      sourceCounts={data.stats.bySource}
      tagCounts={data.stats.byTag}
      activeCount={filterStore.activeFilterCount + (onlyNewActive ? 1 : 0)}
      onApply={() => navigateWithFilters(true, false)}
      onReset={handleReset}
    />

    <JobsList
      items={data.jobs.items}
      total={data.jobs.total}
      page={data.jobs.page}
      pageSize={data.jobs.pageSize}
      totalPages={data.jobs.totalPages}
      sort={filterStore.state.sort}
      statusFilter={filterStore.state.status}
      {hasProfile}
      activeTags={filterStore.state.tags}
      activeFormat={filterStore.state.workFormat}
      activeMinScore={filterStore.state.minScore}
      {focusedIndex}
      selectedJobId={previewJob?.id ?? null}
      {busyJobId}
      hasActiveFilters={filterStore.activeFilterCount > 0 || onlyNewActive}
      {unseenNewCount}
      {onlyNewActive}
      isJobNew={(job) => visitWatermark.isJobNew(job)}
      onSelect={handleSelectJob}
      onStatusChange={handleStatusChange}
      onTagClick={handleTagClick}
      onSortChange={handleSortChange}
      onPresetSelect={handlePresetSelect}
      onToggleOnlyNew={handleToggleOnlyNew}
      onMarkAllSeen={handleMarkAllSeen}
      onPageChange={handlePageChange}
      onPageSizeChange={handlePageSizeChange}
      onResetFilters={handleReset}
      onOpenShortcuts={() => (shortcutsOpen = true)}
    />

    <JobDetailsPanel
      job={previewJob}
      busy={previewJob !== null && busyJobId === previewJob.id}
      onStatusChange={handleStatusChange}
      onSaveDetails={handleSaveDetails}
      onExpandDrawer={(job) => (drawerJob = job)}
    />
  </div>
</div>

{#if scrollY > 420}
  <button
    type="button"
    onclick={scrollToFeedTop}
    aria-label="Повернутися до початку стрічки"
    class="dashboard-page__scroll-top fixed bottom-5 right-5 z-30 inline-flex h-9 items-center gap-1.5 rounded-full border border-border-strong bg-surface/95 px-3.5 text-xs font-medium text-primary shadow-lg backdrop-blur-sm transition-all hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 2xl:right-8 cursor-pointer"
  >
    <ArrowUp class="h-3.5 w-3.5" />
    <span>Вгору</span>
  </button>
{/if}

<JobDetailsDrawer
  job={drawerJob}
  busy={drawerJob !== null && busyJobId === drawerJob.id}
  onClose={() => (drawerJob = null)}
  onStatusChange={handleStatusChange}
  onSaveDetails={handleSaveDetails}
/>

<ShortcutsHelpModal
  open={shortcutsOpen}
  onClose={() => (shortcutsOpen = false)}
/>
