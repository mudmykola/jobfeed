<script lang="ts">
  import type { CalendarDayStat } from '@jobfeed/shared';
  import { CalendarDays, RotateCcw, X } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';

  interface Props {
    calendarByDay?: Record<string, CalendarDayStat>;
    selectedDay: string | null;
    onSelectDay: (day: string | null) => void;
  }

  let { calendarByDay = {}, selectedDay, onSelectDay }: Props = $props();

  const i18n = useI18n();

  const WEEKDAYS_UK = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'] as const;
  const WEEKDAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;
  const MONTHS_SHORT_UK = [
    'січ',
    'лют',
    'бер',
    'кві',
    'тра',
    'чер',
    'лип',
    'сер',
    'вер',
    'жов',
    'лис',
    'гру'
  ] as const;
  const MONTHS_SHORT_EN = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec'
  ] as const;

  let containerEl = $state<HTMLDivElement | null>(null);
  let open = $state(false);
  let hoveredKey = $state<string | null>(null);

  function toUtcDayKey(d: Date): string {
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function formatShortDay(dayKey: string): string {
    const parts = dayKey.split('-').map(Number);
    const m = (parts[1] ?? 1) - 1;
    const d = parts[2] ?? 1;
    const months = i18n.locale === 'uk' ? MONTHS_SHORT_UK : MONTHS_SHORT_EN;
    return i18n.locale === 'uk' ? `${d} ${months[m] ?? ''}` : `${months[m] ?? ''} ${d}`;
  }

  const weekdays = $derived(i18n.locale === 'uk' ? WEEKDAYS_UK : WEEKDAYS_EN);

  const calendarGrid = $derived.by(() => {
    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const todayKey = toUtcDayKey(todayUtc);

    // Align grid end to Sunday of the current week so columns always match Mon..Sun
    const todayDowMon0 = (todayUtc.getUTCDay() + 6) % 7;
    const endSundayMs = todayUtc.getTime() + (6 - todayDowMon0) * 86_400_000;
    const startMondayMs = endSundayMs - 34 * 86_400_000; // 5 weeks = 35 cells

    const rawCells = Array.from({ length: 35 }, (_, idx) => {
      const cellMs = startMondayMs + idx * 86_400_000;
      const cellDate = new Date(cellMs);
      const key = toUtcDayKey(cellDate);
      const isFuture = cellMs > todayUtc.getTime();
      const isToday = key === todayKey;
      const stat = !isFuture ? (calendarByDay[key] ?? { jobs: 0, applied: 0 }) : { jobs: 0, applied: 0 };

      return {
        key,
        dayNum: cellDate.getUTCDate(),
        shortLabel: formatShortDay(key),
        isFuture,
        isToday,
        jobs: stat.jobs,
        applied: stat.applied
      };
    });

    const maxJobs = Math.max(1, ...rawCells.map((c) => c.jobs));
    const totalJobs35d = rawCells.reduce((sum, c) => sum + c.jobs, 0);
    const totalApplied35d = rawCells.reduce((sum, c) => sum + c.applied, 0);

    const cells = rawCells.map((c) => {
      let level: 0 | 1 | 2 | 3 = 0;
      if (!c.isFuture && c.jobs > 0) {
        const ratio = c.jobs / maxJobs;
        if (ratio > 0.66) level = 3;
        else if (ratio > 0.33) level = 2;
        else level = 1;
      }
      return { ...c, level };
    });

    return {
      cells,
      totalJobs35d,
      totalApplied35d
    };
  });

  const inspectedCell = $derived.by(() => {
    const targetKey = hoveredKey ?? selectedDay;
    if (!targetKey) return null;
    return calendarGrid.cells.find((c) => c.key === targetKey) ?? null;
  });

  const selectedDayShort = $derived(selectedDay ? formatShortDay(selectedDay) : null);

  function getCellToneClass(level: 0 | 1 | 2 | 3, isFuture: boolean): string {
    if (isFuture) {
      return 'border-transparent bg-transparent text-text-muted/30 pointer-events-none';
    }
    switch (level) {
      case 3:
        return 'border-accent/70 bg-accent/55 text-white font-semibold hover:bg-accent/70';
      case 2:
        return 'border-accent/45 bg-accent/30 text-primary font-medium hover:bg-accent/42';
      case 1:
        return 'border-accent/25 bg-accent/14 text-primary hover:bg-accent/24';
      default:
        return 'border-border-subtle/70 bg-canvas/70 text-text-muted hover:border-border-strong hover:text-secondary';
    }
  }

  function handleDayClick(key: string) {
    if (selectedDay === key) {
      onSelectDay(null);
    } else {
      onSelectDay(key);
    }
    open = false;
  }

  $effect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerEl && !containerEl.contains(event.target as Node)) {
        open = false;
      }
    };

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        open = false;
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeydown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeydown);
    };
  });
</script>

<div bind:this={containerEl} class="jobs-calendar relative">
  <button
    type="button"
    onclick={() => (open = !open)}
    aria-haspopup="dialog"
    aria-expanded={open}
    aria-label={i18n.m.feed.calendar.triggerAria}
    title={selectedDayShort
      ? i18n.fmt(i18n.m.feed.calendar.activeTitle, { date: selectedDayShort })
      : i18n.m.feed.calendar.triggerTitle}
    class="jobs-calendar__trigger inline-flex h-8 items-center justify-center gap-1.5 rounded-control border text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 {selectedDay
      ? 'border-accent/55 bg-accent/12 px-2 font-mono text-[11px] font-medium text-accent hover:bg-accent/20'
      : 'w-8 border-border-subtle bg-surface text-secondary hover:bg-surface-hover hover:text-primary'}"
  >
    <CalendarDays class="h-3.5 w-3.5 shrink-0" />
    {#if selectedDayShort}
      <span>{selectedDayShort}</span>
    {/if}
  </button>

  {#if open}
    <div
      role="dialog"
      tabindex="-1"
      aria-label={i18n.m.feed.calendar.popoverAria}
      class="sync-popover absolute right-0 top-[calc(100%+8px)] z-40 w-[292px] max-w-[calc(100vw-2rem)] rounded-card border border-border-strong bg-surface/96 p-3 shadow-2xl backdrop-blur-xl"
    >
      <div class="mb-2.5 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-xs font-semibold text-primary">{i18n.m.feed.calendar.title}</div>
          <div class="font-mono tabular-nums text-[10.5px] text-text-muted">
            {i18n.fmt(i18n.m.feed.calendar.windowSummary, {
              jobs: calendarGrid.totalJobs35d,
              applied: calendarGrid.totalApplied35d
            })}
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          {#if selectedDay}
            <button
              type="button"
              onclick={() => {
                onSelectDay(null);
                open = false;
              }}
              title={i18n.m.feed.calendar.clearDay}
              class="inline-flex h-6 items-center gap-1 rounded-md border border-border-subtle bg-canvas px-1.5 text-[10.5px] font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary cursor-pointer"
            >
              <RotateCcw class="h-2.5 w-2.5" />
              <span>{i18n.m.feed.calendar.allDays}</span>
            </button>
          {/if}
          <button
            type="button"
            onclick={() => (open = false)}
            aria-label={i18n.m.common.close}
            class="inline-flex h-6 w-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-primary cursor-pointer"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <!-- Weekday headers -->
      <div class="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-text-muted">
        {#each weekdays as wd}
          <span>{wd}</span>
        {/each}
      </div>

      <!-- 5-week heatmap grid -->
      <div
        class="grid grid-cols-7 gap-1"
        onmouseleave={() => (hoveredKey = null)}
        role="presentation"
      >
        {#each calendarGrid.cells as cell (cell.key)}
          <button
            type="button"
            disabled={cell.isFuture}
            onclick={() => handleDayClick(cell.key)}
            onmouseenter={() => (hoveredKey = cell.key)}
            aria-pressed={selectedDay === cell.key}
            title={cell.isFuture
              ? undefined
              : `${cell.shortLabel}: ${cell.jobs} ${i18n.plural(cell.jobs, i18n.m.common.plurals.jobsGen)}${cell.applied > 0 ? ` · ${i18n.fmt(i18n.m.feed.calendar.appliedCount, { count: cell.applied })}` : ''}`}
            class="relative flex h-8 flex-col items-center justify-center rounded-md border font-mono tabular-nums text-[11px] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70 {getCellToneClass(
              cell.level,
              cell.isFuture
            )} {selectedDay === cell.key
              ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface'
              : cell.isToday
                ? 'ring-1 ring-primary/45'
                : ''}"
          >
            <span class="leading-none">{cell.dayNum}</span>
            {#if cell.jobs > 0 && !cell.isFuture}
              <span class="mt-0.5 text-[8.5px] leading-none opacity-80">{cell.jobs}</span>
            {/if}
            {#if cell.applied > 0 && !cell.isFuture}
              <span
                class="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_4px_rgba(52,211,153,0.85)]"
                aria-hidden="true"
              ></span>
            {/if}
          </button>
        {/each}
      </div>

      <!-- Footer: Hover inspector or Heatmap legend -->
      <div class="mt-2.5 flex items-center justify-between gap-2 border-t border-border-subtle/80 pt-2 text-[10.5px]">
        {#if inspectedCell && !inspectedCell.isFuture}
          <span class="font-medium text-primary">{inspectedCell.shortLabel}</span>
          <span class="font-mono tabular-nums text-secondary">
            {inspectedCell.jobs} {i18n.plural(inspectedCell.jobs, i18n.m.common.plurals.jobsNom)}
            {#if inspectedCell.applied > 0}
              <span class="text-emerald-700 dark:text-emerald-400">
                · {i18n.fmt(i18n.m.feed.calendar.appliedCount, { count: inspectedCell.applied })}
              </span>
            {/if}
          </span>
        {:else}
          <div class="flex items-center gap-1 text-text-muted">
            <span>{i18n.m.feed.calendar.less}</span>
            <span class="h-2.5 w-2.5 rounded-[3px] border border-border-subtle bg-canvas/70"></span>
            <span class="h-2.5 w-2.5 rounded-[3px] border border-accent/25 bg-accent/14"></span>
            <span class="h-2.5 w-2.5 rounded-[3px] border border-accent/45 bg-accent/30"></span>
            <span class="h-2.5 w-2.5 rounded-[3px] border border-accent/70 bg-accent/55"></span>
            <span>{i18n.m.feed.calendar.more}</span>
          </div>
          <span class="inline-flex items-center gap-1 text-text-muted">
            <span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
            <span>{i18n.m.feed.calendar.appliedLegend}</span>
          </span>
        {/if}
      </div>
    </div>
  {/if}
</div>
