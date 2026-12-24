import {
  isProfileConfigured,
  PROFILE_COOKIE_NAME,
  type CandidateProfile,
  type EnglishLevel,
  type WorkFormat
} from '@jobfeed/shared';
import type { Cookies } from '@sveltejs/kit';

function sanitizeStringArray(input: unknown, maxItems = 15): string[] {
  if (!Array.isArray(input)) return [];
  return Array.from(
    new Set(
      input
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((item) => item.length > 0 && item.length <= 40)
    )
  ).slice(0, maxItems);
}

export function sanitizeCandidateProfile(raw: unknown): CandidateProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const formatRaw = obj.preferredFormat;
  const preferredFormat: WorkFormat =
    formatRaw === 'remote' || formatRaw === 'hybrid' || formatRaw === 'office'
      ? formatRaw
      : 'all';

  const engRaw = obj.englishLevel;
  const englishLevel: EnglishLevel =
    engRaw === 'a2' || engRaw === 'b1' || engRaw === 'b2' || engRaw === 'c1'
      ? engRaw
      : 'any';

  const expNum =
    typeof obj.experienceYears === 'number' && Number.isFinite(obj.experienceYears)
      ? Math.max(0, Math.min(25, Math.round(obj.experienceYears)))
      : null;

  const profile: CandidateProfile = {
    name: typeof obj.name === 'string' ? obj.name.trim().slice(0, 48) || undefined : undefined,
    coreSkills: sanitizeStringArray(obj.coreSkills, 10),
    secondarySkills: sanitizeStringArray(obj.secondarySkills, 15),
    experienceYears: expNum,
    preferredFormat,
    englishLevel,
    stopWords: sanitizeStringArray(obj.stopWords, 15)
  };

  return isProfileConfigured(profile) ? profile : null;
}

export function parseProfileCookie(cookies: Cookies): CandidateProfile | null {
  const raw = cookies.get(PROFILE_COOKIE_NAME);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeCandidateProfile(parsed);
  } catch {
    return null;
  }
}
