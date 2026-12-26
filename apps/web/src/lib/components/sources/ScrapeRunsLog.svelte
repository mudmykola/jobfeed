<script lang="ts">
  import type { ScrapeRunRow } from '@jobfeed/db';
  import {
    getSourceConfig,
    groupScrapeRunsIntoCycles,
    SOURCE_CONFIGS,
    SOURCE_SLUGS,
    type ScrapeRunStatus,
    type SourceSlug
  } from '@jobfeed/shared';
  import {
    AlertTriangle,
    CheckCircle2,
    ChevronDown,
    History,
    Layers,
    List,
    Trash2
  } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { formatShortTime } from '$lib/utils/format/formatDate';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';

  interface Props {
    runs: ScrapeRunRow[];
    pruning?: boolean;
    pruneMessage?: string | null;
    onPrune?: () => Promise<void>;
  }

  let { runs, pruning = false, pruneMessage = null, onPrune }: Props = $props();
  const i18n = useI18n();

  let viewMode = $state<'cycles' | 'tasks'>('cycles');
  let sourceFilter = $state<SourceSlug | 'all'>('all');
  let statusFilter = $state<ScrapeRunStatus | 'all'>('all');
  let expandedCycleId = $state<string | null>(null);

  const filteredRuns = $derived(
    runs.filter((run) => {
      if (sourceFilter !== 'all' && run.source !== sourceFilter) return false;
      if (statusFilter !== 'all' && run.status !== statusFilter) return false;
      return true;
    })
  );

  const cycles = $derived(groupScrapeRunsIntoCycles(filteredRuns));

  function toggleCycle(id: string) {
    expandedCycleId = expandedCycleId === id ? null : id;
  }

  function getStatusClass(status: ScrapeRunStatus): string {
    if (status === 'success') {
      return 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400';
    }
    if (status === 'partial') {
      return 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-400';
    }
    return 'border-red-500/35 bg-red-500/12 text-red-700 dark:text-red-400';
  }

  function formatDuration(ms: number): string {
    return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
  }
</script>

<section
  class="scrape-runs-log overflow-hidden rounded-card border border-border-subtle bg-surface"
  aria-label={i18n.m.sources.log.sectionAria}
>
  <div class="scrape-runs-log__toolbar flex flex-wrap items-center justify-between gap-2.5 border-b border-border-subtle px-3.5 py-2.5">
    <div class="flex flex-wrap items-center gap-2.5">
      <div class="inline-flex items-center gap-2 text-xs font-semibold text-primary">
        <History class="h-4 w-4 text-accent" aria-hidden="true" />
        <span>{i18n.m.sources.log.title}</span>
        <span class="rounded bg-muted px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-normal text-text-muted">
          {viewMode === 'cycles'
            ? i18n.fmt(i18n.m.sources.log.cyclesCount, { count: cycles.length })
            : `${filteredRuns.length} / ${runs.length}`}
        </span>
      </div>

      <!-- Segmented Mode Switch: Cycles Accordion vs Raw Tasks -->
      <div
        class="scrape-runs-log__mode inline-flex items-center rounded-control border border-border-subtle bg-canvas p-0.5"
        role="group"
        aria-label={i18n.m.sources.log.modeAria}
      >
        <button
          type="button"
          aria-pressed={viewMode === 'cycles'}
          onclick={() => (viewMode = 'cycles')}
          class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer {viewMode === 'cycles'
            ? 'bg-accent text-white'
            : 'text-secondary hover:text-primary'}"
        >
          <Layers class="h-3 w-3" aria-hidden="true" />
          <span>{i18n.m.sources.log.modeCycles}</span>
        </button>
        <button
          type="button"
          aria-pressed={viewMode === 'tasks'}
          onclick={() => (viewMode = 'tasks')}
          class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer {viewMode === 'tasks'
            ? 'bg-accent text-white'
            : 'text-secondary hover:text-primary'}"
        >
          <List class="h-3 w-3" aria-hidden="true" />
          <span>{i18n.m.sources.log.modeTasks}</span>
        </button>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <select
        aria-label={i18n.m.sources.log.filterSourceAria}
        bind:value={sourceFilter}
        class="h-8 rounded-control border border-border-subtle bg-canvas px-2.5 text-xs text-primary cursor-pointer"
      >
        <option value="all">{i18n.m.sources.log.allSources}</option>
        {#each SOURCE_SLUGS as slug (slug)}
          <option value={slug}>{SOURCE_CONFIGS[slug].name}</option>
        {/each}
      </select>

      <select
        aria-label={i18n.m.sources.log.filterStatusAria}
        bind:value={statusFilter}
        class="h-8 rounded-control border border-border-subtle bg-canvas px-2.5 text-xs text-primary cursor-pointer"
      >
        <option value="all">{i18n.m.sources.log.allStatuses}</option>
        <option value="success">{i18n.m.sources.log.statusOk}</option>
        <option value="partial">{i18n.m.sources.log.statusPartial}</option>
        <option value="error">{i18n.m.sources.log.statusError}</option>
      </select>

      {#if onPrune}
        <button
          type="button"
          disabled={pruning}
          onclick={() => onPrune()}
          title={i18n.m.sources.log.pruneTitle}
          class="scrape-runs-log__prune inline-flex h-8 items-center gap-1.5 rounded-control border border-border-subtle bg-canvas px-2.5 text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary cursor-pointer disabled:opacity-50"
        >
          <Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
          <span class="hidden sm:inline">
            {pruning ? i18n.m.sources.log.pruning : i18n.m.sources.log.pruneBtn}
          </span>
        </button>
      {/if}
    </div>
  </div>

  {#if pruneMessage}
    <div class="border-b border-border-subtle bg-accent-soft/60 px-3.5 py-1.5 text-xs text-primary">
      {pruneMessage}
    </div>
  {/if}

  {#if filteredRuns.length === 0}
    <div class="p-6 text-center text-xs text-text-muted">
      {i18n.m.sources.log.empty}
    </div>
  {:else if viewMode === 'cycles'}
    <!-- Grouped Cycles Accordion -->
    <div class="scrape-runs-log__cycles divide-y divide-border-subtle/70">
      {#each cycles as cycle (cycle.id)}
        <div class="scrape-runs-log__cycle">
          <button
            type="button"
            aria-expanded={expandedCycleId === cycle.id}
            onclick={() => toggleCycle(cycle.id)}
            class="scrape-runs-log__cycle-trigger flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-surface-hover/70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
          >
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="font-mono tabular-nums text-[11px] font-medium text-primary">
                {formatShortTime(cycle.endedAt, i18n.locale)}
              </span>

              <span
                class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono tabular-nums text-[10px] {cycle.errorTasks === 0
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                  : cycle.successTasks > 0
                    ? 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-400'
                    : 'border-red-500/35 bg-red-500/12 text-red-700 dark:text-red-400'}"
              >
                {cycle.successTasks}/{cycle.totalTasks} ok
              </span>

              <span class="inline-flex items-center gap-1">
                {#each cycle.bySource as src (src.source)}
                  <span
                    class="inline-flex items-center gap-1 rounded border border-border-subtle bg-canvas p-0.5"
                    title={`${getSourceConfig(src.source).name}: ${src.ok}/${src.tasks} ok`}
                  >
                    <SourceLogo source={src.source} size="xs" />
                  </span>
                {/each}
              </span>
            </div>

            <div class="flex items-center gap-3 font-mono tabular-nums text-[11px]">
              <span>
                <span class="text-secondary">{cycle.jobsFound}</span>
                <span class="text-text-muted"> / </span>
                <span class={cycle.jobsCreated > 0 ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-text-muted'}>
                  +{cycle.jobsCreated}
                </span>
              </span>
              <span class="hidden text-text-muted sm:inline">{formatDuration(cycle.totalDurationMs)}</span>
              <ChevronDown
                class="h-4 w-4 text-text-muted transition-transform duration-150 {expandedCycleId === cycle.id
                  ? 'rotate-180 text-primary'
                  : ''}"
                aria-hidden="true"
              />
            </div>
          </button>

          {#if expandedCycleId === cycle.id}
            <div class="scrape-runs-log__cycle-body space-y-2.5 border-t border-border-subtle/70 bg-canvas/55 p-3">
              <!-- Per-source summary pills inside cycle -->
              <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {#each cycle.bySource as src (src.source)}
                  <div class="rounded-control border border-border-subtle bg-surface px-2.5 py-2 text-xs space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-flex items-center gap-1.5 font-medium text-primary">
                        <SourceLogo source={src.source} size="xs" />
                        {getSourceConfig(src.source).name}
                      </span>
                      <span
                        class="font-mono tabular-nums text-[10px] {src.errors > 0
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-emerald-700 dark:text-emerald-400'}"
                      >
                        {src.ok}/{src.tasks} ok
                      </span>
                    </div>
                    <div class="flex items-center justify-between font-mono tabular-nums text-[11px] text-text-muted">
                      <span>{i18n.m.sources.log.foundPrefix} {src.jobsFound} · +{src.jobsCreated}</span>
                      <span>{formatDuration(src.durationMs)}</span>
                    </div>
                    {#if src.lastError}
                      <p class="truncate font-mono text-[10px] text-red-700 dark:text-red-300" title={src.lastError}>
                        {src.lastError}
                      </p>
                    {/if}
                  </div>
                {/each}
              </div>

              <!-- Individual task rows inside this cycle -->
              <div class="overflow-x-auto rounded-control border border-border-subtle bg-surface/60">
                <table class="w-full border-collapse text-left text-[11px]">
                  <tbody class="divide-y divide-border-subtle/60">
                    {#each cycle.runs as run (run.id)}
                      <tr>
                        <td class="whitespace-nowrap px-2.5 py-1.5 font-mono tabular-nums text-text-muted">
                          {formatShortTime(run.createdAt, i18n.locale)}
                        </td>
                        <td class="whitespace-nowrap px-2.5 py-1.5 font-medium text-primary">
                          {getSourceConfig(run.source).name}
                        </td>
                        <td class="whitespace-nowrap px-2.5 py-1.5">
                          <span
                            class="inline-flex items-center gap-1 rounded border px-1.5 py-0.2 font-mono text-[10px] {getStatusClass(
                              run.status
                            )}"
                          >
                            {run.status === 'success' ? 'ok' : run.status}
                          </span>
                        </td>
                        <td class="whitespace-nowrap px-2.5 py-1.5 text-right font-mono tabular-nums">
                          {run.jobsFound} / <span class={run.jobsCreated > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-text-muted'}>+{run.jobsCreated}</span>
                        </td>
                        <td class="whitespace-nowrap px-2.5 py-1.5 text-right font-mono tabular-nums text-text-muted">
                          {formatDuration(run.durationMs)}
                        </td>
                        <td class="max-w-sm px-2.5 py-1.5 font-mono">
                          {#if run.errorMessage}
                            <span class="block truncate text-red-700 dark:text-red-300" title={run.errorMessage}>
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
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {:else}
    <!-- Flat All-Tasks Table -->
    <div class="overflow-x-auto">
      <table class="scrape-runs-log__table w-full border-collapse text-left text-xs">
        <thead>
          <tr class="border-b border-border-subtle bg-canvas/50 text-[11px] font-medium text-secondary">
            <th class="px-3.5 py-2">{i18n.m.sources.log.colTime}</th>
            <th class="px-3.5 py-2">{i18n.m.sources.log.colSource}</th>
            <th class="px-3.5 py-2">{i18n.m.sources.log.colStatus}</th>
            <th class="px-3.5 py-2 text-right">{i18n.m.sources.log.colFoundCreated}</th>
            <th class="px-3.5 py-2 text-right">{i18n.m.sources.log.colDuration}</th>
            <th class="px-3.5 py-2">{i18n.m.sources.log.colDetails}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle/70">
          {#each filteredRuns as run (run.id)}
            <tr class="transition-colors hover:bg-surface-hover/60">
              <td class="whitespace-nowrap px-3.5 py-2 font-mono tabular-nums text-[11px] text-secondary">
                {formatShortTime(run.createdAt, i18n.locale)}
              </td>
              <td class="whitespace-nowrap px-3.5 py-2">
                <span class="inline-flex items-center gap-1.5 font-medium text-primary">
                  <SourceLogo source={run.source} size="xs" />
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
                <span class={run.jobsCreated > 0 ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'text-text-muted'}>
                  +{run.jobsCreated}
                </span>
              </td>
              <td class="whitespace-nowrap px-3.5 py-2 text-right font-mono tabular-nums text-[11px] text-secondary">
                {formatDuration(run.durationMs)}
              </td>
              <td class="max-w-md px-3.5 py-2 font-mono text-[11px]">
                {#if run.errorMessage}
                  <span class="block truncate text-red-700 dark:text-red-300" title={run.errorMessage}>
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
