<script lang="ts">
  interface Props {
    variant?: 'line' | 'pill' | 'circle' | 'block';
    delayIndex?: number;
    class?: string;
  }

  let { variant = 'line', delayIndex = 0, class: className = 'h-4 w-full' }: Props = $props();

  const radiusClass = $derived(
    variant === 'circle'
      ? 'rounded-full'
      : variant === 'pill'
        ? 'rounded-full'
        : variant === 'block'
          ? 'rounded-card'
          : 'rounded-md'
  );
</script>

<div
  class="ui-skeleton {radiusClass} {className}"
  style="--sk-delay: {delayIndex * 65}ms"
  aria-hidden="true"
></div>
