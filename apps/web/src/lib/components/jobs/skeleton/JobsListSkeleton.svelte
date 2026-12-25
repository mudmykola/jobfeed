<script lang="ts">
  import Skeleton from '$lib/components/ui/skeleton/Skeleton.svelte';

  interface Props {
    count?: number;
  }

  let { count = 5 }: Props = $props();
  const indices = $derived(Array.from({ length: count }, (_, i) => i));
</script>

<div class="jobs-list-skeleton space-y-2.5" role="status" aria-label="Завантаження стрічки вакансій">
  {#each indices as idx (idx)}
    <div class="rounded-card border border-border-subtle bg-surface p-4 space-y-3">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0 flex-1 space-y-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <Skeleton variant="pill" delayIndex={idx} class="h-4 w-16" />
            <Skeleton variant="pill" delayIndex={idx} class="h-4 w-11" />
            <Skeleton variant="line" delayIndex={idx} class="h-3.5 w-28" />
            <Skeleton variant="line" delayIndex={idx} class="h-3.5 w-20" />
          </div>
          <Skeleton variant="line" delayIndex={idx} class="h-5 w-3/4 max-w-md" />
        </div>
        <div class="flex shrink-0 flex-col items-end gap-1.5">
          <Skeleton variant="pill" delayIndex={idx} class="h-5 w-24" />
          <Skeleton variant="line" delayIndex={idx} class="h-3 w-16" />
        </div>
      </div>

      <div class="space-y-1.5">
        <Skeleton variant="line" delayIndex={idx} class="h-3.5 w-full" />
        <Skeleton variant="line" delayIndex={idx} class="h-3.5 w-5/6" />
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <Skeleton variant="pill" delayIndex={idx} class="h-5 w-20" />
        <Skeleton variant="pill" delayIndex={idx} class="h-5 w-14" />
        <Skeleton variant="pill" delayIndex={idx} class="h-5 w-16" />
        <Skeleton variant="pill" delayIndex={idx} class="h-5 w-20" />
      </div>

      <div class="flex items-center justify-between gap-2 border-t border-border-subtle/70 pt-2.5">
        <div class="flex items-center gap-1.5">
          <Skeleton variant="line" delayIndex={idx} class="h-7 w-24 rounded-control" />
          <Skeleton variant="line" delayIndex={idx} class="h-7 w-24 rounded-control" />
          <Skeleton variant="line" delayIndex={idx} class="h-7 w-16 rounded-control" />
        </div>
        <Skeleton variant="line" delayIndex={idx} class="h-7 w-20 rounded-control" />
      </div>
    </div>
  {/each}
</div>
