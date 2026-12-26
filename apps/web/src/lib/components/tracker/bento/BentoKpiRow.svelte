<script lang="ts">
  import type { TrackerBentoInsights } from '@jobfeed/shared';
  import { Ban, CheckCircle2, DollarSign, Send, Sparkles } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    insights: TrackerBentoInsights;
    weeklyApplied: number;
    weeklyGoal: number;
    staleCount: number;
    onOpenStaleBoard: () => void;
    onOpenFunnel: () => void;
  }

  let {
    insights,
    weeklyApplied,
    weeklyGoal,
    staleCount,
    onOpenStaleBoard,
    onOpenFunnel
  }: Props = $props();

  const i18n = useI18n();

  const reviewedShare = $derived(
    insights.totalDiscovered > 0
      ? Math.round((insights.totalReviewed / insights.totalDiscovered) * 100)
      : 0
  );

  function fmtUsd(val: number | null): string {
    if (val === null) return '—';
    return `$${val.toLocaleString('en-US')}`;
  }

  const topReasonLocalized = $derived.by(() => {
    const primary = insights.preApplyReasons[0] ?? insights.postApplyReasons[0];
    if (primary) {
      const map = i18n.m.skipToast.reasons as Record<string, string>;
      if (primary.reason in map) return map[primary.reason];
      if (primary.reason === 'unspecified') return i18n.m.tracker.unspecifiedReason;
    }
    return insights.topSkipReasonLabel;
  });

  const salaryDeltaLabel = $derived.by(() => {
    const a = insights.salaryComparison.appliedMedianUsd;
    const s = insights.salaryComparison.skippedMedianUsd;
    if (a !== null && s !== null) {
      return i18n.fmt(i18n.m.tracker.kpi.vsSkipped, { val: fmtUsd(s) });
    }
    if (insights.salaryComparison.savedMedianUsd !== null) {
      return i18n.fmt(i18n.m.tracker.kpi.savedMedian, {
        val: fmtUsd(insights.salaryComparison.savedMedianUsd)
      });
    }
    return i18n.m.tracker.kpi.appliedVsSkipped;
  });
</script>

<section
  aria-label={i18n.m.tracker.kpi.sectionAria}
  class="bento-kpi-row grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
>
  <div class="bento-kpi rounded-card border border-border-subtle bg-surface px-3.5 py-2.5">
    <div class="flex items-center justify-between text-[11px] text-text-muted">
      <span>{i18n.m.tracker.kpi.reviewed}</span>
      <CheckCircle2 class="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
    </div>
    <div class="mt-1 flex items-baseline justify-between gap-2">
      <span class="font-mono tabular-nums text-xl font-semibold text-primary">
        {insights.totalReviewed}
      </span>
      <span class="rounded bg-sky-500/12 px-1.5 py-0.5 font-mono tabular-nums text-[10.5px] font-medium text-sky-700 dark:text-sky-400">
        {reviewedShare}%
      </span>
    </div>
    <p class="mt-0.5 truncate text-[10.5px] text-text-muted">
      {i18n.m.tracker.kpi.ofDiscoveredPrefix}
      <span class="font-mono tabular-nums">{insights.totalDiscovered}</span>
      {i18n.m.tracker.kpi.ofDiscoveredSuffix}{#if insights.shortlist.currentSavedCount > 0}
        <span> · {i18n.m.tracker.kpi.shortlistInline} <span class="font-mono tabular-nums text-sky-700 dark:text-sky-400">{insights.shortlist.currentSavedCount}</span></span>
      {/if}
    </p>
  </div>

  <div class="bento-kpi rounded-card border border-border-subtle bg-surface px-3.5 py-2.5">
    <div class="flex items-center justify-between text-[11px] text-text-muted">
      <span>{i18n.m.tracker.kpi.applied}</span>
      <Send class="h-3.5 w-3.5 text-accent" />
    </div>
    <div class="mt-1 flex items-baseline justify-between gap-2">
      <span class="font-mono tabular-nums text-xl font-semibold text-primary">
        {insights.totalApplied}
      </span>
      <span class="rounded bg-accent-soft px-1.5 py-0.5 font-mono tabular-nums text-[10.5px] font-medium text-accent">
        {insights.applyRate}%
      </span>
    </div>
    <p class="mt-0.5 truncate text-[10.5px] text-text-muted">
      {i18n.m.tracker.kpi.weeklyPrefix}
      <span class="font-mono tabular-nums text-secondary">{weeklyApplied}/{weeklyGoal}</span>{#if insights.shortlist.everSavedCount > 0}
        <span> · {i18n.m.tracker.kpi.fromSavedPrefix} <span class="font-mono tabular-nums text-sky-700 dark:text-sky-400">{insights.shortlist.savedToAppliedRate}%</span></span>
      {/if}
    </p>
  </div>

  <button
    type="button"
    onclick={staleCount > 0 ? onOpenStaleBoard : onOpenFunnel}
    class="bento-kpi rounded-card border border-border-subtle bg-surface px-3.5 py-2.5 text-left transition-colors hover:border-border-strong cursor-pointer"
  >
    <div class="flex items-center justify-between text-[11px] text-text-muted">
      <span>{i18n.m.tracker.kpi.interviews}</span>
      <Sparkles class="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
    </div>
    <div class="mt-1 flex items-baseline justify-between gap-2">
      <span class="font-mono tabular-nums text-xl font-semibold text-primary">
        {insights.totalInterviews}
      </span>
      <span class="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono tabular-nums text-[10.5px] font-medium text-amber-700 dark:text-amber-400">
        {insights.interviewRate}%
      </span>
    </div>
    <p class="mt-0.5 truncate text-[10.5px] text-text-muted">
      {#if insights.medianResponseDays !== null}
        {i18n.m.tracker.kpi.replyPrefix}
        <span class="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">~{insights.medianResponseDays}{i18n.m.tracker.kpi.daysShort}</span>
      {:else if insights.avgActiveWaitDays !== null}
        {i18n.m.tracker.kpi.waitPrefix}
        <span class="font-mono tabular-nums text-amber-700 dark:text-amber-400">~{insights.avgActiveWaitDays}{i18n.m.tracker.kpi.daysShort}</span>
      {:else if insights.totalOffers > 0}
        <span class="text-emerald-700 dark:text-emerald-400">{i18n.fmt(i18n.m.tracker.kpi.offersCount, { count: insights.totalOffers })}</span>
      {:else if staleCount > 0}
        <span class="text-amber-700 dark:text-amber-400">{i18n.fmt(i18n.m.tracker.kpi.staleCount, { count: staleCount })}</span>
      {:else}
        {i18n.m.tracker.kpi.conversionFromApplied}
      {/if}
    </p>
  </button>

  <button
    type="button"
    onclick={onOpenFunnel}
    class="bento-kpi rounded-card border border-border-subtle bg-surface px-3.5 py-2.5 text-left transition-colors hover:border-border-strong cursor-pointer"
  >
    <div class="flex items-center justify-between text-[11px] text-text-muted">
      <span>{i18n.m.tracker.kpi.skipRate}</span>
      <Ban class="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
    </div>
    <div class="mt-1 flex items-baseline justify-between gap-2">
      <span class="font-mono tabular-nums text-xl font-semibold text-primary">
        {insights.skipRate}%
      </span>
      <span class="rounded bg-rose-500/12 px-1.5 py-0.5 font-mono tabular-nums text-[10.5px] font-medium text-rose-700 dark:text-rose-400">
        {insights.totalSkipped}
      </span>
    </div>
    <p class="mt-0.5 truncate text-[10.5px] text-text-muted">
      {#if insights.ghostingRate > 0}
        <span class="text-orange-700 dark:text-orange-400">{i18n.fmt(i18n.m.tracker.kpi.ghostingPrefix, { rate: insights.ghostingRate })}</span>
        {#if topReasonLocalized}
          <span> · {topReasonLocalized}</span>
        {/if}
      {:else if topReasonLocalized}
        {insights.topSkipReasonShare}% · {topReasonLocalized}
      {:else}
        {i18n.m.tracker.kpi.irrelevantSkips}
      {/if}
    </p>
  </button>

  <div class="bento-kpi col-span-2 rounded-card border border-border-subtle bg-surface px-3.5 py-2.5 sm:col-span-1">
    <div class="flex items-center justify-between text-[11px] text-text-muted">
      <span>{i18n.m.tracker.kpi.medianSalary}</span>
      <DollarSign class="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
    </div>
    <div class="mt-1 flex items-baseline justify-between gap-2">
      <span class="font-mono tabular-nums text-xl font-semibold text-primary">
        {fmtUsd(insights.salaryComparison.appliedMedianUsd ?? insights.salaryComparison.savedMedianUsd)}
      </span>
      {#if insights.salaryComparison.appliedSamples > 0}
        <span class="rounded bg-emerald-500/12 px-1.5 py-0.5 font-mono tabular-nums text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400">
          n={insights.salaryComparison.appliedSamples}
        </span>
      {/if}
    </div>
    <p class="mt-0.5 truncate font-mono tabular-nums text-[10.5px] text-text-muted">
      {salaryDeltaLabel}
    </p>
  </div>
</section>
