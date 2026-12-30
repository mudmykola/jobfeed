<script lang="ts">
  import {
    computeAppliedElapsed,
    TRACKER_STATUSES,
    type JobRecord,
    type JobStatus
  } from '@jobfeed/shared';
  import { Ban, Building2, Clock, MapPin, MessageSquare, Save } from 'lucide-svelte';
  import { useI18n } from '$lib/i18n';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';
  import { formatSalary } from '$lib/utils/format/formatSalary';
  import Badge from '$lib/components/ui/badge/Badge.svelte';
  import SourceBadge from '$lib/components/ui/badge/SourceBadge.svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import Input from '$lib/components/ui/input/Input.svelte';
  import Select from '$lib/components/ui/select/Select.svelte';
  import JobCardTags from '../card/JobCardTags.svelte';

  interface Props {
    job: JobRecord;
    busy?: boolean;
    compact?: boolean;
    onStatusChange: (jobId: number, status: JobStatus) => void;
    onQuickGhostClose?: (job: JobRecord) => void;
    onSaveDetails?: (
      jobId: number,
      payload: {
        notes: string;
        contact: string;
        followUpAt?: string | null;
        interviewStage?: string | null;
      }
    ) => Promise<void> | void;
  }

  let {
    job,
    busy = false,
    compact = false,
    onStatusChange,
    onQuickGhostClose,
    onSaveDetails
  }: Props = $props();

  const i18n = useI18n();
  const uid = $props.id();

  let notesDraft = $state('');
  let contactDraft = $state('');
  let followUpDraft = $state('');
  let interviewStageDraft = $state('');
  let savingDetails = $state(false);
  let savedFeedback = $state(false);

  function toDateInputValue(d: Date | string | null | undefined): string {
    if (!d) return '';
    const parsed = d instanceof Date ? d : new Date(d);
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toISOString().slice(0, 10);
  }

  $effect(() => {
    notesDraft = job.notes ?? '';
    contactDraft = job.contact ?? '';
    followUpDraft = toDateInputValue(job.followUpAt);
    interviewStageDraft = job.interviewStage ?? '';
    savedFeedback = false;
  });

  const salaryLabel = $derived(
    formatSalary(job.salaryMin, job.salaryMax, job.currency)
  );
  const elapsedInfo = $derived(computeAppliedElapsed(job));

  const sourceLinks = $derived(
    job.duplicateSources && job.duplicateSources.length > 0
      ? job.duplicateSources
      : [{ source: job.source, url: job.url, jobId: job.id }]
  );

  const contactHref = $derived.by(() => {
    const raw = contactDraft.trim();
    if (!raw) return null;
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('@')) return `https://t.me/${raw.slice(1)}`;
    if (raw.includes('@') && !raw.includes(' ')) return `mailto:${raw}`;
    return null;
  });

  async function handleSaveDetails() {
    if (!onSaveDetails || savingDetails) return;
    savingDetails = true;
    try {
      await onSaveDetails(job.id, {
        notes: notesDraft,
        contact: contactDraft,
        followUpAt: followUpDraft ? `${followUpDraft}T12:00:00.000Z` : null,
        interviewStage: interviewStageDraft || null
      });
      savedFeedback = true;
      setTimeout(() => (savedFeedback = false), 2200);
    } finally {
      savingDetails = false;
    }
  }

  const allStatuses: JobStatus[] = ['new', ...TRACKER_STATUSES, 'hidden'];
</script>

<div class="job-details {compact ? 'job-details--compact space-y-4' : 'space-y-5'}">
  <div class="job-details__badges flex flex-wrap items-center gap-2">
    {#each sourceLinks as link}
      <SourceBadge source={link.source} />
    {/each}
    {#if job.relevance}
      <Badge
        tone={job.relevance.tier === 'high' ? 'success' : job.relevance.tier === 'medium' ? 'accent' : 'neutral'}
        mono
        class="job-details__match"
      >
        {i18n.fmt(i18n.m.details.matchBadge, { score: job.relevance.score })}
      </Badge>
    {/if}
    {#if salaryLabel}
      <Badge tone="salary" mono class="job-details__salary">{salaryLabel}</Badge>
    {/if}
  </div>

  <div class="job-details__meta grid grid-cols-1 gap-2 rounded-card border border-border-subtle bg-canvas p-3 text-xs {compact ? '2xl:grid-cols-3' : 'sm:grid-cols-3'}">
    <div class="job-details__meta-item job-details__meta-item--company flex items-center gap-1.5 text-secondary">
      <Building2 class="job-details__meta-icon h-3.5 w-3.5 shrink-0 text-text-muted" />
      <span class="job-details__meta-value truncate font-medium text-primary">{job.company}</span>
    </div>
    <div class="job-details__meta-item job-details__meta-item--location flex items-center gap-1.5 text-secondary">
      <MapPin class="job-details__meta-icon h-3.5 w-3.5 shrink-0 text-text-muted" />
      <span class="job-details__meta-value truncate">{job.location ?? i18n.m.details.notSpecified}</span>
    </div>
    <div class="job-details__meta-item job-details__meta-item--date flex items-center gap-1.5 font-mono tabular-nums text-secondary">
      <Clock class="job-details__meta-icon h-3.5 w-3.5 shrink-0 text-text-muted" />
      <span class="job-details__meta-value truncate">{formatRelativeDate(job.publishedAt, i18n.locale)}</span>
    </div>
  </div>

  <JobCardTags
    tags={job.tags}
    experienceYears={job.experienceYears}
    warnings={job.relevance?.warnings ?? []}
  />

  <div class="job-details__tracker space-y-3 rounded-card border border-border-subtle bg-canvas/70 p-3.5">
    <div class="job-details__tracker-row flex flex-wrap items-center justify-between gap-2">
      <label for="{uid}-status" class="job-details__label text-xs font-medium text-secondary">
        {i18n.m.details.trackerStage}
      </label>
      <div class="flex flex-wrap items-center gap-2">
        {#if elapsedInfo?.canCloseAsGhost && onQuickGhostClose}
          <button
            type="button"
            disabled={busy}
            onclick={() => onQuickGhostClose(job)}
            title={i18n.m.details.closeGhostTitle}
            class="inline-flex h-8 items-center gap-1.5 rounded-control border px-2.5 text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer {elapsedInfo.isGhostCandidate
              ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25'
              : 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25'}"
          >
            <Ban class="h-3.5 w-3.5 shrink-0" />
            <span>{i18n.fmt(i18n.m.details.closeGhostBtn, { days: elapsedInfo.days })}</span>
          </button>
        {/if}
        <Select
          id="{uid}-status"
          value={job.status}
          disabled={busy}
          onchange={(e) =>
            onStatusChange(job.id, (e.currentTarget as HTMLSelectElement).value as JobStatus)}
          class="job-details__status-select h-8 w-44 text-xs"
        >
          {#each allStatuses as st}
            <option value={st}>{i18n.m.statuses[st]}</option>
          {/each}
        </Select>
      </div>
    </div>

    {#if onSaveDetails}
      <div class="job-details__contact space-y-1.5" data-clarity-mask="true">
        <div class="flex items-center justify-between gap-2">
          <label for="{uid}-contact" class="job-details__label block text-xs font-medium text-secondary">
            {i18n.m.details.contactLabel}
          </label>
          {#if contactHref}
            <a
              href={contactHref}
              target="_blank"
              rel="noreferrer"
              class="job-details__contact-link inline-flex shrink-0 items-center gap-1 text-[11px] text-accent hover:underline"
            >
              <MessageSquare class="h-3 w-3" />
              {i18n.m.details.contactWrite}
            </a>
          {/if}
        </div>
        <Input
          id="{uid}-contact"
          bind:value={contactDraft}
          placeholder={i18n.m.details.contactPlaceholder}
          class="job-details__contact-input h-8 text-xs font-mono"
        />
      </div>

      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2" data-clarity-mask="true">
        <div class="space-y-1">
          <label for="{uid}-followup" class="job-details__label block text-xs font-medium text-secondary">
            {i18n.m.details.followUpLabel}
          </label>
          <div class="flex items-center gap-1">
            <input
              id="{uid}-followup"
              type="date"
              bind:value={followUpDraft}
              class="h-8 w-full rounded-control border border-border-subtle bg-surface px-2 font-mono text-xs text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            />
            {#if followUpDraft}
              <button
                type="button"
                onclick={() => (followUpDraft = '')}
                title={i18n.m.details.followUpClear}
                class="h-8 shrink-0 rounded-control border border-border-subtle bg-surface px-2 text-[11px] text-text-muted hover:text-primary cursor-pointer"
              >
                ×
              </button>
            {/if}
          </div>
        </div>

        <div class="space-y-1">
          <label for="{uid}-stage" class="job-details__label block text-xs font-medium text-secondary">
            {i18n.m.details.interviewStageLabel}
          </label>
          <Select id="{uid}-stage" bind:value={interviewStageDraft} class="h-8 text-xs">
            <option value="">—</option>
            <option value="hr">{i18n.m.details.interviewStages.hr}</option>
            <option value="tech">{i18n.m.details.interviewStages.tech}</option>
            <option value="task">{i18n.m.details.interviewStages.task}</option>
            <option value="final">{i18n.m.details.interviewStages.final}</option>
            <option value="custom">{i18n.m.details.interviewStages.custom}</option>
          </Select>
        </div>
      </div>

      <div class="job-details__notes space-y-1.5" data-clarity-mask="true">
        <label for="{uid}-notes" class="job-details__label block text-xs font-medium text-secondary">
          {i18n.m.details.notesLabel}
        </label>
        <textarea
          id="{uid}-notes"
          rows="2"
          bind:value={notesDraft}
          placeholder={i18n.m.details.notesPlaceholder}
          class="job-details__notes-input w-full rounded-control border border-border-subtle bg-surface p-2 text-xs text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        ></textarea>
        <div class="job-details__notes-footer flex items-center justify-between">
          <span class="job-details__saved-hint text-[11px] text-emerald-700 dark:text-emerald-400">
            {savedFeedback ? i18n.m.details.savedInD1 : ''}
          </span>
          <Button variant="secondary" size="sm" disabled={savingDetails} onclick={handleSaveDetails}>
            <Save class="h-3.5 w-3.5" />
            <span>{savingDetails ? i18n.m.details.saving : i18n.m.details.saveDetails}</span>
          </Button>
        </div>
      </div>
    {/if}
  </div>

  <div class="job-details__description space-y-2">
    <h3 class="job-details__description-title text-xs font-semibold uppercase tracking-wider text-text-muted">
      {i18n.m.details.descriptionTitle}
    </h3>
    <div class="job-details__description-body whitespace-pre-line rounded-card border border-border-subtle bg-canvas/70 p-3.5 text-sm leading-relaxed text-primary/90">
      {job.fullDescription || job.descriptionSnippet}
    </div>
  </div>
</div>
