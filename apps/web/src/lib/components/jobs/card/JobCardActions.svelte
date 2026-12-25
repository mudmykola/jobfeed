<script lang="ts">
  import type { JobRecord, JobStatus } from '@jobfeed/shared';
  import { Ban, Bookmark, CheckCircle2, ExternalLink, PanelRightOpen, RotateCcw } from 'lucide-svelte';
  import Button from '$lib/components/ui/button/Button.svelte';

  interface Props {
    job: JobRecord;
    busy?: boolean;
    onStatusChange: (jobId: number, status: JobStatus) => void;
    onSelect: (job: JobRecord) => void;
    onExternalOpen?: (jobId: number) => void;
  }

  let { job, busy = false, onStatusChange, onSelect, onExternalOpen }: Props = $props();

  const isSaved = $derived(job.status === 'saved');
  const isApplied = $derived(job.status === 'applied');
</script>

<div class="job-card-actions flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle/80 pt-2.5">
  <div class="job-card-actions__status-group flex flex-wrap items-center gap-1.5">
    <Button
      variant={isSaved ? 'primary' : 'secondary'}
      size="sm"
      class="job-card-actions__save {isSaved ? 'job-card-actions__save--active' : ''}"
      disabled={busy}
      onclick={() => onStatusChange(job.id, isSaved ? 'new' : 'saved')}
    >
      <Bookmark class="job-card-actions__icon h-3.5 w-3.5" />
      <span class="job-card-actions__label">{isSaved ? 'Збережено' : 'Зберегти'}</span>
    </Button>

    <Button
      variant={isApplied ? 'primary' : 'ghost'}
      size="sm"
      class="job-card-actions__apply {isApplied ? 'job-card-actions__apply--active' : ''}"
      disabled={busy}
      onclick={() => onStatusChange(job.id, isApplied ? 'new' : 'applied')}
    >
      <CheckCircle2 class="job-card-actions__icon h-3.5 w-3.5" />
      <span class="job-card-actions__label">{isApplied ? 'Відгукнувся' : 'Відгук'}</span>
    </Button>

    <Button
      variant="ghost"
      size="sm"
      class="job-card-actions__hide {job.status === 'hidden' ? '' : 'hover:bg-rose-500/10 hover:text-rose-400'}"
      disabled={busy}
      onclick={() => onStatusChange(job.id, job.status === 'hidden' ? 'new' : 'hidden')}
      title={job.status === 'hidden' ? 'Повернути у стрічку' : 'Скіпнути нерелевантну вакансію (X / H)'}
    >
      {#if job.status === 'hidden'}
        <RotateCcw class="job-card-actions__icon h-3.5 w-3.5" />
        <span class="job-card-actions__label">Повернути</span>
      {:else}
        <Ban class="job-card-actions__icon h-3.5 w-3.5" />
        <span class="job-card-actions__label">Скіп</span>
      {/if}
    </Button>
  </div>

  <div class="job-card-actions__links flex items-center gap-1.5">
    <Button variant="ghost" size="sm" class="job-card-actions__details" onclick={() => onSelect(job)}>
      <PanelRightOpen class="job-card-actions__icon h-3.5 w-3.5" />
      <span class="job-card-actions__label">Деталі</span>
    </Button>
    <a
      href={job.url}
      target="_blank"
      rel="noreferrer"
      onclick={() => onExternalOpen?.(job.id)}
      class="job-card-actions__external inline-flex h-8 items-center gap-1.5 rounded-control border border-border-subtle bg-canvas px-2.5 text-xs font-medium text-secondary transition-colors hover:border-border-strong hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
    >
      <span class="job-card-actions__label">Оригінал</span>
      <ExternalLink class="job-card-actions__external-icon h-3 w-3" />
    </a>
  </div>
</div>
