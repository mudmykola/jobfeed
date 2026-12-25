<script lang="ts">
  import {
    getSourceConfig,
    type MarketInsights,
    type TrackerBentoInsights
  } from '@jobfeed/shared';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';

  interface Props {
    insights: TrackerBentoInsights;
    marketInsights: MarketInsights;
  }

  let { insights, marketInsights }: Props = $props();

  const sourceRows = $derived(
    insights.sourceQuality.map((item) => ({
      ...item,
      name: getSourceConfig(item.source).name
    }))
  );

  const topStacks = $derived(marketInsights.stacks.slice(0, 10));

  function fmtUsd(val: number | null): string {
    if (val === null) return '—';
    return `$${val.toLocaleString('en-US')}`;
  }
</script>

<div class="tracker-sources grid grid-cols-1 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
  <!-- Left (7 cols): Source Signal/Noise & Conversion Matrix -->
  <div class="flex flex-col rounded-card border border-border-subtle bg-surface p-3.5 lg:col-span-7 lg:min-h-0">
    <div class="mb-2.5 flex items-center justify-between">
      <div>
        <h3 class="text-xs font-semibold text-primary">Ефективність джерел (Сигнал vs Шум)</h3>
        <p class="text-[11px] text-text-muted">
          Сигнал — збережені й подані; Шум — скіпнуті від загальної кількості опрацьованих
        </p>
      </div>
    </div>

    <div class="min-h-0 flex-1 overflow-auto">
      <table class="w-full border-collapse text-left text-[11px]">
        <thead class="sticky top-0 bg-surface text-[10px] uppercase tracking-wider text-text-muted">
          <tr class="border-b border-border-subtle">
            <th class="py-1.5 font-medium">Джерело</th>
            <th class="py-1.5 text-right font-medium">Усього</th>
            <th class="py-1.5 text-right font-medium">Сигнал</th>
            <th class="py-1.5 text-right font-medium">Шум</th>
            <th class="py-1.5 text-right font-medium" title="Вакансії з red-flags (гемблінг/скам, Lead, мова)">Щити</th>
            <th class="py-1.5 text-right font-medium">Подано</th>
            <th class="py-1.5 text-right font-medium">Інтервʼю</th>
            <th class="py-1.5 text-right font-medium">Ігнор / Відп.</th>
            <th class="py-1.5 text-right font-medium">Медіана ЗП</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle/60">
          {#each sourceRows as row (row.source)}
            <tr class="hover:bg-surface-hover/50">
              <td class="py-2">
                <div class="flex items-center gap-2">
                  <SourceLogo source={row.source} size="sm" />
                  <div class="min-w-0">
                    <div class="font-medium text-primary">{row.name}</div>
                    <div class="mt-0.5 flex h-1 w-24 overflow-hidden rounded-full bg-muted">
                      <div class="h-full bg-emerald-400" style="width: {row.signalRate}%"></div>
                      <div class="h-full bg-rose-400/80" style="width: {row.noiseRate}%"></div>
                    </div>
                  </div>
                </div>
              </td>
              <td class="py-2 text-right font-mono tabular-nums text-secondary">{row.total}</td>
              <td class="py-2 text-right font-mono tabular-nums text-emerald-400">
                {row.signalRate}%
                <span class="text-[10px] text-text-muted">({row.relevantCount})</span>
              </td>
              <td class="py-2 text-right font-mono tabular-nums text-rose-400">
                {row.noiseRate}%
                <span class="text-[10px] text-text-muted">({row.skippedCount})</span>
              </td>
              <td class="py-2 text-right font-mono tabular-nums">
                {#if (row.shieldedCount ?? 0) > 0}
                  <span class="text-amber-300">{row.shieldedCount}</span>
                {:else}
                  <span class="text-text-muted">0</span>
                {/if}
              </td>
              <td class="py-2 text-right font-mono tabular-nums text-accent">{row.applied}</td>
              <td class="py-2 text-right font-mono tabular-nums text-amber-400">{row.interviews}</td>
              <td class="py-2 text-right font-mono tabular-nums">
                {#if row.ghostingRate > 0}
                  <span class="text-orange-400">{row.ghostingRate}%</span>
                {:else}
                  <span class="text-text-muted">0%</span>
                {/if}
                <span class="text-text-muted"> / </span>
                {#if row.medianResponseDays !== null}
                  <span class="text-emerald-400">{row.medianResponseDays}д</span>
                {:else}
                  <span class="text-text-muted">—</span>
                {/if}
              </td>
              <td class="py-2 text-right font-mono tabular-nums text-primary">
                {fmtUsd(row.medianSalaryUsd)}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  <!-- Right (5 cols): Top Stack Demand & Salary -->
  <div class="flex flex-col rounded-card border border-border-subtle bg-surface p-3.5 lg:col-span-5 lg:min-h-0">
    <div class="mb-2.5 flex items-center justify-between">
      <div>
        <h3 class="text-xs font-semibold text-primary">Попит по стеках ринку</h3>
        <p class="text-[11px] text-text-muted">Топ-10 технологій за поточний період</p>
      </div>
      <span class="font-mono tabular-nums text-[10.5px] text-text-muted">
        {marketInsights.totalInSlice} актуал.
      </span>
    </div>

    <div class="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
      {#if topStacks.length === 0}
        <p class="py-6 text-center text-xs text-text-muted">Недостатньо даних за вибраний період</p>
      {:else}
        {#each topStacks as stack (stack.skill)}
          <div class="space-y-1">
            <div class="flex items-center justify-between gap-2 text-[11px]">
              <span class="inline-flex items-center gap-1.5 truncate font-medium text-primary">
                <span>{stack.skill}</span>
                {#if stack.isProfileSkill}
                  <span class="rounded bg-emerald-500/15 px-1 py-0.2 text-[9.5px] font-medium text-emerald-400">
                    Мій стек
                  </span>
                {/if}
              </span>
              <span class="shrink-0 font-mono tabular-nums text-secondary">
                {stack.count} ({stack.percent}%)
                {#if stack.medianSalaryUsd}
                  <span class="ml-1 text-emerald-400">{fmtUsd(stack.medianSalaryUsd)}</span>
                {/if}
              </span>
            </div>
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                class="h-full rounded-full {stack.isProfileSkill ? 'bg-emerald-400/85' : 'bg-accent/75'}"
                style="width: {Math.max(5, stack.percent)}%"
              ></div>
            </div>
          </div>
        {/each}
      {/if}
    </div>
  </div>
</div>
