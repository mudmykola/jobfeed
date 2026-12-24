<script lang="ts">
  import { SOURCE_CONFIGS, type MarketInsights } from '@jobfeed/shared';
  import { BarChart3, DollarSign } from 'lucide-svelte';

  interface Props {
    insights: MarketInsights;
  }

  let { insights }: Props = $props();

  const quartiles = $derived(insights.quartiles);
  const maxBucketCount = $derived(Math.max(1, ...insights.salaryBuckets.map((b) => b.count)));
  const maxSourceMedian = $derived(
    Math.max(1, ...insights.bySource.map((s) => s.medianSalaryUsd ?? 0))
  );

  // Pure SVG Box / Range Plot geometry (Min - P25 - Median - P75 - Max)
  const boxPlot = $derived.by(() => {
    const q = quartiles;
    if (q.min === null || q.max === null || q.median === null) return null;
    const span = Math.max(1, q.max - q.min);
    const pad = 16;
    const width = 420;
    const usable = width - pad * 2;
    const xOf = (val: number) => Number((pad + ((val - q.min!) / span) * usable).toFixed(1));

    const minX = xOf(q.min);
    const p25X = xOf(q.p25 ?? q.min);
    const medX = xOf(q.median);
    const p75X = xOf(q.p75 ?? q.max);
    const maxX = xOf(q.max);

    return { width, minX, p25X, medX, p75X, maxX };
  });

  function formatUsd(val: number | null): string {
    if (val === null) return '—';
    return `$${val.toLocaleString('uk-UA')}`;
  }
</script>

<div class="analytics-salary space-y-3">
  {#if quartiles.samples === 0}
    <div class="rounded-card border border-dashed border-border-subtle bg-canvas/50 p-6 text-center text-xs text-text-muted">
      У поточному зрізі немає вакансій із відкритою зарплатою.
    </div>
  {:else}
    <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <!-- Card 1: Quartiles & Pure SVG Range/Box Plot -->
      <div class="analytics-salary__box rounded-card border border-border-subtle bg-canvas/50 p-3.5 space-y-3">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="inline-flex items-center gap-1.5 font-medium text-primary">
            <DollarSign class="h-3.5 w-3.5 text-salary-text" aria-hidden="true" />
            Квартилі зарплат (USD екв.)
          </span>
          <span class="font-mono tabular-nums text-[11px] text-text-muted">
            {quartiles.samples} з ЗП ({quartiles.disclosureRate}% ринку)
          </span>
        </div>

        <div class="grid grid-cols-3 gap-2">
          <div class="rounded-control border border-border-subtle bg-surface px-2.5 py-2">
            <div class="text-[10px] uppercase tracking-wider text-text-muted">P25 (нижній)</div>
            <div class="mt-0.5 font-mono tabular-nums text-base font-semibold text-primary">
              {formatUsd(quartiles.p25)}
            </div>
          </div>
          <div class="rounded-control border border-salary-border bg-salary-bg/45 px-2.5 py-2">
            <div class="text-[10px] uppercase tracking-wider text-salary-text/80">Медіана (P50)</div>
            <div class="mt-0.5 font-mono tabular-nums text-base font-semibold text-salary-text">
              {formatUsd(quartiles.median)}
            </div>
          </div>
          <div class="rounded-control border border-border-subtle bg-surface px-2.5 py-2">
            <div class="text-[10px] uppercase tracking-wider text-text-muted">P75 (верхній)</div>
            <div class="mt-0.5 font-mono tabular-nums text-base font-semibold text-primary">
              {formatUsd(quartiles.p75)}
            </div>
          </div>
        </div>

        {#if boxPlot}
          <div class="analytics-salary__plot pt-1">
            <svg
              viewBox="0 0 {boxPlot.width} 56"
              class="h-14 w-full overflow-visible"
              role="img"
              aria-label={`Діапазон зарплат від ${formatUsd(quartiles.min)} до ${formatUsd(quartiles.max)}, медіана ${formatUsd(quartiles.median)}`}
            >
              <!-- Whisker line Min -> Max -->
              <line
                x1={boxPlot.minX}
                y1="22"
                x2={boxPlot.maxX}
                y2="22"
                stroke="var(--border-strong)"
                stroke-width="2"
                stroke-linecap="round"
              />
              <!-- Min / Max end caps -->
              <line x1={boxPlot.minX} y1="15" x2={boxPlot.minX} y2="29" stroke="var(--text-muted)" stroke-width="2" />
              <line x1={boxPlot.maxX} y1="15" x2={boxPlot.maxX} y2="29" stroke="var(--text-muted)" stroke-width="2" />

              <!-- IQR box P25 -> P75 -->
              <rect
                x={boxPlot.p25X}
                y="11"
                width={Math.max(6, boxPlot.p75X - boxPlot.p25X)}
                height="22"
                rx="4"
                fill="rgba(34, 197, 94, 0.22)"
                stroke="var(--salary-text)"
                stroke-width="1.5"
              />

              <!-- Median line -->
              <line
                x1={boxPlot.medX}
                y1="8"
                x2={boxPlot.medX}
                y2="36"
                stroke="var(--salary-text)"
                stroke-width="2.5"
                stroke-linecap="round"
              />

              <!-- Bottom captions -->
              <text x={boxPlot.minX} y="50" text-anchor="start" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">
                min {formatUsd(quartiles.min)}
              </text>
              <text x={boxPlot.maxX} y="50" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">
                max {formatUsd(quartiles.max)}
              </text>
            </svg>
          </div>
        {/if}
      </div>

      <!-- Card 2: Pure SVG Salary Distribution Histogram -->
      <div class="analytics-salary__hist rounded-card border border-border-subtle bg-canvas/50 p-3.5 space-y-3">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="inline-flex items-center gap-1.5 font-medium text-primary">
            <BarChart3 class="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Розподіл по діапазонах
          </span>
          <span class="font-mono tabular-nums text-[11px] text-text-muted">USD / міс.</span>
        </div>

        <div class="grid h-36 grid-cols-5 items-end gap-2 pt-3">
          {#each insights.salaryBuckets as bucket (bucket.id)}
            <div class="flex h-full flex-col items-center justify-end gap-1.5">
              <span class="font-mono tabular-nums text-[11px] font-medium {bucket.count > 0 ? 'text-primary' : 'text-text-muted/60'}">
                {bucket.count}
              </span>
              <div class="flex h-20 w-full items-end rounded-t-md bg-muted/50 p-0.5">
                <div
                  class="w-full rounded-sm transition-all duration-200 {bucket.count > 0
                    ? 'bg-gradient-to-t from-emerald-600/80 to-emerald-400/90'
                    : 'bg-transparent'}"
                  style="height: {bucket.count > 0 ? Math.max(12, Math.round((bucket.count / maxBucketCount) * 100)) : 0}%"
                ></div>
              </div>
              <span class="truncate text-center font-mono text-[10px] text-secondary">
                {bucket.label}
              </span>
            </div>
          {/each}
        </div>
      </div>
    </div>

    <!-- Source Salary Comparison Table -->
    {#if insights.bySource.length > 0}
      <div class="analytics-salary__sources overflow-hidden rounded-card border border-border-subtle bg-canvas/50">
        <div class="flex items-center justify-between border-b border-border-subtle bg-surface/60 px-3.5 py-2 text-[11px] font-medium text-secondary">
          <span>Зарплати та прозорість по джерелах</span>
          <span class="font-mono text-[10px] text-text-muted">відкрита ЗП / медіана</span>
        </div>
        <div class="divide-y divide-border-subtle/70">
          {#each insights.bySource as src (src.source)}
            <div class="flex flex-wrap items-center gap-3 px-3.5 py-2 text-xs">
              <span class="inline-flex w-32 shrink-0 items-center gap-2 font-medium text-primary">
                <span
                  class="h-2 w-2 rounded-full"
                  style="background-color: {SOURCE_CONFIGS[src.source].colorVar}"
                ></span>
                {SOURCE_CONFIGS[src.source].name}
              </span>

              <div class="flex-1 min-w-[110px]">
                <div class="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    class="h-full rounded-full"
                    style="width: {src.medianSalaryUsd ? Math.max(8, Math.round((src.medianSalaryUsd / maxSourceMedian) * 100)) : 0}%; background-color: {SOURCE_CONFIGS[src.source].colorVar}"
                  ></div>
                </div>
              </div>

              <span class="w-24 shrink-0 text-right font-mono tabular-nums text-[11px] text-text-muted">
                {src.salarySamples}/{src.total} ({src.disclosureRate}%)
              </span>

              <span class="w-20 shrink-0 text-right font-mono tabular-nums font-semibold {src.medianSalaryUsd !== null ? 'text-salary-text' : 'text-text-muted'}">
                {formatUsd(src.medianSalaryUsd)}
              </span>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</div>
