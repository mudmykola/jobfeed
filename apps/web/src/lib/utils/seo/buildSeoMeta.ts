import { AUTHOR_PROFILE } from '../../config/authorProfile.ts';

export interface SeoMetaInput {
  origin: string;
  pathname: string;
  searchParams?: URLSearchParams | null;
  title: string;
  description: string;
  noindex?: boolean;
  ogImagePath?: string;
  ogImageAlt?: string;
  jsonLd?: Record<string, unknown> | null;
}

export interface ResolvedSeoMeta {
  title: string;
  description: string;
  canonical: string;
  robots: string;
  ogTitle: string;
  ogDescription: string;
  ogUrl: string;
  ogImage: string;
  ogImageAlt: string;
  ogType: 'website';
  ogLocale: 'uk_UA';
  ogSiteName: 'JobFeed';
  twitterCard: 'summary_large_image';
  jsonLdScript: string | null;
}

const FILTER_OR_PRIVATE_PARAMS = new Set([
  'syncKey',
  'syncError',
  'q',
  'sources',
  'tags',
  'tagMode',
  'experienceMax',
  'workFormat',
  'salaryMin',
  'status',
  'sort',
  'minScore',
  'since',
  'showShielded',
  'page',
  'pageSize',
  'tab',
  'period'
]);

export function normalizeSiteOrigin(rawOrigin: string): string {
  const trimmed = rawOrigin.trim();
  if (!trimmed) return 'https://jobfeed.pp.ua';
  return trimmed.replace(/\/+$/, '');
}

/**
 * Якщо користувач або бот зайшов через старий `*.workers.dev` URL,
 * повертає канонічний URL на основному домені для 301-редіректу (зі збереженням path + query).
 */
export function resolveWorkersDevRedirect(
  url: URL,
  canonicalOrigin?: string | null
): string | null {
  if (!url.hostname.toLowerCase().endsWith('.workers.dev')) {
    return null;
  }

  const targetOrigin = normalizeSiteOrigin(canonicalOrigin ?? '');
  try {
    const parsedTarget = new URL(targetOrigin);
    if (parsedTarget.hostname.toLowerCase() === url.hostname.toLowerCase()) {
      return null;
    }
  } catch {
    return null;
  }

  return `${targetOrigin}${url.pathname}${url.search}`;
}

export function buildCanonicalUrl(origin: string, pathname: string): string {
  const base = normalizeSiteOrigin(origin);
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const normalizedPath = cleanPath === '/' ? '/' : cleanPath.replace(/\/+$/, '');
  return `${base}${normalizedPath}`;
}

export function hasNonCanonicalQuery(searchParams?: URLSearchParams | null): boolean {
  if (!searchParams) return false;
  for (const [key, val] of searchParams.entries()) {
    if (!val.trim()) continue;
    if (key === 'page' && val.trim() === '1') continue;
    if (FILTER_OR_PRIVATE_PARAMS.has(key)) return true;
  }
  return false;
}

export function serializeJsonLd(data: Record<string, unknown> | null | undefined): string | null {
  if (!data) return null;
  // Захист від закриття тегу </script> всередині JSON-LD
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function buildHomeJsonLd(origin: string, activeJobsCount: number): Record<string, unknown> {
  const base = normalizeSiteOrigin(origin);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': `${base}/#author`,
        name: AUTHOR_PROFILE.nameEn,
        alternateName: AUTHOR_PROFILE.nameUk,
        url: AUTHOR_PROFILE.websiteUrl,
        image: `${base}/author-avatar.jpg`,
        jobTitle: 'Front-End & Full-Stack Engineer',
        knowsAbout: [
          'Vue.js',
          'Nuxt',
          'SvelteKit',
          'TypeScript',
          'Shopify',
          'Cloudflare Workers'
        ],
        sameAs: [
          AUTHOR_PROFILE.linkedinUrl,
          AUTHOR_PROFILE.githubUrl,
          AUTHOR_PROFILE.telegramUrl
        ]
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        url: `${base}/`,
        name: 'JobFeed',
        author: { '@id': `${base}/#author` },
        description:
          'Агрегатор IT-вакансій із Djinni, DOU, Happy Monday та LinkedIn із динамічним скорингом під профіль кандидата, Шортлистом і Bento-аналітикою.',
        inLanguage: 'uk',
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${base}/?q={search_term_string}`
          },
          'query-input': 'required name=search_term_string'
        }
      },
      {
        '@type': 'WebApplication',
        '@id': `${base}/#app`,
        name: 'JobFeed',
        url: `${base}/`,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        inLanguage: 'uk',
        author: { '@id': `${base}/#author` },
        creator: { '@id': `${base}/#author` },
        description:
          activeJobsCount > 0
            ? `Розумна стрічка та Bento-дашборд IT-вакансій (${activeJobsCount}+ активних позицій із Djinni, DOU, Happy Monday та LinkedIn).`
            : 'Розумна стрічка та Bento-дашборд IT-вакансій із Djinni, DOU, Happy Monday та LinkedIn.',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD'
        }
      }
    ]
  };
}

export function buildSeoMeta(input: SeoMetaInput): ResolvedSeoMeta {
  const base = normalizeSiteOrigin(input.origin);
  const canonical = buildCanonicalUrl(base, input.pathname);
  const shouldNoindex = Boolean(input.noindex || hasNonCanonicalQuery(input.searchParams));
  const ogImagePath = input.ogImagePath ?? '/og-image.jpg';
  const ogImage = ogImagePath.startsWith('http') ? ogImagePath : `${base}${ogImagePath}`;

  return {
    title: input.title,
    description: input.description,
    canonical,
    robots: shouldNoindex ? 'noindex, nofollow' : 'index, follow',
    ogTitle: input.title,
    ogDescription: input.description,
    ogUrl: canonical,
    ogImage,
    ogImageAlt: input.ogImageAlt ?? 'JobFeed — Розумний агрегатор і Bento-дашборд IT-вакансій',
    ogType: 'website',
    ogLocale: 'uk_UA',
    ogSiteName: 'JobFeed',
    twitterCard: 'summary_large_image',
    jsonLdScript: shouldNoindex ? null : serializeJsonLd(input.jsonLd)
  };
}
