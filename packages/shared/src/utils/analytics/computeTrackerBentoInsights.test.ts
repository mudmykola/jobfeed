import { describe, expect, it } from 'vitest';
import type { MarketJobPoint } from '../../types/job.ts';
import { computeSkipNudges, computeTrackerBentoInsights } from './computeTrackerBentoInsights.ts';

function makePoint(overrides: Partial<MarketJobPoint> = {}): MarketJobPoint {
  const now = Date.UTC(2026, 11, 25, 10, 0, 0);
  return {
    id: 1,
    source: 'djinni',
    title: 'Senior Shopify Developer',
    company: 'Acme',
    status: 'new',
    skipReason: null,
    skippedAtMs: null,
    appliedAtMs: null,
    stageUpdatedAtMs: null,
    skills: ['Shopify', 'Liquid'],
    salaryUsd: 4000,
    workFormat: 'remote',
    experienceYears: 3,
    relevanceScore: 80,
    warnings: [],
    createdAtMs: now - 2 * 60 * 60 * 1000,
    ...overrides
  };
}

describe('computeTrackerBentoInsights', () => {
  const now = Date.UTC(2026, 11, 25, 12, 0, 0);

  it('computes funnel, skip reasons, source signal/noise, and salary comparison', () => {
    const points: MarketJobPoint[] = [
      makePoint({ id: 1, source: 'djinni', status: 'interview', salaryUsd: 5000, appliedAtMs: now - 3600_000, stageUpdatedAtMs: now - 1800_000 }),
      makePoint({ id: 2, source: 'djinni', status: 'applied', salaryUsd: 4200, appliedAtMs: now - 7200_000, stageUpdatedAtMs: now - 7200_000 }),
      makePoint({ id: 3, source: 'dou', status: 'saved', salaryUsd: 3800, stageUpdatedAtMs: now - 5000_000 }),
      makePoint({
        id: 4,
        source: 'linkedin',
        title: 'Java Backend Engineer',
        company: 'NoisyCorp',
        status: 'hidden',
        skipReason: 'stack',
        skippedAtMs: now - 3600_000,
        skills: ['Java', 'Spring'],
        salaryUsd: 2500
      }),
      makePoint({
        id: 5,
        source: 'linkedin',
        title: 'PHP Support',
        company: 'NoisyCorp',
        status: 'hidden',
        skipReason: 'salary',
        skippedAtMs: now - 86400_000,
        skills: ['PHP'],
        salaryUsd: 1900
      }),
      makePoint({ id: 6, source: 'djinni', status: 'new' })
    ];

    const res = computeTrackerBentoInsights(points, { period: '7d', nowMs: now });

    expect(res.totalDiscovered).toBe(6);
    expect(res.totalReviewed).toBe(5);
    expect(res.totalSkipped).toBe(2);
    expect(res.totalApplied).toBe(2);
    expect(res.totalInterviews).toBe(1);
    expect(res.skipRate).toBe(40);
    expect(res.interviewRate).toBe(50);

    expect(res.salaryComparison.appliedMedianUsd).toBe(4600);
    expect(res.salaryComparison.skippedMedianUsd).toBe(2200);
    expect(res.salaryComparison.savedMedianUsd).toBe(3800);

    const djinni = res.sourceQuality.find((s) => s.source === 'djinni')!;
    expect(djinni.signalRate).toBe(100);
    expect(djinni.noiseRate).toBe(0);

    const linkedin = res.sourceQuality.find((s) => s.source === 'linkedin')!;
    expect(linkedin.signalRate).toBe(0);
    expect(linkedin.noiseRate).toBe(100);

    expect(res.skipReasons).toEqual([
      { reason: 'stack', label: 'Не мій стек', count: 1, share: 50 },
      { reason: 'salary', label: 'Мала ЗП', count: 1, share: 50 }
    ]);
  });

  it('detects recurring skipped stack tags and companies as nudges, excluding already-excluded keywords', () => {
    const points: MarketJobPoint[] = [
      makePoint({ id: 10, status: 'hidden', skipReason: 'stack', skippedAtMs: now - 1000, skills: ['Java', 'Remote'], company: 'SpamCo' }),
      makePoint({ id: 11, status: 'hidden', skipReason: 'stack', skippedAtMs: now - 2000, skills: ['Java'], company: 'SpamCo' }),
      makePoint({ id: 12, status: 'hidden', skipReason: 'stack', skippedAtMs: now - 3000, skills: ['Java', 'Kotlin'], company: 'SpamCo' })
    ];

    const nudges = computeSkipNudges(points, [], now);
    expect(nudges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'tag', value: 'Java', count: 3 }),
        expect.objectContaining({ kind: 'company', value: 'SpamCo', count: 3 })
      ])
    );

    const afterExclude = computeSkipNudges(points, ['java'], now);
    expect(afterExclude.find((n) => n.value === 'Java')).toBeUndefined();
    expect(afterExclude.find((n) => n.value === 'SpamCo')).toBeDefined();
  });

  it('tracks ghosting rate, median response speed, and splits pre-apply vs post-apply reasons', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const points: MarketJobPoint[] = [
      makePoint({
        id: 21,
        source: 'djinni',
        status: 'interview',
        appliedAtMs: now - 4 * DAY,
        firstResponseAtMs: now - 2 * DAY,
        stageUpdatedAtMs: now - 2 * DAY
      }),
      makePoint({
        id: 22,
        source: 'linkedin',
        status: 'applied',
        appliedAtMs: now - 12 * DAY,
        stageUpdatedAtMs: now - 12 * DAY
      }),
      makePoint({
        id: 23,
        source: 'linkedin',
        company: 'ToxicInc',
        status: 'rejected',
        skipReason: 'toxic',
        appliedAtMs: now - 6 * DAY,
        skippedAtMs: now - 1 * DAY,
        stageUpdatedAtMs: now - 1 * DAY
      }),
      makePoint({
        id: 24,
        source: 'dou',
        status: 'hidden',
        skipReason: 'stack',
        skippedAtMs: now - 1 * DAY
      })
    ];

    const res = computeTrackerBentoInsights(points, { period: '30d', nowMs: now });
    expect(res.medianResponseDays).toBe(2);
    expect(res.avgActiveWaitDays).toBe(12);
    expect(res.ghostingCount).toBe(1);
    expect(res.ghostingRate).toBe(33);
    expect(res.ghostCandidateIds).toEqual([22]);
    expect(res.totalPreApplySkipped).toBe(1);
    expect(res.totalPostApplyClosed).toBe(1);
    expect(res.postApplyReasons[0]?.reason).toBe('toxic');
    expect(res.nudges.some((n) => n.kind === 'company' && n.value === 'ToxicInc')).toBe(true);
  });

  it('keeps legacy post-apply hidden skips inside applied/ghosting analytics instead of pre-apply skips', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const points: MarketJobPoint[] = [
      makePoint({
        id: 28,
        source: 'djinni',
        status: 'hidden',
        skipReason: 'ghosting',
        appliedAtMs: now - 7 * DAY,
        skippedAtMs: now - 1 * DAY,
        stageUpdatedAtMs: now - 1 * DAY
      })
    ];

    const res = computeTrackerBentoInsights(points, { period: '30d', nowMs: now });
    expect(res.totalPreApplySkipped).toBe(0);
    expect(res.totalSkipped).toBe(0);
    expect(res.totalPostApplyClosed).toBe(1);
    expect(res.totalRejected).toBe(1);
    expect(res.totalApplied).toBe(1);
    expect(res.ghostingCount).toBe(1);
    expect(res.ghostingRate).toBe(100);
  });

  it('tracks gambling_scam nudges, new pre-apply reasons, and per-source shield counts', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const points: MarketJobPoint[] = [
      makePoint({
        id: 31,
        source: 'linkedin',
        company: 'CasinoSoft',
        status: 'hidden',
        skipReason: 'gambling_scam',
        redFlagKinds: ['gambling'],
        skippedAtMs: now - DAY
      }),
      makePoint({
        id: 32,
        source: 'linkedin',
        company: 'BerlinTech',
        status: 'hidden',
        skipReason: 'language',
        redFlagKinds: ['language_other'],
        skippedAtMs: now - DAY
      }),
      makePoint({
        id: 33,
        source: 'djinni',
        company: 'CleanCo',
        status: 'hidden',
        skipReason: 'level',
        redFlagKinds: ['lead'],
        skippedAtMs: now - DAY
      })
    ];

    const res = computeTrackerBentoInsights(points, { period: '30d', nowMs: now });
    expect(res.totalPreApplySkipped).toBe(3);
    expect(res.preApplyReasons.map((r) => r.reason)).toEqual(
      expect.arrayContaining(['gambling_scam', 'language', 'level'])
    );
    expect(res.nudges.some((n) => n.kind === 'company' && n.value === 'CasinoSoft')).toBe(true);
    const linkedinSrc = res.sourceQuality.find((s) => s.source === 'linkedin');
    expect(linkedinSrc?.shieldedCount).toBe(2);
    const djinniSrc = res.sourceQuality.find((s) => s.source === 'djinni');
    expect(djinniSrc?.shieldedCount).toBe(1);
  });

  it('computes shortlist conversion, median time-to-apply, saved->skipped rate, and aging/expiring radar', () => {
    const HOUR = 60 * 60 * 1000;
    const DAY = 24 * HOUR;
    const points: MarketJobPoint[] = [
      // Saved -> Applied after 12h
      makePoint({
        id: 41,
        status: 'applied',
        savedAtMs: now - 24 * HOUR,
        appliedAtMs: now - 12 * HOUR,
        stageUpdatedAtMs: now - 12 * HOUR
      }),
      // Saved -> Interview after 36h
      makePoint({
        id: 42,
        status: 'interview',
        savedAtMs: now - 60 * HOUR,
        appliedAtMs: now - 24 * HOUR,
        stageUpdatedAtMs: now - 6 * HOUR
      }),
      // Saved -> Skipped (changed mind)
      makePoint({
        id: 43,
        status: 'hidden',
        skipReason: 'salary',
        savedAtMs: now - 3 * DAY,
        skippedAtMs: now - 2 * DAY
      }),
      // Still saved, aging (4d, top)
      makePoint({
        id: 44,
        status: 'saved',
        saveIntent: 'top',
        savedAtMs: now - 4 * DAY,
        stageUpdatedAtMs: now - 4 * DAY
      }),
      // Still saved, expiring (9d, later)
      makePoint({
        id: 45,
        status: 'saved',
        saveIntent: 'later',
        savedAtMs: now - 9 * DAY,
        stageUpdatedAtMs: now - 9 * DAY
      })
    ];

    const res = computeTrackerBentoInsights(points, { period: '30d', nowMs: now });
    expect(res.shortlist.everSavedCount).toBe(5);
    expect(res.shortlist.currentSavedCount).toBe(2);
    expect(res.shortlist.savedToAppliedCount).toBe(2);
    expect(res.shortlist.savedToAppliedRate).toBe(40);
    expect(res.shortlist.savedToSkippedCount).toBe(1);
    expect(res.shortlist.savedToSkippedRate).toBe(20);
    expect(res.shortlist.medianTimeToApplyHours).toBe(24);
    expect(res.shortlist.agingWarningCount).toBe(1);
    expect(res.shortlist.expiringCount).toBe(1);
    expect(res.shortlist.expiringJobIds).toEqual([45]);
    expect(res.shortlist.byIntent).toEqual([
      { intent: 'top', label: 'Топ', count: 1 },
      { intent: 'later', label: 'На вечір', count: 1 }
    ]);
  });
});
