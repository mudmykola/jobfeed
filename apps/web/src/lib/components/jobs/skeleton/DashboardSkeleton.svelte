<script lang="ts">
  import Skeleton from '$lib/components/ui/skeleton/Skeleton.svelte';
  import JobDetailsSkeleton from './JobDetailsSkeleton.svelte';
  import JobsListSkeleton from './JobsListSkeleton.svelte';
</script>

<div class="dashboard-skeleton space-y-5" role="status" aria-label="Завантаження дашборду вакансій">
  <!-- Top 4 Stats Cards -->
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {#each [0, 1, 2, 3] as idx (idx)}
      <div class="rounded-card border border-border-subtle bg-surface p-3.5 space-y-2.5">
        <div class="flex items-center justify-between">
          <Skeleton variant="line" delayIndex={idx} class="h-3 w-24" />
          <Skeleton variant="circle" delayIndex={idx} class="h-5 w-5" />
        </div>
        <Skeleton variant="line" delayIndex={idx} class="h-7 w-20" />
        <Skeleton variant="line" delayIndex={idx} class="h-3 w-36" />
      </div>
    {/each}
  </div>

  <!-- Main Grid: Filters Sidebar + Feed + Split Details -->
  <div class="flex flex-col gap-5 lg:flex-row">
    <aside class="hidden w-[280px] shrink-0 space-y-4 lg:block">
      <div class="rounded-card border border-border-subtle bg-surface p-4 space-y-4">
        <Skeleton variant="line" delayIndex={0} class="h-4 w-24" />
        <Skeleton variant="line" delayIndex={1} class="h-8 w-full rounded-control" />
        <div class="space-y-2 pt-1">
          <Skeleton variant="line" delayIndex={1} class="h-3 w-20" />
          {#each [0, 1, 2, 3] as sIdx (sIdx)}
            <Skeleton variant="line" delayIndex={sIdx + 1} class="h-8 w-full rounded-control" />
          {/each}
        </div>
        <div class="space-y-2 pt-1">
          <Skeleton variant="line" delayIndex={3} class="h-3 w-24" />
          <div class="flex flex-wrap gap-1.5">
            {#each [0, 1, 2, 3, 4, 5] as tIdx (tIdx)}
              <Skeleton variant="pill" delayIndex={tIdx} class="h-6 w-16" />
            {/each}
          </div>
        </div>
      </div>
    </aside>

    <div class="min-w-0 flex-1 space-y-3">
      <div class="flex items-center justify-between">
        <Skeleton variant="line" delayIndex={0} class="h-5 w-36" />
        <Skeleton variant="line" delayIndex={0} class="h-8 w-40 rounded-control" />
      </div>
      <div class="flex flex-wrap gap-1.5">
        {#each [0, 1, 2, 3, 4] as pIdx (pIdx)}
          <Skeleton variant="pill" delayIndex={pIdx} class="h-7 w-24" />
        {/each}
      </div>
      <JobsListSkeleton count={4} />
    </div>

    <JobDetailsSkeleton />
  </div>
</div>
