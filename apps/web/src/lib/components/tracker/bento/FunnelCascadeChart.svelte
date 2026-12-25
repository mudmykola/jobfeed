<script lang="ts">
  import type { FunnelStageStat } from '@jobfeed/shared';
  import type { ChartConfiguration } from 'chart.js';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import { buildTooltipConfig, readChartTheme } from '$lib/components/ui/chart/chartSetup';

  interface Props {
    stages: FunnelStageStat[];
    compact?: boolean;
  }

  let { stages, compact = false }: Props = $props();

  const STAGE_COLORS: Record<string, string> = {
    discovered: '#71717a',
    saved: '#38bdf8',
    applied: '#3b82f6',
    interview: '#fbbf24',
    offer: '#34d399'
  };

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme();
    const list = stages;

    return {
      type: 'bar',
      data: {
        labels: list.map((s) => s.label),
        datasets: [
          {
            label: 'Вакансій',
            data: list.map((s) => s.count),
            backgroundColor: list.map((s) => STAGE_COLORS[s.id] ?? theme.accent),
            borderRadius: 5,
            barThickness: compact ? 11 : 14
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
                const stage = list[items[0]?.dataIndex ?? -1];
                return stage ? stage.label : '';
              },
              label: (ctx) => {
                const stage = list[ctx.dataIndex];
                if (!stage) return '';
                return ` Кількість: ${stage.count}`;
              },
              afterLabel: (ctx) => {
                const stage = list[ctx.dataIndex];
                if (!stage) return '';
                const parts: string[] = [];
                if (stage.conversionFromPrev !== null) {
                  parts.push(` Конверсія з попереднього етапу: ${stage.conversionFromPrev}%`);
                }
                parts.push(` Частка від знайдених: ${stage.shareOfDiscovered}%`);
                return parts;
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
              precision: 0,
              color: theme.textMuted,
              font: { family: theme.fontMono, size: 9.5 }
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

<div class="{compact ? 'min-h-[126px]' : 'min-h-[154px]'} flex-1">
  <ChartCanvas
    config={chartConfig}
    ariaLabel="Воронка конверсії вакансій по етапах"
  />
</div>
