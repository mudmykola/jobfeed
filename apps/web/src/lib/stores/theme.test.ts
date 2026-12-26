import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME,
  THEME_COLOR_DARK,
  THEME_COLOR_LIGHT,
  applyThemeToHtmlChunk,
  getThemeColor,
  resolveTheme
} from './theme';
import { buildTooltipConfig, readChartTheme } from '../components/ui/chart/chartSetup';

describe('theme helpers', () => {
  it('resolves cookie values safely with dark fallback', () => {
    expect(resolveTheme('light')).toBe('light');
    expect(resolveTheme('dark')).toBe('dark');
    expect(resolveTheme(undefined)).toBe(DEFAULT_THEME);
    expect(resolveTheme('sepia')).toBe(DEFAULT_THEME);
  });

  it('strips .dark class and swaps theme-color meta for light SSR HTML', () => {
    const darkHtml = `<!doctype html><html lang="uk" class="dark"><head><meta name="theme-color" content="${THEME_COLOR_DARK}" /></head></html>`;
    expect(applyThemeToHtmlChunk(darkHtml, 'dark')).toBe(darkHtml);

    const lightHtml = applyThemeToHtmlChunk(darkHtml, 'light');
    expect(lightHtml).toContain('<html lang="uk">');
    expect(lightHtml).not.toContain('class="dark"');
    expect(lightHtml).toContain(`content="${THEME_COLOR_LIGHT}"`);
    expect(getThemeColor('light')).toBe(THEME_COLOR_LIGHT);
    expect(getThemeColor('dark')).toBe(THEME_COLOR_DARK);
  });

  it('builds readable Chart.js tooltip config for both light and dark modes', () => {
    const lightTheme = readChartTheme('light');
    const lightTooltip = buildTooltipConfig(lightTheme);
    expect(lightTheme.isDark).toBe(false);
    expect(lightTooltip.backgroundColor).toBe('rgba(255, 255, 255, 0.98)');
    expect(lightTooltip.titleColor).toBe('#09090b');

    const darkTheme = readChartTheme('dark');
    const darkTooltip = buildTooltipConfig(darkTheme);
    expect(darkTheme.isDark).toBe(true);
    expect(darkTooltip.backgroundColor).toBe('rgba(18, 18, 21, 0.96)');
    expect(darkTooltip.titleColor).toBe('#fafafa');
  });
});
