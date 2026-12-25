import { describe, expect, it } from 'vitest';
import { PROFILE_PRESETS } from '../../constants/profiles.ts';
import { parseCvText } from './parseCvText.ts';
import { findMatchingStopWord, scoreJobRelevance } from './scoreJobRelevance.ts';

const vueShopifyProfile = PROFILE_PRESETS.find((p) => p.id === 'vue-shopify')!.profile!;
const reactProfile = PROFILE_PRESETS.find((p) => p.id === 'react-next')!.profile!;

describe('scoreJobRelevance (dynamic profiles)', () => {
  it('returns null in neutral mode when no profile is configured', () => {
    const res = scoreJobRelevance(
      {
        title: 'Senior Frontend Developer (Vue 3)',
        company: 'Studio',
        location: 'Віддалено',
        experienceYears: 4,
        tags: ['Vue'],
        descriptionSnippet: 'Vue 3',
        fullDescription: null
      },
      null
    );
    expect(res).toBeNull();
  });

  it('gives high score to Vue/Nuxt/Shopify jobs for Vue+Shopify profile', () => {
    const res = scoreJobRelevance(
      {
        title: 'Senior Frontend Developer (Vue 3 / Nuxt 3)',
        company: 'Product Studio',
        location: 'Віддалено',
        experienceYears: 4,
        tags: ['Vue', 'Nuxt', 'TypeScript', 'Pinia', 'Tailwind'],
        descriptionSnippet: 'Headless e-commerce на Vue 3 Composition API, Nuxt 3, Tailwind.',
        fullDescription: null
      },
      vueShopifyProfile
    );

    expect(res?.score).toBeGreaterThanOrEqual(80);
    expect(res?.tier).toBe('high');
    expect(res?.warnings).toHaveLength(0);
  });

  it('scores React job high for React/B2 profile and does not flag B2 English', () => {
    const res = scoreJobRelevance(
      {
        title: 'Senior React / Next.js Engineer',
        company: 'TechCorp',
        location: 'Remote',
        experienceYears: 4,
        tags: ['React', 'Next.js', 'TypeScript'],
        descriptionSnippet: 'Upper-Intermediate B2 English, React 19, Next.js, GraphQL.',
        fullDescription: null
      },
      reactProfile
    );

    expect(res?.score).toBeGreaterThanOrEqual(80);
    expect(res?.warnings).not.toContain('Англійська B2+/C1');
  });

  it('penalizes stop words and non-dev roles for configured profile', () => {
    const res = scoreJobRelevance(
      {
        title: 'Shopify Project Manager',
        company: 'Agency',
        location: 'Віддалено',
        experienceYears: 3,
        tags: ['Shopify'],
        descriptionSnippet: 'Managing gambling Shopify stores.',
        fullDescription: null
      },
      vueShopifyProfile
    );

    expect(res?.warnings).toContain('Не розробка');
    expect(res?.score).toBeLessThan(35);
  });

  it('catches E-commerce Manager as non-dev and warns on heavy backend full-stack titles', () => {
    const manager = scoreJobRelevance(
      {
        title: 'E-commerce Manager (Shopify), D2C Subscription US',
        company: 'Brand',
        location: 'Віддалено',
        experienceYears: 3,
        tags: ['Shopify', 'E-commerce'],
        descriptionSnippet: 'Managing Shopify store operations and retention.',
        fullDescription: null
      },
      vueShopifyProfile
    );
    expect(manager?.warnings).toContain('Не розробка');
    expect(manager?.score).toBeLessThan(35);

    const pureVue = scoreJobRelevance(
      {
        title: 'Middle/Senior Frontend Developer (Vue 3 / Nuxt)',
        company: 'Studio',
        location: 'Віддалено',
        experienceYears: 4,
        tags: ['Vue', 'Nuxt', 'TypeScript'],
        descriptionSnippet: 'Vue 3, Nuxt, Tailwind.',
        fullDescription: null
      },
      vueShopifyProfile
    );

    const csharpFullstack = scoreJobRelevance(
      {
        title: 'Senior Full-Stack C# / Vue.js Engineer',
        company: 'Outsourcing',
        location: 'Віддалено',
        experienceYears: 4,
        tags: ['Vue', 'TypeScript'],
        descriptionSnippet: 'C#, .NET, Vue 3.',
        fullDescription: null
      },
      vueShopifyProfile
    );

    expect(csharpFullstack?.warnings).toContain('Бекенд у заголовку (C#)');
    expect((pureVue?.score ?? 0)).toBeGreaterThan(csharpFullstack?.score ?? 0);
  });

  it('matches ignore list by word boundary on title, tags, and company without false-matching JavaScript', () => {
    const jsJob = {
      title: 'Senior JavaScript / Vue Developer',
      company: 'GoodStudio',
      tags: ['JavaScript', 'Vue']
    };
    const javaJob = {
      title: 'Senior Java Engineer',
      company: 'GoodStudio',
      tags: ['Java', 'Spring']
    };
    const companyJob = {
      title: 'Frontend Vue Developer',
      company: 'Luxoft',
      tags: ['Vue']
    };

    expect(findMatchingStopWord(jsJob, ['Java'])).toBeNull();
    expect(findMatchingStopWord(javaJob, ['Java'])).toBe('Java');
    expect(findMatchingStopWord(companyJob, ['Luxoft'])).toBe('Luxoft');
    expect(findMatchingStopWord(companyJob, ['luxoft'])).toBe('luxoft');
  });
});

describe('parseCvText', () => {
  it('extracts core skills, experience, remote format, and English level from CV text', () => {
    const parsed = parseCvText(`
      Frontend Developer (Vue.js / Nuxt)
      Remote | 4+ years of experience building headless storefronts with Vue 3, Nuxt 3, Shopify, Liquid, TypeScript, Tailwind CSS, Cloudflare Workers.
      Languages: Ukrainian: Native | English: A2 (Pre-Intermediate)
    `);

    expect(parsed.coreSkills).toEqual(expect.arrayContaining(['Vue', 'Nuxt', 'Shopify', 'Liquid']));
    expect(parsed.secondarySkills).toEqual(expect.arrayContaining(['TypeScript', 'Tailwind', 'Cloudflare']));
    expect(parsed.experienceYears).toBe(4);
    expect(parsed.preferredFormat).toBe('remote');
    expect(parsed.englishLevel).toBe('a2');
  });
});
