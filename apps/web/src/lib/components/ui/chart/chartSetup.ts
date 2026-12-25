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
  surface: string;
  canvas: string;
  muted: string;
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
  surface: '#121215',
  canvas: '#09090b',
  muted: '#18181b',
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

export function readChartTheme(): ChartTheme {
  if (typeof window === 'undefined') return DARK_FALLBACK;
  const style = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;

  return {
    surface: read('--bg-surface', DARK_FALLBACK.surface),
    canvas: read('--bg-canvas', DARK_FALLBACK.canvas),
    muted: read('--bg-muted', DARK_FALLBACK.muted),
    borderSubtle: read('--border-subtle', DARK_FALLBACK.borderSubtle),
    borderStrong: read('--border-strong', DARK_FALLBACK.borderStrong),
    textPrimary: read('--text-primary', DARK_FALLBACK.textPrimary),
    textSecondary: read('--text-secondary', DARK_FALLBACK.textSecondary),
    textMuted: read('--text-muted', DARK_FALLBACK.textMuted),
    accent: read('--accent', DARK_FALLBACK.accent),
    emerald: read('--fresh-accent', DARK_FALLBACK.emerald),
    sky: DARK_FALLBACK.sky,
    amber: read('--status-warning', DARK_FALLBACK.amber),
    rose: DARK_FALLBACK.rose,
    zinc: DARK_FALLBACK.zinc,
    fontSans: DARK_FALLBACK.fontSans,
    fontMono: DARK_FALLBACK.fontMono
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
    backgroundColor: 'rgba(18, 18, 21, 0.96)',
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
