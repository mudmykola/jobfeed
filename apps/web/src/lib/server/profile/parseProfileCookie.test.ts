import { PROFILE_COOKIE_NAME } from '@jobfeed/shared';
import type { Cookies } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { parseProfileCookie, sanitizeCandidateProfile } from './parseProfileCookie.ts';

function mockCookies(map: Record<string, string>): Cookies {
  return {
    get: (name: string) => map[name]
  } as unknown as Cookies;
}

describe('sanitizeCandidateProfile & parseProfileCookie', () => {
  it('sanitizes skills, shields, knownLanguages, stopWords, and experience clamping', () => {
    const profile = sanitizeCandidateProfile({
      name: '  Vue + Shopify  ',
      coreSkills: ['Vue', 'Vue', '  Shopify ', ''],
      secondarySkills: ['TypeScript'],
      experienceYears: 40,
      preferredFormat: 'remote',
      englishLevel: 'b1',
      knownLanguages: ['DE', 'pl', 'invalid', 'de'],
      shields: {
        gamblingScam: 'hide',
        excludeLead: 'warn',
        excludeJunior: 'bogus',
        languageMismatch: 'hide'
      },
      stopWords: ['Java', 'java', '  gambling  ']
    });

    expect(profile).not.toBeNull();
    expect(profile?.name).toBe('Vue + Shopify');
    expect(profile?.coreSkills).toEqual(['Vue', 'Shopify']);
    expect(profile?.experienceYears).toBe(25);
    expect(profile?.knownLanguages).toEqual(['de', 'pl']);
    expect(profile?.shields).toEqual({
      gamblingScam: 'hide',
      excludeLead: 'warn',
      excludeJunior: 'off',
      languageMismatch: 'hide'
    });
    expect(profile?.stopWords).toEqual(['Java', 'java', 'gambling']);
  });

  it('keeps profile configured when ONLY shields are enabled', () => {
    const profile = sanitizeCandidateProfile({
      coreSkills: [],
      secondarySkills: [],
      experienceYears: null,
      preferredFormat: 'all',
      englishLevel: 'any',
      shields: {
        gamblingScam: 'hide',
        excludeLead: 'off',
        excludeJunior: 'off',
        languageMismatch: 'off'
      },
      stopWords: []
    });

    expect(profile).not.toBeNull();
    expect(profile?.shields?.gamblingScam).toBe('hide');
  });

  it('returns null for empty neutral profile or malformed cookie JSON', () => {
    expect(
      sanitizeCandidateProfile({
        coreSkills: [],
        secondarySkills: [],
        experienceYears: null,
        preferredFormat: 'all',
        englishLevel: 'any',
        stopWords: []
      })
    ).toBeNull();

    expect(parseProfileCookie(mockCookies({ [PROFILE_COOKIE_NAME]: '{broken json' }))).toBeNull();
    expect(parseProfileCookie(mockCookies({}))).toBeNull();
  });
});
