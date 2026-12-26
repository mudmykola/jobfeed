<script lang="ts">
  import type { SourceUptimePoint } from '@jobfeed/db';
  import { useI18n } from '$lib/i18n';
  import { formatShortTime } from '$lib/utils/format/formatDate';

  interface Props {
    points: SourceUptimePoint[];
    slots?: number;
  }

  let { points, slots = 12 }: Props = $props();
  const i18n = useI18n();

  const paddedSlots = $derived.by(() => {
    const recent = points.slice(-slots);
    const padCount = Math.max(0, slots - recent.length);
    return [
      ...Array.from({ length: padCount }, (_, idx) => ({
        key: `empty-${idx}`,
        point: null as SourceUptimePoint | null
      })),
      ...recent.map((point) => ({
        key: `run-${point.id}`,
        point
      }))
    ];
  });

  const uptimePercent = $derived.by(() => {
    if (points.length === 0) return null;
    const okCount = points.filter((p) => p.status === 'success').length;
    return Math.round((okCount / points.length) * 100);
  });

  function getBarColor(point: SourceUptimePoint | null): string {
    if (!point) return 'bg-muted/60';
    if (point.status === 'success') return 'bg-emerald-400/90 hover:bg-emerald-300';
    if (point.status === 'partial') return 'bg-amber-400/90 hover:bg-amber-300';
    return 'bg-red-400/90 hover:bg-red-300';
  }

  function getTooltip(point: SourceUptimePoint | null): string {
    if (!point) return i18n.m.sources.uptimeNoData;
    const time = formatShortTime(point.createdAt, i18n.locale);
    const dur =
      point.durationMs >= 1000
        ? `${(point.durationMs / 1000).toFixed(1)}s`
        : `${point.durationMs}ms`;
    if (point.status === 'error') {
      return `${time} · error · ${dur}${point.errorMessage ? ` · ${point.errorMessage}` : ''}`;
    }
    return `${time} · ${point.status === 'success' ? 'ok' : point.status} · ${i18n.m.sources.uptimeFoundWord} ${point.jobsFound}, +${point.jobsCreated} · ${dur}`;
  }
</script>

<div class="source-uptime flex items-center gap-2.5">
  <span class="source-uptime__label shrink-0 text-[10px] font-medium text-text-muted">
    {i18n.m.sources.uptimeLabel}
  </span>

  <div
    class="source-uptime__bars flex flex-1 items-center gap-1"
    role="img"
    aria-label={uptimePercent !== null
      ? i18n.fmt(i18n.m.sources.uptimeAria, { count: points.length, pct: uptimePercent })
      : i18n.m.sources.uptimeEmptyAria}
  >
    {#each paddedSlots as slot (slot.key)}
      <span
        class="source-uptime__bar h-3.5 flex-1 rounded-[2px] transition-colors {getBarColor(slot.point)}"
        title={getTooltip(slot.point)}
      ></span>
    {/each}
  </div>

  <span
    class="source-uptime__pct w-9 shrink-0 text-right font-mono tabular-nums text-[10px] font-medium {uptimePercent === null
      ? 'text-text-muted'
      : uptimePercent >= 85
        ? 'text-emerald-700 dark:text-emerald-400'
        : uptimePercent >= 50
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-red-700 dark:text-red-400'}"
  >
    {uptimePercent !== null ? `${uptimePercent}%` : '—'}
  </span>
</div>
