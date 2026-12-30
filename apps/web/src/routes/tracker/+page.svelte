<script lang="ts">
  import { untrack } from 'svelte';
  import { beforeNavigate, invalidateAll, replaceState } from '$app/navigation';
  import {
    computeMarketInsights,
    computeTrackerBentoInsights,
    type AnalyticsPeriod,
    type AnnualSummaryPayload,
    type AnnualSummaryYear,
    type CandidateProfile,
    type JobRecord,
    type JobStatus,
    type SkipNudge,
    type SkipReason
  } from '@jobfeed/shared';
  import {
    ArrowLeft,
    BarChart3,
    CalendarRange,
    Filter,
    Globe2,
    Kanban,
    LayoutGrid,
    Plus,
    Search,
    Table2
  } from 'lucide-svelte';
  import JobDetailsDrawer from '$lib/components/jobs/details/JobDetailsDrawer.svelte';
  import SkipFeedbackToast, {
    type SkipToastState
  } from '$lib/components/jobs/list/SkipFeedbackToast.svelte';
  import ManualJobModal from '$lib/components/tracker/ManualJobModal.svelte';
  import SeoHead from '$lib/components/seo/SeoHead.svelte';
  import TrackerBoard from '$lib/components/tracker/TrackerBoard.svelte';
  import { trackEvent } from '$lib/pulse/client';
  import BentoKpiRow from '$lib/components/tracker/bento/BentoKpiRow.svelte';
  import TrackerFunnelTab from '$lib/components/tracker/bento/TrackerFunnelTab.svelte';
  import TrackerOverviewTab from '$lib/components/tracker/bento/TrackerOverviewTab.svelte';
  import TrackerSourcesTab from '$lib/components/tracker/bento/TrackerSourcesTab.svelte';
  import TrackerSummaryTab from '$lib/components/tracker/bento/TrackerSummaryTab.svelte';
  import TrackerTableView from '$lib/components/tracker/bento/TrackerTableView.svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import { useI18n } from '$lib/i18n';
  import { trackerPrefs } from '$lib/stores/trackerPrefs.svelte';
  import type { PageData } from './$types';
  import type { TrackerMainTab } from './+page.server';

  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();
  const i18n = useI18n();
  trackerPrefs.hydrate(untrack(() => data.initialTrackerPrefs));

  $effect(() => {
    trackerPrefs.hydrate(untrack(() => data.initialTrackerPrefs));
  });

  let localJobs = $state<JobRecord[]>([]);
  let selectedJob = $state<JobRecord | null>(null);
  let busyJobId = $state<number | null>(null);
  let manualModalOpen = $state(false);
  let searchQuery = $state('');
  let onlyStale = $state(false);
  let boardDisplayMode = $state<'kanban' | 'table'>('kanban');
  let nudgeBusy = $state(false);
  let cleaningExpired = $state(false);
  let summaryYear = $state<AnnualSummaryYear>(new Date().getUTCFullYear());
  let summaryCache = $state<Record<string, AnnualSummaryPayload>>({});
  let summaryLoading = $state(false);
  let summaryError = $state<string | null>(null);

  // Post-apply Skip / Reject Toast state (Undo + Post-Apply Reasons + 1-click mute toxic company)
  let skipToast = $state<SkipToastState | null>(null);
  let skipToastPaused = $state(false);
  let skipToastTimer: ReturnType<typeof setTimeout> | null = null;
  let skipToastRemainingMs = 5000;
  let skipToastStartedAt = 0;
  let skipToastSeq = 0;
  let pendingSkipSnapshot: JobRecord[] | null = null;
  let statusWriteQueue: Promise<void> = Promise.resolve();

  function enqueueStatusWrite(task: () => Promise<void>): Promise<void> {
    const next = statusWriteQueue.then(task, task);
    statusWriteQueue = next.catch(() => {});
    return next;
  }

  $effect(() => {
    const handlePageHide = () => {
      clearSkipToastTimer();
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      if (skipToastTimer !== null) {
        clearTimeout(skipToastTimer);
        skipToastTimer = null;
      }
    };
  });

  beforeNavigate(() => {
    clearSkipToastTimer();
    skipToast = null;
    skipToastPaused = false;
    pendingSkipSnapshot = null;
  });

  $effect(() => {
    return () => {
      if (skipToastTimer !== null) {
        clearTimeout(skipToastTimer);
        skipToastTimer = null;
      }
    };
  });

  // SSR-safe single-level tab + period state
  let tabOverride = $state<TrackerMainTab | null>(null);
  let periodOverride = $state<AnalyticsPeriod | null>(null);

  const activeTab = $derived(tabOverride ?? data.initialUi.tab);
  const period = $derived(periodOverride ?? data.initialUi.period);

  $effect(() => {
    localJobs = data.jobs.map((item) => ({ ...item }));
    summaryCache = {};
    if (selectedJob) {
      const updated = data.jobs.find((item) => item.id === selectedJob?.id);
      if (updated) selectedJob = updated;
    }
  });

  async function ensureSummaryLoaded(year: AnnualSummaryYear, force = false) {
    const key = String(year);
    if (!force && summaryCache[key]) return;
    summaryLoading = true;
    summaryError = null;
    try {
      const res = await fetch(`/api/tracker/summary?year=${encodeURIComponent(key)}`);
      if (!res.ok) {
        throw new Error(i18n.m.tracker.summary.errorLoad);
      }
      const payload = (await res.json()) as AnnualSummaryPayload;
      summaryCache = { ...summaryCache, [key]: payload };
    } catch (err) {
      summaryError = err instanceof Error ? err.message : i18n.m.tracker.summary.errorLoad;
    } finally {
      summaryLoading = false;
    }
  }

  $effect(() => {
    if (activeTab === 'summary') {
      void ensureSummaryLoaded(summaryYear);
    }
  });

  const staleIdSet = $derived(new Set(data.analytics.staleJobIds));

  const bentoInsights = $derived(
    computeTrackerBentoInsights(data.analytics.marketPoints, {
      period,
      profile: data.profile
    })
  );

  const ghostJobs = $derived.by(() => {
    const idSet = new Set(bentoInsights.ghostCandidateIds);
    return localJobs.filter((j) => idSet.has(j.id));
  });

  const expiringSavedJobs = $derived.by(() => {
    const idSet = new Set(bentoInsights.shortlist.expiringJobIds);
    return localJobs.filter((j) => idSet.has(j.id));
  });

  const activeMarketPoints = $derived(
    data.analytics.marketPoints.filter((p) => p.status !== 'hidden')
  );

  const marketInsights = $derived(
    activeTab === 'sources'
      ? computeMarketInsights(activeMarketPoints, {
          segment: 'all',
          source: 'all',
          period,
          profile: data.profile
        })
      : null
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

  const TABS = $derived<ReadonlyArray<{ id: TrackerMainTab; label: string }>>([
    { id: 'overview', label: i18n.m.tracker.tabOverview },
    { id: 'funnel', label: i18n.m.tracker.tabFunnel },
    { id: 'sources', label: i18n.m.tracker.tabSources },
    { id: 'summary', label: i18n.m.tracker.tabSummary },
    { id: 'board', label: i18n.m.tracker.tabBoard }
  ]);

  const PERIODS = $derived<ReadonlyArray<{ id: AnalyticsPeriod; label: string }>>([
    { id: '7d', label: i18n.m.tracker.period7d },
    { id: '30d', label: i18n.m.tracker.period30d },
    { id: 'all', label: i18n.m.tracker.periodAll }
  ]);

  function syncUrlState(next: { tab?: TrackerMainTab; period?: AnalyticsPeriod } = {}) {
    if (typeof window === 'undefined') return;
    const t = next.tab ?? activeTab;
    const p = next.period ?? period;
    const params = new URLSearchParams();
    if (t !== 'overview') params.set('tab', t);
    if (p !== '30d') params.set('period', p);
    const qs = params.toString();
    replaceState(qs ? `/tracker?${qs}` : '/tracker', {});
  }

  function handleTabChange(nextTab: TrackerMainTab) {
    tabOverride = nextTab;
    syncUrlState({ tab: nextTab });
    trackEvent('tracker_tab_viewed', { tab: nextTab, period });
  }

  function handlePeriodChange(nextPeriod: AnalyticsPeriod) {
    periodOverride = nextPeriod;
    syncUrlState({ period: nextPeriod });
  }

  function handleOpenStaleBoard() {
    onlyStale = true;
    handleTabChange('board');
  }

  async function handleAcceptNudge(nudge: SkipNudge) {
    if (nudgeBusy) return;
    nudgeBusy = true;
    try {
      const current = data.profile;
      const existingStopWords = current?.stopWords ?? [];
      const hasAlready = existingStopWords.some(
        (item) => item.toLowerCase() === nudge.value.toLowerCase()
      );
      const nextProfile: CandidateProfile = {
        name: current?.name ?? 'Мій профіль',
        coreSkills: current?.coreSkills ?? [],
        secondarySkills: current?.secondarySkills ?? [],
        experienceYears: current?.experienceYears ?? null,
        preferredFormat: current?.preferredFormat ?? 'all',
        englishLevel: current?.englishLevel ?? 'any',
        ...(current?.knownLanguages?.length ? { knownLanguages: current.knownLanguages } : {}),
        ...(current?.shields ? { shields: current.shields } : {}),
        stopWords: hasAlready ? existingStopWords : [...existingStopWords, nudge.value]
      };

      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextProfile)
      });
      if (res.ok) {
        await invalidateAll();
      }
    } finally {
      nudgeBusy = false;
    }
  }

  function clearSkipToastTimer() {
    if (skipToastTimer !== null) {
      clearTimeout(skipToastTimer);
      skipToastTimer = null;
    }
  }

  function startSkipToastCountdown(durationMs: number) {
    clearSkipToastTimer();
    skipToastRemainingMs = durationMs;
    skipToastStartedAt = Date.now();
    skipToastTimer = setTimeout(() => {
      skipToastTimer = null;
      void finishSkipToast();
    }, durationMs);
  }

  function handleSkipToastPauseChange(paused: boolean) {
    skipToastPaused = paused;
    if (!skipToast) return;
    if (paused) {
      const elapsed = Date.now() - skipToastStartedAt;
      skipToastRemainingMs = Math.max(400, skipToastRemainingMs - elapsed);
      clearSkipToastTimer();
    } else {
      startSkipToastCountdown(skipToastRemainingMs);
    }
  }

  async function finishSkipToast(options: { skipInvalidate?: boolean } = {}) {
    const pending = skipToast;
    clearSkipToastTimer();
    skipToast = null;
    skipToastPaused = false;
    pendingSkipSnapshot = null;
    if (!pending) return;

    await statusWriteQueue;
    if (!options.skipInvalidate) {
      await invalidateAll();
    }
  }

  function handleUndoSkipToast(jobId: number) {
    const pending = skipToast?.jobId === jobId ? skipToast : null;
    if (!pending) return;
    clearSkipToastTimer();
    skipToast = null;
    skipToastPaused = false;
    if (pendingSkipSnapshot) {
      localJobs = pendingSkipSnapshot;
      pendingSkipSnapshot = null;
    }

    const { previousStatus } = pending;
    void enqueueStatusWrite(async () => {
      try {
        await fetch(`/api/jobs/${jobId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            status: previousStatus,
            skipReason: null
          })
        });
        await invalidateAll();
      } catch {
        // ignore rollback network errors
      }
    });
  }

  function handleConfirmSkipToast(jobId: number) {
    if (skipToast?.jobId !== jobId) return;
    void finishSkipToast();
  }

  function handleSelectSkipReason(jobId: number, reason: SkipReason) {
    if (!skipToast || skipToast.jobId !== jobId) return;
    const nextReason: SkipReason | null = skipToast.selectedReason === reason ? null : reason;
    const nextDuration =
      nextReason === null
        ? 4000
        : nextReason === 'toxic' || nextReason === 'gambling_scam'
          ? 5000
          : 3000;

    const targetStatus = skipToast.targetStatus;
    skipToast = {
      ...skipToast,
      selectedReason: nextReason,
      durationMs: nextDuration,
      token: ++skipToastSeq
    };

    if (skipToastPaused) {
      skipToastRemainingMs = nextDuration;
      clearSkipToastTimer();
    } else {
      startSkipToastCountdown(nextDuration);
    }

    void enqueueStatusWrite(async () => {
      try {
        await fetch(`/api/jobs/${jobId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            status: targetStatus,
            skipReason: nextReason
          })
        });
      } catch {
        // ignore transient errors
      }
    });
  }

  async function handleMuteCompanyFromToast(company: string) {
    const reasonLabel =
      skipToast?.selectedReason === 'gambling_scam'
        ? 'Гемблінг / Скам'
        : 'Токсична компанія';
    await finishSkipToast({ skipInvalidate: true });
    await handleAcceptNudge({
      kind: 'company',
      value: company,
      count: 1,
      reasonLabel
    });
  }

  function handleTrackerKeydown(event: KeyboardEvent) {
    if (!skipToast) return;
    const target = event.target as HTMLElement | null;
    const isTyping =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if (event.key === 'Escape') {
      event.preventDefault();
      handleUndoSkipToast(skipToast.jobId);
      return;
    }

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
      if (!isTyping) {
        event.preventDefault();
        handleUndoSkipToast(skipToast.jobId);
      }
    }
  }

  async function handleQuickGhostClose(job: JobRecord) {
    await handleMove(job.id, 'rejected', { presetSkipReason: 'ghosting' });
  }

  async function handleCleanupExpiredSaved(jobIds: number[]) {
    if (cleaningExpired || jobIds.length === 0) return;
    cleaningExpired = true;
    const idSet = new Set(jobIds);
    const snapshot = localJobs.map((j) => ({ ...j }));
    localJobs = localJobs.filter((j) => !idSet.has(j.id));
    if (selectedJob && idSet.has(selectedJob.id)) {
      selectedJob = null;
    }
    try {
      await enqueueStatusWrite(async () => {
        const res = await fetch('/api/jobs/batch-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobIds, status: 'hidden' })
        });
        if (!res.ok) {
          localJobs = snapshot;
          return;
        }
        await invalidateAll();
      });
    } catch {
      localJobs = snapshot;
    } finally {
      cleaningExpired = false;
    }
  }

  async function handleMove(
    jobId: number,
    nextStatus: JobStatus,
    options: { silentToast?: boolean; presetSkipReason?: SkipReason } = {}
  ) {
    if (skipToast && skipToast.jobId !== jobId) {
      clearSkipToastTimer();
      skipToast = null;
      skipToastPaused = false;
      pendingSkipSnapshot = null;
    }

    const snapshot = localJobs.map((j) => ({ ...j }));
    const targetJob = localJobs.find((j) => j.id === jobId) ?? selectedJob;

    if (targetJob && targetJob.status !== nextStatus) {
      trackEvent('tracker_stage_moved', {
        from_status: targetJob.status,
        to_status: nextStatus,
        source: targetJob.source
      });
    }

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
              appliedAt: nextStatus === 'applied' ? (j.appliedAt ?? now) : j.appliedAt
            }
          : j
      );
    }

    if (selectedJob?.id === jobId) {
      selectedJob =
        nextStatus === 'new' || nextStatus === 'hidden'
          ? null
          : { ...selectedJob, status: nextStatus };
    }

    // Миттєвий write-through для скіпів/відмов із тостом: одразу пишемо в D1,
    // а Undo / × виконує чистий відкат.
    if (
      !options.silentToast &&
      targetJob &&
      (nextStatus === 'rejected' || nextStatus === 'hidden')
    ) {
      const wasApplied =
        targetJob.status === 'applied' ||
        targetJob.status === 'interview' ||
        targetJob.status === 'offer' ||
        Boolean(targetJob.appliedAt);

      pendingSkipSnapshot = snapshot;
      skipToastPaused = false;
      skipToast = {
        jobId,
        title: targetJob.title,
        company: targetJob.company,
        previousStatus: targetJob.status,
        targetStatus: nextStatus,
        context: wasApplied ? 'post-apply' : 'pre-apply',
        actionVerb:
          nextStatus === 'rejected'
            ? i18n.m.tracker.actionMovedRejected
            : i18n.m.skipToast.defaultVerb,
        selectedReason: options.presetSkipReason ?? null,
        companyMuted: false,
        durationMs: 5000,
        token: ++skipToastSeq
      };
      startSkipToastCountdown(5000);

      void enqueueStatusWrite(async () => {
        try {
          const res = await fetch(`/api/jobs/${jobId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            keepalive: true,
            body: JSON.stringify({
              status: nextStatus,
              ...(options.presetSkipReason ? { skipReason: options.presetSkipReason } : {})
            })
          });
          if (!res.ok) {
            localJobs = snapshot;
          }
        } catch {
          localJobs = snapshot;
        }
      });
      return;
    }

    busyJobId = jobId;
    try {
      await enqueueStatusWrite(async () => {
        const res = await fetch(`/api/jobs/${jobId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: nextStatus,
            ...(options.presetSkipReason ? { skipReason: options.presetSkipReason } : {})
          })
        });
        if (!res.ok) {
          localJobs = snapshot;
          return;
        }
        await invalidateAll();
      });
    } catch {
      localJobs = snapshot;
    } finally {
      busyJobId = null;
    }
  }

  async function handleSaveDetails(
    jobId: number,
    payload: {
      notes: string;
      contact: string;
      followUpAt?: string | null;
      interviewStage?: string | null;
    }
  ) {
    const res = await fetch(`/api/jobs/${jobId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      const data = (await res.json()) as { job?: JobRecord };
      if (data.job) {
        localJobs = localJobs.map((j) => (j.id === jobId ? { ...j, ...data.job } : j));
        if (selectedJob?.id === jobId) {
          selectedJob = { ...selectedJob, ...data.job };
        }
      }
      await invalidateAll();
    }
  }

  async function handleManualCreated() {
    manualModalOpen = false;
    await invalidateAll();
  }
</script>

<svelte:window onkeydown={handleTrackerKeydown} />

<SeoHead
  origin={data.siteOrigin}
  title={i18n.m.seo.trackerTitle}
  description={i18n.m.seo.trackerDesc}
  noindex
/>

<div class="tracker-page flex flex-col gap-3 lg:h-[calc(100vh-92px)] lg:overflow-hidden">
  <!-- Compact Single-Row Command Header -->
  <header class="tracker-page__header flex shrink-0 flex-wrap items-center justify-between gap-2">
    <div class="flex items-center gap-2.5">
      <a
        href="/"
        class="inline-flex h-8 items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-2.5 text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary"
      >
        <ArrowLeft class="h-3.5 w-3.5" />
        <span class="hidden sm:inline">{i18n.m.tracker.backToFeed}</span>
      </a>

      <h1 class="text-sm font-semibold text-primary">{i18n.m.tracker.title}</h1>
    </div>

    <!-- Single-Level Segmented Navigation -->
    <div
      role="tablist"
      aria-label={i18n.m.tracker.tabsAria}
      class="tracker-page__tabs inline-flex items-center rounded-control border border-border-subtle bg-surface p-0.5 text-xs"
    >
      {#each TABS as tab (tab.id)}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          onclick={() => handleTabChange(tab.id)}
          class="tracker-page__tab {activeTab === tab.id ? 'bg-accent text-white shadow-xs' : 'text-secondary hover:text-primary'} inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 font-medium transition-colors cursor-pointer"
        >
          {#if tab.id === 'overview'}
            <LayoutGrid class="h-3.5 w-3.5" />
          {:else if tab.id === 'funnel'}
            <Filter class="h-3.5 w-3.5" />
          {:else if tab.id === 'sources'}
            <Globe2 class="h-3.5 w-3.5" />
          {:else if tab.id === 'summary'}
            <CalendarRange class="h-3.5 w-3.5" />
          {:else}
            <Kanban class="h-3.5 w-3.5" />
          {/if}
          <span>{tab.label}</span>
          {#if tab.id === 'board'}
            <span
              class="rounded px-1 font-mono tabular-nums text-[10px] {activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-muted text-text-muted'}"
            >
              {localJobs.length}
            </span>
          {/if}
        </button>
      {/each}
    </div>

    <!-- Period Filter + Add Manual Job -->
    <div class="flex items-center gap-2">
      <div
        role="group"
        aria-label={i18n.m.tracker.periodAria}
        class="inline-flex items-center rounded-control border border-border-subtle bg-surface p-0.5 text-[11px]"
      >
        {#each PERIODS as item (item.id)}
          <button
            type="button"
            aria-pressed={period === item.id}
            onclick={() => handlePeriodChange(item.id)}
            class="{period === item.id ? 'bg-surface-hover text-primary font-semibold' : 'text-text-muted hover:text-primary'} h-6 rounded-md px-2 transition-colors cursor-pointer"
          >
            {item.label}
          </button>
        {/each}
      </div>

      <Button variant="primary" size="sm" onclick={() => (manualModalOpen = true)}>
        <Plus class="h-3.5 w-3.5" />
        <span class="hidden sm:inline">{i18n.m.tracker.addBtn}</span>
      </Button>
    </div>
  </header>

  <!-- Compact 5-Card KPI Row -->
  <BentoKpiRow
    insights={bentoInsights}
    weeklyApplied={data.analytics.weeklyApplied}
    weeklyGoal={data.analytics.weeklyGoal}
    staleCount={data.analytics.staleCount}
    onOpenStaleBoard={handleOpenStaleBoard}
    onOpenFunnel={() => handleTabChange('funnel')}
  />

  <!-- Main Single-Viewport Content Area -->
  <div class="tracker-page__main flex min-h-0 flex-1 flex-col">
    {#if activeTab === 'overview'}
      <TrackerOverviewTab
        insights={bentoInsights}
        {ghostJobs}
        {expiringSavedJobs}
        staleCount={data.analytics.staleCount}
        {nudgeBusy}
        {cleaningExpired}
        onOpenTab={(t) => handleTabChange(t)}
        onOpenStaleBoard={handleOpenStaleBoard}
        onQuickGhostClose={handleQuickGhostClose}
        onCleanupExpiredSaved={handleCleanupExpiredSaved}
        onAcceptNudge={handleAcceptNudge}
      />
    {:else if activeTab === 'funnel'}
      <TrackerFunnelTab
        insights={bentoInsights}
        {nudgeBusy}
        onAddExcludedKeyword={handleAcceptNudge}
      />
    {:else if activeTab === 'sources' && marketInsights}
      <TrackerSourcesTab
        insights={bentoInsights}
        {marketInsights}
      />
    {:else if activeTab === 'summary'}
      <TrackerSummaryTab
        summary={summaryCache[String(summaryYear)] ?? null}
        loading={summaryLoading}
        error={summaryError}
        selectedYear={summaryYear}
        onSelectYear={(y) => (summaryYear = y)}
        onRetry={() => void ensureSummaryLoaded(summaryYear, true)}
      />
    {:else}
      <!-- Board / Table Tab with internal scroll inside 100vh -->
      <div class="flex min-h-0 flex-1 flex-col gap-2.5">
        <div class="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div class="relative w-full max-w-xs">
            <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <input
              type="search"
              bind:value={searchQuery}
              placeholder={i18n.m.tracker.searchPlaceholder}
              class="h-8 w-full rounded-control border border-border-subtle bg-surface pl-8 pr-3 text-xs text-primary placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
            />
          </div>

          <div class="flex items-center gap-2">
            {#if data.analytics.staleCount > 0}
              <button
                type="button"
                onclick={() => (onlyStale = !onlyStale)}
                aria-pressed={onlyStale}
                class="{onlyStale ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'border-border-subtle bg-surface text-secondary hover:text-primary'} inline-flex h-8 items-center gap-1.5 rounded-control border px-2.5 text-xs font-medium transition-colors cursor-pointer"
              >
                <BarChart3 class="h-3.5 w-3.5" />
                <span>{i18n.fmt(i18n.m.tracker.staleBtn, { count: data.analytics.staleCount })}</span>
              </button>
            {/if}

            <div class="inline-flex items-center rounded-control border border-border-subtle bg-surface p-0.5 text-[11px]">
              <button
                type="button"
                onclick={() => (boardDisplayMode = 'kanban')}
                aria-pressed={boardDisplayMode === 'kanban'}
                class="{boardDisplayMode === 'kanban' ? 'bg-surface-hover text-primary font-medium' : 'text-text-muted hover:text-primary'} inline-flex h-6 items-center gap-1 rounded-md px-2 transition-colors cursor-pointer"
              >
                <Kanban class="h-3 w-3" />
                <span>{i18n.m.tracker.modeKanban}</span>
              </button>
              <button
                type="button"
                onclick={() => (boardDisplayMode = 'table')}
                aria-pressed={boardDisplayMode === 'table'}
                class="{boardDisplayMode === 'table' ? 'bg-surface-hover text-primary font-medium' : 'text-text-muted hover:text-primary'} inline-flex h-6 items-center gap-1 rounded-md px-2 transition-colors cursor-pointer"
              >
                <Table2 class="h-3 w-3" />
                <span>{i18n.m.tracker.modeTable}</span>
              </button>
            </div>
          </div>
        </div>

        {#if boardDisplayMode === 'kanban'}
          <TrackerBoard
            jobs={filteredJobs}
            staleIds={staleIdSet}
            {busyJobId}
            {cleaningExpired}
            onSelect={(job) => (selectedJob = job)}
            onMove={handleMove}
            onQuickGhostClose={handleQuickGhostClose}
            onCleanupExpiredSaved={handleCleanupExpiredSaved}
          />
        {:else}
          <TrackerTableView
            jobs={filteredJobs}
            staleIds={staleIdSet}
            {busyJobId}
            onSelect={(job) => (selectedJob = job)}
            onMove={handleMove}
          />
        {/if}
      </div>
    {/if}
  </div>
</div>

<JobDetailsDrawer
  job={selectedJob}
  busy={selectedJob !== null && busyJobId === selectedJob.id}
  onClose={() => (selectedJob = null)}
  onStatusChange={handleMove}
  onQuickGhostClose={handleQuickGhostClose}
  onSaveDetails={handleSaveDetails}
/>

<ManualJobModal
  open={manualModalOpen}
  onClose={() => (manualModalOpen = false)}
  onCreated={handleManualCreated}
/>

<SkipFeedbackToast
  toast={skipToast}
  paused={skipToastPaused}
  onUndo={handleUndoSkipToast}
  onConfirm={handleConfirmSkipToast}
  onSelectReason={handleSelectSkipReason}
  onMuteCompany={handleMuteCompanyFromToast}
  onPauseChange={handleSkipToastPauseChange}
/>
