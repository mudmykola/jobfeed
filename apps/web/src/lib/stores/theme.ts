export type ThemeMode = 'dark' | 'light';

export const THEME_COOKIE_NAME = 'jobfeed_theme';
export const DEFAULT_THEME: ThemeMode = 'dark';
export const THEME_COLOR_DARK = '#09090b';
export const THEME_COLOR_LIGHT = '#f3f4f6';

export function resolveTheme(raw: string | null | undefined): ThemeMode {
  return raw === 'light' ? 'light' : DEFAULT_THEME;
}

export function getThemeColor(mode: ThemeMode): string {
  return mode === 'light' ? THEME_COLOR_LIGHT : THEME_COLOR_DARK;
}

export function applyThemeToHtmlChunk(html: string, mode: ThemeMode): string {
  if (mode === 'dark') return html;
  return html
    .replace(' class="dark">', '>')
    .replace(
      `<meta name="theme-color" content="${THEME_COLOR_DARK}" />`,
      `<meta name="theme-color" content="${THEME_COLOR_LIGHT}" />`
    );
}
