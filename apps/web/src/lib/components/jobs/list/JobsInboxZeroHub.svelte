<script lang="ts">
  import {
    computeAppliedElapsed,
    type JobRecord,
    type ShieldFilterSummary,
    type SkipNudge
  } from '@jobfeed/shared';
  import {
    ArrowRight,
    Clock,
    Eye,
    EyeOff,
    FilterX,
    LayoutDashboard,
    RefreshCw,
    RotateCcw,
    ShieldAlert,
    SlidersHorizontal,
    X
  } from 'lucide-svelte';
  import BrandLoader from '$lib/components/ui/loader/BrandLoader.svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import { useI18n } from '$lib/i18n';
  import { useLiveClock } from '$lib/stores/liveClock.svelte';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';

  interface Props {
    activeSourcesCount: number;
    sourcesCount: number;
    lastRunAt: Date | null;
    hasActiveFilters: boolean;
    shieldSummary?: ShieldFilterSummary;
    showShielded?: boolean;
    processedJobs?: JobRecord[];
    skipNudge?: SkipNudge | null;
    nudgeBusy?: boolean;
    onAcceptSkipNudge?: (nudge: SkipNudge) => void;
    onDismissSkipNudge?: (nudge: SkipNudge) => void;
    onToggleShowShielded?: () => void;
    onResetFilters?: () => void;
    onOpenSkipped?: () => void;
    onSelectJob?: (job: JobRecord) => void;
  }

  let {
    activeSourcesCount,
    sourcesCount,
    lastRunAt,
    hasActiveFilters,
    shieldSummary,
    showShielded = false,
    processedJobs = [],
    skipNudge = null,
    nudgeBusy = false,
    onAcceptSkipNudge,
    onDismissSkipNudge,
    onToggleShowShielded,
    onResetFilters,
    onOpenSkipped,
    onSelectJob
  }: Props = $props();

  const i18n = useI18n();
  const clock = useLiveClock();

  const cronCountdown = $derived.by(() => {
    const nowDate = new Date(clock.nowMs);
    const minutesPast = nowDate.getMinutes();
    const minutesLeft = Math.max(1, 60 - minutesPast);
    const progressPct = Math.min(100, Math.max(4, Math.round((minutesPast / 60) * 100)));
    return { minutesLeft, progressPct };
  });

  const lastRunRelative = $derived(
    lastRunAt ? formatRelativeDate(lastRunAt, i18n.locale) : null
  );

  const followupJobs = $derived.by(() => {
    const list: Array<{ job: JobRecord; label: string; isGhost: boolean }> = [];
    for (const job of processedJobs) {
      if (job.status !== 'applied') continue;
      const elapsed = computeAppliedElapsed(job, clock.nowMs);
      if (!elapsed || (elapsed.tier !== 'followup' && elapsed.tier !== 'ghosting')) continue;
      list.push({
        job,
        label: elapsed.label,
        isGhost: elapsed.tier === 'ghosting'
      });
    }
    return list.slice(0, 3);
  });

  const hasShieldHidden = $derived(
    Boolean(shieldSummary && shieldSummary.totalHidden > 0 && !showShielded && onToggleShowShielded)
  );

  function triggerHeaderSync() {
    window.dispatchEvent(new CustomEvent('jobfeed:trigger-sync'));
  }
</script>

<section
  class="jobs-inbox-hub space-y-2.5 pt-1"
  aria-label={i18n.m.feed.hub.sectionAria}
>
  <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
    <!-- Left Bento: Radar & Next Refresh -->
    <div class="jobs-inbox-hub__radar flex flex-col justify-between gap-3 rounded-card border border-border-subtle bg-surface/85 p-3.5">
      <div class="space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <BrandLoader variant="radar" size="sm" label={i18n.m.feed.hub.nextRefreshTitle} />
            <span class="text-xs font-semibold text-primary">
              {i18n.m.feed.hub.nextRefreshTitle}
            </span>
          </div>
          <span class="rounded-md border border-border-subtle bg-canvas/70 px-1.5 py-0.5 font-mono tabular-nums text-[10.5px] text-secondary">
            {i18n.fmt(i18n.m.feed.hub.sourcesActive, {
              active: activeSourcesCount,
              total: sourcesCount
            })}
          </span>
        </div>

        <div class="space-y-1.5">
          <div class="flex items-baseline justify-between gap-2">
            <span class="font-mono tabular-nums text-lg font-semibold tracking-tight text-primary">
              {i18n.fmt(i18n.m.feed.hub.nextInMinutes, { minutes: cronCountdown.minutesLeft })}
            </span>
            {#if lastRunRelative}
              <span class="truncate text-[11px] text-text-muted">
                {i18n.fmt(i18n.m.feed.hub.lastChecked, { time: lastRunRelative })}
              </span>
            {/if}
          </div>

          <div
            class="h-1.5 w-full overflow-hidden rounded-full bg-canvas/90 ring-1 ring-border-subtle/70"
            aria-hidden="true"
          >
            <div
              class="h-full rounded-full bg-accent/75 transition-[width] duration-500 ease-out"
              style:width={`${cronCountdown.progressPct}%`}
            ></div>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between gap-2 pt-0.5">
        <span class="text-[11px] text-text-muted">
          {i18n.m.feed.hub.autoRefreshHint}
        </span>
        <button
          type="button"
          onclick={triggerHeaderSync}
          class="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-control border border-accent/45 bg-accent/12 px-2.5 text-[11px] font-medium text-accent transition-colors hover:border-accent/70 hover:bg-accent/20 cursor-pointer"
        >
          <RefreshCw class="h-3 w-3" />
          <span>{i18n.m.feed.hub.refreshNowBtn}</span>
        </button>
      </div>
    </div>

    <!-- Right Bento: Smart Next Actions -->
    <div class="jobs-inbox-hub__actions flex flex-col justify-between gap-2 rounded-card border border-border-subtle bg-surface/85 p-3.5">
      <div class="text-xs font-semibold text-primary">
        {i18n.m.feed.hub.actionsTitle}
      </div>

      <div class="space-y-1">
        {#if hasShieldHidden && shieldSummary && onToggleShowShielded}
          <button
            type="button"
            onclick={onToggleShowShielded}
            class="flex w-full items-center justify-between gap-2 rounded-control border border-transparent px-2 py-1.5 text-left text-xs text-secondary transition-colors hover:border-border-subtle hover:bg-surface-hover hover:text-primary cursor-pointer"
          >
            <span class="flex min-w-0 items-center gap-2">
              <ShieldAlert class="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span class="truncate">
                {i18n.fmt(i18n.m.feed.hub.showShieldedAction, { count: shieldSummary.totalHidden })}
              </span>
            </span>
            <ArrowRight class="h-3 w-3 shrink-0 text-text-muted" />
          </button>
        {/if}

        {#if hasActiveFilters && onResetFilters}
          <button
            type="button"
            onclick={onResetFilters}
            class="flex w-full items-center justify-between gap-2 rounded-control border border-transparent px-2 py-1.5 text-left text-xs text-secondary transition-colors hover:border-border-subtle hover:bg-surface-hover hover:text-primary cursor-pointer"
          >
            <span class="flex min-w-0 items-center gap-2">
              <RotateCcw class="h-3.5 w-3.5 shrink-0 text-accent" />
              <span class="truncate">{i18n.m.feed.hub.resetFiltersAction}</span>
            </span>
            <ArrowRight class="h-3 w-3 shrink-0 text-text-muted" />
          </button>
        {/if}

        <a
          href="/sources"
          class="flex w-full items-center justify-between gap-2 rounded-control border border-transparent px-2 py-1.5 text-left text-xs text-secondary transition-colors hover:border-border-subtle hover:bg-surface-hover hover:text-primary"
        >
          <span class="flex min-w-0 items-center gap-2">
            <SlidersHorizontal class="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
            <span class="truncate">{i18n.m.feed.hub.addQueriesAction}</span>
          </span>
          <ArrowRight class="h-3 w-3 shrink-0 text-text-muted" />
        </a>

        {#if onOpenSkipped}
          <button
            type="button"
            onclick={onOpenSkipped}
            class="flex w-full items-center justify-between gap-2 rounded-control border border-transparent px-2 py-1.5 text-left text-xs text-secondary transition-colors hover:border-border-subtle hover:bg-surface-hover hover:text-primary cursor-pointer"
          >
            <span class="flex min-w-0 items-center gap-2">
              <Eye class="h-3.5 w-3.5 shrink-0 text-text-muted" />
              <span class="truncate">{i18n.m.feed.hub.reviewSkippedAction}</span>
            </span>
            <ArrowRight class="h-3 w-3 shrink-0 text-text-muted" />
          </button>
        {/if}

        {#if !hasShieldHidden && !hasActiveFilters}
          <a
            href="/tracker"
            class="flex w-full items-center justify-between gap-2 rounded-control border border-transparent px-2 py-1.5 text-left text-xs text-secondary transition-colors hover:border-border-subtle hover:bg-surface-hover hover:text-primary"
          >
            <span class="flex min-w-0 items-center gap-2">
              <LayoutDashboard class="h-3.5 w-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
              <span class="truncate">{i18n.m.feed.hub.openDashboardAction}</span>
            </span>
            <ArrowRight class="h-3 w-3 shrink-0 text-text-muted" />
          </a>
        {/if}
      </div>
    </div>
  </div>

  <!-- Embedded Skip Nudge inside Hub (eliminates top banner stacking in Inbox Zero) -->
  {#if skipNudge && onAcceptSkipNudge && onDismissSkipNudge}
    <div
      class="jobs-inbox-hub__nudge flex flex-wrap items-center justify-between gap-2 rounded-card border border-amber-500/25 bg-amber-500/[0.05] px-3.5 py-2 text-xs"
      role="region"
      aria-label={i18n.m.skipNudge.regionAria}
    >
      <div class="flex min-w-0 items-center gap-2 text-secondary">
        <FilterX class="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <span class="truncate">
          {i18n.m.skipNudge.skippedPrefix}
          <strong class="font-mono tabular-nums text-primary">{skipNudge.count}</strong>
          {i18n.plural(skipNudge.count, i18n.m.common.plurals.jobsAcc)}
          {skipNudge.kind === 'tag' ? i18n.m.skipNudge.tagMiddle : i18n.m.skipNudge.companyMiddle}
          <code class="rounded bg-canvas/80 px-1.5 py-0.5 font-mono text-[11px] text-primary">
            {skipNudge.value}
          </code>
        </span>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          disabled={nudgeBusy}
          onclick={() => onAcceptSkipNudge(skipNudge)}
          title={i18n.m.skipNudge.acceptTitle}
          class="inline-flex h-7 items-center gap-1.5 rounded-control border border-amber-500/40 bg-amber-500/12 px-2.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 transition-colors hover:bg-amber-500/22 disabled:opacity-50 cursor-pointer"
        >
          <EyeOff class="h-3 w-3" />
          <span>{i18n.fmt(i18n.m.skipNudge.acceptBtn, { value: skipNudge.value })}</span>
        </button>

        <button
          type="button"
          onclick={() => onDismissSkipNudge(skipNudge)}
          title={i18n.m.skipNudge.dismissTitle}
          aria-label={i18n.m.skipNudge.dismissBtn}
          class="inline-flex h-7 w-7 items-center justify-center rounded-control border border-border-subtle bg-surface/80 text-text-muted transition-colors hover:border-border-strong hover:text-primary cursor-pointer"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  {/if}

  <!-- Optional Follow-up Strip when there are overdue applied roles (>= 5d silence) -->
  {#if followupJobs.length > 0}
    <div class="jobs-inbox-hub__followup rounded-card border border-amber-500/25 bg-amber-500/[0.04] p-3">
      <div class="mb-2 flex items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Clock class="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
          <span>{i18n.fmt(i18n.m.feed.hub.followupTitle, { count: followupJobs.length })}</span>
        </span>
        <a
          href="/tracker?tab=board"
          class="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 transition-colors hover:text-amber-800 dark:hover:text-amber-300"
        >
          <span>{i18n.m.feed.hub.followupAllLink}</span>
          <ArrowRight class="h-3 w-3" />
        </a>
      </div>

      <div class="space-y-1">
        {#each followupJobs as item (item.job.id)}
          <button
            type="button"
            onclick={() => onSelectJob?.(item.job)}
            class="flex w-full items-center justify-between gap-2 rounded-control border border-border-subtle/70 bg-surface/80 px-2.5 py-1.5 text-left transition-colors hover:border-border-strong hover:bg-surface-hover cursor-pointer"
          >
            <span class="flex min-w-0 items-center gap-2">
              <SourceLogo source={item.job.source} size="xs" />
              <span class="truncate text-xs font-medium text-primary">{item.job.title}</span>
              <span class="hidden truncate text-[11px] text-secondary sm:inline">
                · {item.job.company}
              </span>
            </span>
            <span
              class="shrink-0 rounded-md border px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-medium {item.isGhost
                ? 'border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-400'
                : 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-400'}"
            >
              {item.label}
            </span>
          </button>
        {/each}
      </div>
    </div>
  {/if}
</section>
