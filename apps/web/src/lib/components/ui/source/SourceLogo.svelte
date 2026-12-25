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
    wrapperClass: string;
    imgClass: string;
  }

  const BRAND_IMAGES: Record<string, BrandImageMeta> = {
    djinni: {
      src: djinniLogo,
      wrapperClass: 'bg-transparent',
      imgClass: 'h-full w-full object-cover'
    },
    dou: {
      src: douLogo,
      wrapperClass: 'bg-white ring-1 ring-inset ring-black/10',
      imgClass: 'h-full w-full object-contain'
    },
    happymonday: {
      src: happyMondayLogo,
      wrapperClass: 'bg-white ring-1 ring-inset ring-black/10',
      imgClass: 'h-full w-full object-contain p-[1px]'
    },
    linkedin: {
      src: linkedinLogo,
      wrapperClass: 'bg-[#0A66C2]',
      imgClass: 'h-full w-full object-cover scale-[1.82]'
    }
  };

  const brandImage = $derived<BrandImageMeta | null>(BRAND_IMAGES[source] ?? null);

  const sizeClass: Record<SourceLogoSize, string> = {
    xs: 'h-4 w-4 rounded-[4px]',
    sm: 'h-[18px] w-[18px] rounded-[4px]',
    md: 'h-5 w-5 rounded-[5px]',
    lg: 'h-9 w-9 rounded-control'
  };
</script>

{#snippet mark()}
  {#if brandImage}
    <span class="inline-flex h-full w-full items-center justify-center overflow-hidden {brandImage.wrapperClass}">
      <img
        src={brandImage.src}
        alt=""
        loading="lazy"
        decoding="async"
        draggable="false"
        class={brandImage.imgClass}
      />
    </span>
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
    <span class="inline-flex h-7 w-7 items-center justify-center overflow-hidden rounded-[6px]">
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
