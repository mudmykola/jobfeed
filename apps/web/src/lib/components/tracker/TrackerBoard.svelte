<script lang="ts">
  import {
    ACTIVE_TRACKER_STATUSES,
    compareShortlistPriority,
    type JobRecord,
    type JobStatus,
    type TrackerStatus
  } from '@jobfeed/shared';
  import { ChevronDown, ChevronUp, ArchiveX } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import TrackerCard from './TrackerCard.svelte';
  import TrackerColumn from './TrackerColumn.svelte';

  interface Props {
    jobs: JobRecord[];
    staleIds: Set<number>;
    busyJobId: number | null;
    cleaningExpired?: boolean;
    onSelect: (job: JobRecord) => void;
    onMove: (jobId: number, status: JobStatus) => void;
    onQuickGhostClose?: (job: JobRecord) => void;
    onCleanupExpiredSaved?: (jobIds: number[]) => void;
  }

  let {
    jobs,
    staleIds,
    busyJobId,
    cleaningExpired = false,
    onSelect,
    onMove,
    onQuickGhostClose,
    onCleanupExpiredSaved
  }: Props = $props();

  const i18n = useI18n();
  let draggingJobId = $state<number | null>(null);
  let dragOverStatus = $state<TrackerStatus | null>(null);
  let rejectedOpen = $state(false);

  const grouped = $derived.by(() => {
    const map: Record<TrackerStatus, JobRecord[]> = {
      saved: [],
      applied: [],
      interview: [],
      offer: [],
      rejected: []
    };
    for (const job of jobs) {
      if (job.status in map) {
        map[job.status as TrackerStatus].push(job);
      }
    }
    map.saved.sort((a, b) => compareShortlistPriority(a, b));
    return map;
  });

  function handleDrop(targetStatus: TrackerStatus) {
    const id = draggingJobId;
    draggingJobId = null;
    dragOverStatus = null;
    if (id === null) return;
    const current = jobs.find((j) => j.id === id);
    if (current && current.status !== targetStatus) {
      onMove(id, targetStatus);
    }
  }
</script>

<div
  role="region"
  aria-label={i18n.m.tracker.board.ariaLabel}
  class="tracker-board flex flex-col gap-2.5 lg:min-h-0 lg:flex-1"
  ondragend={() => {
    draggingJobId = null;
    dragOverStatus = null;
  }}
>
  <div class="tracker-board__columns grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:min-h-0 lg:flex-1 xl:grid-cols-4">
    {#each ACTIVE_TRACKER_STATUSES as status}
      <TrackerColumn
        {status}
        items={grouped[status]}
        {staleIds}
        {busyJobId}
        {cleaningExpired}
        isDropTarget={dragOverStatus === status}
        {onSelect}
        {onMove}
        {onQuickGhostClose}
        {onCleanupExpiredSaved}
        onDragStart={(id) => (draggingJobId = id)}
        onDragOver={(st) => (dragOverStatus = st)}
        onDrop={handleDrop}
      />
    {/each}
  </div>

  <section
    aria-label={i18n.m.tracker.board.rejectedSection}
    ondragover={(e) => {
      e.preventDefault();
      dragOverStatus = 'rejected';
    }}
    ondrop={(e) => {
      e.preventDefault();
      handleDrop('rejected');
    }}
    class="tracker-rejected shrink-0 {dragOverStatus === 'rejected' ? 'border-red-400 bg-red-500/10' : 'border-border-subtle bg-surface/60'} rounded-card border transition-colors"
  >
    <button
      type="button"
      aria-expanded={rejectedOpen}
      onclick={() => (rejectedOpen = !rejectedOpen)}
      class="tracker-rejected__toggle flex w-full items-center justify-between px-3.5 py-2 text-left text-xs font-medium text-secondary hover:text-primary cursor-pointer"
    >
      <span class="inline-flex items-center gap-2">
        <ArchiveX class="h-3.5 w-3.5 text-text-muted" />
        <span>{i18n.m.tracker.board.rejectedSection}</span>
        <span class="rounded-md bg-muted px-1.5 py-0.5 font-mono tabular-nums text-[11px]">
          {grouped.rejected.length}
        </span>
        <span class="hidden text-[11px] text-text-muted sm:inline">
          {i18n.m.tracker.board.rejectedHint}
        </span>
      </span>
      {#if rejectedOpen}
        <ChevronUp class="h-4 w-4" />
      {:else}
        <ChevronDown class="h-4 w-4" />
      {/if}
    </button>

    {#if rejectedOpen}
      <div class="tracker-rejected__list border-t border-border-subtle p-3">
        {#if grouped.rejected.length === 0}
          <p class="py-3 text-center text-xs text-text-muted">{i18n.m.tracker.board.rejectedEmpty}</p>
        {:else}
          <div class="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
            {#each grouped.rejected as job (job.id)}
              <TrackerCard
                {job}
                busy={busyJobId === job.id}
                {onSelect}
                {onMove}
                onDragStart={(id) => (draggingJobId = id)}
              />
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </section>
</div>
