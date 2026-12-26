import { describe, expect, it } from 'vitest';
import { parseFiltersFromUrl } from './parseFiltersFromUrl.ts';

describe('parseFiltersFromUrl', () => {
  it('parses valid query params including shields, sources, tags, salary, and pagination', () => {
    const url = new URL(
      'https://jobfeed.example/?q=Shopify&sources=djinni,linkedin,unknown&tags=Vue,Liquid&tagMode=all&exp=4&format=remote&salaryMin=3000&status=saved&sort=relevance&minScore=60&since=1700000000000&day=2026-12-24&showShielded=1&page=3&pageSize=24'
    );

    const parsed = parseFiltersFromUrl(url);
    expect(parsed).toEqual({
      q: 'Shopify',
      sources: ['djinni', 'linkedin'],
      tags: ['Vue', 'Liquid'],
      tagMode: 'all',
      experienceMax: 4,
      workFormat: 'remote',
      salaryMin: 3000,
      status: 'saved',
      sort: 'relevance',
      minScore: 60,
      since: 1700000000000,
      day: '2026-12-24',
      showShielded: true,
      page: 3,
      pageSize: 24
    });
  });

  it('falls back safely on invalid/malicious URL params', () => {
    const url = new URL(
      'https://jobfeed.example/?exp=abc&format=mars&status=admin&sort=drop&day=2026-99-xx&page=-5&pageSize=999&showShielded=0'
    );

    const parsed = parseFiltersFromUrl(url);
    expect(parsed.experienceMax).toBeNull();
    expect(parsed.workFormat).toBe('all');
    expect(parsed.status).toBe('all');
    expect(parsed.sort).toBeUndefined();
    expect(parsed.day).toBeNull();
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(12);
    expect(parsed.showShielded).toBe(false);
  });
});
