<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLSelectAttributes } from 'svelte/elements';

  interface Props extends HTMLSelectAttributes {
    value?: string;
    class?: string;
    children: Snippet;
  }

  let {
    value = $bindable(''),
    class: className = '',
    children,
    ...rest
  }: Props = $props();
</script>

<select
  bind:value
  class="ui-select h-9 w-full rounded-control border border-border-subtle bg-canvas px-2.5 text-sm text-primary transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:border-accent disabled:opacity-50 {className}"
  {...rest}
>
  {@render children()}
</select>
