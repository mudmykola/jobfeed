import { describe, expect, it } from 'vitest';
import { getSourceConfig } from '../../constants/sources.ts';
import { parseSourceUrlLabel } from './parseSourceUrlLabel.ts';

describe('getSourceConfig', () => {
  it('returns fallback config for legacy or unknown source slugs instead of undefined', () => {
    const legacy = getSourceConfig('workua');
    expect(legacy.name).toBe('workua');
    expect(legacy.colorVar).toBe('var(--text-muted)');
  });
});

describe('parseSourceUrlLabel', () => {
  it('extracts concise human labels for all supported platforms', () => {
    expect(parseSourceUrlLabel('djinni', 'https://djinni.co/jobs/?all_keywords=Vue')).toBe('Vue');
    expect(
      parseSourceUrlLabel(
        'djinni',
        'https://djinni.co/jobs/?primary_keyword=JavaScript&employment=remote'
      )
    ).toBe('JavaScript · Remote');

    expect(
      parseSourceUrlLabel('dou', 'https://jobs.dou.ua/vacancies/feeds/?category=Front+End&remote')
    ).toBe('Front End · Remote');

    expect(
      parseSourceUrlLabel('happymonday', 'https://happymonday.jobs/jobs-search/frontend-developer')
    ).toBe('Frontend Developer');

    expect(
      parseSourceUrlLabel(
        'linkedin',
        'https://www.linkedin.com/jobs/search/?keywords=Shopify%20Developer&location=European%20Union&f_WT=2&f_TPR=r604800'
      )
    ).toBe('Shopify Developer · EU · 7д');
  });
});
