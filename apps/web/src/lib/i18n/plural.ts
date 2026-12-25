import type { Locale, PluralForms } from './types.ts';

const pluralRulesCache = new Map<Locale, Intl.PluralRules>();

function getPluralRules(locale: Locale): Intl.PluralRules {
  let rules = pluralRulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRulesCache.set(locale, rules);
  }
  return rules;
}

/**
 * Повертає правильну форму слова за правилами `Intl.PluralRules` для `uk` (one / few / many)
 * та `en` (one / many). Працює однаково в Cloudflare Workers та браузері з ~0ms CPU.
 */
export function selectPlural(locale: Locale, count: number, forms: PluralForms): string {
  const safeCount = Number.isFinite(count) ? Math.abs(count) : 0;
  const category = getPluralRules(locale).select(safeCount);

  if (category === 'one') return forms.one;
  if (category === 'few' && forms.few) return forms.few;
  return forms.many;
}
