<script lang="ts">
  import { getSourceConfig, type SourceSlug } from '@jobfeed/shared';
  import djinniLogo from '$lib/assets/sources/djinni.webp';
  import douLogo from '$lib/assets/sources/dou.webp';
  import happyMondayLogo from '$lib/assets/sources/happymonday.webp';
  import linkedinLogo from '$lib/assets/sources/linkedin.webp';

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

  interface BrandImageMeta {
    src: string;
    ringClass: string;
  }

  const BRAND_IMAGES: Record<string, BrandImageMeta> = {
    djinni: {
      src: djinniLogo,
      ringClass: ''
    },
    dou: {
      src: douLogo,
      ringClass: 'ring-1 ring-white/15'
    },
    happymonday: {
      src: happyMondayLogo,
      ringClass: ''
    },
    linkedin: {
      src: linkedinLogo,
      ringClass: ''
    }
  };

  const brandImage = $derived<BrandImageMeta | null>(BRAND_IMAGES[source] ?? null);

  const sizeClass: Record<SourceLogoSize, string> = {
    xs: 'h-4 w-4',
    sm: 'h-[18px] w-[18px]',
    md: 'h-5 w-5',
    lg: 'h-9 w-9 rounded-control'
  };

  const sizePx: Record<SourceLogoSize, number> = {
    xs: 16,
    sm: 18,
    md: 20,
    lg: 28
  };

  const imgDimension = $derived(sizePx[size]);
</script>

{#snippet mark()}
  {#if brandImage}
    <img
      src={brandImage.src}
      alt=""
      width={imgDimension}
      height={imgDimension}
      loading={size === 'lg' ? 'lazy' : 'eager'}
      decoding="async"
      draggable="false"
      class="h-full w-full rounded-full object-contain {brandImage.ringClass}"
    />
  {:else if source === 'manual'}
    <svg viewBox="0 0 24 24" class="h-full w-full rounded-full" fill="none">
      <rect width="24" height="24" rx="12" fill="#8B5CF6" />
      <path
        d="M18.6 6.2 5.4 11.4c-.6.25-.55 1.1.08 1.28l3.3.95 1.25 3.7c.2.58.95.7 1.32.22l1.82-2.32 3.3 2.4c.5.36 1.2.08 1.32-.53l1.75-9.8c.12-.66-.5-1.2-1.14-.95Z"
        fill="#FFFFFF"
      />
    </svg>
  {:else}
    <svg viewBox="0 0 24 24" class="h-full w-full rounded-full" fill="none">
      <rect width="24" height="24" rx="12" fill="#3F3F46" />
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
    <span class="inline-flex h-7 w-7 items-center justify-center rounded-full">
      {@render mark()}
    </span>
  </span>
{:else}
  <span
    class="source-logo source-logo--{size} source-logo--{source} inline-flex shrink-0 items-center justify-center rounded-full {sizeClass[size]} {className}"
    title={label}
    aria-hidden="true"
  >
    {@render mark()}
  </span>
{/if}
