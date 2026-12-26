import { getContext, setContext } from 'svelte';
import {
  DEFAULT_THEME,
  THEME_COOKIE_NAME,
  getThemeColor,
  type ThemeMode
} from './theme.ts';

const THEME_CONTEXT_KEY = Symbol('jobfeed-theme');

export interface ThemeController {
  readonly mode: ThemeMode;
  readonly isDark: boolean;
  setTheme: (next: ThemeMode) => void;
  toggle: () => void;
}

export function setThemeContext(getInitialTheme: () => ThemeMode): ThemeController {
  let override = $state<ThemeMode | null>(null);
  const mode = $derived<ThemeMode>(override ?? getInitialTheme());
  const isDark = $derived(mode === 'dark');

  function setTheme(next: ThemeMode) {
    if (next === mode) return;
    override = next;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next === 'dark');
      const secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${THEME_COOKIE_NAME}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
      const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (meta) {
        meta.content = getThemeColor(next);
      }
    }
  }

  function toggle() {
    setTheme(mode === 'dark' ? 'light' : 'dark');
  }

  const controller: ThemeController = {
    get mode() {
      return mode;
    },
    get isDark() {
      return isDark;
    },
    setTheme,
    toggle
  };

  setContext(THEME_CONTEXT_KEY, controller);
  return controller;
}

export function useTheme(): ThemeController {
  const ctx = getContext<ThemeController | undefined>(THEME_CONTEXT_KEY);
  if (ctx) return ctx;

  return {
    mode: DEFAULT_THEME,
    isDark: DEFAULT_THEME === 'dark',
    setTheme: () => {},
    toggle: () => {}
  };
}
