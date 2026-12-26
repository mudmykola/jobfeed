<script lang="ts">
  import Skeleton from '$lib/components/ui/skeleton/Skeleton.svelte';
  import { useI18n } from '$lib/i18n';

  const i18n = useI18n();
</script>

<div
  class="tracker-skeleton flex flex-col gap-3 lg:h-[calc(100vh-92px)] lg:overflow-hidden"
  role="status"
  aria-label={i18n.m.tracker.loadingAria}
>
  <!-- Command Header -->
  <div class="flex shrink-0 flex-wrap items-center justify-between gap-2">
    <div class="flex items-center gap-2.5">
      <Skeleton variant="line" delayIndex={0} class="h-8 w-24 rounded-control" />
      <Skeleton variant="line" delayIndex={0} class="h-5 w-40" />
    </div>
    <Skeleton variant="line" delayIndex={1} class="h-8 w-64 rounded-control" />
    <div class="flex items-center gap-2">
      <Skeleton variant="line" delayIndex={1} class="h-8 w-28 rounded-control" />
      <Skeleton variant="line" delayIndex={2} class="h-8 w-24 rounded-control" />
    </div>
  </div>

  <!-- 4 Bento KPI Cards -->
  <div class="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
    {#each [0, 1, 2, 3] as idx (idx)}
      <div class="rounded-card border border-border-subtle bg-surface p-3.5 space-y-2">
        <div class="flex items-center justify-between">
          <Skeleton variant="line" delayIndex={idx} class="h-3 w-24" />
          <Skeleton variant="pill" delayIndex={idx} class="h-4 w-12" />
        </div>
        <Skeleton variant="line" delayIndex={idx} class="h-7 w-20" />
        <Skeleton variant="line" delayIndex={idx} class="h-3 w-32" />
      </div>
    {/each}
  </div>

  <!-- Main Bento Grid -->
  <div class="grid flex-1 grid-cols-1 gap-3 lg:min-h-0 lg:grid-cols-12">
    <div class="flex flex-col justify-between rounded-card border border-border-subtle bg-surface p-4 lg:col-span-7">
      <div class="space-y-1.5">
        <Skeleton variant="line" delayIndex={1} class="h-4 w-44" />
        <Skeleton variant="line" delayIndex={1} class="h-3 w-64" />
      </div>
      <div class="flex h-44 items-end gap-2 pt-6">
        {#each [45, 70, 35, 90, 60, 40, 80, 55, 65, 95, 50, 75] as pct, idx (idx)}
          <div class="flex-1" style="height: {pct}%">
            <Skeleton variant="line" delayIndex={idx % 6} class="h-full w-full rounded-t-md" />
          </div>
        {/each}
      </div>
    </div>

    <div class="flex flex-col justify-between rounded-card border border-border-subtle bg-surface p-4 lg:col-span-5">
      <div class="flex items-center justify-between">
        <Skeleton variant="line" delayIndex={2} class="h-4 w-32" />
        <Skeleton variant="pill" delayIndex={2} class="h-6 w-28" />
      </div>
      <div class="flex flex-1 items-center gap-5 py-4">
        <Skeleton variant="circle" delayIndex={2} class="h-24 w-24 shrink-0" />
        <div class="flex-1 space-y-2.5">
          {#each [0, 1, 2, 3] as rIdx (rIdx)}
            <Skeleton variant="line" delayIndex={rIdx + 2} class="h-3.5 w-full" />
          {/each}
        </div>
      </div>
      <Skeleton variant="line" delayIndex={4} class="h-8 w-full rounded-control" />
    </div>
  </div>
</div>
