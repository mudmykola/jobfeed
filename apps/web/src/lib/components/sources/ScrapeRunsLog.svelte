<script lang="ts">
  import type { ScrapeRunRow } from '@jobfeed/db';
  import {
    getSourceConfig,
    SOURCE_CONFIGS,
    SOURCE_SLUGS,
    type ScrapeRunStatus,
    type SourceSlug
  } from '@jobfeed/shared';
  import { AlertTriangle, CheckCircle2, History } from 'lucide-svelte';
  import { formatShortTime } from '$lib/utils/format/formatDate';

  interface Props {
    runs: ScrapeRunRow[];
  }

  let { runs }: Props = $props();

  let sourceFilter = $state<SourceSlug | 'all'>('all');
  let statusFilter = $state<ScrapeRunStatus | 'all'>('all');

  const filteredRuns = $derived(
    runs.filter((run) => {
      if (sourceFilter !== 'all' && run.source !== sourceFilter) return false;
      if (statusFilter !== 'all' && run.status !== statusFilter) return false;
      return true;
    })
  );

  function getStatusClass(status: ScrapeRunStatus): string {
    if (status === 'success') {
      return 'border-emerald-500/35 bg-emerald-500/12 text-emerald-400';
    }
    if (status === 'partial') {
      return 'border-amber-500/35 bg-amber-500/12 text-amber-400';
    }
    return 'border-red-500/35 bg-red-500/12 text-red-400';
  }
</script>

<section
  class="scrape-runs-log overflow-hidden rounded-card border border-border-subtle bg-surface"
  aria-label="Журнал запусків парсера"
>
  <div class="scrape-runs-log__toolbar flex flex-wrap items-center justify-between gap-2.5 border-b border-border-subtle px-3.5 py-2.5">
    <div class="inline-flex items-center gap-2 text-xs font-semibold text-primary">
      <History class="h-4 w-4 text-accent" aria-hidden="true" />
      <span>Останні запуски Worker</span>
      <span class="rounded bg-muted px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-normal text-text-muted">
        {filteredRuns.length} / {runs.length}
      </span>
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <select
        aria-label="Фільтр журналу за джерелом"
        bind:value={sourceFilter}
        class="h-8 rounded-control border border-border-subtle bg-canvas px-2.5 text-xs text-primary cursor-pointer"
      >
        <option value="all">Усі джерела</option>
        {#each SOURCE_SLUGS as slug (slug)}
          <option value={slug}>{SOURCE_CONFIGS[slug].name}</option>
        {/each}
      </select>

      <select
        aria-label="Фільтр журналу за статусом"
        bind:value={statusFilter}
        class="h-8 rounded-control border border-border-subtle bg-canvas px-2.5 text-xs text-primary cursor-pointer"
      >
        <option value="all">Усі статуси</option>
        <option value="success">ok (успішно)</option>
        <option value="partial">partial</option>
        <option value="error">error (помилки)</option>
      </select>
    </div>
  </div>

  {#if filteredRuns.length === 0}
    <div class="p-6 text-center text-xs text-text-muted">
      За обраними фільтрами запусків не знайдено.
    </div>
  {:else}
    <div class="overflow-x-auto">
      <table class="scrape-runs-log__table w-full border-collapse text-left text-xs">
        <thead>
          <tr class="border-b border-border-subtle bg-canvas/50 text-[11px] font-medium text-secondary">
            <th class="px-3.5 py-2">Час</th>
            <th class="px-3.5 py-2">Джерело</th>
            <th class="px-3.5 py-2">Статус</th>
            <th class="px-3.5 py-2 text-right">Знайд. / +Нов.</th>
            <th class="px-3.5 py-2 text-right">Тривалість</th>
            <th class="px-3.5 py-2">Деталі / Помилка</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle/70">
          {#each filteredRuns as run (run.id)}
            <tr class="transition-colors hover:bg-surface-hover/60">
              <td class="whitespace-nowrap px-3.5 py-2 font-mono tabular-nums text-[11px] text-secondary">
                {formatShortTime(run.createdAt)}
              </td>
              <td class="whitespace-nowrap px-3.5 py-2">
                <span class="inline-flex items-center gap-1.5 font-medium text-primary">
                  <span
                    class="h-2 w-2 rounded-full"
                    style="background-color: {getSourceConfig(run.source).colorVar}"
                  ></span>
                  {getSourceConfig(run.source).name}
                </span>
              </td>
              <td class="whitespace-nowrap px-3.5 py-2">
                <span
                  class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] {getStatusClass(
                    run.status
                  )}"
                >
                  {#if run.status === 'success'}
                    <CheckCircle2 class="h-3 w-3" aria-hidden="true" />
                  {:else}
                    <AlertTriangle class="h-3 w-3" aria-hidden="true" />
                  {/if}
                  {run.status === 'success' ? 'ok' : run.status}
                </span>
              </td>
              <td class="whitespace-nowrap px-3.5 py-2 text-right font-mono tabular-nums text-[11px]">
                <span class="text-primary">{run.jobsFound}</span>
                <span class="text-text-muted"> / </span>
                <span class={run.jobsCreated > 0 ? 'font-semibold text-emerald-400' : 'text-text-muted'}>
                  +{run.jobsCreated}
                </span>
              </td>
              <td class="whitespace-nowrap px-3.5 py-2 text-right font-mono tabular-nums text-[11px] text-secondary">
                {run.durationMs >= 1000
                  ? `${(run.durationMs / 1000).toFixed(1)} s`
                  : `${run.durationMs} ms`}
              </td>
              <td class="max-w-md px-3.5 py-2 font-mono text-[11px]">
                {#if run.errorMessage}
                  <span class="block truncate text-red-300" title={run.errorMessage}>
                    {run.errorMessage}
                  </span>
                {:else}
                  <span class="text-text-muted">—</span>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</section>
