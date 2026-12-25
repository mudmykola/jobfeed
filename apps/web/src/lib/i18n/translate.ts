import { enMessages } from './messages/en.ts';
import { ukMessages, type MessageDict } from './messages/uk.ts';
import { selectPlural } from './plural.ts';
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type Locale,
  type PluralForms,
  type TranslationParams
} from './types.ts';

const DICTIONARIES: Record<Locale, MessageDict> = {
  uk: ukMessages,
  en: enMessages
};

export function resolveLocale(raw?: string | null): Locale {
  const normalized = raw?.trim().toLowerCase();
  if (normalized && (SUPPORTED_LOCALES as readonly string[]).includes(normalized)) {
    return normalized as Locale;
  }
  return DEFAULT_LOCALE;
}

export function getMessages(locale: Locale): MessageDict {
  return DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
}

export function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    const val = params[key];
    return val !== undefined && val !== null ? String(val) : match;
  });
}

export function formatPlural(locale: Locale, count: number, forms: PluralForms): string {
  return selectPlural(locale, count, forms);
}
