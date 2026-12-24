import { PROFILE_PRESETS, type JobRecord } from '@jobfeed/shared';
import { describe, expect, it } from 'vitest';
import { computeTrackerAnalytics } from './getTrackerAnalytics.ts';

const NOW = new Date('2026-12-24T12:00:00Z');
const DAYS_AGO = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

function makeJob(overrides: Partial<JobRecord>): JobRecord {
  return {
    id: 1,
    source: 'djinni',
    externalId: 'djinni-1',
    title: 'Frontend Developer (Vue 3)',
    company: 'TestCo',
    salaryMin: 3000,
    salaryMax: 4000,
    currency: 'USD',
    location: 'Віддалено',
    experienceYears: 3,
    tags: ['Vue', 'TypeScript', 'Docker'],
    descriptionSnippet: 'Vue 3, TypeScript, Docker, English B2 required.',
    fullDescription: null,
    url: 'https://djinni.co/jobs/1/',
    status: 'new',
    notes: null,
    contact: null,
    appliedAt: null,
    stageUpdatedAt: null,
    publishedAt: DAYS_AGO(2),
    createdAt: DAYS_AGO(2),
    ...overrides
  };
}

describe('computeTrackerAnalytics', () => {
  it('computes funnel conversion rates, stale follow-ups (>5d), weekly pace, and market pulse', () => {
    const profile = PROFILE_PRESETS.find((p) => p.id === 'vue-shopify')!.profile!;

    const trackerJobs: JobRecord[] = [
      makeJob({ id: 1, status: 'saved', stageUpdatedAt: DAYS_AGO(1) }),
      makeJob({
        id: 2,
        status: 'applied',
        appliedAt: DAYS_AGO(6),
        stageUpdatedAt: DAYS_AGO(6)
      }),
      makeJob({
        id: 3,
        source: 'manual',
        status: 'interview',
        appliedAt: DAYS_AGO(3),
        stageUpdatedAt: DAYS_AGO(1)
      }),
      makeJob({
        id: 4,
        source: 'dou',
        status: 'rejected',
        appliedAt: DAYS_AGO(2),
        stageUpdatedAt: DAYS_AGO(1)
      })
    ];

    const poolJobs: JobRecord[] = [
      makeJob({
        id: 10,
        title: 'Senior Vue 3 Engineer',
        salaryMin: 3000,
        salaryMax: 4000,
        tags: ['Vue', 'Docker', 'PostgreSQL'],
        descriptionSnippet: 'Vue 3, Docker, PostgreSQL, Upper-Intermediate B2 English.'
      }),
      makeJob({
        id: 11,
        title: 'Shopify Developer',
        salaryMin: 4000,
        salaryMax: 6000,
        tags: ['Shopify', 'Docker', 'Node.js'],
        descriptionSnippet: 'Shopify, Liquid, Docker, Node.js.'
      })
    ];

    const analytics = computeTrackerAnalytics(trackerJobs, poolJobs, profile, NOW);

    expect(analytics.counts).toEqual({
      saved: 1,
      applied: 1,
      interview: 1,
      offer: 0,
      rejected: 1
    });
    expect(analytics.totalSubmitted).toBe(3);
    expect(analytics.responseRate).toBe(67); // 2 of 3
    expect(analytics.interviewRate).toBe(33); // 1 of 3
    expect(analytics.staleCount).toBe(1);
    expect(analytics.staleJobIds).toEqual([2]);
    expect(analytics.weeklyApplied).toBe(3);

    expect(analytics.marketPulse.hasProfile).toBe(true);
    expect(analytics.marketPulse.medianSalaryUsd).toBe(4250);
    expect(analytics.marketPulse.skillGaps[0]?.skill).toBe('Docker');
    expect(analytics.marketPulse.skillGaps[0]?.percent).toBe(100);
    expect(analytics.marketPulse.blockers.some((b) => b.label === 'Англійська B2+/C1')).toBe(true);
  });
});
