<script lang="ts">
  import type { FreshnessLevel, JobRecord } from '@jobfeed/shared';
  import { Building2, Check, Clock, MapPin, StickyNote, TrendingUp } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { formatClockOrDate, formatRelativeDate } from '$lib/utils/format/formatDate';
  import { formatSalary } from '$lib/utils/format/formatSalary';
  import { splitHighlightSegments } from '$lib/utils/format/highlightText';
  import { computeAboveMarketSalary } from '$lib/utils/format/salaryContext';
  import Badge from '$lib/components/ui/badge/Badge.svelte';
  import SourceBadge from '$lib/components/ui/badge/SourceBadge.svelte';
  import AppliedElapsedBadge from './AppliedElapsedBadge.svelte';
  import SavedIntentBadge from './SavedIntentBadge.svelte';

  interface Props {
    job: JobRecord;
    freshness?: FreshnessLevel;
    searchQuery?: string;
    medianSalaryUsd?: number | null;
    onSelect: (job: JobRecord) => void;
    onMarkRead?: (jobId: number) => void;
  }

  let {
    job,
    freshness = 'none',
    searchQuery = '',
    medianSalaryUsd = null,
    onSelect,
    onMarkRead
  }: Props = $props();

  const i18n = useI18n();

  const salaryLabel = $derived(formatSalary(job.salaryMin, job.salaryMax, job.currency));
  const aboveMarket = $derived(
    computeAboveMarketSalary(job.salaryMin, job.salaryMax, job.currency, medianSalaryUsd)
  );
  const titleSegments = $derived(splitHighlightSegments(job.title, searchQuery));
  const companySegments = $derived(splitHighlightSegments(job.company, searchQuery));
  const matchScore = $derived(job.relevance?.score ?? null);
  const matchTone = $derived(
    job.relevance?.tier === 'high'
      ? 'success'
      : job.relevance?.tier === 'medium'
        ? 'accent'
        : 'neutral'
  );
  const displaySources = $derived(
    job.duplicateSources && job.duplicateSources.length > 0
      ? job.duplicateSources
      : [{ source: job.source, url: job.url, jobId: job.id }]
  );

  const isFresh = $derived(freshness !== 'none');
  const freshLabel = $derived(
    freshness === 'just-in' ? i18n.m.card.justIn : i18n.m.card.newBadge
  );
  const freshTooltip = $derived.by(() => {
    const discoveredRel = formatRelativeDate(job.createdAt, i18n.locale);
    const discoveredClock = formatClockOrDate(job.createdAt, i18n.locale);
    const timePart = discoveredClock ? `${discoveredRel} (${discoveredClock})` : discoveredRel;
    return i18n.fmt(i18n.m.card.freshTooltip, { time: timePart });
  });

  function handleMarkReadClick(event: MouseEvent) {
    event.stopPropagation();
    onMarkRead?.(job.id);
  }
</script>

<div class="job-card-header flex flex-wrap items-start justify-between gap-2">
  <div class="job-card-header__main min-w-0 flex-1 space-y-1">
    <div class="job-card-header__meta flex flex-wrap items-center gap-1.5">
      {#if isFresh}
        <button
          type="button"
          onclick={handleMarkReadClick}
          title={freshTooltip}
          aria-label={i18n.fmt(i18n.m.card.markReadAria, { title: job.title })}
          class="job-card-header__fresh-badge {freshness === 'just-in' ? 'job-card-header__fresh-badge--just-in' : ''} inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide cursor-pointer"
        >
          <span
            class="job-card-header__fresh-dot h-1.5 w-1.5 rounded-full {freshness === 'just-in' ? 'animate-pulse' : ''}"
          ></span>
          <span class="job-card-header__fresh-check items-center">
            <Check class="h-2.5 w-2.5" strokeWidth={2.75} />
          </span>
          <span>{freshLabel}</span>
        </button>
      {/if}
      {#each displaySources as srcLink}
        <SourceBadge source={srcLink.source} compact iconOnly={displaySources.length > 1} />
      {/each}
      {#if matchScore !== null}
        <Badge tone={matchTone} mono class="job-card-header__match">
          {matchScore}%
        </Badge>
      {/if}
      <AppliedElapsedBadge {job} compact />
      <SavedIntentBadge {job} compact />
      {#if job.notes}
        <span
          class="job-card-header__note-flag inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300"
          title={job.notes}
        >
          <StickyNote class="h-2.5 w-2.5" />
          {i18n.m.card.noteBadge}
        </span>
      {/if}
      <span class="job-card-header__company inline-flex items-center gap-1 text-xs text-secondary">
        <Building2 class="job-card-header__company-icon h-3 w-3 text-text-muted" />
        <span class="job-card-header__company-name font-medium text-primary/90">
          {#each companySegments as seg}
            {#if seg.match}<mark class="rounded-[3px] bg-accent/22 px-0.5 text-primary">{seg.text}</mark>{:else}{seg.text}{/if}
          {/each}
        </span>
      </span>
      {#if job.location}
        <span class="job-card-header__location inline-flex items-center gap-1 text-xs text-text-muted">
          <MapPin class="job-card-header__location-icon h-3 w-3" />
          {job.location}
        </span>
      {/if}
    </div>

    <button
      type="button"
      onclick={() => onSelect(job)}
      class="job-card-header__title block text-left text-[15px] font-semibold leading-snug text-primary transition-colors hover:text-accent focus-visible:outline-none focus-visible:underline cursor-pointer"
    >
      {#each titleSegments as seg}
        {#if seg.match}<mark class="rounded-[3px] bg-accent/22 px-0.5 text-primary">{seg.text}</mark>{:else}{seg.text}{/if}
      {/each}
    </button>
  </div>

  <div class="job-card-header__aside flex shrink-0 flex-col items-end gap-1">
    {#if salaryLabel}
      <div class="flex items-center gap-1">
        {#if aboveMarket}
          <span
            class="job-card-header__above-market inline-flex items-center gap-0.5 rounded-md border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-semibold text-emerald-600 dark:text-emerald-300"
            title={i18n.fmt(i18n.m.card.aboveMarketTip, {
              pct: aboveMarket.pctAbove,
              median: aboveMarket.medianLabel
            })}
          >
            <TrendingUp class="h-2.5 w-2.5 shrink-0" />
            <span>+{aboveMarket.pctAbove}%</span>
          </span>
        {/if}
        <Badge tone="salary" mono class="job-card-header__salary">{salaryLabel}</Badge>
      </div>
    {/if}
    <span class="job-card-header__date inline-flex items-center gap-1 font-mono tabular-nums text-[11px] text-text-muted">
      <Clock class="job-card-header__date-icon h-3 w-3" />
      {formatRelativeDate(job.publishedAt, i18n.locale)}
    </span>
  </div>
</div>
