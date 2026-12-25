export type Locale = 'uk' | 'en';

export const SUPPORTED_LOCALES: readonly Locale[] = ['uk', 'en'] as const;
export const DEFAULT_LOCALE: Locale = 'uk';
export const LOCALE_COOKIE_NAME = 'jobfeed_lang';

export interface PluralForms {
  one: string;
  few?: string;
  many: string;
}

export type TranslationParams = Record<string, string | number>;
