<script lang="ts">
  import type { TrackerBentoInsights } from '@jobfeed/shared';
  import type { ChartConfiguration } from 'chart.js';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import {
    buildTooltipConfig,
    formatChartUsd,
    readChartTheme
  } from '$lib/components/ui/chart/chartSetup';
  import { useI18n } from '$lib/i18n';
  import { useTheme } from '$lib/stores/theme.svelte';

  interface Props {
    comparison: TrackerBentoInsights['salaryComparison'];
  }

  let { comparison }: Props = $props();
  const i18n = useI18n();
  const appTheme = useTheme();

  const rows = $derived([
    {
      label: i18n.m.tracker.charts.salaryApplied,
      value: comparison.appliedMedianUsd ?? 0,
      raw: comparison.appliedMedianUsd,
      samples: comparison.appliedSamples,
      color: '#3b82f6'
    },
    {
      label: i18n.m.tracker.charts.salarySaved,
      value: comparison.savedMedianUsd ?? 0,
      raw: comparison.savedMedianUsd,
      samples: comparison.savedSamples,
      color: '#38bdf8'
    },
    {
      label: i18n.m.tracker.charts.salarySkipped,
      value: comparison.skippedMedianUsd ?? 0,
      raw: comparison.skippedMedianUsd,
      samples: comparison.skippedSamples,
      color: 'rgba(251, 113, 133, 0.82)'
    }
  ]);

  const hasAnySalary = $derived(rows.some((r) => r.raw !== null));

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme(appTheme.mode);
    const list = rows;
    const ch = i18n.m.tracker.charts;
    const fmt = i18n.fmt;

    return {
      type: 'bar',
      data: {
        labels: list.map((r) => r.label),
        datasets: [
          {
            label: ch.salaryDataset,
            data: list.map((r) => r.value),
            backgroundColor: list.map((r) => r.color),
            borderRadius: 5,
            barThickness: 14
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 240 },
        interaction: { mode: 'index', axis: 'y', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: buildTooltipConfig(theme, {
            callbacks: {
              label: (ctx) => {
                const row = list[ctx.dataIndex];
                if (!row) return '';
                return ` ${fmt(ch.salaryTooltip, { val: formatChartUsd(row.raw), n: row.samples })}`;
              }
            }
          })
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: {
              color: theme.gridLine
            },
            border: { display: false },
            ticks: {
              maxTicksLimit: 5,
              color: theme.textMuted,
              font: { family: theme.fontMono, size: 9.5 },
              callback: (val) => `$${Number(val).toLocaleString('en-US')}`
            }
          },
          y: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: theme.textSecondary,
              font: { family: theme.fontSans, size: 11, weight: 500 }
            }
          }
        }
      }
    };
  });
</script>

{#if !hasAnySalary}
  <div class="flex min-h-[96px] items-center justify-center rounded-control border border-dashed border-border-subtle/70 p-3 text-center text-[11px] text-text-muted">
    {i18n.m.tracker.charts.salaryEmpty}
  </div>
{:else}
  <div class="h-[112px] w-full">
    <ChartCanvas
      config={chartConfig}
      ariaLabel={i18n.m.tracker.charts.salaryCanvasAria}
    />
  </div>
{/if}
