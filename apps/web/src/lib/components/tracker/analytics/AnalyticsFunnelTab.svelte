<script lang="ts">
  import {
    SOURCE_CONFIGS,
    type MarketInsights,
    type TrackerAnalytics
  } from '@jobfeed/shared';
  import {
    Activity,
    AlertTriangle,
    ChevronDown,
    Filter,
    Radar
  } from 'lucide-svelte';

  interface Props {
    analytics: TrackerAnalytics;
    insights: MarketInsights;
  }

  let { analytics, insights }: Props = $props();

  let sourcesOpen = $state(true);
  let skillGapOpen = $state(true);
  let blockersOpen = $state(false);

  const funnelSteps = $derived.by(() => {
    const saved = analytics.counts.saved;
    const submitted = analytics.totalSubmitted;
    const interviews = analytics.counts.interview + analytics.counts.offer;
    const offers = analytics.counts.offer;
    const base = Math.max(1, saved + submitted);

    return [
      {
        key: 'saved',
        label: 'У трекері',
        value: analytics.totalInTracker,
        rateLabel: '100%',
        width: 100,
        color: 'bg-sky-400'
      },
      {
        key: 'submitted',
        label: 'Відправлено відгук',
        value: submitted,
        rateLabel: `${Math.round((submitted / base) * 100)}%`,
        width: Math.max(6, Math.round((submitted / base) * 100)),
        color: 'bg-blue-500'
      },
      {
        key: 'interview',
        label: 'Дійшли до інтервʼю',
        value: interviews,
        rateLabel: `${analytics.interviewRate}% від відгуків`,
        width: submitted > 0 ? Math.max(6, Math.round((interviews / base) * 100)) : 0,
        color: 'bg-amber-400'
      },
      {
        key: 'offer',
        label: 'Офери',
        value: offers,
        rateLabel: interviews > 0 ? `${Math.round((offers / interviews) * 100)}% від інт.` : '0%',
        width: offers > 0 ? Math.max(6, Math.round((offers / base) * 100)) : 0,
        color: 'bg-emerald-400'
      }
    ];
  });
</script>

<div class="analytics-funnel space-y-3">
  <!-- Stage-to-Stage Conversion Funnel -->
  <div class="analytics-funnel__visual rounded-card border border-border-subtle bg-canvas/50 p-3.5 space-y-2.5">
    <div class="flex items-center justify-between text-xs">
      <span class="inline-flex items-center gap-1.5 font-medium text-primary">
        <Filter class="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        Конверсійна воронка відгуків
      </span>
      <span class="font-mono tabular-nums text-[11px] text-text-muted">
        відмов: {analytics.counts.rejected}
      </span>
    </div>

    <div class="space-y-2">
      {#each funnelSteps as step (step.key)}
        <div class="space-y-1">
          <div class="flex items-center justify-between text-xs">
            <span class="text-secondary">{step.label}</span>
            <span class="font-mono tabular-nums text-[11px]">
              <strong class="text-primary">{step.value}</strong>
              <span class="ml-1.5 text-text-muted">{step.rateLabel}</span>
            </span>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              class="h-full rounded-full transition-all duration-200 {step.color}"
              style="width: {step.value > 0 ? step.width : 0}%"
            ></div>
          </div>
        </div>
      {/each}
    </div>
  </div>

  <!-- Accordion 1: Source Conversion Effectiveness -->
  <div class="analytics-accordion overflow-hidden rounded-card border border-border-subtle bg-canvas/50">
    <button
      type="button"
      aria-expanded={sourcesOpen}
      onclick={() => (sourcesOpen = !sourcesOpen)}
      class="analytics-accordion__trigger flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-primary transition-colors hover:bg-surface-hover cursor-pointer"
    >
      <span class="inline-flex items-center gap-2">
        <Radar class="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        <span>Ефективність джерел у трекері</span>
        <span class="rounded bg-muted px-1.5 py-0.5 font-mono tabular-nums text-[10px] text-text-muted">
          {analytics.bySource.length}
        </span>
      </span>
      <ChevronDown
        class="h-4 w-4 text-text-muted transition-transform duration-150 {sourcesOpen ? 'rotate-180' : ''}"
        aria-hidden="true"
      />
    </button>

    {#if sourcesOpen}
      <div class="border-t border-border-subtle p-3">
        {#if analytics.bySource.length === 0}
          <p class="text-xs text-text-muted">
            Поки немає відгуків у трекері — збережи або відгукнись на вакансії зі стрічки.
          </p>
        {:else}
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {#each analytics.bySource as item (item.source)}
              <div class="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface px-3 py-2 text-xs">
                <span class="inline-flex items-center gap-2 font-medium text-primary">
                  <span
                    class="h-2 w-2 rounded-full"
                    style="background-color: {SOURCE_CONFIGS[item.source].colorVar}"
                  ></span>
                  {SOURCE_CONFIGS[item.source].name}
                </span>
                <span class="font-mono tabular-nums text-[11px] text-secondary">
                  {item.applied} відг.
                  <span class="text-emerald-400">· {item.interviews} інт.</span>
                </span>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>

  <!-- Accordion 2: Skill Gap -->
  <div class="analytics-accordion overflow-hidden rounded-card border border-border-subtle bg-canvas/50">
    <button
      type="button"
      aria-expanded={skillGapOpen}
      onclick={() => (skillGapOpen = !skillGapOpen)}
      class="analytics-accordion__trigger flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-primary transition-colors hover:bg-surface-hover cursor-pointer"
    >
      <span class="inline-flex items-center gap-2">
        <Activity class="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
        <span>
          {analytics.marketPulse.hasProfile
            ? 'Skill Gap (часті поруч із твоїм стеком)'
            : 'Найчастіші вимоги у вибірці'}
        </span>
        <span class="rounded bg-muted px-1.5 py-0.5 font-mono tabular-nums text-[10px] text-text-muted">
          {insights.skillGaps.length}
        </span>
      </span>
      <ChevronDown
        class="h-4 w-4 text-text-muted transition-transform duration-150 {skillGapOpen ? 'rotate-180' : ''}"
        aria-hidden="true"
      />
    </button>

    {#if skillGapOpen}
      <div class="border-t border-border-subtle p-3">
        {#if insights.skillGaps.length === 0}
          <p class="text-xs text-text-muted">У поточному зрізі недостатньо даних.</p>
        {:else}
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {#each insights.skillGaps as gap (gap.skill)}
              <div class="space-y-1 rounded-control border border-border-subtle bg-surface px-2.5 py-2">
                <div class="flex items-center justify-between text-xs">
                  <span class="font-medium text-primary">{gap.skill}</span>
                  <span class="font-mono tabular-nums text-[11px] text-text-muted">
                    {gap.count} ({gap.percent}%)
                  </span>
                </div>
                <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    class="h-full rounded-full bg-sky-400/80"
                    style="width: {Math.max(4, gap.percent)}%"
                  ></div>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>

  <!-- Accordion 3: Market Blockers -->
  <div class="analytics-accordion overflow-hidden rounded-card border border-border-subtle bg-canvas/50">
    <button
      type="button"
      aria-expanded={blockersOpen}
      onclick={() => (blockersOpen = !blockersOpen)}
      class="analytics-accordion__trigger flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-primary transition-colors hover:bg-surface-hover cursor-pointer"
    >
      <span class="inline-flex items-center gap-2">
        <AlertTriangle class="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
        <span>Головні блокери ринку</span>
        <span class="rounded bg-muted px-1.5 py-0.5 font-mono tabular-nums text-[10px] text-text-muted">
          {insights.blockers.length}
        </span>
      </span>
      <ChevronDown
        class="h-4 w-4 text-text-muted transition-transform duration-150 {blockersOpen ? 'rotate-180' : ''}"
        aria-hidden="true"
      />
    </button>

    {#if blockersOpen}
      <div class="border-t border-border-subtle p-3">
        {#if !analytics.marketPulse.hasProfile}
          <p class="text-xs text-text-muted">
            Налаштуй <strong>«Мій профіль»</strong> у хедері, щоб бачити блокери (англійська, офіс, стоп-слова).
          </p>
        {:else if insights.blockers.length === 0}
          <p class="text-xs text-emerald-400">Блокерів у поточному зрізі не виявлено.</p>
        {:else}
          <div class="space-y-2">
            {#each insights.blockers as blocker (blocker.label)}
              <div class="space-y-0.5">
                <div class="flex items-center justify-between text-xs">
                  <span class="text-amber-300">{blocker.label}</span>
                  <span class="font-mono tabular-nums text-[11px] text-text-muted">
                    {blocker.count} ({blocker.percent}%)
                  </span>
                </div>
                <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    class="h-full rounded-full bg-amber-400/80"
                    style="width: {Math.max(4, blocker.percent)}%"
                  ></div>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>
</div>
