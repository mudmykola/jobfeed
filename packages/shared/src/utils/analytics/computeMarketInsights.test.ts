import { describe, expect, it } from 'vitest';
import { PROFILE_PRESETS } from '../../constants/profiles.ts';
import type { MarketJobPoint } from '../../types/job.ts';
import {
  computeMarketInsights,
  computePercentile,
  detectWorkFormat
} from './computeMarketInsights.ts';

const NOW_MS = new Date('2026-12-24T16:00:00Z').getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

function makePoint(overrides: Partial<MarketJobPoint>): MarketJobPoint {
  return {
    id: 1,
    source: 'djinni',
    company: 'Acme Corp',
    status: 'new',
    skills: ['Vue', 'TypeScript'],
    salaryUsd: 3500,
    workFormat: 'remote',
    experienceYears: 3,
    relevanceScore: 80,
    warnings: [],
    createdAtMs: NOW_MS - 1 * DAY_MS,
    ...overrides
  };
}

describe('computeMarketInsights', () => {
  it('detects work formats accurately', () => {
    expect(detectWorkFormat('Віддалено')).toBe('remote');
    expect(detectWorkFormat('Київ / Гібрид')).toBe('hybrid');
    expect(detectWorkFormat('Львів, офіс')).toBe('office');
    expect(detectWorkFormat('Україна')).toBe('unknown');
  });

  it('calculates interpolated quartiles cleanly', () => {
    expect(computePercentile([2000, 3000, 4000, 5000], 0.25)).toBe(2750);
    expect(computePercentile([2000, 3000, 4000, 5000], 0.5)).toBe(3500);
    expect(computePercentile([2000, 3000, 4000, 5000], 0.75)).toBe(4250);
  });

  it('aggregates stack salaries, pairs, quartiles, buckets, formats, experience, and filters by slice', () => {
    const profile = PROFILE_PRESETS.find((p) => p.id === 'vue-shopify')!.profile!;

    const points: MarketJobPoint[] = [
      makePoint({
        id: 1,
        source: 'djinni',
        company: 'Nova Tech',
        status: 'applied',
        skills: ['Vue', 'TypeScript', 'Docker'],
        salaryUsd: 3000,
        workFormat: 'remote',
        experienceYears: 3,
        relevanceScore: 85,
        createdAtMs: NOW_MS - 1 * DAY_MS
      }),
      makePoint({
        id: 2,
        source: 'dou',
        company: 'Nova Tech',
        status: 'new',
        skills: ['Vue', 'TypeScript', 'Nuxt'],
        salaryUsd: 4500,
        workFormat: 'hybrid',
        experienceYears: 5,
        relevanceScore: 90,
        createdAtMs: NOW_MS - 2 * DAY_MS
      }),
      makePoint({
        id: 3,
        source: 'linkedin',
        company: 'Shop Studio',
        status: 'new',
        skills: ['Shopify', 'Liquid'],
        salaryUsd: 2000,
        workFormat: 'remote',
        experienceYears: 2,
        relevanceScore: 20,
        warnings: ['Англійська B2+/C1'],
        createdAtMs: NOW_MS - 20 * DAY_MS
      })
    ];

    const all = computeMarketInsights(points, {
      segment: 'all',
      source: 'all',
      period: 'all',
      profile,
      nowMs: NOW_MS
    });

    expect(all.totalInSlice).toBe(3);
    expect(all.quartiles.median).toBe(3000);
    expect(all.quartiles.disclosureRate).toBe(100);
    expect(all.stacks[0]?.skill).toBe('TypeScript');
    expect(all.stacks.find((s) => s.skill === 'Vue')?.medianSalaryUsd).toBe(3750);
    expect(all.stackPairs[0]).toMatchObject({ left: 'TypeScript', right: 'Vue', count: 2 });
    expect(all.topCompanies[0]).toMatchObject({ company: 'Nova Tech', count: 2 });
    expect(all.workFormats.find((f) => f.format === 'remote')?.count).toBe(2);
    expect(all.dailyVolume).toHaveLength(14);

    // Period filter 7d excludes point #3 (20 days ago)
    const last7d = computeMarketInsights(points, {
      segment: 'all',
      source: 'all',
      period: '7d',
      profile,
      nowMs: NOW_MS
    });
    expect(last7d.totalInSlice).toBe(2);

    // Tracker filter keeps only point #1
    const trackerOnly = computeMarketInsights(points, {
      segment: 'tracker',
      source: 'all',
      period: 'all',
      profile,
      nowMs: NOW_MS
    });
    expect(trackerOnly.totalInSlice).toBe(1);
  });
});
