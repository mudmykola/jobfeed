import type { WorkFormat } from './job.ts';

export type EnglishLevel = 'any' | 'a2' | 'b1' | 'b2' | 'c1';

export type ShieldMode = 'off' | 'warn' | 'hide';

export type ShieldKey = 'gamblingScam' | 'excludeLead' | 'excludeJunior' | 'languageMismatch';

export type KnownLanguageCode = 'de' | 'pl' | 'fr' | 'es' | 'cs' | 'nl' | 'it';

export const KNOWN_LANGUAGE_OPTIONS: ReadonlyArray<{
  code: KnownLanguageCode;
  label: string;
  short: string;
}> = [
  { code: 'de', label: 'Німецька', short: 'DE' },
  { code: 'pl', label: 'Польська', short: 'PL' },
  { code: 'fr', label: 'Французька', short: 'FR' },
  { code: 'es', label: 'Іспанська', short: 'ES' },
  { code: 'cs', label: 'Чеська', short: 'CS' },
  { code: 'nl', label: 'Нідерландська', short: 'NL' },
  { code: 'it', label: 'Італійська', short: 'IT' }
] as const;

export interface ProfileShields {
  /** Гемблінг / iGaming / Скам / Сірі ніші */
  gamblingScam: ShieldMode;
  /** Lead / Tech Lead / Team Lead / Head / Staff / Principal / Architect */
  excludeLead: ShieldMode;
  /** Junior / Intern / Trainee */
  excludeJunior: ShieldMode;
  /** Мовні вимоги (EN вище рівня профілю або інші іноземні мови) */
  languageMismatch: ShieldMode;
}

export const DEFAULT_PROFILE_SHIELDS: ProfileShields = {
  gamblingScam: 'off',
  excludeLead: 'off',
  excludeJunior: 'off',
  languageMismatch: 'off'
};

/**
 * М'які дефолти для вже збереженого профілю без поля `shields` —
 * нічого не приховують без згоди, але підсвічують бейджами.
 */
export const LEGACY_PROFILE_SHIELDS: ProfileShields = {
  gamblingScam: 'warn',
  excludeLead: 'off',
  excludeJunior: 'off',
  languageMismatch: 'warn'
};

export interface CandidateProfile {
  name?: string;
  coreSkills: string[];
  secondarySkills: string[];
  experienceYears: number | null;
  preferredFormat: WorkFormat;
  englishLevel: EnglishLevel;
  knownLanguages?: KnownLanguageCode[];
  shields?: ProfileShields;
  stopWords: string[];
  alertWebhookUrl?: string;
}

export interface ProfilePreset {
  id: string;
  label: string;
  description: string;
  profile: CandidateProfile | null;
}

export interface TrackerUiPrefs {
  activityMode?: 'bar' | 'line';
  skipDonutMode?: 'pre' | 'post';
  summaryMonthlyMode?: 'activity' | 'flow';
  summarySalaryMode?: 'bands' | 'stacks';
  summaryStackTab?: 'demanded' | 'gaps';
  summaryCompanyTab?: 'salary' | 'active' | 'convert' | 'ignored';
  tableSortCol?: 'updated' | 'salary' | 'stage' | 'score';
  tableSortDir?: 'asc' | 'desc';
}

export function sanitizeTrackerUiPrefs(raw: unknown): TrackerUiPrefs {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: TrackerUiPrefs = {};
  if (obj.activityMode === 'bar' || obj.activityMode === 'line') out.activityMode = obj.activityMode;
  if (obj.skipDonutMode === 'pre' || obj.skipDonutMode === 'post') out.skipDonutMode = obj.skipDonutMode;
  if (obj.summaryMonthlyMode === 'activity' || obj.summaryMonthlyMode === 'flow') {
    out.summaryMonthlyMode = obj.summaryMonthlyMode;
  }
  if (obj.summarySalaryMode === 'bands' || obj.summarySalaryMode === 'stacks') {
    out.summarySalaryMode = obj.summarySalaryMode;
  }
  if (obj.summaryStackTab === 'demanded' || obj.summaryStackTab === 'gaps') {
    out.summaryStackTab = obj.summaryStackTab;
  }
  if (
    obj.summaryCompanyTab === 'salary' ||
    obj.summaryCompanyTab === 'active' ||
    obj.summaryCompanyTab === 'convert' ||
    obj.summaryCompanyTab === 'ignored'
  ) {
    out.summaryCompanyTab = obj.summaryCompanyTab;
  }
  if (
    obj.tableSortCol === 'updated' ||
    obj.tableSortCol === 'salary' ||
    obj.tableSortCol === 'stage' ||
    obj.tableSortCol === 'score'
  ) {
    out.tableSortCol = obj.tableSortCol;
  }
  if (obj.tableSortDir === 'asc' || obj.tableSortDir === 'desc') {
    out.tableSortDir = obj.tableSortDir;
  }
  return out;
}

export interface WorkspaceSummary {
  id: string;
  syncKey: string;
  trackerCount: number;
  skippedCount: number;
  notesCount: number;
  updatedAtMs: number;
}
