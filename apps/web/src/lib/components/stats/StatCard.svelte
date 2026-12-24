<script lang="ts">
  import type { Snippet } from 'svelte';
  import Card from '$lib/components/ui/card/Card.svelte';

  interface Props {
    label: string;
    value: string | number;
    hint?: string;
    extra?: Snippet;
  }

  let { label, value, hint, extra }: Props = $props();
</script>

<Card padding="sm" class="stat-card flex flex-col justify-between gap-2">
  <div class="stat-card__header flex items-center justify-between gap-2">
    <span class="stat-card__label text-xs font-medium text-secondary">{label}</span>
    {#if hint}
      <span class="stat-card__hint font-mono tabular-nums text-[11px] text-text-muted">{hint}</span>
    {/if}
  </div>

  <div class="stat-card__body flex items-baseline justify-between gap-2">
    <span class="stat-card__value font-mono tabular-nums text-2xl font-semibold tracking-tight text-primary">
      {value}
    </span>
    {#if extra}
      <div class="stat-card__extra flex items-center gap-1.5">
        {@render extra()}
      </div>
    {/if}
  </div>
</Card>
