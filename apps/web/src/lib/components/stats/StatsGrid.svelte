<script lang="ts">
  import {
    SOURCE_CONFIGS,
    SOURCE_SLUGS,
    type JobsStats,
    type SourceSlug
  } from '@jobfeed/shared';
  import { Activity, BookmarkCheck, Briefcase, Layers } from 'lucide-svelte';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';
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

  const visibleSources = $derived(
    SOURCE_SLUGS.filter(
      (slug) => slug !== 'manual' || stats.bySource.manual > 0 || selectedSources.includes('manual')
    )
  );

  const barSegments = $derived.by(() => {
    const denominator = Math.max(1, stats.total);
    return visibleSources
      .map((slug) => ({
        slug,
        count: stats.bySource[slug] ?? 0,
        percent: ((stats.bySource[slug] ?? 0) / denominator) * 100
      }))
      .filter((seg) => seg.count > 0);
  });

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
      ? `показано ${filteredTotal}`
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

  function isSourceActive(slug: SourceSlug): boolean {
    return selectedSources.includes(slug);
  }
</script>

<section
  class="stats-grid grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3"
  aria-label="Статистика агрегатора"
>
  <!-- Card 1: Total Vacancies + 7d Sparkline + 24h Quick Filter + Market Salary Median -->
  <StatCard
    label="Вакансії"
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
        title={isLast24hActive ? 'Показати всі вакансії' : 'Фільтрувати вакансії за останні 24 години'}
        class="stats-grid__pill stats-grid__pill--fresh inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 {isLast24hActive
          ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_-4px_rgba(16,185,129,0.75)]'
          : 'border-emerald-500/25 bg-emerald-500/8 text-emerald-400 hover:border-emerald-500/50 hover:bg-emerald-500/15'}"
      >
        <span>+{stats.addedLast24h}</span>
        <span class="font-sans text-[10px] opacity-85">за 24г</span>
      </button>

      {#if stats.medianSalaryUsd !== null}
        <span
          class="stats-grid__salary-median inline-flex items-center gap-1 rounded-md border border-border-subtle bg-canvas/70 px-1.5 py-0.5 font-mono tabular-nums text-[11px] text-secondary"
          title={`Медіана зарплат по ${stats.salarySampleCount} вакансіях (USD)`}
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
        <span class="truncate">По джерелах</span>
      </span>

      {#if selectedSources.length > 0 && onClearSources}
        <button
          type="button"
          onclick={onClearSources}
          class="stats-grid__sources-reset shrink-0 text-[11px] font-medium text-accent transition-colors hover:text-accent-hover cursor-pointer"
        >
          Усі ({selectedSources.length})
        </button>
      {:else}
        <span class="stats-grid__sources-count shrink-0 font-mono tabular-nums text-[11px] text-text-muted">
          {activeSourcesCount}/{sourcesCount} акт.
        </span>
      {/if}
    </div>

    <div
      class="stats-grid__bar flex h-1.5 w-full overflow-hidden rounded-full bg-canvas/80 gap-px"
      aria-hidden="true"
    >
      {#each barSegments as seg (seg.slug)}
        <span
          class="stats-grid__bar-seg h-full transition-opacity duration-150"
          style="width: {seg.percent}%; background-color: {SOURCE_CONFIGS[seg.slug].colorVar}; opacity: {selectedSources.length > 0 && !isSourceActive(seg.slug) ? 0.25 : 0.9}"
        ></span>
      {/each}
    </div>

    <div class="stats-grid__sources-list flex flex-wrap items-center gap-1">
      {#each visibleSources as slug (slug)}
        <button
          type="button"
          onclick={() => onSelectSource?.(slug)}
          aria-pressed={isSourceActive(slug)}
          title={`Фільтрувати за ${SOURCE_CONFIGS[slug].name}`}
          style="--src-color: {SOURCE_CONFIGS[slug].colorVar}"
          class="stats-grid__source-pill stats-grid__source-pill--{slug} inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 {isSourceActive(slug)
            ? 'stats-grid__source-pill--active font-medium'
            : ''}"
        >
          <span
            class="stats-grid__source-dot h-1.5 w-1.5 shrink-0 rounded-full"
            style="background-color: {SOURCE_CONFIGS[slug].colorVar}"
            aria-hidden="true"
          ></span>
          <span class="stats-grid__source-name truncate">{SOURCE_CONFIGS[slug].name}</span>
          <span class="stats-grid__source-value font-mono tabular-nums text-[10px] font-semibold">
            {stats.bySource[slug]}
          </span>
        </button>
      {/each}
    </div>
  </div>

  <!-- Card 3: Tracker Funnel (Links to /tracker) -->
  <StatCard
    label="У трекері"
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
          <span>Збер.</span>
          <span class="font-mono tabular-nums font-medium text-secondary">{stats.trackerBreakdown.saved}</span>
        </span>
        <span class="stats-grid__funnel-item inline-flex items-center gap-1">
          <span>Відгук</span>
          <span class="font-mono tabular-nums font-medium text-secondary">{stats.trackerBreakdown.applied}</span>
        </span>
        <span class="stats-grid__funnel-item inline-flex items-center gap-1">
          <span>Інтервʼю</span>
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
            <span>Офер</span>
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
        {stats.lastRunAt ? `синхр. ${formatRelativeDate(stats.lastRunAt)}` : 'очікує запуску'}
      </span>
      <span class="stats-grid__cron-tag hidden font-mono text-[10px] text-text-muted sm:inline">
        Cron · 1г
      </span>
    {/snippet}
  </StatCard>
</section>
