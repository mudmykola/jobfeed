<script lang="ts">
  import {
    JOB_STATUS_LABELS,
    TRACKER_STATUSES,
    type JobRecord,
    type JobStatus
  } from '@jobfeed/shared';
  import { Building2, Clock, MapPin, MessageSquare, Save } from 'lucide-svelte';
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
    onSaveDetails?: (
      jobId: number,
      payload: { notes: string; contact: string }
    ) => Promise<void> | void;
  }

  let {
    job,
    busy = false,
    compact = false,
    onStatusChange,
    onSaveDetails
  }: Props = $props();

  const uid = $props.id();

  let notesDraft = $state('');
  let contactDraft = $state('');
  let savingDetails = $state(false);
  let savedFeedback = $state(false);

  $effect(() => {
    notesDraft = job.notes ?? '';
    contactDraft = job.contact ?? '';
    savedFeedback = false;
  });

  const salaryLabel = $derived(
    formatSalary(job.salaryMin, job.salaryMax, job.currency)
  );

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
      await onSaveDetails(job.id, { notes: notesDraft, contact: contactDraft });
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
        {job.relevance.score}% збіг із профілем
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
      <span class="job-details__meta-value truncate">{job.location ?? 'Не вказано'}</span>
    </div>
    <div class="job-details__meta-item job-details__meta-item--date flex items-center gap-1.5 font-mono tabular-nums text-secondary">
      <Clock class="job-details__meta-icon h-3.5 w-3.5 shrink-0 text-text-muted" />
      <span class="job-details__meta-value truncate">{formatRelativeDate(job.publishedAt)}</span>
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
        Етап у трекері
      </label>
      <Select
        id="{uid}-status"
        value={job.status}
        disabled={busy}
        onchange={(e) =>
          onStatusChange(job.id, (e.currentTarget as HTMLSelectElement).value as JobStatus)}
        class="job-details__status-select h-8 w-44 text-xs"
      >
        {#each allStatuses as st}
          <option value={st}>{JOB_STATUS_LABELS[st]}</option>
        {/each}
      </Select>
    </div>

    {#if onSaveDetails}
      <div class="job-details__contact space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <label for="{uid}-contact" class="job-details__label block text-xs font-medium text-secondary">
            Контакт рекрутера (@telegram, LinkedIn, email)
          </label>
          {#if contactHref}
            <a
              href={contactHref}
              target="_blank"
              rel="noreferrer"
              class="job-details__contact-link inline-flex shrink-0 items-center gap-1 text-[11px] text-accent hover:underline"
            >
              <MessageSquare class="h-3 w-3" />
              Написати
            </a>
          {/if}
        </div>
        <Input
          id="{uid}-contact"
          bind:value={contactDraft}
          placeholder="@recruiter або https://linkedin.com/in/…"
          class="job-details__contact-input h-8 text-xs font-mono"
        />
      </div>

      <div class="job-details__notes space-y-1.5">
        <label for="{uid}-notes" class="job-details__label block text-xs font-medium text-secondary">
          Особиста нотатка (зберігається в D1)
        </label>
        <textarea
          id="{uid}-notes"
          rows="2"
          bind:value={notesDraft}
          placeholder="Етап співбесіди, дата наступного контакту, враження…"
          class="job-details__notes-input w-full rounded-control border border-border-subtle bg-surface p-2 text-xs text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        ></textarea>
        <div class="job-details__notes-footer flex items-center justify-between">
          <span class="job-details__saved-hint text-[11px] text-emerald-400">
            {savedFeedback ? '✓ Збережено в D1' : ''}
          </span>
          <Button variant="secondary" size="sm" disabled={savingDetails} onclick={handleSaveDetails}>
            <Save class="h-3.5 w-3.5" />
            <span>{savingDetails ? 'Збереження…' : 'Зберегти деталі'}</span>
          </Button>
        </div>
      </div>
    {/if}
  </div>

  <div class="job-details__description space-y-2">
    <h3 class="job-details__description-title text-xs font-semibold uppercase tracking-wider text-text-muted">
      Опис вакансії
    </h3>
    <div class="job-details__description-body whitespace-pre-line rounded-card border border-border-subtle bg-canvas/70 p-3.5 text-sm leading-relaxed text-primary/90">
      {job.fullDescription || job.descriptionSnippet}
    </div>
  </div>
</div>
