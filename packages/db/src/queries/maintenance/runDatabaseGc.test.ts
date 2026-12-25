import type { NormalizedJob } from '@jobfeed/shared';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createDb } from '../../client/createDb.ts';
import { jobs } from '../../schema/jobs.ts';
import { retentionRollups } from '../../schema/retentionRollups.ts';
import { scrapeRuns } from '../../schema/scrapeRuns.ts';
import { sources } from '../../schema/sources.ts';
import { userJobStates } from '../../schema/userJobStates.ts';
import { workspaces } from '../../schema/workspaces.ts';
import { createInMemoryD1 } from '../../testing/createInMemoryD1.ts';
import { createManualJob } from '../jobs/createManualJob.ts';
import { upsertJobs } from '../jobs/upsertJobs.ts';
import { createWorkspace } from '../workspaces/workspaceQueries.ts';
import { runDatabaseGc } from './runDatabaseGc.ts';

const DAY = 24 * 60 * 60 * 1000;

function makeJob(index: number, publishedAt: Date, overrides: Partial<NormalizedJob> = {}): NormalizedJob {
  return {
    source: 'djinni',
    externalId: `gc-ext-${index}`,
    title: `Frontend Developer #${index}`,
    company: `Company ${index}`,
    salaryMin: 3000,
    salaryMax: 4500,
    currency: 'USD',
    location: 'Віддалено',
    experienceYears: 3,
    tags: ['Vue', 'TypeScript'],
    descriptionSnippet: `Short snippet #${index}`,
    fullDescription: `Very long full description payload #${index}`.repeat(40),
    url: `https://djinni.co/jobs/${index}/`,
    publishedAt,
    ...overrides
  };
}

describe('runDatabaseGc (D1 Data Retention & Garbage Collection)', () => {
  it('supports zero-mutation dryRun, compacts old descriptions, rolls up metrics, runs 2-phase soft->hard delete, and protects active user data', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const db = createDb(d1);
    const nowMs = Date.UTC(2026, 11, 25, 3, 0, 0);

    await db
      .insert(sources)
      .values({
        slug: 'djinni',
        name: 'Djinni',
        baseUrl: 'https://djinni.co/jobs/',
        isActive: true,
        parserType: 'html'
      })
      .onConflictDoNothing({ target: sources.slug });

    // Seed workspaces:
    // 1. Active workspace with user states
    const activeWs = await createWorkspace(db, null);
    // 2. Old empty workspace (profileJson=null, 0 states, >14d) -> SHOULD BE DELETED
    const emptyOldWs = await createWorkspace(db, null);
    await db
      .update(workspaces)
      .set({ updatedAt: new Date(nowMs - 20 * DAY) })
      .where(eq(workspaces.id, emptyOldWs.id));
    // 3. Old workspace WITH profile -> MUST BE PROTECTED
    const profiledOldWs = await createWorkspace(db, {
      coreSkills: ['Vue'],
      secondarySkills: [],
      experienceYears: 3,
      preferredFormat: 'remote',
      englishLevel: 'b1',
      stopWords: []
    });
    await db
      .update(workspaces)
      .set({ updatedAt: new Date(nowMs - 30 * DAY) })
      .where(eq(workspaces.id, profiledOldWs.id));

    // Seed scrape_runs: 2 old (>14d), 1 fresh (2d)
    await db.insert(scrapeRuns).values([
      {
        source: 'djinni',
        status: 'success',
        jobsFound: 15,
        jobsCreated: 5,
        durationMs: 320,
        createdAt: new Date(nowMs - 20 * DAY)
      },
      {
        source: 'djinni',
        status: 'error',
        jobsFound: 0,
        jobsCreated: 0,
        durationMs: 120,
        errorMessage: 'HTTP 429',
        createdAt: new Date(nowMs - 18 * DAY)
      },
      {
        source: 'djinni',
        status: 'success',
        jobsFound: 10,
        jobsCreated: 3,
        durationMs: 210,
        createdAt: new Date(nowMs - 2 * DAY)
      }
    ]);

    // Seed jobs:
    // j1: old orphan (60d, no state) -> compacted or deleted as orphan
    // j2: old applied (60d, applied) -> PROTECTED (neither deleted nor compacted!)
    // j3: old hidden skip (100d, hidden >90d) -> compacted + soft-archived (Phase 1) -> hard-deleted (Phase 2) -> orphan deleted
    // j4: old rejected (40d, rejected) -> compacted fullDescription=null, row & state PROTECTED
    // j5: fresh job (5d) -> untouched
    await upsertJobs(db, [
      makeJob(1, new Date(nowMs - 60 * DAY)),
      makeJob(2, new Date(nowMs - 60 * DAY)),
      makeJob(3, new Date(nowMs - 100 * DAY)),
      makeJob(4, new Date(nowMs - 40 * DAY)),
      makeJob(5, new Date(nowMs - 5 * DAY))
    ]);

    const manualJob = await createManualJob(
      db,
      { title: 'Private Offer', company: 'SecretCo', notes: 'Detailed private notes', status: 'saved' },
      activeWs.id
    );
    await db
      .update(jobs)
      .set({ publishedAt: new Date(nowMs - 90 * DAY) })
      .where(eq(jobs.id, manualJob.id));

    const allJobs = await db.select().from(jobs);
    const j1 = allJobs.find((j) => j.externalId === 'gc-ext-1')!;
    const j2 = allJobs.find((j) => j.externalId === 'gc-ext-2')!;
    const j3 = allJobs.find((j) => j.externalId === 'gc-ext-3')!;
    const j4 = allJobs.find((j) => j.externalId === 'gc-ext-4')!;
    const j5 = allJobs.find((j) => j.externalId === 'gc-ext-5')!;

    await db.insert(userJobStates).values([
      {
        workspaceId: activeWs.id,
        jobId: j2.id,
        status: 'applied',
        appliedAt: new Date(nowMs - 55 * DAY),
        stageUpdatedAt: new Date(nowMs - 55 * DAY),
        createdAt: new Date(nowMs - 55 * DAY)
      },
      {
        workspaceId: activeWs.id,
        jobId: j3.id,
        status: 'hidden',
        skipReason: 'stack',
        skippedAt: new Date(nowMs - 95 * DAY),
        stageUpdatedAt: new Date(nowMs - 95 * DAY),
        createdAt: new Date(nowMs - 95 * DAY)
      },
      {
        workspaceId: activeWs.id,
        jobId: j4.id,
        status: 'rejected',
        skipReason: 'rejected_hr',
        appliedAt: new Date(nowMs - 38 * DAY),
        skippedAt: new Date(nowMs - 35 * DAY),
        stageUpdatedAt: new Date(nowMs - 35 * DAY),
        createdAt: new Date(nowMs - 38 * DAY)
      }
    ]);

    // 1. DRY-RUN: must report exact candidates and mutate NOTHING
    const dryReport = await runDatabaseGc(db, { dryRun: true, nowMs });
    expect(dryReport.dryRun).toBe(true);
    expect(dryReport.candidates).toEqual({
      scrapeRuns: 2,
      compactDescriptions: 3, // j1, j3, j4 (NOT j2 applied, NOT manual, NOT j5 fresh)
      softArchiveSkips: 1, // j3
      hardDeleteSkips: 0,
      orphanJobs: 1, // j1
      emptyWorkspaces: 1 // emptyOldWs
    });
    expect(dryReport.executed.deletedScrapeRuns).toBe(0);
    expect(dryReport.executed.deletedOrphanJobs).toBe(0);

    // 2. LIVE RUN #1 (Day 0): rolls up scrape_runs, compacts j1/j3/j4, soft-archives j3 skip, deletes j1 orphan & emptyOldWs
    const run1 = await runDatabaseGc(db, { dryRun: false, nowMs });
    expect(run1.executed.deletedScrapeRuns).toBe(2);
    expect(run1.executed.compactedDescriptions).toBe(3);
    expect(run1.executed.softArchivedSkips).toBe(1);
    expect(run1.executed.hardDeletedSkips).toBe(0); // grace period (7d) not elapsed yet!
    expect(run1.executed.deletedOrphanJobs).toBe(1); // j1 deleted; j3 still referenced by soft-archived state
    expect(run1.executed.deletedEmptyWorkspaces).toBe(1);

    // Verify rollups persisted
    const rollups = await db.select().from(retentionRollups);
    expect(rollups).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'scrape_run', scopeId: 'djinni', metricKey: 'success', count: 1 }),
        expect.objectContaining({ kind: 'scrape_run', scopeId: 'djinni', metricKey: 'error', count: 1 }),
        expect.objectContaining({ kind: 'skip_reason', scopeId: activeWs.id, metricKey: 'stack', count: 1 })
      ])
    );

    // Verify protected data survived intact
    const remainingJobs1 = await db.select().from(jobs);
    expect(remainingJobs1.map((j) => j.id)).not.toContain(j1.id);
    expect(remainingJobs1.find((j) => j.id === j2.id)?.fullDescription).not.toBeNull(); // applied preserved!
    expect(remainingJobs1.find((j) => j.id === manualJob.id)?.fullDescription).toBe('Detailed private notes'); // manual preserved!
    expect(remainingJobs1.find((j) => j.id === j4.id)?.fullDescription).toBeNull(); // rejected >30d compacted!
    expect(remainingJobs1.find((j) => j.id === j5.id)?.fullDescription).not.toBeNull(); // fresh preserved!

    const remainingWs = await db.select().from(workspaces);
    expect(remainingWs.map((w) => w.id)).toContain(activeWs.id);
    expect(remainingWs.map((w) => w.id)).toContain(profiledOldWs.id);
    expect(remainingWs.map((w) => w.id)).not.toContain(emptyOldWs.id);

    // 3. IDEMPOTENCY CHECK: immediate re-run at same timestamp does 0 mutations
    const run1Repeat = await runDatabaseGc(db, { dryRun: false, nowMs });
    expect(run1Repeat.executed).toEqual({
      deletedScrapeRuns: 0,
      rolledUpScrapeBuckets: 0,
      compactedDescriptions: 0,
      softArchivedSkips: 0,
      rolledUpSkipBuckets: 0,
      hardDeletedSkips: 0,
      deletedOrphanJobs: 0,
      deletedEmptyWorkspaces: 0
    });

    // 4. LIVE RUN #2 (+8 days later, grace period elapsed):
    // Hard-deletes j3 archived skip -> immediately releases j3 job as orphan -> deletes j3 job!
    const run2 = await runDatabaseGc(db, { dryRun: false, nowMs: nowMs + 8 * DAY });
    expect(run2.executed.hardDeletedSkips).toBe(1);
    expect(run2.executed.deletedOrphanJobs).toBe(1);

    const remainingJobs2 = await db.select().from(jobs);
    expect(remainingJobs2.map((j) => j.id)).not.toContain(j3.id);
    expect(remainingJobs2.map((j) => j.id)).toEqual(
      expect.arrayContaining([j2.id, j4.id, j5.id, manualJob.id])
    );

    sqlite.close();
  });

  it('respects batchSize and maxBatchesPerPhase ceilings to stay inside Worker CPU budget', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const db = createDb(d1);
    const nowMs = Date.UTC(2026, 11, 25, 3, 0, 0);

    await db
      .insert(sources)
      .values({
        slug: 'djinni',
        name: 'Djinni',
        baseUrl: 'https://djinni.co/jobs/',
        isActive: true,
        parserType: 'html'
      })
      .onConflictDoNothing({ target: sources.slug });

    // Insert 7 old orphan jobs (>45d)
    const oldJobs = Array.from({ length: 7 }, (_, i) =>
      makeJob(100 + i, new Date(nowMs - 60 * DAY))
    );
    await upsertJobs(db, oldJobs);

    // Cap to batchSize=2, maxBatchesPerPhase=2 -> max 4 deleted per run
    const first = await runDatabaseGc(db, {
      dryRun: false,
      nowMs,
      policy: { batchSize: 2, maxBatchesPerPhase: 2 }
    });
    expect(first.executed.deletedOrphanJobs).toBe(4);

    // Second run finishes remaining 3
    const second = await runDatabaseGc(db, {
      dryRun: false,
      nowMs,
      policy: { batchSize: 2, maxBatchesPerPhase: 2 }
    });
    expect(second.executed.deletedOrphanJobs).toBe(3);

    sqlite.close();
  });
});
