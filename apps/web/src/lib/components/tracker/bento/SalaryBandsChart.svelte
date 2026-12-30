<script lang="ts">
  import type { AnnualSalaryBand, AnnualSummaryPayload } from '@jobfeed/shared';
  import type { ChartConfiguration } from 'chart.js';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import { buildTooltipConfig, readChartTheme } from '$lib/components/ui/chart/chartSetup';
  import { useI18n } from '$lib/i18n';
  import { useTheme } from '$lib/stores/theme.svelte';

  interface Props {
    salary: AnnualSummaryPayload['salary'];
    mode?: 'bands' | 'stacks';
  }

  let { salary, mode = 'bands' }: Props = $props();
  const i18n = useI18n();
  const appTheme = useTheme();

  function fmtUsd(val: number | null | undefined): string {
    if (val === null || val === undefined) return '—';
    return `$${Math.round(val).toLocaleString('en-US')}`;
  }

  function bandRange(band: AnnualSalaryBand): [number, number] | null {
    if (band.p25 !== null && band.p75 !== null) return [band.p25, band.p75];
    if (band.median !== null) return [band.median, band.median];
    return null;
  }

  const hasBandsData = $derived(
    salary.market.median !== null ||
      salary.applied.median !== null ||
      salary.interviews.median !== null
  );

  const hasStacksData = $derived(salary.topPayingStacks.length > 0);

  const bandsConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme(appTheme.mode);
    const s = i18n.m.tracker.summary;

    const rows: Array<{
      label: string;
      band: AnnualSalaryBand;
      fill: string;
      stroke: string;
    }> = [
      {
        label: s.salaryMarket,
        band: salary.market,
        fill: theme.isDark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(100, 116, 139, 0.2)',
        stroke: theme.textSecondary
      },
      {
        label: s.salaryApplied,
        band: salary.applied,
        fill: theme.isDark ? 'rgba(59, 130, 246, 0.28)' : 'rgba(37, 99, 235, 0.22)',
        stroke: theme.accent
      },
      {
        label: s.salaryInterviews,
        band: salary.interviews,
        fill: theme.isDark ? 'rgba(52, 211, 153, 0.28)' : 'rgba(5, 150, 105, 0.22)',
        stroke: theme.emerald
      }
    ];

    return {
      type: 'bar',
      data: {
        labels: rows.map((r) => r.label),
        datasets: [
          {
            type: 'bar',
            label: s.salaryTitle,
            data: rows.map((r) => bandRange(r.band)) as unknown as number[],
            backgroundColor: rows.map((r) => r.fill),
            borderColor: rows.map((r) => r.stroke),
            borderWidth: 1.5,
            borderRadius: 6,
            borderSkipped: false,
            barThickness: 20,
            order: 2
          },
          {
            type: 'line',
            label: s.salaryMedian,
            data: rows.map((r) =>
              r.band.median !== null ? { x: r.band.median, y: r.label } : null
            ) as unknown as number[],
            showLine: false,
            pointRadius: 5.5,
            pointHoverRadius: 7.5,
            pointBackgroundColor: rows.map((r) => r.stroke),
            pointBorderColor: theme.surface,
            pointBorderWidth: 2,
            order: 1
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 240 },
        interaction: { mode: 'nearest', axis: 'y', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: buildTooltipConfig(theme, {
            callbacks: {
              title: (items) => items[0]?.label ?? '',
              label: (ctx) => {
                if (ctx.datasetIndex !== 0) return '';
                const row = rows[ctx.dataIndex];
                if (!row || row.band.median === null) return '';
                return [
                  ` ${s.salaryMedian}: ${fmtUsd(row.band.median)} (${i18n.fmt(s.salarySamples, { count: row.band.count })})`,
                  ` ${s.salaryP25}: ${fmtUsd(row.band.p25)} · ${s.salaryP75}: ${fmtUsd(row.band.p75)}`
                ];
              }
            }
          })
        },
        scales: {
          x: {
            beginAtZero: false,
            grid: { color: theme.gridLine },
            border: { display: false },
            ticks: {
              maxTicksLimit: 5,
              color: theme.textMuted,
              font: { family: theme.fontMono, size: 9.5 },
              callback: (v) => `$${(Number(v) / 1000).toFixed(Number(v) % 1000 === 0 ? 0 : 1)}k`
            }
          },
          y: {
            grid: { display: false },
            border: { color: theme.borderSubtle },
            ticks: {
              color: theme.textPrimary,
              font: { family: theme.fontSans, size: 11, weight: 500 }
            }
          }
        }
      }
    };
  });

  const stacksConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme(appTheme.mode);
    const s = i18n.m.tracker.summary;
    const stacks = salary.topPayingStacks.slice(0, 6);

    return {
      type: 'bar',
      data: {
        labels: stacks.map((st) => st.skill),
        datasets: [
          {
            label: s.salaryMedian,
            data: stacks.map((st) => st.medianUsd),
            backgroundColor: theme.isDark
              ? 'rgba(52, 211, 153, 0.28)'
              : 'rgba(5, 150, 105, 0.22)',
            borderColor: theme.emerald,
            borderWidth: 1.5,
            borderRadius: 5,
            barThickness: 16
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 240 },
        plugins: {
          legend: { display: false },
          tooltip: buildTooltipConfig(theme, {
            callbacks: {
              label: (ctx) => {
                const st = stacks[ctx.dataIndex];
                if (!st) return '';
                return ` ${fmtUsd(st.medianUsd)} (${i18n.fmt(s.salarySamples, { count: st.count })})`;
              }
            }
          })
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: theme.gridLine },
            border: { display: false },
            ticks: {
              maxTicksLimit: 5,
              color: theme.textMuted,
              font: { family: theme.fontMono, size: 9.5 },
              callback: (v) => `$${(Number(v) / 1000).toFixed(Number(v) % 1000 === 0 ? 0 : 1)}k`
            }
          },
          y: {
            grid: { display: false },
            border: { color: theme.borderSubtle },
            ticks: {
              color: theme.textPrimary,
              font: { family: theme.fontMono, size: 10.5 }
            }
          }
        }
      }
    };
  });
</script>

<div class="salary-bands-chart h-[150px] w-full">
  {#if mode === 'bands'}
    {#if hasBandsData}
      <ChartCanvas config={bandsConfig} ariaLabel={i18n.m.tracker.summary.salaryBandsCanvasAria} />
    {:else}
      <div class="flex h-full items-center justify-center text-xs text-text-muted">
        {i18n.m.tracker.summary.salaryEmpty}
      </div>
    {/if}
  {:else if hasStacksData}
    <ChartCanvas config={stacksConfig} ariaLabel={i18n.m.tracker.summary.salaryStacksCanvasAria} />
  {:else}
    <div class="flex h-full items-center justify-center text-xs text-text-muted">
      {i18n.m.tracker.summary.salaryEmpty}
    </div>
  {/if}
</div>
