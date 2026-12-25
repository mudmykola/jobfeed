<script lang="ts">
  import type { SkipReasonStat } from '@jobfeed/shared';

  interface Props {
    reasons: SkipReasonStat[];
    totalSkipped: number;
  }

  let { reasons, totalSkipped }: Props = $props();

  const REASON_COLORS: Record<string, string> = {
    stack: '#f43f5e',
    salary: '#f59e0b',
    format: '#a855f7',
    company: '#38bdf8',
    unspecified: '#71717a'
  };

  const RADIUS = 36;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  const segments = $derived.by(() => {
    if (totalSkipped <= 0) return [];
    let offset = 0;
    return reasons.map((item) => {
      const length = (item.count / totalSkipped) * CIRCUMFERENCE;
      const seg = {
        ...item,
        color: REASON_COLORS[item.reason] ?? '#71717a',
        dashArray: `${Math.max(1.5, length - 1.5)} ${CIRCUMFERENCE}`,
        dashOffset: -offset
      };
      offset += length;
      return seg;
    });
  });
</script>

<div class="skip-donut flex h-full flex-col justify-between gap-2">
  <div class="flex items-center justify-between">
    <h3 class="text-xs font-semibold text-primary">Причини скіпу</h3>
    <span class="font-mono tabular-nums text-[11px] text-text-muted">{totalSkipped} шт.</span>
  </div>

  {#if totalSkipped === 0}
    <div class="flex flex-1 flex-col items-center justify-center rounded-control border border-dashed border-border-subtle/70 p-3 text-center">
      <p class="text-xs text-secondary">Скіпів ще немає</p>
      <p class="mt-0.5 text-[11px] text-text-muted">
        Натисніть «Скіп» у стрічці та оберіть причину в тості
      </p>
    </div>
  {:else}
    <div class="flex flex-1 items-center gap-3.5">
      <svg
        viewBox="0 0 96 96"
        class="h-24 w-24 shrink-0"
        role="img"
        aria-label="Розподіл причин скіпу вакансій"
      >
        <circle
          cx="48"
          cy="48"
          r={RADIUS}
          fill="none"
          stroke="var(--border-subtle)"
          stroke-width="11"
        />
        {#each segments as seg (seg.reason)}
          <circle
            cx="48"
            cy="48"
            r={RADIUS}
            fill="none"
            stroke={seg.color}
            stroke-width="11"
            stroke-dasharray={seg.dashArray}
            stroke-dashoffset={seg.dashOffset}
            transform="rotate(-90 48 48)"
          >
            <title>{seg.label}: {seg.count} ({seg.share}%)</title>
          </circle>
        {/each}
        <text
          x="48"
          y="46"
          text-anchor="middle"
          fill="var(--text-primary)"
          font-size="16"
          font-weight="600"
          font-family="var(--font-mono)"
        >
          {totalSkipped}
        </text>
        <text
          x="48"
          y="58"
          text-anchor="middle"
          fill="var(--text-muted)"
          font-size="8.5"
        >
          скіпів
        </text>
      </svg>

      <ul class="min-w-0 flex-1 space-y-1.5 text-[11px]">
        {#each segments as seg (seg.reason)}
          <li class="flex items-center justify-between gap-2">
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
