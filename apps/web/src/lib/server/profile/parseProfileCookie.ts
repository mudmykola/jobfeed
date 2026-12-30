import {
  DEFAULT_PROFILE_SHIELDS,
  isProfileConfigured,
  KNOWN_LANGUAGE_OPTIONS,
  PROFILE_COOKIE_NAME,
  type CandidateProfile,
  type EnglishLevel,
  type KnownLanguageCode,
  type ProfileShields,
  type ShieldMode,
  type WorkFormat
} from '@jobfeed/shared';
import type { Cookies } from '@sveltejs/kit';

const VALID_KNOWN_LANGUAGES = new Set<string>(KNOWN_LANGUAGE_OPTIONS.map((opt) => opt.code));

function sanitizeStringArray(input: unknown, maxItems = 20): string[] {
  if (!Array.isArray(input)) return [];
  return Array.from(
    new Set(
      input
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((item) => item.length > 0 && item.length <= 40)
    )
  ).slice(0, maxItems);
}

function sanitizeShieldMode(raw: unknown, fallback: ShieldMode): ShieldMode {
  return raw === 'off' || raw === 'warn' || raw === 'hide' ? raw : fallback;
}

function sanitizeShields(raw: unknown): ProfileShields | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  return {
    gamblingScam: sanitizeShieldMode(obj.gamblingScam, DEFAULT_PROFILE_SHIELDS.gamblingScam),
    excludeLead: sanitizeShieldMode(obj.excludeLead, DEFAULT_PROFILE_SHIELDS.excludeLead),
    excludeJunior: sanitizeShieldMode(obj.excludeJunior, DEFAULT_PROFILE_SHIELDS.excludeJunior),
    languageMismatch: sanitizeShieldMode(
      obj.languageMismatch,
      DEFAULT_PROFILE_SHIELDS.languageMismatch
    )
  };
}

function sanitizeKnownLanguages(raw: unknown): KnownLanguageCode[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((item) => (typeof item === 'string' ? item.trim().toLowerCase() : ''))
        .filter((item): item is KnownLanguageCode => VALID_KNOWN_LANGUAGES.has(item))
    )
  );
}

function sanitizeWebhookUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, 256);
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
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

  const knownLanguages = sanitizeKnownLanguages(obj.knownLanguages);
  const shields = sanitizeShields(obj.shields);
  const alertWebhookUrl = sanitizeWebhookUrl(obj.alertWebhookUrl);

  const profile: CandidateProfile = {
    name: typeof obj.name === 'string' ? obj.name.trim().slice(0, 48) || undefined : undefined,
    coreSkills: sanitizeStringArray(obj.coreSkills, 10),
    secondarySkills: sanitizeStringArray(obj.secondarySkills, 15),
    experienceYears: expNum,
    preferredFormat,
    englishLevel,
    ...(knownLanguages.length > 0 ? { knownLanguages } : {}),
    ...(shields ? { shields } : {}),
    ...(alertWebhookUrl ? { alertWebhookUrl } : {}),
    stopWords: sanitizeStringArray(obj.stopWords, 20)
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
