<script lang="ts">
  import { getSourceConfig, type SourceSlug } from '@jobfeed/shared';

  interface Props {
    source: SourceSlug;
    compact?: boolean;
  }

  let { source, compact = false }: Props = $props();

  const config = $derived(getSourceConfig(source));
</script>

<span
  class="source-badge source-badge--{source} {compact ? 'source-badge--compact' : ''} inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-muted/80 font-medium text-primary {compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'}"
>
  <span
    class="source-badge__dot h-2 w-2 shrink-0 rounded-full"
    style="background-color: {config.colorVar}"
    aria-hidden="true"
  ></span>
  <span class="source-badge__name">{config.name}</span>
</span>
