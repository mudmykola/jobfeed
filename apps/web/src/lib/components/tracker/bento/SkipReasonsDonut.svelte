<script lang="ts">
  import type { SkipReasonStat } from '@jobfeed/shared';
  import type { Chart, ChartConfiguration } from 'chart.js';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import { buildTooltipConfig, readChartTheme } from '$lib/components/ui/chart/chartSetup';

  interface Props {
    preApplyReasons: SkipReasonStat[];
    totalPreApply: number;
    postApplyReasons: SkipReasonStat[];
    totalPostApply: number;
  }

  let {
    preApplyReasons,
    totalPreApply,
    postApplyReasons,
    totalPostApply
  }: Props = $props();

  let modeOverride = $state<'pre' | 'post' | null>(null);
  let hoveredIndex = $state<number | null>(null);
  let chartRef: Chart | null = null;

  const mode = $derived<'pre' | 'post'>(
    modeOverride ?? (totalPreApply === 0 && totalPostApply > 0 ? 'post' : 'pre')
  );

  const activeReasons = $derived(mode === 'post' ? postApplyReasons : preApplyReasons);
  const activeTotal = $derived(mode === 'post' ? totalPostApply : totalPreApply);

  const REASON_COLORS: Record<string, string> = {
    stack: '#f43f5e',
    salary: '#f59e0b',
    format: '#a855f7',
    level: '#8b5cf6',
    language: '#06b6d4',
    gambling_scam: '#e11d48',
    company: '#38bdf8',
    ghosting: '#f97316',
    toxic: '#ef4444',
    bad_terms: '#eab308',
    rejected_hr: '#8b5cf6',
    closed: '#64748b',
    unspecified: '#71717a'
  };

  const segments = $derived(
    activeReasons.map((item) => ({
      ...item,
      color: REASON_COLORS[item.reason] ?? '#71717a'
    }))
  );

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme();
    const list = segments;

    return {
      type: 'doughnut',
      data: {
        labels: list.map((s) => s.label),
        datasets: [
          {
            data: list.map((s) => s.count),
            backgroundColor: list.map((s) => s.color),
            borderColor: theme.surface,
            borderWidth: 2,
            hoverOffset: 5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        animation: { duration: 240 },
        onHover: (_event, elements) => {
          hoveredIndex = elements[0]?.index ?? null;
        },
        plugins: {
          legend: { display: false },
          tooltip: buildTooltipConfig(theme, {
            callbacks: {
              label: (ctx) => {
                const seg = list[ctx.dataIndex];
                if (!seg) return '';
                return ` ${seg.label}: ${seg.count} (${seg.share}%)`;
              }
            }
          })
        }
      }
    };
  });

  function highlightSlice(index: number | null) {
    hoveredIndex = index;
    if (!chartRef) return;
    if (index === null) {
      chartRef.setActiveElements([]);
      chartRef.tooltip?.setActiveElements([], { x: 0, y: 0 });
    } else {
      chartRef.setActiveElements([{ datasetIndex: 0, index }]);
      chartRef.tooltip?.setActiveElements([{ datasetIndex: 0, index }], { x: 0, y: 0 });
    }
    chartRef.update('none');
  }
</script>

<div class="skip-donut flex h-full flex-col justify-between gap-2">
  <div class="flex flex-wrap items-center justify-between gap-1.5">
    <h3 class="text-xs font-semibold text-primary">Причини відсіву</h3>

    <div
      role="group"
      aria-label="Тип причин скіпу"
      class="inline-flex items-center rounded-control border border-border-subtle bg-canvas p-0.5 text-[10px]"
    >
      <button
        type="button"
        aria-pressed={mode === 'pre'}
        onclick={() => {
          modeOverride = 'pre';
          hoveredIndex = null;
        }}
        class="{mode === 'pre' ? 'bg-surface-hover text-primary font-semibold' : 'text-text-muted hover:text-primary'} rounded px-1.5 py-0.5 transition-colors cursor-pointer"
      >
        До ({totalPreApply})
      </button>
      <button
        type="button"
        aria-pressed={mode === 'post'}
        onclick={() => {
          modeOverride = 'post';
          hoveredIndex = null;
        }}
        class="{mode === 'post' ? 'bg-surface-hover text-primary font-semibold' : 'text-text-muted hover:text-primary'} rounded px-1.5 py-0.5 transition-colors cursor-pointer"
      >
        Після ({totalPostApply})
      </button>
    </div>
  </div>

  {#if activeTotal === 0}
    <div class="flex flex-1 flex-col items-center justify-center rounded-control border border-dashed border-border-subtle/70 p-3 text-center">
      <p class="text-xs text-secondary">
        {mode === 'post' ? 'Закритих після відгуку ще немає' : 'Скіпів до відгуку ще немає'}
      </p>
      <p class="mt-0.5 text-[11px] text-text-muted">
        {mode === 'post'
          ? 'При скіпі або відмові відгукнутої вакансії оберіть причину (Ігнор, Токсичність…)'
          : 'Натисніть «Скіп» у стрічці та оберіть причину в тості'}
      </p>
    </div>
  {:else}
    <div class="flex min-h-0 flex-1 items-center gap-3.5">
      <div class="relative h-[108px] w-[108px] shrink-0">
        <ChartCanvas
          config={chartConfig}
          ariaLabel="Розподіл причин скіпу та відмов"
          onChartReady={(chart) => (chartRef = chart)}
        />
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span class="font-mono tabular-nums text-base font-semibold leading-none text-primary">
            {activeTotal}
          </span>
          <span class="mt-0.5 text-[9.5px] text-text-muted">
            {mode === 'post' ? 'відгуків' : 'скіпів'}
          </span>
        </div>
      </div>

      <ul class="min-w-0 max-h-[124px] flex-1 space-y-1 overflow-y-auto pr-0.5 text-[11px]">
        {#each segments as seg, idx (seg.reason)}
          <li
            onmouseenter={() => highlightSlice(idx)}
            onmouseleave={() => highlightSlice(null)}
            class="flex items-center justify-between gap-2 rounded px-1 py-0.5 transition-colors {hoveredIndex === idx ? 'bg-surface-hover text-primary' : ''}"
          >
            <span class="flex min-w-0 items-center gap-1.5 truncate text-secondary">
              <span
                class="h-2 w-2 shrink-0 rounded-full"
                style="background-color: {seg.color}"
              ></span>
              <span class="truncate">{seg.label}</span>
            </span>
            <span class="shrink-0 font-mono tabular-nums text-primary">
              {seg.share}%
              <span class="text-text-muted">({seg.count})</span>
            </span>
          </li>
        {/each}
      </ul>
    </div>
  {/if}
</div>
