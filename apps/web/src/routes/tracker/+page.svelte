<script lang="ts">
  import { invalidateAll, replaceState } from '$app/navigation';
  import {
    computeMarketInsights,
    type AnalyticsPeriod,
    type AnalyticsSegment,
    type JobRecord,
    type JobStatus,
    type SourceSlug
  } from '@jobfeed/shared';
  import { ArrowLeft, BarChart3, Kanban, Plus, Search } from 'lucide-svelte';
  import JobDetailsDrawer from '$lib/components/jobs/details/JobDetailsDrawer.svelte';
  import ManualJobModal from '$lib/components/tracker/ManualJobModal.svelte';
  import TrackerBoard from '$lib/components/tracker/TrackerBoard.svelte';
  import TrackerAnalyticsHub, {
    type AnalyticsSubTab
  } from '$lib/components/tracker/analytics/TrackerAnalyticsHub.svelte';
  import TrackerKpiStrip from '$lib/components/tracker/analytics/TrackerKpiStrip.svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import type { PageData } from './$types';

  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();

  let localJobs = $state<JobRecord[]>([]);
  let selectedJob = $state<JobRecord | null>(null);
  let busyJobId = $state<number | null>(null);
  let manualModalOpen = $state(false);
  let searchQuery = $state('');
  let onlyStale = $state(false);

  // Main page view + analytics slice state (SSR-safe via data.initialUi fallback)
  let viewOverride = $state<'board' | 'analytics' | null>(null);
  let tabOverride = $state<AnalyticsSubTab | null>(null);
  let segmentOverride = $state<AnalyticsSegment | null>(null);
  let sourceOverride = $state<SourceSlug | 'all' | null>(null);
  let periodOverride = $state<AnalyticsPeriod | null>(null);

  const activeView = $derived(viewOverride ?? data.initialUi.view);
  const activeTab = $derived(tabOverride ?? data.initialUi.tab);
  const segment = $derived(segmentOverride ?? data.initialUi.segment);
  const sourceFilter = $derived(sourceOverride ?? data.initialUi.source);
  const period = $derived(periodOverride ?? data.initialUi.period);

  $effect(() => {
    localJobs = data.jobs.map((item) => ({ ...item }));
    if (selectedJob) {
      const updated = data.jobs.find((item) => item.id === selectedJob?.id);
      if (updated) selectedJob = updated;
    }
  });

  const hasProfile = $derived(data.profile !== null);
  const staleIdSet = $derived(new Set(data.analytics.staleJobIds));

  const marketInsights = $derived(
    computeMarketInsights(data.analytics.marketPoints, {
      segment,
      source: sourceFilter,
      period,
      profile: data.profile
    })
  );

  const filteredJobs = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    return localJobs.filter((job) => {
      if (onlyStale && !staleIdSet.has(job.id)) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        (job.notes ?? '').toLowerCase().includes(q) ||
        (job.contact ?? '').toLowerCase().includes(q)
      );
    });
  });

  function syncUrlState(next: {
    view?: 'board' | 'analytics';
    tab?: AnalyticsSubTab;
    segment?: AnalyticsSegment;
    source?: SourceSlug | 'all';
    period?: AnalyticsPeriod;
  } = {}) {
    if (typeof window === 'undefined') return;
    const v = next.view ?? activeView;
    const t = next.tab ?? activeTab;
    const seg = next.segment ?? segment;
    const src = next.source ?? sourceFilter;
    const per = next.period ?? period;

    const params = new URLSearchParams();
    if (v !== 'analytics') params.set('view', v);
    if (t !== 'stacks') params.set('tab', t);
    if (seg !== 'all') params.set('segment', seg);
    if (src !== 'all') params.set('source', src);
    if (per !== 'all') params.set('period', per);
    const qs = params.toString();
    replaceState(qs ? `/tracker?${qs}` : '/tracker', {});
  }

  function handleViewChange(nextView: 'board' | 'analytics') {
    viewOverride = nextView;
    syncUrlState({ view: nextView });
  }

  function handleTabChange(nextTab: AnalyticsSubTab) {
    tabOverride = nextTab;
    syncUrlState({ tab: nextTab });
  }

  function handleSegmentChange(next: AnalyticsSegment) {
    segmentOverride = next;
    syncUrlState({ segment: next });
  }

  function handleSourceChange(next: SourceSlug | 'all') {
    sourceOverride = next;
    syncUrlState({ source: next });
  }

  function handlePeriodChange(next: AnalyticsPeriod) {
    periodOverride = next;
    syncUrlState({ period: next });
  }

  function handleToggleStaleFromStrip() {
    onlyStale = !onlyStale;
    if (onlyStale && activeView !== 'board') {
      viewOverride = 'board';
      syncUrlState({ view: 'board' });
    }
  }

  function handleOpenSalaryTab() {
    viewOverride = 'analytics';
    tabOverride = 'salary';
    syncUrlState({ view: 'analytics', tab: 'salary' });
  }

  async function handleMove(jobId: number, nextStatus: JobStatus) {
    const snapshot = localJobs.map((j) => ({ ...j }));

    if (nextStatus === 'new' || nextStatus === 'hidden') {
      localJobs = localJobs.filter((j) => j.id !== jobId);
    } else {
      const now = new Date();
      localJobs = localJobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              status: nextStatus,
              stageUpdatedAt: now,
              appliedAt: nextStatus === 'applied' ? now : j.appliedAt
            }
          : j
      );
    }

    if (selectedJob?.id === jobId) {
      selectedJob = { ...selectedJob, status: nextStatus };
    }

    busyJobId = jobId;
    try {
      const response = await fetch(`/api/jobs/${jobId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      if (!response.ok) {
        localJobs = snapshot;
        return;
      }
      await invalidateAll();
    } catch {
      localJobs = snapshot;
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
      const cleanNotes = payload.notes.trim() || null;
      const cleanContact = payload.contact.trim() || null;
      localJobs = localJobs.map((j) =>
        j.id === jobId ? { ...j, notes: cleanNotes, contact: cleanContact } : j
      );
      if (selectedJob?.id === jobId) {
        selectedJob = { ...selectedJob, notes: cleanNotes, contact: cleanContact };
      }
      await invalidateAll();
    }
  }

  async function handleManualCreated(job: JobRecord) {
    localJobs = [job, ...localJobs];
    await invalidateAll();
  }
</script>

<div class="tracker-page space-y-4">
  <div class="tracker-page__header flex flex-wrap items-center justify-between gap-3">
    <div class="tracker-page__heading flex flex-wrap items-center gap-3">
      <div>
        <h1 class="tracker-page__title text-lg font-semibold text-primary">Трекер і аналітика</h1>
        <p class="tracker-page__subtitle mt-0.5 text-xs text-secondary">
          Стеки технологій, зарплати, ринкові тренди та Kanban-воронка відгуків.
        </p>
      </div>

      <!-- Primary View Switcher: Analytics vs Kanban Board -->
      <div
        class="tracker-page__view-tabs inline-flex items-center gap-1 rounded-control border border-border-subtle bg-surface p-1"
        role="tablist"
        aria-label="Режим сторінки трекера"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'analytics'}
          onclick={() => handleViewChange('analytics')}
          class="tracker-page__view-tab inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer {activeView === 'analytics'
            ? 'bg-accent text-white'
            : 'text-secondary hover:bg-surface-hover hover:text-primary'}"
        >
          <BarChart3 class="h-3.5 w-3.5" aria-hidden="true" />
          <span>Аналітика ринку</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeView === 'board'}
          onclick={() => handleViewChange('board')}
          class="tracker-page__view-tab inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer {activeView === 'board'
            ? 'bg-accent text-white'
            : 'text-secondary hover:bg-surface-hover hover:text-primary'}"
        >
          <Kanban class="h-3.5 w-3.5" aria-hidden="true" />
          <span>Канбан-дошка</span>
          <span
            class="rounded px-1.5 py-0.2 font-mono tabular-nums text-[10px] {activeView === 'board'
              ? 'bg-white/20 text-white'
              : 'bg-muted text-text-muted'}"
          >
            {localJobs.length}
          </span>
        </button>
      </div>
    </div>

    <div class="tracker-page__actions flex flex-wrap items-center gap-2">
      <Button variant="primary" size="sm" onclick={() => (manualModalOpen = true)}>
        <Plus class="h-3.5 w-3.5" />
        <span>Додати вручну</span>
      </Button>
      <a
        href="/"
        class="inline-flex h-8 items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-3 text-xs font-medium text-secondary hover:bg-surface-hover hover:text-primary"
      >
        <ArrowLeft class="h-3.5 w-3.5" />
        До стрічки
      </a>
    </div>
  </div>

  <!-- Compact 1-row KPI Strip -->
  <TrackerKpiStrip
    analytics={data.analytics}
    medianSalaryUsd={marketInsights.quartiles.median}
    salarySamples={marketInsights.quartiles.samples}
    {onlyStale}
    onToggleStale={handleToggleStaleFromStrip}
    onOpenSalaryTab={handleOpenSalaryTab}
  />

  {#if activeView === 'analytics'}
    <TrackerAnalyticsHub
      analytics={data.analytics}
      insights={marketInsights}
      {hasProfile}
      {activeTab}
      {segment}
      source={sourceFilter}
      {period}
      onTabChange={handleTabChange}
      onSegmentChange={handleSegmentChange}
      onSourceChange={handleSourceChange}
      onPeriodChange={handlePeriodChange}
    />
  {:else}
    <div class="tracker-page__board-section space-y-3">
      <div class="tracker-page__toolbar flex flex-wrap items-center justify-between gap-2">
        <div class="relative w-full max-w-xs">
          <Search
            class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
          />
          <input
            type="search"
            bind:value={searchQuery}
            placeholder="Пошук по компанії, контакту, нотатках…"
            aria-label="Пошук по трекеру"
            class="tracker-page__search h-8 w-full rounded-control border border-border-subtle bg-surface pl-8 pr-3 text-xs text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          />
        </div>

        <span class="font-mono tabular-nums text-xs text-text-muted">
          Показано: <strong class="text-primary">{filteredJobs.length}</strong> з {localJobs.length}
        </span>
      </div>

      <TrackerBoard
        jobs={filteredJobs}
        staleIds={staleIdSet}
        {busyJobId}
        onSelect={(job) => (selectedJob = job)}
        onMove={handleMove}
      />
    </div>
  {/if}
</div>

<ManualJobModal
  open={manualModalOpen}
  onClose={() => (manualModalOpen = false)}
  onCreated={handleManualCreated}
/>

<JobDetailsDrawer
  job={selectedJob}
  busy={selectedJob !== null && busyJobId === selectedJob.id}
  onClose={() => (selectedJob = null)}
  onStatusChange={handleMove}
  onSaveDetails={handleSaveDetails}
/>
