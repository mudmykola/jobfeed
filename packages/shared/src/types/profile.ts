import type { WorkFormat } from './job.ts';

export type EnglishLevel = 'any' | 'a2' | 'b1' | 'b2' | 'c1';

export interface CandidateProfile {
  name?: string;
  coreSkills: string[];
  secondarySkills: string[];
  experienceYears: number | null;
  preferredFormat: WorkFormat;
  englishLevel: EnglishLevel;
  stopWords: string[];
}

export interface ProfilePreset {
  id: string;
  label: string;
  description: string;
  profile: CandidateProfile | null;
}
