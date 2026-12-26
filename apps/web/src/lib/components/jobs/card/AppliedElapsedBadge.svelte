<script lang="ts">
  import { computeAppliedElapsed, type AppliedSlaTier, type JobRecord } from '@jobfeed/shared';
  import { AlertTriangle, CheckCircle2, Clock, Flame } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { useLiveClock } from '$lib/stores/liveClock.svelte';
  import { formatShortTime } from '$lib/utils/format/formatDate';

  interface Props {
    job: Pick<JobRecord, 'status' | 'appliedAt' | 'firstResponseAt' | 'stageUpdatedAt'>;
    compact?: boolean;
  }

  let { job, compact = false }: Props = $props();

  const i18n = useI18n();
  const clock = useLiveClock();

  const elapsed = $derived(computeAppliedElapsed(job, clock.nowMs));

  const tierStyles: Record<AppliedSlaTier, string> = {
    fresh: 'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-400',
    normal: 'border-accent/35 bg-accent-soft text-accent',
    followup: 'border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-400',
    ghosting: 'border-rose-500/45 bg-rose-500/15 text-rose-700 dark:text-rose-400',
    responded: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
  };

  const tooltip = $derived.by(() => {
    if (!elapsed) return '';
    const appliedStr = formatShortTime(elapsed.appliedAtMs, i18n.locale);
    if (elapsed.tier === 'ghosting') {
      return i18n.fmt(i18n.m.card.appliedGhostingTip, { time: appliedStr, days: elapsed.days });
    }
    if (elapsed.tier === 'followup') {
      return i18n.fmt(i18n.m.card.appliedFollowupTip, { time: appliedStr, days: elapsed.days });
    }
    if (elapsed.tier === 'responded') {
      return elapsed.responseDays !== null
        ? i18n.fmt(i18n.m.card.appliedRespondedDaysTip, {
            time: appliedStr,
            days: elapsed.responseDays
          })
        : i18n.fmt(i18n.m.card.appliedRespondedTip, { time: appliedStr });
    }
    return i18n.fmt(i18n.m.card.appliedDefaultTip, { time: appliedStr });
  });
</script>

{#if elapsed}
  <span
    title={tooltip}
    class="applied-elapsed-badge applied-elapsed-badge--{elapsed.tier} {tierStyles[elapsed.tier]} inline-flex items-center gap-1 rounded-md border font-mono tabular-nums font-medium {compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-1.5 py-0.5 text-[10.5px]'}"
  >
    {#if elapsed.tier === 'ghosting'}
      <Flame class="h-2.5 w-2.5 shrink-0" />
    {:else if elapsed.tier === 'followup'}
      <AlertTriangle class="h-2.5 w-2.5 shrink-0" />
    {:else if elapsed.tier === 'responded'}
      <CheckCircle2 class="h-2.5 w-2.5 shrink-0" />
    {:else}
      <Clock class="h-2.5 w-2.5 shrink-0" />
    {/if}
    <span>{elapsed.label}</span>
  </span>
{/if}
