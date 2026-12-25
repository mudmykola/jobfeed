<script lang="ts">
  import { getSourceConfig, type SourceQualityStat } from '@jobfeed/shared';
  import type { ChartConfiguration } from 'chart.js';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import { buildTooltipConfig, readChartTheme } from '$lib/components/ui/chart/chartSetup';

  interface Props {
    sources: SourceQualityStat[];
  }

  let { sources }: Props = $props();

  const rows = $derived(
    sources.slice(0, 4).map((item) => ({
      ...item,
      name: getSourceConfig(item.source).name
    }))
  );

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme();
    const list = rows;

    return {
      type: 'bar',
      data: {
        labels: list.map((r) => r.name),
        datasets: [
          {
            label: 'Сигнал',
            data: list.map((r) => r.signalRate),
            backgroundColor: 'rgba(52, 211, 153, 0.85)',
            hoverBackgroundColor: '#34d399',
            borderRadius: { topLeft: 4, bottomLeft: 4 },
            barThickness: 12
          },
          {
            label: 'Шум',
            data: list.map((r) => r.noiseRate),
            backgroundColor: 'rgba(251, 113, 133, 0.78)',
            hoverBackgroundColor: '#fb7185',
            borderRadius: { topRight: 4, bottomRight: 4 },
            barThickness: 12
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
              title: (items) => {
                const idx = items[0]?.dataIndex ?? -1;
                const row = list[idx];
                return row ? `${row.name} · усього ${row.total}` : '';
              },
              label: (ctx) => {
                const row = list[ctx.dataIndex];
                if (!row) return '';
                if (ctx.datasetIndex === 0) {
                  return ` Сигнал: ${row.signalRate}% (${row.relevantCount})`;
                }
                return ` Шум (скіпи): ${row.noiseRate}% (${row.skippedCount})`;
              }
            }
          })
        },
        scales: {
          x: {
            stacked: true,
            min: 0,
            max: 100,
            grid: {
              color: 'rgba(63, 63, 70, 0.35)'
            },
            border: { display: false },
            ticks: {
              color: theme.textMuted,
              font: { family: theme.fontMono, size: 9.5 },
              stepSize: 50,
              callback: (val) => `${val}%`
            }
          },
          y: {
            stacked: true,
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: theme.textPrimary,
              font: { family: theme.fontSans, size: 11, weight: 500 }
            }
          }
        }
      }
    };
  });
</script>

{#if rows.length === 0}
  <p class="my-auto text-center text-xs text-text-muted">Немає даних за період</p>
{:else}
  <div class="min-h-[116px] flex-1">
    <ChartCanvas
      config={chartConfig}
      ariaLabel="Співвідношення сигналу та шуму по джерелах вакансій"
    />
  </div>
{/if}
