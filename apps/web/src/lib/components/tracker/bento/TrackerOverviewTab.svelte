<script lang="ts">
  import {
    getSourceConfig,
    type JobRecord,
    type SkipNudge,
    type TrackerBentoInsights
  } from '@jobfeed/shared';
  import { AlertTriangle, ArrowRight, Ban, EyeOff, FilterX, Flame } from 'lucide-svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import ActivityBarChart from './ActivityBarChart.svelte';
  import SkipReasonsDonut from './SkipReasonsDonut.svelte';

  interface Props {
    insights: TrackerBentoInsights;
    ghostJobs?: JobRecord[];
    staleCount: number;
    nudgeBusy?: boolean;
    onOpenTab: (tab: 'funnel' | 'sources' | 'board') => void;
    onOpenStaleBoard: () => void;
    onQuickGhostClose?: (job: JobRecord) => void;
    onAcceptNudge: (nudge: SkipNudge) => void;
  }

  let {
    insights,
    ghostJobs = [],
    staleCount,
    nudgeBusy = false,
    onOpenTab,
    onOpenStaleBoard,
    onQuickGhostClose,
    onAcceptNudge
  }: Props = $props();

  const maxFunnel = $derived(Math.max(1, insights.funnel[0]?.count ?? 1));

  const sourceRows = $derived(
    insights.sourceQuality.slice(0, 4).map((item) => ({
      ...item,
      name: getSourceConfig(item.source).name
    }))
  );
</script>

<div class="tracker-overview flex flex-col gap-3 lg:grid lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
  <!-- Row 1: Activity Chart (7 cols) + Compact Horizontal Funnel (5 cols) -->
  <div class="grid grid-cols-1 gap-3 lg:min-h-0 lg:grid-cols-12">
    <div class="rounded-card border border-border-subtle bg-surface p-3.5 lg:col-span-7 lg:min-h-0">
      <ActivityBarChart points={insights.dailyActivity} />
    </div>

    <div class="flex flex-col justify-between gap-2 rounded-card border border-border-subtle bg-surface p-3.5 lg:col-span-5 lg:min-h-0">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-semibold text-primary">Воронка пошуку</h3>
        <button
          type="button"
          onclick={() => onOpenTab('funnel')}
          class="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline cursor-pointer"
        >
          <span>Детально</span>
          <ArrowRight class="h-3 w-3" />
        </button>
      </div>

      <div class="space-y-1.5">
        {#each insights.funnel as stage (stage.id)}
          <div class="space-y-0.5">
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-secondary">{stage.label}</span>
              <span class="font-mono tabular-nums text-primary">
                {stage.count}
                {#if stage.conversionFromPrev !== null}
                  <span class="ml-1 text-[10px] text-text-muted">({stage.conversionFromPrev}%)</span>
                {/if}
              </span>
            </div>
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                class="h-full rounded-full transition-all duration-300 {stage.id === 'offer' ? 'bg-emerald-400' : stage.id === 'interview' ? 'bg-amber-400' : stage.id === 'applied' ? 'bg-accent' : stage.id === 'saved' ? 'bg-sky-400' : 'bg-zinc-500'}"
                style="width: {Math.max(stage.count > 0 ? 4 : 0, Math.round((stage.count / maxFunnel) * 100))}%"
              ></div>
            </div>
          </div>
        {/each}
      </div>
    </div>
  </div>

  <!-- Row 2: Skip Reasons Donut (4 cols) + Sources Signal vs Noise (4 cols) + Attention & Nudges (4 cols) -->
  <div class="grid grid-cols-1 gap-3 lg:min-h-0 lg:grid-cols-12">
    <div class="rounded-card border border-border-subtle bg-surface p-3.5 lg:col-span-4 lg:min-h-0">
      <SkipReasonsDonut
        preApplyReasons={insights.preApplyReasons}
        totalPreApply={insights.totalPreApplySkipped}
        postApplyReasons={insights.postApplyReasons}
        totalPostApply={insights.totalPostApplyClosed}
      />
    </div>

    <div class="flex flex-col justify-between gap-2 rounded-card border border-border-subtle bg-surface p-3.5 lg:col-span-4 lg:min-h-0">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-semibold text-primary">Сигнал vs Шум (Джерела)</h3>
        <button
          type="button"
          onclick={() => onOpenTab('sources')}
          class="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline cursor-pointer"
        >
          <span>Усі</span>
          <ArrowRight class="h-3 w-3" />
        </button>
      </div>

      {#if sourceRows.length === 0}
        <p class="my-auto text-center text-xs text-text-muted">Немає даних за період</p>
      {:else}
        <div class="space-y-2">
          {#each sourceRows as row (row.source)}
            <div class="space-y-1">
              <div class="flex items-center justify-between text-[11px]">
                <span class="inline-flex items-center gap-1.5 font-medium text-primary">
                  <SourceLogo source={row.source} size="xs" />
                  <span>{row.name}</span>
                </span>
                <span class="font-mono tabular-nums text-[10.5px]">
                  <span class="text-emerald-400">{row.signalRate}%</span>
                  <span class="text-text-muted"> / </span>
                  <span class="text-rose-400">{row.noiseRate}%</span>
                </span>
              </div>
              <div class="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div class="h-full bg-emerald-400/85" style="width: {row.signalRate}%"></div>
                <div class="h-full bg-rose-400/75" style="width: {row.noiseRate}%"></div>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <div class="flex flex-col gap-2 rounded-card border border-border-subtle bg-surface p-3.5 lg:col-span-4 lg:min-h-0">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-semibold text-primary">Потребують уваги</h3>
        <span class="font-mono tabular-nums text-[10.5px] text-text-muted">
          {ghostJobs.length + (staleCount > 0 ? 1 : 0) + insights.nudges.length} сигналів
        </span>
      </div>

      <div class="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {#each ghostJobs.slice(0, 2) as ghostJob (ghostJob.id)}
          <div class="flex items-center justify-between gap-2 rounded-control border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px]">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 text-primary">
                <Flame class="h-3 w-3 shrink-0 text-rose-400" />
                <span class="truncate font-medium">{ghostJob.company}</span>
              </div>
              <p class="mt-0.5 truncate text-[10px] text-rose-300/90">
                Тиша &ge;10 дн. · {ghostJob.title}
              </p>
            </div>
            {#if onQuickGhostClose}
              <button
                type="button"
                onclick={() => onQuickGhostClose(ghostJob)}
                class="inline-flex h-6 shrink-0 items-center gap-1 rounded-control border border-rose-400/50 bg-rose-500/20 px-2 text-[10px] font-medium text-rose-200 transition-colors hover:bg-rose-500/30 cursor-pointer"
              >
                <Ban class="h-2.5 w-2.5" />
                <span>Ігнор</span>
              </button>
            {/if}
          </div>
        {/each}

        {#if staleCount > 0}
          <button
            type="button"
            onclick={onOpenStaleBoard}
            class="flex w-full items-center justify-between gap-2 rounded-control border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 text-left text-xs transition-colors hover:bg-amber-500/15 cursor-pointer"
          >
            <span class="flex items-center gap-2 text-primary">
              <AlertTriangle class="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                <strong class="font-mono tabular-nums">{staleCount}</strong> відгуків без відповіді &gt;5 дн.
              </span>
            </span>
            <ArrowRight class="h-3.5 w-3.5 shrink-0 text-amber-400" />
          </button>
        {/if}

        {#each insights.nudges as nudge (`${nudge.kind}:${nudge.value}`)}
          <div class="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-canvas/70 px-2.5 py-2 text-[11px]">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 text-primary">
                <FilterX class="h-3 w-3 shrink-0 text-rose-400" />
                <span class="truncate font-medium">{nudge.value}</span>
                <span class="font-mono tabular-nums text-[10px] text-text-muted">
                  ×{nudge.count}
                </span>
              </div>
              <p class="mt-0.5 truncate text-[10px] text-text-muted">{nudge.reasonLabel}</p>
            </div>
            <button
              type="button"
              disabled={nudgeBusy}
              onclick={() => onAcceptNudge(nudge)}
              title="Приховати всі вакансії з «{nudge.value}» зі стрічки"
              class="inline-flex h-6 shrink-0 items-center gap-1 rounded-control border border-accent/40 bg-accent/12 px-2 text-[10.5px] font-medium text-accent transition-colors hover:bg-accent/20 disabled:opacity-50 cursor-pointer"
            >
              <EyeOff class="h-3 w-3" />
              <span>Не показувати</span>
            </button>
          </div>
        {/each}

        {#if ghostJobs.length === 0 && staleCount === 0 && insights.nudges.length === 0}
          <div class="flex h-full min-h-[72px] flex-col items-center justify-center rounded-control border border-dashed border-border-subtle/70 p-3 text-center">
            <p class="text-xs text-secondary">Усе під контролем</p>
            <p class="mt-0.5 text-[11px] text-text-muted">
              Немає прострочених відгуків або повторюваного шуму
            </p>
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>
