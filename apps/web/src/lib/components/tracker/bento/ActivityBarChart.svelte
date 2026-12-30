<script lang="ts">
  import type { DailyActivityPoint } from '@jobfeed/shared';
  import type { ChartConfiguration } from 'chart.js';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import { buildTooltipConfig, readChartTheme } from '$lib/components/ui/chart/chartSetup';
  import { useI18n } from '$lib/i18n';
  import { useTheme } from '$lib/stores/theme.svelte';
  import { trackerPrefs } from '$lib/stores/trackerPrefs.svelte';

  interface Props {
    points: DailyActivityPoint[];
  }

  let { points }: Props = $props();
  const i18n = useI18n();
  const appTheme = useTheme();

  const chartMode = $derived<'bar' | 'line'>(trackerPrefs.current.activityMode ?? 'bar');

  const totalActions = $derived(points.reduce((acc, p) => acc + p.total, 0));

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme(appTheme.mode);
    const list = points;
    const labels = list.map((p) => p.label);
    const ch = i18n.m.tracker.charts;
    const fmt = i18n.fmt;

    const commonOptions = {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 260 },
      interaction: { mode: 'index' as const, intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: buildTooltipConfig(theme, {
          callbacks: {
            title: (items) => {
              const point = list[items[0]?.dataIndex ?? -1];
              return point ? point.label : '';
            },
            label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y ?? 0}`,
            footer: (items) => {
              const point = list[items[0]?.dataIndex ?? -1];
              return point ? fmt(ch.activityTooltipTotal, { total: point.total }) : '';
            }
          }
        })
      },
      scales: {
        x: {
          stacked: chartMode === 'bar',
          grid: { display: false },
          border: { color: theme.borderSubtle },
          ticks: {
            color: theme.textMuted,
            font: { family: theme.fontMono, size: 9.5 },
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: list.length <= 7 ? 7 : 8
          }
        },
        y: {
          stacked: chartMode === 'bar',
          beginAtZero: true,
          suggestedMax: 3,
          grid: {
            color: theme.gridLine
          },
          border: { display: false },
          ticks: {
            precision: 0,
            maxTicksLimit: 4,
            color: theme.textMuted,
            font: { family: theme.fontMono, size: 9.5 }
          }
        }
      }
    };

    if (chartMode === 'line') {
      return {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: ch.activityApplied,
              data: list.map((p) => p.applied),
              borderColor: theme.accent,
              backgroundColor: 'rgba(59, 130, 246, 0.16)',
              borderWidth: 2,
              tension: 0.35,
              fill: true,
              pointRadius: 2.5,
              pointHoverRadius: 4.5
            },
            {
              label: ch.activitySaved,
              data: list.map((p) => p.saved),
              borderColor: theme.sky,
              backgroundColor: 'rgba(56, 189, 248, 0.12)',
              borderWidth: 1.75,
              tension: 0.35,
              fill: true,
              pointRadius: 2,
              pointHoverRadius: 4
            },
            {
              label: ch.activitySkipped,
              data: list.map((p) => p.skipped),
              borderColor: theme.rose,
              backgroundColor: 'rgba(251, 113, 133, 0.1)',
              borderWidth: 1.75,
              tension: 0.35,
              fill: true,
              pointRadius: 2,
              pointHoverRadius: 4
            }
          ]
        },
        options: commonOptions
      };
    }

    return {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: ch.activityApplied,
            data: list.map((p) => p.applied),
            backgroundColor: theme.accent,
            hoverBackgroundColor: '#60a5fa',
            borderRadius: 3,
            maxBarThickness: 22
          },
          {
            label: ch.activitySaved,
            data: list.map((p) => p.saved),
            backgroundColor: theme.sky,
            hoverBackgroundColor: '#7dd3fc',
            borderRadius: 3,
            maxBarThickness: 22
          },
          {
            label: ch.activitySkipped,
            data: list.map((p) => p.skipped),
            backgroundColor: 'rgba(251, 113, 133, 0.8)',
            hoverBackgroundColor: '#fb7185',
            borderRadius: 3,
            maxBarThickness: 22
          }
        ]
      },
      options: commonOptions
    };
  });
</script>

<div class="activity-chart flex h-full flex-col justify-between gap-2">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div>
      <h3 class="text-xs font-semibold text-primary">{i18n.m.tracker.charts.activityTitle}</h3>
      <p class="text-[11px] text-text-muted">
        {i18n.m.tracker.charts.activityTotalPrefix}
        <span class="font-mono tabular-nums text-secondary">{totalActions}</span>
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2.5">
      <div class="flex items-center gap-2.5 text-[10.5px] text-text-muted">
        <span class="inline-flex items-center gap-1">
          <span class="h-2 w-2 rounded-xs bg-accent"></span>
          {i18n.m.tracker.charts.activityApplied}
        </span>
        <span class="inline-flex items-center gap-1">
          <span class="h-2 w-2 rounded-xs bg-sky-400"></span>
          {i18n.m.tracker.charts.activitySaved}
        </span>
        <span class="inline-flex items-center gap-1">
          <span class="h-2 w-2 rounded-xs bg-rose-400/80"></span>
          {i18n.m.tracker.charts.activitySkipped}
        </span>
      </div>

      <div
        role="group"
        aria-label={i18n.m.tracker.charts.activityModeAria}
        class="inline-flex items-center rounded-control border border-border-subtle bg-canvas p-0.5 text-[10px]"
      >
        <button
          type="button"
          aria-pressed={chartMode === 'bar'}
          onclick={() => trackerPrefs.update({ activityMode: 'bar' })}
          class="{chartMode === 'bar' ? 'bg-surface-hover text-primary font-semibold' : 'text-text-muted hover:text-primary'} rounded px-1.5 py-0.5 transition-colors cursor-pointer"
        >
          {i18n.m.tracker.charts.activityBars}
        </button>
        <button
          type="button"
          aria-pressed={chartMode === 'line'}
          onclick={() => trackerPrefs.update({ activityMode: 'line' })}
          class="{chartMode === 'line' ? 'bg-surface-hover text-primary font-semibold' : 'text-text-muted hover:text-primary'} rounded px-1.5 py-0.5 transition-colors cursor-pointer"
        >
          {i18n.m.tracker.charts.activityLine}
        </button>
      </div>
    </div>
  </div>

  <div class="min-h-[142px] flex-1">
    <ChartCanvas
      config={chartConfig}
      ariaLabel={i18n.m.tracker.charts.activityCanvasAria}
    />
  </div>
</div>
