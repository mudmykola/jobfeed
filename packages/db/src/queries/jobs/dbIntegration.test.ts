import type { CandidateProfile, NormalizedJob } from '@jobfeed/shared';
import { describe, expect, it } from 'vitest';
import { createDb } from '../../client/createDb.ts';
import { sources } from '../../schema/sources.ts';
import { userJobStates } from '../../schema/userJobStates.ts';
import { createInMemoryD1 } from '../../testing/createInMemoryD1.ts';
import { createWorkspace } from '../workspaces/workspaceQueries.ts';
import { createManualJob } from './createManualJob.ts';
import {
  getJobsList,
  getJobsStats,
  getTrackerJobs,
  pruneOrphanedOldJobs
} from './getJobsList.ts';
import { getDashboardSkipNudges, getTrackerAnalytics } from './getTrackerAnalytics.ts';
import { batchUpdateJobStatus, updateJobStatus } from './updateJobStatus.ts';
import { upsertJobs } from './upsertJobs.ts';

function sampleJob(index: number, overrides: Partial<NormalizedJob> = {}): NormalizedJob {
  return {
    source: 'djinni',
    externalId: `ext-${index}`,
    title: `Middle Frontend Developer (Vue 3) #${index}`,
    company: `Studio ${index}`,
    salaryMin: 3000,
    salaryMax: 4500,
    currency: 'USD',
    location: 'Віддалено',
    experienceYears: 3,
    tags: ['Vue', 'TypeScript'],
    descriptionSnippet: 'Building Vue 3 and TypeScript apps remotely.',
    fullDescription: 'Full description with Vue 3, TypeScript, Tailwind CSS, and remote setup.',
    url: `https://djinni.co/jobs/${index}/`,
    publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    ...overrides
  };
}

async function seedDefaultSource(db: ReturnType<typeof createDb>) {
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
}

describe('D1 SQLite integration (migrations 0000..0008 + multi-workspace)', () => {
  it('applies all migrations, upserts jobs across chunks with precomputed metadata, and deduplicates', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const db = createDb(d1);
    await seedDefaultSource(db);

    const batch: NormalizedJob[] = [
      sampleJob(1),
      sampleJob(2),
      sampleJob(3),
      sampleJob(4),
      sampleJob(5),
      sampleJob(6, {
        title: 'Frontend Lead (Shopify)',
        company: 'CasinoSoft',
        descriptionSnippet: 'Online casino checkout, fluent German (C1) required.',
        tags: ['Shopify', 'Liquid']
      }),
      // Duplicate of #1 — must be ignored by UNIQUE(source, external_id)
      sampleJob(1)
    ];

    const res = await upsertJobs(db, batch);
    expect(res.attempted).toBe(7);
    expect(res.inserted).toBe(6);

    const list = await getJobsList(db, { pageSize: 20 }, null, null);
    expect(list.total).toBe(6);

    const casinoJob = list.items.find((j) => j.externalId === 'ext-6');
    expect(casinoJob?.workFormat).toBe('remote');
    expect(casinoJob?.extractedSkills).toEqual(expect.arrayContaining(['Shopify', 'Liquid']));
    expect(casinoJob?.redFlagMeta).toEqual({
      domainFlag: 'gambling',
      seniorityFlag: 'lead',
      requiredEnglishRank: null,
      foreignLanguages: ['de']
    });

    sqlite.close();
  });

  it('isolates job statuses, notes, skip nudges, and private manual jobs between workspaces', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const db = createDb(d1);
    await seedDefaultSource(db);
    await upsertJobs(db, [sampleJob(1), sampleJob(2)]);

    const wsA = await createWorkspace(db, null);
    const wsB = await createWorkspace(db, null);

    const catalog = await getJobsList(db, {}, null, null);
    const job1 = catalog.items.find((j) => j.externalId === 'ext-1')!;
    const job2 = catalog.items.find((j) => j.externalId === 'ext-2')!;

    // User A skips job1, applies to job2 with notes, and creates a private manual job
    await updateJobStatus(db, job1.id, { status: 'hidden', skipReason: 'gambling_scam' }, wsA.id);
    await updateJobStatus(
      db,
      job2.id,
      { status: 'applied', notes: 'Написав HR в Telegram', contact: '@hr_a' },
      wsA.id
    );
    const manualJob = await createManualJob(
      db,
      { title: 'Secret Telegram Offer', company: 'PrivateCo', status: 'saved' },
      wsA.id
    );

    // User A sees job2 (applied) + manualJob (saved), job1 hidden, and gambling_scam company nudge
    const listA = await getJobsList(db, {}, null, wsA.id);
    expect(listA.items.map((j) => j.id)).toContain(job2.id);
    expect(listA.items.map((j) => j.id)).toContain(manualJob.id);
    expect(listA.items.map((j) => j.id)).not.toContain(job1.id);

    const trackerA = await getTrackerJobs(db, null, wsA.id);
    expect(trackerA).toHaveLength(2);
    expect(trackerA.find((j) => j.id === job2.id)?.notes).toBe('Написав HR в Telegram');

    const nudgesA = await getDashboardSkipNudges(db, null, wsA.id);
    expect(nudgesA.some((n) => n.kind === 'company' && n.value === job1.company)).toBe(true);

    // User B sees clean catalog (job1 + job2 both 'new'), ZERO tracker jobs, ZERO manual jobs from A
    const listB = await getJobsList(db, {}, null, wsB.id);
    expect(listB.total).toBe(2);
    expect(listB.items.every((j) => j.status === 'new' && j.notes === null)).toBe(true);
    expect(listB.items.some((j) => j.id === manualJob.id)).toBe(false);

    const trackerB = await getTrackerJobs(db, null, wsB.id);
    expect(trackerB).toHaveLength(0);

    const statsB = await getJobsStats(db, wsB.id);
    expect(statsB.savedCount).toBe(0);
    expect(statsB.total).toBe(2);

    const analyticsA = await getTrackerAnalytics(db, trackerA, null, wsA.id);
    expect(analyticsA.totalSubmitted).toBe(1);

    sqlite.close();
  });

  it('tracks appliedAt, firstResponseAt, and clears firstResponseAt on ghosting in updateJobStatus', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const db = createDb(d1);
    await seedDefaultSource(db);
    await upsertJobs(db, [sampleJob(10), sampleJob(11)]);
    const ws = await createWorkspace(db, null);

    const catalog = await getJobsList(db, {}, null, ws.id);
    const jobA = catalog.items[0]!;
    const jobB = catalog.items[1]!;

    // Normal flow: applied -> interview sets firstResponseAt and preserves appliedAt
    const applied = await updateJobStatus(db, jobA.id, { status: 'applied' }, ws.id);
    expect(applied?.appliedAt).toBeInstanceOf(Date);
    expect(applied?.firstResponseAt).toBeNull();

    const interview = await updateJobStatus(db, jobA.id, { status: 'interview' }, ws.id);
    expect(interview?.appliedAt?.getTime()).toBe(applied?.appliedAt?.getTime());
    expect(interview?.firstResponseAt).toBeInstanceOf(Date);

    // Ghosting flow: applied -> rejected (ghosting) must keep firstResponseAt null
    await updateJobStatus(db, jobB.id, { status: 'applied' }, ws.id);
    const ghosted = await updateJobStatus(
      db,
      jobB.id,
      { status: 'rejected', skipReason: 'ghosting' },
      ws.id
    );
    expect(ghosted?.firstResponseAt).toBeNull();
    expect(ghosted?.skipReason).toBe('ghosting');

    // Moving back to saved clears skipReason & skippedAt
    const restored = await updateJobStatus(db, jobB.id, { status: 'saved' }, ws.id);
    expect(restored?.skipReason).toBeNull();
    expect(restored?.skippedAt).toBeNull();

    sqlite.close();
  });

  it('prunes old orphaned jobs while preserving jobs referenced by any workspace', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const db = createDb(d1);
    await seedDefaultSource(db);

    const oldDate = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const freshDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    await upsertJobs(db, [
      sampleJob(20, { publishedAt: oldDate }), // orphaned -> should be deleted
      sampleJob(21, { publishedAt: oldDate }), // saved in ws -> MUST stay
      sampleJob(22, { publishedAt: freshDate }) // fresh -> MUST stay
    ]);

    const ws = await createWorkspace(db, null);
    const all = await getJobsList(db, {}, null, ws.id);
    const savedOld = all.items.find((j) => j.externalId === 'ext-21')!;
    await updateJobStatus(db, savedOld.id, { status: 'saved' }, ws.id);

    const pruned = await pruneOrphanedOldJobs(db, 45);
    expect(pruned).toBe(1);

    const after = await getJobsList(db, {}, null, ws.id);
    expect(after.items.map((j) => j.externalId).sort()).toEqual(['ext-21', 'ext-22']);

    sqlite.close();
  });

  it('applies feed shields (hide vs showShielded) cleanly on getJobsList', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const db = createDb(d1);
    await seedDefaultSource(db);

    await upsertJobs(db, [
      sampleJob(30, { title: 'Clean Vue Developer' }),
      sampleJob(31, {
        title: 'Vue Developer',
        company: 'CasinoBet',
        descriptionSnippet: 'Online casino platform'
      })
    ]);

    const profile: CandidateProfile = {
      coreSkills: ['Vue'],
      secondarySkills: [],
      experienceYears: 3,
      preferredFormat: 'remote',
      englishLevel: 'b1',
      shields: {
        gamblingScam: 'hide',
        excludeLead: 'off',
        excludeJunior: 'off',
        languageMismatch: 'off'
      },
      stopWords: []
    };

    const hiddenRes = await getJobsList(db, {}, profile, null);
    expect(hiddenRes.total).toBe(1);
    expect(hiddenRes.shieldSummary.totalHidden).toBe(1);
    expect(hiddenRes.shieldSummary.byShield.gamblingScam).toBe(1);

    const shownRes = await getJobsList(db, { showShielded: true }, profile, null);
    expect(shownRes.total).toBe(2);
    const flagged = shownRes.items.find((j) => j.externalId === 'ext-31');
    expect(flagged?.shieldHiddenBy).toBe('gamblingScam');

    sqlite.close();
  });

  it('hides cross-source duplicates atomically via relatedJobIds and cleanly deletes state on undo to new', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const db = createDb(d1);
    await seedDefaultSource(db);
    await db
      .insert(sources)
      .values({
        slug: 'dou',
        name: 'DOU',
        baseUrl: 'https://jobs.dou.ua/',
        isActive: true,
        parserType: 'html'
      })
      .onConflictDoNothing({ target: sources.slug });

    await upsertJobs(db, [
      sampleJob(40, {
        source: 'djinni',
        company: 'ClickUp',
        title: 'Senior Frontend Engineer'
      }),
      sampleJob(41, {
        source: 'dou',
        company: 'ClickUp',
        title: 'Senior Frontend Engineer',
        url: 'https://jobs.dou.ua/vacancies/41/'
      })
    ]);

    const ws = await createWorkspace(db, null);

    // Merged into 1 card with 2 duplicateSources
    const initial = await getJobsList(db, {}, null, ws.id);
    expect(initial.total).toBe(1);
    const mergedCard = initial.items[0]!;
    expect(mergedCard.duplicateSources).toHaveLength(2);

    const relatedIds = (mergedCard.duplicateSources ?? [])
      .map((link) => link.jobId)
      .filter((id) => id !== mergedCard.id);
    expect(relatedIds).toHaveLength(1);

    // Skipping with relatedJobIds hides BOTH rows — nothing reappears on reload
    await updateJobStatus(
      db,
      mergedCard.id,
      { status: 'hidden', skipReason: 'stack', relatedJobIds: relatedIds },
      ws.id
    );
    const afterSkip = await getJobsList(db, {}, null, ws.id);
    expect(afterSkip.total).toBe(0);

    // Undoing back to 'new' restores BOTH rows and leaves ZERO orphan rows in user_job_states
    await updateJobStatus(
      db,
      mergedCard.id,
      { status: 'new', skipReason: null, relatedJobIds: relatedIds },
      ws.id
    );
    const afterUndo = await getJobsList(db, {}, null, ws.id);
    expect(afterUndo.total).toBe(1);
    expect(afterUndo.items[0]?.duplicateSources).toHaveLength(2);

    const remainingStates = await db.select().from(userJobStates);
    expect(remainingStates).toHaveLength(0);

    sqlite.close();
  });

  it('prevents same-source semantic duplicates when externalId rotates so skipped/applied jobs never return as new', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const db = createDb(d1);
    await seedDefaultSource(db);

    const firstRun = await upsertJobs(db, [
      sampleJob(50, {
        externalId: 'jsearch-old-token-111',
        company: 'BlueStout.com',
        title: 'Remote Shopify Plus Developer'
      })
    ]);
    expect(firstRun.inserted).toBe(1);

    const ws = await createWorkspace(db, null);
    const initial = await getJobsList(db, {}, null, ws.id);
    const job = initial.items[0]!;
    await updateJobStatus(db, job.id, { status: 'hidden', skipReason: 'format' }, ws.id);

    // Next scrape returns the exact same company + title with a rotated externalId
    const secondRun = await upsertJobs(db, [
      sampleJob(51, {
        externalId: 'jsearch-rotated-token-222',
        company: '  bluestout.com  ',
        title: 'Remote   Shopify Plus Developer'
      })
    ]);
    expect(secondRun.inserted).toBe(0);

    // Hidden job stays hidden — zero resurrected 'new' cards
    const afterRescrape = await getJobsList(db, {}, null, ws.id);
    expect(afterRescrape.total).toBe(0);

    sqlite.close();
  });

  it('tracks savedAt and saveIntent across saved -> applied/hidden, cleans on undo, prioritizes shortlist, and batch-cleans expired', async () => {
    const { d1, sqlite } = createInMemoryD1();
    const db = createDb(d1);
    await seedDefaultSource(db);
    await upsertJobs(db, [sampleJob(60), sampleJob(61), sampleJob(62)]);

    const ws = await createWorkspace(db, null);
    const catalog = await getJobsList(db, {}, null, ws.id);
    const j1 = catalog.items.find((j) => j.externalId === 'ext-60')!;
    const j2 = catalog.items.find((j) => j.externalId === 'ext-61')!;
    const j3 = catalog.items.find((j) => j.externalId === 'ext-62')!;

    // Save j1 with 'later' and j2 with 'top'
    const saved1 = await updateJobStatus(db, j1.id, { status: 'saved', saveIntent: 'later' }, ws.id);
    const saved2 = await updateJobStatus(db, j2.id, { status: 'saved', saveIntent: 'top' }, ws.id);
    expect(saved1?.savedAt).toBeInstanceOf(Date);
    expect(saved2?.saveIntent).toBe('top');

    // Shortlist feed sorts 'top' before 'later'
    const shortlist = await getJobsList(db, { status: 'saved' }, null, ws.id);
    expect(shortlist.items.map((j) => j.id)).toEqual([j2.id, j1.id]);

    // Moving saved -> applied preserves savedAt and saveIntent for shortlist analytics
    const applied2 = await updateJobStatus(db, j2.id, { status: 'applied' }, ws.id);
    expect(applied2?.savedAt?.getTime()).toBe(saved2?.savedAt?.getTime());
    expect(applied2?.saveIntent).toBe('top');

    // Save j3 then undo to 'new' -> clears savedAt/saveIntent and deletes row cleanly
    await updateJobStatus(db, j3.id, { status: 'saved', saveIntent: 'research' }, ws.id);
    const undone3 = await updateJobStatus(db, j3.id, { status: 'new' }, ws.id);
    expect(undone3?.savedAt).toBeNull();
    expect(undone3?.saveIntent).toBeNull();

    // Batch-clean j1 to hidden preserves savedAt (for Saved -> Skipped analytics)
    const cleaned = await batchUpdateJobStatus(db, [j1.id], { status: 'hidden' }, ws.id);
    expect(cleaned).toBe(1);

    const tracker = await getTrackerJobs(db, null, ws.id);
    const analytics = await getTrackerAnalytics(db, tracker, null, ws.id);
    const j1Point = analytics.marketPoints.find((p) => p.id === j1.id);
    const j2Point = analytics.marketPoints.find((p) => p.id === j2.id);
    expect(j1Point?.status).toBe('hidden');
    expect(j1Point?.savedAtMs).toBe(saved1?.savedAt?.getTime());
    expect(j2Point?.status).toBe('applied');
    expect(j2Point?.savedAtMs).toBe(saved2?.savedAt?.getTime());

    sqlite.close();
  });
});
