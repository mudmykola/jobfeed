<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import { RefreshCw } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import type {
    SyncRunBadge,
    SyncToastState
  } from '$lib/components/ui/toast/SyncStatusToast.svelte';

  interface Props {
    onStateChange?: (state: SyncToastState) => void;
  }

  let { onStateChange }: Props = $props();
  let syncing = $state(false);

  function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function runSync() {
    if (syncing) return;
    syncing = true;

    onStateChange?.({
      phase: 'loading',
      title: 'Запускаю парсинг…',
      detail: 'Відправляю запит на активні джерела вакансій'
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
          title: 'Помилка запуску парсингу',
          detail: data.error ?? data.message ?? 'Сервер повернув помилку'
        });
        return;
      }

      if (data.mode === 'queue' && data.queued) {
        const since = (data.startedAt ?? Date.now()) - 2000;
        const expectedTasks = Math.max(1, data.messagesCount ?? data.sourcesCount ?? 1);
        const maxAttempts = 16;
        let lastRuns: SyncRunBadge[] = [];
        let lastCompleted = 0;
        let lastFound = 0;
        let lastCreated = 0;

        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
          onStateChange?.({
            phase: 'loading',
            title: 'Оновлюю вакансії у фоні…',
            detail:
              lastCompleted > 0
                ? `Оброблено ${Math.min(lastCompleted, expectedTasks)} з ${expectedTasks} завдань…`
                : `У черзі ${expectedTasks} завдань · очікую воркер…`,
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
          onStateChange?.({
            phase: 'success',
            title: allDone ? 'Парсинг завершено' : 'Основні джерела оновлено',
            detail: allDone
              ? `Перевірено ${lastFound} вакансій · додано нових: ${lastCreated}`
              : `Перевірено ${lastFound} (+${lastCreated} нових) · відкладені завдання довантажаться у фоні`,
            runs: lastRuns
          });
        } else {
          onStateChange?.({
            phase: 'success',
            title: 'Задачі в черзі Cloudflare',
            detail: `Поставлено ${expectedTasks} завдань — нові вакансії зʼявляться автоматично.`
          });
        }
        return;
      }

      await invalidateAll();
      onStateChange?.({
        phase: 'success',
        title: 'Стрічку оновлено',
        detail: data.message ?? 'Парсинг успішно завершено',
        runs: data.runs
      });
    } catch {
      onStateChange?.({
        phase: 'error',
        title: 'Помилка зʼєднання',
        detail: 'Не вдалося звʼязатися з API парсингу'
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
  <span class="header-sync__label">{syncing ? 'Оновлення…' : 'Запустити парсинг'}</span>
</Button>
