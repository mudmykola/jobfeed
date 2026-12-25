import type { ProfilePreset } from '../types/profile.ts';

export const PROFILE_COOKIE_NAME = 'jobfeed_profile';
export const WORKSPACE_COOKIE_NAME = 'jobfeed_ws';

export const AVAILABLE_SKILLS: readonly string[] = [
  'Vue',
  'Nuxt',
  'Shopify',
  'Liquid',
  'React',
  'Next.js',
  'Svelte',
  'Angular',
  'TypeScript',
  'JavaScript',
  'Pinia',
  'Tailwind',
  'SCSS',
  'Node.js',
  'Python',
  'PHP',
  'Laravel',
  'Go',
  'GraphQL',
  'PostgreSQL',
  'Cloudflare',
  'Docker',
  'E-commerce',
  'Amplitude',
  'GA4',
  'WebSockets',
  'Vite'
] as const;

export const DEFAULT_STOP_WORDS: readonly string[] = [
  'gambling',
  'casino',
  'arbitrage',
  'арбітраж',
  'медіабаїнг',
  'військовий контракт',
  'мобілізація'
] as const;

export const PROFILE_PRESETS: readonly ProfilePreset[] = [
  {
    id: 'neutral',
    label: 'Без профілю (усі)',
    description: 'Нейтральна стрічка без персонального скорингу та попереджень.',
    profile: null
  },
  {
    id: 'vue-shopify',
    label: 'Vue / Nuxt + Shopify',
    description: 'Vue 3, Nuxt, Shopify, Liquid, TypeScript, Tailwind, Remote, EN A2.',
    profile: {
      name: 'Vue / Nuxt + Shopify',
      coreSkills: ['Vue', 'Nuxt', 'Shopify', 'Liquid'],
      secondarySkills: [
        'TypeScript',
        'JavaScript',
        'Pinia',
        'Tailwind',
        'SCSS',
        'GraphQL',
        'Cloudflare',
        'E-commerce',
        'Amplitude',
        'GA4'
      ],
      experienceYears: 4,
      preferredFormat: 'remote',
      englishLevel: 'a2',
      shields: {
        gamblingScam: 'hide',
        excludeLead: 'warn',
        excludeJunior: 'off',
        languageMismatch: 'warn'
      },
      stopWords: [
        'gambling',
        'casino',
        'arbitrage',
        'арбітраж',
        'медіабаїнг',
        'Project Manager',
        'E-commerce Manager',
        'Growth Manager',
        'військовий',
        'military',
        'бригада',
        'ЗСУ',
        'НГУ'
      ]
    }
  },
  {
    id: 'react-next',
    label: 'React / Next.js',
    description: 'React, Next.js, TypeScript, Tailwind, GraphQL, Remote.',
    profile: {
      name: 'React / Next.js',
      coreSkills: ['React', 'Next.js', 'TypeScript'],
      secondarySkills: ['JavaScript', 'Tailwind', 'GraphQL', 'Vite', 'Node.js'],
      experienceYears: 3,
      preferredFormat: 'remote',
      englishLevel: 'b2',
      shields: {
        gamblingScam: 'hide',
        excludeLead: 'warn',
        excludeJunior: 'off',
        languageMismatch: 'warn'
      },
      stopWords: ['gambling', 'arbitrage']
    }
  },
  {
    id: 'fullstack-ts',
    label: 'Full-Stack TS',
    description: 'TypeScript, Node.js, React/Vue/Svelte, PostgreSQL, Cloudflare.',
    profile: {
      name: 'Full-Stack TS',
      coreSkills: ['TypeScript', 'Node.js', 'PostgreSQL'],
      secondarySkills: ['React', 'Vue', 'Svelte', 'Cloudflare', 'Docker', 'GraphQL'],
      experienceYears: 4,
      preferredFormat: 'remote',
      englishLevel: 'b2',
      shields: {
        gamblingScam: 'hide',
        excludeLead: 'warn',
        excludeJunior: 'off',
        languageMismatch: 'warn'
      },
      stopWords: ['gambling', 'arbitrage']
    }
  }
] as const;
