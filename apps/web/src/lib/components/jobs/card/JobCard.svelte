<script lang="ts">
  import type { JobRecord, JobStatus } from '@jobfeed/shared';
  import Card from '$lib/components/ui/card/Card.svelte';
  import { shouldOpenCardFromClick } from '$lib/utils/dom/shouldOpenCard';
  import JobCardActions from './JobCardActions.svelte';
  import JobCardHeader from './JobCardHeader.svelte';
  import JobCardTags from './JobCardTags.svelte';

  interface Props {
    job: JobRecord;
    busy?: boolean;
    active?: boolean;
    selected?: boolean;
    isNew?: boolean;
    isProcessed?: boolean;
    isStale?: boolean;
    onSelect: (job: JobRecord) => void;
    onStatusChange: (jobId: number, status: JobStatus) => void;
    onTagClick?: (tag: string) => void;
  }

  let {
    job,
    busy = false,
    active = false,
    selected = false,
    isNew = false,
    isProcessed = false,
    isStale = false,
    onSelect,
    onStatusChange,
    onTagClick
  }: Props = $props();

  function handleCardClick(event: MouseEvent) {
    if (shouldOpenCardFromClick(event)) {
      onSelect(job);
    }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<article
  data-job-id={job.id}
  onclick={handleCardClick}
  class="job-card job-card--{job.source} job-card--status-{job.status} {active ? 'job-card--focused' : ''} {selected ? 'job-card--selected' : ''} {isNew ? 'job-card--fresh' : ''} {isProcessed ? 'job-card--processed opacity-60 hover:opacity-95' : isStale ? 'job-card--stale opacity-85 hover:opacity-100' : ''} transition-opacity cursor-pointer"
>
  <Card
    hoverable
    class="job-card__container space-y-3 {isNew ? 'border-emerald-500/40 border-l-2 border-l-emerald-400 bg-gradient-to-r from-emerald-500/[0.12] via-emerald-500/[0.04] to-transparent shadow-[0_0_24px_-8px_rgba(16,185,129,0.35)]' : ''} {active ? 'ring-2 ring-accent/70 border-accent/60 bg-surface-hover' : selected ? 'xl:border-accent/60 xl:bg-surface-hover/80' : ''}"
  >
    <JobCardHeader {job} {isNew} {onSelect} />

    <p class="job-card__snippet line-clamp-2 text-xs leading-relaxed text-secondary">
      {job.descriptionSnippet}
    </p>

    <JobCardTags
      tags={job.tags}
      experienceYears={job.experienceYears}
      warnings={job.relevance?.warnings ?? []}
      {onTagClick}
    />

    <JobCardActions {job} {busy} {onStatusChange} {onSelect} />
  </Card>
</article>
