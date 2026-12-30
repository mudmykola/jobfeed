import type { JobRelevance, NormalizedJob, RelevanceTier } from '../../types/job.ts';
import type { CandidateProfile } from '../../types/profile.ts';
import { hasAnyShieldEnabled } from './detectJobRedFlags.ts';

function isWordCharCode(code: number): boolean {
  return (
    (code >= 48 && code <= 57) || // 0-9
    (code >= 97 && code <= 122) || // a-z
    (code >= 0x0400 && code <= 0x04ff) || // Cyrillic
    code === 95 // _
  );
}

/**
 * Надшвидкий word-boundary пошук без RegExp та ICU `\p{L}` (0ms cold start у V8).
 * Коректно відрізняє `java` від `javascript` і працює однаково для латиниці та кирилиці.
 */
function containsWholeToken(haystackLower: string, needleLower: string): boolean {
  const len = needleLower.length;
  if (len === 0) return false;

  let pos = haystackLower.indexOf(needleLower);
  while (pos !== -1) {
    const beforeOk = pos === 0 || !isWordCharCode(haystackLower.charCodeAt(pos - 1));
    const afterIdx = pos + len;
    const afterOk =
      afterIdx >= haystackLower.length || !isWordCharCode(haystackLower.charCodeAt(afterIdx));
    if (beforeOk && afterOk) return true;
    pos = haystackLower.indexOf(needleLower, pos + 1);
  }
  return false;
}

const SKILL_ALIASES: Record<string, readonly string[]> = {
  vue: ['vue', 'vue.js', 'vuejs', 'vue 2', 'vue 3', 'vue2', 'vue3'],
  nuxt: ['nuxt', 'nuxt.js', 'nuxtjs', 'nuxt 2', 'nuxt 3', 'nuxt 4', 'nuxt2', 'nuxt3', 'nuxt4'],
  shopify: ['shopify', 'shopify plus'],
  react: ['react', 'react.js', 'reactjs'],
  'next.js': ['next.js', 'nextjs'],
  nextjs: ['next.js', 'nextjs'],
  'node.js': ['node.js', 'nodejs'],
  nodejs: ['node.js', 'nodejs'],
  tailwind: ['tailwind', 'tailwindcss', 'tailwind css'],
  scss: ['scss', 'sass'],
  'e-commerce': ['e-commerce', 'ecommerce', 'headless', 'storefront', 'dtc'],
  ga4: ['ga4', 'google analytics'],
  'c#': ['c#', 'csharp'],
  '.net': ['.net', 'dotnet']
};

export function matchesSkillLower(haystackLower: string, skillLower: string): boolean {
  const aliases = SKILL_ALIASES[skillLower];
  if (aliases) {
    for (let i = 0; i < aliases.length; i += 1) {
      const alias = aliases[i]!;
      if (alias === 'c#' || alias === '.net') {
        if (haystackLower.includes(alias)) return true;
      } else if (containsWholeToken(haystackLower, alias)) {
        return true;
      }
    }
    return false;
  }
  return containsWholeToken(haystackLower, skillLower);
}

const DEV_ROLE_TOKENS = [
  'developer',
  'engineer',
  'architect',
  'programmer',
  'розробник',
  'верстальник'
] as const;

const NON_DEV_TITLE_TOKENS = [
  'project manager',
  'product manager',
  'e-commerce manager',
  'ecommerce manager',
  'store manager',
  'content manager',
  'growth',
  'marketing',
  'performance manager',
  'media buyer',
  'customer support',
  'success manager',
  'sales',
  'recruiter',
  'hr',
  'account manager'
] as const;

const HIGH_ENGLISH_TOKENS = [
  'c1',
  'c2',
  'fluent',
  'advanced english',
  'upper-intermediate',
  'upper intermediate',
  'b2',
  'b2+',
  'вище середнього'
] as const;

const C1_ONLY_TOKENS = ['c1', 'c2', 'fluent', 'advanced english'] as const;

const MAJOR_FRAMEWORKS = [
  'Vue',
  'Nuxt',
  'Shopify',
  'React',
  'Next.js',
  'Angular',
  'Svelte',
  'PHP',
  'Laravel',
  'Python',
  'Go',
  'Java',
  'C#',
  '.NET',
  'Flutter'
].map((name) => ({ name, lower: name.toLowerCase() }));

const HEAVY_BACKEND_STACKS = [
  'PHP',
  'Laravel',
  'Symfony',
  'C#',
  '.NET',
  'Python',
  'Django',
  'Java',
  'Spring',
  'Ruby',
  'Rails',
  'Go',
  'Rust'
].map((name) => ({ name, lower: name.toLowerCase() }));

const MAX_SCORE_DESC_CHARS = 650;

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
  const companyLower = (job.company ?? '').trim().toLowerCase();
  const tags = Array.isArray(job.tags) ? job.tags : [];
  const haystackLower = `${job.title ?? ''} ${job.company ?? ''} ${tags.join(' ')}`.toLowerCase();

  for (const rawWord of stopWords) {
    const trimmed = rawWord.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (companyLower === lower) return trimmed;
    if (tags.some((t) => t.trim().toLowerCase() === lower)) return trimmed;
    if (matchesSkillLower(haystackLower, lower)) return trimmed;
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

  const titleLower = (job.title ?? '').toLowerCase();
  const descSlice = job.fullDescription ? job.fullDescription.slice(0, MAX_SCORE_DESC_CHARS) : '';
  const bodyLower = `${job.descriptionSnippet ?? ''} ${descSlice} ${(job.tags ?? []).join(' ')}`.toLowerCase();
  const combinedLower = `${titleLower} ${bodyLower}`;
  const locationLower = (job.location ?? '').toLowerCase();

  let score = 12;
  const matchedSkills: string[] = [];
  const matchedLower = new Set<string>();
  const warnings: string[] = [];

  let matchedCoreCount = 0;
  let corePoints = 0;
  let secondaryPoints = 0;

  for (const skill of profile.coreSkills) {
    const trimmed = skill.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    const inTitle = matchesSkillLower(titleLower, lower);
    const inBody = inTitle ? false : matchesSkillLower(bodyLower, lower);
    if (!inTitle && !inBody) continue;

    matchedCoreCount += 1;
    matchedSkills.push(skill);
    matchedLower.add(lower);
    corePoints += 30 + (inTitle ? 12 : 0);
  }

  for (const skill of profile.secondarySkills) {
    const trimmed = skill.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (matchedLower.has(lower)) continue;
    const inTitle = matchesSkillLower(titleLower, lower);
    const inBody = inTitle ? false : matchesSkillLower(bodyLower, lower);
    if (!inTitle && !inBody) continue;

    matchedSkills.push(skill);
    matchedLower.add(lower);
    secondaryPoints += 8 + (inTitle ? 4 : 0);
  }

  score += Math.min(68, corePoints);
  score += Math.min(28, secondaryPoints);

  // Формат роботи відносно бажаного у профілі
  const locAndTitle = `${locationLower} ${titleLower}`;
  const isRemote =
    locAndTitle.includes('віддалено') ||
    locAndTitle.includes('remote') ||
    locAndTitle.includes('весь світ');
  const isHybrid =
    !isRemote && (locAndTitle.includes('гібрид') || locAndTitle.includes('hybrid'));
  const isOfficeOnly =
    !isRemote &&
    !isHybrid &&
    (locationLower.length > 0 ||
      bodyLower.includes('тільки офіс') ||
      bodyLower.includes('office only') ||
      bodyLower.includes('офіс'));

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
  if (profile.coreSkills.length > 0) {
    const hasNonDev = NON_DEV_TITLE_TOKENS.some((t) => containsWholeToken(titleLower, t));
    const hasDev = hasNonDev && DEV_ROLE_TOKENS.some((t) => containsWholeToken(titleLower, t));
    if (hasNonDev && !hasDev) {
      score = Math.min(score - 45, 25);
      warnings.push('Не розробка');
    }

    const userSkillsLower = new Set(
      [...profile.coreSkills, ...profile.secondarySkills].map((s) => s.toLowerCase())
    );

    if (matchedCoreCount === 0) {
      const competingInTitle = MAJOR_FRAMEWORKS.some(
        (fw) => !userSkillsLower.has(fw.lower) && matchesSkillLower(titleLower, fw.lower)
      );
      if (competingInTitle) {
        score -= 22;
        warnings.push('Інший стек у заголовку');
      }
    } else {
      const heavyBackendInTitle = HEAVY_BACKEND_STACKS.find(
        (fw) => !userSkillsLower.has(fw.lower) && matchesSkillLower(titleLower, fw.lower)
      );
      if (heavyBackendInTitle) {
        score -= 18;
        warnings.push(`Бекенд у заголовку (${heavyBackendInTitle.name})`);
      }
    }
  }

  // Ігнор-лист / стоп-слова користувача
  if (profile.stopWords.length > 0) {
    let matchedIgnoreWord = findMatchingStopWord(job, profile.stopWords);
    if (!matchedIgnoreWord) {
      for (const rawWord of profile.stopWords) {
        const trimmed = rawWord.trim();
        if (!trimmed) continue;
        if (matchesSkillLower(bodyLower, trimmed.toLowerCase())) {
          matchedIgnoreWord = trimmed;
          break;
        }
      }
    }
    if (matchedIgnoreWord) {
      score -= 30;
      warnings.push(`Ігнор-лист: ${matchedIgnoreWord}`);
    }
  }

  // Англійська відносно рівня у профілі
  if (profile.englishLevel === 'a2' || profile.englishLevel === 'b1') {
    if (HIGH_ENGLISH_TOKENS.some((t) => containsWholeToken(combinedLower, t))) {
      score -= 14;
      warnings.push('Англійська B2+/C1');
    }
  } else if (profile.englishLevel === 'b2') {
    if (C1_ONLY_TOKENS.some((t) => containsWholeToken(combinedLower, t))) {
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
