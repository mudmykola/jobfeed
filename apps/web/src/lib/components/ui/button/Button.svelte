<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
  type Size = 'sm' | 'md' | 'icon';

  interface Props extends HTMLButtonAttributes {
    variant?: Variant;
    size?: Size;
    children: Snippet;
  }

  let {
    variant = 'secondary',
    size = 'md',
    type = 'button',
    class: className = '',
    children,
    ...rest
  }: Props = $props();

  const variantClasses: Record<Variant, string> = {
    primary:
      'bg-accent text-white border border-accent hover:bg-accent-hover shadow-sm',
    secondary:
      'bg-surface text-primary border border-border-subtle hover:bg-surface-hover hover:border-border-strong',
    ghost:
      'bg-transparent text-secondary border border-transparent hover:bg-surface-hover hover:text-primary',
    danger:
      'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/30 hover:bg-red-500/20'
  };

  const sizeClasses: Record<Size, string> = {
    sm: 'h-8 px-2.5 text-xs gap-1.5',
    md: 'h-9 px-3.5 text-sm gap-2',
    icon: 'h-8 w-8 p-0 justify-center'
  };
</script>

<button
  {type}
  class="ui-button ui-button--{variant} ui-button--{size} inline-flex items-center justify-center rounded-control font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-50 disabled:cursor-not-allowed {variantClasses[variant]} {sizeClasses[size]} {className}"
  {...rest}
>
  {@render children()}
</button>
