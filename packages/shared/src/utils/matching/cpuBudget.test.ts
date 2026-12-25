import { describe, expect, it } from 'vitest';
import { PROFILE_PRESETS } from '../../constants/profiles.ts';
import {
  computePrecomputedRedFlagMeta,
  detectAllJobRedFlags
} from './detectJobRedFlags.ts';
import { extractJobSkills } from './extractJobSkills.ts';
import { scoreJobRelevance } from './scoreJobRelevance.ts';

const vueShopifyProfile = PROFILE_PRESETS.find((p) => p.id === 'vue-shopify')!.profile!;

describe('Cloudflare Worker CPU budget regression guard', () => {
  it('scores and resolves precomputed red flags for 300 jobs well within CPU budget', () => {
    const longDesc =
      'We are looking for a Frontend Engineer with Vue 3, TypeScript, Nuxt, Shopify Liquid, GraphQL, Tailwind CSS, Pinia, Vite, and English B1+ communication. '.repeat(
        12
      );

    const rawJobs = Array.from({ length: 300 }, (_, i) => ({
      title:
        i % 7 === 0
          ? 'Frontend Team Lead (React / Next.js)'
          : 'Middle Frontend Developer (Vue 3 / Shopify)',
      company: i % 15 === 0 ? 'CasinoSoft' : `Product Studio ${i}`,
      location: 'Віддалено',
      experienceYears: 4,
      tags: ['Vue', 'TypeScript', 'Shopify'],
      descriptionSnippet: longDesc.slice(0, 260),
      fullDescription: longDesc
    }));

    // 1-item warmup so JIT compilation noise under parallel Vitest workers is excluded
    computePrecomputedRedFlagMeta(rawJobs[0]!);
    extractJobSkills(rawJobs[0]!);

    // Scrape-time precomputation (300 jobs)
    const tMeta0 = performance.now();
    const enrichedJobs = rawJobs.map((job) => ({
      ...job,
      redFlagMeta: computePrecomputedRedFlagMeta(job),
      extractedSkills: extractJobSkills(job)
    }));
    const metaMs = performance.now() - tMeta0;

    detectAllJobRedFlags(enrichedJobs[0]!, vueShopifyProfile);
    scoreJobRelevance(enrichedJobs[0]!, vueShopifyProfile);

    // Read-time HTTP hot path (300 jobs with precomputed redFlagMeta)
    const tFlags0 = performance.now();
    for (const job of enrichedJobs) {
      detectAllJobRedFlags(job, vueShopifyProfile);
    }
    const flagsMs = performance.now() - tFlags0;

    const tScore0 = performance.now();
    for (const job of enrichedJobs) {
      scoreJobRelevance(job, vueShopifyProfile);
    }
    const scoreMs = performance.now() - tScore0;

    // Ceilings safe under parallel Vitest load while still catching any ICU /iu regex regression
    expect(flagsMs).toBeLessThan(20);
    expect(scoreMs).toBeLessThan(80);
    expect(metaMs).toBeLessThan(90);
  });
});
