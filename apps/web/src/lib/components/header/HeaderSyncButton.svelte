<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import { RefreshCw } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import type {
    SyncRunBadge,
    SyncToastState
  } from '$lib/components/ui/toast/SyncStatusToast.svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    onStateChange?: (state: SyncToastState) => void;
  }

  let { onStateChange }: Props = $props();
  const i18n = useI18n();
  let syncing = $state(false);

  function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function runSync() {
    if (syncing) return;
    syncing = true;

    onStateChange?.({
      phase: 'loading',
      title: i18n.m.header.syncStartingTitle,
      detail: i18n.m.header.syncStartingDetail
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
        runs?: SyncRunBadge[];
        error?: string;
      };

      if (!response.ok) {
        onStateChange?.({
          phase: 'error',
          title: i18n.m.header.syncErrorTitle,
          detail: data.error ?? data.message ?? i18n.m.header.syncErrorFallback
        });
        return;
      }

      if (data.mode === 'queue' && data.queued) {
        const since = (data.startedAt ?? Date.now()) - 2000;
        const expectedTasks = Math.max(1, data.messagesCount ?? data.sourcesCount ?? 1);
        const tasksUnit = i18n.plural(expectedTasks, i18n.m.common.plurals.tasks);
        const maxAttempts = 16;
        let lastRuns: SyncRunBadge[] = [];
        let lastCompleted = 0;
        let lastFound = 0;
        let lastCreated = 0;

        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
          onStateChange?.({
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
            runs: lastRuns.length > 0 ? lastRuns : undefined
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

            if (lastCompleted >= expectedTasks) {
              break;
            }
          }
        }

        await invalidateAll();

        if (lastRuns.length > 0) {
          const allDone = lastCompleted >= expectedTasks;
          const jobsUnit = i18n.plural(lastFound, i18n.m.common.plurals.jobsAcc);
          onStateChange?.({
            phase: 'success',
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
            runs: lastRuns
          });
        } else {
          onStateChange?.({
            phase: 'success',
            title: i18n.m.header.syncQueuedTitle,
            detail: i18n.fmt(i18n.m.header.syncQueuedDetail, {
              total: expectedTasks,
              unit: tasksUnit
            })
          });
        }
        return;
      }

      await invalidateAll();
      onStateChange?.({
        phase: 'success',
        title: i18n.m.header.syncFeedUpdated,
        detail: data.message ?? i18n.m.header.syncSuccessFallback,
        runs: data.runs
      });
    } catch {
      onStateChange?.({
        phase: 'error',
        title: i18n.m.header.syncNetErrorTitle,
        detail: i18n.m.header.syncNetErrorDetail
      });
    } finally {
      syncing = false;
    }
  }
</script>

<Button
  variant="primary"
  size="sm"
  class="header-sync {syncing ? 'header-sync--loading' : ''}"
  onclick={runSync}
  disabled={syncing}
>
  <RefreshCw class="header-sync__icon h-3.5 w-3.5 {syncing ? 'header-sync__icon--spinning animate-spin' : ''}" />
  <span class="header-sync__label">
    {syncing ? i18n.m.header.syncingLabel : i18n.m.header.syncLabel}
  </span>
</Button>
