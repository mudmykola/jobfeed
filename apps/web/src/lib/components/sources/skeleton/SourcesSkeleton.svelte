<script lang="ts">
  import Skeleton from '$lib/components/ui/skeleton/Skeleton.svelte';
  import { useI18n } from '$lib/i18n';

  const i18n = useI18n();
</script>

<div class="sources-skeleton space-y-5" role="status" aria-label={i18n.m.sources.loadingAria}>
  <!-- Header -->
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-2.5">
      <Skeleton variant="line" delayIndex={0} class="h-8 w-24 rounded-control" />
      <div class="space-y-1">
        <Skeleton variant="line" delayIndex={0} class="h-5 w-48" />
        <Skeleton variant="line" delayIndex={1} class="h-3 w-64" />
      </div>
    </div>
    <div class="flex items-center gap-2">
      <Skeleton variant="line" delayIndex={1} class="h-8 w-44 rounded-control" />
      <Skeleton variant="line" delayIndex={2} class="h-8 w-32 rounded-control" />
    </div>
  </div>

  <!-- Health Strip -->
  <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
    {#each [0, 1, 2, 3] as idx (idx)}
      <div class="rounded-card border border-border-subtle bg-surface p-3.5 space-y-2">
        <Skeleton variant="line" delayIndex={idx} class="h-3 w-24" />
        <Skeleton variant="line" delayIndex={idx} class="h-6 w-16" />
      </div>
    {/each}
  </div>

  <!-- Source Cards Grid -->
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
    {#each [0, 1, 2, 3] as idx (idx)}
      <div class="rounded-card border border-border-subtle bg-surface p-4 space-y-3.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <Skeleton variant="circle" delayIndex={idx} class="h-8 w-8" />
            <div class="space-y-1.5">
              <Skeleton variant="line" delayIndex={idx} class="h-4 w-28" />
              <Skeleton variant="line" delayIndex={idx} class="h-3 w-40" />
            </div>
          </div>
          <Skeleton variant="pill" delayIndex={idx} class="h-6 w-16" />
        </div>
        <div class="space-y-1.5">
          <Skeleton variant="line" delayIndex={idx + 1} class="h-7 w-full rounded-control" />
          <Skeleton variant="line" delayIndex={idx + 1} class="h-7 w-5/6 rounded-control" />
        </div>
        <div class="flex items-center justify-between border-t border-border-subtle pt-3">
          <Skeleton variant="line" delayIndex={idx + 2} class="h-4 w-36" />
          <div class="flex gap-2">
            <Skeleton variant="line" delayIndex={idx + 2} class="h-7 w-20 rounded-control" />
            <Skeleton variant="line" delayIndex={idx + 2} class="h-7 w-24 rounded-control" />
          </div>
        </div>
      </div>
    {/each}
  </div>
</div>
