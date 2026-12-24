<script lang="ts">
  interface Props {
    values: number[];
    width?: number;
    height?: number;
    color?: string;
    label?: string;
  }

  let {
    values,
    width = 76,
    height = 28,
    color = 'var(--accent-primary)',
    label = 'Динаміка за 7 днів'
  }: Props = $props();

  const gradientId = $props.id();

  const geometry = $derived.by(() => {
    const series = values.length >= 2 ? values : [0, ...(values.length ? values : [0])];
    const maxVal = Math.max(...series, 0);
    const padX = 3;
    const padY = 4;
    const innerW = Math.max(1, width - padX * 2);
    const innerH = Math.max(1, height - padY * 2);

    const points = series.map((value, idx) => {
      const x = padX + (idx / Math.max(1, series.length - 1)) * innerW;
      const normalized = maxVal > 0 ? value / maxVal : 0;
      const y = height - padY - normalized * innerH;
      return {
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
        value
      };
    });

    const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
    const first = points[0]!;
    const last = points[points.length - 1]!;
    const baselineY = Number((height - padY).toFixed(1));
    const areaPath = `M ${first.x},${baselineY} L ${points.map((p) => `${p.x},${p.y}`).join(' L ')} L ${last.x},${baselineY} Z`;

    return {
      points,
      polyline,
      areaPath,
      last,
      hasData: maxVal > 0,
      tooltip: `${label}: ${series.join(' · ')}`
    };
  });
</script>

<div class="stats-sparkline flex shrink-0 items-center" title={geometry.tooltip}>
  <svg
    class="stats-sparkline__svg overflow-visible"
    {width}
    {height}
    viewBox="0 0 {width} {height}"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color={color} stop-opacity="0.32" />
        <stop offset="100%" stop-color={color} stop-opacity="0" />
      </linearGradient>
    </defs>

    {#if geometry.hasData}
      <path d={geometry.areaPath} fill={`url(#${gradientId})`} class="stats-sparkline__area" />
    {/if}

    <polyline
      points={geometry.polyline}
      fill="none"
      stroke={color}
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-opacity={geometry.hasData ? '0.9' : '0.3'}
      class="stats-sparkline__line"
    />

    <circle
      cx={geometry.last.x}
      cy={geometry.last.y}
      r="2.4"
      fill={color}
      class="stats-sparkline__dot"
    />
  </svg>
</div>
