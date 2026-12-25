<script lang="ts">
  import { page } from '$app/state';
  import { useI18n } from '$lib/i18n';
  import { buildSeoMeta } from '$lib/utils/seo/buildSeoMeta';

  interface Props {
    origin: string;
    title: string;
    description: string;
    noindex?: boolean;
    jsonLd?: Record<string, unknown> | null;
  }

  let { origin, title, description, noindex = false, jsonLd = null }: Props = $props();
  const i18n = useI18n();

  const meta = $derived(
    buildSeoMeta({
      origin,
      pathname: page.url.pathname,
      searchParams: page.url.searchParams,
      title,
      description,
      noindex,
      jsonLd
    })
  );

  const ogLocale = $derived(i18n.locale === 'en' ? 'en_US' : meta.ogLocale);
</script>

<svelte:head>
  <title>{meta.title}</title>
  <meta name="description" content={meta.description} />
  <meta name="robots" content={meta.robots} />
  <link rel="canonical" href={meta.canonical} />

  <meta property="og:site_name" content={meta.ogSiteName} />
  <meta property="og:locale" content={ogLocale} />
  <meta property="og:type" content={meta.ogType} />
  <meta property="og:title" content={meta.ogTitle} />
  <meta property="og:description" content={meta.ogDescription} />
  <meta property="og:url" content={meta.ogUrl} />
  <meta property="og:image" content={meta.ogImage} />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content={meta.ogImageAlt} />

  <meta name="twitter:card" content={meta.twitterCard} />
  <meta name="twitter:title" content={meta.ogTitle} />
  <meta name="twitter:description" content={meta.ogDescription} />
  <meta name="twitter:image" content={meta.ogImage} />

  {#if meta.jsonLdScript}
    {@html `<script type="application/ld+json">${meta.jsonLdScript}</script>`}
  {/if}
</svelte:head>
