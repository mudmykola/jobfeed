<script lang="ts">
  import { getSourceConfig, type SourceSlug } from '@jobfeed/shared';

  export type SourceLogoSize = 'xs' | 'sm' | 'md' | 'lg';

  interface Props {
    source: SourceSlug | string;
    size?: SourceLogoSize;
    title?: string;
    class?: string;
  }

  let { source, size = 'sm', title, class: className = '' }: Props = $props();

  const config = $derived(getSourceConfig(source));
  const label = $derived(title ?? config.name);

  const sizeClass: Record<SourceLogoSize, string> = {
    xs: 'h-3.5 w-3.5 rounded-[4px]',
    sm: 'h-4 w-4 rounded-[4px]',
    md: 'h-5 w-5 rounded-[5px]',
    lg: 'h-9 w-9 rounded-control'
  };
</script>

{#snippet mark()}
  {#if source === 'linkedin'}
    <svg viewBox="0 0 24 24" class="h-full w-full" fill="none">
      <rect width="24" height="24" rx="5" fill="#0A66C2" />
      <circle cx="7.2" cy="7.3" r="1.55" fill="#FFFFFF" />
      <rect x="5.8" y="10.2" width="2.8" height="8.4" rx="0.5" fill="#FFFFFF" />
      <path
        d="M11 10.2h2.65v1.2h.04c.42-.76 1.38-1.45 2.74-1.45 2.48 0 3.57 1.48 3.57 3.92v4.73h-2.8v-4.2c0-1.1-.35-1.92-1.45-1.92-1.08 0-1.65.72-1.65 1.88v4.24H11v-8.4Z"
        fill="#FFFFFF"
      />
    </svg>
  {:else if source === 'djinni'}
    <svg viewBox="0 0 24 24" class="h-full w-full" fill="none">
      <rect width="24" height="24" rx="5" fill="#0EA5E9" />
      <path
        d="M15.4 5.5v13h-2.55v-1.25c-.78.92-1.88 1.45-3.2 1.45-2.75 0-4.75-2.12-4.75-4.95s2-4.95 4.75-4.95c1.32 0 2.42.52 3.2 1.42V5.5h2.55Zm-5.25 5.65c-1.45 0-2.5 1.1-2.5 2.6s1.05 2.6 2.5 2.6 2.5-1.1 2.5-2.6-1.05-2.6-2.5-2.6Z"
        fill="#FFFFFF"
      />
      <circle cx="18.6" cy="7.2" r="1.6" fill="#E0F2FE" />
    </svg>
  {:else if source === 'dou'}
    <svg viewBox="0 0 24 24" class="h-full w-full" fill="none">
      <rect width="24" height="24" rx="5" fill="#F97316" />
      <path
        d="M3.2 8.2h2.55c1.9 0 3.15 1.35 3.15 3.8s-1.25 3.8-3.15 3.8H3.2V8.2Zm2.4 5.95c.95 0 1.5-.72 1.5-2.15s-.55-2.15-1.5-2.15h-.65v4.3h.65Z"
        fill="#FFFFFF"
      />
      <path
        d="M12.45 15.95c-1.95 0-3.15-1.45-3.15-3.95s1.2-3.95 3.15-3.95 3.15 1.45 3.15 3.95-1.2 3.95-3.15 3.95Zm0-1.75c.85 0 1.35-.8 1.35-2.2s-.5-2.2-1.35-2.2-1.35.8-1.35 2.2.5 2.2 1.35 2.2Z"
        fill="#FFFFFF"
      />
      <path
        d="M16.2 8.2h1.75v4.65c0 .9.35 1.35 1 1.35s1-.45 1-1.35V8.2h1.75v4.75c0 1.95-1.05 3-2.75 3s-2.75-1.05-2.75-3V8.2Z"
        fill="#FFFFFF"
      />
    </svg>
  {:else if source === 'happymonday'}
    <svg viewBox="0 0 24 24" class="h-full w-full" fill="none">
      <rect width="24" height="24" rx="5" fill="#FACC15" />
      <path
        d="M4.8 7h2.1v3.2h2.8V7h2.1v8.2H9.7v-3.1H6.9v3.1H4.8V7Zm8.4 0h2.15l1.55 3.7L18.45 7h2.15v8.2h-1.95v-4.6l-1.3 3.1h-.9l-1.3-3.1v4.6H13.2V7Z"
        fill="#18181B"
      />
      <path
        d="M7.4 17.6c1.35 1.35 3.05 2 4.6 2s3.25-.65 4.6-2"
        stroke="#18181B"
        stroke-width="1.8"
        stroke-linecap="round"
      />
    </svg>
  {:else if source === 'manual'}
    <svg viewBox="0 0 24 24" class="h-full w-full" fill="none">
      <rect width="24" height="24" rx="5" fill="#8B5CF6" />
      <path
        d="M18.6 6.2 5.4 11.4c-.6.25-.55 1.1.08 1.28l3.3.95 1.25 3.7c.2.58.95.7 1.32.22l1.82-2.32 3.3 2.4c.5.36 1.2.08 1.32-.53l1.75-9.8c.12-.66-.5-1.2-1.14-.95Z"
        fill="#FFFFFF"
      />
    </svg>
  {:else}
    <svg viewBox="0 0 24 24" class="h-full w-full" fill="none">
      <rect width="24" height="24" rx="5" fill="#3F3F46" />
      <circle cx="12" cy="12" r="5" stroke="#E4E4E7" stroke-width="1.8" />
    </svg>
  {/if}
{/snippet}

{#if size === 'lg'}
  <span
    class="source-logo source-logo--lg source-logo--{source} inline-flex shrink-0 items-center justify-center border transition-all duration-200 {sizeClass.lg} {className}"
    style="--src-color: {config.colorVar}"
    title={label}
    aria-hidden="true"
  >
    <span class="inline-flex h-5 w-5 items-center justify-center overflow-hidden rounded-[5px]">
      {@render mark()}
    </span>
  </span>
{:else}
  <span
    class="source-logo source-logo--{size} source-logo--{source} inline-flex shrink-0 items-center justify-center overflow-hidden shadow-xs {sizeClass[size]} {className}"
    title={label}
    aria-hidden="true"
  >
    {@render mark()}
  </span>
{/if}
