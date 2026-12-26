<script lang="ts">
  import {
    computeSavedAging,
    type JobRecord,
    type SavedAgingTier,
    type SaveIntent
  } from '@jobfeed/shared';
  import { AlertTriangle, Bookmark, Clock, FileText, Flame, Moon, Search } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { useLiveClock } from '$lib/stores/liveClock.svelte';
  import { formatShortTime } from '$lib/utils/format/formatDate';

  interface Props {
    job: Pick<JobRecord, 'status' | 'savedAt' | 'saveIntent' | 'stageUpdatedAt' | 'createdAt'>;
    compact?: boolean;
  }

  let { job, compact = false }: Props = $props();

  const i18n = useI18n();
  const clock = useLiveClock();
  const aging = $derived(computeSavedAging(job, clock.nowMs));

  const intentStyles: Record<SaveIntent, string> = {
    top: 'border-amber-500/45 bg-amber-500/15 text-amber-700 dark:text-amber-300',
    tailor_cv: 'border-violet-500/40 bg-violet-500/14 text-violet-700 dark:text-violet-300',
    research: 'border-sky-500/40 bg-sky-500/14 text-sky-700 dark:text-sky-300',
    later: 'border-border-strong bg-surface-hover/80 text-secondary'
  };

  const agingStyles: Record<SavedAgingTier, string> = {
    fresh: 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    aging: 'border-amber-500/45 bg-amber-500/14 text-amber-700 dark:text-amber-300',
    expiring: 'border-rose-500/45 bg-rose-500/15 text-rose-700 dark:text-rose-300'
  };

  const agingTooltip = $derived.by(() => {
    if (!aging) return '';
    const savedStr = formatShortTime(aging.savedAtMs, i18n.locale);
    if (aging.tier === 'expiring') {
      return i18n.fmt(i18n.m.card.savedExpiringTip, { time: savedStr, days: aging.days });
    }
    if (aging.tier === 'aging') {
      return i18n.fmt(i18n.m.card.savedAgingTip, { time: savedStr, days: aging.days });
    }
    return i18n.fmt(i18n.m.card.savedFreshTip, { time: savedStr });
  });

  const agingBadgeLabel = $derived.by(() => {
    if (!aging) return '';
    if (aging.tier === 'expiring') {
      return i18n.fmt(i18n.m.card.savedExpiringBadge, { days: aging.days });
    }
    if (aging.tier === 'aging') {
      return i18n.fmt(i18n.m.card.savedAgingBadge, { days: aging.days });
    }
    if (job.saveIntent) {
      return aging.days === 0
        ? i18n.m.card.savedShortToday
        : i18n.fmt(i18n.m.card.savedShortDays, { days: aging.days });
    }
    return aging.days === 0
      ? i18n.m.card.savedFreshToday
      : i18n.fmt(i18n.m.card.savedFreshDays, { days: aging.days });
  });
</script>

{#if job.status === 'saved'}
  {#if job.saveIntent}
    <span
      title={i18n.fmt(i18n.m.card.savedIntentTip, { label: i18n.m.shortlist.intents[job.saveIntent] })}
      class="saved-intent-badge saved-intent-badge--{job.saveIntent} {intentStyles[job.saveIntent]} inline-flex items-center gap-1 rounded-md border font-medium {compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-1.5 py-0.5 text-[10.5px]'}"
    >
      {#if job.saveIntent === 'top'}
        <Flame class="h-2.5 w-2.5 shrink-0" />
      {:else if job.saveIntent === 'tailor_cv'}
        <FileText class="h-2.5 w-2.5 shrink-0" />
      {:else if job.saveIntent === 'research'}
        <Search class="h-2.5 w-2.5 shrink-0" />
      {:else}
        <Moon class="h-2.5 w-2.5 shrink-0" />
      {/if}
      <span>{i18n.m.card.savedIntentShort[job.saveIntent]}</span>
    </span>
  {/if}

  {#if aging}
    <span
      title={agingTooltip}
      class="saved-aging-badge saved-aging-badge--{aging.tier} {agingStyles[aging.tier]} inline-flex items-center gap-1 rounded-md border font-mono tabular-nums font-medium {compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-1.5 py-0.5 text-[10.5px]'}"
    >
      {#if aging.tier === 'expiring'}
        <Flame class="h-2.5 w-2.5 shrink-0" />
      {:else if aging.tier === 'aging'}
        <AlertTriangle class="h-2.5 w-2.5 shrink-0" />
      {:else if !job.saveIntent}
        <Bookmark class="h-2.5 w-2.5 shrink-0" />
      {:else}
        <Clock class="h-2.5 w-2.5 shrink-0" />
      {/if}
      <span>{agingBadgeLabel}</span>
    </span>
  {/if}
{/if}
