import { describe, expect, it } from 'vitest';
import { enMessages } from './messages/en.ts';
import { ukMessages } from './messages/uk.ts';
import { selectPlural } from './plural.ts';
import { formatPlural, getMessages, interpolate, resolveLocale } from './translate.ts';
import type { PluralForms } from './types.ts';

function collectLeafEntries(
  obj: Record<string, unknown>,
  prefix = ''
): Array<{ path: string; value: unknown }> {
  const entries: Array<{ path: string; value: unknown }> = [];
  for (const [key, val] of Object.entries(obj)) {
    const nextPath = prefix ? `${prefix}.${key}` : key;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const record = val as Record<string, unknown>;
      // PluralForms object is treated as a leaf
      if (typeof record.one === 'string' && typeof record.many === 'string') {
        entries.push({ path: nextPath, value: record });
      } else {
        entries.push(...collectLeafEntries(record, nextPath));
      }
    } else {
      entries.push({ path: nextPath, value: val });
    }
  }
  return entries;
}

function extractPlaceholders(str: string): string[] {
  return [...str.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]).sort();
}

describe('i18n: resolveLocale & getMessages', () => {
  it('resolves valid locales case-insensitively and falls back to uk', () => {
    expect(resolveLocale('uk')).toBe('uk');
    expect(resolveLocale('en')).toBe('en');
    expect(resolveLocale(' EN ')).toBe('en');
    expect(resolveLocale('UK')).toBe('uk');
    expect(resolveLocale('de')).toBe('uk');
    expect(resolveLocale('')).toBe('uk');
    expect(resolveLocale(null)).toBe('uk');
    expect(resolveLocale(undefined)).toBe('uk');
  });

  it('returns matching dictionaries for uk and en', () => {
    expect(getMessages('uk').feed.title).toBe('Стрічка вакансій');
    expect(getMessages('en').feed.title).toBe('Job Feed');
  });
});

describe('i18n: Intl.PluralRules (Ukrainian & English)', () => {
  const ukJobsAcc: PluralForms = ukMessages.common.plurals.jobsAcc;
  const ukNewAdj: PluralForms = ukMessages.common.plurals.newAdj;
  const enJobsAcc: PluralForms = enMessages.common.plurals.jobsAcc;

  it('selects correct Ukrainian accusative forms across Slavic plural categories', () => {
    const cases: Array<[number, string]> = [
      [0, 'вакансій'],
      [1, 'вакансію'],
      [2, 'вакансії'],
      [3, 'вакансії'],
      [4, 'вакансії'],
      [5, 'вакансій'],
      [11, 'вакансій'],
      [12, 'вакансій'],
      [14, 'вакансій'],
      [21, 'вакансію'],
      [22, 'вакансії'],
      [25, 'вакансій'],
      [101, 'вакансію']
    ];
    for (const [count, expected] of cases) {
      expect(selectPlural('uk', count, ukJobsAcc), `count=${count}`).toBe(expected);
    }
  });

  it('selects correct Ukrainian adjective forms for new jobs banner', () => {
    expect(formatPlural('uk', 1, ukNewAdj)).toBe('нова');
    expect(formatPlural('uk', 2, ukNewAdj)).toBe('нові');
    expect(formatPlural('uk', 4, ukNewAdj)).toBe('нові');
    expect(formatPlural('uk', 5, ukNewAdj)).toBe('нових');
    expect(formatPlural('uk', 11, ukNewAdj)).toBe('нових');
    expect(formatPlural('uk', 21, ukNewAdj)).toBe('нова');
  });

  it('selects correct English singular/plural forms', () => {
    expect(selectPlural('en', 0, enJobsAcc)).toBe('jobs');
    expect(selectPlural('en', 1, enJobsAcc)).toBe('job');
    expect(selectPlural('en', 2, enJobsAcc)).toBe('jobs');
    expect(selectPlural('en', 21, enJobsAcc)).toBe('jobs');
  });
});

describe('i18n: interpolate', () => {
  it('replaces named placeholders and preserves unknown ones', () => {
    expect(interpolate('Checked {found} {unit} (+{created})', { found: 12, unit: 'jobs', created: 3 })).toBe(
      'Checked 12 jobs (+3)'
    );
    expect(interpolate('Hello {name}, {missing}', { name: 'JobFeed' })).toBe(
      'Hello JobFeed, {missing}'
    );
    expect(interpolate('No params here')).toBe('No params here');
  });
});

describe('i18n: dictionary parity (ukMessages <-> enMessages)', () => {
  it('keeps identical key paths, non-empty strings, and matching placeholders', () => {
    const ukLeaves = collectLeafEntries(ukMessages as unknown as Record<string, unknown>);
    const enLeaves = collectLeafEntries(enMessages as unknown as Record<string, unknown>);

    expect(enLeaves.map((e) => e.path)).toEqual(ukLeaves.map((e) => e.path));

    const enMap = new Map(enLeaves.map((e) => [e.path, e.value]));
    for (const { path, value: ukVal } of ukLeaves) {
      const enVal = enMap.get(path);
      if (typeof ukVal === 'string') {
        expect(typeof enVal, `${path} should be string`).toBe('string');
        expect(ukVal.trim().length, `uk.${path} must be non-empty`).toBeGreaterThan(0);
        expect((enVal as string).trim().length, `en.${path} must be non-empty`).toBeGreaterThan(0);
        expect(
          extractPlaceholders(enVal as string),
          `placeholders mismatch at ${path}`
        ).toEqual(extractPlaceholders(ukVal));
      } else {
        const ukPlural = ukVal as PluralForms;
        const enPlural = enVal as PluralForms;
        expect(ukPlural.one.length).toBeGreaterThan(0);
        expect(ukPlural.many.length).toBeGreaterThan(0);
        expect(enPlural.one.length).toBeGreaterThan(0);
        expect(enPlural.many.length).toBeGreaterThan(0);
      }
    }
  });
});
