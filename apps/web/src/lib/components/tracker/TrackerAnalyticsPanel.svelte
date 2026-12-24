<script lang="ts">
  import {
    SOURCE_CONFIGS,
    type TrackerAnalytics
  } from '@jobfeed/shared';
  import {
    Activity,
    AlertCircle,
    ChevronDown,
    ChevronUp,
    Flame,
    Radar,
    TrendingUp
  } from 'lucide-svelte';
  import Card from '$lib/components/ui/card/Card.svelte';

  interface Props {
    analytics: TrackerAnalytics;
    onlyStale: boolean;
    onToggleStale: () => void;
  }

  let { analytics, onlyStale, onToggleStale }: Props = $props();

  let pulseOpen = $state(true);

  const weeklyPercent = $derived(
    Math.min(100, Math.round((analytics.weeklyApplied / Math.max(1, analytics.weeklyGoal)) * 100))
  );

  const funnelSteps = $derived([
    { key: 'saved', label: 'Збережено', value: analytics.counts.saved, color: 'bg-sky-400' },
    { key: 'applied', label: 'Відгуки', value: analytics.counts.applied, color: 'bg-blue-500' },
    { key: 'interview', label: 'Інтервʼю', value: analytics.counts.interview, color: 'bg-amber-400' },
    { key: 'offer', label: 'Офери', value: analytics.counts.offer, color: 'bg-emerald-400' }
  ]);

  const maxFunnel = $derived(Math.max(1, ...funnelSteps.map((s) => s.value)));
</script>

<section class="tracker-analytics space-y-3" aria-label="Персональна аналітика пошуку">
  <div class="tracker-analytics__kpis grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <Card padding="sm" class="tracker-analytics__card space-y-2">
      <div class="flex items-center justify-between text-xs">
        <span class="font-medium text-secondary">Воронка відгуків</span>
        <span class="font-mono tabular-nums text-[11px] text-text-muted">
          усього {analytics.totalInTracker}
        </span>
      </div>
      <div class="tracker-analytics__funnel grid grid-cols-4 gap-1.5 pt-0.5">
        {#each funnelSteps as step}
          <div class="space-y-1">
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                class="h-full rounded-full {step.color}"
                style="width: {Math.round((step.value / maxFunnel) * 100)}%"
              ></div>
            </div>
            <div class="font-mono tabular-nums text-sm font-semibold text-primary">
              {step.value}
            </div>
            <div class="truncate text-[10px] text-text-muted">{step.label}</div>
          </div>
        {/each}
      </div>
    </Card>

    <Card padding="sm" class="tracker-analytics__card flex flex-col justify-between gap-2">
      <div class="flex items-center justify-between text-xs">
        <span class="inline-flex items-center gap-1.5 font-medium text-secondary">
          <TrendingUp class="h-3.5 w-3.5 text-accent" />
          Конверсія
        </span>
        <span class="font-mono tabular-nums text-[11px] text-text-muted">
          з {analytics.totalSubmitted} відгуків
        </span>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div class="rounded-control border border-border-subtle bg-canvas px-2.5 py-1.5">
          <div class="text-[10px] text-text-muted">Відповіді</div>
          <div class="font-mono tabular-nums text-lg font-semibold text-primary">
            {analytics.responseRate}%
          </div>
        </div>
        <div class="rounded-control border border-border-subtle bg-canvas px-2.5 py-1.5">
          <div class="text-[10px] text-text-muted">Інтервʼю</div>
          <div class="font-mono tabular-nums text-lg font-semibold text-emerald-400">
            {analytics.interviewRate}%
          </div>
        </div>
      </div>
    </Card>

    <Card padding="sm" class="tracker-analytics__card flex flex-col justify-between gap-2">
      <div class="flex items-center justify-between text-xs">
        <span class="inline-flex items-center gap-1.5 font-medium text-secondary">
          <Flame class="h-3.5 w-3.5 text-amber-400" />
          Темп за 7 днів
        </span>
        <span class="font-mono tabular-nums text-[11px] text-text-muted">
          ціль {analytics.weeklyGoal}/тиж
        </span>
      </div>
      <div class="space-y-1.5">
        <div class="flex items-baseline justify-between">
          <span class="font-mono tabular-nums text-2xl font-semibold text-primary">
            {analytics.weeklyApplied}
          </span>
          <span class="font-mono tabular-nums text-xs text-secondary">{weeklyPercent}%</span>
        </div>
        <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            class="h-full rounded-full bg-accent transition-all"
            style="width: {weeklyPercent}%"
          ></div>
        </div>
      </div>
    </Card>

    <Card padding="sm" class="tracker-analytics__card flex flex-col justify-between gap-2">
      <div class="flex items-center justify-between text-xs">
        <span class="inline-flex items-center gap-1.5 font-medium text-secondary">
          <AlertCircle class="h-3.5 w-3.5 {analytics.staleCount > 0 ? 'text-amber-400' : 'text-emerald-400'}" />
          Follow-up (&gt;5 дн.)
        </span>
        <span class="font-mono tabular-nums text-[11px] text-text-muted">
          {analytics.staleCount > 0 ? 'час пінгнути' : 'усе свіже'}
        </span>
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="font-mono tabular-nums text-2xl font-semibold {analytics.staleCount > 0 ? 'text-amber-400' : 'text-primary'}">
          {analytics.staleCount}
        </span>
        <button
          type="button"
          disabled={analytics.staleCount === 0 && !onlyStale}
          onclick={onToggleStale}
          class="tracker-analytics__stale-btn {onlyStale ? 'border-amber-400 bg-amber-500/20 text-amber-300' : 'border-border-subtle bg-canvas text-secondary hover:border-border-strong hover:text-primary'} rounded-control border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {onlyStale ? 'Показати всі' : 'Фільтрувати'}
        </button>
      </div>
    </Card>
  </div>

  {#if analytics.bySource.length > 0}
    <div class="tracker-analytics__sources flex flex-wrap items-center gap-2 px-0.5 text-xs">
      <span class="text-text-muted">По джерелах:</span>
      {#each analytics.bySource as item}
        <span class="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-2 py-0.5 font-mono tabular-nums text-[11px] text-secondary">
          <span
            class="h-2 w-2 rounded-full"
            style="background-color: {SOURCE_CONFIGS[item.source].colorVar}"
          ></span>
          <span class="font-sans text-primary">{SOURCE_CONFIGS[item.source].name}</span>
          <span>{item.applied} відг.</span>
          <span class="text-emerald-400">· {item.interviews} інт.</span>
        </span>
      {/each}
    </div>
  {/if}

  <Card padding="none" class="tracker-analytics__pulse overflow-hidden">
    <button
      type="button"
      aria-expanded={pulseOpen}
      onclick={() => (pulseOpen = !pulseOpen)}
      class="tracker-analytics__pulse-toggle flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-surface-hover cursor-pointer"
    >
      <span class="inline-flex items-center gap-2 text-xs font-semibold text-primary">
        <Radar class="h-4 w-4 text-accent" />
        <span>
          Ринковий пульс {analytics.marketPulse.hasProfile ? 'під твій профіль' : '(весь пул вакансій)'}
        </span>
        <span class="font-mono tabular-nums font-normal text-text-muted">
          ({analytics.marketPulse.matchedPool}/{analytics.marketPulse.totalPool} вакансій)
        </span>
      </span>
      {#if pulseOpen}
        <ChevronUp class="h-4 w-4 text-secondary" />
      {:else}
        <ChevronDown class="h-4 w-4 text-secondary" />
      {/if}
    </button>

    {#if pulseOpen}
      <div class="tracker-analytics__pulse-body grid grid-cols-1 gap-4 border-t border-border-subtle p-4 lg:grid-cols-3">
        <div class="tracker-analytics__pulse-col space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="font-medium text-secondary">Зарплатна вилка (USD екв.)</span>
            <span class="font-mono tabular-nums text-[11px] text-text-muted">
              {analytics.marketPulse.salarySamples} з ЗП
            </span>
          </div>
          {#if analytics.marketPulse.medianSalaryUsd !== null}
            <div class="rounded-control border border-salary-border bg-salary-bg/40 p-3 space-y-1.5">
              <div class="text-[11px] text-salary-text/80">Медіана сегмента</div>
              <div class="font-mono tabular-nums text-2xl font-semibold text-salary-text">
                ${analytics.marketPulse.medianSalaryUsd.toLocaleString('uk-UA')}
              </div>
              <div class="flex justify-between font-mono tabular-nums text-[11px] text-secondary">
                <span>мін: ${analytics.marketPulse.minSalaryUsd?.toLocaleString('uk-UA')}</span>
                <span>макс: ${analytics.marketPulse.maxSalaryUsd?.toLocaleString('uk-UA')}</span>
              </div>
            </div>
          {:else}
            <p class="rounded-control border border-dashed border-border-subtle p-3 text-xs text-text-muted">
              Недостатньо вакансій із відкритою зарплатою в поточному сегменті.
            </p>
          {/if}
        </div>

        <div class="tracker-analytics__pulse-col space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="inline-flex items-center gap-1.5 font-medium text-secondary">
              <Activity class="h-3.5 w-3.5 text-accent" />
              {analytics.marketPulse.hasProfile ? 'Skill Gap (часті поруч із твоїм стеком)' : 'Топ технологій у базі'}
            </span>
          </div>
          {#if analytics.marketPulse.skillGaps.length === 0}
            <p class="text-xs text-text-muted">Даних поки замало.</p>
          {:else}
            <div class="space-y-1.5">
              {#each analytics.marketPulse.skillGaps as gap}
                <div class="space-y-0.5">
                  <div class="flex justify-between text-[11px]">
                    <span class="font-medium text-primary">{gap.skill}</span>
                    <span class="font-mono tabular-nums text-text-muted">
                      {gap.count} ({gap.percent}%)
                    </span>
                  </div>
                  <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      class="h-full rounded-full bg-accent/80"
                      style="width: {Math.max(4, gap.percent)}%"
                    ></div>
                  </div>
                </div>
              {/each}
            </div>
          {/if}
        </div>

        <div class="tracker-analytics__pulse-col space-y-2">
          <span class="block text-xs font-medium text-secondary">Головні блокери ринку</span>
          {#if !analytics.marketPulse.hasProfile}
            <p class="rounded-control border border-dashed border-border-subtle p-3 text-xs text-text-muted">
              Налаштуй <strong>«Мій профіль»</strong> у хедері, щоб бачити, які вимоги (англійська, офіс, інший стек) найчастіше відсіюють вакансії.
            </p>
          {:else if analytics.marketPulse.blockers.length === 0}
            <p class="text-xs text-emerald-400">Блокерів у поточній базі не виявлено.</p>
          {:else}
            <div class="space-y-1.5">
              {#each analytics.marketPulse.blockers as blocker}
                <div class="space-y-0.5">
                  <div class="flex justify-between text-[11px]">
                    <span class="text-amber-300">{blocker.label}</span>
                    <span class="font-mono tabular-nums text-text-muted">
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
      </div>
    {/if}
  </Card>
</section>
