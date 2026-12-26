import { describe, expect, it } from 'vitest';
import { splitHighlightSegments } from './highlightText.ts';
import { computeAboveMarketSalary } from './salaryContext.ts';

describe('splitHighlightSegments', () => {
  it('returns plain segment when query is empty or shorter than 2 chars', () => {
    expect(splitHighlightSegments('Senior Svelte Engineer', '')).toEqual([
      { text: 'Senior Svelte Engineer', match: false }
    ]);
    expect(splitHighlightSegments('Senior Svelte Engineer', 's')).toEqual([
      { text: 'Senior Svelte Engineer', match: false }
    ]);
  });

  it('highlights multiple case-insensitive tokens and merges overlaps cleanly', () => {
    const segments = splitHighlightSegments(
      'Senior TypeScript / SvelteKit Engineer',
      'svelte typescript'
    );
    expect(segments).toEqual([
      { text: 'Senior ', match: false },
      { text: 'TypeScript', match: true },
      { text: ' / ', match: false },
      { text: 'Svelte', match: true },
      { text: 'Kit Engineer', match: false }
    ]);
  });
});

describe('computeAboveMarketSalary', () => {
  it('returns null when salary is missing, below threshold, or median is unavailable', () => {
    expect(computeAboveMarketSalary(null, null, 'USD', 3500)).toBeNull();
    expect(computeAboveMarketSalary(3500, 4000, 'USD', 3500)).toBeNull(); // +7% < 15%
    expect(computeAboveMarketSalary(5000, 6000, 'USD', null)).toBeNull();
  });

  it('detects above-market USD, EUR, and UAH salaries accurately', () => {
    const usd = computeAboveMarketSalary(4000, 5000, 'USD', 3500);
    expect(usd).toEqual({ pctAbove: 29, medianUsd: 3500, medianLabel: '$3.5k' });

    const eur = computeAboveMarketSalary(4000, 4000, 'EUR', 3500); // $4320 -> +23%
    expect(eur?.pctAbove).toBe(23);

    const uah = computeAboveMarketSalary(205000, 205000, 'UAH', 3500); // $5000 -> +43%
    expect(uah?.pctAbove).toBe(43);
  });
});
