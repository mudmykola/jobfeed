<script lang="ts">
  import { getSourceConfig, type ScrapeRunStatus, type SourceSlug } from '@jobfeed/shared';
  import {
    AlertTriangle,
    ArrowUpRight,
    Check,
    CheckCircle2,
    ChevronDown,
    Clock,
    PauseCircle,
    RotateCw,
    Sparkles,
    X
  } from 'lucide-svelte';
  import BrandLoader from '$lib/components/ui/loader/BrandLoader.svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import { useI18n } from '$lib/i18n';
  import { formatShortTime } from '$lib/utils/format/formatDate';

  export interface SyncRunBadge {
    source: SourceSlug;
    status: ScrapeRunStatus;
    jobsFound: number;
    jobsCreated: number;
    durationMs?: number;
    tasksCompleted?: number;
    errorMessage?: string | null;
  }

  export interface SyncPlannedSource {
    source: SourceSlug;
    expectedTasks: number;
    delayedTasks: number;
    cooldownUntil: number | null;
  }

  export interface SyncPopoverState {
    phase: 'loading' | 'success' | 'partial' | 'error';
    title: string;
    detail: string;
    completedTasks: number;
    expectedTasks: number;
    totalFound: number;
    totalCreated: number;
    plannedSources: SyncPlannedSource[];
    runs: SyncRunBadge[];
    token: number;
  }

  interface Props {
    open: boolean;
    state: SyncPopoverState | null;
    onClose: () => void;
    onShowNew: () => void;
    onRetry: () => void;
    onAutoDismiss: () => void;
  }

  let { open, state: syncState, onClose, onShowNew, onRetry, onAutoDismiss }: Props = $props();
  const i18n = useI18n();

  let hovered = $state(false);
  let expandedErrorSource = $state<SourceSlug | null>(null);

  const AUTO_DISMISS_MS = 6500;

  interface MergedSourceRow {
    source: SourceSlug;
    name: string;
    expectedTasks: number;
    delayedTasks: number;
    cooldownUntil: number | null;
    run: SyncRunBadge | null;
    rowStatus: 'cooldown' | 'done' | 'error' | 'pacing' | 'pending';
  }

  const sourceRows = $derived.by<MergedSourceRow[]>(() => {
    if (!syncState) return [];
    const runMap = new Map<SourceSlug, SyncRunBadge>();
    for (const run of syncState.runs) {
      runMap.set(run.source, run);
    }

    const orderedSlugs: SourceSlug[] = [];
    const plannedMap = new Map<SourceSlug, SyncPlannedSource>();

    for (const planned of syncState.plannedSources) {
      if (!plannedMap.has(planned.source)) {
        plannedMap.set(planned.source, planned);
        orderedSlugs.push(planned.source);
      }
    }
    for (const run of syncState.runs) {
      if (!plannedMap.has(run.source)) {
        orderedSlugs.push(run.source);
      }
    }

    return orderedSlugs.map((slug) => {
      const planned = plannedMap.get(slug);
      const run = runMap.get(slug) ?? null;
      const expectedTasks = planned?.expectedTasks ?? run?.tasksCompleted ?? 1;
      const delayedTasks = planned?.delayedTasks ?? 0;
      const cooldownUntil = planned?.cooldownUntil ?? null;
      const completed = run?.tasksCompleted ?? (run ? 1 : 0);

      let rowStatus: MergedSourceRow['rowStatus'];
      if (cooldownUntil !== null) {
        rowStatus = 'cooldown';
      } else if (run?.status === 'error') {
        rowStatus = 'error';
      } else if (run && (syncState.phase !== 'loading' || completed >= expectedTasks)) {
        rowStatus = 'done';
      } else if (delayedTasks > 0 && (!run || completed < expectedTasks)) {
        rowStatus = 'pacing';
      } else {
        rowStatus = 'pending';
      }

      return {
        source: slug,
        name: getSourceConfig(slug).name,
        expectedTasks,
        delayedTasks,
        cooldownUntil,
        run,
        rowStatus
      };
    });
  });

  const progressPct = $derived.by(() => {
    if (!syncState) return 0;
    if (syncState.phase === 'success') return 100;
    if (syncState.expectedTasks <= 0) return 100;
    if (syncState.completedTasks <= 0) return 12;
    return Math.min(100, Math.round((syncState.completedTasks / syncState.expectedTasks) * 100));
  });

  const hasAnyError = $derived(
    syncState?.phase === 'error' || sourceRows.some((r) => r.rowStatus === 'error')
  );

  const shouldAutoDismiss = $derived(
    Boolean(
      open &&
        syncState &&
        (syncState.phase === 'success' || syncState.phase === 'partial') &&
        !hasAnyError
    )
  );

  const autoDismissPaused = $derived(hovered || expandedErrorSource !== null);

  function formatDuration(ms?: number): string {
    if (!ms || ms <= 0) return '';
    return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
  }

  function toggleErrorDetail(slug: SourceSlug) {
    expandedErrorSource = expandedErrorSource === slug ? null : slug;
  }

  $effect(() => {
    if (!syncState || syncState.phase === 'loading') {
      expandedErrorSource = null;
    }
  });
</script>

{#if open && syncState}
  <div
    role="dialog"
    tabindex="-1"
    aria-label={i18n.m.header.syncPopoverAria}
    onmouseenter={() => (hovered = true)}
    onmouseleave={() => (hovered = false)}
    class="sync-popover absolute right-0 top-[calc(100%+8px)] z-50 w-[356px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-card border bg-surface/96 shadow-2xl backdrop-blur-xl {syncState.phase === 'success'
      ? 'border-emerald-500/35'
      : syncState.phase === 'partial'
        ? 'border-amber-500/35'
        : syncState.phase === 'error'
          ? 'border-red-500/40'
          : 'border-accent/40'}"
  >
    <!-- Header -->
    <div class="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
      <div class="flex min-w-0 items-center gap-2">
        <span class="shrink-0">
          {#if syncState.phase === 'loading'}
            <BrandLoader variant="orbit" size="sm" label={i18n.m.ui.syncingSources} />
          {:else if syncState.phase === 'success'}
            <CheckCircle2 class="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          {:else if syncState.phase === 'partial'}
            <Clock class="h-4 w-4 text-amber-600 dark:text-amber-400" />
          {:else}
            <AlertTriangle class="h-4 w-4 text-red-600 dark:text-red-400" />
          {/if}
        </span>

        <div class="min-w-0">
          <div class="truncate text-xs font-semibold text-primary">
            {syncState.title}
          </div>
          {#if sourceRows.length === 0 || syncState.phase === 'error'}
            <p class="truncate text-[11px] text-secondary">{syncState.detail}</p>
          {/if}
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        {#if syncState.expectedTasks > 0 && syncState.phase !== 'error'}
          <span
            class="rounded-md border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono tabular-nums text-[10.5px] font-medium {syncState.phase === 'success'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-secondary'}"
          >
            {Math.min(syncState.completedTasks, syncState.expectedTasks)}/{syncState.expectedTasks}
          </span>
        {/if}

        <button
          type="button"
          onclick={onClose}
          aria-label={i18n.m.header.syncCollapseAria}
          class="inline-flex h-6 w-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>
    </div>

    <!-- Live Progress Bar (during sync) -->
    {#if syncState.phase === 'loading'}
      <div class="h-[2.5px] w-full overflow-hidden bg-muted">
        {#if syncState.completedTasks === 0}
          <div class="sync-toast__bar-indeterminate h-full w-1/3 rounded-full bg-accent"></div>
        {:else}
          <div
            class="h-full bg-gradient-to-r from-accent to-sky-400 transition-[width] duration-300 ease-out"
            style="width: {progressPct}%"
          ></div>
        {/if}
      </div>
    {/if}

    <!-- Structured Per-Source Checklist (Zero layout jumps) -->
    {#if sourceRows.length > 0}
      <ul class="divide-y divide-border-subtle/60 border-t border-border-subtle/70 bg-canvas/45">
        {#each sourceRows as row (row.source)}
          <li class="px-3.5 py-2">
            <div class="flex items-center justify-between gap-2 text-xs">
              <div class="flex min-w-0 items-center gap-2">
                <SourceLogo source={row.source} size="xs" />
                <span class="truncate font-medium text-primary">{row.name}</span>
                {#if row.expectedTasks > 1 && syncState.phase === 'loading' && row.rowStatus !== 'cooldown'}
                  <span class="font-mono tabular-nums text-[10px] text-text-muted">
                    {Math.min(row.run?.tasksCompleted ?? 0, row.expectedTasks)}/{row.expectedTasks}
                  </span>
                {/if}
              </div>

              <div class="flex shrink-0 items-center gap-2 font-mono tabular-nums text-[11px]">
                {#if row.rowStatus === 'cooldown' && row.cooldownUntil}
                  <span class="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.2 text-[10px] text-amber-700 dark:text-amber-300">
                    <PauseCircle class="h-2.5 w-2.5 shrink-0" />
                    <span>
                      {i18n.fmt(i18n.m.header.syncRowCooldown, {
                        time: formatShortTime(row.cooldownUntil, i18n.locale)
                      })}
                    </span>
                  </span>
                {:else if row.rowStatus === 'error'}
                  <button
                    type="button"
                    onclick={() => toggleErrorDetail(row.source)}
                    title={i18n.m.header.syncRowErrorDetails}
                    aria-expanded={expandedErrorSource === row.source}
                    class="inline-flex items-center gap-1 rounded border border-red-500/35 bg-red-500/12 px-1.5 py-0.2 text-[10px] font-medium text-red-700 dark:text-red-300 transition-colors hover:bg-red-500/20 cursor-pointer"
                  >
                    <AlertTriangle class="h-2.5 w-2.5 shrink-0" />
                    <span>{i18n.m.ui.errorWord}</span>
                    {#if row.run?.errorMessage}
                      <ChevronDown
                        class="h-2.5 w-2.5 transition-transform {expandedErrorSource === row.source ? 'rotate-180' : ''}"
                      />
                    {/if}
                  </button>
                {:else if row.rowStatus === 'done' && row.run}
                  <span class="text-secondary">{row.run.jobsFound}</span>
                  {#if row.run.jobsCreated > 0}
                    <span class="rounded bg-emerald-500/15 px-1 py-0.2 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      +{row.run.jobsCreated}
                    </span>
                  {/if}
                  {#if formatDuration(row.run.durationMs)}
                    <span class="text-[10px] text-text-muted">{formatDuration(row.run.durationMs)}</span>
                  {/if}
                  <Check class="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                {:else if row.rowStatus === 'pacing'}
                  {#if row.run && row.run.jobsFound > 0}
                    <span class="text-secondary">{row.run.jobsFound}</span>
                    {#if row.run.jobsCreated > 0}
                      <span class="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        +{row.run.jobsCreated}
                      </span>
                    {/if}
                  {/if}
                  <span class="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.2 font-sans text-[10px] text-amber-700 dark:text-amber-300">
                    <Clock class="h-2.5 w-2.5" />
                    <span>{i18n.m.header.syncRowPacing}</span>
                  </span>
                {:else}
                  <span class="inline-flex items-center gap-1.5 font-sans text-[10.5px] text-text-muted">
                    <span class="h-1.5 w-1.5 rounded-full bg-accent/80 animate-pulse"></span>
                    <span>{i18n.m.header.syncRowQueued}</span>
                  </span>
                {/if}
              </div>
            </div>

            {#if row.rowStatus === 'error' && row.run?.errorMessage && expandedErrorSource === row.source}
              <p class="mt-1.5 rounded border border-red-500/25 bg-red-500/8 px-2 py-1 font-mono text-[10px] leading-snug text-red-700 dark:text-red-200/90 break-words">
                {row.run.errorMessage}
              </p>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}

    <!-- Footer Actions -->
    <div class="flex items-center justify-between gap-2 border-t border-border-subtle/80 bg-surface px-3.5 py-2 text-[11px]">
      {#if syncState.phase !== 'loading' && syncState.totalCreated > 0}
        <button
          type="button"
          onclick={onShowNew}
          class="inline-flex h-6 items-center gap-1 rounded-control border border-emerald-500/45 bg-emerald-500/15 px-2 font-medium text-emerald-700 dark:text-emerald-300 transition-colors hover:bg-emerald-500/25 cursor-pointer"
        >
          <Sparkles class="h-3 w-3" />
          <span>{i18n.fmt(i18n.m.header.syncShowNewBtn, { count: syncState.totalCreated })}</span>
        </button>
      {:else if syncState.phase === 'error'}
        <button
          type="button"
          onclick={onRetry}
          class="inline-flex h-6 items-center gap-1 rounded-control border border-border-strong bg-canvas px-2 font-medium text-primary transition-colors hover:border-accent hover:text-accent cursor-pointer"
        >
          <RotateCw class="h-3 w-3" />
          <span>{i18n.m.header.syncRetryBtn}</span>
        </button>
      {:else}
        <span class="truncate text-text-muted">
          {#if syncState.totalFound > 0}
            {i18n.fmt(i18n.m.header.syncCheckedSummary, {
              found: syncState.totalFound,
              unit: i18n.plural(syncState.totalFound, i18n.m.common.plurals.jobsAcc)
            })}
            {#if syncState.phase !== 'loading' && syncState.totalCreated === 0}
              <span> {i18n.m.header.syncNoNewSuffix}</span>
            {/if}
          {:else}
            {syncState.detail}
          {/if}
        </span>
      {/if}

      <a
        href="/sources?tab=runs"
        onclick={onClose}
        class="inline-flex shrink-0 items-center gap-0.5 font-medium text-secondary transition-colors hover:text-primary"
      >
        <span>{i18n.m.header.syncOpenLog}</span>
        <ArrowUpRight class="h-3 w-3" />
      </a>
    </div>

    <!-- GPU-driven Auto-Dismiss Countdown Bar (only on clean success/partial) -->
    {#if shouldAutoDismiss}
      {#key syncState.token}
        <div class="h-[2px] w-full bg-muted">
          <div
            onanimationend={onAutoDismiss}
            style="animation-duration: {AUTO_DISMISS_MS}ms"
            class="sync-popover__auto-bar h-full {syncState.phase === 'partial' ? 'bg-amber-400' : 'bg-emerald-400'} {autoDismissPaused ? 'sync-popover__auto-bar--paused' : ''}"
          ></div>
        </div>
      {/key}
    {/if}
  </div>
{/if}
