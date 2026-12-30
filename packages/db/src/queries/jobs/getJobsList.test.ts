import type { JobRecord } from '@jobfeed/shared';
import { describe, expect, it } from 'vitest';
import {
  countTagsFromRows,
  getFeedPriorityTier,
  mergeCrossSourceDuplicates,
  sortJobsForFeed,
  summarizeActiveJobsForStats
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

  it('does not falsely merge distinct companies sharing a generic first word and merges legal-suffix variants', () => {
    const smartTech = makeJob({
      id: 1,
      source: 'djinni',
      externalId: 'djinni-101',
      company: 'Smart Tech',
      title: 'Senior Frontend Developer'
    });

    const smartSolutions = makeJob({
      id: 2,
      source: 'dou',
      externalId: 'dou-102',
      company: 'Smart Solutions',
      title: 'Senior Frontend Developer'
    });

    const smartTechLtd = makeJob({
      id: 3,
      source: 'linkedin',
      externalId: 'li-103',
      company: 'Smart Tech LLC',
      title: 'Senior Frontend Developer'
    });

    const merged = mergeCrossSourceDuplicates([smartTech, smartSolutions, smartTechLtd]);
    expect(merged).toHaveLength(2);
    expect(merged[0]?.duplicateSources?.map((s) => s.source)).toEqual(['djinni', 'linkedin']);
    expect(merged[1]?.company).toBe('Smart Solutions');
  });
});

describe('sortJobsForFeed (4-tier freshness, shortlist & processed ranking)', () => {
  it('places fresh new first, stale new second, shortlist third (prioritized), and processed last', () => {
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

    const savedNormal = makeJob({
      id: 5,
      status: 'saved',
      savedAt: new Date('2026-12-24T14:40:00Z'),
      publishedAt: new Date('2026-12-24T14:40:00Z'),
      createdAt: new Date('2026-12-24T14:40:00Z'),
      relevance: { score: 99, tier: 'high', matchedSkills: ['Vue'], warnings: [] }
    });

    const savedTop = makeJob({
      id: 6,
      status: 'saved',
      saveIntent: 'top',
      savedAt: new Date('2026-12-23T10:00:00Z'),
      publishedAt: new Date('2026-12-23T10:00:00Z'),
      createdAt: new Date('2026-12-23T10:00:00Z'),
      relevance: { score: 80, tier: 'high', matchedSkills: ['Vue'], warnings: [] }
    });

    expect(getFeedPriorityTier(latestWave, now)).toBe(0);
    expect(getFeedPriorityTier(staleNew, now)).toBe(1);
    expect(getFeedPriorityTier(savedNormal, now)).toBe(2);
    expect(getFeedPriorityTier(appliedHighScore, now)).toBe(3);

    const sortedNewest = sortJobsForFeed(
      [appliedHighScore, savedNormal, staleNew, earlierToday, savedTop, latestWave],
      { sort: 'newest', hasProfile: true, applyTieredRanking: true, nowMs: now }
    );
    // Tier 0 (4, 3) -> Tier 1 (2) -> Tier 2 saved with Top first (6, 5) -> Tier 3 applied (1)
    expect(sortedNewest.map((j) => j.id)).toEqual([4, 3, 2, 6, 5, 1]);

    const sortedRelevance = sortJobsForFeed(
      [appliedHighScore, savedNormal, staleNew, earlierToday, latestWave],
      { sort: 'relevance', hasProfile: true, applyTieredRanking: true, nowMs: now }
    );
    // Fresh new (3, 4) -> stale new (2) -> saved (5, even with 99% score) -> applied (1)
    expect(sortedRelevance.map((j) => j.id)).toEqual([3, 4, 2, 5, 1]);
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

describe('summarizeActiveJobsForStats', () => {
  it('computes source breakdown, tracker funnel, 7-day trend, and USD median salary', () => {
    const now = new Date('2026-12-24T18:00:00Z').getTime();

    const summary = summarizeActiveJobsForStats(
      [
        {
          source: 'djinni',
          status: 'saved',
          tags: ['Vue', 'Nuxt'],
          salaryMin: 3000,
          salaryMax: 4000,
          currency: 'USD',
          createdAt: new Date('2026-12-24T12:00:00Z')
        },
        {
          source: 'dou',
          status: 'applied',
          tags: ['Vue'],
          salaryMin: 4000,
          salaryMax: 5000,
          currency: 'USD',
          createdAt: new Date('2026-12-23T19:00:00Z'),
          appliedAt: new Date('2026-12-24T09:00:00Z')
        },
        {
          source: 'linkedin',
          status: 'interview',
          tags: ['Shopify'],
          salaryMin: 82000,
          salaryMax: 82000,
          currency: 'UAH',
          createdAt: new Date('2026-12-20T10:00:00Z')
        },
        {
          source: 'happymonday',
          status: 'new',
          tags: ['TypeScript'],
          salaryMin: null,
          salaryMax: null,
          currency: null,
          createdAt: new Date('2026-12-10T10:00:00Z')
        }
      ],
      now
    );

    expect(summary.total).toBe(4);
    expect(summary.addedLast24h).toBe(2);
    expect(summary.savedCount).toBe(3);
    expect(summary.trackerBreakdown).toEqual({
      saved: 1,
      applied: 1,
      interview: 1,
      offer: 0
    });
    expect(summary.bySource).toEqual({
      djinni: 1,
      dou: 1,
      happymonday: 1,
      linkedin: 1,
      manual: 0
    });
    // Day buckets: Dec 18..24 -> index 2 (Dec 20)=1, index 5 (Dec 23)=1, index 6 (Dec 24)=1
    expect(summary.dailyTrend).toEqual([0, 0, 1, 0, 0, 1, 1]);
    expect(summary.calendarByDay?.['2026-12-24']).toEqual({ jobs: 1, applied: 1 });
    expect(summary.calendarByDay?.['2026-12-23']).toEqual({ jobs: 1, applied: 0 });
    expect(summary.calendarByDay?.['2026-12-10']).toEqual({ jobs: 1, applied: 0 });
    // USD samples: 2000 (82k UAH / 41), 3500, 4500 -> median = 3500
    expect(summary.salarySampleCount).toBe(3);
    expect(summary.medianSalaryUsd).toBe(3500);
  });
});
