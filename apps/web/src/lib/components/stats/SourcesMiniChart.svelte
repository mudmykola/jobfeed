<script lang="ts">
  import { SOURCE_CONFIGS, type SourceSlug } from '@jobfeed/shared';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import { useI18n } from '$lib/i18n';
  import {
    DONUT_RADIUS,
    SOURCE_DONUT_HEX,
    computeMiniDonutSegments
  } from './sourcesMiniDonut';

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
  let hoveredSlug = $state<SourceSlug | null>(null);

  const segments = $derived(computeMiniDonutSegments(sources, bySource, total));

  const renderedSegments = $derived.by(() => {
    const hasFilter = selectedSources.length > 0;
    return segments.map((seg) => ({
      ...seg,
      dimmed:
        (hasFilter && !selectedSources.includes(seg.slug)) ||
        (hoveredSlug !== null && hoveredSlug !== seg.slug),
      active: hoveredSlug === seg.slug || selectedSources.includes(seg.slug)
    }));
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
      const match = segments.find((s) => s.slug === hoveredSlug);
      if (match) return match;
    }
    if (selectedSources.length === 1) {
      const match = segments.find((s) => s.slug === selectedSources[0]);
      if (match) return match;
    }
    return null;
  });
</script>

<div class="sources-mini flex items-center gap-2.5">
  <!-- Left: Zero-dep SSR Interactive SVG Doughnut (58x58, eliminates ~185KB Chart.js from /) -->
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

    {#if segments.length === 0}
      <div class="flex h-full w-full items-center justify-center rounded-full border-[6px] border-border-subtle/70">
        <span class="font-mono tabular-nums text-[11px] font-semibold text-text-muted">0</span>
      </div>
    {:else}
      <svg
        viewBox="0 0 64 64"
        width="58"
        height="58"
        role="img"
        aria-label={i18n.m.stats.sourcesChartAria}
        class="h-full w-full overflow-visible"
      >
        <circle
          cx="32"
          cy="32"
          r={DONUT_RADIUS}
          fill="none"
          stroke="var(--border-subtle)"
          stroke-opacity="0.35"
          stroke-width="7.5"
        />

        <g transform="rotate(-90 32 32)">
          {#each renderedSegments as seg (seg.slug)}
            <circle
              cx="32"
              cy="32"
              r={DONUT_RADIUS}
              fill="none"
              stroke={seg.color}
              stroke-width={seg.active ? 9 : 7.5}
              stroke-opacity={seg.dimmed ? 0.24 : 1}
              stroke-dasharray={`${seg.dashLength} ${seg.dashGap}`}
              stroke-dashoffset={seg.dashOffset}
              role="presentation"
              class="transition-[stroke-opacity,stroke-width] duration-150 {onSelectSource ? 'cursor-pointer' : ''}"
              onmouseenter={() => (hoveredSlug = seg.slug)}
              onmouseleave={() => (hoveredSlug = null)}
              onclick={() => onSelectSource?.(seg.slug)}
            />
          {/each}
        </g>
      </svg>

      <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
        {#if focusedSegment}
          <span
            class="font-mono tabular-nums text-[11px] font-semibold leading-none"
            style="color: {SOURCE_DONUT_HEX[focusedSegment.slug]}"
          >
            {focusedSegment.percent}%
          </span>
        {:else}
          <span class="font-mono tabular-nums text-[11px] font-semibold leading-none text-primary">
            {total}
          </span>
        {/if}
      </div>
    {/if}
  </div>

  <!-- Right: 2x2 Interactive Source Pills with Official WebP Logos -->
  <div class="sources-mini__grid grid min-w-0 flex-1 grid-cols-2 gap-1">
    {#each sourceRows as row (row.slug)}
      <button
        type="button"
        onclick={() => onSelectSource?.(row.slug)}
        onmouseenter={() => (hoveredSlug = row.slug)}
        onmouseleave={() => (hoveredSlug = null)}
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
