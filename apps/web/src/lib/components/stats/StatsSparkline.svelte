<script lang="ts">
  import type { Locale } from '$lib/i18n';

  export interface SparklineHoverDay {
    dayLabel: string;
    count: number;
    isToday: boolean;
  }

  interface Props {
    values: number[];
    width?: number;
    height?: number;
    color?: string;
    locale?: Locale;
    todayLabel?: string;
    label?: string;
    onHoverChange?: (day: SparklineHoverDay | null) => void;
  }

  let {
    values,
    width = 76,
    height = 28,
    color = 'var(--accent)',
    locale = 'uk',
    todayLabel = 'Сьогодні',
    label = '7d',
    onHoverChange
  }: Props = $props();

  const WEEKDAYS_UK = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] as const;
  const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

  let hoveredIndex = $state<number | null>(null);

  const bars = $derived.by(() => {
    const series = values.length > 0 ? values : [0, 0, 0, 0, 0, 0, 0];
    const count = series.length;
    const maxVal = Math.max(...series, 1);
    const gap = 3;
    const padY = 2;
    const innerH = Math.max(4, height - padY * 2);
    const slotW = width / count;
    const barW = Math.max(4, slotW - gap);
    const today = new Date();
    const weekdays = locale === 'uk' ? WEEKDAYS_UK : WEEKDAYS_EN;

    return series.map((val, idx) => {
      const daysAgo = count - 1 - idx;
      const isToday = daysAgo === 0;
      const dayDate = new Date(today.getTime() - daysAgo * 86_400_000);
      const dayLabel = isToday ? todayLabel : weekdays[dayDate.getDay()]!;
      const barH = val > 0 ? Math.max(4, (val / maxVal) * innerH) : 3;
      const x = idx * slotW + (slotW - barW) / 2;
      const y = height - padY - barH;

      return {
        idx,
        val,
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
        barW: Number(barW.toFixed(1)),
        barH: Number(barH.toFixed(1)),
        slotX: Number((idx * slotW).toFixed(1)),
        slotW: Number(slotW.toFixed(1)),
        dayLabel,
        isToday
      };
    });
  });

  const summaryTooltip = $derived(
    `${label}: ${bars.map((b) => `${b.dayLabel} ${b.val}`).join(' · ')}`
  );

  function handleEnter(idx: number) {
    hoveredIndex = idx;
    const bar = bars[idx];
    if (bar) {
      onHoverChange?.({
        dayLabel: bar.dayLabel,
        count: bar.val,
        isToday: bar.isToday
      });
    }
  }

  function handleLeave() {
    hoveredIndex = null;
    onHoverChange?.(null);
  }
</script>

<div
  class="stats-sparkline flex shrink-0 items-center"
  title={summaryTooltip}
  onmouseleave={handleLeave}
  role="presentation"
>
  <svg
    class="stats-sparkline__svg overflow-visible"
    {width}
    {height}
    viewBox="0 0 {width} {height}"
    aria-hidden="true"
  >
    {#each bars as bar (bar.idx)}
      <rect
        x={bar.x}
        y={bar.y}
        width={bar.barW}
        height={bar.barH}
        rx="2"
        fill={color}
        fill-opacity={hoveredIndex === bar.idx
          ? 1
          : hoveredIndex !== null
            ? 0.25
            : bar.val === 0
              ? 0.16
              : bar.isToday
                ? 0.95
                : 0.45}
        class="transition-[fill-opacity] duration-150"
      />
      <rect
        x={bar.slotX}
        y="0"
        width={bar.slotW}
        height={height}
        fill="transparent"
        role="presentation"
        class="cursor-crosshair"
        onmouseenter={() => handleEnter(bar.idx)}
      />
    {/each}
  </svg>
</div>
