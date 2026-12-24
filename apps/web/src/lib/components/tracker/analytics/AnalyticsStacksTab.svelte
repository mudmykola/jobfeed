<script lang="ts">
  import {
    SOURCE_CONFIGS,
    SOURCE_SLUGS,
    type MarketInsights,
    type SourceSlug,
    type StackMarketStat
  } from '@jobfeed/shared';
  import { ChevronDown, ExternalLink, Layers, Link2, Sparkles } from 'lucide-svelte';
  import SourceLogo from '$lib/components/ui/source/SourceLogo.svelte';

  interface Props {
    insights: MarketInsights;
  }

  let { insights }: Props = $props();

  let expandedSkill = $state<string | null>(null);
  let pairsOpen = $state(false);

  const maxStackCount = $derived(Math.max(1, ...insights.stacks.map((s) => s.count)));

  function toggleSkill(skill: string) {
    expandedSkill = expandedSkill === skill ? null : skill;
  }

  function formatUsd(val: number | null): string {
    if (val === null) return '—';
    return `$${val.toLocaleString('uk-UA')}`;
  }

  function formatCompactUsd(val: number | null): string {
    if (val === null) return '—';
    if (val >= 1000) {
      const k = val / 1000;
      return `$${Number.isInteger(k) ? k : k.toFixed(1)}k`;
    }
    return `$${val}`;
  }

  function getSkillSources(item: StackMarketStat): Array<{ slug: SourceSlug; count: number }> {
    return SOURCE_SLUGS.map((slug) => ({ slug, count: item.bySource[slug] ?? 0 })).filter(
      (entry) => entry.count > 0
    );
  }
</script>

<div class="analytics-stacks space-y-3">
  {#if insights.stacks.length === 0}
    <div class="rounded-card border border-dashed border-border-subtle bg-canvas/50 p-6 text-center text-xs text-text-muted">
      Немає вакансій із тегами в обраному зрізі. Спробуй розширити фільтри періоду або джерела.
    </div>
  {:else}
    <div class="analytics-stacks__list overflow-hidden rounded-card border border-border-subtle bg-canvas/50">
      <div class="analytics-stacks__header flex items-center justify-between border-b border-border-subtle bg-surface/60 px-3.5 py-2 text-[11px] font-medium text-secondary">
        <span class="inline-flex items-center gap-1.5">
          <Layers class="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          Топ технологій у вибірці ({insights.totalInSlice} вак.)
        </span>
        <span class="hidden font-mono text-[10px] text-text-muted sm:inline">
          клік по рядку — деталі стеку
        </span>
      </div>

      <div class="divide-y divide-border-subtle/70">
        {#each insights.stacks as item (item.skill)}
          <div class="analytics-stacks__item">
            <button
              type="button"
              aria-expanded={expandedSkill === item.skill}
              onclick={() => toggleSkill(item.skill)}
              class="analytics-stacks__row group flex w-full items-center gap-3 px-3.5 py-2 text-left transition-colors hover:bg-surface-hover cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
            >
              <span class="analytics-stacks__name flex w-28 shrink-0 items-center gap-1.5 text-xs font-medium text-primary sm:w-36">
                {#if item.isProfileSkill}
                  <Sparkles class="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                {/if}
                <span class="truncate">{item.skill}</span>
              </span>

              <div class="analytics-stacks__bar-wrap flex-1">
                <div class="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    class="h-full rounded-full transition-all duration-200 {item.isProfileSkill
                      ? 'bg-accent'
                      : 'bg-sky-400/75'}"
                    style="width: {Math.max(4, Math.round((item.count / maxStackCount) * 100))}%"
                  ></div>
                </div>
              </div>

              <span class="analytics-stacks__count w-16 shrink-0 text-right font-mono tabular-nums text-xs text-primary">
                {item.count}
                <span class="text-[10px] text-text-muted">({item.percent}%)</span>
              </span>

              <span
                class="analytics-stacks__salary hidden w-20 shrink-0 justify-end rounded-md border px-1.5 py-0.5 font-mono tabular-nums text-[11px] sm:inline-flex {item.medianSalaryUsd !== null
                  ? 'border-salary-border bg-salary-bg/45 text-salary-text'
                  : 'border-transparent text-text-muted'}"
                title={item.salarySamples > 0
                  ? `Медіана по ${item.salarySamples} вакансіях`
                  : 'Немає відкритих ЗП'}
              >
                {item.medianSalaryUsd !== null ? `med ${formatCompactUsd(item.medianSalaryUsd)}` : '—'}
              </span>

              <ChevronDown
                class="h-3.5 w-3.5 shrink-0 text-text-muted transition-transform duration-150 {expandedSkill === item.skill
                  ? 'rotate-180 text-primary'
                  : ''}"
                aria-hidden="true"
              />
            </button>

            {#if expandedSkill === item.skill}
              <div class="analytics-stacks__details flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle/60 bg-surface/75 px-3.5 py-2.5 text-xs">
                <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <div class="inline-flex items-center gap-1.5">
                    <span class="text-text-muted">Вилка P25–P75:</span>
                    <span class="font-mono tabular-nums font-medium text-salary-text">
                      {item.p25SalaryUsd !== null && item.p75SalaryUsd !== null
                        ? `${formatUsd(item.p25SalaryUsd)} – ${formatUsd(item.p75SalaryUsd)}`
                        : 'недостатньо ЗП'}
                    </span>
                    {#if item.salarySamples > 0}
                      <span class="font-mono text-[10px] text-text-muted">({item.salarySamples} з ЗП)</span>
                    {/if}
                  </div>

                  <div class="inline-flex items-center gap-1.5">
                    <span class="text-text-muted">Remote:</span>
                    <span class="font-mono tabular-nums font-medium text-primary">{item.remotePercent}%</span>
                  </div>

                  <div class="flex flex-wrap items-center gap-1.5">
                    {#each getSkillSources(item) as src (src.slug)}
                      <span
                        class="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono tabular-nums text-[10px] text-secondary"
                        title={SOURCE_CONFIGS[src.slug].name}
                      >
                        <SourceLogo source={src.slug} size="xs" />
                        <span>{src.count}</span>
                      </span>
                    {/each}
                  </div>
                </div>

                <a
                  href={`/?tags=${encodeURIComponent(item.skill)}`}
                  class="inline-flex items-center gap-1 rounded-control border border-accent/40 bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent transition-colors hover:bg-accent hover:text-white"
                >
                  <span>У стрічці</span>
                  <ExternalLink class="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            {/if}
          </div>
        {/each}
      </div>
    </div>

    <!-- Collapsible Accordion: Co-occurring Stack Pairs -->
    {#if insights.stackPairs.length > 0}
      <div class="analytics-accordion overflow-hidden rounded-card border border-border-subtle bg-canvas/50">
        <button
          type="button"
          aria-expanded={pairsOpen}
          onclick={() => (pairsOpen = !pairsOpen)}
          class="analytics-accordion__trigger flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-primary transition-colors hover:bg-surface-hover cursor-pointer"
        >
          <span class="inline-flex items-center gap-2">
            <Link2 class="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Пари технологій (що вимагають разом)</span>
            <span class="rounded bg-muted px-1.5 py-0.5 font-mono tabular-nums text-[10px] text-text-muted">
              {insights.stackPairs.length}
            </span>
          </span>
          <ChevronDown
            class="h-4 w-4 text-text-muted transition-transform duration-150 {pairsOpen ? 'rotate-180' : ''}"
            aria-hidden="true"
          />
        </button>

        {#if pairsOpen}
          <div class="analytics-accordion__body grid grid-cols-1 gap-2 border-t border-border-subtle p-3 sm:grid-cols-2 lg:grid-cols-4">
            {#each insights.stackPairs as pair (`${pair.left}-${pair.right}`)}
              <a
                href={`/?tags=${encodeURIComponent(`${pair.left},${pair.right}`)}&tagMode=all`}
                class="group flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface px-2.5 py-2 text-xs transition-colors hover:border-accent/50 hover:bg-surface-hover"
              >
                <span class="truncate font-medium text-primary group-hover:text-accent">
                  {pair.left} <span class="text-text-muted">+</span> {pair.right}
                </span>
                <span class="shrink-0 font-mono tabular-nums text-[11px] text-secondary">
                  {pair.count} <span class="text-[10px] text-text-muted">({pair.percent}%)</span>
                </span>
              </a>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</div>
