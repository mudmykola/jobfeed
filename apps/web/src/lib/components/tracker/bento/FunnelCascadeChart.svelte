<script lang="ts">
  import type { FunnelStageStat } from '@jobfeed/shared';
  import type { ChartConfiguration } from 'chart.js';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import { buildTooltipConfig, readChartTheme } from '$lib/components/ui/chart/chartSetup';
  import { useI18n } from '$lib/i18n';
  import { useTheme } from '$lib/stores/theme.svelte';

  interface Props {
    stages: FunnelStageStat[];
    compact?: boolean;
  }

  let { stages, compact = false }: Props = $props();
  const i18n = useI18n();
  const appTheme = useTheme();

  const STAGE_COLORS: Record<string, string> = {
    discovered: '#71717a',
    saved: '#38bdf8',
    applied: '#3b82f6',
    interview: '#fbbf24',
    offer: '#34d399'
  };

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme(appTheme.mode);
    const stageLabels = i18n.m.tracker.funnelStages;
    const ch = i18n.m.tracker.charts;
    const fmt = i18n.fmt;
    const list = stages.map((s) => ({
      ...s,
      displayLabel: stageLabels[s.id] ?? s.label
    }));

    return {
      type: 'bar',
      data: {
        labels: list.map((s) => s.displayLabel),
        datasets: [
          {
            label: ch.funnelDataset,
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
                return stage ? stage.displayLabel : '';
              },
              label: (ctx) => {
                const stage = list[ctx.dataIndex];
                if (!stage) return '';
                return ` ${fmt(ch.funnelCount, { count: stage.count })}`;
              },
              afterLabel: (ctx) => {
                const stage = list[ctx.dataIndex];
                if (!stage) return '';
                const parts: string[] = [];
                if (stage.conversionFromPrev !== null) {
                  parts.push(` ${fmt(ch.funnelConvPrev, { rate: stage.conversionFromPrev })}`);
                }
                parts.push(` ${fmt(ch.funnelShareTotal, { share: stage.shareOfDiscovered })}`);
                return parts;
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
    ariaLabel={i18n.m.tracker.charts.funnelCanvasAria}
  />
</div>
