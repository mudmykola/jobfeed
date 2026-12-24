import type { JobRecord } from '@jobfeed/shared';
import { describe, expect, it } from 'vitest';
import {
  countTagsFromRows,
  getFeedPriorityTier,
  mergeCrossSourceDuplicates,
  sortJobsForFeed
} from './getJobsList.ts';

function makeJob(overrides: Partial<JobRecord>): JobRecord {
  return {
    id: 1,
    source: 'djinni',
    externalId: 'djinni-1',
    title: 'Lead Frontend Engineer (Vue.js)',
    company: 'United Tech',
    salaryMin: null,
    salaryMax: null,
    currency: null,
    location: 'Віддалено',
    experienceYears: 4,
    tags: ['Vue', 'TypeScript'],
    descriptionSnippet: 'Short snippet',
    fullDescription: 'Short description',
    url: 'https://djinni.co/jobs/1/',
    status: 'new',
    notes: null,
    contact: null,
    appliedAt: null,
    stageUpdatedAt: null,
    publishedAt: new Date('2026-12-23T12:00:00Z'),
    createdAt: new Date('2026-12-23T12:00:00Z'),
    ...overrides
  };
}

describe('mergeCrossSourceDuplicates', () => {
  it('merges same vacancy across Djinni and DOU keeping richer salary, tags, and both links', () => {
    const djinniJob = makeJob({
      id: 1,
      source: 'djinni',
      externalId: 'djinni-10',
      tags: ['Vue', 'TypeScript'],
      url: 'https://djinni.co/jobs/10/'
    });

    const douJob = makeJob({
      id: 2,
      source: 'dou',
      externalId: 'dou-20',
      salaryMin: 4000,
      salaryMax: 5500,
      currency: 'USD',
      tags: ['Vue', 'Vite'],
      fullDescription: 'Much longer full description from DOU RSS feed with all details.',
      url: 'https://jobs.dou.ua/vacancies/20/'
    });

    const merged = mergeCrossSourceDuplicates([djinniJob, douJob]);

    expect(merged).toHaveLength(1);
    const result = merged[0]!;
    expect(result.duplicateSources).toHaveLength(2);
    expect(result.duplicateSources?.map((s) => s.source)).toEqual(['djinni', 'dou']);
    expect(result.salaryMin).toBe(4000);
    expect(result.currency).toBe('USD');
    expect(result.tags).toEqual(expect.arrayContaining(['Vue', 'TypeScript', 'Vite']));
    expect(result.fullDescription).toContain('DOU RSS feed');
  });
});

describe('sortJobsForFeed (3-tier freshness & processed ranking)', () => {
  it('places newest scrape wave at the top, older active in the middle, and applied/rejected at the bottom', () => {
    const now = new Date('2026-12-24T15:00:00Z').getTime();

    const appliedHighScore = makeJob({
      id: 1,
      status: 'applied',
      publishedAt: new Date('2026-12-24T14:50:00Z'),
      createdAt: new Date('2026-12-24T14:50:00Z'),
      relevance: { score: 95, tier: 'high', matchedSkills: ['Vue'], warnings: [] }
    });

    const staleNew = makeJob({
      id: 2,
      status: 'new',
      publishedAt: new Date('2026-12-10T10:00:00Z'),
      createdAt: new Date('2026-12-10T10:00:00Z'),
      relevance: { score: 85, tier: 'high', matchedSkills: ['Vue'], warnings: [] }
    });

    const earlierToday = makeJob({
      id: 3,
      status: 'new',
      publishedAt: new Date('2026-12-24T11:00:00Z'),
      createdAt: new Date('2026-12-24T11:00:00Z'),
      relevance: { score: 70, tier: 'high', matchedSkills: ['Vue'], warnings: [] }
    });

    const latestWave = makeJob({
      id: 4,
      status: 'new',
      publishedAt: new Date('2026-12-23T12:00:00Z'),
      createdAt: new Date('2026-12-24T14:30:00Z'),
      relevance: { score: 65, tier: 'high', matchedSkills: ['Shopify'], warnings: [] }
    });

    expect(getFeedPriorityTier(latestWave, now)).toBe(0);
    expect(getFeedPriorityTier(staleNew, now)).toBe(1);
    expect(getFeedPriorityTier(appliedHighScore, now)).toBe(2);

    const sortedNewest = sortJobsForFeed(
      [appliedHighScore, staleNew, earlierToday, latestWave],
      { sort: 'newest', hasProfile: true, applyTieredRanking: true, nowMs: now }
    );
    expect(sortedNewest.map((j) => j.id)).toEqual([4, 3, 2, 1]);

    const sortedRelevance = sortJobsForFeed(
      [appliedHighScore, staleNew, earlierToday, latestWave],
      { sort: 'relevance', hasProfile: true, applyTieredRanking: true, nowMs: now }
    );
    // Fresh tier (3, 4) still stays above stale (2) and applied (1) even with lower score!
    expect(sortedRelevance.map((j) => j.id)).toEqual([3, 4, 2, 1]);
  });
});

describe('countTagsFromRows', () => {
  it('tallies unique tags per job across active rows', () => {
    const counts = countTagsFromRows([
      { tags: ['Vue', 'TypeScript', 'Vue'] },
      { tags: ['Shopify', 'TypeScript'] },
      { tags: null }
    ]);

    expect(counts).toEqual({
      Vue: 1,
      TypeScript: 2,
      Shopify: 1
    });
  });
});
