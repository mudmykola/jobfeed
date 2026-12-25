import { describe, expect, it } from 'vitest';
import type { CandidateProfile } from '../../types/profile.ts';
import {
  computePrecomputedRedFlagMeta,
  detectActiveJobRedFlags,
  detectAllJobRedFlags,
  getBlockingShield,
  resolveProfileShields
} from './detectJobRedFlags.ts';

const baseProfile: CandidateProfile = {
  name: 'Frontend Dev',
  coreSkills: ['Vue', 'Shopify'],
  secondarySkills: ['TypeScript'],
  experienceYears: 4,
  preferredFormat: 'remote',
  englishLevel: 'b1',
  knownLanguages: [],
  shields: {
    gamblingScam: 'hide',
    excludeLead: 'hide',
    excludeJunior: 'warn',
    languageMismatch: 'hide'
  },
  stopWords: []
};

describe('detectJobRedFlags', () => {
  it('catches gambling/iGaming hidden inside description while NOT false-matching Vue slots', () => {
    const gamblingJob = {
      title: 'Senior Frontend Developer (Vue 3)',
      company: 'Pixel Studio',
      tags: ['Vue', 'TypeScript'],
      descriptionSnippet: 'Building high-load iGaming and online casino platform.',
      fullDescription: null,
      experienceYears: 4
    };

    const vueSlotsJob = {
      title: 'Senior Frontend Developer (Vue 3)',
      company: 'Clean E-commerce',
      tags: ['Vue', 'TypeScript'],
      descriptionSnippet: 'Building reusable UI components with Vue named slots and scoped slots.',
      fullDescription: 'Also manage booking time slots for merchants.',
      experienceYears: 4
    };

    const gamblingFlags = detectActiveJobRedFlags(gamblingJob, baseProfile);
    expect(gamblingFlags.some((f) => f.kind === 'gambling')).toBe(true);
    expect(getBlockingShield(gamblingFlags, resolveProfileShields(baseProfile))).toBe(
      'gamblingScam'
    );

    expect(detectActiveJobRedFlags(vueSlotsJob, baseProfile)).toHaveLength(0);
  });

  it('catches grey/scam niches in Ukrainian and English descriptions', () => {
    const scamJob = {
      title: 'Frontend Developer',
      company: 'FastMoney UA',
      tags: ['JavaScript'],
      descriptionSnippet: 'Крипто-офіс у Києві, високий дохід без досвіду, % від депозитів.',
      fullDescription: null,
      experienceYears: null
    };

    const flags = detectAllJobRedFlags(scamJob, baseProfile);
    expect(flags.some((f) => f.kind === 'scam')).toBe(true);
  });

  it('detects Lead / Head / Principal in title only, not when mentioned in body', () => {
    const leadTitleJob = {
      title: 'Frontend Team Lead (Vue / Shopify)',
      company: 'Agency',
      tags: ['Vue'],
      descriptionSnippet: 'Lead a team of 6 engineers.',
      fullDescription: null,
      experienceYears: 5
    };

    const collabWithLeadJob = {
      title: 'Middle Frontend Developer (Vue)',
      company: 'Agency',
      tags: ['Vue'],
      descriptionSnippet: 'You will collaborate closely with our Tech Lead and Head of Product.',
      fullDescription: null,
      experienceYears: 3
    };

    const leadFlags = detectActiveJobRedFlags(leadTitleJob, baseProfile);
    expect(leadFlags.some((f) => f.kind === 'lead')).toBe(true);
    expect(getBlockingShield(leadFlags, resolveProfileShields(baseProfile))).toBe('excludeLead');

    expect(detectActiveJobRedFlags(collabWithLeadJob, baseProfile)).toHaveLength(0);
  });

  it('detects English level above profile and respects user English level', () => {
    const c1Job = {
      title: 'Frontend Developer',
      company: 'Global',
      tags: ['Vue'],
      descriptionSnippet: 'Requirements: Fluent English (C1) for daily client calls.',
      fullDescription: null,
      experienceYears: 3
    };

    const b1Flags = detectActiveJobRedFlags(c1Job, baseProfile);
    expect(b1Flags.some((f) => f.kind === 'language_en' && f.label === 'EN C1+')).toBe(true);

    const c1Profile: CandidateProfile = { ...baseProfile, englishLevel: 'c1' };
    expect(detectActiveJobRedFlags(c1Job, c1Profile)).toHaveLength(0);
  });

  it('detects required German/Polish without false-matching German client or nice-to-have', () => {
    const germanRequired = {
      title: 'Frontend Developer (Shopify)',
      company: 'DACH Store',
      tags: ['Shopify'],
      descriptionSnippet: 'Requirements: Fluent German (B2/C1) and Shopify Liquid experience.',
      fullDescription: null,
      experienceYears: 3
    };

    const germanTitle = {
      title: 'Frontend Entwickler (m/w/d) Vue.js',
      company: 'Berlin GmbH',
      tags: ['Vue'],
      descriptionSnippet: 'Remote work across EU.',
      fullDescription: null,
      experienceYears: 3
    };

    const germanClientOnly = {
      title: 'Frontend Developer (Vue)',
      company: 'Outsource',
      tags: ['Vue'],
      descriptionSnippet: 'Project for a German client. Working language is English.',
      fullDescription: 'German is a plus, not required.',
      experienceYears: 3
    };

    expect(
      detectActiveJobRedFlags(germanRequired, baseProfile).some(
        (f) => f.kind === 'language_other' && f.label === 'Мова: DE'
      )
    ).toBe(true);
    expect(
      detectActiveJobRedFlags(germanTitle, baseProfile).some(
        (f) => f.kind === 'language_other' && f.label === 'Мова: DE'
      )
    ).toBe(true);
    expect(detectActiveJobRedFlags(germanClientOnly, baseProfile)).toHaveLength(0);

    // If user speaks German, do not flag German!
    const germanSpeaker: CandidateProfile = { ...baseProfile, knownLanguages: ['de'] };
    expect(detectActiveJobRedFlags(germanRequired, germanSpeaker)).toHaveLength(0);
  });

  it('respects warn vs hide shield modes', () => {
    const juniorJob = {
      title: 'Junior Frontend Developer',
      company: 'Startup',
      tags: ['Vue'],
      descriptionSnippet: 'Great first role.',
      fullDescription: null,
      experienceYears: 1
    };

    const flags = detectActiveJobRedFlags(juniorJob, baseProfile);
    expect(flags.some((f) => f.kind === 'junior')).toBe(true);
    // excludeJunior is 'warn', not 'hide'
    expect(getBlockingShield(flags, resolveProfileShields(baseProfile))).toBeNull();
  });

  it('uses O(1) precomputed redFlagMeta without scanning fullDescription', () => {
    const rawJob = {
      title: 'Frontend Lead (Shopify)',
      company: 'DACH Studio',
      tags: ['Shopify'],
      descriptionSnippet: 'Fluent German (C1) required, building online casino checkout.',
      fullDescription: null,
      experienceYears: 5
    };
    const meta = computePrecomputedRedFlagMeta(rawJob);
    expect(meta).toEqual({
      domainFlag: 'gambling',
      seniorityFlag: 'lead',
      requiredEnglishRank: null,
      foreignLanguages: ['de']
    });

    // Even with blank text fields, detectAllJobRedFlags resolves from redFlagMeta directly
    const strippedJob = {
      title: '',
      company: '',
      tags: [],
      descriptionSnippet: '',
      fullDescription: null,
      experienceYears: null,
      redFlagMeta: meta
    };
    const flagsForNonGerman = detectAllJobRedFlags(strippedJob, baseProfile);
    expect(flagsForNonGerman.map((f) => f.kind)).toEqual(['gambling', 'lead', 'language_other']);

    const flagsForGermanSpeaker = detectAllJobRedFlags(strippedJob, {
      ...baseProfile,
      knownLanguages: ['de']
    });
    expect(flagsForGermanSpeaker.map((f) => f.kind)).toEqual(['gambling', 'lead']);
  });
});
