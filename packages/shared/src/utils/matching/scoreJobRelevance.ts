import type { JobRelevance, NormalizedJob, RelevanceTier } from '../../types/job.ts';
import type { CandidateProfile } from '../../types/profile.ts';
import { hasAnyShieldEnabled } from './detectJobRedFlags.ts';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildSkillRegex(skill: string): RegExp {
  const lower = skill.trim().toLowerCase();
  if (lower === 'vue') return /\bvue(?:\.?js|\s*[23])?\b/i;
  if (lower === 'nuxt') return /\bnuxt(?:\.?js|\s*[234])?\b/i;
  if (lower === 'shopify') return /\bshopify(?:\s+plus)?\b/i;
  if (lower === 'react') return /\breact(?:\.?js)?\b/i;
  if (lower === 'next.js' || lower === 'nextjs') return /\bnext\.?js\b/i;
  if (lower === 'node.js' || lower === 'nodejs') return /\bnode(?:\.?js)?\b/i;
  if (lower === 'tailwind') return /\btailwind(?:\s*css)?\b/i;
  if (lower === 'scss') return /\b(?:scss|sass)\b/i;
  if (lower === 'e-commerce') return /\be-?commerce\b|\bheadless\b|\bstorefront\b|\bdtc\b/i;
  if (lower === 'ga4') return /\bga4\b|google\s+analytics/i;
  if (lower === 'c#') return /c#|\bcsharp\b/i;
  if (lower === '.net') return /\.net\b/i;
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegex(skill.trim())}(?=$|[^\\p{L}\\p{N}])`, 'iu');
}

const DEV_ROLE_PATTERN = /\b(?:developer|engineer|architect|розробник|верстальник|programmer)\b/i;
const NON_DEV_TITLE_PATTERN =
  /\b(?:project\s+manager|product\s+manager|e-?commerce\s+manager|store\s+manager|content\s+manager|growth|marketing|performance\s+manager|media\s+buyer|customer\s+support|success\s+manager|sales|recruiter|hr\b|account\s+manager)\b/i;

const HIGH_ENGLISH_PATTERN =
  /\b(?:c1|c2|fluent|advanced\s+english|upper[\s-]?intermediate|b2\+?)\b|англійськ\w*[\s:-]*(?:b2|c1|c2|upper|fluent|вище\s+середнього)/i;
const C1_ONLY_PATTERN = /\b(?:c1|c2|fluent|advanced\s+english)\b|англійськ\w*[\s:-]*(?:c1|c2|fluent)/i;

const MAJOR_FRAMEWORKS = ['Vue', 'Nuxt', 'Shopify', 'React', 'Next.js', 'Angular', 'Svelte', 'PHP', 'Laravel', 'Python', 'Go', 'Java', 'C#', '.NET', 'Flutter'];
const HEAVY_BACKEND_STACKS = ['PHP', 'Laravel', 'Symfony', 'C#', '.NET', 'Python', 'Django', 'Java', 'Spring', 'Ruby', 'Rails', 'Go', 'Rust'];

export type ScoreableJob = Pick<
  NormalizedJob,
  'title' | 'company' | 'location' | 'experienceYears' | 'tags' | 'descriptionSnippet' | 'fullDescription'
>;

/**
 * Перевіряє, чи потрапляє вакансія в ігнор-лист користувача (по заголовку, компанії або тегах)
 * із точним word-boundary матчингом (напр., «Java» НЕ чіпає «JavaScript»).
 */
export function findMatchingStopWord(
  job: Pick<NormalizedJob, 'title' | 'company' | 'tags'>,
  stopWords: readonly string[] | null | undefined
): string | null {
  if (!stopWords || stopWords.length === 0) return null;
  const title = job.title ?? '';
  const company = job.company ?? '';
  const tags = Array.isArray(job.tags) ? job.tags : [];
  const haystack = `${title} ${company} ${tags.join(' ')}`;

  for (const rawWord of stopWords) {
    const trimmed = rawWord.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (company.trim().toLowerCase() === lower) return trimmed;
    if (tags.some((t) => t.trim().toLowerCase() === lower)) return trimmed;
    if (buildSkillRegex(trimmed).test(haystack)) return trimmed;
  }

  return null;
}

export function isProfileConfigured(profile: CandidateProfile | null | undefined): profile is CandidateProfile {
  if (!profile) return false;
  return (
    profile.coreSkills.length > 0 ||
    profile.secondarySkills.length > 0 ||
    profile.stopWords.length > 0 ||
    profile.preferredFormat !== 'all' ||
    profile.englishLevel !== 'any' ||
    profile.experienceYears !== null ||
    (profile.knownLanguages?.length ?? 0) > 0 ||
    hasAnyShieldEnabled(profile.shields)
  );
}

/**
 * Динамічний розрахунок релевантності вакансії відносно довільного профілю користувача.
 * Якщо профіль не налаштований (null або порожній) — повертає null (нейтральний режим).
 */
export function scoreJobRelevance(
  job: ScoreableJob,
  profile: CandidateProfile | null | undefined
): JobRelevance | null {
  if (!isProfileConfigured(profile)) return null;

  const titleText = job.title ?? '';
  const bodyText = `${job.descriptionSnippet ?? ''} ${job.fullDescription ?? ''} ${(job.tags ?? []).join(' ')}`;
  const combinedText = `${titleText} ${bodyText}`;
  const locationText = (job.location ?? '').toLowerCase();

  let score = 12;
  const matchedSkills: string[] = [];
  const warnings: string[] = [];

  let matchedCoreCount = 0;
  let corePoints = 0;
  let secondaryPoints = 0;

  for (const skill of profile.coreSkills) {
    if (!skill.trim()) continue;
    const regex = buildSkillRegex(skill);
    const inTitle = regex.test(titleText);
    const inBody = regex.test(bodyText);
    if (!inTitle && !inBody) continue;

    matchedCoreCount += 1;
    matchedSkills.push(skill);
    corePoints += 30 + (inTitle ? 12 : 0);
  }

  for (const skill of profile.secondarySkills) {
    if (!skill.trim()) continue;
    if (matchedSkills.some((m) => m.toLowerCase() === skill.toLowerCase())) continue;
    const regex = buildSkillRegex(skill);
    const inTitle = regex.test(titleText);
    const inBody = regex.test(bodyText);
    if (!inTitle && !inBody) continue;

    matchedSkills.push(skill);
    secondaryPoints += 8 + (inTitle ? 4 : 0);
  }

  score += Math.min(68, corePoints);
  score += Math.min(28, secondaryPoints);

  // Формат роботи відносно бажаного у профілі
  const isRemote = /віддалено|remote|весь світ/i.test(`${locationText} ${titleText}`);
  const isHybrid = /гібрид|hybrid/i.test(`${locationText} ${titleText}`);
  const isOfficeOnly =
    !isRemote &&
    !isHybrid &&
    (/тільки офіс|office only|офіс/i.test(`${locationText} ${bodyText}`) || locationText.length > 0);

  if (profile.preferredFormat === 'remote') {
    if (isRemote) {
      score += 10;
    } else if (isOfficeOnly) {
      score -= 14;
      warnings.push('Офіс / без Remote');
    }
  } else if (profile.preferredFormat === 'hybrid' && (isHybrid || isRemote)) {
    score += 8;
  } else if (profile.preferredFormat === 'office' && isOfficeOnly) {
    score += 8;
  }

  // Відповідність досвіду
  if (profile.experienceYears !== null && job.experienceYears !== null) {
    const diff = job.experienceYears - profile.experienceYears;
    if (Math.abs(diff) <= 1.5) {
      score += 8;
    } else if (job.experienceYears === 0 && profile.experienceYears >= 2) {
      score -= 14;
      warnings.push('Intern / Trainee');
    } else if (diff >= 2) {
      score -= 10;
      warnings.push(`${job.experienceYears}+ р. досвіду`);
    }
  }

  // Не-розробницька роль (менеджмент/продажі) при технічних скілах
  const isNonDevTitle = NON_DEV_TITLE_PATTERN.test(titleText) && !DEV_ROLE_PATTERN.test(titleText);
  if (isNonDevTitle && profile.coreSkills.length > 0) {
    score = Math.min(score - 45, 25);
    warnings.push('Не розробка');
  }

  // Інший основний стек або важкий бекенд у заголовку, якого немає у профілі
  if (profile.coreSkills.length > 0) {
    const userSkillsLower = new Set(
      [...profile.coreSkills, ...profile.secondarySkills].map((s) => s.toLowerCase())
    );

    if (matchedCoreCount === 0) {
      const competingInTitle = MAJOR_FRAMEWORKS.some(
        (fw) => !userSkillsLower.has(fw.toLowerCase()) && buildSkillRegex(fw).test(titleText)
      );
      if (competingInTitle) {
        score -= 22;
        warnings.push('Інший стек у заголовку');
      }
    } else {
      const heavyBackendInTitle = HEAVY_BACKEND_STACKS.find(
        (fw) => !userSkillsLower.has(fw.toLowerCase()) && buildSkillRegex(fw).test(titleText)
      );
      if (heavyBackendInTitle) {
        score -= 18;
        warnings.push(`Бекенд у заголовку (${heavyBackendInTitle})`);
      }
    }
  }

  // Ігнор-лист / стоп-слова користувача (перевіряємо title, company, tags та опис із word-boundary)
  const matchedIgnoreWord = findMatchingStopWord(job, profile.stopWords);
  const hitStopWords = matchedIgnoreWord
    ? [matchedIgnoreWord]
    : profile.stopWords.filter((word) => {
        const trimmed = word.trim();
        if (!trimmed) return false;
        return buildSkillRegex(trimmed).test(`${combinedText} ${job.company ?? ''}`);
      });
  if (hitStopWords.length > 0) {
    score -= 30;
    warnings.push(`Ігнор-лист: ${hitStopWords[0]}`);
  }

  // Англійська відносно рівня у профілі
  if (profile.englishLevel === 'a2' || profile.englishLevel === 'b1') {
    if (HIGH_ENGLISH_PATTERN.test(combinedText)) {
      score -= 14;
      warnings.push('Англійська B2+/C1');
    }
  } else if (profile.englishLevel === 'b2') {
    if (C1_ONLY_PATTERN.test(combinedText)) {
      score -= 10;
      warnings.push('Англійська C1/Fluent');
    }
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const tier: RelevanceTier =
    clamped >= 60 ? 'high' : clamped >= 35 ? 'medium' : 'low';

  return {
    score: clamped,
    tier,
    matchedSkills: matchedSkills.slice(0, 6),
    warnings: warnings.slice(0, 4)
  };
}
