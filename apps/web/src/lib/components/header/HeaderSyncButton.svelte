<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation';
  import { page } from '$app/state';
  import { ChevronDown, RefreshCw } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { trackEvent } from '$lib/pulse/client';
  import { liveFeed } from '$lib/stores/liveFeed.svelte';
  import SyncStatusPopover, {
    type SyncPlannedSource,
    type SyncPopoverState,
    type SyncRunBadge
  } from './SyncStatusPopover.svelte';

  interface Props {
    onSyncingChange?: (syncing: boolean) => void;
  }

  let { onSyncingChange }: Props = $props();
  const i18n = useI18n();

  let containerEl = $state<HTMLDivElement | null>(null);
  let syncing = $state(false);
  let popoverOpen = $state(false);
  let popoverState = $state<SyncPopoverState | null>(null);
  let stateToken = 0;

  const progressRatio = $derived.by(() => {
    if (!syncing || !popoverState || popoverState.expectedTasks <= 0) return 0;
    return Math.min(1, Math.max(0.08, popoverState.completedTasks / popoverState.expectedTasks));
  });

  function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function setSyncing(next: boolean) {
    syncing = next;
    onSyncingChange?.(next);
    if (next) {
      liveFeed.reportManualSyncState({ syncing: true, completed: 0, expected: 0, lastSource: null });
    }
  }

  function updatePopover(next: Omit<SyncPopoverState, 'token'>) {
    popoverState = { ...next, token: ++stateToken };
  }

  function handleButtonClick() {
    if (syncing) {
      popoverOpen = !popoverOpen;
      return;
    }
    void runSync();
  }

  async function handleShowNew() {
    popoverOpen = false;
    if (page.url.pathname !== '/') {
      await goto('/');
      return;
    }
    const el = document.getElementById('jobs-feed-top');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async function runSync() {
    if (syncing) return;
    trackEvent('feed_sync_triggered', { scope: 'all' });
    setSyncing(true);
    popoverOpen = true;

    updatePopover({
      phase: 'loading',
      title: i18n.m.header.syncStartingTitle,
      detail: i18n.m.header.syncStartingDetail,
      completedTasks: 0,
      expectedTasks: 0,
      totalFound: 0,
      totalCreated: 0,
      plannedSources: [],
      runs: []
    });

    try {
      const response = await fetch('/api/sync', { method: 'POST' });
      const data = (await response.json()) as {
        queued?: boolean;
        sourcesCount?: number;
        messagesCount?: number;
        mode?: 'queue' | 'local-direct';
        startedAt?: number;
        message?: string;
        plannedSources?: SyncPlannedSource[];
        runs?: SyncRunBadge[];
        error?: string;
      };

      const plannedSources = data.plannedSources ?? [];

      if (!response.ok) {
        updatePopover({
          phase: 'error',
          title: i18n.m.header.syncErrorTitle,
          detail: data.error ?? data.message ?? i18n.m.header.syncErrorFallback,
          completedTasks: 0,
          expectedTasks: 0,
          totalFound: 0,
          totalCreated: 0,
          plannedSources,
          runs: []
        });
        return;
      }

      if (data.mode === 'queue' && data.queued) {
        const since = (data.startedAt ?? Date.now()) - 2000;
        const expectedTasks = Math.max(1, data.messagesCount ?? data.sourcesCount ?? 1);
        liveFeed.reportManualSyncState({ syncing: true, completed: 0, expected: expectedTasks });
        const tasksUnit = i18n.plural(expectedTasks, i18n.m.common.plurals.tasks);
        const maxAttempts = 16;
        let lastRuns: SyncRunBadge[] = [];
        let lastCompleted = 0;
        let lastFound = 0;
        let lastCreated = 0;

        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
          updatePopover({
            phase: 'loading',
            title: i18n.m.header.syncBgTitle,
            detail:
              lastCompleted > 0
                ? i18n.fmt(i18n.m.header.syncBgProgress, {
                    done: Math.min(lastCompleted, expectedTasks),
                    total: expectedTasks,
                    unit: tasksUnit
                  })
                : i18n.fmt(i18n.m.header.syncBgQueued, {
                    total: expectedTasks,
                    unit: tasksUnit
                  }),
            completedTasks: lastCompleted,
            expectedTasks,
            totalFound: lastFound,
            totalCreated: lastCreated,
            plannedSources,
            runs: lastRuns
          });

          await sleep(1600);

          const pollRes = await fetch(`/api/sync?since=${since}`);
          if (!pollRes.ok) continue;

          const pollData = (await pollRes.json()) as {
            runs: SyncRunBadge[];
            completedCount?: number;
            totalFound: number;
            totalCreated: number;
          };

          if (pollData.runs.length > 0) {
            lastRuns = pollData.runs;
            lastCompleted = pollData.completedCount ?? pollData.runs.length;
            lastFound = pollData.totalFound;
            lastCreated = pollData.totalCreated;
            liveFeed.reportManualSyncState({
              syncing: true,
              completed: lastCompleted,
              expected: expectedTasks,
              lastSource: lastRuns[0]?.source ?? null
            });

            if (lastCompleted >= expectedTasks) {
              break;
            }
          }
        }

        await invalidateAll();
        liveFeed.reportManualSyncState({
          syncing: false,
          completed: lastCompleted,
          expected: expectedTasks,
          finishedStatus: lastCompleted >= expectedTasks ? 'success' : 'partial',
          createdCount: lastCreated
        });
        popoverOpen = true;

        if (lastRuns.length > 0) {
          const allDone = lastCompleted >= expectedTasks;
          const jobsUnit = i18n.plural(lastFound, i18n.m.common.plurals.jobsAcc);
          updatePopover({
            phase: allDone ? 'success' : 'partial',
            title: allDone ? i18n.m.header.syncDoneTitle : i18n.m.header.syncPartialTitle,
            detail: allDone
              ? i18n.fmt(i18n.m.header.syncDoneDetail, {
                  found: lastFound,
                  unit: jobsUnit,
                  created: lastCreated
                })
              : i18n.fmt(i18n.m.header.syncPartialDetail, {
                  found: lastFound,
                  created: lastCreated
                }),
            completedTasks: lastCompleted,
            expectedTasks,
            totalFound: lastFound,
            totalCreated: lastCreated,
            plannedSources,
            runs: lastRuns
          });
        } else {
          updatePopover({
            phase: 'partial',
            title: i18n.m.header.syncQueuedTitle,
            detail: i18n.fmt(i18n.m.header.syncQueuedDetail, {
              total: expectedTasks,
              unit: tasksUnit
            }),
            completedTasks: 0,
            expectedTasks,
            totalFound: 0,
            totalCreated: 0,
            plannedSources,
            runs: []
          });
        }
        return;
      }

      const directRuns = data.runs ?? [];
      const totalFound = directRuns.reduce((sum, r) => sum + r.jobsFound, 0);
      const totalCreated = directRuns.reduce((sum, r) => sum + r.jobsCreated, 0);
      await invalidateAll();
      liveFeed.reportManualSyncState({
        syncing: false,
        completed: directRuns.length,
        expected: Math.max(directRuns.length, plannedSources.length),
        finishedStatus: directRuns.some((r) => r.status === 'error') ? 'partial' : 'success',
        createdCount: totalCreated
      });
      popoverOpen = true;

      updatePopover({
        phase: 'success',
        title: i18n.m.header.syncFeedUpdated,
        detail: data.message ?? i18n.m.header.syncSuccessFallback,
        completedTasks: directRuns.length,
        expectedTasks: Math.max(directRuns.length, plannedSources.length),
        totalFound,
        totalCreated,
        plannedSources,
        runs: directRuns
      });
    } catch {
      popoverOpen = true;
      updatePopover({
        phase: 'error',
        title: i18n.m.header.syncNetErrorTitle,
        detail: i18n.m.header.syncNetErrorDetail,
        completedTasks: 0,
        expectedTasks: 0,
        totalFound: 0,
        totalCreated: 0,
        plannedSources: [],
        runs: []
      });
    } finally {
      if (liveFeed.isSyncing) {
        liveFeed.reportManualSyncState({ syncing: false });
      }
      setSyncing(false);
    }
  }

  $effect(() => {
    const handleExternalSync = () => {
      if (syncing) {
        popoverOpen = true;
      } else {
        void runSync();
      }
    };

    window.addEventListener('jobfeed:trigger-sync', handleExternalSync);
    return () => {
      window.removeEventListener('jobfeed:trigger-sync', handleExternalSync);
    };
  });

  $effect(() => {
    if (!popoverOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerEl) return;
      if (!containerEl.contains(event.target as Node)) {
        popoverOpen = false;
      }
    };

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        popoverOpen = false;
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeydown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeydown);
    };
  });
</script>

<div bind:this={containerEl} class="header-sync-wrap relative">
  <button
    type="button"
    aria-haspopup="dialog"
    aria-expanded={popoverOpen}
    title={syncing ? i18n.m.header.syncToggleTitle : undefined}
    class="header-sync header-sync-cta group relative inline-flex h-8 items-center justify-center gap-1.5 overflow-hidden rounded-control px-3 text-xs font-semibold tracking-[-0.01em] text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 focus-visible:ring-offset-1 focus-visible:ring-offset-canvas {syncing ? 'header-sync--loading' : ''}"
    onclick={handleButtonClick}
  >
    {#if syncing}
      <span
        class="header-sync-cta__progress pointer-events-none absolute inset-0 origin-left bg-white/18 transition-transform duration-300 ease-out"
        style:transform={`scaleX(${progressRatio})`}
        aria-hidden="true"
      ></span>
    {/if}

    <RefreshCw
      class="header-sync__icon relative z-10 h-3.5 w-3.5 shrink-0 transition-transform duration-300 {syncing
        ? 'header-sync__icon--spinning animate-spin'
        : 'group-hover:rotate-45'}"
    />
    <span class="header-sync__label relative z-10">
      {syncing ? i18n.m.header.syncingLabel : i18n.m.header.syncLabel}
    </span>
    {#if syncing && popoverState && popoverState.expectedTasks > 0}
      <span class="relative z-10 rounded bg-white/20 px-1 py-0.2 font-mono tabular-nums text-[10px] leading-4">
        {Math.min(popoverState.completedTasks, popoverState.expectedTasks)}/{popoverState.expectedTasks}
      </span>
      <ChevronDown
        class="relative z-10 h-3 w-3 opacity-85 transition-transform {popoverOpen ? 'rotate-180' : ''}"
      />
    {/if}
  </button>

  <SyncStatusPopover
    open={popoverOpen}
    state={popoverState}
    onClose={() => (popoverOpen = false)}
    onShowNew={handleShowNew}
    onRetry={() => void runSync()}
    onAutoDismiss={() => (popoverOpen = false)}
  />
</div>
