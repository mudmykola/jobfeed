import { AVAILABLE_SKILLS } from '../../constants/profiles.ts';
import type { NormalizedJob } from '../../types/job.ts';

function isAsciiWordChar(code: number): boolean {
  return (code >= 48 && code <= 57) || (code >= 97 && code <= 122) || code === 95;
}

function hasSkillToken(haystackLower: string, skillLower: string): boolean {
  if (skillLower === 'c#' || skillLower === '.net') {
    return haystackLower.includes(skillLower);
  }
  const len = skillLower.length;
  let pos = haystackLower.indexOf(skillLower);
  while (pos !== -1) {
    const beforeOk = pos === 0 || !isAsciiWordChar(haystackLower.charCodeAt(pos - 1));
    const afterIdx = pos + len;
    const afterOk =
      afterIdx >= haystackLower.length || !isAsciiWordChar(haystackLower.charCodeAt(afterIdx));
    if (beforeOk && afterOk) return true;
    pos = haystackLower.indexOf(skillLower, pos + 1);
  }
  return false;
}

const SKILLS_LOWER = AVAILABLE_SKILLS.map((skill) => ({
  skill,
  lower: skill.toLowerCase()
}));

export type SkillExtractableJob = Pick<
  NormalizedJob,
  'title' | 'descriptionSnippet' | 'fullDescription' | 'tags'
>;

/**
 * Витягує нормалізований список технологій без RegExp / ICU — викликається 1 раз
 * при збереженні вакансії (scraper-worker) або як швидкий fallback.
 */
export function extractJobSkills(job: SkillExtractableJob): string[] {
  const descSlice = job.fullDescription ? job.fullDescription.slice(0, 900) : '';
  const tags = Array.isArray(job.tags) ? job.tags : [];
  const lower = `${job.title ?? ''} ${job.descriptionSnippet ?? ''} ${descSlice} ${tags.join(' ')}`.toLowerCase();

  const found: string[] = [];
  const seenLower = new Set<string>();

  for (let i = 0; i < SKILLS_LOWER.length; i += 1) {
    const entry = SKILLS_LOWER[i]!;
    if (hasSkillToken(lower, entry.lower)) {
      found.push(entry.skill);
      seenLower.add(entry.lower);
    }
  }

  for (const rawTag of tags) {
    const clean = rawTag.trim();
    if (!clean || clean.length > 24) continue;
    const key = clean.toLowerCase();
    if (seenLower.has(key)) continue;
    seenLower.add(key);
    found.push(clean);
  }

  return found;
}
