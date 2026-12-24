<script lang="ts">
  import {
    JOB_STATUS_LABELS,
    TRACKER_STATUSES,
    type JobRecord,
    type JobStatus,
    type TrackerStatus
  } from '@jobfeed/shared';
  import {
    AlertCircle,
    Building2,
    Clock,
    ExternalLink,
    GripVertical,
    MessageSquare,
    StickyNote
  } from 'lucide-svelte';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';
  import { formatSalary } from '$lib/utils/format/formatSalary';
  import { shouldOpenCardFromClick } from '$lib/utils/dom/shouldOpenCard';
  import Badge from '$lib/components/ui/badge/Badge.svelte';
  import SourceBadge from '$lib/components/ui/badge/SourceBadge.svelte';

  interface Props {
    job: JobRecord;
    busy?: boolean;
    isStale?: boolean;
    onSelect: (job: JobRecord) => void;
    onMove: (jobId: number, status: JobStatus) => void;
    onDragStart: (jobId: number) => void;
  }

  let {
    job,
    busy = false,
    isStale = false,
    onSelect,
    onMove,
    onDragStart
  }: Props = $props();

  const salaryLabel = $derived(formatSalary(job.salaryMin, job.salaryMax, job.currency));

  const daysInStage = $derived.by(() => {
    const ref = job.stageUpdatedAt ?? job.appliedAt ?? job.createdAt;
    const ms = Math.max(0, Date.now() - new Date(ref).getTime());
    return Math.floor(ms / (24 * 60 * 60 * 1000));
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
  class="tracker-card {isStale ? 'tracker-card--stale border-amber-500/50' : 'border-border-subtle'} rounded-card border bg-surface p-3 space-y-2.5 transition-colors hover:border-border-strong hover:bg-surface-hover cursor-pointer active:cursor-grabbing"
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
      {#if isStale}
        <Badge tone="warning" mono>
          <AlertCircle class="h-3 w-3" />
          {daysInStage}д без відп.
        </Badge>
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
    <div class="tracker-card__contact flex items-center gap-1.5 text-[11px]">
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
    <p class="tracker-card__note flex items-start gap-1.5 rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200/90 line-clamp-2">
      <StickyNote class="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
      <span>{job.notes}</span>
    </p>
  {/if}

  <div class="tracker-card__footer flex items-center justify-between gap-2 border-t border-border-subtle/70 pt-2">
    <span class="tracker-card__date inline-flex items-center gap-1 font-mono tabular-nums text-[10px] text-text-muted">
      <Clock class="h-3 w-3" />
      {formatRelativeDate(job.stageUpdatedAt ?? job.appliedAt ?? job.publishedAt)}
    </span>

    <div class="tracker-card__controls flex items-center gap-1.5">
      <select
        aria-label="Перемістити етап"
        value={job.status}
        disabled={busy}
        onchange={handleMoveSelect}
        class="tracker-card__stage-select h-6 rounded-md border border-border-subtle bg-canvas px-1.5 text-[11px] text-secondary hover:border-border-strong focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
      >
        {#each TRACKER_STATUSES as st}
          <option value={st}>{JOB_STATUS_LABELS[st]}</option>
        {/each}
        <option value="new">← Прибрати</option>
      </select>

      <a
        href={job.url}
        target="_blank"
        rel="noreferrer"
        aria-label="Відкрити оригінал"
        class="tracker-card__link inline-flex h-6 w-6 items-center justify-center rounded-md border border-border-subtle bg-canvas text-secondary hover:border-border-strong hover:text-primary"
      >
        <ExternalLink class="h-3 w-3" />
      </a>
    </div>
  </div>
</article>
