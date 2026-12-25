<script lang="ts">
  import type { SkipNudge, TrackerBentoInsights } from '@jobfeed/shared';
  import { Ban, EyeOff, TrendingUp } from 'lucide-svelte';

  interface Props {
    insights: TrackerBentoInsights;
    nudgeBusy?: boolean;
    onAddExcludedKeyword: (nudge: SkipNudge) => void;
  }

  let { insights, nudgeBusy = false, onAddExcludedKeyword }: Props = $props();

  const maxFunnel = $derived(Math.max(1, insights.funnel[0]?.count ?? 1));
  const salaryMax = $derived(
    Math.max(
      1,
      insights.salaryComparison.appliedMedianUsd ?? 0,
      insights.salaryComparison.savedMedianUsd ?? 0,
      insights.salaryComparison.skippedMedianUsd ?? 0
    )
  );

  const salaryRows = $derived([
    {
      id: 'applied',
      label: 'Подані вакансії',
      value: insights.salaryComparison.appliedMedianUsd,
      samples: insights.salaryComparison.appliedSamples,
      barClass: 'bg-accent'
    },
    {
      id: 'saved',
      label: 'Збережені',
      value: insights.salaryComparison.savedMedianUsd,
      samples: insights.salaryComparison.savedSamples,
      barClass: 'bg-sky-400'
    },
    {
      id: 'skipped',
      label: 'Скіпнуті',
      value: insights.salaryComparison.skippedMedianUsd,
      samples: insights.salaryComparison.skippedSamples,
      barClass: 'bg-rose-400/80'
    }
  ]);

  function fmtUsd(val: number | null): string {
    if (val === null) return '—';
    return `$${val.toLocaleString('en-US')}`;
  }
</script>

<div class="tracker-funnel grid grid-cols-1 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
  <!-- Left column (7 cols): Full Cascade Funnel + Role Conversion -->
  <div class="flex flex-col gap-3 lg:col-span-7 lg:min-h-0">
    <div class="rounded-card border border-border-subtle bg-surface p-3.5">
      <div class="mb-2.5 flex items-center justify-between">
        <h3 class="text-xs font-semibold text-primary">Каскадна воронка (включно зі скіпами)</h3>
        <span class="font-mono tabular-nums text-[11px] text-text-muted">
          Скіпів: <strong class="text-rose-400">{insights.totalSkipped}</strong> · Відмов:
          <strong class="text-secondary">{insights.totalRejected}</strong>
        </span>
      </div>

      <div class="space-y-2">
        {#each insights.funnel as stage (stage.id)}
          <div class="grid grid-cols-[136px_1fr_92px] items-center gap-2.5 text-[11px]">
            <span class="truncate font-medium text-secondary">{stage.label}</span>
            <div class="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                class="h-full rounded-full transition-all duration-300 {stage.id === 'offer' ? 'bg-emerald-400' : stage.id === 'interview' ? 'bg-amber-400' : stage.id === 'applied' ? 'bg-accent' : stage.id === 'saved' ? 'bg-sky-400' : 'bg-zinc-500'}"
                style="width: {Math.max(stage.count > 0 ? 4 : 0, Math.round((stage.count / maxFunnel) * 100))}%"
              ></div>
            </div>
            <span class="text-right font-mono tabular-nums text-primary">
              {stage.count}
              <span class="text-[10px] text-text-muted">
                ({stage.conversionFromPrev ?? stage.shareOfDiscovered}%)
              </span>
            </span>
          </div>
        {/each}
      </div>
    </div>

    <div class="flex min-h-0 flex-1 flex-col rounded-card border border-border-subtle bg-surface p-3.5">
      <div class="mb-2 flex items-center justify-between">
        <h3 class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <TrendingUp class="h-3.5 w-3.5 text-accent" />
          <span>Конверсія за типами ролей</span>
        </h3>
        <span class="text-[10.5px] text-text-muted">Подано → Співбесіда</span>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <table class="w-full border-collapse text-left text-[11px]">
          <thead class="sticky top-0 bg-surface text-[10px] uppercase tracking-wider text-text-muted">
            <tr class="border-b border-border-subtle">
              <th class="py-1.5 font-medium">Роль / Стек</th>
              <th class="py-1.5 text-right font-medium">Усього</th>
              <th class="py-1.5 text-right font-medium">Скіп</th>
              <th class="py-1.5 text-right font-medium">Подано</th>
              <th class="py-1.5 text-right font-medium">Інтервʼю</th>
              <th class="py-1.5 text-right font-medium">Медіана ЗП</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border-subtle/60">
            {#each insights.roleConversion as role (role.id)}
              <tr class="hover:bg-surface-hover/50">
                <td class="py-1.5 font-medium text-primary">{role.label}</td>
                <td class="py-1.5 text-right font-mono tabular-nums text-secondary">{role.total}</td>
                <td class="py-1.5 text-right font-mono tabular-nums text-rose-400">{role.skipped}</td>
                <td class="py-1.5 text-right font-mono tabular-nums text-accent">{role.applied}</td>
                <td class="py-1.5 text-right font-mono tabular-nums text-amber-400">
                  {role.interviews}
                  {#if role.applied > 0}
                    <span class="text-[10px] text-text-muted">({role.interviewRate}%)</span>
                  {/if}
                </td>
                <td class="py-1.5 text-right font-mono tabular-nums text-emerald-400">
                  {fmtUsd(role.medianSalaryUsd)}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- Right column (5 cols): Response Speed + Salary Comparison + Top Skipped Tags & Companies -->
  <div class="flex flex-col gap-3 lg:col-span-5 lg:min-h-0">
    <div class="grid grid-cols-3 gap-2">
      <div class="rounded-card border border-border-subtle bg-surface px-3 py-2">
        <div class="text-[10px] text-text-muted">Відповідь (мед.)</div>
        <div class="mt-0.5 font-mono tabular-nums text-sm font-semibold text-emerald-400">
          {insights.medianResponseDays !== null ? `${insights.medianResponseDays} дн.` : '—'}
        </div>
      </div>
      <div class="rounded-card border border-border-subtle bg-surface px-3 py-2">
        <div class="text-[10px] text-text-muted">Очікують зараз</div>
        <div class="mt-0.5 font-mono tabular-nums text-sm font-semibold text-amber-400">
          {insights.avgActiveWaitDays !== null ? `~${insights.avgActiveWaitDays} дн.` : '—'}
        </div>
      </div>
      <div class="rounded-card border border-border-subtle bg-surface px-3 py-2">
        <div class="text-[10px] text-text-muted">Ігнор-рейт</div>
        <div class="mt-0.5 font-mono tabular-nums text-sm font-semibold text-orange-400">
          {insights.ghostingRate}%
          <span class="text-[10px] font-normal text-text-muted">({insights.ghostingCount})</span>
        </div>
      </div>
    </div>

    <div class="rounded-card border border-border-subtle bg-surface p-3.5">
      <div class="mb-2.5 flex items-center justify-between">
        <h3 class="text-xs font-semibold text-primary">ЗП: Подані vs Скіпнуті</h3>
        <span class="font-mono text-[10.5px] text-text-muted">Медіана USD</span>
      </div>

      <div class="space-y-2.5">
        {#each salaryRows as row (row.id)}
          <div class="space-y-1">
            <div class="flex items-center justify-between text-[11px]">
              <span class="text-secondary">{row.label}</span>
              <span class="font-mono tabular-nums text-primary">
                {fmtUsd(row.value)}
                <span class="text-[10px] text-text-muted">· n={row.samples}</span>
              </span>
            </div>
            <div class="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                class="h-full rounded-full {row.barClass}"
                style="width: {row.value ? Math.max(8, Math.round((row.value / salaryMax) * 100)) : 0}%"
              ></div>
            </div>
          </div>
        {/each}
      </div>
    </div>

    <div class="flex min-h-0 flex-1 flex-col gap-3 rounded-card border border-border-subtle bg-surface p-3.5">
      <div class="flex items-center justify-between">
        <h3 class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Ban class="h-3.5 w-3.5 text-rose-400" />
          <span>Найчастіше скіпаються</span>
        </h3>
        <span class="text-[10.5px] text-text-muted">Клік → не показувати у стрічці</span>
      </div>

      <div class="min-h-0 flex-1 space-y-3 overflow-y-auto">
        <div>
          <p class="mb-1.5 text-[10.5px] font-medium uppercase tracking-wider text-text-muted">
            Теги
          </p>
          {#if insights.topSkippedTags.length === 0}
            <p class="text-[11px] text-text-muted">Недостатньо скіпів</p>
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
                  title="Не показувати вакансії з тегом «{item.tag}» у стрічці"
                  class="inline-flex h-6 items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 text-[11px] font-medium text-primary transition-colors hover:border-rose-400 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                >
                  <span>{item.tag}</span>
                  <span class="font-mono tabular-nums text-[10px] text-rose-300">×{item.count}</span>
                  <EyeOff class="h-2.5 w-2.5 text-text-muted" />
                </button>
              {/each}
            </div>
          {/if}
        </div>

        <div>
          <p class="mb-1.5 text-[10.5px] font-medium uppercase tracking-wider text-text-muted">
            Компанії
          </p>
          {#if insights.topSkippedCompanies.length === 0}
            <p class="text-[11px] text-text-muted">Недостатньо скіпів</p>
          {:else}
            <div class="space-y-1">
              {#each insights.topSkippedCompanies as item (item.company)}
                <div class="flex items-center justify-between rounded-control border border-border-subtle/70 bg-canvas/60 px-2.5 py-1 text-[11px]">
                  <span class="truncate text-primary">{item.company}</span>
                  <span class="flex items-center gap-2">
                    <span class="font-mono tabular-nums text-rose-400">×{item.count}</span>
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
                      title="Не показувати вакансії компанії «{item.company}» у стрічці"
                      class="inline-flex items-center gap-1 rounded border border-border-subtle px-1.5 py-0.5 text-[10px] text-secondary hover:border-accent hover:text-accent cursor-pointer"
                    >
                      <EyeOff class="h-2.5 w-2.5" />
                      <span>Не показувати</span>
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
