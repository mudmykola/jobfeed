<script lang="ts">
  import type { FreshnessLevel, JobRecord, JobStatus } from '@jobfeed/shared';
  import Card from '$lib/components/ui/card/Card.svelte';
  import { shouldOpenCardFromClick } from '$lib/utils/dom/shouldOpenCard';
  import { splitHighlightSegments } from '$lib/utils/format/highlightText';
  import JobCardActions from './JobCardActions.svelte';
  import JobCardHeader from './JobCardHeader.svelte';
  import JobCardTags from './JobCardTags.svelte';

  interface Props {
    job: JobRecord;
    busy?: boolean;
    active?: boolean;
    selected?: boolean;
    exiting?: boolean;
    freshness?: FreshnessLevel;
    isProcessed?: boolean;
    isStale?: boolean;
    searchQuery?: string;
    medianSalaryUsd?: number | null;
    onSelect: (job: JobRecord) => void;
    onStatusChange: (jobId: number, status: JobStatus) => void;
    onMarkRead?: (jobId: number) => void;
    onTagClick?: (tag: string) => void;
  }

  let {
    job,
    busy = false,
    active = false,
    selected = false,
    exiting = false,
    freshness = 'none',
    isProcessed = false,
    isStale = false,
    searchQuery = '',
    medianSalaryUsd = null,
    onSelect,
    onStatusChange,
    onMarkRead,
    onTagClick
  }: Props = $props();

  const isFresh = $derived(freshness !== 'none');
  const snippetSegments = $derived(splitHighlightSegments(job.descriptionSnippet, searchQuery));

  function handleCardClick(event: MouseEvent) {
    if (exiting) return;
    if (shouldOpenCardFromClick(event)) {
      onSelect(job);
    }
  }
</script>

<div class="job-card-slot {exiting ? 'job-card-slot--exiting' : ''}">
  <div class="job-card-slot__inner min-h-0 overflow-hidden">
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
    <article
      data-job-id={job.id}
      onclick={handleCardClick}
      class="job-card job-card--{job.source} job-card--status-{job.status} {active ? 'job-card--focused' : ''} {selected ? 'job-card--selected' : ''} {isFresh ? 'job-card--fresh' : ''} {freshness === 'just-in' ? 'job-card--just-in' : ''} {isProcessed ? 'job-card--processed opacity-60 hover:opacity-95' : isStale ? 'job-card--stale opacity-85 hover:opacity-100' : ''} transition-opacity cursor-pointer"
    >
      <Card
        hoverable
        class="job-card__container space-y-3 {active ? 'ring-2 ring-accent/70 border-accent/60 bg-surface-hover' : selected ? 'xl:border-accent/60 xl:bg-surface-hover/80' : ''}"
      >
        <JobCardHeader {job} {freshness} {searchQuery} {medianSalaryUsd} {onSelect} {onMarkRead} />

        <p class="job-card__snippet line-clamp-2 text-xs leading-relaxed text-secondary">
          {#each snippetSegments as seg}
            {#if seg.match}<mark class="rounded-[3px] bg-accent/22 px-0.5 text-primary">{seg.text}</mark>{:else}{seg.text}{/if}
          {/each}
        </p>

        <JobCardTags
          tags={job.tags}
          matchedSkills={job.relevance?.matchedSkills ?? []}
          experienceYears={job.experienceYears}
          warnings={job.relevance?.warnings ?? []}
          redFlags={job.redFlags ?? []}
          shieldHiddenBy={job.shieldHiddenBy ?? null}
          {onTagClick}
        />

        <JobCardActions
          {job}
          {busy}
          {onStatusChange}
          {onSelect}
          onExternalOpen={onMarkRead}
        />
      </Card>
    </article>
  </div>
</div>
