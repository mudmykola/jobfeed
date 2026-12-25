<script lang="ts">
  import type { SkipReasonStat } from '@jobfeed/shared';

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

  const RADIUS = 36;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  const segments = $derived.by(() => {
    if (activeTotal <= 0) return [];
    let offset = 0;
    return activeReasons.map((item) => {
      const length = (item.count / activeTotal) * CIRCUMFERENCE;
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
        onclick={() => (modeOverride = 'pre')}
        class="{mode === 'pre' ? 'bg-surface-hover text-primary font-semibold' : 'text-text-muted hover:text-primary'} rounded px-1.5 py-0.5 transition-colors cursor-pointer"
      >
        До ({totalPreApply})
      </button>
      <button
        type="button"
        aria-pressed={mode === 'post'}
        onclick={() => (modeOverride = 'post')}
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
    <div class="flex flex-1 items-center gap-3.5">
      <svg
        viewBox="0 0 96 96"
        class="h-24 w-24 shrink-0"
        role="img"
        aria-label="Розподіл причин скіпу та відмов"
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
          {activeTotal}
        </text>
        <text
          x="48"
          y="58"
          text-anchor="middle"
          fill="var(--text-muted)"
          font-size="8.5"
        >
          {mode === 'post' ? 'відгуків' : 'скіпів'}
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
