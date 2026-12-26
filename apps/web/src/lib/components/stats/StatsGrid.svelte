<script lang="ts">
  import {
    SOURCE_SLUGS,
    type JobsStats,
    type SourceSlug
  } from '@jobfeed/shared';
  import { Activity, ArrowUpRight, BookmarkCheck, Briefcase, Layers, RefreshCw } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { liveFeed } from '$lib/stores/liveFeed.svelte';
  import { useLiveClock } from '$lib/stores/liveClock.svelte';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';
  import SourcesMiniChart from './SourcesMiniChart.svelte';
  import StatCard from './StatCard.svelte';
  import StatsSparkline, { type SparklineHoverDay } from './StatsSparkline.svelte';

  interface Props {
    stats: JobsStats;
    filteredTotal?: number;
    hasActiveFilters?: boolean;
    activeSourcesCount: number;
    sourcesCount: number;
    selectedSources?: SourceSlug[];
    selectedDay?: string | null;
    isLast24hActive?: boolean;
    onSelectSource?: (slug: SourceSlug) => void;
    onClearSources?: () => void;
    onToggleLast24h?: () => void;
    onSelectDay?: (dayKey: string | null) => void;
  }

  let {
    stats,
    filteredTotal,
    hasActiveFilters = false,
    activeSourcesCount,
    sourcesCount,
    selectedSources = [],
    selectedDay = null,
    isLast24hActive = false,
    onSelectSource,
    onClearSources,
    onToggleLast24h,
    onSelectDay
  }: Props = $props();

  const i18n = useI18n();
  const clock = useLiveClock();

  $effect(() => {
    liveFeed.hydrateFromServerStats(stats.lastRunAt, stats.lastRunStatus);
  });

  const effectiveLastRunMs = $derived.by(() => {
    const ssrMs = stats.lastRunAt
      ? stats.lastRunAt instanceof Date
        ? stats.lastRunAt.getTime()
        : new Date(stats.lastRunAt).getTime()
      : null;
    if (liveFeed.lastRunAtMs !== null && (ssrMs === null || liveFeed.lastRunAtMs >= ssrMs)) {
      return liveFeed.lastRunAtMs;
    }
    return ssrMs;
  });

  const effectiveLastRunStatus = $derived(liveFeed.lastRunStatus ?? stats.lastRunStatus);

  let hoveredDay = $state<SparklineHoverDay | null>(null);

  const visibleSources = $derived(
    SOURCE_SLUGS.filter(
      (slug) => slug !== 'manual' || stats.bySource.manual > 0 || selectedSources.includes('manual')
    )
  );

  const isFilteredDiff = $derived(
    hasActiveFilters && filteredTotal !== undefined && filteredTotal !== stats.total
  );

  const vacanciesHint = $derived.by(() => {
    if (hoveredDay) {
      return `${hoveredDay.dayLabel} · +${hoveredDay.count}`;
    }
    if (isFilteredDiff) {
      return i18n.m.stats.filteredBadge;
    }
    return i18n.m.stats.trend7dTag;
  });

  const trackerFunnel = $derived.by(() => {
    const b = stats.trackerBreakdown;
    const appliedPool = b.applied + b.interview + b.offer;
    const positiveStages = b.interview + b.offer;
    const convRate = appliedPool > 0 ? Math.round((positiveStages / appliedPool) * 100) : null;
    const activeTotal = b.saved + b.applied + b.interview + b.offer;
    return {
      saved: b.saved,
      applied: b.applied,
      interview: b.interview,
      offer: b.offer,
      appliedPool,
      convRate,
      activeTotal
    };
  });

  const workerStatusMeta = $derived.by(() => {
    if (liveFeed.isSyncing) {
      return {
        label:
          liveFeed.syncExpected > 0
            ? i18n.fmt(i18n.m.stats.syncingProgressBadge, {
                done: Math.min(liveFeed.syncCompleted, liveFeed.syncExpected),
                total: liveFeed.syncExpected
              })
            : i18n.m.stats.syncingNowValue,
        accent: '#6366f1',
        badgeClass: 'border-accent/40 bg-accent/12 text-accent',
        dotClass: 'bg-accent animate-ping motion-reduce:animate-none'
      };
    }

    switch (effectiveLastRunStatus) {
      case 'success':
        return {
          label: i18n.m.stats.statusOk,
          accent: '#10b981',
          badgeClass: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
          dotClass: 'bg-emerald-400 animate-pulse motion-reduce:animate-none'
        };
      case 'partial':
        return {
          label: i18n.m.stats.statusPartial,
          accent: '#f59e0b',
          badgeClass: 'border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-400',
          dotClass: 'bg-amber-400'
        };
      case 'error':
        return {
          label: i18n.m.stats.statusError,
          accent: '#ef4444',
          badgeClass: 'border-red-500/35 bg-red-500/12 text-red-600 dark:text-red-400',
          dotClass: 'bg-red-400'
        };
      default:
        return {
          label: i18n.m.stats.statusReady,
          accent: '#71717a',
          badgeClass: 'border-border-strong bg-canvas/80 text-secondary',
          dotClass: 'bg-text-muted'
        };
    }
  });

  const freshnessDisplay = $derived.by(() => {
    if (liveFeed.isSyncing) {
      return { main: i18n.m.stats.syncingNowValue, suffix: '' };
    }
    if (!effectiveLastRunMs) {
      return { main: i18n.m.stats.readyState, suffix: '' };
    }
    const diffMin = Math.max(0, Math.floor((clock.nowMs - effectiveLastRunMs) / 60_000));

    if (diffMin < 1) {
      return { main: i18n.m.card.justIn, suffix: '' };
    }
    if (diffMin < 60) {
      return {
        main: i18n.fmt(i18n.m.stats.minutesShort, { count: diffMin }),
        suffix: i18n.m.stats.agoSuffix
      };
    }
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) {
      return {
        main: i18n.fmt(i18n.m.stats.hoursShort, { count: diffHours }),
        suffix: i18n.m.stats.agoSuffix
      };
    }
    const diffDays = Math.floor(diffHours / 24);
    return {
      main: i18n.fmt(i18n.m.stats.daysShort, { count: diffDays }),
      suffix: i18n.m.stats.agoSuffix
    };
  });

  const syncProgressPct = $derived.by(() => {
    if (!liveFeed.isSyncing) return cronSchedule.progressPct;
    if (liveFeed.syncExpected <= 0) return 22;
    return Math.min(100, Math.max(12, Math.round((liveFeed.syncCompleted / liveFeed.syncExpected) * 100)));
  });

  const cronSchedule = $derived.by(() => {
    const nowDate = new Date(clock.nowMs);
    const minutesPast = nowDate.getMinutes();
    const minutesLeft = Math.max(1, 60 - minutesPast);
    const progressPct = Math.min(100, Math.max(4, Math.round((minutesPast / 60) * 100)));
    return {
      minutesLeft,
      progressPct
    };
  });

  const latencyChipClass = $derived(
    stats.dbLatencyMs > 150
      ? 'border-amber-500/35 bg-amber-500/10 text-amber-500 dark:text-amber-300'
      : stats.dbLatencyMs <= 50
        ? 'border-emerald-500/25 bg-emerald-500/8 text-emerald-600 dark:text-emerald-300'
        : 'border-border-subtle bg-canvas/70 text-secondary'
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
  <!-- Card 1: Market Pulse (Vacancies + Interactive 7d Bar Chart + 24h Filter + Median Salary) -->
  <StatCard
    label={i18n.m.stats.vacancies}
    hint={vacanciesHint}
    hintClass={hoveredDay ? 'text-accent font-medium' : 'text-text-muted'}
    interactive={true}
    accentColor="#3b82f6"
  >
    {#snippet icon()}
      <Briefcase class="h-3 w-3" aria-hidden="true" />
    {/snippet}

    {#snippet valueSlot()}
      {#if isFilteredDiff}
        <span>{filteredTotal}</span>
        <span class="text-xs font-normal text-text-muted">/ {stats.total}</span>
      {:else}
        <span>{stats.total}</span>
      {/if}
    {/snippet}

    {#snippet extra()}
      <StatsSparkline
        values={stats.dailyTrend}
        color="var(--accent)"
        locale={i18n.locale}
        todayLabel={i18n.m.stats.todayShort}
        label={i18n.m.stats.trend7dLabel}
        {selectedDay}
        onHoverChange={(day) => (hoveredDay = day)}
        onSelectDay={onSelectDay ? (dayKey) => onSelectDay(selectedDay === dayKey ? null : dayKey) : undefined}
      />
    {/snippet}

    {#snippet footer()}
      <button
        type="button"
        onclick={() => onToggleLast24h?.()}
        aria-pressed={isLast24hActive}
        title={isLast24hActive ? i18n.m.stats.last24hTitleActive : i18n.m.stats.last24hTitleIdle}
        class="stats-grid__pill stats-grid__pill--fresh inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 {isLast24hActive
          ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 shadow-[0_0_12px_-4px_rgba(16,185,129,0.75)]'
          : 'border-emerald-500/25 bg-emerald-500/8 text-emerald-600 dark:text-emerald-400 hover:border-emerald-500/50 hover:bg-emerald-500/15'}"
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
          <span class="text-[10px] text-text-muted">{i18n.m.stats.medianShort}</span>
          <span class="font-medium text-salary-text">{formatCompactUsd(stats.medianSalaryUsd)}</span>
        </span>
      {/if}
    {/snippet}
  </StatCard>

  <!-- Card 2: Interactive Source Distribution (Doughnut + Filter Pills) -->
  <div
    class="stat-card stat-card--interactive stats-grid__sources-card flex flex-col justify-between gap-2 rounded-card border border-border-subtle bg-surface px-3.5 py-2.5 transition-all duration-150"
    style="--stat-accent: #0ea5e9"
  >
    <div class="stat-card__header flex items-center justify-between gap-2">
      <span class="stat-card__label inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-secondary">
        <span class="stat-card__icon-wrap inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border">
          <Layers class="h-3 w-3" aria-hidden="true" />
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

  <!-- Card 3: Tracker Funnel (Segmented Bar + Conversion Chip + Stage Dots) -->
  <StatCard
    label={i18n.m.stats.inTracker}
    value={stats.savedCount}
    href="/tracker"
    accentColor="#8b5cf6"
  >
    {#snippet icon()}
      <BookmarkCheck class="h-3 w-3" aria-hidden="true" />
    {/snippet}

    {#snippet extra()}
      {#if trackerFunnel.convRate !== null}
        <span
          class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-medium {trackerFunnel.convRate > 0
            ? 'border-sky-500/35 bg-sky-500/10 text-sky-500 dark:text-sky-300'
            : 'border-border-subtle bg-canvas/70 text-text-muted'}"
          title={i18n.fmt(i18n.m.stats.convTooltip, {
            rate: trackerFunnel.convRate,
            applied: trackerFunnel.appliedPool
          })}
        >
          <span>{trackerFunnel.convRate}%</span>
          <span class="font-sans text-[10px] opacity-80">{i18n.m.stats.convShort}</span>
        </span>
      {:else if trackerFunnel.activeTotal === 0}
        <span class="rounded-md border border-border-subtle bg-canvas/70 px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
          {i18n.m.stats.trackerEmptyTag}
        </span>
      {/if}
    {/snippet}

    {#snippet middle()}
      <div
        class="stats-grid__funnel-bar flex h-1.5 w-full overflow-hidden rounded-full bg-canvas/90 ring-1 ring-border-subtle/70"
        aria-hidden="true"
      >
        {#if trackerFunnel.activeTotal > 0}
          {#if trackerFunnel.saved > 0}
            <span
              class="h-full bg-violet-400/90 transition-all duration-300"
              style:flex-grow={trackerFunnel.saved}
            ></span>
          {/if}
          {#if trackerFunnel.applied > 0}
            <span
              class="h-full bg-blue-400/90 transition-all duration-300"
              style:flex-grow={trackerFunnel.applied}
            ></span>
          {/if}
          {#if trackerFunnel.interview > 0}
            <span
              class="h-full bg-sky-400 transition-all duration-300"
              style:flex-grow={trackerFunnel.interview}
            ></span>
          {/if}
          {#if trackerFunnel.offer > 0}
            <span
              class="h-full bg-emerald-400 transition-all duration-300"
              style:flex-grow={trackerFunnel.offer}
            ></span>
          {/if}
        {/if}
      </div>
    {/snippet}

    {#snippet footer()}
      <div class="stats-grid__funnel flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-text-muted">
        <span class="stats-grid__funnel-item inline-flex items-center gap-1">
          <span class="h-1.5 w-1.5 rounded-full bg-violet-400" aria-hidden="true"></span>
          <span>{i18n.m.stats.savedShort}</span>
          <span class="font-mono tabular-nums font-medium text-secondary">{trackerFunnel.saved}</span>
        </span>
        <span class="stats-grid__funnel-item inline-flex items-center gap-1">
          <span class="h-1.5 w-1.5 rounded-full bg-blue-400" aria-hidden="true"></span>
          <span>{i18n.m.stats.appliedShort}</span>
          <span class="font-mono tabular-nums font-medium text-secondary">{trackerFunnel.applied}</span>
        </span>
        <span class="stats-grid__funnel-item inline-flex items-center gap-1">
          <span class="h-1.5 w-1.5 rounded-full bg-sky-400" aria-hidden="true"></span>
          <span>{i18n.m.stats.interviewShort}</span>
          <span
            class="font-mono tabular-nums font-medium {trackerFunnel.interview > 0
              ? 'text-sky-500 dark:text-sky-400'
              : 'text-secondary'}"
          >
            {trackerFunnel.interview}
          </span>
        </span>
        {#if trackerFunnel.offer > 0}
          <span class="stats-grid__funnel-item inline-flex items-center gap-1 text-emerald-500 dark:text-emerald-400">
            <span class="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true"></span>
            <span>{i18n.m.stats.offerShort}</span>
            <span class="font-mono tabular-nums font-semibold">{trackerFunnel.offer}</span>
          </span>
        {/if}
      </div>
    {/snippet}
  </StatCard>

  <!-- Card 4: Live Sync Freshness + Realtime WS Status + Quick Refresh Action -->
  <StatCard
    label={i18n.m.stats.syncCardTitle}
    interactive
    accentColor={workerStatusMeta.accent}
  >
    {#snippet icon()}
      <Activity class="h-3 w-3" aria-hidden="true" />
    {/snippet}

    {#snippet headerAction()}
      <button
        type="button"
        onclick={() => liveFeed.triggerSync()}
        disabled={liveFeed.isSyncing}
        aria-label={i18n.m.stats.syncNowBtnAria}
        title={i18n.m.stats.syncNowBtnTitle}
        class="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border-subtle bg-canvas/80 text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 cursor-pointer"
      >
        <RefreshCw class="h-3 w-3 {liveFeed.isSyncing ? 'animate-spin' : ''}" aria-hidden="true" />
      </button>

      <a
        href="/sources"
        aria-label={i18n.m.stats.openSourcesAria}
        title={i18n.m.stats.openSourcesTitle}
        class="inline-flex h-6 w-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <ArrowUpRight class="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    {/snippet}

    {#snippet valueSlot()}
      <span
        class="truncate"
        title={effectiveLastRunMs
          ? `${i18n.m.stats.syncedPrefix} ${formatRelativeDate(new Date(effectiveLastRunMs), i18n.locale)}`
          : i18n.m.stats.waitingFirstRun}
      >
        {freshnessDisplay.main}
      </span>
      {#if freshnessDisplay.suffix}
        <span class="font-sans text-xs font-normal text-text-muted">{freshnessDisplay.suffix}</span>
      {/if}
    {/snippet}

    {#snippet extra()}
      {#if liveFeed.pendingNewJobs > 0 && !liveFeed.isSyncing}
        <button
          type="button"
          onclick={() => void liveFeed.applyPendingJobs({ scrollToTop: true })}
          disabled={liveFeed.pullingPending}
          title={i18n.m.stats.newJobsPillTitle}
          class="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-500/18 px-2 py-0.5 font-mono tabular-nums text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 transition-colors hover:bg-emerald-500/28 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 cursor-pointer"
        >
          <span class="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse motion-reduce:animate-none" aria-hidden="true"></span>
          <span>{i18n.fmt(i18n.m.stats.newJobsPillShort, { count: liveFeed.pendingNewJobs })}</span>
        </button>
      {:else if liveFeed.justAutoPulledCount > 0 && !liveFeed.isSyncing}
        <span
          class="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono tabular-nums text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
        >
          {i18n.fmt(i18n.m.stats.autoPulledBadge, { count: liveFeed.justAutoPulledCount })}
        </span>
      {:else}
        <span
          class="stats-grid__worker-badge inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11px] font-mono {workerStatusMeta.badgeClass}"
          title={liveFeed.isWebSocketLive
            ? i18n.m.stats.liveWsTooltip
            : i18n.m.stats.liveAutoTooltip}
        >
          <span class="stats-grid__worker-dot h-1.5 w-1.5 rounded-full {workerStatusMeta.dotClass}"></span>
          {workerStatusMeta.label}
        </span>
      {/if}
    {/snippet}

    {#snippet middle()}
      <div
        class="stats-grid__cron-track h-1.5 w-full overflow-hidden rounded-full bg-canvas/90 ring-1 ring-border-subtle/70"
        title={i18n.fmt(i18n.m.stats.nextCronTooltip, { minutes: cronSchedule.minutesLeft })}
        aria-hidden="true"
      >
        <div
          class="h-full rounded-full transition-[width] duration-500 ease-out"
          style:width={`${syncProgressPct}%`}
          style:background-color={workerStatusMeta.accent}
          style:opacity={liveFeed.isSyncing ? '0.92' : '0.72'}
        ></div>
      </div>
    {/snippet}

    {#snippet footer()}
      <span class="stats-grid__sync-time truncate font-mono tabular-nums text-[11px] text-text-muted">
        {i18n.fmt(i18n.m.stats.nextCronShort, { minutes: cronSchedule.minutesLeft })}
      </span>
      <span
        class="stats-grid__latency-chip inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-medium {latencyChipClass}"
        title={i18n.fmt(i18n.m.stats.d1LatencyTooltip, { ms: stats.dbLatencyMs })}
      >
        {i18n.fmt(i18n.m.stats.latencyMs, { ms: stats.dbLatencyMs })}
      </span>
    {/snippet}
  </StatCard>
</section>
