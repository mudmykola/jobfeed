import type { JobRedFlag, NormalizedJob } from '../../types/job.ts';
import {
  DEFAULT_PROFILE_SHIELDS,
  LEGACY_PROFILE_SHIELDS,
  type CandidateProfile,
  type EnglishLevel,
  type KnownLanguageCode,
  type ProfileShields,
  type ShieldKey
} from '../../types/profile.ts';

export type RedFlagInspectableJob = Pick<
  NormalizedJob,
  'title' | 'company' | 'tags' | 'descriptionSnippet' | 'fullDescription' | 'experienceYears'
>;

export function hasAnyShieldEnabled(shields: ProfileShields | null | undefined): boolean {
  if (!shields) return false;
  return (
    shields.gamblingScam !== 'off' ||
    shields.excludeLead !== 'off' ||
    shields.excludeJunior !== 'off' ||
    shields.languageMismatch !== 'off'
  );
}

export function resolveProfileShields(
  profile: CandidateProfile | null | undefined
): ProfileShields {
  if (!profile) return { ...DEFAULT_PROFILE_SHIELDS };
  if (!profile.shields) return { ...LEGACY_PROFILE_SHIELDS };
  return {
    gamblingScam: profile.shields.gamblingScam ?? DEFAULT_PROFILE_SHIELDS.gamblingScam,
    excludeLead: profile.shields.excludeLead ?? DEFAULT_PROFILE_SHIELDS.excludeLead,
    excludeJunior: profile.shields.excludeJunior ?? DEFAULT_PROFILE_SHIELDS.excludeJunior,
    languageMismatch: profile.shields.languageMismatch ?? DEFAULT_PROFILE_SHIELDS.languageMismatch
  };
}

// 1. Гемблінг / iGaming — НЕ чіпає Vue <slot> чи time slots
const GAMBLING_PATTERN =
  /\b(?:igaming|i-gaming|gambling|online\s+casino|live\s+casino|casino\s+(?:platform|games?|slots?|brand|product|provider)|sportsbook|sports?\s+betting|online\s+betting|betting\s+(?:platform|product|app|exchange)|bookmaker|poker\s+(?:room|platform)|crash\s+games?|slot\s+games?)\b|(?:гемблінг|гемблинг|онлайн[\s-]?казино|казино|букмекер|беттінг|беттинг|ставк[иа]\s+на\s+спорт|ігорн\w*\s+(?:бізнес|індустрі))/iu;

const GAMBLING_COMPANY_PATTERN =
  /\b(?:casino|bet|betting|slots|igaming|gambling|poker|parimatch|favbet|pin-up|pinup|1xbet|ggbet|vbet|cosmolot|slots\s+city|softswiss|slotegrator|pragmatic\s+play|evolution\s+gaming|betinvest|digitain|gr8\s+tech|booming\s+games)\b/i;

// 2. Скам / Сірі ніші / Офісні кол-центри
const SCAM_GREY_PATTERN =
  /\b(?:binary\s+options?|onlyfans|chaturbate|webcam\s+model|adult\s+(?:content|industry|site)|escort|nutra\s+offers?|crypto\s+arbitrage|traffic\s+arbitrage|forex\s+(?:broker|crm|leads?)|cfd\s+trading)\b|(?:бінарн\w+\s+опціон|арбітраж\w*\s+трафік|медіаба[їй]нг|крипто[\s-]?офіс|%\s*від\s*депозит|гарячі\s+ліди|холодн\w+\s+обдзвін|високий\s+дохід\s+без\s+досвіду|без\s+резюме[\s,:-]+(?:пишіть|в\s+telegram|в\s+тг))/iu;

// 3. Грейди (тільки по title, щоб не ловити "work closely with Tech Lead" в описі)
const LEAD_TITLE_PATTERN =
  /\b(?:tech(?:nical)?\s+lead|team\s+lead|frontend\s+lead|front-end\s+lead|full[\s-]?stack\s+lead|lead\s+(?:frontend|front-end|software|web|shopify|vue|react|javascript|typescript|ui|developer|engineer|dev)|head\s+of\b|principal\s+(?:engineer|developer|frontend|architect)|staff\s+(?:engineer|developer|frontend)|engineering\s+manager|vp\s+of\s+engineering|cto\b|chief\s+technology|solutions?\s+architect|frontend\s+architect)\b|(?:тімлід|техлід|тім[\s-]лід|тех[\s-]лід|лід[\s-]розробник|керівник\s+команди)/iu;

const JUNIOR_TITLE_PATTERN =
  /\b(?:intern|internship|trainee|junior|entry[\s-]?level)\b|(?:стажер|стажування|джуніор|початківець)/iu;

const MID_SENIOR_GUARD_PATTERN = /\b(?:middle|mid|senior|strong|lead)\b/i;

// 4. Англійська
const ENGLISH_RANK: Record<Exclude<EnglishLevel, 'any'>, number> = {
  a2: 1,
  b1: 2,
  b2: 3,
  c1: 4
};

const FOREIGN_LANG_TOKEN =
  '(?:german|deutsch|deutschkenntnisse|polish|polski|french|français|francais|spanish|español|espanol|czech|čeština|dutch|nederlands|italian|italiano|німецьк\\w*|польськ\\w*|французьк\\w*|іспанськ\\w*|чеськ\\w*|нідерландськ\\w*|голландськ\\w*|італійськ\\w*)';
const CEFR_OR_QUALIFIER_TOKEN =
  '(?:[abc][12]\\+?(?:\\s*[-/]\\s*[abc][12]\\+?)?|fluent|native|advanced|upper[\\s-]?intermediate|intermediate|вільн\\w*|розмовн\\w*|середн\\w*)';
const NON_ENGLISH_LEVEL_CLAUSE = new RegExp(
  `(?:${CEFR_OR_QUALIFIER_TOKEN}[\\s,:()/-]{1,12})?${FOREIGN_LANG_TOKEN}(?:[\\s,:()/-]{1,20}${CEFR_OR_QUALIFIER_TOKEN})+\\)?|${CEFR_OR_QUALIFIER_TOKEN}[\\s,:()/-]{1,12}${FOREIGN_LANG_TOKEN}`,
  'giu'
);

const ENGLISH_C1_PATTERN =
  /\b(?:c1|c2|fluent\s+english|english[\s:-]*(?:c1|c2|fluent|native|advanced)|advanced\s+english|native\s+english|full\s+professional\s+proficiency)\b|(?:англійськ\w*[\s:-]*(?:c1|c2|fluent|вільн\w*|просунут\w*|advanced)|вільн\w+\s+(?:володіння\s+)?англійськ\w*)/iu;

const ENGLISH_B2_PATTERN =
  /\b(?:b2\+?|upper[\s-]?intermediate|english[\s:-]*(?:b2|upper[\s-]?intermediate))\b|(?:англійськ\w*[\s:-]*(?:b2|upper|вище\s+середнього|впевнен\w*\s+розмовн\w*))/iu;

const ENGLISH_B1_PATTERN =
  /\b(?:b1\+?|intermediate\s+english|english[\s:-]*(?:b1|intermediate))\b|(?:англійськ\w*[\s:-]*(?:b1|intermediate|середн\w*|розмовн\w*))/iu;

export function detectRequiredEnglishLevel(
  text: string
): { rank: 2 | 3 | 4; label: 'B1' | 'B2' | 'C1+' } | null {
  const withoutForeignLevels = text.replace(NON_ENGLISH_LEVEL_CLAUSE, ' ');
  if (ENGLISH_C1_PATTERN.test(withoutForeignLevels)) return { rank: 4, label: 'C1+' };
  if (ENGLISH_B2_PATTERN.test(withoutForeignLevels)) return { rank: 3, label: 'B2' };
  if (ENGLISH_B1_PATTERN.test(withoutForeignLevels)) return { rank: 2, label: 'B1' };
  return null;
}

// 5. Інші іноземні мови (контекстно — тільки реальна вимога, не "німецький клієнт" і не "is a plus")
interface ForeignLanguageRule {
  code: KnownLanguageCode;
  short: string;
  nameUk: string;
  nameRegex: RegExp;
  nativeTitleRegex?: RegExp;
}

const REQUIREMENT_CONTEXT_PATTERN =
  /\b(?:a2|b1|b2|c1|c2|fluent|native|proficient|proficiency|spoken|written|required|must|mandatory|knowledge|command|speaking|conversational|language\s+skills?|kenntnisse|fließend|verhandlungssicher|muttersprache|znajomość|biegły|komunikatywny|courant|bilingue|fluido|nativo)\b|(?:знання|вільн\w*|розмовн\w*|рівень|обов.?язков\w*|володіння|потрібн\w*|вимога|вимоги)/iu;

const OPTIONAL_LANGUAGE_GUARD =
  /\b(?:is\s+a\s+plus|as\s+a\s+plus|nice\s+to\s+have|optional|advantage|bonus|preferred\s+but\s+not\s+required)\b|(?:буде\s+перевагою|як\s+плюс|не\s+обов.?язков|бажано,\s*але)/iu;

const FOREIGN_LANGUAGE_RULES: readonly ForeignLanguageRule[] = [
  {
    code: 'de',
    short: 'DE',
    nameUk: 'Німецька',
    nameRegex: /\b(?:german|deutsch|deutschkenntnisse)\b|(?:німецьк\w*)/giu,
    nativeTitleRegex: /\((?:m\/w\/d|w\/m\/d|m\/f\/d)\)|\b(?:entwickler|vollzeit|teilzeit|softwareentwickler)\b/i
  },
  {
    code: 'pl',
    short: 'PL',
    nameUk: 'Польська',
    nameRegex: /\b(?:polish|polski|język\s+polski)\b|(?:польськ\w*)/giu,
    nativeTitleRegex: /\b(?:programista|wymagania|umowa\s+o\s+pracę)\b/i
  },
  {
    code: 'fr',
    short: 'FR',
    nameUk: 'Французька',
    nameRegex: /\b(?:french|français|francais)\b|(?:французьк\w*)/giu,
    nativeTitleRegex: /\b(?:développeur|cdi\s+h\/f|f\/h)\b/i
  },
  {
    code: 'es',
    short: 'ES',
    nameUk: 'Іспанська',
    nameRegex: /\b(?:spanish|español|espanol)\b|(?:іспанськ\w*)/giu,
    nativeTitleRegex: /\b(?:desarrollador|requisitos)\b/i
  },
  {
    code: 'cs',
    short: 'CS',
    nameUk: 'Чеська',
    nameRegex: /\b(?:czech|čeština|cestina)\b|(?:чеськ\w*)/giu
  },
  {
    code: 'nl',
    short: 'NL',
    nameUk: 'Нідерландська',
    nameRegex: /\b(?:dutch|nederlands)\b|(?:нідерландськ\w*|голландськ\w*)/giu
  },
  {
    code: 'it',
    short: 'IT',
    nameUk: 'Італійська',
    nameRegex: /\b(?:italian|italiano)\b|(?:італійськ\w*)/giu
  }
];

function isLanguageRequiredInText(
  rule: ForeignLanguageRule,
  title: string,
  fullText: string
): boolean {
  if (rule.nativeTitleRegex && rule.nativeTitleRegex.test(title)) {
    return true;
  }

  rule.nameRegex.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = rule.nameRegex.exec(fullText)) !== null) {
    const start = Math.max(0, match.index - 45);
    const end = Math.min(fullText.length, match.index + match[0].length + 55);
    const windowText = fullText.slice(start, end);

    if (OPTIONAL_LANGUAGE_GUARD.test(windowText)) {
      continue;
    }
    if (REQUIREMENT_CONTEXT_PATTERN.test(windowText)) {
      return true;
    }
  }

  return false;
}

/**
 * Повертає ВСІ виявлені red-flags для вакансії (незалежно від режиму щитів) —
 * використовується для аналітики по джерелах і як основа для фільтрації.
 */
export function detectAllJobRedFlags(
  job: RedFlagInspectableJob,
  profile: CandidateProfile | null | undefined = null
): JobRedFlag[] {
  const title = job.title ?? '';
  const company = job.company ?? '';
  const tagsText = Array.isArray(job.tags) ? job.tags.join(' ') : '';
  const body = `${job.descriptionSnippet ?? ''} ${job.fullDescription ?? ''}`;
  const fullText = `${title} ${company} ${tagsText} ${body}`;

  const flags: JobRedFlag[] = [];

  if (GAMBLING_PATTERN.test(fullText) || GAMBLING_COMPANY_PATTERN.test(company)) {
    flags.push({
      kind: 'gambling',
      shield: 'gamblingScam',
      label: 'Гемблінг / iGaming',
      detail: 'Знайдено маркери гемблінгу, казино або беттінгу в описі чи назві компанії',
      severity: 'danger'
    });
  } else if (SCAM_GREY_PATTERN.test(fullText)) {
    flags.push({
      kind: 'scam',
      shield: 'gamblingScam',
      label: 'Скам / Сіра ніша',
      detail: 'Знайдено маркери сірої ніші (бінарні опціони, арбітраж, крипто-офіс, adult тощо)',
      severity: 'danger'
    });
  }

  if (LEAD_TITLE_PATTERN.test(title)) {
    flags.push({
      kind: 'lead',
      shield: 'excludeLead',
      label: 'Lead / Head',
      detail: 'Позиція рівня Lead / Head / Staff / Principal / Architect',
      severity: 'warning'
    });
  } else if (
    JUNIOR_TITLE_PATTERN.test(title) &&
    !MID_SENIOR_GUARD_PATTERN.test(title)
  ) {
    flags.push({
      kind: 'junior',
      shield: 'excludeJunior',
      label: 'Junior / Intern',
      detail: 'Позиція початкового рівня (Junior / Intern / Trainee)',
      severity: 'warning'
    });
  }

  // Перевірка рівня англійської відносно профілю
  const userEng = profile?.englishLevel ?? 'any';
  if (userEng !== 'any') {
    const requiredEn = detectRequiredEnglishLevel(fullText);
    const userRank = ENGLISH_RANK[userEng];
    if (requiredEn && requiredEn.rank > userRank) {
      flags.push({
        kind: 'language_en',
        shield: 'languageMismatch',
        label: `EN ${requiredEn.label}`,
        detail: `Потрібна англійська ${requiredEn.label} (у профілі: ${userEng.toUpperCase()})`,
        severity: 'warning'
      });
    }
  }

  // Перевірка інших іноземних мов (крім відомих користувачу)
  const known = new Set<KnownLanguageCode>(profile?.knownLanguages ?? []);
  for (const rule of FOREIGN_LANGUAGE_RULES) {
    if (known.has(rule.code)) continue;
    if (isLanguageRequiredInText(rule, title, fullText)) {
      flags.push({
        kind: 'language_other',
        shield: 'languageMismatch',
        label: `Мова: ${rule.short}`,
        detail: `У вимогах зазначена ${rule.nameUk.toLowerCase()} мова`,
        severity: 'warning'
      });
      break;
    }
  }

  return flags;
}

/**
 * Повертає лише ті red-flags, для яких у профілі щит увімкнений ('warn' або 'hide').
 */
export function detectActiveJobRedFlags(
  job: RedFlagInspectableJob,
  profile: CandidateProfile | null | undefined
): JobRedFlag[] {
  const shields = resolveProfileShields(profile);
  if (!hasAnyShieldEnabled(shields)) return [];

  const allFlags = detectAllJobRedFlags(job, profile);
  return allFlags.filter((flag) => shields[flag.shield] !== 'off');
}

/**
 * Якщо хоча б один активний red-flag відповідає щиту в режимі 'hide' — повертає ключ цього щита.
 */
export function getBlockingShield(
  flags: readonly JobRedFlag[],
  shields: ProfileShields
): ShieldKey | null {
  for (const flag of flags) {
    if (shields[flag.shield] === 'hide') {
      return flag.shield;
    }
  }
  return null;
}
