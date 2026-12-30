import { AVAILABLE_SKILLS } from '../../constants/profiles.ts';
import type { NormalizedJob } from '../../types/job.ts';
import { matchesSkillLower } from './scoreJobRelevance.ts';

const SKILLS_LOWER = AVAILABLE_SKILLS.map((skill) => ({
  skill,
  lower: skill.toLowerCase()
}));

const EXTRACT_DESCRIPTION_LIMIT = 4000;

export type SkillExtractableJob = Pick<
  NormalizedJob,
  'title' | 'descriptionSnippet' | 'fullDescription' | 'tags'
>;

/**
 * Витягує нормалізований список технологій без RegExp / ICU (з урахуванням SKILL_ALIASES) —
 * викликається 1 раз при збереженні вакансії (scraper-worker) або як швидкий fallback.
 */
export function extractJobSkills(job: SkillExtractableJob): string[] {
  const descSlice = job.fullDescription ? job.fullDescription.slice(0, EXTRACT_DESCRIPTION_LIMIT) : '';
  const tags = Array.isArray(job.tags) ? job.tags : [];
  const lower = `${job.title ?? ''} ${job.descriptionSnippet ?? ''} ${descSlice} ${tags.join(' ')}`.toLowerCase();

  const found: string[] = [];
  const seenLower = new Set<string>();

  for (let i = 0; i < SKILLS_LOWER.length; i += 1) {
    const entry = SKILLS_LOWER[i]!;
    if (matchesSkillLower(lower, entry.lower)) {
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
