<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import type { JobRecord, JobStatus } from '@jobfeed/shared';
  import { ArrowLeft, Plus, Search } from 'lucide-svelte';
  import JobDetailsDrawer from '$lib/components/jobs/details/JobDetailsDrawer.svelte';
  import ManualJobModal from '$lib/components/tracker/ManualJobModal.svelte';
  import TrackerAnalyticsPanel from '$lib/components/tracker/TrackerAnalyticsPanel.svelte';
  import TrackerBoard from '$lib/components/tracker/TrackerBoard.svelte';
  import Button from '$lib/components/ui/button/Button.svelte';
  import type { PageData } from './$types';

  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();

  let localJobs = $state<JobRecord[]>([]);
  let selectedJob = $state<JobRecord | null>(null);
  let busyJobId = $state<number | null>(null);
  let manualModalOpen = $state(false);
  let searchQuery = $state('');
  let onlyStale = $state(false);

  $effect(() => {
    localJobs = data.jobs.map((item) => ({ ...item }));
    if (selectedJob) {
      const updated = data.jobs.find((item) => item.id === selectedJob?.id);
      if (updated) selectedJob = updated;
    }
  });

  const staleIdSet = $derived(new Set(data.analytics.staleJobIds));

  const filteredJobs = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    return localJobs.filter((job) => {
      if (onlyStale && !staleIdSet.has(job.id)) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        (job.notes ?? '').toLowerCase().includes(q) ||
        (job.contact ?? '').toLowerCase().includes(q)
      );
    });
  });

  async function handleMove(jobId: number, nextStatus: JobStatus) {
    const snapshot = localJobs.map((j) => ({ ...j }));

    // Оптимістичне оновлення дошки миттєво (без стрибка картки)
    if (nextStatus === 'new' || nextStatus === 'hidden') {
      localJobs = localJobs.filter((j) => j.id !== jobId);
    } else {
      const now = new Date();
      localJobs = localJobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              status: nextStatus,
              stageUpdatedAt: now,
              appliedAt: nextStatus === 'applied' ? now : j.appliedAt
            }
          : j
      );
    }

    if (selectedJob?.id === jobId) {
      selectedJob = { ...selectedJob, status: nextStatus };
    }

    busyJobId = jobId;
    try {
      const response = await fetch(`/api/jobs/${jobId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      if (!response.ok) {
        localJobs = snapshot;
        return;
      }
      await invalidateAll();
    } catch {
      localJobs = snapshot;
    } finally {
      busyJobId = null;
    }
  }

  async function handleSaveDetails(
    jobId: number,
    payload: { notes: string; contact: string }
  ) {
    const response = await fetch(`/api/jobs/${jobId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (response.ok) {
      const cleanNotes = payload.notes.trim() || null;
      const cleanContact = payload.contact.trim() || null;
      localJobs = localJobs.map((j) =>
        j.id === jobId ? { ...j, notes: cleanNotes, contact: cleanContact } : j
      );
      if (selectedJob?.id === jobId) {
        selectedJob = { ...selectedJob, notes: cleanNotes, contact: cleanContact };
      }
      await invalidateAll();
    }
  }

  async function handleManualCreated(job: JobRecord) {
    localJobs = [job, ...localJobs];
    await invalidateAll();
  }
</script>

<div class="tracker-page space-y-5">
  <div class="tracker-page__header flex flex-wrap items-center justify-between gap-3">
    <div class="tracker-page__heading">
      <h1 class="tracker-page__title text-lg font-semibold text-primary">Трекер і аналітика</h1>
      <p class="tracker-page__subtitle mt-0.5 text-xs text-secondary">
        Особиста воронка відгуків, контроль follow-up, ринковий пульс під твій профіль та Kanban у D1.
      </p>
    </div>

    <div class="tracker-page__actions flex flex-wrap items-center gap-2">
      <Button variant="primary" size="sm" onclick={() => (manualModalOpen = true)}>
        <Plus class="h-3.5 w-3.5" />
        <span>Додати вручну</span>
      </Button>
      <a
        href="/"
        class="inline-flex h-8 items-center gap-1.5 rounded-control border border-border-subtle bg-surface px-3 text-xs font-medium text-secondary hover:bg-surface-hover hover:text-primary"
      >
        <ArrowLeft class="h-3.5 w-3.5" />
        До стрічки
      </a>
    </div>
  </div>

  <TrackerAnalyticsPanel
    analytics={data.analytics}
    {onlyStale}
    onToggleStale={() => (onlyStale = !onlyStale)}
  />

  <div class="tracker-page__toolbar flex flex-wrap items-center justify-between gap-2">
    <div class="relative w-full max-w-xs">
      <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
      <input
        type="search"
        bind:value={searchQuery}
        placeholder="Пошук по компанії, контакту, нотатках…"
        aria-label="Пошук по трекеру"
        class="tracker-page__search h-8 w-full rounded-control border border-border-subtle bg-surface pl-8 pr-3 text-xs text-primary placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      />
    </div>

    <span class="font-mono tabular-nums text-xs text-text-muted">
      Показано: <strong class="text-primary">{filteredJobs.length}</strong> з {localJobs.length}
    </span>
  </div>

  <TrackerBoard
    jobs={filteredJobs}
    staleIds={staleIdSet}
    {busyJobId}
    onSelect={(job) => (selectedJob = job)}
    onMove={handleMove}
  />
</div>

<ManualJobModal
  open={manualModalOpen}
  onClose={() => (manualModalOpen = false)}
  onCreated={handleManualCreated}
/>

<JobDetailsDrawer
  job={selectedJob}
  busy={selectedJob !== null && busyJobId === selectedJob.id}
  onClose={() => (selectedJob = null)}
  onStatusChange={handleMove}
  onSaveDetails={handleSaveDetails}
/>
