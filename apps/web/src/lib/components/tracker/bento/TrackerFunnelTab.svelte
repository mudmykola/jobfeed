<script lang="ts">
  import { formatTimeToApplyHours, type SkipNudge, type TrackerBentoInsights } from '@jobfeed/shared';
  import { Ban, Bookmark, EyeOff, TrendingUp } from 'lucide-svelte';
  import TechIcon from '$lib/components/ui/tech/TechIcon.svelte';
  import { useI18n } from '$lib/i18n';
  import FunnelCascadeChart from './FunnelCascadeChart.svelte';
  import SalaryComparisonChart from './SalaryComparisonChart.svelte';

  interface Props {
    insights: TrackerBentoInsights;
    nudgeBusy?: boolean;
    onAddExcludedKeyword: (nudge: SkipNudge) => void;
  }

  let { insights, nudgeBusy = false, onAddExcludedKeyword }: Props = $props();
  const i18n = useI18n();

  function fmtUsd(val: number | null): string {
    if (val === null) return '—';
    return `$${val.toLocaleString('en-US')}`;
  }

  function fmtTimeToApply(hours: number | null): string {
    if (i18n.locale !== 'en') return formatTimeToApplyHours(hours);
    if (hours === null) return '—';
    if (hours < 1) return '<1h';
    if (hours < 24) return `${Math.round(hours)}h`;
    const days = Math.round((hours / 24) * 10) / 10;
    return `${days}d`;
  }
</script>

<div class="tracker-funnel grid grid-cols-1 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
  <!-- Left column (7 cols): Full Cascade Funnel Chart + Role Conversion -->
  <div class="flex flex-col gap-3 lg:col-span-7 lg:min-h-0">
    <div class="flex flex-col rounded-card border border-border-subtle bg-surface p-3.5">
      <div class="mb-2 flex items-center justify-between">
        <h3 class="text-xs font-semibold text-primary">{i18n.m.tracker.funnel.cascadeTitle}</h3>
        <span class="font-mono tabular-nums text-[11px] text-text-muted">
          {i18n.m.tracker.funnel.skipsPrefix}
          <strong class="text-rose-700 dark:text-rose-400">{insights.totalSkipped}</strong> ·
          {i18n.m.tracker.funnel.rejectedPrefix}
          <strong class="text-secondary">{insights.totalRejected}</strong>
        </span>
      </div>

      <FunnelCascadeChart stages={insights.funnel} />
    </div>

    <div class="flex min-h-0 flex-1 flex-col rounded-card border border-border-subtle bg-surface p-3.5">
      <div class="mb-2 flex items-center justify-between">
        <h3 class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <TrendingUp class="h-3.5 w-3.5 text-accent" />
          <span>{i18n.m.tracker.funnel.roleConvTitle}</span>
        </h3>
        <span class="text-[10.5px] text-text-muted">{i18n.m.tracker.funnel.roleConvSub}</span>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <table class="w-full border-collapse text-left text-[11px]">
          <thead class="sticky top-0 bg-surface text-[10px] uppercase tracking-wider text-text-muted">
            <tr class="border-b border-border-subtle">
              <th class="py-1.5 font-medium">{i18n.m.tracker.funnel.colRole}</th>
              <th class="py-1.5 text-right font-medium">{i18n.m.tracker.funnel.colTotal}</th>
              <th class="py-1.5 text-right font-medium">{i18n.m.tracker.funnel.colSkip}</th>
              <th class="py-1.5 text-right font-medium">{i18n.m.tracker.funnel.colApplied}</th>
              <th class="py-1.5 text-right font-medium">{i18n.m.tracker.funnel.colInterview}</th>
              <th class="py-1.5 text-right font-medium">{i18n.m.tracker.funnel.colMedianSalary}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border-subtle/60">
            {#each insights.roleConversion as role (role.id)}
              <tr class="hover:bg-surface-hover/50">
                <td class="py-1.5 font-medium text-primary">{role.label}</td>
                <td class="py-1.5 text-right font-mono tabular-nums text-secondary">{role.total}</td>
                <td class="py-1.5 text-right font-mono tabular-nums text-rose-700 dark:text-rose-400">{role.skipped}</td>
                <td class="py-1.5 text-right font-mono tabular-nums text-accent">{role.applied}</td>
                <td class="py-1.5 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  {role.interviews}
                  {#if role.applied > 0}
                    <span class="text-[10px] text-text-muted">({role.interviewRate}%)</span>
                  {/if}
                </td>
                <td class="py-1.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {fmtUsd(role.medianSalaryUsd)}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- Right column (5 cols): Response Speed + Salary Comparison Chart + Top Skipped Tags & Companies -->
  <div class="flex flex-col gap-3 lg:col-span-5 lg:min-h-0">
    <div class="grid grid-cols-3 gap-2">
      <div class="rounded-card border border-border-subtle bg-surface px-3 py-2">
        <div class="text-[10px] text-text-muted">{i18n.m.tracker.funnel.medianReply}</div>
        <div class="mt-0.5 font-mono tabular-nums text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          {insights.medianResponseDays !== null
            ? `${insights.medianResponseDays} ${i18n.m.tracker.funnel.daysUnit}`
            : '—'}
        </div>
      </div>
      <div class="rounded-card border border-border-subtle bg-surface px-3 py-2">
        <div class="text-[10px] text-text-muted">{i18n.m.tracker.funnel.waitingNow}</div>
        <div class="mt-0.5 font-mono tabular-nums text-sm font-semibold text-amber-700 dark:text-amber-400">
          {insights.avgActiveWaitDays !== null
            ? `~${insights.avgActiveWaitDays} ${i18n.m.tracker.funnel.daysUnit}`
            : '—'}
        </div>
      </div>
      <div class="rounded-card border border-border-subtle bg-surface px-3 py-2">
        <div class="text-[10px] text-text-muted">{i18n.m.tracker.funnel.ghostingRate}</div>
        <div class="mt-0.5 font-mono tabular-nums text-sm font-semibold text-orange-700 dark:text-orange-400">
          {insights.ghostingRate}%
          <span class="text-[10px] font-normal text-text-muted">({insights.ghostingCount})</span>
        </div>
      </div>
    </div>

    <!-- Shortlist Conversion & Decision Speed Strip -->
    <div class="rounded-card border border-sky-500/25 bg-surface px-3 py-2">
      <div class="mb-1.5 flex items-center justify-between text-[10.5px]">
        <span class="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300">
          <Bookmark class="h-3 w-3" />
          <span>{i18n.m.tracker.funnel.shortlistEffTitle}</span>
        </span>
        <span class="font-mono tabular-nums text-text-muted">
          {i18n.m.tracker.funnel.inQueue}
          <strong class="text-primary">{insights.shortlist.currentSavedCount}</strong>
          {#if insights.shortlist.expiringCount > 0}
            ·
            <span class="text-rose-700 dark:text-rose-400">
              {i18n.fmt(i18n.m.tracker.funnel.expiringInline, {
                count: insights.shortlist.expiringCount
              })}
            </span>
          {/if}
        </span>
      </div>
      <div class="grid grid-cols-3 gap-2 border-t border-border-subtle/60 pt-1.5">
        <div>
          <div class="text-[10px] text-text-muted">{i18n.m.tracker.funnel.shortlistToApply}</div>
          <div class="font-mono tabular-nums text-xs font-semibold text-sky-700 dark:text-sky-400">
            {insights.shortlist.everSavedCount > 0 ? `${insights.shortlist.savedToAppliedRate}%` : '—'}
            {#if insights.shortlist.everSavedCount > 0}
              <span class="text-[10px] font-normal text-text-muted">
                ({insights.shortlist.savedToAppliedCount}/{insights.shortlist.everSavedCount})
              </span>
            {/if}
          </div>
        </div>
        <div>
          <div class="text-[10px] text-text-muted">{i18n.m.tracker.funnel.timeToApply}</div>
          <div class="font-mono tabular-nums text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            {fmtTimeToApply(insights.shortlist.medianTimeToApplyHours)}
          </div>
        </div>
        <div>
          <div class="text-[10px] text-text-muted">{i18n.m.tracker.funnel.droppedAfterSave}</div>
          <div class="font-mono tabular-nums text-xs font-semibold text-rose-700 dark:text-rose-400">
            {insights.shortlist.everSavedCount > 0 ? `${insights.shortlist.savedToSkippedRate}%` : '—'}
            {#if insights.shortlist.savedToSkippedCount > 0}
              <span class="text-[10px] font-normal text-text-muted">
                ({insights.shortlist.savedToSkippedCount})
              </span>
            {/if}
          </div>
        </div>
      </div>
    </div>

    <div class="rounded-card border border-border-subtle bg-surface p-3.5">
      <div class="mb-2 flex items-center justify-between">
        <h3 class="text-xs font-semibold text-primary">{i18n.m.tracker.funnel.salaryTitle}</h3>
        <span class="font-mono text-[10.5px] text-text-muted">{i18n.m.tracker.funnel.salarySub}</span>
      </div>

      <SalaryComparisonChart comparison={insights.salaryComparison} />
    </div>

    <div class="flex min-h-0 flex-1 flex-col gap-3 rounded-card border border-border-subtle bg-surface p-3.5">
      <div class="flex items-center justify-between">
        <h3 class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Ban class="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
          <span>{i18n.m.tracker.funnel.topSkippedTitle}</span>
        </h3>
        <span class="text-[10.5px] text-text-muted">{i18n.m.tracker.funnel.topSkippedHint}</span>
      </div>

      <div class="min-h-0 flex-1 space-y-3 overflow-y-auto">
        <div>
          <p class="mb-1.5 text-[10.5px] font-medium uppercase tracking-wider text-text-muted">
            {i18n.m.tracker.funnel.tagsHeading}
          </p>
          {#if insights.topSkippedTags.length === 0}
            <p class="text-[11px] text-text-muted">{i18n.m.tracker.funnel.notEnoughSkips}</p>
          {:else}
            <div class="flex flex-wrap gap-1.5">
              {#each insights.topSkippedTags as item (item.tag)}
                <button
                  type="button"
                  disabled={nudgeBusy}
                  onclick={() =>
                    onAddExcludedKeyword({
                      kind: 'tag',
                      value: item.tag,
                      count: item.count,
                      reasonLabel: 'часті скіпи'
                    })}
                  title={i18n.fmt(i18n.m.tracker.funnel.hideTagTitle, { tag: item.tag })}
                  class="inline-flex h-6 items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 text-[11px] font-medium text-primary transition-colors hover:border-rose-400 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                >
                  <TechIcon tag={item.tag} size="xs" />
                  <span>{item.tag}</span>
                  <span class="font-mono tabular-nums text-[10px] text-rose-700 dark:text-rose-300">×{item.count}</span>
                  <EyeOff class="h-2.5 w-2.5 text-text-muted" />
                </button>
              {/each}
            </div>
          {/if}
        </div>

        <div>
          <p class="mb-1.5 text-[10.5px] font-medium uppercase tracking-wider text-text-muted">
            {i18n.m.tracker.funnel.companiesHeading}
          </p>
          {#if insights.topSkippedCompanies.length === 0}
            <p class="text-[11px] text-text-muted">{i18n.m.tracker.funnel.notEnoughSkips}</p>
          {:else}
            <div class="space-y-1">
              {#each insights.topSkippedCompanies as item (item.company)}
                <div class="flex items-center justify-between rounded-control border border-border-subtle/70 bg-canvas/60 px-2.5 py-1 text-[11px]">
                  <span class="truncate text-primary">{item.company}</span>
                  <span class="flex items-center gap-2">
                    <span class="font-mono tabular-nums text-rose-700 dark:text-rose-400">×{item.count}</span>
                    <button
                      type="button"
                      disabled={nudgeBusy}
                      onclick={() =>
                        onAddExcludedKeyword({
                          kind: 'company',
                          value: item.company,
                          count: item.count,
                          reasonLabel: 'скіпи компанії'
                        })}
                      title={i18n.fmt(i18n.m.tracker.funnel.hideCompanyTitle, { company: item.company })}
                      class="inline-flex items-center gap-1 rounded border border-border-subtle px-1.5 py-0.5 text-[10px] text-secondary hover:border-accent hover:text-accent cursor-pointer"
                    >
                      <EyeOff class="h-2.5 w-2.5" />
                      <span>{i18n.m.tracker.overview.hideBtn}</span>
                    </button>
                  </span>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      </div>
    </div>
  </div>
</div>
