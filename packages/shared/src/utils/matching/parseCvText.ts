import type { WorkFormat } from '../../types/job.ts';
import type { CandidateProfile, EnglishLevel } from '../../types/profile.ts';
import { DEFAULT_STOP_WORDS } from '../../constants/profiles.ts';

const SKILL_DETECTORS: ReadonlyArray<{ label: string; pattern: RegExp; coreCandidate?: boolean }> = [
  { label: 'Vue', pattern: /\bvue(?:\.?js|\s*[23])?\b/i, coreCandidate: true },
  { label: 'Nuxt', pattern: /\bnuxt(?:\.?js|\s*[234])?\b/i, coreCandidate: true },
  { label: 'Shopify', pattern: /\bshopify(?:\s+plus)?\b/i, coreCandidate: true },
  { label: 'Liquid', pattern: /\bliquid\b/i, coreCandidate: true },
  { label: 'React', pattern: /\breact(?:\.?js)?\b/i, coreCandidate: true },
  { label: 'Next.js', pattern: /\bnext\.?js\b/i, coreCandidate: true },
  { label: 'Svelte', pattern: /\bsvelte(?:kit)?\b/i, coreCandidate: true },
  { label: 'Angular', pattern: /\bangular\b/i, coreCandidate: true },
  { label: 'Node.js', pattern: /\bnode(?:\.?js)?\b/i, coreCandidate: true },
  { label: 'Python', pattern: /\bpython\b/i, coreCandidate: true },
  { label: 'PHP', pattern: /\bphp\b/i, coreCandidate: true },
  { label: 'Laravel', pattern: /\blaravel\b/i, coreCandidate: true },
  { label: 'Go', pattern: /\bgolang\b|\bgo\s+\d/i, coreCandidate: true },
  { label: 'TypeScript', pattern: /\btypescript\b/i },
  { label: 'JavaScript', pattern: /\bjavascript\b|\bes6\+?\b/i },
  { label: 'Pinia', pattern: /\bpinia\b|\bvuex\b/i },
  { label: 'Tailwind', pattern: /\btailwind(?:\s*css)?\b/i },
  { label: 'SCSS', pattern: /\b(?:scss|sass)\b/i },
  { label: 'GraphQL', pattern: /\bgraphql\b/i },
  { label: 'PostgreSQL', pattern: /\bpostgres(?:ql)?\b/i },
  { label: 'Cloudflare', pattern: /\bcloudflare\b/i },
  { label: 'Docker', pattern: /\bdocker\b/i },
  { label: 'E-commerce', pattern: /\be-?commerce\b|\bheadless\b|\bstorefront\b/i },
  { label: 'Amplitude', pattern: /\bamplitude\b/i },
  { label: 'GA4', pattern: /\bga4\b|google\s+analytics/i },
  { label: 'WebSockets', pattern: /\bwebsockets?\b/i },
  { label: 'Vite', pattern: /\bvite\b/i }
];

function detectEnglishLevel(text: string): EnglishLevel {
  const lower = text.toLowerCase();
  if (/english[^.\n]{0,30}\b(?:a1|a2|pre[\s-]?intermediate|elementary)\b/.test(lower)) return 'a2';
  if (/english[^.\n]{0,30}\b(?:c1|c2|fluent|advanced|proficient)\b/.test(lower)) return 'c1';
  if (/english[^.\n]{0,30}\b(?:b2|upper[\s-]?intermediate)\b/.test(lower)) return 'b2';
  if (/english[^.\n]{0,30}\b(?:b1|intermediate)\b/.test(lower)) return 'b1';
  return 'any';
}

function detectExperienceYears(text: string): number | null {
  const match = text.match(/(\d{1,2})\s*\+?\s*(?:years?|yrs?|років|роки|рік)\s+(?:of\s+)?(?:experience|досвіду)/i);
  if (match?.[1]) {
    const val = Number.parseInt(match[1], 10);
    if (Number.isFinite(val) && val >= 0 && val <= 25) return val;
  }
  return null;
}

function detectWorkFormat(text: string): WorkFormat {
  if (/\bremote\b|віддалено/i.test(text)) return 'remote';
  if (/\bhybrid\b|гібрид/i.test(text)) return 'hybrid';
  return 'all';
}

/**
 * Локально витягує стек, досвід, англійську та формат роботи з вставленого тексту CV.
 */
export function parseCvText(rawText: string): CandidateProfile {
  const text = rawText.trim();

  const coreSkills: string[] = [];
  const secondarySkills: string[] = [];

  for (const detector of SKILL_DETECTORS) {
    if (!detector.pattern.test(text)) continue;

    if (detector.coreCandidate && coreSkills.length < 5) {
      coreSkills.push(detector.label);
    } else {
      secondarySkills.push(detector.label);
    }
  }

  // Якщо жодного core-фреймворку не знайдено — переносимо перші 2 знайдені скіли в core
  if (coreSkills.length === 0 && secondarySkills.length > 0) {
    coreSkills.push(...secondarySkills.splice(0, 2));
  }

  return {
    name: 'Мій профіль із CV',
    coreSkills,
    secondarySkills: secondarySkills.slice(0, 10),
    experienceYears: detectExperienceYears(text),
    preferredFormat: detectWorkFormat(text),
    englishLevel: detectEnglishLevel(text),
    stopWords: [...DEFAULT_STOP_WORDS.slice(0, 4)]
  };
}
