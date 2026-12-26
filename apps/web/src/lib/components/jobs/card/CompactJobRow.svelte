<script lang="ts">
  import type { JobRecord, JobStatus } from '@jobfeed/shared';
  import { Ban, ExternalLink, Send } from 'lucide-svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import { useI18n } from '$lib/i18n';
  import { shouldOpenCardFromClick } from '$lib/utils/dom/shouldOpenCard';
  import { formatSalary } from '$lib/utils/format/formatSalary';
  import AppliedElapsedBadge from './AppliedElapsedBadge.svelte';
  import SavedIntentBadge from './SavedIntentBadge.svelte';

  interface Props {
    job: JobRecord;
    busy?: boolean;
    active?: boolean;
    selected?: boolean;
    exiting?: boolean;
    onSelect: (job: JobRecord) => void;
    onStatusChange: (jobId: number, status: JobStatus) => void;
    onExternalOpen?: (jobId: number) => void;
  }

  let {
    job,
    busy = false,
    active = false,
    selected = false,
    exiting = false,
    onSelect,
    onStatusChange,
    onExternalOpen
  }: Props = $props();

  const i18n = useI18n();

  const salaryLabel = $derived(formatSalary(job.salaryMin, job.salaryMax, job.currency));
  const isSaved = $derived(job.status === 'saved');

  function handleRowClick(event: MouseEvent) {
    if (exiting) return;
    if (shouldOpenCardFromClick(event)) {
      onSelect(job);
    }
  }

  function handleApplyAndOpen(event: MouseEvent) {
    event.stopPropagation();
    if (busy) return;
    onExternalOpen?.(job.id);
    onStatusChange(job.id, 'applied');
  }

  function handleSkip(event: MouseEvent) {
    event.stopPropagation();
    if (busy) return;
    onStatusChange(job.id, 'hidden');
  }
</script>

<div class="job-card-slot {exiting ? 'job-card-slot--exiting' : ''}">
  <div class="job-card-slot__inner min-h-0 overflow-hidden">
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
    <article
      data-job-id={job.id}
      onclick={handleRowClick}
      class="compact-job-row group flex min-h-[44px] items-center justify-between gap-2.5 rounded-control border px-3 py-1.5 transition-colors cursor-pointer {active
        ? 'border-accent/65 bg-surface-hover ring-1 ring-accent/50'
        : selected
          ? 'border-accent/50 bg-surface-hover/85'
          : isSaved
            ? 'border-border-subtle/90 bg-surface/90 hover:border-border-strong hover:bg-surface-hover/70'
            : 'border-border-subtle/60 bg-surface/55 opacity-80 hover:border-border-subtle hover:bg-surface-hover/55 hover:opacity-100'}"
    >
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <SourceLogo source={job.source} size="sm" />

        <div class="flex min-w-0 flex-1 items-baseline gap-1.5">
          <span class="truncate text-xs font-medium text-primary group-hover:text-accent transition-colors">
            {job.title}
          </span>
          <span class="hidden shrink-0 text-[11px] text-text-muted sm:inline">·</span>
          <span class="hidden max-w-[140px] truncate text-[11px] text-secondary sm:inline">
            {job.company}
          </span>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        {#if salaryLabel}
          <span class="hidden font-mono tabular-nums text-[11px] font-medium text-salary-text md:inline">
            {salaryLabel}
          </span>
        {/if}

        {#if isSaved}
          <div class="hidden items-center gap-1 sm:inline-flex">
            <SavedIntentBadge {job} compact />
          </div>

          <a
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            onclick={handleApplyAndOpen}
            title={i18n.m.shortlist.applyAndOpenTitle}
            class="inline-flex h-6 items-center gap-1 rounded-md border border-accent/40 bg-accent/12 px-2 text-[11px] font-medium text-accent transition-colors hover:bg-accent/22"
          >
            <Send class="h-2.5 w-2.5 shrink-0" />
            <span class="hidden sm:inline">{i18n.m.shortlist.apply}</span>
          </a>

          <button
            type="button"
            disabled={busy}
            onclick={handleSkip}
            title={i18n.m.shortlist.skipTitle}
            aria-label={i18n.m.shortlist.skip}
            class="inline-flex h-6 w-6 items-center justify-center rounded-md border border-transparent text-text-muted transition-colors hover:border-border-strong hover:bg-surface hover:text-primary disabled:opacity-40 cursor-pointer"
          >
            <Ban class="h-3 w-3" />
          </button>
        {:else}
          <AppliedElapsedBadge {job} compact />

          {#if job.status !== 'applied'}
            <span class="rounded-md border border-border-subtle bg-canvas/70 px-1.5 py-0.5 text-[10px] font-medium text-secondary">
              {i18n.m.statuses[job.status]}
            </span>
          {/if}

          <a
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            onclick={(e) => e.stopPropagation()}
            aria-label={i18n.m.common.original}
            title={i18n.m.common.original}
            class="inline-flex h-6 w-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface hover:text-primary"
          >
            <ExternalLink class="h-3 w-3" />
          </a>
        {/if}
      </div>
    </article>
  </div>
</div>
