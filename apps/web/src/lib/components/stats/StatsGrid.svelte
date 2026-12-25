<script lang="ts">
  import {
    SOURCE_SLUGS,
    type JobsStats,
    type SourceSlug
  } from '@jobfeed/shared';
  import { Activity, BookmarkCheck, Briefcase, Layers } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';
  import SourcesMiniChart from './SourcesMiniChart.svelte';
  import StatCard from './StatCard.svelte';
  import StatsSparkline from './StatsSparkline.svelte';

  interface Props {
    stats: JobsStats;
    filteredTotal?: number;
    hasActiveFilters?: boolean;
    activeSourcesCount: number;
    sourcesCount: number;
    selectedSources?: SourceSlug[];
    isLast24hActive?: boolean;
    onSelectSource?: (slug: SourceSlug) => void;
    onClearSources?: () => void;
    onToggleLast24h?: () => void;
  }

  let {
    stats,
    filteredTotal,
    hasActiveFilters = false,
    activeSourcesCount,
    sourcesCount,
    selectedSources = [],
    isLast24hActive = false,
    onSelectSource,
    onClearSources,
    onToggleLast24h
  }: Props = $props();

  const i18n = useI18n();

  const visibleSources = $derived(
    SOURCE_SLUGS.filter(
      (slug) => slug !== 'manual' || stats.bySource.manual > 0 || selectedSources.includes('manual')
    )
  );

  const workerStatusMeta = $derived.by(() => {
    switch (stats.lastRunStatus) {
      case 'success':
        return {
          label: 'ok',
          accent: '#10b981',
          badgeClass: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-400',
          dotClass: 'bg-emerald-400 animate-pulse'
        };
      case 'partial':
        return {
          label: 'partial',
          accent: '#f59e0b',
          badgeClass: 'border-amber-500/35 bg-amber-500/12 text-amber-400',
          dotClass: 'bg-amber-400'
        };
      case 'error':
        return {
          label: 'error',
          accent: '#ef4444',
          badgeClass: 'border-red-500/35 bg-red-500/12 text-red-400',
          dotClass: 'bg-red-400'
        };
      default:
        return {
          label: 'ready',
          accent: '#71717a',
          badgeClass: 'border-border-strong bg-canvas/80 text-secondary',
          dotClass: 'bg-text-muted'
        };
    }
  });

  const latencyClass = $derived(
    stats.dbLatencyMs > 150
      ? 'text-amber-400'
      : stats.dbLatencyMs <= 30
        ? 'text-primary'
        : 'text-primary'
  );

  const totalCardHint = $derived(
    hasActiveFilters && filteredTotal !== undefined && filteredTotal !== stats.total
      ? i18n.fmt(i18n.m.stats.shownHint, { count: filteredTotal })
      : undefined
  );

  function formatCompactUsd(amount: number): string {
    if (amount >= 1000) {
      const k = amount / 1000;
      const formatted = Number.isInteger(k) ? String(k) : k.toFixed(1);
      return `$${formatted}k`;
    }
    return `$${amount}`;
  }
</script>

<section
  class="stats-grid grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3"
  aria-label={i18n.m.stats.sectionAria}
>
  <!-- Card 1: Total Vacancies + 7d Sparkline + 24h Quick Filter + Market Salary Median -->
  <StatCard
    label={i18n.m.stats.vacancies}
    value={stats.total}
    hint={totalCardHint}
    accentColor="#3b82f6"
  >
    {#snippet icon()}
      <Briefcase class="h-3.5 w-3.5" aria-hidden="true" />
    {/snippet}

    {#snippet extra()}
      <StatsSparkline values={stats.dailyTrend} color="var(--accent-primary)" />
    {/snippet}

    {#snippet footer()}
      <button
        type="button"
        onclick={() => onToggleLast24h?.()}
        aria-pressed={isLast24hActive}
        title={isLast24hActive ? i18n.m.stats.last24hTitleActive : i18n.m.stats.last24hTitleIdle}
        class="stats-grid__pill stats-grid__pill--fresh inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 {isLast24hActive
          ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_-4px_rgba(16,185,129,0.75)]'
          : 'border-emerald-500/25 bg-emerald-500/8 text-emerald-400 hover:border-emerald-500/50 hover:bg-emerald-500/15'}"
      >
        <span>+{stats.addedLast24h}</span>
        <span class="font-sans text-[10px] opacity-85">{i18n.m.stats.last24h}</span>
      </button>

      {#if stats.medianSalaryUsd !== null}
        <span
          class="stats-grid__salary-median inline-flex items-center gap-1 rounded-md border border-border-subtle bg-canvas/70 px-1.5 py-0.5 font-mono tabular-nums text-[11px] text-secondary"
          title={i18n.fmt(i18n.m.stats.medianTooltip, {
            count: stats.salarySampleCount,
            unit: i18n.plural(stats.salarySampleCount, i18n.m.common.plurals.jobsGen)
          })}
        >
          <span class="text-[10px] text-text-muted">med</span>
          <span class="font-medium text-salary-text">{formatCompactUsd(stats.medianSalaryUsd)}</span>
        </span>
      {/if}
    {/snippet}
  </StatCard>

  <!-- Card 2: Interactive Source Distribution (Stacked Bar + Filter Pills) -->
  <div
    class="stat-card stats-grid__sources-card flex flex-col justify-between gap-2 rounded-card border border-border-subtle bg-surface px-3.5 py-2.5 transition-all duration-150"
    style="--stat-accent: #0ea5e9"
  >
    <div class="stat-card__header flex items-center justify-between gap-2">
      <span class="stat-card__label inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-secondary">
        <span class="stat-card__icon inline-flex shrink-0 items-center justify-center">
          <Layers class="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span class="truncate">{i18n.m.stats.bySources}</span>
      </span>

      {#if selectedSources.length > 0 && onClearSources}
        <button
          type="button"
          onclick={onClearSources}
          class="stats-grid__sources-reset shrink-0 text-[11px] font-medium text-accent transition-colors hover:text-accent-hover cursor-pointer"
        >
          {i18n.fmt(i18n.m.stats.allSelected, { count: selectedSources.length })}
        </button>
      {:else}
        <span class="stats-grid__sources-count shrink-0 font-mono tabular-nums text-[11px] text-text-muted">
          {i18n.fmt(i18n.m.stats.activeCount, { active: activeSourcesCount, total: sourcesCount })}
        </span>
      {/if}
    </div>

    <SourcesMiniChart
      sources={visibleSources}
      bySource={stats.bySource}
      total={stats.total}
      {selectedSources}
      {onSelectSource}
    />
  </div>

  <!-- Card 3: Tracker Funnel (Links to /tracker) -->
  <StatCard
    label={i18n.m.stats.inTracker}
    value={stats.savedCount}
    href="/tracker"
    accentColor="#8b5cf6"
  >
    {#snippet icon()}
      <BookmarkCheck class="h-3.5 w-3.5" aria-hidden="true" />
    {/snippet}

    {#snippet footer()}
      <div class="stats-grid__funnel flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-muted">
        <span class="stats-grid__funnel-item inline-flex items-center gap-1">
          <span>{i18n.m.stats.savedShort}</span>
          <span class="font-mono tabular-nums font-medium text-secondary">{stats.trackerBreakdown.saved}</span>
        </span>
        <span class="stats-grid__funnel-item inline-flex items-center gap-1">
          <span>{i18n.m.stats.appliedShort}</span>
          <span class="font-mono tabular-nums font-medium text-secondary">{stats.trackerBreakdown.applied}</span>
        </span>
        <span class="stats-grid__funnel-item inline-flex items-center gap-1">
          <span>{i18n.m.stats.interviewShort}</span>
          <span
            class="font-mono tabular-nums font-medium {stats.trackerBreakdown.interview > 0
              ? 'text-sky-400'
              : 'text-secondary'}"
          >
            {stats.trackerBreakdown.interview}
          </span>
        </span>
        {#if stats.trackerBreakdown.offer > 0}
          <span class="stats-grid__funnel-item inline-flex items-center gap-1 text-emerald-400">
            <span>{i18n.m.stats.offerShort}</span>
            <span class="font-mono tabular-nums font-semibold">{stats.trackerBreakdown.offer}</span>
          </span>
        {/if}
      </div>
    {/snippet}
  </StatCard>

  <!-- Card 4: Worker / D1 Health (Links to /sources) -->
  <StatCard
    label="Worker / D1"
    value={`${stats.dbLatencyMs} ms`}
    valueClass={latencyClass}
    href="/sources"
    accentColor={workerStatusMeta.accent}
  >
    {#snippet icon()}
      <Activity class="h-3.5 w-3.5" aria-hidden="true" />
    {/snippet}

    {#snippet extra()}
      <span
        class="stats-grid__worker-badge inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11px] font-mono {workerStatusMeta.badgeClass}"
      >
        <span class="stats-grid__worker-dot h-1.5 w-1.5 rounded-full {workerStatusMeta.dotClass}"></span>
        {workerStatusMeta.label}
      </span>
    {/snippet}

    {#snippet footer()}
      <span class="stats-grid__sync-time truncate font-mono tabular-nums text-[11px] text-text-muted">
        {stats.lastRunAt
          ? `${i18n.m.stats.syncedPrefix} ${formatRelativeDate(stats.lastRunAt, i18n.locale)}`
          : i18n.m.stats.waitingFirstRun}
      </span>
      <span class="stats-grid__cron-tag hidden font-mono text-[10px] text-text-muted sm:inline">
        {i18n.m.stats.cronTag}
      </span>
    {/snippet}
  </StatCard>
</section>
