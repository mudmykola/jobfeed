<script lang="ts">
  import type { MonthlySummaryPoint } from '@jobfeed/shared';
  import type { ChartConfiguration } from 'chart.js';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import { buildTooltipConfig, readChartTheme } from '$lib/components/ui/chart/chartSetup';
  import { useI18n } from '$lib/i18n';
  import { useTheme } from '$lib/stores/theme.svelte';

  interface Props {
    points: MonthlySummaryPoint[];
  }

  let { points }: Props = $props();
  const i18n = useI18n();
  const appTheme = useTheme();

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme(appTheme.mode);
    const s = i18n.m.tracker.summary;

    return {
      type: 'bar',
      data: {
        labels: points.map((p) => p.label),
        datasets: [
          {
            type: 'bar',
            label: s.monthlyApplied,
            data: points.map((p) => p.applied),
            backgroundColor: theme.accent,
            borderRadius: 4,
            barPercentage: 0.68,
            yAxisID: 'y'
          },
          {
            type: 'bar',
            label: s.monthlyInterviews,
            data: points.map((p) => p.interviews),
            backgroundColor: theme.emerald,
            borderRadius: 4,
            barPercentage: 0.68,
            yAxisID: 'y'
          },
          {
            type: 'line',
            label: s.monthlySalary,
            data: points.map((p) => p.medianSalaryUsd),
            borderColor: theme.amber,
            backgroundColor: theme.amber,
            borderWidth: 2,
            tension: 0.32,
            spanGaps: true,
            pointRadius: 2.5,
            pointHoverRadius: 4.5,
            yAxisID: 'y1'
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
