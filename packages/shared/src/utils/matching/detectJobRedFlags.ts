import type { JobRedFlag, NormalizedJob, PrecomputedRedFlagMeta } from '../../types/job.ts';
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
> & {
  redFlagMeta?: PrecomputedRedFlagMeta | null;
};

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

const MAX_REDFLAG_DESC_CHARS = 900;

// Усі regex нижче працюють по вже приведеному `.toLowerCase()` без прапорців `/i` і `/u` —
// V8 Irregexp виконує їх за 1 прохід без завантаження ICU-таблиць (< 2ms cold start на 150 карток).
const GAMBLING_RE =
  /\b(?:igaming|i-gaming|gambling|online\s+casino|live\s+casino|casino\s+(?:platform|games?|slots?|brand|product|provider)|sportsbook|sports?\s+betting|online\s+betting|betting\s+(?:platform|product|app|exchange)|bookmaker|poker\s+(?:room|platform)|crash\s+games?|slot\s+games?)\b|гемблінг|гемблинг|казино|букмекер|беттінг|беттинг|ставк[иа]\s+на\s+спорт|ігорн\S*\s+(?:бізнес|індустрі)/;

const GAMBLING_COMPANY_RE =
  /\b(?:casino|bet|betting|slots|igaming|gambling|poker|parimatch|favbet|pin-up|pinup|1xbet|ggbet|vbet|cosmolot|slots\s+city|softswiss|slotegrator|pragmatic\s+play|evolution\s+gaming|betinvest|digitain|gr8\s+tech|booming\s+games)\b/;

const SCAM_RE =
  /\b(?:binary\s+options?|onlyfans|chaturbate|webcam\s+model|adult\s+(?:content|industry|site)|escort|nutra\s+offers?|crypto\s+arbitrage|traffic\s+arbitrage|forex\s+(?:broker|crm|leads?)|cfd\s+trading)\b|бінарн\S+\s+опціон|арбітраж\S*\s+трафік|медіаба[їй]нг|крипто.?офіс|%\s*від\s*депозит|гарячі\s+ліди|холодн\S+\s+обдзвін|високий\s+дохід\s+без\s+досвіду|без\s+резюме[\s,:-]+(?:пишіть|в\s+telegram|в\s+тг)/;

const LEAD_TITLE_RE =
  /\b(?:tech(?:nical)?\s+lead|team\s+lead|frontend\s+lead|front-end\s+lead|full[\s-]?stack\s+lead|lead\s+(?:frontend|front-end|software|web|shopify|vue|react|javascript|typescript|ui|developer|engineer|dev)|head\s+of\b|principal\s+(?:engineer|developer|frontend|architect)|staff\s+(?:engineer|developer|frontend)|engineering\s+manager|vp\s+of\s+engineering|cto\b|chief\s+technology|solutions?\s+architect|frontend\s+architect)\b|тімлід|техлід|тім[\s-]лід|тех[\s-]лід|лід[\s-]розробник|керівник\s+команди/;

const JUNIOR_TITLE_RE =
  /\b(?:intern|internship|trainee|junior|entry[\s-]?level)\b|стажер|стажування|джуніор|початківець/;

const MID_SENIOR_GUARD_RE = /\b(?:middle|mid|senior|strong|lead)\b/;

const ENGLISH_RANK: Record<Exclude<EnglishLevel, 'any'>, number> = {
  a2: 1,
  b1: 2,
  b2: 3,
  c1: 4
};

const FOREIGN_FAST_RE =
  /\b(?:german|deutsch|deutschkenntnisse|polish|polski|french|fran[cç]ais|spanish|espa[nñ]ol|czech|[cč]e[sš]tina|dutch|nederlands|italian|italiano|entwickler|programista|d[eé]veloppeur|desarrollador)\b|\((?:m\/w\/d|w\/m\/d|m\/f\/d)\)|німецьк|польськ|французьк|іспанськ|чеськ|нідерландськ|голландськ|італійськ/;

const FOREIGN_STRIP_RE =
  /(?:(?:[abc][12]\+?|fluent|native|advanced)\s+)?(?:german|deutsch|deutschkenntnisse|polish|polski|french|fran[cç]ais|spanish|espa[nñ]ol|czech|dutch|italian|німецьк\S*|польськ\S*|французьк\S*|іспанськ\S*)(?:[\s,:()/-]{1,12}(?:[abc][12]\+?(?:\/[abc][12]\+?)?|fluent|native|advanced|upper-intermediate|intermediate))?\)?/g;

const EN_ANY_RE =
  /\b(?:c1|c2|b2\+?|b1\+?|upper[\s-]?intermediate|fluent\s+english|advanced\s+english|native\s+english|intermediate\s+english|full\s+professional\s+proficiency|english[\s:-]*(?:c1|c2|b2|b1|fluent|native|advanced|upper|intermediate))\b|англійськ\S*[\s:-]*(?:c1|c2|b2|b1|fluent|upper|вільн|просунут|вище\s+середнього|розмовн|середн)|вільн\S+\s+(?:володіння\s+)?англійськ/;

const EN_C1_RE =
  /\b(?:c1|c2|fluent\s+english|advanced\s+english|native\s+english|full\s+professional\s+proficiency|english[\s:-]*(?:c1|c2|fluent|native|advanced))\b|англійськ\S*[\s:-]*(?:c1|c2|fluent|вільн|просунут|advanced)|вільн\S+\s+(?:володіння\s+)?англійськ/;

const EN_B2_RE =
  /\b(?:b2\+?|upper[\s-]?intermediate|english[\s:-]*(?:b2|upper[\s-]?intermediate))\b|англійськ\S*[\s:-]*(?:b2|upper|вище\s+середнього|впевнен\S*\s+розмовн)/;

const REQUIREMENT_CONTEXT_RE =
  /\b(?:a2|b1|b2|c1|c2|fluent|native|proficient|proficiency|spoken|written|required|must|mandatory|knowledge|command|speaking|conversational|kenntnisse|flie[sß]end|verhandlungssicher|muttersprache|znajomo[sś][cć]|bieg[lł]y|komunikatywny|courant|bilingue|fluido|nativo)\b|знання|вільн|розмовн|рівень|обов.?язков|володіння|потрібн|вимога|вимоги/;

const OPTIONAL_LANGUAGE_RE =
  /\b(?:is\s+a\s+plus|as\s+a\s+plus|nice\s+to\s+have|optional|advantage|bonus|not\s+required)\b|буде\s+перевагою|як\s+плюс|не\s+обов/;

interface ForeignLanguageRule {
  code: KnownLanguageCode;
  short: string;
  nameUk: string;
  nameRegex: RegExp;
  nativeTitleRe?: RegExp;
}

const FOREIGN_LANGUAGE_RULES: readonly ForeignLanguageRule[] = [
  {
    code: 'de',
    short: 'DE',
    nameUk: 'Німецька',
    nameRegex: /\b(?:german|deutsch|deutschkenntnisse)\b|німецьк\S*/g,
    nativeTitleRe: /\((?:m\/w\/d|w\/m\/d|m\/f\/d)\)|\b(?:entwickler|vollzeit|teilzeit|softwareentwickler)\b/
  },
  {
    code: 'pl',
    short: 'PL',
    nameUk: 'Польська',
    nameRegex: /\b(?:polish|polski|j[eę]zyk\s+polski)\b|польськ\S*/g,
    nativeTitleRe: /\b(?:programista|wymagania|umowa\s+o\s+prac[eę])\b/
  },
  {
    code: 'fr',
    short: 'FR',
    nameUk: 'Французька',
    nameRegex: /\b(?:french|fran[cç]ais)\b|французьк\S*/g,
    nativeTitleRe: /\b(?:d[eé]veloppeur|cdi\s+h\/f)\b/
  },
  {
    code: 'es',
    short: 'ES',
    nameUk: 'Іспанська',
    nameRegex: /\b(?:spanish|espa[nñ]ol)\b|іспанськ\S*/g,
    nativeTitleRe: /\b(?:desarrollador|requisitos)\b/
  },
  {
    code: 'cs',
    short: 'CS',
    nameUk: 'Чеська',
    nameRegex: /\b(?:czech|[cč]e[sš]tina)\b|чеськ\S*/g
  },
  {
    code: 'nl',
    short: 'NL',
    nameUk: 'Нідерландська',
    nameRegex: /\b(?:dutch|nederlands)\b|нідерландськ\S*|голландськ\S*/g
  },
  {
    code: 'it',
    short: 'IT',
    nameUk: 'Італійська',
    nameRegex: /\b(?:italian|italiano)\b|італійськ\S*/g
  }
];

function classifyEnglishFromLower(
  lowerText: string,
  hasForeignMention: boolean
): { rank: 2 | 3 | 4; label: 'B1' | 'B2' | 'C1+' } | null {
  if (!EN_ANY_RE.test(lowerText)) return null;
  const cleaned = hasForeignMention ? lowerText.replace(FOREIGN_STRIP_RE, ' ') : lowerText;
  if (hasForeignMention && !EN_ANY_RE.test(cleaned)) return null;
  if (EN_C1_RE.test(cleaned)) return { rank: 4, label: 'C1+' };
  if (EN_B2_RE.test(cleaned)) return { rank: 3, label: 'B2' };
  return { rank: 2, label: 'B1' };
}

export function detectRequiredEnglishLevel(
  text: string
): { rank: 2 | 3 | 4; label: 'B1' | 'B2' | 'C1+' } | null {
  const lower = text.toLowerCase();
  return classifyEnglishFromLower(lower, FOREIGN_FAST_RE.test(lower));
}

function isLanguageRequiredInLowerText(
  rule: ForeignLanguageRule,
  titleLower: string,
  fullLower: string
): boolean {
  if (rule.nativeTitleRe && rule.nativeTitleRe.test(titleLower)) {
    return true;
  }

  rule.nameRegex.lastIndex = 0;
  let match: RegExpExecArray | null;
  let checks = 0;
  while ((match = rule.nameRegex.exec(fullLower)) !== null && checks < 6) {
    checks += 1;
    const start = Math.max(0, match.index - 40);
    const end = Math.min(fullLower.length, match.index + match[0].length + 50);
    const windowText = fullLower.slice(start, end);
    if (!OPTIONAL_LANGUAGE_RE.test(windowText) && REQUIREMENT_CONTEXT_RE.test(windowText)) {
      return true;
    }
  }

  return false;
}

const FOREIGN_LANGUAGE_BY_CODE = new Map<KnownLanguageCode, ForeignLanguageRule>(
  FOREIGN_LANGUAGE_RULES.map((rule) => [rule.code, rule])
);

const ENGLISH_LABEL_BY_RANK: Record<2 | 3 | 4, 'B1' | 'B2' | 'C1+'> = {
  2: 'B1',
  3: 'B2',
  4: 'C1+'
};

/**
 * Профіле-незалежне пре-обчислення всіх red-flag сигналів ОДИН раз при збереженні вакансії.
 * Зберігається в D1 (`jobs.red_flag_meta`), щоб `jobfeed-web` не сканував тексти на HTTP-запитах.
 */
export function computePrecomputedRedFlagMeta(
  job: Pick<
    NormalizedJob,
    'title' | 'company' | 'tags' | 'descriptionSnippet' | 'fullDescription' | 'experienceYears'
  >
): PrecomputedRedFlagMeta {
  const titleLower = (job.title ?? '').toLowerCase();
  const companyLower = (job.company ?? '').toLowerCase();
  const tagsText = Array.isArray(job.tags) ? job.tags.join(' ') : '';
  const descSlice = job.fullDescription ? job.fullDescription.slice(0, MAX_REDFLAG_DESC_CHARS) : '';
  const fullLower = `${titleLower} ${companyLower} ${tagsText} ${job.descriptionSnippet ?? ''} ${descSlice}`.toLowerCase();

  let domainFlag: 'gambling' | 'scam' | null = null;
  if (GAMBLING_COMPANY_RE.test(companyLower) || GAMBLING_RE.test(fullLower)) {
    domainFlag = 'gambling';
  } else if (SCAM_RE.test(fullLower)) {
    domainFlag = 'scam';
  }

  let seniorityFlag: 'lead' | 'junior' | null = null;
  if (LEAD_TITLE_RE.test(titleLower)) {
    seniorityFlag = 'lead';
  } else if (JUNIOR_TITLE_RE.test(titleLower) && !MID_SENIOR_GUARD_RE.test(titleLower)) {
    seniorityFlag = 'junior';
  }

  const hasForeignMention = FOREIGN_FAST_RE.test(fullLower);
  const requiredEn = classifyEnglishFromLower(fullLower, hasForeignMention);

  const foreignLanguages: KnownLanguageCode[] = [];
  if (hasForeignMention) {
    for (let i = 0; i < FOREIGN_LANGUAGE_RULES.length; i += 1) {
      const rule = FOREIGN_LANGUAGE_RULES[i]!;
      if (isLanguageRequiredInLowerText(rule, titleLower, fullLower)) {
        foreignLanguages.push(rule.code);
      }
    }
  }

  return {
    domainFlag,
    seniorityFlag,
    requiredEnglishRank: requiredEn?.rank ?? null,
    foreignLanguages
  };
}

function buildFlagsFromMeta(
  meta: PrecomputedRedFlagMeta,
  profile: CandidateProfile | null | undefined
): JobRedFlag[] {
  const flags: JobRedFlag[] = [];

  if (meta.domainFlag === 'gambling') {
    flags.push({
      kind: 'gambling',
      shield: 'gamblingScam',
      label: 'Гемблінг / iGaming',
      detail: 'Знайдено маркери гемблінгу, казино або беттінгу в описі чи назві компанії',
      severity: 'danger'
    });
  } else if (meta.domainFlag === 'scam') {
    flags.push({
      kind: 'scam',
      shield: 'gamblingScam',
      label: 'Скам / Сіра ніша',
      detail: 'Знайдено маркери сірої ніші (бінарні опціони, арбітраж, крипто-офіс, adult тощо)',
      severity: 'danger'
    });
  }

  if (meta.seniorityFlag === 'lead') {
    flags.push({
      kind: 'lead',
      shield: 'excludeLead',
      label: 'Lead / Head',
      detail: 'Позиція рівня Lead / Head / Staff / Principal / Architect',
      severity: 'warning'
    });
  } else if (meta.seniorityFlag === 'junior') {
    flags.push({
      kind: 'junior',
      shield: 'excludeJunior',
      label: 'Junior / Intern',
      detail: 'Позиція початкового рівня (Junior / Intern / Trainee)',
      severity: 'warning'
    });
  }

  const userEng = profile?.englishLevel ?? 'any';
  if (userEng !== 'any' && meta.requiredEnglishRank !== null) {
    const userRank = ENGLISH_RANK[userEng];
    if (meta.requiredEnglishRank > userRank) {
      const label = ENGLISH_LABEL_BY_RANK[meta.requiredEnglishRank];
      flags.push({
        kind: 'language_en',
        shield: 'languageMismatch',
        label: `EN ${label}`,
        detail: `Потрібна англійська ${label} (у профілі: ${userEng.toUpperCase()})`,
        severity: 'warning'
      });
    }
  }

  if (meta.foreignLanguages.length > 0) {
    const known = profile?.knownLanguages;
    for (let i = 0; i < meta.foreignLanguages.length; i += 1) {
      const code = meta.foreignLanguages[i]!;
      if (known && known.includes(code)) continue;
      const rule = FOREIGN_LANGUAGE_BY_CODE.get(code);
      if (rule) {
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
  }

  return flags;
}

/**
 * Повертає ВСІ виявлені red-flags для вакансії (незалежно від режиму щитів) —
 * використовує O(1) кеш `job.redFlagMeta`, якщо він вже порахований при парсингу.
 */
export function detectAllJobRedFlags(
  job: RedFlagInspectableJob,
  profile: CandidateProfile | null | undefined = null
): JobRedFlag[] {
  const meta = job.redFlagMeta ?? computePrecomputedRedFlagMeta(job);
  return buildFlagsFromMeta(meta, profile);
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
