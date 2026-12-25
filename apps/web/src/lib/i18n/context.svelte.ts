import { getContext, setContext } from 'svelte';
import { invalidateAll } from '$app/navigation';
import type { MessageDict } from './messages/uk.ts';
import { selectPlural } from './plural.ts';
import { getMessages, interpolate } from './translate.ts';
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  type Locale,
  type PluralForms,
  type TranslationParams
} from './types.ts';

const I18N_CONTEXT_KEY = Symbol('jobfeed-i18n');

export interface I18nController {
  readonly locale: Locale;
  readonly m: MessageDict;
  fmt: (template: string, params?: TranslationParams) => string;
  plural: (count: number, forms: PluralForms) => string;
  setLocale: (next: Locale) => void;
}

export function setI18nContext(getInitialLocale: () => Locale): I18nController {
  let override = $state<Locale | null>(null);
  const locale = $derived<Locale>(override ?? getInitialLocale());
  const messages = $derived<MessageDict>(getMessages(locale));

  function setLocale(next: Locale) {
    if (next === locale) return;
    override = next;
    if (typeof document !== 'undefined') {
      const secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${LOCALE_COOKIE_NAME}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
      document.documentElement.lang = next;
    }
    void invalidateAll();
  }

  const controller: I18nController = {
    get locale() {
      return locale;
    },
    get m() {
      return messages;
    },
    fmt: interpolate,
    plural: (count: number, forms: PluralForms) => selectPlural(locale, count, forms),
    setLocale
  };

  setContext(I18N_CONTEXT_KEY, controller);
  return controller;
}

export function useI18n(): I18nController {
  const ctx = getContext<I18nController | undefined>(I18N_CONTEXT_KEY);
  if (ctx) return ctx;

  // Безпечний fallback (наприклад, для ізольованих тестів компонентів)
  const fallbackMessages = getMessages(DEFAULT_LOCALE);
  return {
    locale: DEFAULT_LOCALE,
    m: fallbackMessages,
    fmt: interpolate,
    plural: (count: number, forms: PluralForms) => selectPlural(DEFAULT_LOCALE, count, forms),
    setLocale: () => {}
  };
}
