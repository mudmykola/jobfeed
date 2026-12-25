<script lang="ts">
  import { JOB_STATUS_LABELS, type JobRecord, type JobStatus, type TrackerStatus } from '@jobfeed/shared';
  import TrackerCard from './TrackerCard.svelte';

  interface Props {
    status: TrackerStatus;
    items: JobRecord[];
    staleIds: Set<number>;
    busyJobId: number | null;
    isDropTarget: boolean;
    onSelect: (job: JobRecord) => void;
    onMove: (jobId: number, status: JobStatus) => void;
    onQuickGhostClose?: (job: JobRecord) => void;
    onDragStart: (jobId: number) => void;
    onDragOver: (status: TrackerStatus) => void;
    onDrop: (status: TrackerStatus) => void;
  }

  let {
    status,
    items,
    staleIds,
    busyJobId,
    isDropTarget,
    onSelect,
    onMove,
    onQuickGhostClose,
    onDragStart,
    onDragOver,
    onDrop
  }: Props = $props();

  const accentBar: Record<TrackerStatus, string> = {
    saved: 'bg-sky-400',
    applied: 'bg-blue-500',
    interview: 'bg-amber-400',
    offer: 'bg-emerald-400',
    rejected: 'bg-zinc-500'
  };
</script>

<section
  aria-label={JOB_STATUS_LABELS[status]}
  ondragover={(e) => {
    e.preventDefault();
    onDragOver(status);
  }}
  ondrop={(e) => {
    e.preventDefault();
    onDrop(status);
  }}
  class="tracker-column tracker-column--{status} {isDropTarget ? 'tracker-column--dragover border-accent bg-accent-soft/30' : 'border-border-subtle bg-canvas/60'} flex min-h-[260px] flex-col rounded-card border p-2.5 transition-colors lg:h-full lg:min-h-0"
>
  <header class="tracker-column__header mb-2 flex shrink-0 items-center justify-between px-1">
    <div class="tracker-column__title-group flex items-center gap-2">
      <span class="tracker-column__dot h-2 w-2 rounded-full {accentBar[status]}"></span>
      <h2 class="tracker-column__title text-xs font-semibold text-primary">
        {JOB_STATUS_LABELS[status]}
      </h2>
    </div>
    <span class="tracker-column__count rounded-md bg-muted px-1.5 py-0.5 font-mono tabular-nums text-[11px] text-secondary">
      {items.length}
    </span>
  </header>

  <div class="tracker-column__list flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
    {#if items.length === 0}
      <div class="tracker-column__empty flex flex-1 items-center justify-center rounded-control border border-dashed border-border-subtle/70 p-4 text-center text-[11px] text-text-muted">
        Перетягни картку сюди
      </div>
    {:else}
      {#each items as job (job.id)}
        <TrackerCard
          {job}
          isStale={staleIds.has(job.id)}
          busy={busyJobId === job.id}
          {onSelect}
          {onMove}
          {onQuickGhostClose}
          {onDragStart}
        />
      {/each}
    {/if}
  </div>
</section>
