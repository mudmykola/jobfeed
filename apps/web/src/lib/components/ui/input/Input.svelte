<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';

  interface Props extends HTMLInputAttributes {
    value?: string | number;
    class?: string;
  }

  let {
    value = $bindable(''),
    class: className = '',
    ...rest
  }: Props = $props();
</script>

<input
  bind:value
  class="ui-input h-9 w-full rounded-control border border-border-subtle bg-canvas px-3 text-sm text-primary placeholder:text-text-muted transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:border-accent disabled:opacity-50 {className}"
  {...rest}
/>
