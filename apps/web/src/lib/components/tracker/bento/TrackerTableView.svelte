<script lang="ts">
  import {
    TRACKER_STATUSES,
    type JobRecord,
    type JobStatus
  } from '@jobfeed/shared';
  import { Clock, ExternalLink } from 'lucide-svelte';
  import AppliedElapsedBadge from '$lib/components/jobs/card/AppliedElapsedBadge.svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';
  import { useI18n } from '$lib/i18n';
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
</script>

<div class="tracker-table flex min-h-0 flex-1 flex-col overflow-hidden rounded-card border border-border-subtle bg-surface">
  <div class="min-h-0 flex-1 overflow-auto">
    {#if jobs.length === 0}
      <p class="py-10 text-center text-xs text-text-muted">{i18n.m.tracker.table.empty}</p>
    {:else}
      <table class="w-full border-collapse text-left text-xs">
        <thead class="sticky top-0 z-10 border-b border-border-subtle bg-surface text-[10.5px] uppercase tracking-wider text-text-muted">
          <tr>
            <th class="px-3 py-2 font-medium">{i18n.m.tracker.table.colJobCompany}</th>
            <th class="px-3 py-2 font-medium">{i18n.m.tracker.table.colSource}</th>
            <th class="px-3 py-2 font-medium">{i18n.m.tracker.table.colSalary}</th>
            <th class="px-3 py-2 font-medium">{i18n.m.tracker.table.colStage}</th>
            <th class="px-3 py-2 font-medium">{i18n.m.tracker.table.colUpdated}</th>
            <th class="px-3 py-2 text-right font-medium">{i18n.m.tracker.table.colAction}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle/60">
          {#each jobs as job (job.id)}
            <tr class="hover:bg-surface-hover/50">
              <td class="max-w-[320px] px-3 py-2">
                <button
                  type="button"
                  onclick={() => onSelect(job)}
                  class="block truncate text-left font-medium text-primary hover:text-accent cursor-pointer"
                >
                  {job.title}
                </button>
                <div class="flex items-center gap-1.5 text-[11px] text-text-muted">
                  <span class="truncate">{job.company}</span>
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
