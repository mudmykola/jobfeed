<script lang="ts">
  import { SOURCE_CONFIGS, type JobRecord, type JobStatus } from '@jobfeed/shared';
  import { ExternalLink } from 'lucide-svelte';
  import Drawer from '$lib/components/ui/drawer/Drawer.svelte';
  import { useI18n } from '$lib/i18n';
  import JobDetailsContent from './JobDetailsContent.svelte';

  interface Props {
    job: JobRecord | null;
    busy?: boolean;
    onClose: () => void;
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

  let { job, busy = false, onClose, onStatusChange, onQuickGhostClose, onSaveDetails }: Props = $props();
  const i18n = useI18n();

  const sourceLinks = $derived(
    job
      ? job.duplicateSources && job.duplicateSources.length > 0
        ? job.duplicateSources
        : [{ source: job.source, url: job.url, jobId: job.id }]
      : []
  );
</script>

<Drawer
  open={job !== null}
  size="lg"
  title={job?.title ?? ''}
  subtitle={job ? `${job.company}${job.location ? ` • ${job.location}` : ''}` : undefined}
  {onClose}
>
  {#if job}
    <JobDetailsContent
      {job}
      {busy}
      {onStatusChange}
      {onQuickGhostClose}
      {onSaveDetails}
    />
  {/if}

  {#snippet footer()}
    {#if job}
      <div class="job-details__actions flex flex-wrap items-center gap-2">
        {#each sourceLinks as link}
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            class="job-details__external inline-flex h-8 items-center gap-1.5 rounded-control bg-accent px-3 text-xs font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            <span class="job-details__external-label">
              {i18n.fmt(i18n.m.details.openOn, { source: SOURCE_CONFIGS[link.source].name })}
            </span>
            <ExternalLink class="job-details__external-icon h-3.5 w-3.5" />
          </a>
        {/each}
      </div>
    {/if}
  {/snippet}
</Drawer>
