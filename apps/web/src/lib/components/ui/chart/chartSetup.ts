import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartType,
  type TooltipCallbacks,
  type TooltipOptions
} from 'chart.js';
import type { ThemeMode } from '$lib/stores/theme';

let registered = false;

export function ensureChartJsRegistered(): void {
  if (registered) return;
  Chart.register(
    BarController,
    DoughnutController,
    LineController,
    BarElement,
    ArcElement,
    LineElement,
    PointElement,
    CategoryScale,
    LinearScale,
    Tooltip,
    Filler
  );
  registered = true;
}

export interface ChartTheme {
  isDark: boolean;
  surface: string;
  canvas: string;
  muted: string;
  tooltipBg: string;
  gridLine: string;
  borderSubtle: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  emerald: string;
  sky: string;
  amber: string;
  rose: string;
  zinc: string;
  fontSans: string;
  fontMono: string;
}

const DARK_FALLBACK: ChartTheme = {
  isDark: true,
  surface: '#121215',
  canvas: '#09090b',
  muted: '#18181b',
  tooltipBg: 'rgba(18, 18, 21, 0.96)',
  gridLine: 'rgba(63, 63, 70, 0.35)',
  borderSubtle: '#27272a',
  borderStrong: '#3f3f46',
  textPrimary: '#fafafa',
  textSecondary: '#a1a1aa',
  textMuted: '#71717a',
  accent: '#3b82f6',
  emerald: '#34d399',
  sky: '#38bdf8',
  amber: '#fbbf24',
  rose: '#fb7185',
  zinc: '#71717a',
  fontSans: '"Onest", system-ui, -apple-system, sans-serif',
  fontMono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace'
};

const LIGHT_FALLBACK: ChartTheme = {
  isDark: false,
  surface: '#ffffff',
  canvas: '#f3f4f6',
  muted: '#f1f5f9',
  tooltipBg: 'rgba(255, 255, 255, 0.98)',
  gridLine: 'rgba(148, 163, 184, 0.32)',
  borderSubtle: '#e2e5ea',
  borderStrong: '#cbd5e1',
  textPrimary: '#09090b',
  textSecondary: '#475569',
  textMuted: '#64748b',
  accent: '#2563eb',
  emerald: '#059669',
  sky: '#0284c7',
  amber: '#d97706',
  rose: '#e11d48',
  zinc: '#64748b',
  fontSans: '"Onest", system-ui, -apple-system, sans-serif',
  fontMono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace'
};

export function readChartTheme(mode?: ThemeMode): ChartTheme {
  const isDark =
    mode !== undefined
      ? mode === 'dark'
      : typeof document === 'undefined'
        ? true
        : document.documentElement.classList.contains('dark');
  const fallback = isDark ? DARK_FALLBACK : LIGHT_FALLBACK;

  if (typeof window === 'undefined') return fallback;
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fb: string) => style.getPropertyValue(name).trim() || fb;

  return {
    isDark,
    surface: read('--bg-surface', fallback.surface),
    canvas: read('--bg-canvas', fallback.canvas),
    muted: read('--bg-muted', fallback.muted),
    tooltipBg: fallback.tooltipBg,
    gridLine: fallback.gridLine,
    borderSubtle: read('--border-subtle', fallback.borderSubtle),
    borderStrong: read('--border-strong', fallback.borderStrong),
    textPrimary: read('--text-primary', fallback.textPrimary),
    textSecondary: read('--text-secondary', fallback.textSecondary),
    textMuted: read('--text-muted', fallback.textMuted),
    accent: read('--accent', fallback.accent),
    emerald: read('--fresh-accent', fallback.emerald),
    sky: fallback.sky,
    amber: read('--status-warning', fallback.amber),
    rose: fallback.rose,
    zinc: fallback.zinc,
    fontSans: fallback.fontSans,
    fontMono: fallback.fontMono
  };
}

export function buildTooltipConfig<TType extends ChartType = 'bar' | 'line' | 'doughnut'>(
  theme: ChartTheme,
  overrides: Omit<Partial<TooltipOptions<TType>>, 'callbacks'> & {
    callbacks?: Partial<TooltipCallbacks<TType>>;
  } = {}
): Partial<TooltipOptions<TType>> {
  return {
    enabled: true,
    backgroundColor: theme.tooltipBg,
    titleColor: theme.textPrimary,
    bodyColor: theme.textSecondary,
    footerColor: theme.textPrimary,
    borderColor: theme.borderStrong,
    borderWidth: 1,
    cornerRadius: 8,
    padding: 9,
    boxWidth: 8,
    boxHeight: 8,
    boxPadding: 4,
    usePointStyle: true,
    titleFont: {
      family: theme.fontSans,
      size: 11,
      weight: 600
    },
    bodyFont: {
      family: theme.fontMono,
      size: 11,
      weight: 500
    },
    footerFont: {
      family: theme.fontMono,
      size: 10.5,
      weight: 600
    },
    ...overrides
  } as Partial<TooltipOptions<TType>>;
}

export function formatChartUsd(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return `$${Math.round(val).toLocaleString('en-US')}`;
}
