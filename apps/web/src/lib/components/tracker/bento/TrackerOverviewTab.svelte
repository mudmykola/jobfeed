<script lang="ts">
  import type {
    JobRecord,
    SkipNudge,
    TrackerBentoInsights
  } from '@jobfeed/shared';
  import { AlertTriangle, ArrowRight, Ban, Bookmark, EyeOff, FilterX, Flame, Trash2 } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import ActivityBarChart from './ActivityBarChart.svelte';
  import FunnelCascadeChart from './FunnelCascadeChart.svelte';
  import SkipReasonsDonut from './SkipReasonsDonut.svelte';
  import SourcesSignalChart from './SourcesSignalChart.svelte';

  interface Props {
    insights: TrackerBentoInsights;
    ghostJobs?: JobRecord[];
    expiringSavedJobs?: JobRecord[];
    staleCount: number;
    nudgeBusy?: boolean;
    cleaningExpired?: boolean;
    onOpenTab: (tab: 'funnel' | 'sources' | 'board') => void;
    onOpenStaleBoard: () => void;
    onQuickGhostClose?: (job: JobRecord) => void;
    onCleanupExpiredSaved?: (jobIds: number[]) => void;
    onAcceptNudge: (nudge: SkipNudge) => void;
  }

  let {
    insights,
    ghostJobs = [],
    expiringSavedJobs = [],
    staleCount,
    nudgeBusy = false,
    cleaningExpired = false,
    onOpenTab,
    onOpenStaleBoard,
    onQuickGhostClose,
    onCleanupExpiredSaved,
    onAcceptNudge
  }: Props = $props();

  const i18n = useI18n();

  const shortlistAlertCount = $derived(
    expiringSavedJobs.length > 0 || insights.shortlist.agingWarningCount > 0 ? 1 : 0
  );
</script>

<div class="tracker-overview flex flex-col gap-3 lg:grid lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
  <!-- Row 1: Activity Chart (7 cols) + Compact Horizontal Funnel Chart (5 cols) -->
  <div class="grid grid-cols-1 gap-3 lg:min-h-0 lg:grid-cols-12">
    <div class="rounded-card border border-border-subtle bg-surface p-3.5 lg:col-span-7 lg:min-h-0">
      <ActivityBarChart points={insights.dailyActivity} />
    </div>

    <div class="flex flex-col justify-between gap-2 rounded-card border border-border-subtle bg-surface p-3.5 lg:col-span-5 lg:min-h-0">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-semibold text-primary">{i18n.m.tracker.overview.funnelTitle}</h3>
        <button
          type="button"
          onclick={() => onOpenTab('funnel')}
          class="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline cursor-pointer"
        >
          <span>{i18n.m.tracker.overview.detailsBtn}</span>
          <ArrowRight class="h-3 w-3" />
        </button>
      </div>

      <FunnelCascadeChart stages={insights.funnel} compact />
    </div>
  </div>

  <!-- Row 2: Skip Reasons Donut (4 cols) + Sources Signal vs Noise Chart (4 cols) + Attention & Nudges (4 cols) -->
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
        <div class="flex items-center gap-2">
          <h3 class="text-xs font-semibold text-primary">{i18n.m.tracker.overview.signalNoiseTitle}</h3>
          <span class="hidden items-center gap-2 text-[10px] text-text-muted xl:inline-flex">
            <span class="inline-flex items-center gap-1">
              <span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
              {i18n.m.tracker.overview.signalLabel}
            </span>
            <span class="inline-flex items-center gap-1">
              <span class="h-1.5 w-1.5 rounded-full bg-rose-400"></span>
              {i18n.m.tracker.overview.noiseLabel}
            </span>
          </span>
        </div>
        <button
          type="button"
          onclick={() => onOpenTab('sources')}
          class="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline cursor-pointer"
        >
          <span>{i18n.m.tracker.overview.allBtn}</span>
          <ArrowRight class="h-3 w-3" />
        </button>
      </div>

      <SourcesSignalChart sources={insights.sourceQuality} />
    </div>

    <div class="flex flex-col gap-2 rounded-card border border-border-subtle bg-surface p-3.5 lg:col-span-4 lg:min-h-0">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-semibold text-primary">{i18n.m.tracker.overview.attentionTitle}</h3>
        <span class="font-mono tabular-nums text-[10.5px] text-text-muted">
          {i18n.fmt(i18n.m.tracker.overview.signalsCount, {
            count: ghostJobs.length + (staleCount > 0 ? 1 : 0) + shortlistAlertCount + insights.nudges.length
          })}
        </span>
      </div>

      <div class="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {#each ghostJobs.slice(0, 2) as ghostJob (ghostJob.id)}
          <div class="flex items-center justify-between gap-2 rounded-control border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px]">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 text-primary">
                <Flame class="h-3 w-3 shrink-0 text-rose-600 dark:text-rose-400" />
                <span class="truncate font-medium">{ghostJob.company}</span>
              </div>
              <p class="mt-0.5 truncate text-[10px] text-rose-700 dark:text-rose-300/90">
                {i18n.fmt(i18n.m.tracker.overview.silence10d, { title: ghostJob.title })}
              </p>
            </div>
            {#if onQuickGhostClose}
              <button
                type="button"
                onclick={() => onQuickGhostClose(ghostJob)}
                class="inline-flex h-6 shrink-0 items-center gap-1 rounded-control border border-rose-500/45 bg-rose-500/15 px-2 text-[10px] font-medium text-rose-800 dark:border-rose-400/50 dark:bg-rose-500/20 dark:text-rose-200 transition-colors hover:bg-rose-500/30 cursor-pointer"
              >
                <Ban class="h-2.5 w-2.5" />
                <span>{i18n.m.tracker.overview.ghostBtn}</span>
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
              <AlertTriangle class="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                <strong class="font-mono tabular-nums">{staleCount}</strong>
                {i18n.m.tracker.overview.staleNoReply}
              </span>
            </span>
            <ArrowRight class="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          </button>
        {/if}

        {#if expiringSavedJobs.length > 0}
          <div class="flex items-center justify-between gap-2 rounded-control border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px]">
            <button
              type="button"
              onclick={() => onOpenTab('board')}
              class="min-w-0 flex-1 text-left cursor-pointer"
            >
              <div class="flex items-center gap-1.5 text-primary">
                <Bookmark class="h-3 w-3 shrink-0 text-rose-600 dark:text-rose-400" />
                <span class="truncate font-medium">
                  <strong class="font-mono tabular-nums">{expiringSavedJobs.length}</strong>
                  {i18n.m.tracker.overview.expiringShortlist}
                </span>
              </div>
              <p class="mt-0.5 truncate text-[10px] text-rose-700 dark:text-rose-300/90">
                {i18n.m.tracker.overview.expiringHint}
              </p>
            </button>
            {#if onCleanupExpiredSaved}
              <button
                type="button"
                disabled={cleaningExpired}
                onclick={() => onCleanupExpiredSaved(expiringSavedJobs.map((j) => j.id))}
                class="inline-flex h-6 shrink-0 items-center gap-1 rounded-control border border-rose-500/45 bg-rose-500/15 px-2 text-[10px] font-medium text-rose-800 dark:border-rose-400/50 dark:bg-rose-500/20 dark:text-rose-100 transition-colors hover:bg-rose-500/30 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 class="h-2.5 w-2.5" />
                <span>{i18n.m.tracker.overview.cleanBtn}</span>
              </button>
            {/if}
          </div>
        {:else if insights.shortlist.agingWarningCount > 0}
          <button
            type="button"
            onclick={() => onOpenTab('board')}
            class="flex w-full items-center justify-between gap-2 rounded-control border border-sky-500/35 bg-sky-500/10 px-2.5 py-2 text-left text-xs transition-colors hover:bg-sky-500/15 cursor-pointer"
          >
            <span class="flex items-center gap-2 text-primary">
              <Bookmark class="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>
                <strong class="font-mono tabular-nums">{insights.shortlist.agingWarningCount}</strong>
                {i18n.m.tracker.overview.agingShortlist}
              </span>
            </span>
            <ArrowRight class="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
          </button>
        {/if}

        {#each insights.nudges as nudge (`${nudge.kind}:${nudge.value}`)}
          <div class="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-canvas/70 px-2.5 py-2 text-[11px]">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 text-primary">
                <FilterX class="h-3 w-3 shrink-0 text-rose-600 dark:text-rose-400" />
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
              title={i18n.fmt(i18n.m.tracker.overview.hideFromFeedTitle, { value: nudge.value })}
              class="inline-flex h-6 shrink-0 items-center gap-1 rounded-control border border-accent/40 bg-accent/12 px-2 text-[10.5px] font-medium text-accent transition-colors hover:bg-accent/20 disabled:opacity-50 cursor-pointer"
            >
              <EyeOff class="h-3 w-3" />
              <span>{i18n.m.tracker.overview.hideBtn}</span>
            </button>
          </div>
        {/each}

        {#if ghostJobs.length === 0 && staleCount === 0 && shortlistAlertCount === 0 && insights.nudges.length === 0}
          <div class="flex h-full min-h-[72px] flex-col items-center justify-center rounded-control border border-dashed border-border-subtle/70 p-3 text-center">
            <p class="text-xs text-secondary">{i18n.m.tracker.overview.allClearTitle}</p>
            <p class="mt-0.5 text-[11px] text-text-muted">
              {i18n.m.tracker.overview.allClearDesc}
            </p>
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>
