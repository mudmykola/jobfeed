import { describe, expect, it } from 'vitest';
import { createDb } from '../../client/createDb.ts';
import { jobs } from '../../schema/jobs.ts';
import { retentionRollups } from '../../schema/retentionRollups.ts';
import { sources } from '../../schema/sources.ts';
import { userJobStates } from '../../schema/userJobStates.ts';
import { workspaces } from '../../schema/workspaces.ts';
import { createInMemoryD1 } from '../../testing/createInMemoryD1.ts';
import { getTrackerAnnualSummary } from './getTrackerAnnualSummary.ts';

describe('getTrackerAnnualSummary (D1 integration)', () => {
  it('merges live D1 jobs/states with historical retention_rollups for the requested year', async () => {
    const { d1 } = createInMemoryD1();
    const db = createDb(d1);
    const now = new Date('2026-12-30T10:00:00Z');
    const wsId = 'ws_annual_test';

    await db.insert(sources).values([
      {
        slug: 'djinni',
        name: 'Djinni',
        baseUrl: 'https://djinni.co/jobs/',
        isActive: true,
        parserType: 'html'
      },
      {
        slug: 'linkedin',
        name: 'LinkedIn',
        baseUrl: 'https://www.linkedin.com/jobs/',
        isActive: true,
        parserType: 'html'
      }
    ]);

    await db.insert(workspaces).values({
      id: wsId,
      syncKey: 'JF-1111-2222-3333',
      profileJson: null,
      createdAt: now,
      updatedAt: now
    });

    const inserted = await db
      .insert(jobs)
      .values([
        {
          source: 'djinni',
          externalId: 'ann-1',
          title: 'Senior Vue Engineer',
          company: 'NordicPay',
          salaryMin: 4500,
          salaryMax: 5500,
          currency: 'USD',
          location: 'Remote',
          tags: ['Vue', 'Nuxt', 'TypeScript'],
          extractedSkills: ['Vue', 'Nuxt', 'TypeScript'],
          descriptionSnippet: 'Remote Vue role',
          fullDescription: 'Full desc',
          url: 'https://djinni.co/jobs/1',
          publishedAt: new Date('2026-04-10T10:00:00Z'),
          createdAt: new Date('2026-04-10T10:00:00Z')
        },
        {
          source: 'linkedin',
          externalId: 'ann-2',
          title: 'Shopify Developer',
          company: 'NordicPay',
          salaryMin: 4000,
          salaryMax: 4400,
          currency: 'USD',
          location: 'Remote',
          tags: ['Shopify', 'Liquid'],
          extractedSkills: ['Shopify', 'Liquid'],
          descriptionSnippet: 'Shopify Plus',
          fullDescription: 'Full desc',
          url: 'https://linkedin.com/jobs/2',
          publishedAt: new Date('2026-04-15T10:00:00Z'),
          createdAt: new Date('2026-04-15T10:00:00Z')
        }
      ])
      .returning({ id: jobs.id });

    await db.insert(userJobStates).values({
      workspaceId: wsId,
      jobId: inserted[0]!.id,
      status: 'interview',
      appliedAt: new Date('2026-04-11T10:00:00Z'),
      firstResponseAt: new Date('2026-04-13T10:00:00Z'),
      stageUpdatedAt: new Date('2026-04-13T10:00:00Z'),
      createdAt: new Date('2026-04-11T10:00:00Z')
    });

    await db.insert(retentionRollups).values({
      bucketKey: `skip_reason:${wsId}:2026-02:stack`,
      kind: 'skip_reason',
      scopeId: wsId,
      periodMonth: '2026-02',
      metricKey: 'stack',
      count: 9,
      updatedAt: now
    });

    const summary = await getTrackerAnnualSummary(db, {
      workspaceId: wsId,
      profile: {
        coreSkills: ['Vue', 'Nuxt'],
        secondarySkills: [],
        experienceYears: 4,
        preferredFormat: 'remote',
        englishLevel: 'b2',
        stopWords: []
      },
      year: 2026
    });

    expect(summary.totals.discovered).toBe(2);
    expect(summary.totals.applied).toBe(1);
    expect(summary.totals.interviews).toBe(1);
    expect(summary.totals.archivedSkips).toBe(9);
    expect(summary.monthly[1]?.skipped).toBe(9); // Feb 2026
    expect(summary.monthly[3]?.applied).toBe(1); // Apr 2026
    expect(summary.companies.mostActive[0]?.company).toBe('NordicPay');
    expect(summary.companies.mostActive[0]?.totalJobs).toBe(2);
    expect(summary.salary.market.median).toBe(4600);
  });
});
