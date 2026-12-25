<script lang="ts">
  import Skeleton from '$lib/components/ui/skeleton/Skeleton.svelte';
</script>

<aside
  class="job-details-skeleton hidden w-[430px] shrink-0 xl:block 2xl:w-[490px]"
  aria-hidden="true"
>
  <div class="sticky top-[72px] rounded-card border border-border-subtle bg-surface p-4 space-y-4">
    <div class="space-y-2.5 border-b border-border-subtle pb-3.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5">
          <Skeleton variant="pill" delayIndex={0} class="h-5 w-16" />
          <Skeleton variant="pill" delayIndex={0} class="h-5 w-12" />
        </div>
        <Skeleton variant="pill" delayIndex={0} class="h-5 w-24" />
      </div>
      <Skeleton variant="line" delayIndex={1} class="h-5 w-11/12" />
      <Skeleton variant="line" delayIndex={1} class="h-3.5 w-1/2" />
    </div>

    <div class="flex flex-wrap gap-1.5">
      <Skeleton variant="line" delayIndex={2} class="h-8 w-24 rounded-control" />
      <Skeleton variant="line" delayIndex={2} class="h-8 w-28 rounded-control" />
      <Skeleton variant="line" delayIndex={2} class="h-8 w-20 rounded-control" />
    </div>

    <div class="space-y-2 pt-1">
      <Skeleton variant="line" delayIndex={3} class="h-3.5 w-full" />
      <Skeleton variant="line" delayIndex={3} class="h-3.5 w-11/12" />
      <Skeleton variant="line" delayIndex={3} class="h-3.5 w-full" />
      <Skeleton variant="line" delayIndex={4} class="h-3.5 w-4/5" />
      <Skeleton variant="line" delayIndex={4} class="h-3.5 w-full" />
      <Skeleton variant="line" delayIndex={4} class="h-3.5 w-2/3" />
    </div>

    <div class="space-y-2 border-t border-border-subtle pt-3">
      <Skeleton variant="line" delayIndex={5} class="h-3.5 w-28" />
      <Skeleton variant="block" delayIndex={5} class="h-20 w-full" />
    </div>
  </div>
</aside>
