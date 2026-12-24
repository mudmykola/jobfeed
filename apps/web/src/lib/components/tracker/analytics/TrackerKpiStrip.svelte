<script lang="ts">
  import type { TrackerAnalytics } from '@jobfeed/shared';
  import { AlertCircle, Flame, TrendingUp, Wallet } from 'lucide-svelte';

  interface Props {
    analytics: TrackerAnalytics;
    medianSalaryUsd: number | null;
    salarySamples: number;
    onlyStale: boolean;
    onToggleStale: () => void;
    onOpenSalaryTab: () => void;
  }

  let {
    analytics,
    medianSalaryUsd,
    salarySamples,
    onlyStale,
    onToggleStale,
    onOpenSalaryTab
  }: Props = $props();

  const weeklyPercent = $derived(
    Math.min(100, Math.round((analytics.weeklyApplied / Math.max(1, analytics.weeklyGoal)) * 100))
  );

  function formatCompactUsd(amount: number): string {
    if (amount >= 1000) {
      const k = amount / 1000;
      return `$${Number.isInteger(k) ? k : k.toFixed(1)}k`;
    }
    return `$${amount}`;
  }
</script>

<section
  class="tracker-kpi-strip grid grid-cols-2 gap-2 rounded-card border border-border-subtle bg-surface px-3 py-2.5 sm:grid-cols-3 lg:grid-cols-5"
  aria-label="Ключові метрики трекера"
>
  <!-- 1. Funnel counts -->
  <div class="tracker-kpi-strip__item flex flex-col justify-between gap-1 border-border-subtle/70 lg:border-r lg:pr-3">
    <span class="tracker-kpi-strip__label text-[11px] font-medium text-secondary">
      Воронка ({analytics.totalInTracker})
    </span>
    <div class="tracker-kpi-strip__funnel flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums text-xs">
      <span class="text-sky-400" title="Збережено">{analytics.counts.saved}</span>
      <span class="text-text-muted/60">→</span>
      <span class="text-blue-400" title="Відгуки">{analytics.counts.applied}</span>
      <span class="text-text-muted/60">→</span>
      <span class="text-amber-400" title="Інтервʼю">{analytics.counts.interview}</span>
      <span class="text-text-muted/60">→</span>
      <span class="font-semibold text-emerald-400" title="Офери">{analytics.counts.offer}</span>
    </div>
  </div>

  <!-- 2. Conversion -->
  <div class="tracker-kpi-strip__item flex flex-col justify-between gap-1 border-border-subtle/70 lg:border-r lg:pr-3">
    <span class="tracker-kpi-strip__label inline-flex items-center gap-1 text-[11px] font-medium text-secondary">
      <TrendingUp class="h-3 w-3 text-accent" aria-hidden="true" />
      Конверсія
    </span>
    <div class="flex items-baseline gap-2 font-mono tabular-nums text-xs">
      <span class="text-primary">
        <strong class="text-sm font-semibold">{analytics.responseRate}%</strong>
        <span class="font-sans text-[10px] text-text-muted">відп.</span>
      </span>
      <span class="text-emerald-400">
        <strong class="text-sm font-semibold">{analytics.interviewRate}%</strong>
        <span class="font-sans text-[10px] text-text-muted">інт.</span>
      </span>
    </div>
  </div>

  <!-- 3. Weekly pace -->
  <div class="tracker-kpi-strip__item flex flex-col justify-between gap-1 border-border-subtle/70 lg:border-r lg:pr-3">
    <div class="flex items-center justify-between text-[11px]">
      <span class="inline-flex items-center gap-1 font-medium text-secondary">
        <Flame class="h-3 w-3 text-amber-400" aria-hidden="true" />
        Темп 7 дн.
      </span>
      <span class="font-mono tabular-nums text-text-muted">
        {analytics.weeklyApplied}/{analytics.weeklyGoal}
      </span>
    </div>
    <div class="flex items-center gap-2">
      <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          class="h-full rounded-full bg-accent transition-all"
          style="width: {weeklyPercent}%"
        ></div>
      </div>
      <span class="font-mono tabular-nums text-[11px] text-secondary">{weeklyPercent}%</span>
    </div>
  </div>

  <!-- 4. Follow-up -->
  <div class="tracker-kpi-strip__item flex flex-col justify-between gap-1 border-border-subtle/70 lg:border-r lg:pr-3">
    <span class="inline-flex items-center gap-1 text-[11px] font-medium text-secondary">
      <AlertCircle
        class="h-3 w-3 {analytics.staleCount > 0 ? 'text-amber-400' : 'text-emerald-400'}"
        aria-hidden="true"
      />
      Follow-up (&gt;5 дн.)
    </span>
    <div class="flex items-center justify-between gap-2">
      <span
        class="font-mono tabular-nums text-sm font-semibold {analytics.staleCount > 0
          ? 'text-amber-400'
          : 'text-primary'}"
      >
        {analytics.staleCount}
      </span>
      <button
        type="button"
        disabled={analytics.staleCount === 0 && !onlyStale}
        onclick={onToggleStale}
        class="tracker-kpi-strip__stale-btn rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 {onlyStale
          ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
          : 'border-border-subtle bg-canvas text-secondary hover:border-border-strong hover:text-primary'}"
      >
        {onlyStale ? 'Скинути' : 'Показати'}
      </button>
    </div>
  </div>

  <!-- 5. Market Median Salary -->
  <button
    type="button"
    onclick={onOpenSalaryTab}
    title="Перейти до детальної аналітики зарплат"
    class="tracker-kpi-strip__item tracker-kpi-strip__salary-btn col-span-2 flex flex-col justify-between gap-1 rounded-control px-1.5 py-0.5 text-left transition-colors hover:bg-surface-hover cursor-pointer sm:col-span-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
  >
    <span class="inline-flex items-center gap-1 text-[11px] font-medium text-secondary">
      <Wallet class="h-3 w-3 text-salary-text" aria-hidden="true" />
      Медіана ЗП
    </span>
    <div class="flex items-baseline justify-between gap-2">
      <span class="font-mono tabular-nums text-sm font-semibold text-salary-text">
        {medianSalaryUsd !== null ? formatCompactUsd(medianSalaryUsd) : '—'}
      </span>
      <span class="font-mono tabular-nums text-[10px] text-text-muted">
        {salarySamples} з ЗП
      </span>
    </div>
  </button>
</section>
