<script lang="ts">
  import { computeSavedAging, type JobRecord, type JobStatus } from '@jobfeed/shared';
  import { ArrowRight, Bookmark, CheckCheck, ChevronDown, ChevronUp, Flame } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import CompactJobRow from '../card/CompactJobRow.svelte';

  const PREVIEW_LIMIT = 4;

  type SectionMode = 'collapsed' | 'preview' | 'all';

  interface Props {
    variant: 'saved' | 'processed';
    jobs: JobRecord[];
    totalCount?: number;
    defaultMode: 'collapsed' | 'preview';
    focusedJobId?: number | null;
    selectedJobId?: number | null;
    busyJobId: number | null;
    exitingJobIds?: ReadonlySet<number>;
    onSelect: (job: JobRecord) => void;
    onStatusChange: (jobId: number, status: JobStatus) => void;
    onExternalOpen?: (jobId: number) => void;
    onOpenFullShortlist?: () => void;
  }

  let {
    variant,
    jobs,
    totalCount,
    defaultMode,
    focusedJobId = null,
    selectedJobId = null,
    busyJobId,
    exitingJobIds = new Set<number>(),
    onSelect,
    onStatusChange,
    onExternalOpen,
    onOpenFullShortlist
  }: Props = $props();

  const i18n = useI18n();

  let userMode = $state<SectionMode | null>(null);

  // Якщо базовий режим змінився (наприклад, розібрали останню new -> defaultMode став 'preview'),
  // скидаємо ручне згортання, щоб розумна адаптація спрацювала природно.
  let lastDefaultMode = $state<'collapsed' | 'preview' | null>(null);
  $effect(() => {
    if (lastDefaultMode !== null && lastDefaultMode !== defaultMode) {
      userMode = null;
    }
    lastDefaultMode = defaultMode;
  });

  const effectiveMode = $derived<SectionMode>(userMode ?? defaultMode);

  const visibleJobs = $derived.by(() => {
    if (effectiveMode === 'collapsed') return [];
    if (effectiveMode === 'preview') return jobs.slice(0, PREVIEW_LIMIT);
    return jobs;
  });

  const hiddenCount = $derived(Math.max(0, jobs.length - visibleJobs.length));
  const badgeCount = $derived(totalCount !== undefined && totalCount > jobs.length ? totalCount : jobs.length);

  const savedMeta = $derived.by(() => {
    if (variant !== 'saved') return { topCount: 0, expiringCount: 0 };
    let topCount = 0;
    let expiringCount = 0;
    for (const job of jobs) {
      if (job.saveIntent === 'top') topCount += 1;
      const aging = computeSavedAging(job);
      if (aging?.isExpiring) expiringCount += 1;
    }
    return { topCount, expiringCount };
  });

  function handleHeaderToggle() {
    if (effectiveMode === 'collapsed') {
      userMode = jobs.length <= PREVIEW_LIMIT ? 'all' : 'preview';
    } else {
      userMode = 'collapsed';
    }
  }
</script>

<section
  class="jobs-compact-section jobs-compact-section--{variant} rounded-card border {variant === 'saved'
    ? 'border-sky-500/22 bg-sky-500/[0.03]'
    : 'border-border-subtle/80 bg-surface/40'}"
>
  <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
    <button
      type="button"
      onclick={handleHeaderToggle}
      aria-expanded={effectiveMode !== 'collapsed'}
      class="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 rounded"
    >
      <span
        class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border {variant === 'saved'
          ? 'border-sky-500/30 bg-sky-500/12 text-sky-700 dark:text-sky-400'
          : 'border-border-subtle bg-surface text-text-muted'}"
      >
        {#if variant === 'saved'}
          <Bookmark class="h-3 w-3" />
        {:else}
          <CheckCheck class="h-3 w-3" />
        {/if}
      </span>

      <span class="text-xs font-semibold text-primary">
        {variant === 'saved' ? i18n.m.feed.compactSavedTitle : i18n.m.feed.compactProcessedTitle}
      </span>

      <span class="rounded-md bg-surface px-1.5 py-0.5 font-mono tabular-nums text-[10.5px] font-medium text-secondary border border-border-subtle/80">
        {badgeCount}
      </span>

      {#if variant === 'saved' && savedMeta.topCount > 0}
        <span class="hidden items-center gap-0.5 rounded-md border border-amber-500/35 bg-amber-500/12 px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-medium text-amber-700 dark:text-amber-400 sm:inline-flex">
          <Flame class="h-2.5 w-2.5" />
          {savedMeta.topCount}
        </span>
      {/if}

      {#if variant === 'saved' && effectiveMode === 'collapsed'}
        <span class="hidden truncate text-[11px] text-text-muted md:inline">
          · {i18n.m.feed.compactSavedHint}
        </span>
      {/if}
    </button>

    <div class="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onclick={handleHeaderToggle}
        class="inline-flex h-6 items-center gap-1 rounded-md border border-border-subtle bg-surface px-2 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary cursor-pointer"
      >
        {#if effectiveMode === 'collapsed'}
          <span>
            {i18n.fmt(i18n.m.feed.compactShowCount, { count: Math.min(PREVIEW_LIMIT, jobs.length) })}
          </span>
          <ChevronDown class="h-3 w-3" />
        {:else}
          <span>{i18n.m.feed.compactCollapse}</span>
          <ChevronUp class="h-3 w-3" />
        {/if}
      </button>

      {#if variant === 'saved' && onOpenFullShortlist}
        <button
          type="button"
          onclick={onOpenFullShortlist}
          class="inline-flex h-6 items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 text-[11px] font-medium text-sky-700 dark:text-sky-400 transition-colors hover:bg-sky-500/20 cursor-pointer"
        >
          <span>{i18n.m.feed.compactOpenShortlist}</span>
          <ArrowRight class="h-3 w-3" />
        </button>
      {:else if variant === 'processed'}
        <a
          href="/tracker"
          class="inline-flex h-6 items-center gap-1 rounded-md border border-border-subtle bg-surface px-2 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary"
        >
          <span>{i18n.m.feed.compactOpenDashboard}</span>
          <ArrowRight class="h-3 w-3" />
        </a>
      {/if}
    </div>
  </div>

  {#if visibleJobs.length > 0}
    <div class="space-y-1.5 border-t border-border-subtle/60 px-2.5 py-2">
      {#each visibleJobs as job (job.id)}
        <CompactJobRow
          {job}
          active={focusedJobId === job.id}
          selected={selectedJobId === job.id}
          exiting={exitingJobIds.has(job.id)}
          busy={busyJobId === job.id}
          {onSelect}
          {onStatusChange}
          {onExternalOpen}
        />
      {/each}

      {#if hiddenCount > 0}
        <div class="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onclick={() => (userMode = 'all')}
            class="inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-control border border-border-subtle/80 bg-surface/80 px-3 text-[11px] font-medium text-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-primary cursor-pointer"
          >
            <ChevronDown class="h-3.5 w-3.5" />
            <span>{i18n.fmt(i18n.m.feed.compactShowMore, { count: hiddenCount })}</span>
          </button>
        </div>
      {/if}
    </div>
  {/if}
</section>
