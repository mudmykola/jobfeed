import { describe, expect, it } from 'vitest';
import {
  groupScrapeRunsIntoCycles,
  type RawScrapeRunEntry
} from './groupScrapeRunsIntoCycles.ts';

function makeRun(overrides: Partial<RawScrapeRunEntry>): RawScrapeRunEntry {
  return {
    id: 1,
    source: 'djinni',
    status: 'success',
    jobsFound: 10,
    jobsCreated: 2,
    durationMs: 500,
    errorMessage: null,
    createdAt: new Date('2026-12-24T18:01:00Z'),
    ...overrides
  };
}

describe('groupScrapeRunsIntoCycles', () => {
  it('groups runs within 6-minute windows into cycles and separates hourly cycles', () => {
    const runs: RawScrapeRunEntry[] = [
      makeRun({ id: 5, source: 'linkedin', status: 'error', jobsFound: 0, jobsCreated: 0, errorMessage: 'HTTP 429', createdAt: new Date('2026-12-24T18:03:00Z') }),
      makeRun({ id: 4, source: 'dou', jobsFound: 12, jobsCreated: 3, createdAt: new Date('2026-12-24T18:01:10Z') }),
      makeRun({ id: 3, source: 'djinni', jobsFound: 8, jobsCreated: 1, createdAt: new Date('2026-12-24T18:00:30Z') }),
      makeRun({ id: 2, source: 'djinni', jobsFound: 5, jobsCreated: 0, createdAt: new Date('2026-12-24T17:01:00Z') }),
      makeRun({ id: 1, source: 'dou', jobsFound: 7, jobsCreated: 1, createdAt: new Date('2026-12-24T17:00:40Z') })
    ];

    const cycles = groupScrapeRunsIntoCycles(runs);

    expect(cycles).toHaveLength(2);
    expect(cycles[0]?.totalTasks).toBe(3);
    expect(cycles[0]?.successTasks).toBe(2);
    expect(cycles[0]?.errorTasks).toBe(1);
    expect(cycles[0]?.jobsFound).toBe(20);
    expect(cycles[0]?.jobsCreated).toBe(4);
    expect(cycles[0]?.bySource).toHaveLength(3);

    expect(cycles[1]?.totalTasks).toBe(2);
    expect(cycles[1]?.successTasks).toBe(2);
    expect(cycles[1]?.jobsCreated).toBe(1);
  });
});
