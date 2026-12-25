<script lang="ts">
  import type { FreshnessLevel, JobRecord } from '@jobfeed/shared';
  import { Building2, Check, Clock, MapPin, StickyNote } from 'lucide-svelte';
  import { formatClockOrDate, formatRelativeDate } from '$lib/utils/format/formatDate';
  import { formatSalary } from '$lib/utils/format/formatSalary';
  import Badge from '$lib/components/ui/badge/Badge.svelte';
  import SourceBadge from '$lib/components/ui/badge/SourceBadge.svelte';
  import AppliedElapsedBadge from './AppliedElapsedBadge.svelte';
  import SavedIntentBadge from './SavedIntentBadge.svelte';

  interface Props {
    job: JobRecord;
    freshness?: FreshnessLevel;
    onSelect: (job: JobRecord) => void;
    onMarkRead?: (jobId: number) => void;
  }

  let { job, freshness = 'none', onSelect, onMarkRead }: Props = $props();

  const salaryLabel = $derived(formatSalary(job.salaryMin, job.salaryMax, job.currency));
  const matchScore = $derived(job.relevance?.score ?? null);
  const matchTone = $derived(
    job.relevance?.tier === 'high'
      ? 'success'
      : job.relevance?.tier === 'medium'
        ? 'accent'
        : 'neutral'
  );
  const displaySources = $derived(
    job.duplicateSources && job.duplicateSources.length > 0
      ? job.duplicateSources
      : [{ source: job.source, url: job.url, jobId: job.id }]
  );

  const isFresh = $derived(freshness !== 'none');
  const freshLabel = $derived(freshness === 'just-in' ? 'Щойно' : 'Нова');
  const freshTooltip = $derived.by(() => {
    const discoveredRel = formatRelativeDate(job.createdAt);
    const discoveredClock = formatClockOrDate(job.createdAt);
    const timePart = discoveredClock ? `${discoveredRel} (${discoveredClock})` : discoveredRel;
    return `Знайдено ${timePart} · клікніть, щоб позначити прочитаною`;
  });

  function handleMarkReadClick(event: MouseEvent) {
    event.stopPropagation();
    onMarkRead?.(job.id);
  }
</script>

<div class="job-card-header flex flex-wrap items-start justify-between gap-2">
  <div class="job-card-header__main min-w-0 flex-1 space-y-1">
    <div class="job-card-header__meta flex flex-wrap items-center gap-1.5">
      {#if isFresh}
        <button
          type="button"
          onclick={handleMarkReadClick}
          title={freshTooltip}
          aria-label="Позначити вакансію «{job.title}» прочитаною"
          class="job-card-header__fresh-badge {freshness === 'just-in' ? 'job-card-header__fresh-badge--just-in' : ''} inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide cursor-pointer"
        >
          <span
            class="job-card-header__fresh-dot h-1.5 w-1.5 rounded-full {freshness === 'just-in' ? 'animate-pulse' : ''}"
          ></span>
          <span class="job-card-header__fresh-check items-center">
            <Check class="h-2.5 w-2.5" strokeWidth={2.75} />
          </span>
          <span>{freshLabel}</span>
        </button>
      {/if}
      {#each displaySources as srcLink}
        <SourceBadge source={srcLink.source} compact iconOnly={displaySources.length > 1} />
      {/each}
      {#if matchScore !== null}
        <Badge tone={matchTone} mono class="job-card-header__match">
          {matchScore}%
        </Badge>
      {/if}
      <AppliedElapsedBadge {job} compact />
      <SavedIntentBadge {job} compact />
      {#if job.notes}
        <span
          class="job-card-header__note-flag inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300"
          title={job.notes}
        >
          <StickyNote class="h-2.5 w-2.5" />
          Нотатка
        </span>
      {/if}
      <span class="job-card-header__company inline-flex items-center gap-1 text-xs text-secondary">
        <Building2 class="job-card-header__company-icon h-3 w-3 text-text-muted" />
        <span class="job-card-header__company-name font-medium text-primary/90">{job.company}</span>
      </span>
      {#if job.location}
        <span class="job-card-header__location inline-flex items-center gap-1 text-xs text-text-muted">
          <MapPin class="job-card-header__location-icon h-3 w-3" />
          {job.location}
        </span>
      {/if}
    </div>

    <button
      type="button"
      onclick={() => onSelect(job)}
      class="job-card-header__title block text-left text-[15px] font-semibold leading-snug text-primary transition-colors hover:text-accent focus-visible:outline-none focus-visible:underline cursor-pointer"
    >
      {job.title}
    </button>
  </div>

  <div class="job-card-header__aside flex shrink-0 flex-col items-end gap-1">
    {#if salaryLabel}
      <Badge tone="salary" mono class="job-card-header__salary">{salaryLabel}</Badge>
    {/if}
    <span class="job-card-header__date inline-flex items-center gap-1 font-mono tabular-nums text-[11px] text-text-muted">
      <Clock class="job-card-header__date-icon h-3 w-3" />
      {formatRelativeDate(job.publishedAt)}
    </span>
  </div>
</div>
