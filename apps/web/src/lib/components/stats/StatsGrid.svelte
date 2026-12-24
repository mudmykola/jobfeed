<script lang="ts">
  import { SOURCE_CONFIGS, SOURCE_SLUGS, type JobsStats } from '@jobfeed/shared';
  import { formatRelativeDate } from '$lib/utils/format/formatDate';
  import Card from '$lib/components/ui/card/Card.svelte';
  import StatCard from './StatCard.svelte';

  interface Props {
    stats: JobsStats;
    activeSourcesCount: number;
    sourcesCount: number;
  }

  let { stats, activeSourcesCount, sourcesCount }: Props = $props();
</script>

<section class="stats-grid grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Статистика агрегатора">
  <StatCard
    label="Усього вакансій"
    value={stats.total}
    hint={`+${stats.addedLast24h} за 24г`}
  />

  <Card padding="sm" class="stats-grid__sources-card flex flex-col justify-between gap-2">
    <div class="stats-grid__sources-header flex items-center justify-between">
      <span class="stats-grid__sources-label text-xs font-medium text-secondary">По джерелах</span>
      <span class="stats-grid__sources-count font-mono tabular-nums text-[11px] text-text-muted">
        {activeSourcesCount}/{sourcesCount} акт.
      </span>
    </div>
    <div class="stats-grid__sources-list grid grid-cols-2 gap-x-3 gap-y-1">
      {#each SOURCE_SLUGS as slug}
        <div class="stats-grid__source-item stats-grid__source-item--{slug} flex items-center justify-between text-xs">
          <span class="stats-grid__source-name inline-flex items-center gap-1.5 text-secondary">
            <span
              class="stats-grid__source-dot h-2 w-2 rounded-full"
              style="background-color: {SOURCE_CONFIGS[slug].colorVar}"
              aria-hidden="true"
            ></span>
            {SOURCE_CONFIGS[slug].name}
          </span>
          <span class="stats-grid__source-value font-mono tabular-nums font-medium text-primary">
            {stats.bySource[slug]}
          </span>
        </div>
      {/each}
    </div>
  </Card>

  <StatCard
    label="Збережено"
    value={stats.savedCount}
    hint="для відгуку"
  />

  <StatCard
    label="Статус Worker / D1"
    value={`${stats.dbLatencyMs} ms`}
    hint={stats.lastRunAt ? `синхр. ${formatRelativeDate(stats.lastRunAt)}` : 'очікує запуску'}
  >
    {#snippet extra()}
      <span class="stats-grid__worker-badge inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-mono text-emerald-400">
        <span class="stats-grid__worker-dot h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
        {stats.lastRunStatus ?? 'ready'}
      </span>
    {/snippet}
  </StatCard>
</section>
