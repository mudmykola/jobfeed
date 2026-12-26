<script lang="ts">
  import type { SourcesHealth24h } from '@jobfeed/db';
  import { Activity, CheckCircle2, Clock, Radio, RefreshCw } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';

  interface Props {
    activeSourcesCount: number;
    totalSourcesCount: number;
    totalUrlsCount: number;
    health24h: SourcesHealth24h;
    syncingAll: boolean;
    onSyncAll: () => void;
    onOpenRunsLog: () => void;
  }

  let {
    activeSourcesCount,
    totalSourcesCount,
    totalUrlsCount,
    health24h,
    syncingAll,
    onSyncAll,
    onOpenRunsLog
  }: Props = $props();

  const i18n = useI18n();

  const statusTone = $derived.by(() => {
    if (health24h.lastRunStatus === 'error') {
      return {
        label: 'error',
        badge: 'border-red-500/35 bg-red-500/12 text-red-700 dark:text-red-400',
        dot: 'bg-red-500 dark:bg-red-400'
      };
    }
    if (health24h.lastRunStatus === 'partial') {
      return {
        label: 'partial',
        badge: 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-400',
        dot: 'bg-amber-500 dark:bg-amber-400'
      };
    }
    if (health24h.lastRunStatus === 'success') {
      return {
        label: 'ok',
        badge: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
        dot: 'bg-emerald-500 dark:bg-emerald-400 animate-pulse'
      };
    }
    return {
      label: 'ready',
      badge: 'border-border-strong bg-canvas text-secondary',
      dot: 'bg-text-muted'
    };
  });
</script>

<section
  class="sources-health grid grid-cols-2 gap-2.5 rounded-card border border-border-subtle bg-surface px-3.5 py-2.5 lg:grid-cols-4"
  aria-label={i18n.m.sources.healthAria}
>
  <!-- 1. Active Sources & Queue Tasks -->
  <div class="sources-health__item flex flex-col justify-between gap-1 border-border-subtle/70 lg:border-r lg:pr-3">
    <span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-secondary">
      <Radio class="h-3 w-3 text-accent" aria-hidden="true" />
      {i18n.m.sources.activeAdapters}
    </span>
    <div class="flex items-baseline justify-between gap-2 font-mono tabular-nums">
      <span class="text-sm font-semibold text-primary">
        {activeSourcesCount}<span class="text-text-muted">/{totalSourcesCount}</span>
      </span>
      <span class="text-[11px] text-text-muted">
        {i18n.fmt(i18n.m.sources.urlsAndCron, { count: totalUrlsCount })}
      </span>
    </div>
  </div>

  <!-- 2. Latest Cycle -->
  <button
    type="button"
    onclick={onOpenRunsLog}
    class="sources-health__item flex flex-col justify-between gap-1 rounded-control border-border-subtle/70 px-1 text-left transition-colors hover:bg-surface-hover cursor-pointer lg:border-r lg:pr-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
  >
    <span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-secondary">
      <Clock class="h-3 w-3 text-sky-600 dark:text-sky-400" aria-hidden="true" />
      {i18n.m.sources.lastRun}
    </span>
    <div class="flex items-center justify-between gap-2">
      <span class="truncate font-mono tabular-nums text-xs text-primary">
        {health24h.lastRunAt
          ? formatRelativeDate(health24h.lastRunAt, i18n.locale)
          : i18n.m.sources.awaitingRun}
      </span>
      <span
        class="inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] {statusTone.badge}"
      >
        <span class="h-1.5 w-1.5 rounded-full {statusTone.dot}"></span>
        {statusTone.label}
      </span>
    </div>
  </button>

  <!-- 3. 24h Success Rate & Yield -->
  <div class="sources-health__item flex flex-col justify-between gap-1 border-border-subtle/70 lg:border-r lg:pr-3">
    <span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-secondary">
      <CheckCircle2
        class="h-3 w-3 {health24h.errorRuns > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}"
        aria-hidden="true"
      />
      {i18n.m.sources.successRate24h}
    </span>
    <div class="flex items-baseline justify-between gap-2 font-mono tabular-nums text-xs">
      <span
        class="text-sm font-semibold {health24h.successRate >= 85
          ? 'text-emerald-700 dark:text-emerald-400'
          : health24h.successRate >= 50
            ? 'text-amber-700 dark:text-amber-400'
            : 'text-red-700 dark:text-red-400'}"
      >
        {health24h.totalRuns > 0 ? `${health24h.successRate}%` : '—'}
      </span>
      <span class="text-[11px] text-text-muted">
        {i18n.fmt(i18n.m.sources.found24h, {
          created: health24h.jobsCreated,
          found: health24h.jobsFound
        })}
      </span>
    </div>
  </div>

  <!-- 4. Quick Trigger -->
  <div class="sources-health__item flex items-center justify-between gap-2">
    <div class="min-w-0">
      <span class="inline-flex items-center gap-1 text-[11px] font-medium text-secondary">
        <Activity class="h-3 w-3 text-accent" aria-hidden="true" />
        {i18n.m.sources.workerQueue}
      </span>
      <div class="font-mono tabular-nums text-[11px] text-text-muted">
        {i18n.fmt(i18n.m.sources.runs24h, { count: health24h.totalRuns })}
      </div>
    </div>

    <button
      type="button"
      disabled={syncingAll || activeSourcesCount === 0}
      onclick={onSyncAll}
      class="sources-health__sync-btn inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control border border-accent/40 bg-accent-soft px-2.5 text-xs font-medium text-accent transition-colors hover:bg-accent hover:text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
    >
      <RefreshCw class="h-3.5 w-3.5 {syncingAll ? 'animate-spin' : ''}" aria-hidden="true" />
      <span class="hidden sm:inline">
        {syncingAll ? i18n.m.sources.queueing : i18n.m.sources.syncAllBtn}
      </span>
    </button>
  </div>
</section>
