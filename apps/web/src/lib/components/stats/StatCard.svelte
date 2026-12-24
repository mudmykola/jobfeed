<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ArrowUpRight } from 'lucide-svelte';

  interface Props {
    label: string;
    value: string | number;
    hint?: string;
    href?: string;
    accentColor?: string;
    valueClass?: string;
    icon?: Snippet;
    extra?: Snippet;
    footer?: Snippet;
    class?: string;
  }

  let {
    label,
    value,
    hint,
    href,
    accentColor = 'var(--accent-primary)',
    valueClass = '',
    icon,
    extra,
    footer,
    class: className = ''
  }: Props = $props();
</script>

{#if href}
  <a
    {href}
    class="stat-card stat-card--interactive group flex flex-col justify-between gap-2 rounded-card border border-border-subtle bg-surface px-3.5 py-2.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 {className}"
    style="--stat-accent: {accentColor}"
  >
    <div class="stat-card__header flex items-center justify-between gap-2">
      <span class="stat-card__label inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-secondary">
        {#if icon}
          <span class="stat-card__icon inline-flex shrink-0 items-center justify-center">
            {@render icon()}
          </span>
        {/if}
        <span class="truncate">{label}</span>
      </span>

      <span class="stat-card__header-right inline-flex shrink-0 items-center gap-1">
        {#if hint}
          <span class="stat-card__hint font-mono tabular-nums text-[11px] text-text-muted">{hint}</span>
        {/if}
        <ArrowUpRight
          class="stat-card__arrow h-3.5 w-3.5 text-text-muted transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden="true"
        />
      </span>
    </div>

    <div class="stat-card__body flex items-center justify-between gap-2">
      <span
        class="stat-card__value font-mono tabular-nums text-xl font-semibold tracking-tight text-primary sm:text-2xl {valueClass}"
      >
        {value}
      </span>
      {#if extra}
        <div class="stat-card__extra flex shrink-0 items-center gap-1.5">
          {@render extra()}
        </div>
      {/if}
    </div>

    {#if footer}
      <div class="stat-card__footer flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
        {@render footer()}
      </div>
    {/if}
  </a>
{:else}
  <div
    class="stat-card flex flex-col justify-between gap-2 rounded-card border border-border-subtle bg-surface px-3.5 py-2.5 transition-all duration-150 {className}"
    style="--stat-accent: {accentColor}"
  >
    <div class="stat-card__header flex items-center justify-between gap-2">
      <span class="stat-card__label inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-secondary">
        {#if icon}
          <span class="stat-card__icon inline-flex shrink-0 items-center justify-center">
            {@render icon()}
          </span>
        {/if}
        <span class="truncate">{label}</span>
      </span>

      {#if hint}
        <span class="stat-card__hint shrink-0 font-mono tabular-nums text-[11px] text-text-muted">
          {hint}
        </span>
      {/if}
    </div>

    <div class="stat-card__body flex items-center justify-between gap-2">
      <span
        class="stat-card__value font-mono tabular-nums text-xl font-semibold tracking-tight text-primary sm:text-2xl {valueClass}"
      >
        {value}
      </span>
      {#if extra}
        <div class="stat-card__extra flex shrink-0 items-center gap-1.5">
          {@render extra()}
        </div>
      {/if}
    </div>

    {#if footer}
      <div class="stat-card__footer flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
        {@render footer()}
      </div>
    {/if}
  </div>
{/if}
