<script lang="ts">
  import {
    computeAppliedElapsed,
    computeSavedAging,
    TRACKER_STATUSES,
    type JobRecord,
    type JobStatus,
    type TrackerStatus
  } from '@jobfeed/shared';
  import {
    ArrowRight,
    Ban,
    Building2,
    CalendarClock,
    Clock,
    ExternalLink,
    GripVertical,
    MessageSquare,
    Send,
    StickyNote
  } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { useLiveClock } from '$lib/stores/liveClock.svelte';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';
  import { formatSalary } from '$lib/utils/format/formatSalary';
  import { shouldOpenCardFromClick } from '$lib/utils/dom/shouldOpenCard';
  import AppliedElapsedBadge from '$lib/components/jobs/card/AppliedElapsedBadge.svelte';
  import SavedIntentBadge from '$lib/components/jobs/card/SavedIntentBadge.svelte';
  import Badge from '$lib/components/ui/badge/Badge.svelte';
  import SourceBadge from '$lib/components/ui/badge/SourceBadge.svelte';

  interface Props {
    job: JobRecord;
    busy?: boolean;
    isStale?: boolean;
    onSelect: (job: JobRecord) => void;
    onMove: (jobId: number, status: JobStatus) => void;
    onQuickGhostClose?: (job: JobRecord) => void;
    onDragStart: (jobId: number) => void;
  }

  let {
    job,
    busy = false,
    isStale = false,
    onSelect,
    onMove,
    onQuickGhostClose,
    onDragStart
  }: Props = $props();

  const i18n = useI18n();
  const clock = useLiveClock();
  const salaryLabel = $derived(formatSalary(job.salaryMin, job.salaryMax, job.currency));
  const elapsedInfo = $derived(computeAppliedElapsed(job, clock.nowMs));
  const savedAging = $derived(computeSavedAging(job, clock.nowMs));
  const quickCloseTitle = $derived(
    elapsedInfo?.isGhostCandidate
      ? i18n.m.tracker.board.ghostCloseTitle
      : i18n.m.tracker.board.followupCloseTitle
  );

  const followUpBadge = $derived.by(() => {
    if (!job.followUpAt) return null;
    const dueMs =
      job.followUpAt instanceof Date
        ? job.followUpAt.getTime()
        : new Date(job.followUpAt).getTime();
    if (!Number.isFinite(dueMs)) return null;
    const nowDay = new Date(clock.nowMs);
    const todayStart = Date.UTC(nowDay.getUTCFullYear(), nowDay.getUTCMonth(), nowDay.getUTCDate());
    const dueDay = new Date(dueMs);
    const dueStart = Date.UTC(dueDay.getUTCFullYear(), dueDay.getUTCMonth(), dueDay.getUTCDate());
    const shortDate = `${String(dueDay.getUTCDate()).padStart(2, '0')}.${String(dueDay.getUTCMonth() + 1).padStart(2, '0')}`;
    if (dueStart < todayStart) {
      return {
        label: i18n.fmt(i18n.m.tracker.board.followUpOverdue, { date: shortDate }),
        cls: 'border-rose-500/40 bg-rose-500/12 text-rose-700 dark:text-rose-300'
      };
    }
    if (dueStart === todayStart) {
      return {
        label: i18n.m.tracker.board.followUpToday,
        cls: 'border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300'
      };
    }
    return {
      label: i18n.fmt(i18n.m.tracker.board.followUpUpcoming, { date: shortDate }),
      cls: 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300'
    };
  });

  const contactHref = $derived.by(() => {
    const raw = job.contact?.trim();
    if (!raw) return null;
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('@')) return `https://t.me/${raw.slice(1)}`;
    if (raw.includes('@') && !raw.includes(' ')) return `mailto:${raw}`;
    return null;
  });

  function handleMoveSelect(event: Event) {
    const next = (event.currentTarget as HTMLSelectElement).value as TrackerStatus | 'new';
    onMove(job.id, next);
  }

  function handleCardClick(event: MouseEvent) {
    if (shouldOpenCardFromClick(event)) {
      onSelect(job);
    }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<article
  draggable="true"
  ondragstart={() => onDragStart(job.id)}
  onclick={handleCardClick}
  class="tracker-card {elapsedInfo?.isGhostCandidate || savedAging?.isExpiring ? 'tracker-card--ghost border-rose-500/50' : isStale || savedAging?.isAging ? 'tracker-card--stale border-amber-500/50' : job.status === 'saved' && job.saveIntent === 'top' ? 'border-amber-500/40' : 'border-border-subtle'} rounded-card border bg-surface p-3 space-y-2.5 transition-colors hover:border-border-strong hover:bg-surface-hover cursor-pointer active:cursor-grabbing"
>
  <div class="tracker-card__top flex items-start justify-between gap-2">
    <div class="tracker-card__badges flex flex-wrap items-center gap-1.5">
      <SourceBadge source={job.source} compact />
      {#if job.relevance}
        <Badge
          tone={job.relevance.tier === 'high' ? 'success' : job.relevance.tier === 'medium' ? 'accent' : 'neutral'}
          mono
        >
          {job.relevance.score}%
        </Badge>
      {/if}
      <AppliedElapsedBadge {job} compact />
      <SavedIntentBadge {job} compact />
      {#if job.interviewStage && (job.status === 'interview' || job.status === 'applied')}
        <Badge tone="accent">{i18n.m.details.interviewStages[job.interviewStage]}</Badge>
      {/if}
      {#if followUpBadge}
        <span class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] {followUpBadge.cls}">
          <CalendarClock class="h-2.5 w-2.5 shrink-0" />
          {followUpBadge.label}
        </span>
      {/if}
    </div>
    <GripVertical class="tracker-card__drag-handle h-3.5 w-3.5 shrink-0 text-text-muted" />
  </div>

  <button
    type="button"
    onclick={() => onSelect(job)}
    class="tracker-card__title block text-left text-xs font-semibold leading-snug text-primary hover:text-accent cursor-pointer"
  >
    {job.title}
  </button>

  <div class="tracker-card__meta flex flex-wrap items-center justify-between gap-1 text-[11px] text-secondary">
    <span class="inline-flex items-center gap-1 truncate">
      <Building2 class="h-3 w-3 shrink-0 text-text-muted" />
      <span class="truncate">{job.company}</span>
    </span>
    {#if salaryLabel}
      <Badge tone="salary" mono>{salaryLabel}</Badge>
    {/if}
  </div>

  {#if job.contact}
    <div class="tracker-card__contact flex items-center gap-1.5 text-[11px]" data-clarity-mask="true">
      <MessageSquare class="h-3 w-3 shrink-0 text-accent" />
      {#if contactHref}
        <a
          href={contactHref}
          target="_blank"
          rel="noreferrer"
          class="truncate font-mono text-accent hover:underline"
        >
          {job.contact}
        </a>
      {:else}
        <span class="truncate font-mono text-secondary">{job.contact}</span>
      {/if}
    </div>
  {/if}

  {#if job.notes}
    <p class="tracker-card__note flex items-start gap-1.5 rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-800 dark:text-amber-200/90 line-clamp-2" data-clarity-mask="true">
      <StickyNote class="mt-0.5 h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
      <span>{job.notes}</span>
    </p>
  {/if}

  <div class="tracker-card__footer flex items-center justify-between gap-2 border-t border-border-subtle/70 pt-2">
    <span class="tracker-card__date inline-flex items-center gap-1 font-mono tabular-nums text-[10px] text-text-muted">
      <Clock class="h-3 w-3" />
      {formatRelativeDate(job.stageUpdatedAt ?? job.appliedAt ?? job.publishedAt, i18n.locale)}
    </span>

    <div class="tracker-card__controls flex shrink-0 items-center gap-1.5">
      {#if job.status === 'saved'}
        <a
          href={job.url}
          target="_blank"
          rel="noreferrer"
          onclick={() => onMove(job.id, 'applied')}
          title={i18n.m.tracker.board.applyOpenTitle}
          class="inline-flex h-6 items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-500/15 px-1.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300 transition-colors hover:border-emerald-400 hover:bg-emerald-500/25"
        >
          <Send class="h-2.5 w-2.5" />
          <span>{i18n.m.shortlist.apply}</span>
        </a>
      {:else if job.status === 'applied'}
        <button
          type="button"
          disabled={busy}
          onclick={() => onMove(job.id, 'interview')}
          class="inline-flex h-6 items-center gap-0.5 rounded-md border border-accent/40 bg-accent/12 px-1.5 text-[10.5px] font-medium text-accent transition-colors hover:bg-accent/22 disabled:opacity-50 cursor-pointer"
        >
          <span>{i18n.m.tracker.board.nextStageInterview}</span>
          <ArrowRight class="h-2.5 w-2.5" />
        </button>
      {:else if job.status === 'interview'}
        <button
          type="button"
          disabled={busy}
          onclick={() => onMove(job.id, 'offer')}
          class="inline-flex h-6 items-center gap-0.5 rounded-md border border-emerald-500/40 bg-emerald-500/12 px-1.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300 transition-colors hover:bg-emerald-500/22 disabled:opacity-50 cursor-pointer"
        >
          <span>{i18n.m.tracker.board.nextStageOffer}</span>
          <ArrowRight class="h-2.5 w-2.5" />
        </button>
      {/if}

      {#if elapsedInfo?.canCloseAsGhost && onQuickGhostClose}
        <button
          type="button"
          disabled={busy}
          onclick={() => onQuickGhostClose(job)}
          aria-label={quickCloseTitle}
          title={quickCloseTitle}
          class="inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent cursor-pointer {elapsedInfo.isGhostCandidate
            ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25'
            : 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25'}"
        >
          <Ban class="h-3 w-3" aria-hidden="true" />
        </button>
      {/if}

      <select
        aria-label={i18n.m.tracker.board.moveStageAria}
        value={job.status}
        disabled={busy}
        onchange={handleMoveSelect}
        class="tracker-card__stage-select h-6 rounded-md border border-border-subtle bg-canvas px-1.5 text-[11px] text-secondary hover:border-border-strong focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
      >
        {#each TRACKER_STATUSES as st}
          <option value={st}>{i18n.m.statuses[st]}</option>
        {/each}
        <option value="new">{i18n.m.tracker.board.removeOption}</option>
      </select>

      <a
        href={job.url}
        target="_blank"
        rel="noreferrer"
        aria-label={i18n.m.tracker.board.openOriginalAria}
        class="tracker-card__link inline-flex h-6 w-6 items-center justify-center rounded-md border border-border-subtle bg-canvas text-secondary hover:border-border-strong hover:text-primary"
      >
        <ExternalLink class="h-3 w-3" />
      </a>
    </div>
  </div>
</article>
