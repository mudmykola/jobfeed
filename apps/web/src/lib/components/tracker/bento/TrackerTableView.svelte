<script lang="ts">
  import {
    TRACKER_STATUSES,
    type JobRecord,
    type JobStatus,
    type TrackerStatus
  } from '@jobfeed/shared';
  import {
    ArrowUpDown,
    Clock,
    Download,
    ExternalLink,
    StickyNote
  } from 'lucide-svelte';
  import AppliedElapsedBadge from '$lib/components/jobs/card/AppliedElapsedBadge.svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import { useI18n } from '$lib/i18n';
  import { trackerPrefs } from '$lib/stores/trackerPrefs.svelte';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';
  import { formatSalary } from '$lib/utils/format/formatSalary';

  interface Props {
    jobs: JobRecord[];
    staleIds: Set<number>;
    busyJobId: number | null;
    onSelect: (job: JobRecord) => void;
    onMove: (jobId: number, status: JobStatus) => void;
  }

  let { jobs, staleIds, busyJobId, onSelect, onMove }: Props = $props();
  const i18n = useI18n();

  type SortCol = 'updated' | 'salary' | 'stage' | 'score';
  let stageFilter = $state<'all' | TrackerStatus>('all');
  const sortCol = $derived<SortCol>(trackerPrefs.current.tableSortCol ?? 'updated');
  const sortDir = $derived<'asc' | 'desc'>(trackerPrefs.current.tableSortDir ?? 'desc');

  const STAGE_ORDER: Record<string, number> = {
    offer: 5,
    interview: 4,
    applied: 3,
    saved: 2,
    rejected: 1
  };

  function toggleSort(col: SortCol) {
    if (sortCol === col) {
      trackerPrefs.update({ tableSortDir: sortDir === 'desc' ? 'asc' : 'desc' });
    } else {
      trackerPrefs.update({ tableSortCol: col, tableSortDir: 'desc' });
    }
  }

  function countByStatus(st: TrackerStatus): number {
    return jobs.filter((j) => j.status === st).length;
  }

  function comparableSalary(job: JobRecord): number {
    const raw = job.salaryMax ?? job.salaryMin ?? 0;
    if (!raw) return 0;
    if (job.currency === 'UAH') return raw / 41;
    if (job.currency === 'EUR') return raw * 1.08;
    return raw;
  }

  const visibleJobs = $derived.by(() => {
    const filtered =
      stageFilter === 'all' ? jobs : jobs.filter((j) => j.status === stageFilter);
    const mult = sortDir === 'desc' ? -1 : 1;
    return [...filtered].sort((a, b) => {
      if (sortCol === 'salary') {
        return (comparableSalary(a) - comparableSalary(b)) * mult;
      }
      if (sortCol === 'stage') {
        return ((STAGE_ORDER[a.status] ?? 0) - (STAGE_ORDER[b.status] ?? 0)) * mult;
      }
      if (sortCol === 'score') {
        return ((a.relevance?.score ?? 0) - (b.relevance?.score ?? 0)) * mult;
      }
      const aTime = new Date(a.stageUpdatedAt ?? a.appliedAt ?? a.createdAt).getTime();
      const bTime = new Date(b.stageUpdatedAt ?? b.appliedAt ?? b.createdAt).getTime();
      return (aTime - bTime) * mult;
    });
  });

  function downloadFile(content: string, filename: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function csvCell(val: string | number | null | undefined): string {
    const s = String(val ?? '');
    return `"${s.replace(/"/g, '""')}"`;
  }

  function exportCsv() {
    const header = [
      'id',
      'title',
      'company',
      'source',
      'status',
      'salary',
      'appliedAt',
      'followUpAt',
      'interviewStage',
      'contact',
      'notes',
      'url'
    ].join(',');
    const rows = visibleJobs.map((j) =>
      [
        csvCell(j.id),
        csvCell(j.title),
        csvCell(j.company),
        csvCell(j.source),
        csvCell(j.status),
        csvCell(formatSalary(j.salaryMin, j.salaryMax, j.currency) ?? ''),
        csvCell(j.appliedAt ? new Date(j.appliedAt).toISOString() : ''),
        csvCell(j.followUpAt ? new Date(j.followUpAt).toISOString().slice(0, 10) : ''),
        csvCell(j.interviewStage ?? ''),
        csvCell(j.contact ?? ''),
        csvCell(j.notes ?? ''),
        csvCell(j.url)
      ].join(',')
    );
    downloadFile([header, ...rows].join('\n'), 'jobfeed-tracker.csv', 'text/csv;charset=utf-8');
  }

  function exportJson() {
    const payload = visibleJobs.map((j) => ({
      id: j.id,
      title: j.title,
      company: j.company,
      source: j.source,
      status: j.status,
      salary: formatSalary(j.salaryMin, j.salaryMax, j.currency),
      appliedAt: j.appliedAt,
      followUpAt: j.followUpAt ?? null,
      interviewStage: j.interviewStage ?? null,
      contact: j.contact,
      notes: j.notes,
      url: j.url
    }));
    downloadFile(
      JSON.stringify(payload, null, 2),
      'jobfeed-tracker.json',
      'application/json;charset=utf-8'
    );
  }
</script>

<div class="tracker-table flex min-h-0 flex-1 flex-col overflow-hidden rounded-card border border-border-subtle bg-surface">
  <!-- Filter & Export Bar -->
  <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-3 py-2">
    <div class="flex flex-wrap items-center gap-1">
      <button
        type="button"
        onclick={() => (stageFilter = 'all')}
        class="h-6 rounded-md px-2 text-[11px] transition-colors cursor-pointer {stageFilter === 'all'
          ? 'bg-accent font-semibold text-white'
          : 'border border-border-subtle bg-canvas text-text-muted hover:text-primary'}"
      >
        {i18n.m.tracker.table.filterAll} ({jobs.length})
      </button>
      {#each TRACKER_STATUSES as st (st)}
        <button
          type="button"
          onclick={() => (stageFilter = st)}
          class="h-6 rounded-md px-2 text-[11px] transition-colors cursor-pointer {stageFilter === st
            ? 'bg-accent font-semibold text-white'
            : 'border border-border-subtle bg-canvas text-text-muted hover:text-primary'}"
        >
          {i18n.m.statuses[st]} ({countByStatus(st)})
        </button>
      {/each}
    </div>

    <div class="flex items-center gap-1.5">
      <button
        type="button"
        onclick={exportCsv}
        disabled={visibleJobs.length === 0}
        class="inline-flex h-6 items-center gap-1 rounded-md border border-border-subtle bg-canvas px-2 font-mono text-[10.5px] text-secondary hover:border-border-strong hover:text-primary disabled:opacity-40 cursor-pointer"
      >
        <Download class="h-3 w-3" />
        <span>{i18n.m.tracker.table.exportCsv}</span>
      </button>
      <button
        type="button"
        onclick={exportJson}
        disabled={visibleJobs.length === 0}
        class="inline-flex h-6 items-center gap-1 rounded-md border border-border-subtle bg-canvas px-2 font-mono text-[10.5px] text-secondary hover:border-border-strong hover:text-primary disabled:opacity-40 cursor-pointer"
      >
        <Download class="h-3 w-3" />
        <span>{i18n.m.tracker.table.exportJson}</span>
      </button>
    </div>
  </div>

  <div class="min-h-0 flex-1 overflow-auto">
    {#if visibleJobs.length === 0}
      <p class="py-10 text-center text-xs text-text-muted">{i18n.m.tracker.table.empty}</p>
    {:else}
      <table class="w-full border-collapse text-left text-xs">
        <thead class="sticky top-0 z-10 border-b border-border-subtle bg-surface text-[10.5px] uppercase tracking-wider text-text-muted">
          <tr>
            <th class="px-3 py-2 font-medium">
              <button
                type="button"
                onclick={() => toggleSort('score')}
                class="inline-flex items-center gap-1 hover:text-primary cursor-pointer"
              >
                <span>{i18n.m.tracker.table.colJobCompany}</span>
                <ArrowUpDown class="h-3 w-3 opacity-60" />
              </button>
            </th>
            <th class="px-3 py-2 font-medium">{i18n.m.tracker.table.colSource}</th>
            <th class="px-3 py-2 font-medium">
              <button
                type="button"
                onclick={() => toggleSort('salary')}
                class="inline-flex items-center gap-1 hover:text-primary cursor-pointer"
              >
                <span>{i18n.m.tracker.table.colSalary}</span>
                <ArrowUpDown class="h-3 w-3 opacity-60" />
              </button>
            </th>
            <th class="px-3 py-2 font-medium">
              <button
                type="button"
                onclick={() => toggleSort('stage')}
                class="inline-flex items-center gap-1 hover:text-primary cursor-pointer"
              >
                <span>{i18n.m.tracker.table.colStage}</span>
                <ArrowUpDown class="h-3 w-3 opacity-60" />
              </button>
            </th>
            <th class="px-3 py-2 font-medium">
              <button
                type="button"
                onclick={() => toggleSort('updated')}
                class="inline-flex items-center gap-1 hover:text-primary cursor-pointer"
              >
                <span>{i18n.m.tracker.table.colUpdated}</span>
                <ArrowUpDown class="h-3 w-3 opacity-60" />
              </button>
            </th>
            <th class="px-3 py-2 text-right font-medium">{i18n.m.tracker.table.colAction}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle/60">
          {#each visibleJobs as job (job.id)}
            <tr class="hover:bg-surface-hover/50">
              <td class="max-w-[320px] px-3 py-2">
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    onclick={() => onSelect(job)}
                    class="truncate text-left font-medium text-primary hover:text-accent cursor-pointer"
                  >
                    {job.title}
                  </button>
                  {#if job.notes || job.contact}
                    <span title={i18n.m.tracker.table.hasNotesTitle} class="shrink-0 text-amber-600 dark:text-amber-400">
                      <StickyNote class="h-3 w-3" />
                    </span>
                  {/if}
                </div>
                <div class="flex items-center gap-1.5 text-[11px] text-text-muted">
                  <span class="truncate">{job.company}</span>
                  {#if job.relevance}
                    <span class="font-mono text-[10px] text-text-muted">{job.relevance.score}%</span>
                  {/if}
                  {#if staleIds.has(job.id)}
                    <span class="rounded bg-amber-500/15 px-1 text-[10px] text-amber-700 dark:text-amber-400">
                      {i18n.m.tracker.table.staleBadge}
                    </span>
                  {/if}
                </div>
              </td>
              <td class="px-3 py-2">
                <SourceLogo source={job.source} size="sm" />
              </td>
              <td class="whitespace-nowrap px-3 py-2 font-mono tabular-nums text-[11px] text-emerald-700 dark:text-emerald-400">
                {formatSalary(job.salaryMin, job.salaryMax, job.currency) ?? '—'}
              </td>
              <td class="px-3 py-2">
                <select
                  value={job.status}
                  disabled={busyJobId === job.id}
                  onchange={(e) => onMove(job.id, (e.currentTarget as HTMLSelectElement).value as JobStatus)}
                  aria-label={i18n.fmt(i18n.m.tracker.table.statusSelectAria, { title: job.title })}
                  class="h-7 rounded-control border border-border-subtle bg-canvas px-2 text-[11px] text-primary focus:border-accent focus:outline-none cursor-pointer"
                >
                  {#each TRACKER_STATUSES as st (st)}
                    <option value={st}>{i18n.m.statuses[st]}</option>
                  {/each}
                </select>
              </td>
              <td class="whitespace-nowrap px-3 py-2 font-mono tabular-nums text-[11px] text-text-muted">
                {#if job.appliedAt || job.status === 'applied' || job.status === 'interview' || job.status === 'offer'}
                  <AppliedElapsedBadge {job} compact />
                {:else}
                  <span class="inline-flex items-center gap-1">
                    <Clock class="h-3 w-3" />
                    {formatRelativeDate(job.stageUpdatedAt ?? job.createdAt, i18n.locale)}
                  </span>
                {/if}
              </td>
              <td class="px-3 py-2 text-right">
                <a
                  href={job.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={i18n.m.tracker.board.openOriginalAria}
                  class="inline-flex h-7 items-center gap-1 rounded-control border border-border-subtle bg-canvas px-2 text-[11px] text-secondary hover:border-border-strong hover:text-primary"
                >
                  <ExternalLink class="h-3 w-3" />
                </a>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>
</div>
