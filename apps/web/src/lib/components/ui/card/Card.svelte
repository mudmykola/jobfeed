<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    hoverable?: boolean;
    padding?: 'none' | 'sm' | 'md';
    class?: string;
    children: Snippet;
  }

  let {
    hoverable = false,
    padding = 'md',
    class: className = '',
    children
  }: Props = $props();

  const paddingClasses = {
    none: '',
    sm: 'p-3',
    md: 'p-4'
  } as const;
</script>

<div
  class="ui-card ui-card--pad-{padding} {hoverable ? 'ui-card--hoverable' : ''} rounded-card border border-border-subtle bg-surface transition-colors {hoverable ? 'hover:bg-surface-hover hover:border-border-strong' : ''} {paddingClasses[padding]} {className}"
>
  {@render children()}
</div>
