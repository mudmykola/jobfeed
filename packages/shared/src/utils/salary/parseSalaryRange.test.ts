import { describe, expect, it } from 'vitest';
import { parseSalaryRange } from './parseSalaryRange.ts';

describe('parseSalaryRange', () => {
  it('parses USD ranges with dash and symbols', () => {
    expect(parseSalaryRange('$2500 – $4000')).toEqual({
      min: 2500,
      max: 4000,
      currency: 'USD'
    });
    expect(parseSalaryRange('$3,000 - $4,500')).toEqual({
      min: 3000,
      max: 4500,
      currency: 'USD'
    });
  });

  it('parses "від" and "до" Ukrainian prefixes', () => {
    expect(parseSalaryRange('від $3000')).toEqual({
      min: 3000,
      max: null,
      currency: 'USD'
    });
    expect(parseSalaryRange('до $5000')).toEqual({
      min: null,
      max: 5000,
      currency: 'USD'
    });
  });

  it('parses UAH salary ranges with spaces and грн/₴', () => {
    expect(parseSalaryRange('45 000 – 70 000 грн')).toEqual({
      min: 45000,
      max: 70000,
      currency: 'UAH'
    });
    expect(parseSalaryRange('від 60 000 ₴')).toEqual({
      min: 60000,
      max: null,
      currency: 'UAH'
    });
  });

  it('parses EUR and k-shorthand formats', () => {
    expect(parseSalaryRange('€3k - 4.5k')).toEqual({
      min: 3000,
      max: 4500,
      currency: 'EUR'
    });
    expect(parseSalaryRange('3500 USD')).toEqual({
      min: 3500,
      max: 3500,
      currency: 'USD'
    });
  });

  it('returns null for missing or currency-less strings', () => {
    expect(parseSalaryRange('')).toBeNull();
    expect(parseSalaryRange(null)).toBeNull();
    expect(parseSalaryRange('За домовленістю')).toBeNull();
    expect(parseSalaryRange('2000 - 3000')).toBeNull();
  });

  it('normalizes annual and hourly rates to monthly equivalents', () => {
    expect(parseSalaryRange('$60,000 - $72,000/yr')).toEqual({
      min: 5000,
      max: 6000,
      currency: 'USD'
    });
    expect(parseSalaryRange('$30/hr')).toEqual({
      min: 4800,
      max: 4800,
      currency: 'USD'
    });
  });

  it('ignores trailing bonus clauses when parsing base salary', () => {
    expect(parseSalaryRange('$3000 + $500 bonus')).toEqual({
      min: 3000,
      max: 3000,
      currency: 'USD'
    });
    expect(parseSalaryRange('$3000 + $500')).toEqual({
      min: 3000,
      max: null,
      currency: 'USD'
    });
  });
});
