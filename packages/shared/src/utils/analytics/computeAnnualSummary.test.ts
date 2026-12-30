import { describe, expect, it } from 'vitest';
import type { MarketJobPoint } from '../../types/job.ts';
import { computeAnnualSummary } from './computeAnnualSummary.ts';

function makePoint(overrides: Partial<MarketJobPoint> & { id: number }): MarketJobPoint {
  return {
    source: 'djinni',
    title: 'Senior Vue Engineer',
    company: 'AcmeTech',
    status: 'new',
    skipReason: null,
    skippedAtMs: null,
    appliedAtMs: null,
    firstResponseAtMs: null,
    savedAtMs: null,
    saveIntent: null,
    stageUpdatedAtMs: null,
    skills: ['Vue', 'TypeScript'],
    salaryUsd: 4000,
    workFormat: 'remote',
    experienceYears: 4,
    relevanceScore: 80,
    warnings: [],
    createdAtMs: Date.UTC(2026, 5, 10, 12, 0, 0),
    ...overrides
  };
}

describe('computeAnnualSummary', () => {
  const nowMs = Date.UTC(2026, 11, 30, 10, 0, 0);

  it('computes 12-month timeline, salary p25/median/p75, stack gaps, and company rankings', () => {
    const points: MarketJobPoint[] = [
      makePoint({
        id: 1,
        company: 'HighPayCo',
        status: 'interview',
        skills: ['Vue', 'Nuxt', 'GraphQL'],
        salaryUsd: 6000,
        createdAtMs: Date.UTC(2026, 2, 10),
        appliedAtMs: Date.UTC(2026, 2, 11),
        firstResponseAtMs: Date.UTC(2026, 2, 13),
        stageUpdatedAtMs: Date.UTC(2026, 2, 13)
      }),
      makePoint({
        id: 2,
        company: 'HighPayCo',
        status: 'applied',
        skills: ['Vue', 'GraphQL'],
        salaryUsd: 5000,
        createdAtMs: Date.UTC(2026, 2, 15),
        appliedAtMs: nowMs - 2 * 24 * 60 * 60 * 1000,
        stageUpdatedAtMs: Date.UTC(2026, 2, 16)
      }),
      makePoint({
        id: 3,
        company: 'GhostCorp',
        status: 'rejected',
        skipReason: 'ghosting',
        skills: ['React', 'Next.js'],
        salaryUsd: 3000,
        createdAtMs: Date.UTC(2026, 8, 5),
        appliedAtMs: Date.UTC(2026, 8, 6),
        stageUpdatedAtMs: Date.UTC(2026, 8, 20)
      }),
      makePoint({
        id: 4,
        company: 'VolumeLtd',
        status: 'hidden',
        skipReason: 'stack',
        skills: ['React', 'TypeScript'],
        salaryUsd: 3500,
        createdAtMs: Date.UTC(2026, 9, 1),
        skippedAtMs: Date.UTC(2026, 9, 2),
        stageUpdatedAtMs: Date.UTC(2026, 9, 2)
      })
    ];

    const summary = computeAnnualSummary(
      points,
      [{ periodMonth: '2026-01', metricKey: 'stack', count: 14 }],
      {
        year: 2026,
        nowMs,
        profile: {
          coreSkills: ['Vue', 'Nuxt'],
          secondarySkills: ['TypeScript'],
          experienceYears: 4,
          preferredFormat: 'remote',
          englishLevel: 'b2',
          stopWords: []
        }
      }
    );

    expect(summary.year).toBe(2026);
    expect(summary.totals.discovered).toBe(4);
    expect(summary.totals.applied).toBe(3);
    expect(summary.totals.interviews).toBe(1);
    expect(summary.totals.archivedSkips).toBe(14);
    expect(summary.totals.preSkipped).toBe(15);

    expect(summary.monthly).toHaveLength(12);
    expect(summary.monthly[0]?.monthKey).toBe('2026-01');
    expect(summary.monthly[0]?.skipped).toBe(14);
    expect(summary.monthly[2]?.applied).toBe(1);
    expect(summary.monthly[2]?.interviews).toBe(1);
    expect(summary.monthly[2]?.medianSalaryUsd).toBe(5500);

    expect(summary.salary.market.median).toBe(4250);
    expect(summary.salary.applied.median).toBe(5000);
    expect(summary.salary.interviews.median).toBe(6000);

    expect(summary.stacks.topGaps.map((g) => g.skill)).toContain('GraphQL');
    expect(summary.stacks.topGaps.map((g) => g.skill)).toContain('React');

    expect(summary.companies.highestPaying[0]?.company).toBe('HighPayCo');
    expect(summary.companies.mostIgnored[0]?.company).toBe('GhostCorp');
    expect(summary.companies.bestConversion[0]?.company).toBe('HighPayCo');
  });
});
