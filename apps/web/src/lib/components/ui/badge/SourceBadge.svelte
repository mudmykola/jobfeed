<script lang="ts">
  import { getSourceConfig, type SourceSlug } from '@jobfeed/shared';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';

  interface Props {
    source: SourceSlug;
    compact?: boolean;
    iconOnly?: boolean;
  }

  let { source, compact = false, iconOnly = false }: Props = $props();

  const config = $derived(getSourceConfig(source));
</script>

<span
  title={config.name}
  class="source-badge source-badge--{source} {compact ? 'source-badge--compact' : ''} {iconOnly ? 'source-badge--icon-only' : ''} inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-muted/80 font-medium text-primary {iconOnly
    ? 'p-0.5'
    : compact
      ? 'px-1.5 py-0.5 text-[11px]'
      : 'px-2 py-0.5 text-xs'}"
>
  <SourceLogo {source} size={compact ? 'xs' : 'sm'} />
  {#if !iconOnly}
    <span class="source-badge__name">{config.name}</span>
  {/if}
</span>
