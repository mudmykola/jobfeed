<script lang="ts">
  import type { Component } from 'svelte';
  import { SOURCE_CONFIGS, type SourceSlug } from '@jobfeed/shared';
  import type { Chart, ChartConfiguration } from 'chart.js';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import { useI18n } from '$lib/i18n';
  import { useTheme } from '$lib/stores/theme.svelte';

  interface ChartCanvasProps {
    config: ChartConfiguration;
    ariaLabel: string;
    class?: string;
    onChartReady?: (chart: Chart | null) => void;
  }

  interface Props {
    sources: SourceSlug[];
    bySource: Record<SourceSlug, number>;
    total: number;
    selectedSources?: SourceSlug[];
    onSelectSource?: (slug: SourceSlug) => void;
  }

  let {
    sources,
    bySource,
    total,
    selectedSources = [],
    onSelectSource
  }: Props = $props();

  const i18n = useI18n();
  const appTheme = useTheme();

  const SOURCE_HEX: Record<SourceSlug, { solid: string; dim: string }> = {
    djinni: { solid: '#0ea5e9', dim: 'rgba(14, 165, 233, 0.22)' },
    dou: { solid: '#f97316', dim: 'rgba(249, 115, 22, 0.22)' },
    happymonday: { solid: '#eab308', dim: 'rgba(234, 179, 8, 0.22)' },
    linkedin: { solid: '#0a66c2', dim: 'rgba(10, 102, 194, 0.22)' },
    manual: { solid: '#8b5cf6', dim: 'rgba(139, 92, 246, 0.22)' }
  };

  let ChartCanvasComp = $state<Component<ChartCanvasProps> | null>(null);
  let readChartThemeFn = $state<((mode?: 'dark' | 'light') => { surface: string }) | null>(null);
  let chartRef: Chart | null = null;
  let hoveredSlug = $state<SourceSlug | null>(null);

  const surfaceHex = $derived.by(() => {
    const mode = appTheme.mode;
    if (readChartThemeFn) return readChartThemeFn(mode).surface;
    return mode === 'dark' ? '#121215' : '#ffffff';
  });

  $effect(() => {
    let alive = true;
    void Promise.all([
      import('$lib/components/ui/chart/ChartCanvas.svelte'),
      import('$lib/components/ui/chart/chartSetup')
    ]).then(([canvasMod, setupMod]) => {
      if (!alive) return;
      readChartThemeFn = setupMod.readChartTheme;
      ChartCanvasComp = canvasMod.default as unknown as Component<ChartCanvasProps>;
    });
    return () => {
      alive = false;
    };
  });

  const nonZeroSegments = $derived.by(() => {
    const denom = Math.max(1, total);
    return sources
      .map((slug) => {
        const count = bySource[slug] ?? 0;
        return {
          slug,
          name: SOURCE_CONFIGS[slug].name,
          count,
          percent: Math.round((count / denom) * 100)
        };
      })
      .filter((seg) => seg.count > 0);
  });

  const sourceRows = $derived(
    sources.map((slug) => ({
      slug,
      name: SOURCE_CONFIGS[slug].name,
      colorVar: SOURCE_CONFIGS[slug].colorVar,
      count: bySource[slug] ?? 0,
      active: selectedSources.includes(slug),
      hovered: hoveredSlug === slug
    }))
  );

  const focusedSegment = $derived.by(() => {
    if (hoveredSlug) {
      const match = nonZeroSegments.find((s) => s.slug === hoveredSlug);
      if (match) return match;
    }
    if (selectedSources.length === 1) {
      const match = nonZeroSegments.find((s) => s.slug === selectedSources[0]);
      if (match) return match;
    }
    return null;
  });

  const chartConfig = $derived.by<ChartConfiguration>(() => {
    const list = nonZeroSegments;
    const hasFilter = selectedSources.length > 0;
    const surface = surfaceHex;

    return {
      type: 'doughnut',
      data: {
        labels: list.map((s) => s.name),
        datasets: [
          {
            data: list.map((s) => s.count),
            backgroundColor: list.map((s) => {
              const palette = SOURCE_HEX[s.slug];
              const dimmed =
                (hasFilter && !selectedSources.includes(s.slug)) ||
                (hoveredSlug !== null && hoveredSlug !== s.slug);
              return dimmed ? palette.dim : palette.solid;
            }),
            borderColor: surface,
            borderWidth: 1.5,
            hoverOffset: 3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        layout: { padding: 3 },
        animation: { duration: 220 },
        onHover: (event, elements) => {
          const idx = elements[0]?.index ?? -1;
          hoveredSlug = idx >= 0 ? (list[idx]?.slug ?? null) : null;
          const target = event.native?.target as HTMLElement | null;
          if (target) {
            target.style.cursor = idx >= 0 && onSelectSource ? 'pointer' : 'default';
          }
        },
        onClick: (_event, elements) => {
          const idx = elements[0]?.index ?? -1;
          const target = idx >= 0 ? list[idx] : null;
          if (target && onSelectSource) {
            onSelectSource(target.slug);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: { enabled: false }
        }
      }
    };
  });

  function handlePillHover(slug: SourceSlug | null) {
    hoveredSlug = slug;
    if (!chartRef) return;
    if (!slug) {
      chartRef.setActiveElements([]);
      chartRef.update('none');
      return;
    }
    const idx = nonZeroSegments.findIndex((s) => s.slug === slug);
    chartRef.setActiveElements(idx >= 0 ? [{ datasetIndex: 0, index: idx }] : []);
    chartRef.update('none');
  }
</script>

<div class="sources-mini flex items-center gap-2.5">
  <!-- Left: Interactive Mini Chart.js Doughnut (58x58) -->
  <div class="sources-mini__ring relative h-[58px] w-[58px] shrink-0">
    {#if focusedSegment && hoveredSlug}
      <div
        role="tooltip"
        class="pointer-events-none absolute -top-7 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-border-strong bg-surface/95 px-2 py-0.5 font-mono tabular-nums text-[10px] font-medium text-primary shadow-lg backdrop-blur-sm"
      >
        <span class="font-sans text-secondary">{focusedSegment.name}</span>
        <span class="mx-1 text-text-muted">·</span>
        <span>{focusedSegment.count}</span>
        <span class="ml-0.5 text-text-muted">({focusedSegment.percent}%)</span>
      </div>
    {/if}

    {#if nonZeroSegments.length === 0}
      <div class="flex h-full w-full items-center justify-center rounded-full border-[6px] border-border-subtle/70">
        <span class="font-mono tabular-nums text-[11px] font-semibold text-text-muted">0</span>
      </div>
    {:else if ChartCanvasComp}
      <ChartCanvasComp
        config={chartConfig}
        ariaLabel={i18n.m.stats.sourcesChartAria}
        onChartReady={(chart) => (chartRef = chart)}
      />
      <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
        {#if focusedSegment}
          <span
            class="font-mono tabular-nums text-[11px] font-semibold leading-none"
            style="color: {SOURCE_HEX[focusedSegment.slug].solid}"
          >
            {focusedSegment.percent}%
          </span>
        {:else}
          <span class="font-mono tabular-nums text-[11px] font-semibold leading-none text-primary">
            {total}
          </span>
        {/if}
      </div>
    {:else}
      <div class="flex h-full w-full items-center justify-center rounded-full border-[6px] border-border-subtle/70">
        <span class="font-mono tabular-nums text-[11px] font-semibold text-secondary">{total}</span>
      </div>
    {/if}
  </div>

  <!-- Right: 2x2 Interactive Source Pills with Official WebP Logos -->
  <div class="sources-mini__grid grid min-w-0 flex-1 grid-cols-2 gap-1">
    {#each sourceRows as row (row.slug)}
      <button
        type="button"
        onclick={() => onSelectSource?.(row.slug)}
        onmouseenter={() => handlePillHover(row.slug)}
        onmouseleave={() => handlePillHover(null)}
        aria-pressed={row.active}
        aria-label={i18n.fmt(i18n.m.stats.sourceFilterAria, { name: row.name, count: row.count })}
        title={i18n.fmt(i18n.m.stats.sourceFilterTitle, { name: row.name, count: row.count })}
        style="--src-color: {row.colorVar}"
        class="stats-grid__source-pill stats-grid__source-pill--{row.slug} inline-flex min-w-0 items-center justify-between gap-1 rounded-md border px-1.5 py-0.5 text-[11px] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 {row.active
          ? 'stats-grid__source-pill--active font-medium'
          : row.hovered
            ? 'border-border-strong bg-surface-hover text-primary'
            : ''}"
      >
        <SourceLogo source={row.slug} size="xs" />
        <span class="stats-grid__source-value truncate font-mono tabular-nums text-[11px] font-semibold">
          {row.count}
        </span>
      </button>
    {/each}
  </div>
</div>
