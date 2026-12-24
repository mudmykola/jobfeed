import type { ActiveTrackerStatus, JobStatus, TrackerStatus, WorkFormat } from '../types/job.ts';
import type { SourceConfig, SourceSlug } from '../types/source.ts';

export const SOURCE_SLUGS: readonly SourceSlug[] = [
  'djinni',
  'dou',
  'happymonday',
  'linkedin'
] as const;

export const ALL_SOURCE_SLUGS: readonly SourceSlug[] = [
  'djinni',
  'dou',
  'happymonday',
  'linkedin',
  'manual'
] as const;

export const DEFAULT_DJINNI_URLS = [
  'https://djinni.co/jobs/?all_keywords=Vue',
  'https://djinni.co/jobs/?all_keywords=Nuxt',
  'https://djinni.co/jobs/?all_keywords=Shopify',
  'https://djinni.co/jobs/?all_keywords=Liquid',
  'https://djinni.co/jobs/?primary_keyword=JavaScript&employment=remote'
].join('\n');

export const DEFAULT_DOU_URLS = [
  'https://jobs.dou.ua/vacancies/feeds/?search=Vue',
  'https://jobs.dou.ua/vacancies/feeds/?search=Nuxt',
  'https://jobs.dou.ua/vacancies/feeds/?search=Shopify',
  'https://jobs.dou.ua/vacancies/feeds/?search=Liquid',
  'https://jobs.dou.ua/vacancies/feeds/?category=Front+End&remote'
].join('\n');

export const DEFAULT_HAPPYMONDAY_URLS = [
  'https://happymonday.jobs/jobs-search/frontend-developer',
  'https://happymonday.jobs/jobs-search/fullstack-developer',
  'https://happymonday.jobs/jobs-search?search=Vue',
  'https://happymonday.jobs/jobs-search?search=Shopify'
].join('\n');

export const DEFAULT_LINKEDIN_URLS = [
  'https://www.linkedin.com/jobs/search/?keywords=Shopify%20Developer&location=European%20Union&f_WT=2&f_TPR=r604800',
  'https://www.linkedin.com/jobs/search/?keywords=Vue%20Nuxt&location=Ukraine&f_WT=2&f_TPR=r604800',
  'https://www.linkedin.com/jobs/search/?keywords=Shopify%20Liquid&location=Ukraine&f_WT=2&f_TPR=r604800'
].join('\n');

export interface SourceQueryPreset {
  label: string;
  url: string;
}

export const SOURCE_QUERY_PRESETS: Record<SourceSlug, readonly SourceQueryPreset[]> = {
  djinni: [
    { label: 'Vue', url: 'https://djinni.co/jobs/?all_keywords=Vue' },
    { label: 'Nuxt', url: 'https://djinni.co/jobs/?all_keywords=Nuxt' },
    { label: 'Shopify', url: 'https://djinni.co/jobs/?all_keywords=Shopify' },
    { label: 'Liquid', url: 'https://djinni.co/jobs/?all_keywords=Liquid' },
    { label: 'JS / Front-End Remote', url: 'https://djinni.co/jobs/?primary_keyword=JavaScript&employment=remote' },
    { label: 'React Remote', url: 'https://djinni.co/jobs/?all_keywords=React&employment=remote' },
    { label: 'Node.js Remote', url: 'https://djinni.co/jobs/?primary_keyword=Node.js&employment=remote' }
  ],
  dou: [
    { label: 'Vue (RSS)', url: 'https://jobs.dou.ua/vacancies/feeds/?search=Vue' },
    { label: 'Nuxt (RSS)', url: 'https://jobs.dou.ua/vacancies/feeds/?search=Nuxt' },
    { label: 'Shopify (RSS)', url: 'https://jobs.dou.ua/vacancies/feeds/?search=Shopify' },
    { label: 'Liquid (RSS)', url: 'https://jobs.dou.ua/vacancies/feeds/?search=Liquid' },
    { label: 'Front End Remote (RSS)', url: 'https://jobs.dou.ua/vacancies/feeds/?category=Front+End&remote' },
    { label: 'React (RSS)', url: 'https://jobs.dou.ua/vacancies/feeds/?search=React' },
    { label: 'Node.js (RSS)', url: 'https://jobs.dou.ua/vacancies/feeds/?category=Node.js' }
  ],
  happymonday: [
    { label: 'Frontend Developer', url: 'https://happymonday.jobs/jobs-search/frontend-developer' },
    { label: 'Fullstack Developer', url: 'https://happymonday.jobs/jobs-search/fullstack-developer' },
    { label: 'Vue', url: 'https://happymonday.jobs/jobs-search?search=Vue' },
    { label: 'Nuxt', url: 'https://happymonday.jobs/jobs-search?search=Nuxt' },
    { label: 'Shopify', url: 'https://happymonday.jobs/jobs-search?search=Shopify' },
    { label: 'Node.js', url: 'https://happymonday.jobs/jobs-search/node-js-developer' },
    { label: 'Software Engineering', url: 'https://happymonday.jobs/jobs-search/software-engineering' }
  ],
  linkedin: [
    {
      label: 'Shopify Dev (EU Remote)',
      url: 'https://www.linkedin.com/jobs/search/?keywords=Shopify%20Developer&location=European%20Union&f_WT=2&f_TPR=r604800'
    },
    {
      label: 'Vue / Nuxt (UA Remote)',
      url: 'https://www.linkedin.com/jobs/search/?keywords=Vue%20Nuxt&location=Ukraine&f_WT=2&f_TPR=r604800'
    },
    {
      label: 'Shopify / Liquid (UA Remote)',
      url: 'https://www.linkedin.com/jobs/search/?keywords=Shopify%20Liquid&location=Ukraine&f_WT=2&f_TPR=r604800'
    },
    {
      label: 'Frontend TypeScript (UA Remote)',
      url: 'https://www.linkedin.com/jobs/search/?keywords=Frontend%20TypeScript&location=Ukraine&f_WT=2&f_TPR=r604800'
    }
  ],
  manual: []
};

export function buildSourceSearchUrl(
  slug: SourceSlug,
  keyword: string,
  options?: { location?: string; period?: '24h' | '7d' }
): string {
  const encoded = encodeURIComponent(keyword.trim());
  if (slug === 'djinni') return `https://djinni.co/jobs/?all_keywords=${encoded}`;
  if (slug === 'dou') return `https://jobs.dou.ua/vacancies/feeds/?search=${encoded}`;
  if (slug === 'happymonday') return `https://happymonday.jobs/jobs-search?search=${encoded}`;
  const location = encodeURIComponent(options?.location?.trim() || 'Ukraine');
  const tpr = options?.period === '24h' ? 'r86400' : 'r604800';
  return `https://www.linkedin.com/jobs/search/?keywords=${encoded}&location=${location}&f_WT=2&f_TPR=${tpr}`;
}

export const SOURCE_CONFIGS: Record<SourceSlug, SourceConfig> = {
  djinni: {
    slug: 'djinni',
    name: 'Djinni',
    defaultBaseUrl: DEFAULT_DJINNI_URLS,
    parserType: 'html',
    colorVar: 'var(--source-djinni)',
    colorHex: '#0ea5e9',
    description: 'Гнучкий мульти-пошук Djinni за обраними технологіями та форматом.'
  },
  dou: {
    slug: 'dou',
    name: 'DOU',
    defaultBaseUrl: DEFAULT_DOU_URLS,
    parserType: 'html',
    colorVar: 'var(--source-dou)',
    colorHex: '#f97316',
    description: 'Офіційні RSS-фіди DOU за категоріями та ключовими словами.'
  },
  happymonday: {
    slug: 'happymonday',
    name: 'Happy Monday',
    defaultBaseUrl: DEFAULT_HAPPYMONDAY_URLS,
    parserType: 'html',
    colorVar: 'var(--source-happymonday)',
    colorHex: '#eab308',
    description: 'Продуктові та міжнародні IT-вакансії на Happy Monday з авто-описом.'
  },
  linkedin: {
    slug: 'linkedin',
    name: 'LinkedIn',
    defaultBaseUrl: DEFAULT_LINKEDIN_URLS,
    parserType: 'html',
    colorVar: 'var(--source-linkedin)',
    colorHex: '#0a66c2',
    description: 'Публічний гостьовий пошук LinkedIn (Remote по Україні та ЄС).'
  },
  manual: {
    slug: 'manual',
    name: 'Вручну',
    defaultBaseUrl: 'https://t.me',
    parserType: 'html',
    colorVar: 'var(--source-manual)',
    colorHex: '#8b5cf6',
    description: 'Вакансії, додані вручну з Telegram, LinkedIn чи прямих контактів.'
  }
};

export const SYNC_INTERVAL_OPTIONS: ReadonlyArray<{ minutes: number; label: string; shortLabel: string }> = [
  { minutes: 60, label: 'Щогодини', shortLabel: '1г' },
  { minutes: 120, label: 'Раз на 2 год', shortLabel: '2г' },
  { minutes: 240, label: 'Раз на 4 год', shortLabel: '4г' },
  { minutes: 360, label: 'Раз на 6 год', shortLabel: '6г' },
  { minutes: 720, label: 'Раз на 12 год', shortLabel: '12г' },
  { minutes: 1440, label: 'Раз на добу', shortLabel: '24г' }
] as const;

export const ALLOWED_SYNC_INTERVALS = new Set<number>(
  SYNC_INTERVAL_OPTIONS.map((opt) => opt.minutes)
);

export function getDefaultSyncInterval(slug: SourceSlug): number {
  if (slug === 'linkedin') return 240;
  if (slug === 'happymonday') return 120;
  return 60;
}

export function getSourceConfig(slug: string): SourceConfig {
  const known = SOURCE_CONFIGS[slug as SourceSlug];
  if (known) return known;
  return {
    slug: slug as SourceSlug,
    name: slug,
    defaultBaseUrl: '',
    parserType: 'html',
    colorVar: 'var(--text-muted)',
    colorHex: '#71717a',
    description: 'Архівне або зовнішнє джерело.'
  };
}

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  new: 'Нові',
  saved: 'Збережені',
  applied: 'Відгукнувся',
  interview: 'Інтервʼю',
  offer: 'Офер',
  rejected: 'Відмова',
  hidden: 'Приховані'
};

export const ACTIVE_TRACKER_STATUSES: readonly ActiveTrackerStatus[] = [
  'saved',
  'applied',
  'interview',
  'offer'
] as const;

export const TRACKER_STATUSES: readonly TrackerStatus[] = [
  'saved',
  'applied',
  'interview',
  'offer',
  'rejected'
] as const;

export const POPULAR_TAGS: readonly string[] = [
  'Vue',
  'Nuxt',
  'Shopify',
  'Liquid',
  'React',
  'TypeScript',
  'Node.js',
  'Tailwind',
  'GraphQL',
  'Cloudflare',
  'E-commerce',
  'Remote'
] as const;

export type StackPresetKind = 'reset' | 'stack' | 'modifier';

export interface StackPreset {
  id: string;
  label: string;
  kind: StackPresetKind;
  tags?: string[];
  workFormat?: WorkFormat;
  minScore?: number | null;
  requiresProfile?: boolean;
}

export const STACK_PRESETS: readonly StackPreset[] = [
  { id: 'all', label: 'Усі', kind: 'reset' },
  { id: 'vue-nuxt', label: 'Vue / Nuxt', kind: 'stack', tags: ['Vue', 'Nuxt'] },
  { id: 'shopify', label: 'Shopify / Liquid', kind: 'stack', tags: ['Shopify', 'Liquid'] },
  { id: 'react', label: 'React', kind: 'stack', tags: ['React'] },
  { id: 'remote', label: 'Тільки Remote', kind: 'modifier', workFormat: 'remote' },
  {
    id: 'top-match',
    label: 'Топ під профіль (50%+)',
    kind: 'modifier',
    minScore: 50,
    requiresProfile: true
  }
] as const;
