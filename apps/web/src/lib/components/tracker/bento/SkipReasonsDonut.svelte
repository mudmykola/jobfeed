<script lang="ts">
  import type { SkipReasonStat } from '@jobfeed/shared';
  import type { Chart, ChartConfiguration } from 'chart.js';
  import { ChevronDown, ChevronUp } from 'lucide-svelte';
  import ChartCanvas from '$lib/components/ui/chart/ChartCanvas.svelte';
  import { buildTooltipConfig, readChartTheme } from '$lib/components/ui/chart/chartSetup';
  import { useI18n } from '$lib/i18n';
  import { useTheme } from '$lib/stores/theme.svelte';
  import { trackerPrefs } from '$lib/stores/trackerPrefs.svelte';

  interface Props {
    preApplyReasons: SkipReasonStat[];
    totalPreApply: number;
    postApplyReasons: SkipReasonStat[];
    totalPostApply: number;
  }

  interface DonutSegment {
    id: string;
    label: string;
    count: number;
    share: number;
    color: string;
    isOther?: boolean;
    children?: SkipReasonStat[];
  }

  let {
    preApplyReasons,
    totalPreApply,
    postApplyReasons,
    totalPostApply
  }: Props = $props();

  const i18n = useI18n();
  const appTheme = useTheme();
  const MAX_VISIBLE_COLLAPSED = 5;
  const TOP_N_WHEN_GROUPED = 4;

  let expanded = $state(false);
  let hoveredIndex = $state<number | null>(null);
  let chartRef: Chart | null = null;

  const mode = $derived<'pre' | 'post'>(
    trackerPrefs.current.skipDonutMode ??
      (totalPreApply === 0 && totalPostApply > 0 ? 'post' : 'pre')
  );

  const activeReasons = $derived(mode === 'post' ? postApplyReasons : preApplyReasons);
  const activeTotal = $derived(mode === 'post' ? totalPostApply : totalPreApply);
  const canGroup = $derived(activeReasons.length > MAX_VISIBLE_COLLAPSED);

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

  function localizeReasonLabel(reason: string, fallback: string): string {
    const map = i18n.m.skipToast.reasons as Record<string, string>;
    if (reason in map) return map[reason];
    if (reason === 'unspecified') return i18n.m.tracker.unspecifiedReason;
    return fallback;
  }

  const segments = $derived.by<DonutSegment[]>(() => {
    const localizedReasons = activeReasons.map((item) => ({
      ...item,
      label: localizeReasonLabel(item.reason, item.label)
    }));

    if (!canGroup || expanded) {
      return localizedReasons.map((item) => ({
        id: item.reason,
        label: item.label,
        count: item.count,
        share: item.share,
        color: REASON_COLORS[item.reason] ?? '#71717a'
      }));
    }

    const top = localizedReasons.slice(0, TOP_N_WHEN_GROUPED).map<DonutSegment>((item) => ({
      id: item.reason,
      label: item.label,
      count: item.count,
      share: item.share,
      color: REASON_COLORS[item.reason] ?? '#71717a'
    }));

    const rest = localizedReasons.slice(TOP_N_WHEN_GROUPED);
    const otherCount = rest.reduce((acc, item) => acc + item.count, 0);
    const otherShare = activeTotal > 0 ? Math.round((otherCount / activeTotal) * 100) : 0;

    return [
      ...top,
      {
        id: '__other__',
        label: i18n.fmt(i18n.m.tracker.charts.donutOther, { count: rest.length }),
        count: otherCount,
        share: otherShare,
        color: '#52525b',
        isOther: true,
        children: rest
      }
    ];
  });

  const hoveredSegment = $derived(
    hoveredIndex !== null ? (segments[hoveredIndex] ?? null) : null
  );

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const theme = readChartTheme(appTheme.mode);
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
        onHover: (event, elements) => {
          const idx = elements[0]?.index ?? null;
          hoveredIndex = idx;
          const target = event.native?.target as HTMLElement | null;
          if (target) {
            const isOtherSlice = idx !== null && Boolean(list[idx]?.isOther);
            target.style.cursor = isOtherSlice ? 'pointer' : 'default';
          }
        },
        onClick: (_event, elements) => {
          const idx = elements[0]?.index ?? -1;
          if (idx >= 0 && list[idx]?.isOther) {
            expanded = true;
            hoveredIndex = null;
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: buildTooltipConfig(theme, {
            callbacks: {
              label: (ctx) => {
                const seg = list[ctx.dataIndex];
                if (!seg) return '';
                return ` ${seg.label}: ${seg.count} (${seg.share}%)`;
              },
              afterLabel: (ctx) => {
                const seg = list[ctx.dataIndex];
                if (!seg?.children?.length) return '';
                return seg.children.map((child) => `  • ${child.label}: ${child.count} (${child.share}%)`);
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

  function switchMode(nextMode: 'pre' | 'post') {
    trackerPrefs.update({ skipDonutMode: nextMode });
    expanded = false;
    hoveredIndex = null;
  }

  function toggleExpanded() {
    expanded = !expanded;
    hoveredIndex = null;
  }
</script>

<div class="skip-donut flex h-full flex-col justify-between gap-2">
  <div class="flex flex-wrap items-center justify-between gap-1.5">
    <div class="flex items-center gap-2">
      <h3 class="text-xs font-semibold text-primary">{i18n.m.tracker.charts.donutTitle}</h3>
      {#if canGroup && expanded}
        <button
          type="button"
          onclick={toggleExpanded}
          class="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-accent transition-colors hover:text-accent-hover cursor-pointer"
        >
          <span>{i18n.m.tracker.charts.donutTop4}</span>
          <ChevronUp class="h-3 w-3" />
        </button>
      {/if}
    </div>

    <div
      role="group"
      aria-label={i18n.m.tracker.charts.donutModeAria}
      class="inline-flex items-center rounded-control border border-border-subtle bg-canvas p-0.5 text-[10px]"
    >
      <button
        type="button"
        aria-pressed={mode === 'pre'}
        onclick={() => switchMode('pre')}
        class="{mode === 'pre' ? 'bg-surface-hover text-primary font-semibold' : 'text-text-muted hover:text-primary'} rounded px-1.5 py-0.5 transition-colors cursor-pointer"
      >
        {i18n.fmt(i18n.m.tracker.charts.donutPre, { count: totalPreApply })}
      </button>
      <button
        type="button"
        aria-pressed={mode === 'post'}
        onclick={() => switchMode('post')}
        class="{mode === 'post' ? 'bg-surface-hover text-primary font-semibold' : 'text-text-muted hover:text-primary'} rounded px-1.5 py-0.5 transition-colors cursor-pointer"
      >
        {i18n.fmt(i18n.m.tracker.charts.donutPost, { count: totalPostApply })}
      </button>
    </div>
  </div>

  {#if activeTotal === 0}
    <div class="flex flex-1 flex-col items-center justify-center rounded-control border border-dashed border-border-subtle/70 p-3 text-center">
      <p class="text-xs text-secondary">
        {mode === 'post'
          ? i18n.m.tracker.charts.donutEmptyPostTitle
          : i18n.m.tracker.charts.donutEmptyPreTitle}
      </p>
      <p class="mt-0.5 text-[11px] text-text-muted">
        {mode === 'post'
          ? i18n.m.tracker.charts.donutEmptyPostDesc
          : i18n.m.tracker.charts.donutEmptyPreDesc}
      </p>
    </div>
  {:else}
    <div class="flex min-h-0 flex-1 items-center gap-3">
      <div class="relative h-[104px] w-[104px] shrink-0">
        <ChartCanvas
          config={chartConfig}
          ariaLabel={i18n.m.tracker.charts.donutCanvasAria}
          onChartReady={(chart) => (chartRef = chart)}
        />
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          {#if hoveredSegment}
            <span
              class="font-mono tabular-nums text-sm font-semibold leading-none"
              style="color: {hoveredSegment.isOther ? 'var(--text-primary)' : hoveredSegment.color}"
            >
              {hoveredSegment.share}%
            </span>
            <span class="mt-0.5 font-mono tabular-nums text-[9.5px] text-text-muted">
              {i18n.fmt(i18n.m.tracker.charts.donutPcs, { count: hoveredSegment.count })}
            </span>
          {:else}
            <span class="font-mono tabular-nums text-base font-semibold leading-none text-primary">
              {activeTotal}
            </span>
            <span class="mt-0.5 text-[9.5px] text-text-muted">
              {mode === 'post'
                ? i18n.m.tracker.charts.donutCenterPost
                : i18n.m.tracker.charts.donutCenterPre}
            </span>
          {/if}
        </div>
      </div>

      <ul
        class="min-w-0 flex-1 text-[11px] {expanded && canGroup
          ? 'grid grid-cols-2 gap-x-2 gap-y-0.5'
          : 'space-y-0.5'}"
      >
        {#each segments as seg, idx (seg.id)}
          <li
            onmouseenter={() => highlightSlice(idx)}
            onmouseleave={() => highlightSlice(null)}
            class="min-w-0 rounded transition-colors {hoveredIndex === idx ? 'bg-surface-hover text-primary' : ''}"
          >
            {#if seg.isOther}
              <button
                type="button"
                onclick={toggleExpanded}
                title={i18n.m.tracker.charts.donutExpandTitle}
                class="flex w-full items-center justify-between gap-1.5 px-1 py-0.5 text-left cursor-pointer"
              >
                <span class="flex min-w-0 items-center gap-1.5 truncate text-secondary">
                  <span
                    class="h-2 w-2 shrink-0 rounded-full"
                    style="background-color: {seg.color}"
                  ></span>
                  <span class="truncate font-medium text-accent">{seg.label}</span>
                  <ChevronDown class="h-3 w-3 shrink-0 text-accent" />
                </span>
                <span class="shrink-0 font-mono tabular-nums text-primary">
                  {seg.share}%
                  <span class="text-text-muted">({seg.count})</span>
                </span>
              </button>
            {:else}
              <div class="flex items-center justify-between gap-1.5 px-1 py-0.5">
                <span class="flex min-w-0 items-center gap-1.5 truncate text-secondary">
                  <span
                    class="h-2 w-2 shrink-0 rounded-full"
                    style="background-color: {seg.color}"
                  ></span>
                  <span class="truncate">{seg.label}</span>
                </span>
                <span class="shrink-0 font-mono tabular-nums text-primary">
                  {seg.share}%{#if !expanded || !canGroup}<span class="ml-0.5 text-text-muted">({seg.count})</span>{/if}
                </span>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    </div>
  {/if}
</div>
