<script lang="ts">
  import type { MonthlySummaryPoint } from '@jobfeed/shared';
  import type { ChartConfiguration } from 'chart.js';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import { buildTooltipConfig, readChartTheme } from '$lib/components/ui/chart/chartSetup';
  import { useI18n } from '$lib/i18n';
  import { useTheme } from '$lib/stores/theme.svelte';

  interface Props {
    points: MonthlySummaryPoint[];
    mode?: 'activity' | 'flow';
  }

  let { points, mode = 'activity' }: Props = $props();
  const i18n = useI18n();
  const appTheme = useTheme();

  function salaryGradientFill(
    chartCtx: { chart: { ctx: CanvasRenderingContext2D; chartArea?: { top: number; bottom: number } } },
    amberHex: string
  ): CanvasGradient | string {
    const { ctx, chartArea } = chartCtx.chart;
    if (!chartArea) return 'transparent';
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    const isLight = !appTheme.mode || appTheme.mode === 'light';
    gradient.addColorStop(0, isLight ? 'rgba(217, 119, 6, 0.22)' : 'rgba(251, 191, 36, 0.22)');
    gradient.addColorStop(1, 'rgba(251, 191, 36, 0.0)');
    return gradient;
  }

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme(appTheme.mode);
    const s = i18n.m.tracker.summary;

    const barDatasets =
      mode === 'activity'
        ? [
            {
              type: 'bar' as const,
              label: s.monthlyApplied,
              data: points.map((p) => p.applied),
              backgroundColor: theme.accent,
              borderRadius: 4,
              barPercentage: 0.68,
              yAxisID: 'y',
              order: 2
            },
            {
              type: 'bar' as const,
              label: s.monthlyInterviews,
              data: points.map((p) => p.interviews),
              backgroundColor: theme.emerald,
              borderRadius: 4,
              barPercentage: 0.68,
              yAxisID: 'y',
              order: 2
            }
          ]
        : [
            {
              type: 'bar' as const,
              label: s.monthlyDiscovered,
              data: points.map((p) => p.discovered),
              backgroundColor: theme.sky,
              borderRadius: 4,
              barPercentage: 0.68,
              yAxisID: 'y',
              order: 2
            },
            {
              type: 'bar' as const,
              label: s.monthlySkipped,
              data: points.map((p) => p.skipped),
              backgroundColor: theme.isDark ? 'rgba(161, 161, 170, 0.35)' : 'rgba(100, 116, 139, 0.35)',
              borderRadius: 4,
              barPercentage: 0.68,
              yAxisID: 'y',
              order: 2
            }
          ];

    return {
      type: 'bar',
      data: {
        labels: points.map((p) => p.label),
        datasets: [
          ...barDatasets,
          {
            type: 'line',
            label: s.monthlySalary,
            data: points.map((p) => p.medianSalaryUsd),
            borderColor: theme.amber,
            backgroundColor: (ctx) => salaryGradientFill(ctx, theme.amber),
            fill: 'start',
            borderWidth: 2,
            tension: 0.34,
            spanGaps: true,
            pointRadius: (ctx) => (ctx.raw !== null && ctx.raw !== undefined ? 3.5 : 0),
            pointHoverRadius: 5.5,
            pointBackgroundColor: theme.amber,
            pointBorderColor: theme.surface,
            pointBorderWidth: 1.5,
            yAxisID: 'y1',
            order: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 240 },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              boxWidth: 8,
              boxHeight: 8,
              usePointStyle: true,
              color: theme.textMuted,
              font: { family: theme.fontSans, size: 10.5 }
            }
          },
          tooltip: buildTooltipConfig(theme, {
            callbacks: {
              label: (ctx) => {
                const val = ctx.parsed.y;
                if (val === null || val === undefined) return '';
                if (ctx.dataset.yAxisID === 'y1') {
                  return ` ${ctx.dataset.label}: $${Math.round(val).toLocaleString('en-US')}`;
                }
                return ` ${ctx.dataset.label}: ${val}`;
              }
            }
          })
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: theme.borderSubtle },
            ticks: {
              color: theme.textMuted,
              font: { family: theme.fontMono, size: 9.5 }
            }
          },
          y: {
            beginAtZero: true,
            suggestedMax: 4,
            grid: { color: theme.gridLine },
            border: { display: false },
            ticks: {
              precision: 0,
              maxTicksLimit: 4,
              color: theme.textMuted,
              font: { family: theme.fontMono, size: 9.5 }
            }
          },
          y1: {
            position: 'right',
            beginAtZero: false,
            grid: { drawOnChartArea: false },
            border: { display: false },
            ticks: {
              maxTicksLimit: 4,
              color: theme.amber,
              font: { family: theme.fontMono, size: 9.5 },
              callback: (v) => `$${Math.round(Number(v) / 100) / 10}k`
            }
          }
        }
      }
    };
  });
</script>

<div class="monthly-summary-chart h-[180px] w-full">
  <ChartCanvas config={chartConfig} ariaLabel={i18n.m.tracker.summary.monthlyCanvasAria} />
</div>
