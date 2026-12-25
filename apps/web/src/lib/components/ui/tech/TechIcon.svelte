<script lang="ts">
  import { resolveTechIcon } from './techIconRegistry';

  export type TechIconSize = 'xs' | 'sm' | 'md';

  interface Props {
    tag: string;
    size?: TechIconSize;
    class?: string;
  }

  let { tag, size = 'xs', class: className = '' }: Props = $props();

  const icon = $derived(resolveTechIcon(tag));

  const sizeClass: Record<TechIconSize, string> = {
    xs: 'h-3 w-3',
    sm: 'h-3.5 w-3.5',
    md: 'h-4 w-4'
  };
</script>

{#if icon}
  <svg
    viewBox="0 0 24 24"
    fill={icon.color}
    aria-hidden="true"
    class="tech-icon shrink-0 {sizeClass[size]} {className}"
  >
    <path d={icon.path} />
  </svg>
{/if}
