<script lang="ts">
  import {
    SOURCE_CONFIGS,
    SOURCE_SLUGS,
    type AnalyticsPeriod,
    type AnalyticsSegment,
    type MarketInsights,
    type SourceSlug,
    type TrackerAnalytics
  } from '@jobfeed/shared';
  import { BarChart3, Filter, Globe2, Layers } from 'lucide-svelte';
  import AnalyticsFunnelTab from './AnalyticsFunnelTab.svelte';
  import AnalyticsMarketTab from './AnalyticsMarketTab.svelte';
  import AnalyticsSalaryTab from './AnalyticsSalaryTab.svelte';
  import AnalyticsStacksTab from './AnalyticsStacksTab.svelte';

  export type AnalyticsSubTab = 'stacks' | 'salary' | 'market' | 'funnel';

  interface Props {
    analytics: TrackerAnalytics;
    insights: MarketInsights;
    hasProfile: boolean;
    activeTab: AnalyticsSubTab;
    segment: AnalyticsSegment;
    source: SourceSlug | 'all';
    period: AnalyticsPeriod;
    onTabChange: (tab: AnalyticsSubTab) => void;
    onSegmentChange: (next: AnalyticsSegment) => void;
    onSourceChange: (next: SourceSlug | 'all') => void;
    onPeriodChange: (next: AnalyticsPeriod) => void;
  }

  let {
    analytics,
    insights,
    hasProfile,
    activeTab,
    segment,
    source,
    period,
    onTabChange,
    onSegmentChange,
    onSourceChange,
    onPeriodChange
  }: Props = $props();

  const SUB_TABS: ReadonlyArray<{ id: AnalyticsSubTab; label: string }> = [
    { id: 'stacks', label: 'Стеки та ЗП' },
    { id: 'salary', label: 'Зарплати' },
    { id: 'market', label: 'Ринок і формати' },
    { id: 'funnel', label: 'Воронка і Skill Gap' }
  ];

  function handleSegmentSelect(event: Event) {
    const val = (event.currentTarget as HTMLSelectElement).value as AnalyticsSegment;
    onSegmentChange(val);
  }

  function handleSourceSelect(event: Event) {
    const val = (event.currentTarget as HTMLSelectElement).value as SourceSlug | 'all';
    onSourceChange(val);
  }

  function handlePeriodSelect(event: Event) {
    const val = (event.currentTarget as HTMLSelectElement).value as AnalyticsPeriod;
    onPeriodChange(val);
  }
</script>

<section
  class="tracker-hub rounded-card border border-border-subtle bg-surface p-3.5 space-y-3.5"
  aria-label="Аналітичний центр ринку"
>
  <!-- Top Controls: Sub-tabs + Compact Dropdown Filters -->
  <div class="tracker-hub__toolbar flex flex-wrap items-center justify-between gap-2.5 border-b border-border-subtle pb-3">
    <div
      class="tracker-hub__tabs flex flex-wrap items-center gap-1 rounded-control border border-border-subtle bg-canvas p-1"
      role="tablist"
      aria-label="Розділи аналітики"
    >
      {#each SUB_TABS as tab (tab.id)}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          onclick={() => onTabChange(tab.id)}
          class="tracker-hub__tab inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 {activeTab === tab.id
            ? 'bg-accent text-white shadow-xs'
            : 'text-secondary hover:bg-surface-hover hover:text-primary'}"
        >
          {#if tab.id === 'stacks'}
            <Layers class="h-3.5 w-3.5" aria-hidden="true" />
          {:else if tab.id === 'salary'}
            <BarChart3 class="h-3.5 w-3.5" aria-hidden="true" />
          {:else if tab.id === 'market'}
            <Globe2 class="h-3.5 w-3.5" aria-hidden="true" />
          {:else}
            <Filter class="h-3.5 w-3.5" aria-hidden="true" />
          {/if}
          <span>{tab.label}</span>
        </button>
      {/each}
    </div>

    <!-- Slice Dropdowns -->
    <div class="tracker-hub__filters flex flex-wrap items-center gap-1.5">
      <select
        aria-label="Сегмент аналітики"
        value={segment}
        onchange={handleSegmentSelect}
        class="tracker-hub__select h-8 rounded-control border border-border-subtle bg-canvas px-2.5 text-xs text-primary transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer"
      >
        <option value="all">Весь ринок ({analytics.marketPoints.length})</option>
        {#if hasProfile}
          <option value="profile">Під мій профіль (≥40)</option>
        {/if}
        <option value="tracker">Лише мій трекер ({analytics.totalInTracker})</option>
      </select>

      <select
        aria-label="Фільтр за джерелом"
        value={source}
        onchange={handleSourceSelect}
        class="tracker-hub__select h-8 rounded-control border border-border-subtle bg-canvas px-2.5 text-xs text-primary transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer"
      >
        <option value="all">Усі джерела</option>
        {#each SOURCE_SLUGS as slug (slug)}
          <option value={slug}>{SOURCE_CONFIGS[slug].name}</option>
        {/each}
      </select>

      <select
        aria-label="Період аналітики"
        value={period}
        onchange={handlePeriodSelect}
        class="tracker-hub__select h-8 rounded-control border border-border-subtle bg-canvas px-2.5 text-xs text-primary transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer"
      >
        <option value="all">Весь час</option>
        <option value="30d">За 30 днів</option>
        <option value="7d">За 7 днів</option>
      </select>
    </div>
  </div>

  <!-- Active Tab Panel -->
  <div class="tracker-hub__panel" role="tabpanel">
    {#if activeTab === 'stacks'}
      <AnalyticsStacksTab {insights} />
    {:else if activeTab === 'salary'}
      <AnalyticsSalaryTab {insights} />
    {:else if activeTab === 'market'}
      <AnalyticsMarketTab {insights} />
    {:else}
      <AnalyticsFunnelTab {analytics} {insights} />
    {/if}
  </div>
</section>
