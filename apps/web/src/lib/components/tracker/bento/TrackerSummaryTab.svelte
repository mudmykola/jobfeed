<script lang="ts">
  import type {
    AnnualSalaryBand,
    AnnualSummaryPayload,
    AnnualSummaryYear
  } from '@jobfeed/shared';
  import { Building2, CalendarRange, DollarSign, Layers, RefreshCw } from 'lucide-svelte';
  import BrandLoader from '$lib/components/ui/loader/BrandLoader.svelte';
  import TechIcon from '$lib/components/ui/tech/TechIcon.svelte';
  import { useI18n } from '$lib/i18n';
  import MonthlySummaryChart from './MonthlySummaryChart.svelte';

  interface Props {
    summary: AnnualSummaryPayload | null;
    loading: boolean;
    error: string | null;
    selectedYear: AnnualSummaryYear;
    onSelectYear: (year: AnnualSummaryYear) => void;
    onRetry: () => void;
  }

  let {
    summary,
    loading,
    error,
    selectedYear,
    onSelectYear,
    onRetry
  }: Props = $props();

  const i18n = useI18n();

  let companyTab = $state<'salary' | 'active' | 'convert' | 'ignored'>('salary');
  let stackTab = $state<'demanded' | 'gaps'>('demanded');

  function fmtUsd(val: number | null | undefined): string {
    if (val === null || val === undefined) return '—';
    return `$${val.toLocaleString('en-US')}`;
  }

  function formatBand(band: AnnualSalaryBand): string {
    return i18n.fmt(i18n.m.tracker.summary.salaryBandLabel, {
      p25: fmtUsd(band.p25),
      med: fmtUsd(band.median),
      p75: fmtUsd(band.p75)
    });
  }

  const activeCompanies = $derived.by(() => {
    if (!summary) return [];
    if (companyTab === 'salary') return summary.companies.highestPaying;
    if (companyTab === 'active') return summary.companies.mostActive;
    if (companyTab === 'convert') return summary.companies.bestConversion;
    return summary.companies.mostIgnored;
  });

  const yearOptions = $derived.by<AnnualSummaryYear[]>(() => {
    const years = summary?.availableYears ?? [new Date().getUTCFullYear()];
    return [...years, 'all'];
  });
</script>

<div class="tracker-summary flex min-h-0 flex-1 flex-col gap-3">
  <!-- Top Year Switcher & Totals Strip -->
  <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-card border border-border-subtle bg-surface px-3.5 py-2">
    <div class="flex items-center gap-2">
      <CalendarRange class="h-3.5 w-3.5 text-accent" />
      <h2 class="text-xs font-semibold text-primary">{i18n.m.tracker.summary.title}</h2>
      {#if summary && summary.totals.archivedSkips > 0}
        <span class="rounded-md border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
          {i18n.fmt(i18n.m.tracker.summary.archivedBadge, { count: summary.totals.archivedSkips })}
        </span>
      {/if}
    </div>

    {#if summary}
      <div class="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px]">
        <span class="text-text-muted">
          {i18n.m.tracker.summary.pillDiscovered}:
          <strong class="text-primary">{summary.totals.discovered}</strong>
        </span>
        <span class="text-text-muted">
          {i18n.m.tracker.summary.pillApplied}:
          <strong class="text-accent">{summary.totals.applied}</strong>
        </span>
        <span class="text-text-muted">
          {i18n.m.tracker.summary.pillInterviews}:
          <strong class="text-emerald-700 dark:text-emerald-400">{summary.totals.interviews}</strong>
        </span>
        <span class="text-text-muted">
          {i18n.m.tracker.summary.pillOffers}:
          <strong class="text-amber-700 dark:text-amber-400">{summary.totals.offers}</strong>
        </span>
        <span class="text-text-muted">
          {i18n.m.tracker.summary.pillResponseRate}:
          <strong class="text-primary">{summary.totals.responseRatePct}%</strong>
        </span>
      </div>
    {/if}

    <div
      role="group"
      aria-label={i18n.m.tracker.summary.yearAria}
      class="inline-flex items-center rounded-control border border-border-subtle bg-canvas p-0.5 text-[11px]"
    >
      {#each yearOptions as y (y)}
        <button
          type="button"
          aria-pressed={selectedYear === y}
          onclick={() => onSelectYear(y)}
          class="h-6 rounded-md px-2 font-mono transition-colors cursor-pointer {selectedYear === y
            ? 'bg-accent font-semibold text-white'
            : 'text-text-muted hover:text-primary'}"
        >
          {y === 'all' ? i18n.m.tracker.summary.yearAll : y}
        </button>
      {/each}
    </div>
  </div>

  {#if loading && !summary}
    <div class="flex flex-1 flex-col items-center justify-center gap-2 rounded-card border border-border-subtle bg-surface p-8">
      <BrandLoader variant="bars" />
      <p class="text-xs text-secondary">{i18n.m.tracker.summary.loading}</p>
    </div>
  {:else if error && !summary}
    <div class="flex flex-1 flex-col items-center justify-center gap-2.5 rounded-card border border-rose-500/30 bg-surface p-8 text-center">
      <p class="text-xs text-rose-700 dark:text-rose-300">{error}</p>
      <button
        type="button"
        onclick={onRetry}
        class="inline-flex h-8 items-center gap-1.5 rounded-control border border-border-subtle bg-canvas px-3 text-xs font-medium text-primary hover:border-border-strong cursor-pointer"
      >
        <RefreshCw class="h-3.5 w-3.5" />
        <span>{i18n.m.tracker.summary.retryBtn}</span>
      </button>
    </div>
  {:else if summary}
    <div class="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
      <!-- Left (7 cols): Monthly Chart + Salary Bands -->
      <div class="flex flex-col gap-3 lg:col-span-7 lg:min-h-0">
        <div class="rounded-card border border-border-subtle bg-surface p-3.5">
          <h3 class="mb-1 text-xs font-semibold text-primary">
            {i18n.m.tracker.summary.monthlyTitle}
          </h3>
          <MonthlySummaryChart points={summary.monthly} />
        </div>

        <div class="flex min-h-0 flex-1 flex-col justify-between gap-2.5 rounded-card border border-border-subtle bg-surface p-3.5">
          <div class="flex items-center justify-between">
            <h3 class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <DollarSign class="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{i18n.m.tracker.summary.salaryTitle}</span>
            </h3>
          </div>

          <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div class="rounded-control border border-border-subtle bg-canvas/70 px-3 py-2">
              <div class="text-[10.5px] text-text-muted">{i18n.m.tracker.summary.salaryMarket}</div>
              <div class="mt-0.5 font-mono tabular-nums text-sm font-semibold text-primary">
                {fmtUsd(summary.salary.market.median)}
              </div>
              <div class="mt-0.5 font-mono tabular-nums text-[10px] text-text-muted">
                {formatBand(summary.salary.market)}
              </div>
            </div>

            <div class="rounded-control border border-border-subtle bg-canvas/70 px-3 py-2">
              <div class="text-[10.5px] text-text-muted">{i18n.m.tracker.summary.salaryApplied}</div>
              <div class="mt-0.5 font-mono tabular-nums text-sm font-semibold text-accent">
                {fmtUsd(summary.salary.applied.median)}
              </div>
              <div class="mt-0.5 font-mono tabular-nums text-[10px] text-text-muted">
                {formatBand(summary.salary.applied)}
              </div>
            </div>

            <div class="rounded-control border border-border-subtle bg-canvas/70 px-3 py-2">
              <div class="text-[10.5px] text-text-muted">{i18n.m.tracker.summary.salaryInterviews}</div>
              <div class="mt-0.5 font-mono tabular-nums text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                {fmtUsd(summary.salary.interviews.median)}
              </div>
              <div class="mt-0.5 font-mono tabular-nums text-[10px] text-text-muted">
                {formatBand(summary.salary.interviews)}
              </div>
            </div>
          </div>

          {#if summary.salary.topPayingStacks.length > 0}
            <div class="flex flex-wrap items-center gap-1.5 border-t border-border-subtle/70 pt-2">
              <span class="text-[10.5px] text-text-muted">{i18n.m.tracker.summary.salaryTopStacks}:</span>
              {#each summary.salary.topPayingStacks as st (st.skill)}
                <span class="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-canvas px-1.5 py-0.5 text-[10.5px] text-primary">
                  <TechIcon tag={st.skill} class="h-3 w-3 shrink-0" />
                  <span>{st.skill}</span>
                  <strong class="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {fmtUsd(st.medianUsd)}
                  </strong>
                </span>
              {/each}
            </div>
          {/if}
        </div>
      </div>

      <!-- Right (5 cols): Stacks + Companies -->
      <div class="flex flex-col gap-3 lg:col-span-5 lg:min-h-0">
        <!-- Stacks Card -->
        <div class="flex min-h-0 flex-1 flex-col rounded-card border border-border-subtle bg-surface p-3.5">
          <div class="mb-2 flex items-center justify-between gap-2">
            <h3 class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Layers class="h-3.5 w-3.5 text-accent" />
              <span>{i18n.m.tracker.summary.stacksTitle}</span>
            </h3>
            <div class="inline-flex rounded-control border border-border-subtle bg-canvas p-0.5 text-[10px]">
              <button
                type="button"
                onclick={() => (stackTab = 'demanded')}
                class="rounded px-1.5 py-0.5 cursor-pointer {stackTab === 'demanded'
                  ? 'bg-surface-hover font-semibold text-primary'
                  : 'text-text-muted hover:text-primary'}"
              >
                {i18n.m.tracker.summary.stacksDemanded}
              </button>
              <button
                type="button"
                onclick={() => (stackTab = 'gaps')}
                class="rounded px-1.5 py-0.5 cursor-pointer {stackTab === 'gaps'
                  ? 'bg-surface-hover font-semibold text-primary'
                  : 'text-text-muted hover:text-primary'}"
              >
                {i18n.m.tracker.summary.stacksGaps}
              </button>
            </div>
          </div>

          <div class="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
            {#if stackTab === 'demanded'}
              {#each summary.stacks.topDemanded as item (item.skill)}
                <div class="flex items-center justify-between gap-2 rounded-control border border-border-subtle/70 bg-canvas/50 px-2.5 py-1.5 text-[11px]">
                  <span class="inline-flex min-w-0 items-center gap-1.5 font-medium text-primary">
                    <TechIcon tag={item.skill} class="h-3.5 w-3.5 shrink-0" />
                    <span class="truncate">{item.skill}</span>
                    {#if item.isUserCore}
                      <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true"></span>
                    {/if}
                  </span>
                  <span class="inline-flex shrink-0 items-center gap-2 font-mono tabular-nums text-[10.5px]">
                    <span class="text-text-muted">{item.marketCount}</span>
                    {#if item.appliedCount > 0}
                      <span class="text-accent">{item.appliedCount}→{item.interviewCount}</span>
                    {/if}
                    {#if item.medianSalaryUsd}
                      <span class="text-emerald-700 dark:text-emerald-400">{fmtUsd(item.medianSalaryUsd)}</span>
                    {/if}
                  </span>
                </div>
              {/each}
            {:else if summary.stacks.topGaps.length === 0}
              <p class="py-4 text-center text-[11px] text-text-muted">
                {i18n.m.tracker.summary.stacksNoGaps}
              </p>
            {:else}
              {#each summary.stacks.topGaps as gap (gap.skill)}
                <div class="flex items-center justify-between gap-2 rounded-control border border-amber-500/25 bg-amber-500/5 px-2.5 py-1.5 text-[11px]">
                  <span class="inline-flex min-w-0 items-center gap-1.5 font-medium text-primary">
                    <TechIcon tag={gap.skill} class="h-3.5 w-3.5 shrink-0" />
                    <span class="truncate">{gap.skill}</span>
                  </span>
                  <span class="inline-flex shrink-0 items-center gap-2 font-mono tabular-nums text-[10.5px]">
                    <span class="text-text-muted">{i18n.fmt(i18n.m.tracker.summary.compJobsCount, { count: gap.marketCount })}</span>
                    {#if gap.medianSalaryUsd}
                      <span class="text-emerald-700 dark:text-emerald-400">{fmtUsd(gap.medianSalaryUsd)}</span>
                    {/if}
                  </span>
                </div>
              {/each}
            {/if}
          </div>
        </div>

        <!-- Companies Card -->
        <div class="flex min-h-0 flex-1 flex-col rounded-card border border-border-subtle bg-surface p-3.5">
          <div class="mb-2 flex flex-wrap items-center justify-between gap-1.5">
            <h3 class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Building2 class="h-3.5 w-3.5 text-sky-500" />
              <span>{i18n.m.tracker.summary.companiesTitle}</span>
            </h3>
            <div class="inline-flex rounded-control border border-border-subtle bg-canvas p-0.5 text-[10px]">
              <button
                type="button"
                onclick={() => (companyTab = 'salary')}
                class="rounded px-1.5 py-0.5 cursor-pointer {companyTab === 'salary'
                  ? 'bg-surface-hover font-semibold text-primary'
                  : 'text-text-muted hover:text-primary'}"
              >
                {i18n.m.tracker.summary.compTabSalary}
              </button>
              <button
                type="button"
                onclick={() => (companyTab = 'active')}
                class="rounded px-1.5 py-0.5 cursor-pointer {companyTab === 'active'
                  ? 'bg-surface-hover font-semibold text-primary'
                  : 'text-text-muted hover:text-primary'}"
              >
                {i18n.m.tracker.summary.compTabActive}
              </button>
              <button
                type="button"
                onclick={() => (companyTab = 'convert')}
                class="rounded px-1.5 py-0.5 cursor-pointer {companyTab === 'convert'
                  ? 'bg-surface-hover font-semibold text-primary'
                  : 'text-text-muted hover:text-primary'}"
              >
                {i18n.m.tracker.summary.compTabConvert}
              </button>
              <button
                type="button"
                onclick={() => (companyTab = 'ignored')}
                class="rounded px-1.5 py-0.5 cursor-pointer {companyTab === 'ignored'
                  ? 'bg-surface-hover font-semibold text-primary'
                  : 'text-text-muted hover:text-primary'}"
              >
                {i18n.m.tracker.summary.compTabIgnored}
              </button>
            </div>
          </div>

          <div class="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
            {#if activeCompanies.length === 0}
              <p class="py-4 text-center text-[11px] text-text-muted">
                {i18n.m.tracker.summary.compEmpty}
              </p>
            {:else}
              {#each activeCompanies as comp (comp.company)}
                <div class="flex items-center justify-between gap-2 rounded-control border border-border-subtle/70 bg-canvas/50 px-2.5 py-1.5 text-[11px]">
                  <span class="truncate font-medium text-primary">{comp.company}</span>
                  <span class="inline-flex shrink-0 items-center gap-2 font-mono tabular-nums text-[10.5px]">
                    {#if companyTab === 'salary'}
                      <span class="font-semibold text-emerald-700 dark:text-emerald-400">
                        {fmtUsd(comp.medianSalaryUsd)}
                      </span>
                      <span class="text-text-muted">
                        {i18n.fmt(i18n.m.tracker.summary.compJobsCount, { count: comp.totalJobs })}
                      </span>
                    {:else if companyTab === 'active'}
                      <span class="text-primary">
                        {i18n.fmt(i18n.m.tracker.summary.compJobsCount, { count: comp.totalJobs })}
                      </span>
                      {#if comp.medianSalaryUsd}
                        <span class="text-emerald-700 dark:text-emerald-400">{fmtUsd(comp.medianSalaryUsd)}</span>
                      {/if}
                    {:else if companyTab === 'convert'}
                      <span class="text-accent">
                        {i18n.fmt(i18n.m.tracker.summary.compAppliedCount, { count: comp.appliedCount })}
                      </span>
                      <span class="text-emerald-700 dark:text-emerald-400">
                        {i18n.fmt(i18n.m.tracker.summary.compInterviewCount, { count: comp.interviewCount })}
                      </span>
                      {#if comp.offerCount > 0}
                        <span class="font-semibold text-amber-700 dark:text-amber-400">
                          {i18n.fmt(i18n.m.tracker.summary.compOfferCount, { count: comp.offerCount })}
                        </span>
                      {/if}
                    {:else}
                      <span class="text-rose-700 dark:text-rose-400">
                        {i18n.fmt(i18n.m.tracker.summary.compIgnoredCount, { count: comp.ghostedOrToxicCount })}
                      </span>
                    {/if}
                  </span>
                </div>
              {/each}
            {/if}
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>
