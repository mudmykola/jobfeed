<script lang="ts">
  import { Inbox, RotateCcw } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Card from '$lib/components/ui/card/Card.svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    hasActiveFilters: boolean;
    onReset: () => void;
  }

  let { hasActiveFilters, onReset }: Props = $props();
  const i18n = useI18n();
</script>

<Card class="jobs-empty flex flex-col items-center justify-center py-12 text-center">
  <span class="jobs-empty__icon flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-muted text-text-muted">
    <Inbox class="jobs-empty__svg h-5 w-5" />
  </span>
  <h3 class="jobs-empty__title mt-3 text-sm font-semibold text-primary">
    {hasActiveFilters ? i18n.m.feed.emptyFilteredTitle : i18n.m.feed.emptyDefaultTitle}
  </h3>
  <p class="jobs-empty__description mt-1 max-w-sm text-xs text-secondary">
    {hasActiveFilters ? i18n.m.feed.emptyFilteredDesc : i18n.m.feed.emptyDefaultDesc}
  </p>
  {#if hasActiveFilters}
    <Button variant="secondary" size="sm" onclick={onReset} class="jobs-empty__reset mt-4">
      <RotateCcw class="jobs-empty__reset-icon h-3.5 w-3.5" />
      {i18n.m.common.resetFilters}
    </Button>
  {/if}
</Card>
