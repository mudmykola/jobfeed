<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ArrowUpRight } from 'lucide-svelte';

  interface Props {
    label: string;
    value?: string | number;
    hint?: string;
    hintClass?: string;
    href?: string;
    interactive?: boolean;
    accentColor?: string;
    valueClass?: string;
    icon?: Snippet;
    headerAction?: Snippet;
    valueSlot?: Snippet;
    extra?: Snippet;
    middle?: Snippet;
    footer?: Snippet;
    class?: string;
  }

  let {
    label,
    value,
    hint,
    hintClass = 'text-text-muted',
    href,
    interactive = false,
    accentColor = 'var(--accent)',
    valueClass = '',
    icon,
    headerAction,
    valueSlot,
    extra,
    middle,
    footer,
    class: className = ''
  }: Props = $props();
</script>

{#snippet cardInner(showArrow: boolean)}
  <div class="stat-card__header flex items-center justify-between gap-2">
    <span class="stat-card__label inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-secondary">
      {#if icon}
        <span
          class="stat-card__icon-wrap inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border"
        >
          {@render icon()}
        </span>
      {/if}
      <span class="truncate">{label}</span>
    </span>

    <span class="stat-card__header-right inline-flex shrink-0 items-center gap-1">
      {#if hint}
        <span class="stat-card__hint font-mono tabular-nums text-[11px] transition-colors {hintClass}">
          {hint}
        </span>
      {/if}
      {#if headerAction}
        {@render headerAction()}
      {/if}
      {#if showArrow}
        <ArrowUpRight
          class="stat-card__arrow h-3.5 w-3.5 text-text-muted transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden="true"
        />
      {/if}
    </span>
  </div>

  <div class="stat-card__body flex items-center justify-between gap-2">
    {#if valueSlot}
      <div class="stat-card__value flex min-w-0 items-baseline gap-1 font-mono tabular-nums text-xl font-semibold tracking-tight text-primary sm:text-2xl {valueClass}">
        {@render valueSlot()}
      </div>
    {:else}
      <span
        class="stat-card__value truncate font-mono tabular-nums text-xl font-semibold tracking-tight text-primary sm:text-2xl {valueClass}"
      >
        {value}
      </span>
    {/if}

    {#if extra}
      <div class="stat-card__extra flex shrink-0 items-center gap-1.5">
        {@render extra()}
      </div>
    {/if}
  </div>

  {#if middle}
    <div class="stat-card__middle">
      {@render middle()}
    </div>
  {/if}

  {#if footer}
    <div class="stat-card__footer flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
      {@render footer()}
    </div>
  {/if}
{/snippet}

{#if href}
  <a
    {href}
    class="stat-card stat-card--interactive group flex flex-col justify-between gap-2 rounded-card border border-border-subtle bg-surface px-3.5 py-2.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 {className}"
    style="--stat-accent: {accentColor}"
  >
    {@render cardInner(true)}
  </a>
{:else}
  <div
    class="stat-card {interactive ? 'stat-card--interactive' : ''} flex flex-col justify-between gap-2 rounded-card border border-border-subtle bg-surface px-3.5 py-2.5 transition-all duration-150 {className}"
    style="--stat-accent: {accentColor}"
  >
    {@render cardInner(false)}
  </div>
{/if}
