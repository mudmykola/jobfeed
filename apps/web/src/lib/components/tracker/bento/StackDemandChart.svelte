<script lang="ts">
  import type { MarketInsights } from '@jobfeed/shared';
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
    stacks: MarketInsights['stacks'];
  }

  let { stacks }: Props = $props();
  const i18n = useI18n();
  const appTheme = useTheme();

  const topStacks = $derived(stacks.slice(0, 10));

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme(appTheme.mode);
    const list = topStacks;
    const ch = i18n.m.tracker.charts;
    const fmt = i18n.fmt;

    return {
      type: 'bar',
      data: {
        labels: list.map((s) => s.skill),
        datasets: [
          {
            label: ch.stackDataset,
            data: list.map((s) => s.percent),
            backgroundColor: list.map((s) =>
              s.isProfileSkill ? 'rgba(52, 211, 153, 0.85)' : 'rgba(59, 130, 246, 0.78)'
            ),
            hoverBackgroundColor: list.map((s) => (s.isProfileSkill ? '#34d399' : '#60a5fa')),
            borderRadius: 4,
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
                const item = list[items[0]?.dataIndex ?? -1];
                if (!item) return '';
                return item.isProfileSkill ? `${item.skill} ${ch.stackMyStackSuffix}` : item.skill;
              },
              label: (ctx) => {
                const item = list[ctx.dataIndex];
                if (!item) return '';
                return ` ${fmt(ch.stackTooltipJobs, { count: item.count, percent: item.percent })}`;
              },
              afterLabel: (ctx) => {
                const item = list[ctx.dataIndex];
                if (!item || item.medianSalaryUsd === null) return '';
                return ` ${fmt(ch.stackTooltipSalary, { val: formatChartUsd(item.medianSalaryUsd) })}`;
              }
            }
          })
        },
        scales: {
          x: {
            beginAtZero: true,
            suggestedMax: 50,
            grid: {
              color: theme.gridLine
            },
            border: { display: false },
            ticks: {
              maxTicksLimit: 5,
              color: theme.textMuted,
              font: { family: theme.fontMono, size: 9.5 },
              callback: (val) => `${val}%`
            }
          },
          y: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: (ctx) => {
                const item = list[ctx.index];
                return item?.isProfileSkill ? theme.emerald : theme.textPrimary;
              },
              font: { family: theme.fontSans, size: 11, weight: 500 }
            }
          }
        }
      }
    };
  });
</script>

{#if topStacks.length === 0}
  <p class="my-auto py-6 text-center text-xs text-text-muted">{i18n.m.tracker.charts.stackEmpty}</p>
{:else}
  <div class="min-h-[210px] flex-1">
    <ChartCanvas
      config={chartConfig}
      ariaLabel={i18n.m.tracker.charts.stackCanvasAria}
    />
  </div>
{/if}
