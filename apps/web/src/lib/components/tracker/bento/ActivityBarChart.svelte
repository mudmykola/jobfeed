<script lang="ts">
  import type { DailyActivityPoint } from '@jobfeed/shared';

  interface Props {
    points: DailyActivityPoint[];
  }

  let { points }: Props = $props();

  const maxVal = $derived(Math.max(1, ...points.map((p) => p.total)));
  const totalActions = $derived(points.reduce((acc, p) => acc + p.total, 0));

  const bars = $derived.by(() => {
    const count = Math.max(1, points.length);
    const width = 420;
    const height = 132;
    const padBottom = 22;
    const padTop = 8;
    const usableH = height - padBottom - padTop;
    const slotW = width / count;
    const barW = Math.min(24, Math.max(8, slotW * 0.56));

    return points.map((p, idx) => {
      const x = idx * slotW + (slotW - barW) / 2;
      const appliedH = (p.applied / maxVal) * usableH;
      const savedH = (p.saved / maxVal) * usableH;
      const skippedH = (p.skipped / maxVal) * usableH;
      const baseY = height - padBottom;

      const appliedY = baseY - appliedH;
      const savedY = appliedY - savedH;
      const skippedY = savedY - skippedH;
      const showLabel = count <= 7 || idx % 2 === 0 || idx === count - 1;

      return {
        point: p,
        x,
        barW,
        centerX: x + barW / 2,
        baseY,
        appliedY,
        appliedH,
        savedY,
        savedH,
        skippedY,
        skippedH,
        showLabel
      };
    });
  });
</script>

<div class="activity-chart flex h-full flex-col justify-between gap-2">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div>
      <h3 class="text-xs font-semibold text-primary">Активність по днях</h3>
      <p class="text-[11px] text-text-muted">
        Усього дій за вікно: <span class="font-mono tabular-nums text-secondary">{totalActions}</span>
      </p>
    </div>

    <div class="flex items-center gap-3 text-[10.5px] text-text-muted">
      <span class="inline-flex items-center gap-1">
        <span class="h-2 w-2 rounded-xs bg-accent"></span>
        Подано
      </span>
      <span class="inline-flex items-center gap-1">
        <span class="h-2 w-2 rounded-xs bg-sky-400"></span>
        Збережено
      </span>
      <span class="inline-flex items-center gap-1">
        <span class="h-2 w-2 rounded-xs bg-rose-400/75"></span>
        Скіпи
      </span>
    </div>
  </div>

  <div class="min-h-0 flex-1">
    <svg
      viewBox="0 0 420 132"
      class="h-full max-h-[168px] w-full"
      role="img"
      aria-label="Графік щоденної активності по вакансіях"
    >
      <line x1="0" y1="110" x2="420" y2="110" stroke="var(--border-subtle)" stroke-width="1" />
      <line
        x1="0"
        y1="59"
        x2="420"
        y2="59"
        stroke="var(--border-subtle)"
        stroke-dasharray="3 3"
        stroke-width="0.75"
        opacity="0.6"
      />

      {#each bars as bar (bar.point.dateKey)}
        <g>
          <title>
            {bar.point.label}: {bar.point.applied} подано · {bar.point.saved} збережено · {bar.point.skipped} скіпів
          </title>

          {#if bar.point.total === 0}
            <rect
              x={bar.x}
              y={bar.baseY - 2}
              width={bar.barW}
              height="2"
              rx="1"
              fill="var(--border-subtle)"
              opacity="0.65"
            />
          {:else}
            {#if bar.appliedH > 0}
              <rect
                x={bar.x}
                y={bar.appliedY}
                width={bar.barW}
                height={Math.max(2, bar.appliedH)}
                rx="2"
                fill="var(--accent)"
              />
            {/if}
            {#if bar.savedH > 0}
              <rect
                x={bar.x}
                y={bar.savedY}
                width={bar.barW}
                height={Math.max(2, bar.savedH)}
                rx="2"
                fill="#38bdf8"
              />
            {/if}
            {#if bar.skippedH > 0}
              <rect
                x={bar.x}
                y={bar.skippedY}
                width={bar.barW}
                height={Math.max(2, bar.skippedH)}
                rx="2"
                fill="#fb7185"
                opacity="0.78"
              />
            {/if}
          {/if}

          {#if bar.showLabel}
            <text
              x={bar.centerX}
              y="126"
              text-anchor="middle"
              fill="var(--text-muted)"
              font-size="9"
              font-family="var(--font-mono)"
            >
              {bar.point.label}
            </text>
          {/if}
        </g>
      {/each}
    </svg>
  </div>
</div>
