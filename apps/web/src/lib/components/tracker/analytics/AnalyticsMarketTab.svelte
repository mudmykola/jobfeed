<script lang="ts">
  import {
    SOURCE_CONFIGS,
    type AnalyticsWorkFormat,
    type MarketInsights
  } from '@jobfeed/shared';
  import {
    Building2,
    Calendar,
    ChevronDown,
    ExternalLink,
    Globe2,
    GraduationCap
  } from 'lucide-svelte';

  interface Props {
    insights: MarketInsights;
  }

  let { insights }: Props = $props();

  let companiesOpen = $state(false);

  const FORMAT_COLORS: Record<AnalyticsWorkFormat, string> = {
    remote: '#10b981',
    hybrid: '#38bdf8',
    office: '#f59e0b',
    unknown: '#52525b'
  };

  // Pure SVG Donut chart segments (stroke-dasharray around circumference)
  const donutSegments = $derived.by(() => {
    const r = 34;
    const c = 2 * Math.PI * r;
    const total = Math.max(
      1,
      insights.workFormats.reduce((acc, f) => acc + f.count, 0)
    );
    let offset = 0;

    return insights.workFormats.map((item) => {
      const length = (item.count / total) * c;
      const seg = {
        ...item,
        color: FORMAT_COLORS[item.format],
        dasharray: `${length.toFixed(2)} ${(c - length).toFixed(2)}`,
        dashoffset: (-offset).toFixed(2)
      };
      offset += length;
      return seg;
    });
  });

  const remoteShare = $derived(
    insights.workFormats.find((f) => f.format === 'remote')?.percent ?? 0
  );

  const maxExpCount = $derived(Math.max(1, ...insights.experience.map((e) => e.count)));
  const maxDailyCount = $derived(Math.max(1, ...insights.dailyVolume.map((d) => d.count)));
  const total14d = $derived(insights.dailyVolume.reduce((acc, d) => acc + d.count, 0));

  function formatCompactUsd(val: number | null): string {
    if (val === null) return '—';
    if (val >= 1000) {
      const k = val / 1000;
      return `$${Number.isInteger(k) ? k : k.toFixed(1)}k`;
    }
    return `$${val}`;
  }
</script>

<div class="analytics-market space-y-3">
  <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
    <!-- Work Format Donut -->
    <div class="analytics-market__card rounded-card border border-border-subtle bg-canvas/50 p-3.5 space-y-3">
      <div class="flex items-center justify-between text-xs">
        <span class="inline-flex items-center gap-1.5 font-medium text-primary">
          <Globe2 class="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          Формат роботи
        </span>
        <span class="font-mono tabular-nums text-[11px] text-text-muted">
          {insights.totalInSlice} вак.
        </span>
      </div>

      {#if insights.workFormats.length === 0}
        <p class="py-4 text-center text-xs text-text-muted">Немає даних для відображення.</p>
      {:else}
        <div class="flex items-center gap-5">
          <div class="relative h-24 w-24 shrink-0">
            <svg viewBox="0 0 88 88" class="h-full w-full -rotate-90" aria-hidden="true">
              <circle
                cx="44"
                cy="44"
                r="34"
                fill="none"
                stroke="var(--bg-muted)"
                stroke-width="10"
              />
              {#each donutSegments as seg (seg.format)}
                <circle
                  cx="44"
                  cy="44"
                  r="34"
                  fill="none"
                  stroke={seg.color}
                  stroke-width="10"
                  stroke-dasharray={seg.dasharray}
                  stroke-dashoffset={seg.dashoffset}
                />
              {/each}
            </svg>
            <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span class="font-mono tabular-nums text-sm font-semibold text-primary">
                {remoteShare}%
              </span>
              <span class="text-[9px] uppercase tracking-wider text-text-muted">remote</span>
            </div>
          </div>

          <div class="flex-1 space-y-1.5">
            {#each donutSegments as seg (seg.format)}
              <div class="flex items-center justify-between text-xs">
                <span class="inline-flex items-center gap-2 text-secondary">
                  <span
                    class="h-2 w-2 rounded-full"
                    style="background-color: {seg.color}"
                    aria-hidden="true"
                  ></span>
                  {seg.label}
                </span>
                <span class="font-mono tabular-nums text-primary">
                  {seg.count}
                  <span class="text-[10px] text-text-muted">({seg.percent}%)</span>
                </span>
              </div>
            {/each}
          </div>
        </div>
      {/if}
    </div>

    <!-- Experience vs Salary -->
    <div class="analytics-market__card rounded-card border border-border-subtle bg-canvas/50 p-3.5 space-y-3">
      <div class="flex items-center justify-between text-xs">
        <span class="inline-flex items-center gap-1.5 font-medium text-primary">
          <GraduationCap class="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          Досвід і медіана ЗП
        </span>
        <span class="font-mono text-[10px] text-text-muted">роки / USD</span>
      </div>

      <div class="space-y-2">
        {#each insights.experience as bucket (bucket.id)}
          <div class="space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span class="font-mono text-[11px] font-medium text-primary">{bucket.label}</span>
              <div class="flex items-center gap-2 font-mono tabular-nums text-[11px]">
                <span class="text-secondary">
                  {bucket.count} <span class="text-[10px] text-text-muted">({bucket.percent}%)</span>
                </span>
                <span class="w-16 text-right font-medium {bucket.medianSalaryUsd !== null ? 'text-salary-text' : 'text-text-muted'}">
                  {formatCompactUsd(bucket.medianSalaryUsd)}
                </span>
              </div>
            </div>
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                class="h-full rounded-full bg-accent/80 transition-all"
                style="width: {bucket.count > 0 ? Math.max(5, Math.round((bucket.count / maxExpCount) * 100)) : 0}%"
              ></div>
            </div>
          </div>
        {/each}
      </div>
    </div>
  </div>

  <!-- 14-day Market Activity Bar Chart -->
  <div class="analytics-market__timeline rounded-card border border-border-subtle bg-canvas/50 p-3.5 space-y-2.5">
    <div class="flex items-center justify-between text-xs">
      <span class="inline-flex items-center gap-1.5 font-medium text-primary">
        <Calendar class="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
        Активність ринку за 14 днів
      </span>
      <span class="font-mono tabular-nums text-[11px] text-text-muted">
        усього {total14d} вак.
      </span>
    </div>

    <div class="grid h-28 grid-cols-14 items-end gap-1 pt-2">
      {#each insights.dailyVolume as day (day.dateKey)}
        <div
          class="group flex h-full flex-col items-center justify-end gap-1"
          title={`${day.label} (${day.weekday}): ${day.count} вак.`}
        >
          <span
            class="font-mono tabular-nums text-[9px] transition-opacity {day.count > 0
              ? 'text-secondary opacity-85 group-hover:opacity-100'
              : 'opacity-0'}"
          >
            {day.count}
          </span>
          <div class="flex h-14 w-full items-end rounded-t-sm bg-muted/40">
            <div
              class="w-full rounded-t-sm transition-all duration-150 {day.count > 0
                ? 'bg-sky-400/80 group-hover:bg-accent'
                : 'bg-transparent'}"
              style="height: {day.count > 0 ? Math.max(12, Math.round((day.count / maxDailyCount) * 100)) : 0}%"
            ></div>
          </div>
          <span class="font-mono text-[9px] text-text-muted">{day.weekday}</span>
        </div>
      {/each}
    </div>
  </div>

  <!-- Accordion: Top Hiring Companies -->
  {#if insights.topCompanies.length > 0}
    <div class="analytics-accordion overflow-hidden rounded-card border border-border-subtle bg-canvas/50">
      <button
        type="button"
        aria-expanded={companiesOpen}
        onclick={() => (companiesOpen = !companiesOpen)}
        class="analytics-accordion__trigger flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-primary transition-colors hover:bg-surface-hover cursor-pointer"
      >
        <span class="inline-flex items-center gap-2">
          <Building2 class="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Топ компаній за активністю</span>
          <span class="rounded bg-muted px-1.5 py-0.5 font-mono tabular-nums text-[10px] text-text-muted">
            {insights.topCompanies.length}
          </span>
        </span>
        <ChevronDown
          class="h-4 w-4 text-text-muted transition-transform duration-150 {companiesOpen ? 'rotate-180' : ''}"
          aria-hidden="true"
        />
      </button>

      {#if companiesOpen}
        <div class="divide-y divide-border-subtle/70 border-t border-border-subtle">
          {#each insights.topCompanies as comp (comp.company)}
            <a
              href={`/?q=${encodeURIComponent(comp.company)}`}
              class="group flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs transition-colors hover:bg-surface-hover"
            >
              <span class="inline-flex items-center gap-2 font-medium text-primary group-hover:text-accent">
                <span>{comp.company}</span>
                <span class="inline-flex items-center gap-1">
                  {#each comp.sources as slug (slug)}
                    <span
                      class="h-1.5 w-1.5 rounded-full"
                      style="background-color: {SOURCE_CONFIGS[slug].colorVar}"
                      title={SOURCE_CONFIGS[slug].name}
                    ></span>
                  {/each}
                </span>
              </span>

              <span class="inline-flex items-center gap-3 font-mono tabular-nums text-[11px]">
                {#if comp.medianSalaryUsd !== null}
                  <span class="text-salary-text">med {formatCompactUsd(comp.medianSalaryUsd)}</span>
                {/if}
                <span class="text-secondary">{comp.count} вак.</span>
                <ExternalLink class="h-3 w-3 text-text-muted group-hover:text-accent" aria-hidden="true" />
              </span>
            </a>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>
