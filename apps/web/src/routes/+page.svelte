<script lang="ts">
  import { untrack } from 'svelte';
  import { beforeNavigate, goto, invalidateAll } from '$app/navigation';
  import { navigating } from '$app/state';
  import {
    applyPresetToFilters,
    computeAppliedElapsed,
    resolveProfileShields,
    type CandidateProfile,
    type JobRecord,
    type JobSort,
    type JobStatus,
    type PresetFilterSnapshot,
    type SaveIntent,
    type ShieldKey,
    type SkipNudge,
    type SkipReason,
    type SourceSlug,
    type StackPreset
  } from '@jobfeed/shared';
  import { ArrowUp } from 'lucide-svelte';
  import { trackEvent } from '$lib/pulse/client';
  import FiltersSidebar from '$lib/components/filters/FiltersSidebar.svelte';
  import JobDetailsDrawer from '$lib/components/jobs/details/JobDetailsDrawer.svelte';
  import JobDetailsPanel from '$lib/components/jobs/details/JobDetailsPanel.svelte';
  import JobsList from '$lib/components/jobs/list/JobsList.svelte';
  import JobDetailsSkeleton from '$lib/components/jobs/skeleton/JobDetailsSkeleton.svelte';
  import type { FilterChipRemoveAction } from '$lib/components/jobs/list/JobsPresetsBar.svelte';
  import ShortcutsHelpModal from '$lib/components/jobs/list/ShortcutsHelpModal.svelte';
  import SaveFeedbackToast, {
    type SaveToastState
  } from '$lib/components/jobs/list/SaveFeedbackToast.svelte';
  import SkipFeedbackToast, {
    type SkipToastState
  } from '$lib/components/jobs/list/SkipFeedbackToast.svelte';
  import OnboardingSpotlightTour from '$lib/components/onboarding/OnboardingSpotlightTour.svelte';
  import QuickStartChecklist from '$lib/components/onboarding/QuickStartChecklist.svelte';
  import SeoHead from '$lib/components/seo/SeoHead.svelte';
  import StatsGrid from '$lib/components/stats/StatsGrid.svelte';
  import { useI18n } from '$lib/i18n';
  import { buildHomeJsonLd } from '$lib/utils/seo/buildSeoMeta';
  import { createDelayedLoading } from '$lib/stores/delayedLoading.svelte';
  import { createJobsFilterState } from '$lib/stores/jobsFilter.svelte';
  import { liveFeed } from '$lib/stores/liveFeed.svelte';
  import { createVisitWatermark } from '$lib/stores/visitWatermark.svelte';
  import type { PageData } from './$types';

  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();

  const i18n = useI18n();

  $effect(() =>
    liveFeed.registerGuard(() => ({
      pathname: '/',
      hasOverlayOpen: Boolean(
        drawerJob || shortcutsOpen || spotlightTourOpen || skipToast || saveToast
      )
    }))
  );
  const hasProfile = $derived(data.profile !== null);
  const defaultSort: JobSort = 'newest';

  const ONBOARDING_DISMISSED_KEY = 'jobfeed_onboarding_dismissed';
  const ONBOARDING_SYNC_VISITED_KEY = 'jobfeed_onboarding_sync_visited';

  const isReturningUser = $derived(
    hasProfile &&
      data.workspace !== null &&
      data.workspace.trackerCount + data.workspace.skippedCount > 0
  );
  const hasFirstFeedAction = $derived(
    (data.workspace?.trackerCount ?? 0) + (data.workspace?.skippedCount ?? 0) > 0 ||
      data.stats.savedCount > 0
  );

  let checklistDismissed = $state(false);
  let checklistForcedOpen = $state(false);
  let syncStepVisited = $state(false);
  let spotlightTourOpen = $state(false);

  const showQuickStart = $derived(
    checklistForcedOpen || (!isReturningUser && !checklistDismissed)
  );

  $effect(() => {
    if (typeof window === 'undefined') return;
    try {
      checklistDismissed = window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1';
      syncStepVisited = window.localStorage.getItem(ONBOARDING_SYNC_VISITED_KEY) === '1';
    } catch {
      // Ignore storage access errors in private browsing modes
    }
  });

  function openProfileTab(tab: 'presets' | 'cv' | 'custom' | 'sync') {
    window.dispatchEvent(new CustomEvent('jobfeed:open-profile', { detail: { tab } }));
  }

  function handleOnboardingOpenSync() {
    syncStepVisited = true;
    try {
      window.localStorage.setItem(ONBOARDING_SYNC_VISITED_KEY, '1');
    } catch {
      // Ignore storage write errors
    }
    openProfileTab('sync');
  }

  function handleOnboardingFocusFirstJob() {
    const firstJob = visibleItems[0];
    if (firstJob) {
      focusedIndex = 0;
      handleSelectJob(firstJob);
      const cardEl = document.querySelector<HTMLElement>(`[data-job-id="${firstJob.id}"]`);
      cardEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function handleDismissQuickStart() {
    checklistDismissed = true;
    checklistForcedOpen = false;
    try {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage write errors
    }
  }

  function handleShowQuickStart() {
    checklistForcedOpen = true;
    scrollToFeedTop();
  }

  function toStorePayload(filters: PageData['filters']) {
    return {
      q: filters.q ?? '',
      sources: filters.sources ?? [],
      tags: filters.tags ?? [],
      tagMode: filters.tagMode ?? 'any',
      experienceMax: filters.experienceMax ?? null,
      workFormat: filters.workFormat ?? 'all',
      salaryMin: filters.salaryMin ?? 0,
      status: filters.status ?? 'all',
      sort: filters.sort ?? defaultSort,
      minScore: filters.minScore ?? null,
      since: filters.since ?? null,
      day: filters.day ?? null,
      showShielded: filters.showShielded ?? false,
      page: filters.page ?? 1,
      pageSize: filters.pageSize ?? 12
    };
  }

  const initialPayload = untrack(() => toStorePayload(data.filters));
  const filterStore = createJobsFilterState(initialPayload);
  const visitWatermark = createVisitWatermark(untrack(() => data.initialWatermarkMs));

  let navSeq = 0;
  let lastSyncedFilterKey = JSON.stringify(initialPayload);
  let inFlightNavCount = $state(0);
  let pendingPresetId = $state<string | null>(null);

  const isFeedLoading = $derived(
    inFlightNavCount > 0 ||
      Boolean(
        navigating.to &&
          navigating.from &&
          navigating.to.url.pathname === '/' &&
          navigating.from.url.pathname === '/'
      )
  );
  const feedSkeleton = createDelayedLoading(() => isFeedLoading, {
    delayMs: 120,
    minDisplayMs: 220
  });

  let drawerJob = $state<JobRecord | null>(null);
  let previewJobId = $state<number | null>(null);
  let busyJobId = $state<number | null>(null);
  let focusedIndex = $state(-1);
  let shortcutsOpen = $state(false);
  let scrollY = $state(0);
  let innerWidth = $state(0);
  let last24hSinceMs = $state<number | null>(null);

  // Optimistic Skip + Undo Toast + Adaptive Nudge state
  const DISMISSED_NUDGES_KEY = 'jobfeed_dismissed_skip_nudges';
  let exitingJobIdsList = $state<number[]>([]);
  let optimisticallySkippedIds = $state<number[]>([]);
  let skipToast = $state<SkipToastState | null>(null);
  let skipToastPaused = $state(false);
  let skipToastTimer: ReturnType<typeof setTimeout> | null = null;
  let skipToastRemainingMs = 5000;
  let skipToastStartedAt = 0;
  let skipToastSeq = 0;
  let saveToast = $state<SaveToastState | null>(null);
  let saveToastPaused = $state(false);
  let saveToastTimer: ReturnType<typeof setTimeout> | null = null;
  let saveToastRemainingMs = 4500;
  let saveToastStartedAt = 0;
  let saveToastSeq = 0;
  let cleaningExpired = $state(false);
  let dismissedNudgeKeys = $state<string[]>([]);
  let nudgesHydrated = $state(false);
  let nudgeBusy = $state(false);
  let statusWriteQueue: Promise<void> = Promise.resolve();

  function enqueueStatusWrite(task: () => Promise<void>): Promise<void> {
    const next = statusWriteQueue.then(task, task);
    statusWriteQueue = next.catch(() => {});
    return next;
  }

  const exitingJobIdsSet = $derived(new Set(exitingJobIdsList));
  const visibleItems = $derived(
    data.jobs.items.filter((item) => !optimisticallySkippedIds.includes(item.id))
  );
  const activeOptimisticSkipCount = $derived(
    data.jobs.items.filter((item) => optimisticallySkippedIds.includes(item.id)).length
  );
  const visibleTotal = $derived(
    Math.max(0, data.jobs.total - activeOptimisticSkipCount)
  );
  const activeSkipNudge = $derived.by(() => {
    if (!nudgesHydrated) return null;
    const dismissed = new Set(dismissedNudgeKeys);
    return (
      (data.skipNudges ?? []).find(
        (n) => !dismissed.has(`${n.kind}:${n.value.toLowerCase()}`)
      ) ?? null
    );
  });

  const isSplitView = $derived(innerWidth >= 1280);
  const onlyNewActive = $derived(filterStore.state.since !== null);
  const isLast24hActive = $derived(
    filterStore.state.since !== null &&
      (filterStore.state.since === last24hSinceMs ||
        Math.abs(Date.now() - filterStore.state.since - 24 * 60 * 60 * 1000) <= 15 * 60 * 1000)
  );
  const totalActiveFilters = $derived(filterStore.activeFilterCount + (onlyNewActive ? 1 : 0));
  const unseenSummary = $derived(visitWatermark.summarizeUnseen(data.jobs.freshStamps));
  const filterSnapshot = $derived<PresetFilterSnapshot>({
    q: filterStore.state.q,
    sources: filterStore.state.sources,
    tags: filterStore.state.tags,
    tagMode: filterStore.state.tagMode,
    experienceMax: filterStore.state.experienceMax,
    workFormat: filterStore.state.workFormat,
    salaryMin: filterStore.state.salaryMin,
    status: filterStore.state.status,
    minScore: filterStore.state.minScore,
    since: filterStore.state.since,
    day: filterStore.state.day
  });

  const previewJob = $derived.by(() => {
    if (visibleItems.length === 0) return null;
    if (previewJobId !== null) {
      const matched = visibleItems.find((item) => item.id === previewJobId);
      if (matched) return matched;
    }
    return visibleItems[0] ?? null;
  });

  $effect(() => {
    const cleanupWatermark = visitWatermark.init();

    try {
      const raw = localStorage.getItem(DISMISSED_NUDGES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          dismissedNudgeKeys = parsed.filter((item): item is string => typeof item === 'string');
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      nudgesHydrated = true;
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        visitWatermark.persistVisitEnd();
      }
    };
    const handlePageHide = () => {
      visitWatermark.persistVisitEnd();
      clearSkipToastTimer();
      clearSaveToastTimer();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      cleanupWatermark();
      if (skipToastTimer !== null) {
        clearTimeout(skipToastTimer);
        skipToastTimer = null;
      }
      if (saveToastTimer !== null) {
        clearTimeout(saveToastTimer);
        saveToastTimer = null;
      }
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  });

  beforeNavigate(() => {
    clearSkipToastTimer();
    skipToast = null;
    skipToastPaused = false;
    clearSaveToastTimer();
    saveToast = null;
    saveToastPaused = false;
  });

  $effect(() => {
    const payload = toStorePayload(data.filters);
    const filterKey = JSON.stringify(payload);
    const items = data.jobs.items;

    if (inFlightNavCount === 0 && filterKey !== lastSyncedFilterKey) {
      lastSyncedFilterKey = filterKey;
      filterStore.syncFrom(payload);
      optimisticallySkippedIds = [];
      exitingJobIdsList = [];
    }

    untrack(() => {
      if (focusedIndex >= items.length) {
        focusedIndex = items.length > 0 ? 0 : -1;
      }

      if (drawerJob) {
        const updated = items.find((item) => item.id === drawerJob?.id);
        drawerJob = updated ?? null;
      }
    });
  });

  function scrollToFeedTop() {
    const el = document.getElementById('jobs-feed-top');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async function navigateWithFilters(
    resetPage = true,
    scrollFeed = false,
    presetId: string | null = null
  ) {
    if (resetPage) {
      filterStore.state.page = 1;
      focusedIndex = -1;
      previewJobId = null;
      drawerJob = null;
    }

    const mySeq = ++navSeq;
    pendingPresetId = presetId;
    inFlightNavCount += 1;

    const query = filterStore.toSearchParams(defaultSort).toString();
    try {
      await statusWriteQueue;
      await goto(query ? `/?${query}` : '/', { keepFocus: true, noScroll: true });
      if (mySeq === navSeq && scrollFeed) {
        scrollToFeedTop();
      }
    } finally {
      inFlightNavCount = Math.max(0, inFlightNavCount - 1);
      if (mySeq === navSeq) {
        pendingPresetId = null;
      }
    }
  }

  function handleReset() {
    filterStore.reset();
    filterStore.state.sort = defaultSort;
    last24hSinceMs = null;
    navigateWithFilters(true, false, 'all');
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

  function handleToggleShowShielded() {
    filterStore.state.showShielded = !filterStore.state.showShielded;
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
    visitWatermark.markAllSeen(unseenSummary.total);
    if (filterStore.state.since !== null) {
      filterStore.state.since = null;
      last24hSinceMs = null;
      navigateWithFilters(true, false);
    }
  }

  function handleUndoMarkAllSeen() {
    visitWatermark.undoMarkAllSeen();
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
    const next = applyPresetToFilters(preset, filterSnapshot);
    filterStore.state.q = next.q;
    filterStore.state.sources = next.sources;
    filterStore.state.tags = next.tags;
    filterStore.state.tagMode = next.tagMode;
    filterStore.state.experienceMax = next.experienceMax;
    filterStore.state.workFormat = next.workFormat;
    filterStore.state.salaryMin = next.salaryMin;
    filterStore.state.status = next.status;
    filterStore.state.minScore = next.minScore;
    filterStore.state.since = next.since;
    if (next.since === null) {
      last24hSinceMs = null;
    }
    if (preset.kind === 'reset') {
      filterStore.state.sort = defaultSort;
    }
    trackEvent('feed_filtered', {
      trigger: preset.kind === 'reset' ? 'reset' : 'preset',
      preset_id: preset.id,
      has_search: Boolean(filterStore.state.q.trim()),
      source_count: filterStore.state.sources.length,
      tag_count: filterStore.state.tags.length,
      day_selected: Boolean(filterStore.state.day)
    });
    navigateWithFilters(true, false, preset.id);
  }

  function handleRemoveFilterChip(action: FilterChipRemoveAction) {
    switch (action.kind) {
      case 'q':
        filterStore.state.q = '';
        break;
      case 'source':
        filterStore.state.sources = filterStore.state.sources.filter((s) => s !== action.value);
        break;
      case 'tag':
        filterStore.state.tags = filterStore.state.tags.filter(
          (t) => t.toLowerCase() !== action.value.toLowerCase()
        );
        if (filterStore.state.tags.length <= 1) {
          filterStore.state.tagMode = 'any';
        }
        break;
      case 'experienceMax':
        filterStore.state.experienceMax = null;
        break;
      case 'workFormat':
        filterStore.state.workFormat = 'all';
        break;
      case 'salaryMin':
        filterStore.state.salaryMin = 0;
        break;
      case 'status':
        filterStore.state.status = 'all';
        break;
      case 'minScore':
        filterStore.state.minScore = null;
        break;
      case 'since':
        filterStore.state.since = null;
        last24hSinceMs = null;
        break;
      case 'day':
        filterStore.state.day = null;
        break;
    }
    navigateWithFilters(true, false);
  }

  function handleSelectDay(day: string | null) {
    filterStore.state.day = day;
    if (day) {
      filterStore.state.since = null;
      last24hSinceMs = null;
    }
    trackEvent('feed_filtered', {
      trigger: 'calendar',
      has_search: Boolean(filterStore.state.q.trim()),
      source_count: filterStore.state.sources.length,
      tag_count: filterStore.state.tags.length,
      day_selected: Boolean(day)
    });
    navigateWithFilters(true, false);
  }

  function handleTagClick(tag: string) {
    if (!filterStore.state.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      filterStore.state.tags = [...filterStore.state.tags, tag];
      navigateWithFilters(true, false);
    }
  }

  function handleSelectJob(job: JobRecord) {
    previewJobId = job.id;
    visitWatermark.markRead(job.id);
    trackEvent('job_opened', {
      source: job.source,
      match_score: job.relevance?.score ?? null,
      had_salary: Boolean(job.salaryMin || job.salaryMax),
      status: job.status
    });

    const idx = data.jobs.items.findIndex((item) => item.id === job.id);
    if (idx >= 0) focusedIndex = idx;

    if (!isSplitView) {
      drawerJob = job;
    }
  }

  function clearSkipToastTimer() {
    if (skipToastTimer !== null) {
      clearTimeout(skipToastTimer);
      skipToastTimer = null;
    }
  }

  function clearSaveToastTimer() {
    if (saveToastTimer !== null) {
      clearTimeout(saveToastTimer);
      saveToastTimer = null;
    }
  }

  function startSaveToastCountdown(durationMs: number) {
    clearSaveToastTimer();
    saveToastRemainingMs = durationMs;
    saveToastStartedAt = Date.now();
    saveToastTimer = setTimeout(() => {
      saveToastTimer = null;
      void finishSaveToast();
    }, durationMs);
  }

  function handleSaveToastPauseChange(paused: boolean) {
    saveToastPaused = paused;
    if (!saveToast) return;
    if (paused) {
      const elapsed = Date.now() - saveToastStartedAt;
      saveToastRemainingMs = Math.max(400, saveToastRemainingMs - elapsed);
      clearSaveToastTimer();
    } else {
      startSaveToastCountdown(saveToastRemainingMs);
    }
  }

  async function finishSaveToast(options: { skipInvalidate?: boolean } = {}) {
    const pending = saveToast;
    clearSaveToastTimer();
    saveToast = null;
    saveToastPaused = false;
    if (!pending) return;

    await statusWriteQueue;
    if (!options.skipInvalidate) {
      await invalidateAll();
    }
  }

  function handleUndoSave(jobId: number) {
    const pending = saveToast?.jobId === jobId ? saveToast : null;
    clearSaveToastTimer();
    saveToast = null;
    saveToastPaused = false;
    if (!pending) return;

    const { previousStatus, relatedJobIds } = pending;
    void enqueueStatusWrite(async () => {
      try {
        await fetch(`/api/jobs/${jobId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            status: previousStatus,
            saveIntent: null,
            ...(relatedJobIds?.length ? { relatedJobIds } : {})
          })
        });
        await invalidateAll();
      } catch {
        // ignore rollback errors
      }
    });
  }

  function handleSelectSaveIntent(jobId: number, intent: SaveIntent) {
    if (!saveToast || saveToast.jobId !== jobId) return;
    const nextIntent: SaveIntent | null = saveToast.selectedIntent === intent ? null : intent;
    const nextDuration = nextIntent === null ? 3800 : 2800;
    const relatedJobIds = saveToast.relatedJobIds;

    saveToast = {
      ...saveToast,
      selectedIntent: nextIntent,
      durationMs: nextDuration,
      token: ++saveToastSeq
    };

    if (saveToastPaused) {
      saveToastRemainingMs = nextDuration;
      clearSaveToastTimer();
    } else {
      startSaveToastCountdown(nextDuration);
    }

    void enqueueStatusWrite(async () => {
      try {
        await fetch(`/api/jobs/${jobId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            status: 'saved',
            saveIntent: nextIntent,
            ...(relatedJobIds?.length ? { relatedJobIds } : {})
          })
        });
      } catch {
        // ignore transient errors
      }
    });
  }

  function handleToggleShortlist() {
    clearSaveToastTimer();
    saveToast = null;
    saveToastPaused = false;
    filterStore.state.status = filterStore.state.status === 'saved' ? 'all' : 'saved';
    if (filterStore.state.status === 'saved') {
      filterStore.state.since = null;
      last24hSinceMs = null;
    }
    navigateWithFilters(true, false, 'shortlist');
  }

  function handleOpenSkipped() {
    filterStore.state.status = 'hidden';
    filterStore.state.since = null;
    last24hSinceMs = null;
    navigateWithFilters(true, true);
  }

  function handleOpenShortlistFromToast() {
    clearSaveToastTimer();
    saveToast = null;
    saveToastPaused = false;
    filterStore.state.status = 'saved';
    filterStore.state.since = null;
    last24hSinceMs = null;
    navigateWithFilters(true, true, 'shortlist');
  }

  async function handleCleanupExpiredSaved(jobIds: number[]) {
    if (cleaningExpired || jobIds.length === 0) return;
    cleaningExpired = true;
    try {
      await enqueueStatusWrite(async () => {
        const res = await fetch('/api/jobs/batch-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobIds, status: 'hidden' })
        });
        if (res.ok) {
          await invalidateAll();
        }
      });
    } finally {
      cleaningExpired = false;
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

  /**
   * Завершення тосту після таймера або кнопки «Готово»: запис у D1 вже
   * відправлено в момент кліку, тому просто чекаємо чергу та синхронізуємо лічильники.
   */
  async function finishSkipToast(options: { skipInvalidate?: boolean } = {}) {
    const pending = skipToast;
    clearSkipToastTimer();
    skipToast = null;
    skipToastPaused = false;
    if (!pending) return;

    await statusWriteQueue;
    if (!options.skipInvalidate) {
      await invalidateAll();
      optimisticallySkippedIds = optimisticallySkippedIds.filter((id) => id !== pending.jobId);
    }
  }

  /**
   * Скасування скіпу (×, «Скасувати», Esc, ⌘Z): миттєво повертає картку в UI
   * і відкатує статус (або видаляє рядок для 'new') у D1, включно з дублікатами.
   */
  function handleUndoSkip(jobId: number) {
    const pending = skipToast?.jobId === jobId ? skipToast : null;
    clearSkipToastTimer();
    skipToast = null;
    skipToastPaused = false;
    exitingJobIdsList = exitingJobIdsList.filter((id) => id !== jobId);
    optimisticallySkippedIds = optimisticallySkippedIds.filter((id) => id !== jobId);

    if (!pending) return;
    const { previousStatus, relatedJobIds } = pending;
    const restoredJob = data.jobs.items.find((item) => item.id === jobId);
    trackEvent('job_skip_undone', { source: restoredJob?.source ?? 'unknown' });

    void enqueueStatusWrite(async () => {
      try {
        await fetch(`/api/jobs/${jobId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            status: previousStatus,
            skipReason: null,
            ...(relatedJobIds?.length ? { relatedJobIds } : {})
          })
        });
        await invalidateAll();
      } catch {
        // ignore rollback network errors
      }
    });
  }

  function handleConfirmSkip(jobId: number) {
    if (skipToast?.jobId !== jobId) return;
    void finishSkipToast();
  }

  function handleSelectSkipReason(jobId: number, reason: SkipReason) {
    if (!skipToast || skipToast.jobId !== jobId) return;

    const nextReason: SkipReason | null = skipToast.selectedReason === reason ? null : reason;
    const currentShields = resolveProfileShields(data.profile);
    const hasQuickFollowup =
      nextReason !== null &&
      (nextReason === 'toxic' ||
        nextReason === 'gambling_scam' ||
        (nextReason === 'level' && currentShields.excludeLead !== 'hide') ||
        (nextReason === 'language' && currentShields.languageMismatch !== 'hide'));

    const nextDuration = nextReason === null ? 4000 : hasQuickFollowup ? 5000 : 3000;
    const targetStatus = skipToast.targetStatus;
    const relatedJobIds = skipToast.relatedJobIds;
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

    // Одразу фіксуємо обрану причину в D1, щоб вона не загубилась при релоаді
    void enqueueStatusWrite(async () => {
      try {
        await fetch(`/api/jobs/${jobId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            status: targetStatus,
            skipReason: nextReason,
            ...(relatedJobIds?.length ? { relatedJobIds } : {})
          })
        });
      } catch {
        // ignore transient errors
      }
    });
  }

  async function handleEnableShieldFromToast(shield: ShieldKey) {
    const current = data.profile;
    const currentShields = resolveProfileShields(current);
    const nextProfile: CandidateProfile = {
      name: current?.name ?? 'Мій профіль',
      coreSkills: current?.coreSkills ?? [],
      secondarySkills: current?.secondarySkills ?? [],
      experienceYears: current?.experienceYears ?? null,
      preferredFormat: current?.preferredFormat ?? 'all',
      englishLevel: current?.englishLevel ?? 'any',
      ...(current?.knownLanguages?.length ? { knownLanguages: current.knownLanguages } : {}),
      shields: { ...currentShields, [shield]: 'hide' },
      stopWords: current?.stopWords ?? []
    };

    await finishSkipToast({ skipInvalidate: true });

    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextProfile)
    });
    if (res.ok) {
      await invalidateAll();
      optimisticallySkippedIds = [];
    }
  }

  async function handleMuteCompanyFromToast(company: string) {
    const reasonLabel =
      skipToast?.selectedReason === 'gambling_scam'
        ? 'Гемблінг / Скам'
        : 'Токсична компанія';
    await finishSkipToast({ skipInvalidate: true });
    await handleAcceptSkipNudge({
      kind: 'company',
      value: company,
      count: 1,
      reasonLabel
    });
    optimisticallySkippedIds = [];
  }

  function handleDismissSkipNudge(nudge: SkipNudge) {
    const key = `${nudge.kind}:${nudge.value.toLowerCase()}`;
    if (!dismissedNudgeKeys.includes(key)) {
      const next = [...dismissedNudgeKeys, key];
      dismissedNudgeKeys = next;
      try {
        localStorage.setItem(DISMISSED_NUDGES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  }

  async function handleAcceptSkipNudge(nudge: SkipNudge) {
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
        handleDismissSkipNudge(nudge);
        await invalidateAll();
      }
    } finally {
      nudgeBusy = false;
    }
  }

  async function handleStatusChange(jobId: number, status: JobStatus) {
    visitWatermark.markRead(jobId);

    // Миттєвий write-through Save: одразу зберігаємо у шортлист і показуємо SaveFeedbackToast
    // з 1-клік намірами (Топ / Під CV / Компанія / На вечір) та Undo.
    if (status === 'saved') {
      const targetJob = visibleItems.find((item) => item.id === jobId) ?? drawerJob;
      clearSkipToastTimer();
      skipToast = null;
      skipToastPaused = false;

      const relatedJobIds = Array.from(
        new Set(
          (targetJob?.duplicateSources ?? [])
            .map((link) => link.jobId)
            .filter((id) => id !== jobId)
        )
      );

      if (targetJob) {
        trackEvent('job_saved', {
          source: targetJob.source,
          intent: targetJob.saveIntent ?? null,
          match_score: targetJob.relevance?.score ?? null
        });
        clearSaveToastTimer();
        saveToastPaused = false;
        saveToast = {
          jobId,
          ...(relatedJobIds.length > 0 ? { relatedJobIds } : {}),
          title: targetJob.title,
          company: targetJob.company,
          previousStatus: targetJob.status,
          selectedIntent: targetJob.saveIntent ?? null,
          durationMs: 4500,
          token: ++saveToastSeq
        };
        startSaveToastCountdown(4500);
      }

      if (drawerJob?.id === jobId) {
        drawerJob = { ...drawerJob, status: 'saved', savedAt: drawerJob.savedAt ?? new Date() };
      }

      void enqueueStatusWrite(async () => {
        try {
          const response = await fetch(`/api/jobs/${jobId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            keepalive: true,
            body: JSON.stringify({
              status: 'saved',
              ...(relatedJobIds.length > 0 ? { relatedJobIds } : {})
            })
          });
          if (response.ok) {
            await invalidateAll();
          }
        } catch {
          // ignore transient errors
        }
      });
      return;
    }

    // Миттєвий write-through Skip: одразу пишемо в D1 (включно з крос-джерельними дублікатами),
    // щоб релоад або навігація не повертали скіпнуту картку; Undo / × робить чистий відкат.
    if (status === 'hidden' && filterStore.state.status !== 'hidden') {
      const targetJob = visibleItems.find((item) => item.id === jobId);
      if (!targetJob || exitingJobIdsSet.has(jobId)) return;

      clearSkipToastTimer();
      clearSaveToastTimer();
      saveToast = null;
      saveToastPaused = false;

      if (drawerJob?.id === jobId) drawerJob = null;
      if (previewJobId === jobId) {
        const curIdx = visibleItems.findIndex((item) => item.id === jobId);
        const nextPreview = visibleItems[curIdx + 1] ?? visibleItems[curIdx - 1] ?? null;
        previewJobId = nextPreview?.id ?? null;
      }

      const wasApplied =
        targetJob.status === 'applied' ||
        targetJob.status === 'interview' ||
        targetJob.status === 'offer' ||
        Boolean(targetJob.appliedAt);

      const elapsedInfo = wasApplied ? computeAppliedElapsed(targetJob) : null;
      const targetStatus: JobStatus = wasApplied ? 'rejected' : 'hidden';
      const defaultReason: SkipReason | null =
        wasApplied && elapsedInfo?.canCloseAsGhost ? 'ghosting' : null;

      const relatedJobIds = Array.from(
        new Set(
          (targetJob.duplicateSources ?? [])
            .map((link) => link.jobId)
            .filter((id) => id !== jobId)
        )
      );

      exitingJobIdsList = [...exitingJobIdsList, jobId];
      skipToastPaused = false;
      skipToast = {
        jobId,
        ...(relatedJobIds.length > 0 ? { relatedJobIds } : {}),
        title: targetJob.title,
        company: targetJob.company,
        previousStatus: targetJob.status,
        targetStatus,
        context: wasApplied ? 'post-apply' : 'pre-apply',
        ...(wasApplied ? { actionVerb: i18n.m.details.postApplyCloseVerb } : {}),
        selectedReason: defaultReason,
        companyMuted: false,
        durationMs: 5000,
        token: ++skipToastSeq
      };
      startSkipToastCountdown(5000);
      trackEvent('job_skipped', {
        source: targetJob.source,
        reason: defaultReason,
        context: wasApplied ? 'post-apply' : 'pre-apply'
      });

      setTimeout(() => {
        if (exitingJobIdsList.includes(jobId)) {
          optimisticallySkippedIds = [...optimisticallySkippedIds, jobId];
          exitingJobIdsList = exitingJobIdsList.filter((id) => id !== jobId);
        }
      }, 260);

      void enqueueStatusWrite(async () => {
        try {
          const response = await fetch(`/api/jobs/${jobId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            keepalive: true,
            body: JSON.stringify({
              status: targetStatus,
              ...(defaultReason ? { skipReason: defaultReason } : {}),
              ...(relatedJobIds.length > 0 ? { relatedJobIds } : {})
            })
          });
          if (!response.ok) {
            exitingJobIdsList = exitingJobIdsList.filter((id) => id !== jobId);
            optimisticallySkippedIds = optimisticallySkippedIds.filter((id) => id !== jobId);
          }
        } catch {
          exitingJobIdsList = exitingJobIdsList.filter((id) => id !== jobId);
          optimisticallySkippedIds = optimisticallySkippedIds.filter((id) => id !== jobId);
        }
      });
      return;
    }

    if (busyJobId !== null) return;
    const statusTargetJob = visibleItems.find((item) => item.id === jobId) ?? drawerJob;
    busyJobId = jobId;

    try {
      await enqueueStatusWrite(async () => {
        const response = await fetch(`/api/jobs/${jobId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status })
        });
        if (response.ok) {
          if (status === 'applied' && statusTargetJob) {
            trackEvent('job_applied', {
              source: statusTargetJob.source,
              match_score: statusTargetJob.relevance?.score ?? null,
              had_salary: Boolean(statusTargetJob.salaryMin || statusTargetJob.salaryMax),
              from_shortlist: statusTargetJob.status === 'saved'
            });
          }
          if (drawerJob?.id === jobId) {
            drawerJob = { ...drawerJob, status };
          }
          await invalidateAll();
        }
      });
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
    const response = await fetch(`/api/jobs/${jobId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (response.ok) {
      const resData = (await response.json()) as { job?: JobRecord };
      if (drawerJob?.id === jobId && resData.job) {
        drawerJob = { ...drawerJob, ...resData.job };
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
    if (spotlightTourOpen) return;
    const target = event.target as HTMLElement | null;
    const isTyping =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if (event.key === 'Escape') {
      if (skipToast) {
        event.preventDefault();
        handleUndoSkip(skipToast.jobId);
      } else if (saveToast) {
        event.preventDefault();
        void finishSaveToast();
      } else if (shortcutsOpen) {
        shortcutsOpen = false;
      } else if (drawerJob) {
        drawerJob = null;
      } else {
        focusedIndex = -1;
      }
      return;
    }

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
      if (skipToast && !isTyping) {
        event.preventDefault();
        handleUndoSkip(skipToast.jobId);
        return;
      }
      if (saveToast && !isTyping) {
        event.preventDefault();
        handleUndoSave(saveToast.jobId);
        return;
      }
    }

    if (isTyping || event.metaKey || event.ctrlKey || event.altKey) return;

    if (event.key === '?') {
      event.preventDefault();
      shortcutsOpen = !shortcutsOpen;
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

    const totalItems = visibleItems.length;
    if (totalItems === 0) return;

    if (event.key === 'j' || event.key === 'J' || event.key === 'ArrowDown') {
      event.preventDefault();
      focusedIndex = focusedIndex < totalItems - 1 ? focusedIndex + 1 : 0;
      const nextJob = visibleItems[focusedIndex];
      previewJobId = nextJob?.id ?? null;
      if (nextJob) visitWatermark.markRead(nextJob.id);
      scrollFocusedCardIntoView(focusedIndex);
      return;
    }

    if (event.key === 'k' || event.key === 'K' || event.key === 'ArrowUp') {
      event.preventDefault();
      focusedIndex = focusedIndex > 0 ? focusedIndex - 1 : totalItems - 1;
      const prevJob = visibleItems[focusedIndex];
      previewJobId = prevJob?.id ?? null;
      if (prevJob) visitWatermark.markRead(prevJob.id);
      scrollFocusedCardIntoView(focusedIndex);
      return;
    }

    const activeJob =
      focusedIndex >= 0
        ? visibleItems[focusedIndex]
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
    } else if (event.key === 'h' || event.key === 'H' || event.key === 'x' || event.key === 'X') {
      event.preventDefault();
      handleStatusChange(activeJob.id, activeJob.status === 'hidden' ? 'new' : 'hidden');
    }
  }
  const homeSeoDescription = $derived(
    data.stats.total > 0
      ? i18n.fmt(i18n.m.seo.homeDescWithCount, { count: data.stats.total })
      : i18n.m.seo.homeDescDefault
  );

  const homeJsonLd = $derived(buildHomeJsonLd(data.siteOrigin, data.stats.total));
</script>

<SeoHead
  origin={data.siteOrigin}
  title={i18n.m.seo.homeTitle}
  description={homeSeoDescription}
  jsonLd={homeJsonLd}
/>

<svelte:window bind:scrollY bind:innerWidth onkeydown={handleGlobalKeydown} />

<div class="dashboard-page space-y-5">
  <StatsGrid
    stats={data.stats}
    filteredTotal={data.jobs.total}
    hasActiveFilters={totalActiveFilters > 0}
    activeSourcesCount={data.activeSourcesCount}
    sourcesCount={data.sourcesCount}
    selectedSources={filterStore.state.sources}
    selectedDay={filterStore.state.day}
    {isLast24hActive}
    onSelectSource={handleStatsSelectSource}
    onClearSources={handleStatsClearSources}
    onToggleLast24h={handleToggleLast24h}
    onSelectDay={handleSelectDay}
  />

  <div class="dashboard-page__content flex flex-col gap-5 lg:flex-row">
    <FiltersSidebar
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
      items={visibleItems}
      total={visibleTotal}
      page={data.jobs.page}
      pageSize={data.jobs.pageSize}
      totalPages={data.jobs.totalPages}
      sort={filterStore.state.sort}
      statusFilter={filterStore.state.status}
      {hasProfile}
      filterState={filterSnapshot}
      {pendingPresetId}
      {isLast24hActive}
      savedCount={data.stats.trackerBreakdown.saved}
      medianSalaryUsd={data.stats.medianSalaryUsd}
      activeSourcesCount={data.activeSourcesCount}
      sourcesCount={data.sourcesCount}
      lastRunAt={data.stats.lastRunAt}
      calendarByDay={data.stats.calendarByDay}
      selectedDay={filterStore.state.day}
      {cleaningExpired}
      {focusedIndex}
      selectedJobId={previewJob?.id ?? null}
      {busyJobId}
      exitingJobIds={exitingJobIdsSet}
      {activeSkipNudge}
      {nudgeBusy}
      hasActiveFilters={filterStore.activeFilterCount > 0 || onlyNewActive}
      {unseenSummary}
      watermarkMs={visitWatermark.watermarkMs}
      undoSnapshot={visitWatermark.undoSnapshot}
      {onlyNewActive}
      shieldSummary={data.jobs.shieldSummary}
      showShielded={filterStore.state.showShielded}
      isFiltering={isFeedLoading}
      showSkeleton={feedSkeleton.visible}
      getJobFreshness={(job) => visitWatermark.getFreshness(job)}
      onSelect={handleSelectJob}
      onStatusChange={handleStatusChange}
      onMarkJobRead={(id) => visitWatermark.markRead(id)}
      onAcceptSkipNudge={handleAcceptSkipNudge}
      onDismissSkipNudge={handleDismissSkipNudge}
      onToggleShowShielded={handleToggleShowShielded}
      onTagClick={handleTagClick}
      onSortChange={handleSortChange}
      onPresetSelect={handlePresetSelect}
      onToggleShortlist={handleToggleShortlist}
      onOpenSkipped={handleOpenSkipped}
      onCleanupExpiredSaved={handleCleanupExpiredSaved}
      onRemoveFilterChip={handleRemoveFilterChip}
      onToggleOnlyNew={handleToggleOnlyNew}
      onMarkAllSeen={handleMarkAllSeen}
      onUndoMarkAllSeen={handleUndoMarkAllSeen}
      onSelectFreshSource={handleStatsSelectSource}
      onSelectDay={handleSelectDay}
      onPageChange={handlePageChange}
      onPageSizeChange={handlePageSizeChange}
      onResetFilters={handleReset}
      onOpenShortcuts={() => (shortcutsOpen = true)}
    >
      {#snippet quickStartSlot()}
        {#if showQuickStart}
          <QuickStartChecklist
            {hasProfile}
            hasFirstAction={hasFirstFeedAction}
            hasSyncVisited={syncStepVisited}
            onOpenProfile={() => openProfileTab(hasProfile ? 'custom' : 'presets')}
            onFocusFirstJob={handleOnboardingFocusFirstJob}
            onOpenSync={handleOnboardingOpenSync}
            onStartTour={() => (spotlightTourOpen = true)}
            onDismiss={handleDismissQuickStart}
          />
        {/if}
      {/snippet}
    </JobsList>

    {#if feedSkeleton.visible}
      <JobDetailsSkeleton />
    {:else}
      <JobDetailsPanel
        job={previewJob}
        busy={previewJob !== null && busyJobId === previewJob.id}
        onStatusChange={handleStatusChange}
        onQuickGhostClose={(job) => void handleStatusChange(job.id, 'hidden')}
        onSaveDetails={handleSaveDetails}
        onExpandDrawer={(job) => (drawerJob = job)}
      />
    {/if}
  </div>
</div>

{#if liveFeed.pendingNewJobs > 0}
  <button
    type="button"
    onclick={() => void liveFeed.applyPendingJobs({ scrollToTop: true })}
    disabled={liveFeed.pullingPending}
    title={i18n.m.stats.newJobsPillTitle}
    class="dashboard-page__live-pill fixed top-[4.25rem] left-1/2 z-30 inline-flex h-9 -translate-x-1/2 items-center gap-2 rounded-full border border-emerald-500/50 bg-surface/95 px-3.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 shadow-lg backdrop-blur-md transition-all hover:border-emerald-500 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 cursor-pointer"
  >
    <span class="h-2 w-2 rounded-full bg-emerald-500 animate-pulse motion-reduce:animate-none" aria-hidden="true"></span>
    <span>
      {i18n.fmt(i18n.m.stats.liveBannerText, {
        count: liveFeed.pendingNewJobs,
        unit: i18n.plural(liveFeed.pendingNewJobs, i18n.m.common.plurals.jobsAcc)
      })}
    </span>
    <span class="rounded-full bg-emerald-500/18 px-2 py-0.5 font-mono text-[11px] font-semibold">
      {i18n.m.stats.liveBannerBtn}
    </span>
  </button>
{/if}

{#if scrollY > 420}
  <button
    type="button"
    onclick={scrollToFeedTop}
    aria-label={i18n.m.ui.scrollTopAria}
    class="dashboard-page__scroll-top fixed bottom-[4.25rem] right-5 z-30 inline-flex h-9 items-center gap-1.5 rounded-full border border-border-strong bg-surface/95 px-3.5 text-xs font-medium text-primary shadow-lg backdrop-blur-sm transition-all hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 2xl:right-8 cursor-pointer"
  >
    <ArrowUp class="h-3.5 w-3.5" />
    <span>{i18n.m.ui.scrollTop}</span>
  </button>
{/if}

<JobDetailsDrawer
  job={drawerJob}
  busy={drawerJob !== null && busyJobId === drawerJob.id}
  onClose={() => (drawerJob = null)}
  onStatusChange={handleStatusChange}
  onQuickGhostClose={(job) => void handleStatusChange(job.id, 'hidden')}
  onSaveDetails={handleSaveDetails}
/>

<ShortcutsHelpModal
  open={shortcutsOpen}
  onClose={() => (shortcutsOpen = false)}
  onStartTour={() => (spotlightTourOpen = true)}
  onShowChecklist={handleShowQuickStart}
/>

<OnboardingSpotlightTour
  open={spotlightTourOpen}
  onClose={() => (spotlightTourOpen = false)}
  onOpenProfile={() => openProfileTab(hasProfile ? 'custom' : 'presets')}
/>

<SkipFeedbackToast
  toast={skipToast}
  paused={skipToastPaused}
  shields={resolveProfileShields(data.profile)}
  onUndo={handleUndoSkip}
  onConfirm={handleConfirmSkip}
  onSelectReason={handleSelectSkipReason}
  onMuteCompany={handleMuteCompanyFromToast}
  onEnableShield={handleEnableShieldFromToast}
  onPauseChange={handleSkipToastPauseChange}
/>

<SaveFeedbackToast
  toast={saveToast}
  savedCount={data.stats.trackerBreakdown.saved}
  paused={saveToastPaused}
  onSelectIntent={handleSelectSaveIntent}
  onUndo={handleUndoSave}
  onOpenShortlist={handleOpenShortlistFromToast}
  onDismiss={() => void finishSaveToast()}
  onPauseChange={handleSaveToastPauseChange}
/>
