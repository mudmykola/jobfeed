<script lang="ts">
  interface Props {
    variant?: 'bars' | 'orbit' | 'radar';
    size?: 'xs' | 'sm' | 'md';
    label?: string;
    class?: string;
  }

  let {
    variant = 'orbit',
    size = 'sm',
    label = 'Завантаження…',
    class: className = ''
  }: Props = $props();

  const sizeClass = $derived(
    size === 'xs'
      ? 'brand-loader--xs'
      : size === 'md'
        ? 'brand-loader--md'
        : 'brand-loader--sm'
  );
</script>

<span
  class="brand-loader brand-loader--{variant} {sizeClass} inline-flex shrink-0 items-center justify-center {className}"
  role="status"
  aria-label={label}
>
  {#if variant === 'bars'}
    <span class="brand-loader__bars inline-flex items-end gap-[2px]" aria-hidden="true">
      <span class="brand-loader__bar" style="--bar-i: 0"></span>
      <span class="brand-loader__bar" style="--bar-i: 1"></span>
      <span class="brand-loader__bar" style="--bar-i: 2"></span>
      <span class="brand-loader__bar" style="--bar-i: 3"></span>
    </span>
  {:else if variant === 'radar'}
    <span class="brand-loader__radar relative inline-flex items-center justify-center" aria-hidden="true">
      <span class="brand-loader__radar-ring"></span>
      <span class="brand-loader__radar-ring brand-loader__radar-ring--delayed"></span>
      <span class="brand-loader__radar-core"></span>
      <span class="brand-loader__radar-dot brand-loader__radar-dot--djinni"></span>
      <span class="brand-loader__radar-dot brand-loader__radar-dot--dou"></span>
      <span class="brand-loader__radar-dot brand-loader__radar-dot--hm"></span>
      <span class="brand-loader__radar-dot brand-loader__radar-dot--li"></span>
    </span>
  {:else}
    <span class="brand-loader__orbit relative inline-flex items-center justify-center" aria-hidden="true">
      <span class="brand-loader__orbit-outer"></span>
      <span class="brand-loader__orbit-inner"></span>
    </span>
  {/if}
</span>
