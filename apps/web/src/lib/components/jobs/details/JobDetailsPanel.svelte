<script lang="ts">
  import { SOURCE_CONFIGS, type JobRecord, type JobStatus } from '@jobfeed/shared';
  import { ExternalLink, FileSearch, Maximize2 } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import JobDetailsContent from './JobDetailsContent.svelte';

  interface Props {
    job: JobRecord | null;
    busy?: boolean;
    onStatusChange: (jobId: number, status: JobStatus) => void;
    onQuickGhostClose?: (job: JobRecord) => void;
    onSaveDetails?: (
      jobId: number,
      payload: {
        notes: string;
        contact: string;
        followUpAt?: string | null;
        interviewStage?: string | null;
      }
    ) => Promise<void> | void;
    onExpandDrawer?: (job: JobRecord) => void;
  }

  let {
    job,
    busy = false,
    onStatusChange,
    onQuickGhostClose,
    onSaveDetails,
    onExpandDrawer
  }: Props = $props();

  const i18n = useI18n();

  let bodyEl = $state<HTMLDivElement | null>(null);
  let lastJobId = $state<number | null>(null);

  $effect(() => {
    const nextId = job?.id ?? null;
    if (nextId !== lastJobId) {
      lastJobId = nextId;
      bodyEl?.scrollTo({ top: 0 });
    }
  });

  const sourceLinks = $derived(
    job
      ? job.duplicateSources && job.duplicateSources.length > 0
        ? job.duplicateSources
        : [{ source: job.source, url: job.url, jobId: job.id }]
      : []
  );
</script>

<aside
  aria-label={i18n.m.details.panelAria}
  class="job-details-panel hidden shrink-0 flex-col overflow-hidden rounded-card border border-border-subtle bg-surface xl:sticky xl:top-[68px] xl:flex xl:max-h-[calc(100vh-84px)] xl:w-[430px] xl:self-start 2xl:w-[480px]"
>
  {#if job}
    <header class="job-details-panel__header flex shrink-0 items-start justify-between gap-3 border-b border-border-subtle px-4 py-3.5">
      <div class="job-details-panel__title-group min-w-0">
        <h2 class="job-details-panel__title line-clamp-2 text-sm font-semibold leading-snug text-primary">
          {job.title}
        </h2>
        <p class="job-details-panel__subtitle mt-0.5 truncate text-xs text-secondary">
          {job.company}{job.location ? ` • ${job.location}` : ''}
        </p>
      </div>

      {#if onExpandDrawer}
        <button
          type="button"
          onclick={() => onExpandDrawer(job)}
          title={i18n.m.details.expandTitle}
          aria-label={i18n.m.details.expandAria}
          class="job-details-panel__expand inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-secondary transition-colors hover:bg-surface-hover hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 cursor-pointer"
        >
          <Maximize2 class="h-3.5 w-3.5" />
        </button>
      {/if}
    </header>

    <div bind:this={bodyEl} class="job-details-panel__body flex-1 overflow-y-auto px-4 py-4">
      <JobDetailsContent
        {job}
        {busy}
        compact
        {onStatusChange}
        {onQuickGhostClose}
        {onSaveDetails}
      />
    </div>

    <footer class="job-details-panel__footer flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-surface px-4 py-3">
      <div class="job-details-panel__actions flex flex-wrap items-center gap-2">
        {#each sourceLinks as link}
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            class="job-details-panel__external inline-flex h-8 items-center gap-1.5 rounded-control bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <span>{i18n.fmt(i18n.m.details.openOn, { source: SOURCE_CONFIGS[link.source].name })}</span>
            <ExternalLink class="h-3.5 w-3.5" />
          </a>
        {/each}
      </div>

      <span class="job-details-panel__hint hidden font-mono text-[10px] text-text-muted 2xl:inline">
        {i18n.m.details.navHint}
      </span>
    </footer>
  {:else}
    <div class="job-details-panel__empty flex min-h-[260px] flex-col items-center justify-center gap-2.5 p-6 text-center">
      <div class="job-details-panel__empty-icon flex h-10 w-10 items-center justify-center rounded-full border border-border-subtle bg-canvas text-text-muted">
        <FileSearch class="h-4 w-4" />
      </div>
      <p class="job-details-panel__empty-title text-xs font-medium text-primary">
        {i18n.m.details.emptyTitle}
      </p>
      <p class="job-details-panel__empty-desc max-w-[240px] text-[11px] leading-relaxed text-secondary">
        {i18n.m.details.emptyDescPrefix}
        <kbd class="rounded border border-border-strong bg-canvas px-1 py-0.5 font-mono text-[10px] text-primary">J</kbd>
        /
        <kbd class="rounded border border-border-strong bg-canvas px-1 py-0.5 font-mono text-[10px] text-primary">K</kbd>{i18n.m.details.emptyDescSuffix}
      </p>
    </div>
  {/if}
</aside>
