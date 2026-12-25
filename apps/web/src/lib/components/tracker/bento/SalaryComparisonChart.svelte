<script lang="ts">
  import type { TrackerBentoInsights } from '@jobfeed/shared';
  import type { ChartConfiguration } from 'chart.js';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import {
    buildTooltipConfig,
    formatChartUsd,
    readChartTheme
  } from '$lib/components/ui/chart/chartSetup';

  interface Props {
    comparison: TrackerBentoInsights['salaryComparison'];
  }

  let { comparison }: Props = $props();

  const rows = $derived([
    {
      label: 'Подані',
      value: comparison.appliedMedianUsd ?? 0,
      raw: comparison.appliedMedianUsd,
      samples: comparison.appliedSamples,
      color: '#3b82f6'
    },
    {
      label: 'Збережені',
      value: comparison.savedMedianUsd ?? 0,
      raw: comparison.savedMedianUsd,
      samples: comparison.savedSamples,
      color: '#38bdf8'
    },
    {
      label: 'Скіпнуті',
      value: comparison.skippedMedianUsd ?? 0,
      raw: comparison.skippedMedianUsd,
      samples: comparison.skippedSamples,
      color: 'rgba(251, 113, 133, 0.82)'
    }
  ]);

  const hasAnySalary = $derived(rows.some((r) => r.raw !== null));

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme();
    const list = rows;

    return {
      type: 'bar',
      data: {
        labels: list.map((r) => r.label),
        datasets: [
          {
            label: 'Медіана ЗП (USD)',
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
                return ` Медіана: ${formatChartUsd(row.raw)} (n=${row.samples})`;
              }
            }
          })
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: {
              color: 'rgba(63, 63, 70, 0.35)'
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
    Недостатньо вакансій із вказаною ЗП за період
  </div>
{:else}
  <div class="h-[112px] w-full">
    <ChartCanvas
      config={chartConfig}
      ariaLabel="Порівняння медіанної зарплати поданих, збережених і скіпнутих вакансій"
    />
  </div>
{/if}
